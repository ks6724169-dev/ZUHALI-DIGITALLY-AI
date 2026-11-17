import json
import urllib.request
import urllib.parse
from datetime import datetime, timezone
import psycopg2
from psycopg2 import pool
from psycopg2.extras import RealDictCursor
from contextlib import contextmanager
from typing import Optional
from app.core.config import settings

def _supabase_rest_request(endpoint: str, method: str = "GET", data: dict = None):
    """Execute authenticated HTTPS request to Supabase PostgREST API (Bypasses IPv6 / port blocks)."""
    if not settings.SUPABASE_URL:
        return None
    url = f"{settings.SUPABASE_URL.rstrip('/')}/rest/v1{endpoint}"
    key = settings.SUPABASE_SECRET_KEY or settings.SUPABASE_SERVICE_ROLE_KEY or settings.SUPABASE_ANON_KEY
    if not key:
        return None
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "User-Agent": "Zuhali-Backend/1.0"
    }
    if method in ("POST", "PATCH", "PUT"):
        headers["Prefer"] = "return=representation"
    encoded_data = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=encoded_data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            content = resp.read().decode("utf-8")
            return json.loads(content) if content else {}
    except Exception as e:
        print(f"[Supabase REST Error] {method} {endpoint}: {e}")
        return None

_DB_POOL: Optional[pool.ThreadedConnectionPool] = None

def get_connection_pool() -> Optional[pool.ThreadedConnectionPool]:
    """Lazy initialize and return thread-safe PostgreSQL connection pool."""
    global _DB_POOL
    if _DB_POOL is None and settings.SUPABASE_DB_PASSWORD:
        try:
            _DB_POOL = pool.ThreadedConnectionPool(
                minconn=1,
                maxconn=10,
                host="db.uvibkxulhhknhptzvbwo.supabase.co",
                port=5432,
                user="postgres",
                password=settings.SUPABASE_DB_PASSWORD,
                dbname="postgres",
                sslmode="require",
                connect_timeout=6,
                options="-c statement_timeout=5000"  # 5-second statement timeout
            )
        except Exception as e:
            print("[Supabase DB Connection Pool Warning]:", str(e))
    return _DB_POOL

@contextmanager
def get_db_cursor(commit: bool = True):
    """
    Context manager yielding a thread-safe connection and cursor from the connection pool.
    Automatically returns the connection to the pool on completion.
    """
    p = get_connection_pool()
    conn = None
    if p:
        try:
            conn = p.getconn()
            conn.autocommit = False
        except Exception as e:
            print("[Supabase Pool getconn Error]:", str(e))
            conn = None

    if not conn:
        try:
            conn = psycopg2.connect(
                host="db.uvibkxulhhknhptzvbwo.supabase.co",
                port=5432,
                user="postgres",
                password=settings.SUPABASE_DB_PASSWORD,
                dbname="postgres",
                sslmode="require",
                connect_timeout=6,
                options="-c statement_timeout=5000"
            )
            conn.autocommit = True
        except Exception as e:
            print("[Supabase Direct Connect Warning]:", str(e))
            yield None
            return

    try:
        cur = conn.cursor(cursor_factory=RealDictCursor)
        yield cur
        if commit and not conn.autocommit:
            conn.commit()
        cur.close()
    except Exception as e:
        if conn and not conn.autocommit:
            try: conn.rollback()
            except Exception: pass
        raise e
    finally:
        if conn:
            if p and hasattr(p, 'putconn'):
                try: p.putconn(conn)
                except Exception: pass
            else:
                try: conn.close()
                except Exception: pass

def get_db_connection():
    """Legacy helper for backward compatibility."""
    p = get_connection_pool()
    if p:
        try:
            c = p.getconn()
            c.autocommit = True
            return c
        except Exception:
            pass
    try:
        conn = psycopg2.connect(
            host="db.uvibkxulhhknhptzvbwo.supabase.co",
            port=5432,
            user="postgres",
            password=settings.SUPABASE_DB_PASSWORD,
            dbname="postgres",
            sslmode="require",
            connect_timeout=6
        )
        conn.autocommit = True
        return conn
    except Exception as e:
        print("[Supabase DB Connection Warning]:", str(e))
        return None

def normalize_email(raw_email: str) -> tuple[str, str]:
    """
    Normalize email address and generate a canonical email to block tricks:
    - Gmail dots trick: 'm.a.n.i.s.h@gmail.com' -> 'manish@gmail.com'
    - Gmail alias trick: 'manish+hack@gmail.com' -> 'manish@gmail.com'
    - Googlemail domain: 'manish@googlemail.com' -> 'manish@gmail.com'
    - Case sensitivity: 'MANISH@Gmail.COM' -> 'manish@gmail.com'
    - Whitespaces: '  manish@gmail.com  ' -> 'manish@gmail.com'
    Returns (cleaned_display_email, canonical_email).
    """
    cleaned = raw_email.strip().lower()
    if "@" not in cleaned:
        return cleaned, cleaned
    
    local_part, domain = cleaned.split("@", 1)
    
    if domain in ("gmail.com", "googlemail.com"):
        domain = "gmail.com"
        local_part = local_part.split("+")[0]
        local_part = local_part.replace(".", "")
    else:
        local_part = local_part.split("+")[0]
    
    canonical = f"{local_part}@{domain}"
    return cleaned, canonical

def get_user_by_canonical(canonical_email: str):
    """
    Quad-Redundancy User Profile Lookup:
    1. Supabase REST API (Fast, IPv6-immune, HTTPS)
    2. Supabase PostgreSQL Connection Pool
    3. TiDB Cloud Serverless (Ultra-reliable distributed MySQL failover)
    4. Turso libSQL Edge SQLite (Zero-latency edge failover)
    """
    # 1. Supabase REST API (Fast, IPv6-immune, HTTPS)
    try:
        encoded_email = urllib.parse.quote(canonical_email)
        res = _supabase_rest_request(f"/profiles?canonical_email=eq.{encoded_email}&select=*")
        if res and isinstance(res, list) and len(res) > 0:
            return dict(res[0])
    except Exception as e:
        print(f"[Supabase REST get_user_by_canonical Warning]: {e}")

    # 2. PostgreSQL Connection Pool Fallback
    try:
        with get_db_cursor(commit=False) as cur:
            if cur:
                cur.execute("""
                    SELECT id, email, canonical_email, full_name, password_hash, is_verified, created_at 
                    FROM public.profiles 
                    WHERE canonical_email = %s 
                    LIMIT 1;
                """, (canonical_email,))
                user = cur.fetchone()
                if user:
                    return dict(user)
    except Exception as e:
        print(f"[Supabase get_user_by_canonical Error]: {e}")

    # 3. TiDB Cloud Serverless Failover
    try:
        from app.db.tidb import get_user_from_tidb
        tidb_user = get_user_from_tidb(canonical_email)
        if tidb_user:
            print(f"[Failover Auth]: Successfully retrieved user '{canonical_email}' from TiDB Cloud Serverless!")
            return tidb_user
    except Exception as e:
        print(f"[TiDB get_user_from_tidb Error]: {e}")

    # 4. Turso libSQL Edge SQLite Failover
    try:
        from app.db.turso import get_user_from_turso
        turso_user = get_user_from_turso(canonical_email)
        if turso_user:
            print(f"[Failover Auth]: Successfully retrieved user '{canonical_email}' from Turso Edge SQLite!")
            return turso_user
    except Exception as e:
        print(f"[Turso get_user_from_turso Error]: {e}")

    return None

def save_pending_user(user_id: str, email: str, canonical_email: str, full_name: str, password_hash: str):
    """
    Insert or update a pending (unverified) user profile across all redundant databases:
    - Supabase (PostgreSQL)
    - TiDB Cloud Serverless
    - Turso libSQL Edge SQLite
    """
    supabase_success = False

    # 1. Supabase REST API (Fast, IPv6-immune, HTTPS)
    try:
        encoded_email = urllib.parse.quote(canonical_email)
        existing = _supabase_rest_request(f"/profiles?canonical_email=eq.{encoded_email}&select=id,is_verified")
        if existing and isinstance(existing, list) and len(existing) > 0:
            if existing[0].get("is_verified"):
                return False  # Already verified, do not overwrite
            _supabase_rest_request(
                f"/profiles?canonical_email=eq.{encoded_email}",
                method="PATCH",
                data={
                    "full_name": full_name,
                    "password_hash": password_hash,
                    "is_verified": False,
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }
            )
            supabase_success = True
        else:
            res = _supabase_rest_request("/profiles", method="POST", data={
                "id": user_id,
                "email": email,
                "canonical_email": canonical_email,
                "full_name": full_name,
                "password_hash": password_hash,
                "is_verified": False
            })
            if res is not None:
                supabase_success = True
    except Exception as e:
        print(f"[Supabase REST save_pending_user Warning]: {e}")

    # 2. PostgreSQL Connection Pool Fallback
    if not supabase_success:
        try:
            with get_db_cursor(commit=True) as cur:
                if cur:
                    cur.execute("""
                        INSERT INTO public.profiles (id, email, canonical_email, full_name, password_hash, is_verified, updated_at)
                        VALUES (%s, %s, %s, %s, %s, FALSE, now())
                        ON CONFLICT (email) 
                        DO UPDATE SET 
                            canonical_email = EXCLUDED.canonical_email,
                            full_name = EXCLUDED.full_name,
                            password_hash = EXCLUDED.password_hash,
                            updated_at = now()
                        WHERE public.profiles.is_verified = FALSE;
                    """, (user_id, email, canonical_email, full_name, password_hash))
                    supabase_success = True
        except Exception as e:
            print(f"[Supabase save_pending_user Error]: {e}")

    # 3. Synchronize to TiDB Cloud Serverless
    try:
        from app.db.tidb import sync_user_to_tidb
        sync_user_to_tidb(user_id, email, canonical_email, full_name, password_hash, False)
    except Exception as e:
        print(f"[TiDB save_pending_user Error]: {e}")

    # 4. Synchronize to Turso libSQL Edge SQLite
    try:
        from app.db.turso import sync_user_to_turso
        sync_user_to_turso(user_id, email, canonical_email, full_name, password_hash, False)
    except Exception as e:
        print(f"[Turso save_pending_user Error]: {e}")

    return True

def mark_user_verified(canonical_email: str):
    """Mark an account as verified across all redundant databases."""
    # 1. Supabase REST API
    try:
        encoded_email = urllib.parse.quote(canonical_email)
        _supabase_rest_request(
            f"/profiles?canonical_email=eq.{encoded_email}",
            method="PATCH",
            data={
                "is_verified": True,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
        )
        print(f"[Supabase REST] User {canonical_email} is now VERIFIED!")
    except Exception as e:
        print(f"[Supabase REST mark_user_verified Warning]: {e}")

    # 2. PostgreSQL Connection Pool Fallback
    try:
        with get_db_cursor(commit=True) as cur:
            if cur:
                cur.execute("""
                    UPDATE public.profiles 
                    SET is_verified = TRUE, updated_at = now() 
                    WHERE canonical_email = %s;
                """, (canonical_email,))
                print(f"[Supabase] User {canonical_email} is now VERIFIED!")
    except Exception as e:
        print(f"[Supabase mark_user_verified Error]: {e}")

    # 3. Mark verified in TiDB Cloud Serverless
    try:
        from app.db.tidb import mark_user_verified_in_tidb
        mark_user_verified_in_tidb(canonical_email)
    except Exception as e:
        print(f"[TiDB mark_user_verified Error]: {e}")

    # 4. Mark verified in Turso libSQL Edge SQLite
    try:
        from app.db.turso import mark_user_verified_in_turso
        mark_user_verified_in_turso(canonical_email)
    except Exception as e:
        print(f"[Turso mark_user_verified Error]: {e}")

    return True

def update_user_password(canonical_email: str, new_password_hash: str):
    """Update password hash across all redundant databases."""
    # 1. Supabase REST API
    try:
        encoded_email = urllib.parse.quote(canonical_email)
        _supabase_rest_request(
            f"/profiles?canonical_email=eq.{encoded_email}",
            method="PATCH",
            data={
                "password_hash": new_password_hash,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
        )
    except Exception as e:
        print(f"[Supabase REST update_user_password Warning]: {e}")

    # 2. PostgreSQL Connection Pool Fallback
    try:
        with get_db_cursor(commit=True) as cur:
            if cur:
                cur.execute("""
                    UPDATE public.profiles 
                    SET password_hash = %s, updated_at = now() 
                    WHERE canonical_email = %s;
                """, (new_password_hash, canonical_email))
    except Exception as e:
        print(f"[Supabase update_user_password Error]: {e}")

    # 3. Update in TiDB Cloud Serverless
    try:
        from app.db.tidb import update_user_password_in_tidb
        update_user_password_in_tidb(canonical_email, new_password_hash)
    except Exception as e:
        print(f"[TiDB update_user_password Error]: {e}")

    # 4. Update in Turso libSQL Edge SQLite
    try:
        from app.db.turso import update_user_password_in_turso
        update_user_password_in_turso(canonical_email, new_password_hash)
    except Exception as e:
        print(f"[Turso update_user_password Error]: {e}")

    return True

def upsert_user_profile(user_id: str, email: str, full_name: str = ""):
    """Save or update user in Supabase public.profiles."""
    cleaned, canonical = normalize_email(email)
    # 1. Supabase REST API
    try:
        encoded_email = urllib.parse.quote(canonical)
        existing = _supabase_rest_request(f"/profiles?canonical_email=eq.{encoded_email}&select=id")
        if existing and isinstance(existing, list) and len(existing) > 0:
            _supabase_rest_request(
                f"/profiles?canonical_email=eq.{encoded_email}",
                method="PATCH",
                data={
                    "full_name": full_name,
                    "is_verified": True,
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }
            )
        else:
            _supabase_rest_request("/profiles", method="POST", data={
                "id": user_id,
                "email": cleaned,
                "canonical_email": canonical,
                "full_name": full_name,
                "is_verified": True
            })
        return True
    except Exception as e:
        print(f"[Supabase REST upsert_user_profile Warning]: {e}")

    # 2. PostgreSQL Connection Pool Fallback
    try:
        with get_db_cursor(commit=True) as cur:
            if not cur:
                return False
            cur.execute("""
                INSERT INTO public.profiles (id, email, canonical_email, full_name, is_verified, updated_at)
                VALUES (%s, %s, %s, %s, TRUE, now())
                ON CONFLICT (email) 
                DO UPDATE SET 
                    canonical_email = EXCLUDED.canonical_email,
                    full_name = EXCLUDED.full_name,
                    is_verified = TRUE,
                    updated_at = now();
            """, (user_id, cleaned, canonical, full_name))
            return True
    except Exception as e:
        print(f"[Supabase Profile Sync Error]: {e}")
        return False
