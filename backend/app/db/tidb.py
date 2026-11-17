import pymysql
from typing import List, Dict, Any, Optional
from app.core.config import settings

def get_tidb_connection():
    """
    Creates a secure SSL connection to TiDB Cloud Serverless.
    """
    if not settings.TIDB_HOST or not settings.TIDB_USER:
        return None

    try:
        return pymysql.connect(
            host=settings.TIDB_HOST,
            port=settings.TIDB_PORT,
            user=settings.TIDB_USER,
            password=settings.TIDB_PASSWORD,
            database=settings.TIDB_DATABASE,
            ssl_verify_cert=True,
            ssl_verify_identity=True,
            connect_timeout=5
        )
    except Exception as e:
        print("[TiDB Cloud Connection Warning]:", e)
        return None

def sync_conversation_to_tidb(conv_id: str, user_id: str, title: str, is_pinned: bool = False, is_archived: bool = False) -> bool:
    conn = get_tidb_connection()
    if not conn:
        return False
    try:
        with conn.cursor() as cur:
            sql = """
            INSERT INTO chat_conversations (id, user_id, title, is_pinned, is_archived, updated_at)
            VALUES (%s, %s, %s, %s, %s, NOW())
            ON DUPLICATE KEY UPDATE
                title = VALUES(title),
                is_pinned = VALUES(is_pinned),
                is_archived = VALUES(is_archived),
                updated_at = NOW();
            """
            cur.execute(sql, (conv_id, user_id, title, is_pinned, is_archived))
            conn.commit()
            return True
    except Exception as e:
        print("[TiDB Conversation Sync Error]:", e)
        return False
    finally:
        conn.close()

def sync_messages_to_tidb(conv_id: str, messages: List[Dict[str, Any]], user_email: str = "guest") -> int:
    if not messages:
        return 0

    conn = get_tidb_connection()
    if not conn:
        return 0

    synced = 0
    try:
        with conn.cursor() as cur:
            sql = """
            INSERT INTO chat_messages_backup (id, conversation_id, user_email, sender, text, created_at)
            VALUES (%s, %s, %s, %s, %s, NOW())
            ON DUPLICATE KEY UPDATE
                sender = VALUES(sender),
                text = VALUES(text),
                created_at = NOW();
            """
            for m in messages:
                mid = m.get("id") or f"tidb_{conv_id}_{synced}"
                sender = m.get("sender") or m.get("role") or "user"
                text = m.get("text") or m.get("content") or ""
                if not text or not str(text).strip():
                    continue # Do not sync empty placeholder messages!
                cur.execute(sql, (mid, conv_id, user_email, sender, text))
                synced += 1
            conn.commit()
    except Exception as e:
        print("[TiDB Messages Sync Error]:", e)
    finally:
        conn.close()
    return synced

def sync_user_to_tidb(user_id: str, email: str, canonical_email: str, full_name: str, password_hash: str, is_verified: bool = False) -> bool:
    """
    Synchronizes user authentication profile to TiDB Cloud Serverless.
    Ensures zero-downtime login even if Supabase is offline.
    """
    conn = get_tidb_connection()
    if not conn:
        return False
    try:
        with conn.cursor() as cur:
            sql = """
            INSERT INTO users_auth_backup (id, email, canonical_email, full_name, password_hash, is_verified, updated_at)
            VALUES (%s, %s, %s, %s, %s, %s, NOW())
            ON DUPLICATE KEY UPDATE
                email = VALUES(email),
                full_name = VALUES(full_name),
                password_hash = VALUES(password_hash),
                is_verified = VALUES(is_verified),
                updated_at = NOW();
            """
            cur.execute(sql, (user_id, email, canonical_email, full_name, password_hash, is_verified))
            conn.commit()
            return True
    except Exception as e:
        print("[TiDB User Sync Error]:", e)
        return False
    finally:
        conn.close()

def get_user_from_tidb(canonical_email: str) -> Optional[Dict[str, Any]]:
    """
    Fetches user profile from TiDB Cloud Serverless during Supabase outages.
    """
    conn = get_tidb_connection()
    if not conn:
        return None
    try:
        with conn.cursor() as cur:
            sql = """
            SELECT id, email, canonical_email, full_name, password_hash, is_verified, created_at
            FROM users_auth_backup
            WHERE canonical_email = %s
            LIMIT 1;
            """
            cur.execute(sql, (canonical_email,))
            row = cur.fetchone()
            if row:
                return {
                    "id": row[0],
                    "email": row[1],
                    "canonical_email": row[2],
                    "full_name": row[3],
                    "password_hash": row[4],
                    "is_verified": bool(row[5]),
                    "created_at": str(row[6])
                }
            return None
    except Exception as e:
        print("[TiDB User Lookup Error]:", e)
        return None
    finally:
        conn.close()

def mark_user_verified_in_tidb(canonical_email: str) -> bool:
    """
    Marks user as verified in TiDB Cloud.
    """
    conn = get_tidb_connection()
    if not conn:
        return False
    try:
        with conn.cursor() as cur:
            sql = "UPDATE users_auth_backup SET is_verified = TRUE, updated_at = NOW() WHERE canonical_email = %s;"
            cur.execute(sql, (canonical_email,))
            conn.commit()
            return True
    except Exception as e:
        print("[TiDB Mark Verified Error]:", e)
        return False
    finally:
        conn.close()

def update_user_password_in_tidb(canonical_email: str, new_password_hash: str) -> bool:
    """
    Updates password hash in TiDB Cloud.
    """
    conn = get_tidb_connection()
    if not conn:
        return False
    try:
        with conn.cursor() as cur:
            sql = "UPDATE users_auth_backup SET password_hash = %s, updated_at = NOW() WHERE canonical_email = %s;"
            cur.execute(sql, (new_password_hash, canonical_email))
            conn.commit()
            return True
    except Exception as e:
        print("[TiDB Update Password Error]:", e)
        return False
    finally:
        conn.close()
