import requests
import json
from typing import List, Dict, Any, Optional
from app.core.config import settings

def get_turso_pipeline_url() -> str:
    url = settings.TURSO_DATABASE_URL.rstrip('/')
    if not url.startswith('http'):
        url = 'https://' + url
    if not url.endswith('/v2/pipeline'):
        url = f"{url}/v2/pipeline"
    return url

def execute_turso_stmts(stmts: List[Dict[str, Any]]) -> bool:
    """
    Executes a list of SQL statements against the Turso libSQL HTTP Pipeline API.
    Each statement can be:
      {"sql": "...", "args": [...]} or just a string sql
    """
    token = "".join((settings.TURSO_AUTH_TOKEN or "").split())
    if token.startswith("Bearer "):
        token = token[7:].strip()
    if not token or not settings.TURSO_DATABASE_URL:
        return False

    url = get_turso_pipeline_url()
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }

    requests_body = []
    for s in stmts:
        if isinstance(s, str):
            requests_body.append({
                "type": "execute",
                "stmt": {"sql": s}
            })
        elif isinstance(s, dict):
            stmt_obj = {"sql": s.get("sql", "")}
            if "args" in s:
                formatted_args = []
                for a in s["args"]:
                    if a is None:
                        formatted_args.append({"type": "null"})
                    elif isinstance(a, int):
                        formatted_args.append({"type": "integer", "value": str(a)})
                    elif isinstance(a, float):
                        formatted_args.append({"type": "float", "value": a})
                    else:
                        formatted_args.append({"type": "text", "value": str(a)})
                stmt_obj["args"] = formatted_args
            requests_body.append({
                "type": "execute",
                "stmt": stmt_obj
            })

    requests_body.append({"type": "close"})

    try:
        r = requests.post(url, headers=headers, json={"requests": requests_body}, timeout=4)
        return r.status_code == 200
    except Exception as e:
        print(f"[Turso Sync Warning]: {e}")
        return False

def sync_conversation_to_turso(conv_id: str, user_id: str, title: str, project_id: Optional[str] = None) -> bool:
    sql = """
    INSERT INTO chat_conversations (id, user_id, title, project_id, updated_at, created_at)
    VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))
    ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        project_id = excluded.project_id,
        updated_at = datetime('now');
    """
    return execute_turso_stmts([{"sql": sql, "args": [conv_id, user_id, title, project_id]}])

def sync_messages_to_turso(conv_id: str, messages: List[Dict[str, Any]]) -> bool:
    if not messages:
        return True

    stmts = []
    for msg in messages:
        content = msg.get("content") or msg.get("text") or ""
        if not content or not str(content).strip():
            continue
        msg_id = str(msg.get("id") or f"turso_{conv_id}_{len(stmts)}")
        role = str(msg.get("role") or msg.get("sender") or "user")
        created_at = msg.get("timestamp") or msg.get("created_at") or None

        sql = """
        INSERT INTO chat_messages_backup (id, conversation_id, role, content, created_at)
        VALUES (?, ?, ?, ?, COALESCE(?, datetime('now')))
        ON CONFLICT(id) DO UPDATE SET
            role = excluded.role,
            content = excluded.content;
        """
        stmts.append({
            "sql": sql,
            "args": [msg_id, conv_id, role, content, created_at]
        })

    return execute_turso_stmts(stmts)

def sync_user_to_turso(user_id: str, email: str, canonical_email: str, full_name: str, password_hash: str, is_verified: bool = False) -> bool:
    """
    Synchronizes user authentication profile to Turso libSQL Edge SQLite.
    Ensures zero-downtime login redundancy at the edge.
    """
    sql = """
    INSERT INTO users_auth_backup (id, email, canonical_email, full_name, password_hash, is_verified, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    ON CONFLICT(canonical_email) DO UPDATE SET
        email = excluded.email,
        full_name = excluded.full_name,
        password_hash = excluded.password_hash,
        is_verified = excluded.is_verified,
        updated_at = datetime('now');
    """
    return execute_turso_stmts([{
        "sql": sql,
        "args": [user_id, email, canonical_email, full_name, password_hash, 1 if is_verified else 0]
    }])

def get_user_from_turso(canonical_email: str) -> Optional[Dict[str, Any]]:
    """
    Fetches user profile from Turso Edge SQLite during database failover.
    """
    token = "".join((settings.TURSO_AUTH_TOKEN or "").split())
    if token.startswith("Bearer "):
        token = token[7:].strip()
    if not token or not settings.TURSO_DATABASE_URL:
        return None

    url = get_turso_pipeline_url()
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }

    req_body = {
        "requests": [
            {
                "type": "execute",
                "stmt": {
                    "sql": "SELECT id, email, canonical_email, full_name, password_hash, is_verified, created_at FROM users_auth_backup WHERE canonical_email = ? LIMIT 1;",
                    "args": [{"type": "text", "value": canonical_email}]
                }
            },
            {"type": "close"}
        ]
    }

    try:
        r = requests.post(url, headers=headers, json=req_body, timeout=4)
        if r.status_code == 200:
            results = r.json().get("results", [])
            if results:
                rows = results[0].get("response", {}).get("result", {}).get("rows", [])
                if rows:
                    row = rows[0]
                    return {
                        "id": row[0].get("value"),
                        "email": row[1].get("value"),
                        "canonical_email": row[2].get("value"),
                        "full_name": row[3].get("value"),
                        "password_hash": row[4].get("value"),
                        "is_verified": bool(row[5].get("value")),
                        "created_at": str(row[6].get("value"))
                    }
        return None
    except Exception as e:
        print("[Turso User Lookup Error]:", e)
        return None

def mark_user_verified_in_turso(canonical_email: str) -> bool:
    """
    Marks user as verified in Turso Edge SQLite.
    """
    sql = "UPDATE users_auth_backup SET is_verified = 1, updated_at = datetime('now') WHERE canonical_email = ?;"
    return execute_turso_stmts([{"sql": sql, "args": [canonical_email]}])

def update_user_password_in_turso(canonical_email: str, new_password_hash: str) -> bool:
    """
    Updates password hash in Turso Edge SQLite.
    """
    sql = "UPDATE users_auth_backup SET password_hash = ?, updated_at = datetime('now') WHERE canonical_email = ?;"
    return execute_turso_stmts([{"sql": sql, "args": [new_password_hash, canonical_email]}])
