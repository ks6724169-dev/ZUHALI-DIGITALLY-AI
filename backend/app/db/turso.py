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
    token = settings.TURSO_AUTH_TOKEN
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
        msg_id = msg.get("id") or f"turso_{conv_id}_{len(stmts)}"
        role = msg.get("role") or "user"
        content = msg.get("content") or ""
        created_at = msg.get("timestamp") or msg.get("created_at") or None

        sql = """
        INSERT INTO chat_messages_backup (id, conversation_id, role, content, created_at)
        VALUES (?, ?, ?, ?, COALESCE(?, datetime('now')))
        ON CONFLICT(id) DO UPDATE SET
            content = excluded.content,
            created_at = excluded.created_at;
        """
        stmts.append({
            "sql": sql,
            "args": [msg_id, conv_id, role, content, created_at]
        })

    return execute_turso_stmts(stmts)
