import os
import secrets
from pathlib import Path
from dotenv import load_dotenv

# Load .env file from backend directory or root
env_path = Path(__file__).resolve().parent.parent.parent / ".env"
load_dotenv(dotenv_path=env_path)

class Settings:
    PROJECT_NAME: str = "Zuhali AI"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY") or secrets.token_urlsafe(48)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "10080"))
    
    # CORS
    BACKEND_CORS_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://zuhali.onrender.com",
        "https://zuhali-backend.onrender.com",
        "https://zuhali.vercel.app",
        "https://zuhali-ai.vercel.app",
        "https://zuhali-frontend.vercel.app",
        "https://zuhali.pages.dev",
        "https://zuhali-ai.netlify.app",
        "https://siyarajput-zuhali.hf.space",
        "https://siyarajput-zuhali.static.hf.space",
        "https://huggingface.co",
        "https://gen-lang-client-0501681852.web.app",
        "https://gen-lang-client-0501681852.firebaseapp.com"
    ]
    
    # --- Supabase Database, Auth & Storage ---
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "https://uvibkxulhhknhptzvbwo.supabase.co")
    SUPABASE_ANON_KEY: str = os.getenv("SUPABASE_ANON_KEY", "")
    SUPABASE_PUBLISHABLE_KEY: str = os.getenv("SUPABASE_PUBLISHABLE_KEY", "")
    SUPABASE_SECRET_KEY: str = os.getenv("SUPABASE_SECRET_KEY", "")
    SUPABASE_SERVICE_ROLE_KEY: str = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
    SUPABASE_DB_PASSWORD: str = os.getenv("SUPABASE_DB_PASSWORD", "")
    DATABASE_URL: str = os.getenv("DATABASE_URL", "")
    SUPABASE_JWKS_URL: str = os.getenv("SUPABASE_JWKS_URL", "")

    # --- Multi-AI Inference Providers ---
    # 1. Google Gemini AI API (Primary & Automatic Fallback Backup)
    GEMINI_API_KEY: str = (
        (os.getenv("GEMINI_API_KEY", "") if os.getenv("GEMINI_API_KEY") != "MY_GEMINI_API_KEY" else "")
        or os.getenv("GEMINI_API_KEY2", "")
        or os.getenv("GEMINI_API_KEY_2", "")
    )
    GEMINI_BACKUP_KEY: str = os.getenv("GEMINI_BACKUP_KEY") or os.getenv("GEMINI_API_KEY_BACKUP") or ""
    
    # 2. Cloudflare Workers AI & Edge & R2 Object Storage
    CLOUDFLARE_ACCOUNT_ID: str = os.getenv("CLOUDFLARE_ACCOUNT_ID", "")
    CLOUDFLARE_API_TOKEN: str = os.getenv("CLOUDFLARE_API_TOKEN", "")
    R2_ACCOUNT_ID: str = os.getenv("R2_ACCOUNT_ID", "")
    R2_ACCESS_KEY_ID: str = os.getenv("R2_ACCESS_KEY_ID", "")
    R2_SECRET_ACCESS_KEY: str = os.getenv("R2_SECRET_ACCESS_KEY", "")
    R2_ENDPOINT_URL: str = os.getenv("R2_ENDPOINT_URL", "")

    # 3. Sarvam AI (105B LLM & Bulbul TTS)
    SARVAM_API_KEY: str = os.getenv("SARVAM_API_KEY", "")

    # 4. BharatRouter API (120B LLM Cascade & Router)
    BHARATROUTER_API_KEY: str = os.getenv("BHARATROUTER_API_KEY", "")

    # 5. OpenRouter AI Cascade
    OPENROUTER_API_KEY: str = os.getenv("OPENROUTER_API_KEY", "")
    OPENROUTER_BACKUP_KEY: str = os.getenv("OPENROUTER_BACKUP_KEY", "")

    # 6. Groq LPU & Grok AI Acceleration
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")
    GROQ_BACKUP_KEY: str = os.getenv("GROQ_BACKUP_KEY", "")
    GROK_API_KEY: str = os.getenv("GROK_API_KEY", "")
    HF_TOKEN: str = os.getenv("HF_TOKEN", "")
    HUGGINGFACE_API_KEY: str = os.getenv("HUGGINGFACE_API_KEY", "")
    GITLAB_TOKEN: str = os.getenv("GITLAB_TOKEN", "")

    # --- Turso Edge Database (Tertiary Triple-Cloud Backup) ---
    TURSO_DB_NAME: str = os.getenv("TURSO_DB_NAME", "zuhali-db")
    TURSO_ORG_SLUG: str = os.getenv("TURSO_ORG_SLUG", "kajal")
    TURSO_ORG_ID: str = os.getenv("TURSO_ORG_ID", "1000304053")
    TURSO_DATABASE_URL: str = os.getenv("TURSO_DATABASE_URL", "https://zuhali-db-kajal.aws-ap-south-1.turso.io")
    TURSO_AUTH_TOKEN: str = os.getenv("TURSO_AUTH_TOKEN", "")
    TURSO_API_TOKEN: str = os.getenv("TURSO_API_TOKEN", "")

    # --- Google Cloud Firestore & Firebase ---
    FIREBASE_PROJECT_ID: str = os.getenv("FIREBASE_PROJECT_ID", "gen-lang-client-0501681852")
    FIREBASE_APP_ID: str = os.getenv("FIREBASE_APP_ID", "1:714407941447:web:a456a9567e416ff0e2e862")
    FIREBASE_API_KEY: str = os.getenv("FIREBASE_API_KEY", "AIzaSyCEUO8ql3TkYoeuB3Ub9eXZArkGU6rM_F0")
    FIREBASE_AUTH_DOMAIN: str = os.getenv("FIREBASE_AUTH_DOMAIN", "gen-lang-client-0501681852.firebaseapp.com")
    FIREBASE_DATABASE_ID: str = os.getenv("FIREBASE_DATABASE_ID", "ai-studio-zuhali-52c583fc-b18b-4404-8f54-d104b7879f60")
    FIREBASE_STORAGE_BUCKET: str = os.getenv("FIREBASE_STORAGE_BUCKET", "gen-lang-client-0501681852.firebasestorage.app")
    FIREBASE_MESSAGING_SENDER_ID: str = os.getenv("FIREBASE_MESSAGING_SENDER_ID", "714407941447")
    FIREBASE_OAUTH_CLIENT_ID: str = os.getenv("FIREBASE_OAUTH_CLIENT_ID", "714407941447-m1bisqvaaokl5fg7vlfffjn7lm9b49u7.apps.googleusercontent.com")

    # --- TiDB Cloud Serverless (4th Ultra-Secure Distributed MySQL Backup) ---
    TIDB_HOST: str = os.getenv("TIDB_HOST", "gateway01.us-east-1.prod.aws.tidbcloud.com")
    TIDB_PORT: int = int(os.getenv("TIDB_PORT", "4000"))
    TIDB_USER: str = os.getenv("TIDB_USER", "3HLyJf7d2npcmUB.root")
    TIDB_PASSWORD: str = os.getenv("TIDB_PASSWORD", "Zuhali@Secure2026!")
    TIDB_DATABASE: str = os.getenv("TIDB_DATABASE", "test")
    TIDB_PUBLIC_KEY: str = os.getenv("TIDB_PUBLIC_KEY", "C3KHL2D0")
    TIDB_PRIVATE_KEY: str = os.getenv("TIDB_PRIVATE_KEY", "2e9086e7-ca0f-4df0-9911-98da71fbefe4")
    TIDB_PROJECT_ID: str = os.getenv("TIDB_PROJECT_ID", "1372813089454867109")
    TIDB_CLUSTER_ID: str = os.getenv("TIDB_CLUSTER_ID", "10602689871761854965")

    # --- Deployment & Version Control Tokens ---
    VERCEL_TOKEN: str = os.getenv("VERCEL_TOKEN", "")
    NETLIFY_AUTH_TOKEN: str = os.getenv("NETLIFY_AUTH_TOKEN", "")
    RENDER_API_KEY: str = os.getenv("RENDER_API_KEY", "")
    GITHUB_TOKEN: str = os.getenv("GITHUB_TOKEN", "")
    GITHUB_USERNAME: str = os.getenv("GITHUB_USERNAME", "")

    # --- Fast2SMS, Sendcorex & Gmail SMTP OTP Gateway ---
    SENDCOREX_API_KEY: str = os.getenv("SENDCOREX_API_KEY", "S.C.X.SlIOGlMZ7CJ9R6hpS1kGzezTsmOIemlYpImaPH1df2JJPMKW19nQFonpXvqBpEG")
    SENDCOREX_SENDER_EMAIL: str = os.getenv("SENDCOREX_SENDER_EMAIL", "zuhali@inboxtaken.com")
    SENDCOREX_SENDER_NAME: str = os.getenv("SENDCOREX_SENDER_NAME", "Zuhali AI")
    RESEND_API_KEY: str = os.getenv("RESEND_API_KEY", "")
    SENDPULSE_API_KEY: str = os.getenv("SENDPULSE_API_KEY", "sp_apikey_e94225838f681f70c57bd34688279530b8d1eba59e742432d1a63174df749eb3")
    MAILJET_API_KEY: str = os.getenv("MAILJET_API_KEY", "")
    MAILJET_SECRET_KEY: str = os.getenv("MAILJET_SECRET_KEY", "")
    MAILJET_SENDER_EMAIL: str = os.getenv("MAILJET_SENDER_EMAIL", "zuhali@inboxtaken.com")
    FAST2SMS_API_KEY: str = os.getenv("FAST2SMS_API_KEY", "")
    SMTP_HOST: str = os.getenv("SMTP_HOST", "smtp.gmail.com")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "465"))
    SMTP_USER: str = os.getenv("SMTP_USER", "")
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM_NAME: str = os.getenv("SMTP_FROM_NAME", "Rhynia Intelligence")

settings = Settings()
