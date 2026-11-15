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
            INSERT IGNORE INTO chat_messages_backup (id, conversation_id, user_email, sender, text, created_at)
            VALUES (%s, %s, %s, %s, %s, NOW());
            """
            for m in messages:
                mid = m.get("id") or f"tidb_{conv_id}_{synced}"
                sender = m.get("sender") or m.get("role") or "user"
                text = m.get("text") or m.get("content") or ""
                cur.execute(sql, (mid, conv_id, user_email, sender, text))
                synced += 1
            conn.commit()
    except Exception as e:
        print("[TiDB Messages Sync Error]:", e)
    finally:
        conn.close()
    return synced
