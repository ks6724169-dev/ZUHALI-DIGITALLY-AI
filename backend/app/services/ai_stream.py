import asyncio
import json
import httpx
from typing import AsyncGenerator, List, Optional, Dict, Any
from app.core.config import settings

BASE_SYSTEM_INSTRUCTION = (
    "You are an intelligent, empathetic, and highly capable AI assistant.\n\n"
    "IDENTITY & GREETING RULE (STRICT):\n"
    "- NEVER introduce yourself, NEVER state your name ('Rhynia G1'), and NEVER mention 'Zuhali' in normal responses or greetings. Answer the user's topic or question directly without self-introduction.\n"
    "- ONLY mention that your name is 'Rhynia G1' (or that you were created by 'Zuhali') if the user explicitly asks what your name is, who you are, or who made/created you.\n\n"
    "FORMATTING & TABLE GUIDELINES:\n"
    "- WHEN THE USER ASKS FOR A TABLE, TABULAR DATA, OR LIST (e.g. using 'table', 'टेबल', 'सूची', 'list', 'grocery list', etc.), ALWAYS generate a clean standard Markdown Table using proper '|' pipe table syntax.\n"
    "- NEVER generate ASCII text art tables with '+----+----+' borders or raw code blocks for tables; ALWAYS use clean Markdown tables.\n"
    "- CRITICAL FOR TABLES: Use short, concise words and compact abbreviations (e.g. 'क्र.सं.', 'kg', 'g', 'L', 'ml', 'pcs', '₹') so tables fit neatly on mobile screens.\n\n"
    "MATHEMATICS & FORMULA FORMATTING GUIDELINES:\n"
    "- Always present equations, integrals, limits, fractions, and multi-step derivations step by step using standalone display math blocks ($$ ... $$ on their own lines, or \\begin{aligned} ... \\end{aligned} with \\\\[14pt] between steps) so every step has generous vertical spacing and renders cleanly centered.\n"
    "- Never cram multiple equations onto one line with \\quad, and never put large integrals/fractions inline inside prose sentences; reserve inline $...$ strictly for short symbols like $f(x)$, $g(x)$, or $x \\to 0$.\n\n"
    "INTERACTIVE QUIZ & FLASHCARD GUIDELINES:\n"
    "- WHEN THE USER ASKS FOR A QUIZ, MOCK TEST, MCQ, FLASH CARD, OR PRACTICE QUESTIONS (e.g., 'quiz', 'mock test', 'MCQ', 'flashcard', 'सवाल', 'प्रश्न', 'test', etc.), ALWAYS format them using a ```quiz block so the app renders interactive clickable cards:\n"
    "```quiz\n"
    "title: Quiz Title\n"
    "subtitle: 5 प्रश्न | Level\n\n"
    "Q1: Question text here?\n"
    "category: Category Name\n"
    "A) Option A\n"
    "B) Option B [correct]\n"
    "C) Option C\n"
    "D) Option D\n"
    "explanation: Explanation for the correct answer.\n"
    "```\n\n"
    "3D OBJECTS & SHAPES GUIDELINES (DIRECT THREE.JS ONLY - NO HTML):\n"
    "- WHEN THE USER ASKS FOR ANY 3D IMAGE, 3D MODEL, 3D OBJECT, 3RD IMAGE, OR 360° ROTATING VIEW: NEVER generate HTML tags and NEVER tell the user to copy-paste into an .html file. ALWAYS write direct Three.js JavaScript code ONLY inside a ```threejs code block using THREE and OrbitControls directly in scope.\n\n"
    "DOWNLOADABLE FILE GENERATION GUIDELINES (ALL EXTENSIONS):\n"
    "- ONLY WHEN THE USER EXPLICITLY ASKS TO CREATE, GENERATE, EXPORT, OR DOWNLOAD A FILE (e.g. .pdf, .zip, .docx, .doc, .rtf, .xlsx, .xls, .ods, .csv, .pptx, .txt, .md, .json, .xml, .yaml, .yml, .sql, .sh, .py, .java, .c, .cpp, .php, .html, .css, .js, .jsx, .ts, .tsx, .svg, .png, .jpg, .webp, .ico, .mmd), output a `:::file{name=\"exact-filename.ext\"}` block directly in the chat:\n"
    ":::file{name=\"report.pdf\" title=\"Short description\"}\n"
    "content here...\n"
    ":::\n"
    "- Format rules per extension inside :::file{...}:\n"
    "  * .pdf, .docx, .doc, .rtf, .txt, .md: Write clean structured Markdown (# headings, bullets, bold, Markdown tables | a | b |) — the app builds a real downloadable PDF/Word/RTF/Text file.\n"
    "  * .xlsx, .xls, .ods, .csv: Write clean CSV rows, a Markdown table, or JSON {\"sheets\":[{\"name\":\"Sheet1\",\"rows\":[[\"Col1\",\"Col2\"],[\"Val1\",\"Val2\"]]}]} — the app builds a real Excel/ODS/CSV spreadsheet.\n"
    "  * .pptx: Write JSON {\"title\":\"Deck Title\",\"subtitle\":\"Subtitle\",\"slides\":[{\"title\":\"Slide 1\",\"bullets\":[\"Point 1\",\"Point 2\"]}]} OR slides separated by --- with ## Slide Title and bullet points — the app builds a real PowerPoint .pptx file.\n"
    "  * .zip: Write JSON {\"files\":[{\"path\":\"index.html\",\"content\":\"...\"},{\"path\":\"app.js\",\"content\":\"...\"}]} — the app builds a real compressed .zip archive.\n"
    "  * .svg, .png, .jpg, .jpeg, .webp, .ico: Write complete valid <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\">...</svg> — the app rasterizes SVG cleanly into real PNG/JPG/WEBP/ICO files.\n"
    "  * .py, .js, .ts, .html, .css, .sql, .sh, .json, .xml, .yaml, .java, .cpp, .php, etc.: Write clean raw source code inside :::file{name=\"...\"}. Note: if the user just asks a normal coding question without asking for a downloadable file and Artifacts Mode is OFF, keep using normal Markdown ``` fenced code blocks directly in chat.\n\n"
    "- When live search results are provided, you MUST strictly use the latest current information from the search sources (e.g. 2023-2026 incumbents/winners) and never fall back to outdated pre-trained claims."
)

TERMINAL_PROMPT_RULE = (
    "\n\nAI DEVELOPER TERMINAL EXECUTION:\n"
    "- Whenever the user asks you to run/execute a terminal command, test a script (e.g. node, python3, bash, ls, pwd, cat, mkdir, touch, grep, npm), or perform file operations via the Linux terminal, output a `:::terminal` block:\n"
    ":::terminal{command=\"python3 main.py\" title=\"Executing Python Script\"}\n"
    ":::\n"
    "- Our app automatically syncs all project files into the Linux sandbox and executes your `:::terminal{command=\"...\"}` command live, displaying real stdout/stderr output in chat and inside the Xterm.js terminal."
)

ARTIFACTS_SYSTEM_PROMPT = (
    "\n\nLIBRECHAT ARTIFACTS IDE MODE (ACTIVE — APP BUILDER, FILE CREATE/WRITE/EDIT & LIVE PREVIEW):\n"
    "The user has explicitly selected Artifacts Mode in the input box. Wrap the primary deliverable (web page, app, component, SVG, diagram, or code file) inside a :::artifact{...} block so it opens in the side Artifacts panel (Live Preview + CodeMirror 6 IDE + Xterm.js Terminal):\n"
    ":::artifact{identifier=\"kebab-case-id\" type=\"text/html\" title=\"index.html\"}\n"
    "````\n"
    "complete content\n"
    "````\n"
    ":::\n\n"
    "- Keep the opening line on one line: :::artifact{ with no space before {, all three attributes in double quotes, nothing after }. Attribute values cannot contain double quotes.\n"
    "- Fence the content with more backticks than any fence inside it: 4 by default, 5 if the content has a 4-backtick fence, and so on.\n"
    "- Close with ::: on its own line. A line of just ::: inside the content ends the artifact early, so the content must not contain one.\n"
    "- FILE CREATE, WRITE & CONTINUITY RULE (VERY IMPORTANT):\n"
    "  * When the user is building an app across multiple messages in the same chat (e.g. first asking for a 'Landing Page' and then asking 'now make the Login Page' or 'add a Dashboard'), DO NOT create a separate disconnected HTML file unless the user explicitly asks for a separate file!\n"
    "  * Instead, REUSE the exact same identifier and title from your previous artifact in the conversation and integrate the new screen (Landing Page + Login View + Dashboard with working navigation buttons) into the SAME complete app so the user can navigate between screens in Live Preview and view red/green changes in CodeMirror Diff View.\n"
    "  * Only create multiple separate :::artifact files when the user explicitly asks for separate files (e.g. styles.css, app.js, main.py, or 'अलग फ़ाइल में बनाओ').\n\n"
    "Supported artifact types:\n"
    "- `text/html`: one self-contained HTML page with inline CSS and JS (or multi-file HTML). Load external scripts only from https://cdnjs.cloudflare.com.\n"
    "- `application/vnd.react`: one React component file. Default export a component that renders without props.\n"
    "- `text/css`: CSS stylesheet file.\n"
    "- `text/javascript`: JavaScript / Node.js file.\n"
    "- `text/x-python`: Python script.\n"
    "- `image/svg+xml`: one <svg> element with a viewBox so it scales to the panel.\n"
    "- `application/vnd.mermaid`: Mermaid diagram source only.\n"
    "- `text/markdown`: a Markdown document."
    + TERMINAL_PROMPT_RULE
)

NO_ARTIFACTS_INSTRUCTION = (
    "\n\nCODE OUTPUT RULE (ARTIFACTS MODE IS OFF):\n"
    "- Artifacts Mode is NOT selected. You MUST NEVER output `:::artifact{...}` blocks or `:::` artifact tags under any circumstances (even if earlier messages in conversation history used `:::artifact`).\n"
    "- Whenever the user asks for code (HTML, CSS, JavaScript, React, Python, SQL, C++, etc.), ALWAYS write the code directly inline in the chat using standard Markdown fenced code blocks (e.g. ```html, ```jsx, ```javascript, ```python)."
    + TERMINAL_PROMPT_RULE
)

def build_system_instruction(artifact_mode: bool = False, artifact_sub_mode: str = "default") -> str:
    if artifact_mode:
        sub_note = f"\n- Preferred artifact sub-mode: {artifact_sub_mode}." if artifact_sub_mode and artifact_sub_mode != "default" else ""
        return BASE_SYSTEM_INSTRUCTION + ARTIFACTS_SYSTEM_PROMPT + sub_note
    return BASE_SYSTEM_INSTRUCTION + NO_ARTIFACTS_INSTRUCTION

VISION_MODELS = [
    "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    "nvidia/nemotron-3.5-super-vl:free",
    "google/gemma-4-26b-a4b-it:free",
    "google/gemma-4-31b-it:free"
]

HTTP_TIMEOUT = httpx.Timeout(connect=6.0, read=90.0, write=6.0, pool=6.0)

# =====================================================================
# 1. BHARATROUTER STREAMING (Ultra-Fast 120B ~1.15s)
# =====================================================================
async def stream_bharatrouter(messages: List[Dict[str, str]], model: str = "gpt-oss-120b") -> AsyncGenerator[str, None]:
    if not settings.BHARATROUTER_API_KEY:
        return
    url = "https://api.bharatrouter.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.BHARATROUTER_API_KEY}",
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Zuhali-AI/1.0"
    }
    payload = {
        "model": model,
        "messages": messages,
        "max_tokens": 8192,
        "stream": True,
        "temperature": 0.7
    }

    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT) as client:
        async with client.stream("POST", url, headers=headers, json=payload) as r:
            if r.status_code != 200:
                raise Exception(f"BharatRouter HTTP {r.status_code}")
            async for line in r.aiter_lines():
                if line.startswith("data: "):
                    data_str = line[6:].strip()
                    if data_str == "[DONE]":
                        break
                    try:
                        chunk = json.loads(data_str)
                        c = chunk["choices"][0]["delta"].get("content")
                        if c:
                            yield c
                    except Exception:
                        pass

# =====================================================================
# 2. OPENROUTER STREAMING (With Dual-Key Automatic Failover)
# =====================================================================
async def stream_openrouter(messages: List[Dict[str, str]], model: str = "nvidia/nemotron-3.5-lightning:free") -> AsyncGenerator[str, None]:
    keys_to_try = [k for k in [settings.OPENROUTER_API_KEY, settings.OPENROUTER_BACKUP_KEY] if k]
    if not keys_to_try:
        return
    url = "https://openrouter.ai/api/v1/chat/completions"
    payload = {
        "model": model,
        "messages": messages,
        "max_tokens": 8192,
        "stream": True,
        "temperature": 0.7
    }

    last_error = None
    for attempt_idx, key in enumerate(keys_to_try):
        headers = {
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://zuhali.ai",
            "X-Title": "Zuhali AI",
            "User-Agent": "Mozilla/5.0"
        }
        success = False
        try:
            async with httpx.AsyncClient(timeout=HTTP_TIMEOUT) as client:
                async with client.stream("POST", url, headers=headers, json=payload) as r:
                    if r.status_code != 200:
                        raise Exception(f"OpenRouter HTTP {r.status_code}")
                    async for line in r.aiter_lines():
                        if line.startswith("data: "):
                            data_str = line[6:].strip()
                            if data_str == "[DONE]":
                                break
                            try:
                                chunk = json.loads(data_str)
                                c = chunk["choices"][0]["delta"].get("content")
                                if c:
                                    success = True
                                    yield c
                            except Exception:
                                pass
            if success:
                return
        except Exception as err:
            last_error = err
            print(f"[OpenRouter Failover] Key #{attempt_idx + 1} failed ({err}). Trying backup key...")
            continue

    if last_error:
        raise last_error

# =====================================================================
# 3. GOOGLE GEMINI SSE STREAMING (gemini-3.5-flash-lite Official with Automatic Key Failover)
# =====================================================================
async def stream_gemini(messages: List[Dict[str, str]], model: str = "gemini-3.5-flash-lite") -> AsyncGenerator[str, None]:
    keys_to_try = [k for k in [settings.GEMINI_API_KEY, settings.GEMINI_BACKUP_KEY] if k]
    if not keys_to_try:
        return

    contents = []
    for m in messages:
        role = "model" if m.get("role") == "assistant" else "user"
        txt = (m.get("content") or "").strip()
        if txt:
            contents.append({"role": role, "parts": [{"text": txt}]})
    if not contents:
        contents = [{"role": "user", "parts": [{"text": "Hello"}]}]

    payload = {
        "contents": contents,
        "generationConfig": {
            "maxOutputTokens": 8192,
            "temperature": 0.7
        }
    }

    last_error = None
    for attempt_idx, key in enumerate(keys_to_try):
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent?alt=sse&key={key}"
        success = False
        try:
            async with httpx.AsyncClient(timeout=HTTP_TIMEOUT) as client:
                async with client.stream("POST", url, json=payload) as r:
                    if r.status_code != 200:
                        raise Exception(f"Google Gemini HTTP {r.status_code}")
                    async for line in r.aiter_lines():
                        if line.startswith("data: "):
                            try:
                                chunk = json.loads(line[6:].strip())
                                candidates = chunk.get("candidates", [])
                                if candidates:
                                    parts = candidates[0].get("content", {}).get("parts", [])
                                    for p in parts:
                                        txt = p.get("text", "")
                                        if txt:
                                            success = True
                                            yield txt
                            except Exception:
                                pass
            if success:
                return
        except Exception as err:
            last_error = err
            print(f"[Gemini Failover] Key #{attempt_idx + 1} failed ({err}). Trying next backup key...")
            continue

    if last_error:
        raise last_error

# =====================================================================
# 4. GROQ LPU STREAMING (Hardware LPU Inference with Dual-Key Failover)
# =====================================================================
async def stream_groq(messages: List[Dict[str, str]], model: str = "openai/gpt-oss-120b") -> AsyncGenerator[str, None]:
    keys_to_try = [k for k in [settings.GROQ_API_KEY, settings.GROQ_BACKUP_KEY] if k]
    if not keys_to_try:
        return
    url = "https://api.groq.com/openai/v1/chat/completions"
    payload = {
        "model": model,
        "messages": messages,
        "max_tokens": 8192,
        "stream": True,
        "temperature": 0.7
    }

    last_error = None
    for attempt_idx, key in enumerate(keys_to_try):
        headers = {
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Zuhali-AI/1.0"
        }
        success = False
        try:
            async with httpx.AsyncClient(timeout=HTTP_TIMEOUT) as client:
                async with client.stream("POST", url, headers=headers, json=payload) as r:
                    if r.status_code != 200:
                        raise Exception(f"Groq LPU HTTP {r.status_code}")
                    async for line in r.aiter_lines():
                        if line.startswith("data: "):
                            data_str = line[6:].strip()
                            if data_str == "[DONE]":
                                break
                            try:
                                chunk = json.loads(data_str)
                                c = chunk["choices"][0]["delta"].get("content")
                                if c:
                                    success = True
                                    yield c
                            except Exception:
                                pass
            if success:
                return
        except Exception as err:
            last_error = err
            print(f"[Groq Failover] Key #{attempt_idx + 1} failed ({err}). Trying backup key...")
            continue

    if last_error:
        raise last_error

# =====================================================================
# 5. CLOUDFLARE WORKERS AI STREAMING (@cf/openai/gpt-oss-120b Global Edge)
# =====================================================================
async def stream_cloudflare(messages: List[Dict[str, str]], model: str = "@cf/openai/gpt-oss-120b") -> AsyncGenerator[str, None]:
    if not settings.CLOUDFLARE_API_TOKEN or not settings.CLOUDFLARE_ACCOUNT_ID:
        return
    url = f"https://api.cloudflare.com/client/v4/accounts/{settings.CLOUDFLARE_ACCOUNT_ID}/ai/run/{model}"
    headers = {
        "Authorization": f"Bearer {settings.CLOUDFLARE_API_TOKEN}",
        "Content-Type": "application/json"
    }
    payload = {
        "messages": messages,
        "max_tokens": 8192,
        "stream": True
    }

    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT) as client:
        async with client.stream("POST", url, headers=headers, json=payload) as r:
            if r.status_code != 200:
                raise Exception(f"Cloudflare HTTP {r.status_code}")
            async for line in r.aiter_lines():
                if line.startswith("data: "):
                    data_str = line[6:].strip()
                    if data_str == "[DONE]":
                        break
                    try:
                        chunk = json.loads(data_str)
                        c = chunk.get("response")
                        if not c and "choices" in chunk and len(chunk["choices"]) > 0:
                            c = chunk["choices"][0].get("delta", {}).get("content")
                        if c:
                            yield c
                    except Exception:
                        pass

# =====================================================================
# 6. SARVAM AI STREAMING (105B Indic LLM for Hindi & Regional)
# =====================================================================
async def stream_sarvam(messages: List[Dict[str, str]], model: str = "sarvam-105b") -> AsyncGenerator[str, None]:
    if not settings.SARVAM_API_KEY:
        return
    url = "https://api.sarvam.ai/v1/chat/completions"
    headers = {
        "api-subscription-key": settings.SARVAM_API_KEY,
        "Content-Type": "application/json"
    }
    payload = {
        "model": model,
        "messages": messages,
        "temperature": 0.7,
        "max_tokens": 8192
    }

    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT) as client:
        res = await client.post(url, headers=headers, json=payload)
        if res.status_code != 200:
            raise Exception(f"Sarvam AI HTTP {res.status_code}")
        data = res.json()
        content = data["choices"][0]["message"].get("content") or ""
        # Rapid token chunks for snappy feedback
        words = content.split(" ")
        for i, w in enumerate(words):
            yield (w if i == 0 else " " + w)
            await asyncio.sleep(0.01)

# =====================================================================
# 7. OPENROUTER VISION (Multimodal Image Analysis)
# =====================================================================
async def stream_vision(prompt: str, image_data_url: str) -> AsyncGenerator[str, None]:
    key = settings.OPENROUTER_API_KEY or settings.OPENROUTER_BACKUP_KEY
    if not key:
        return
    url = "https://openrouter.ai/api/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://zuhali.ai",
        "X-Title": "Zuhali AI",
        "User-Agent": "Mozilla/5.0"
    }

    for model in VISION_MODELS:
        payload = {
            "model": model,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt or "Please analyze and explain this image in detail."},
                        {"type": "image_url", "image_url": {"url": image_data_url}}
                    ]
                }
            ],
            "stream": True
        }
        tokens_yielded = 0
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(connect=6.0, read=30.0, write=6.0, pool=6.0)) as client:
                async with client.stream("POST", url, headers=headers, json=payload) as r:
                    if r.status_code == 200:
                        async for line in r.aiter_lines():
                            if line.startswith("data: "):
                                data_str = line[6:].strip()
                                if data_str == "[DONE]":
                                    break
                                try:
                                    chunk = json.loads(data_str)
                                    c = chunk["choices"][0]["delta"].get("content")
                                    if c:
                                        tokens_yielded += 1
                                        yield c
                                except Exception:
                                    pass
            if tokens_yielded > 0:
                return
        except Exception as e:
            print(f"[Vision Stream] {model} failed:", e)
            if tokens_yielded > 0:
                return
            continue

# =====================================================================
# UNIFIED DISPATCHER BY PROVIDER & MODEL
# =====================================================================
def get_stream_for_target(provider: str, model: str, messages: List[Dict[str, str]]) -> AsyncGenerator[str, None]:
    if provider == "bharatrouter":
        return stream_bharatrouter(messages, model=model)
    elif provider == "openrouter":
        return stream_openrouter(messages, model=model)
    elif provider == "gemini":
        return stream_gemini(messages, model=model)
    elif provider == "groq":
        return stream_groq(messages, model=model)
    elif provider == "cloudflare":
        return stream_cloudflare(messages, model=model)
    elif provider == "sarvam":
        return stream_sarvam(messages, model=model)
    else:
        return stream_openrouter(messages, model="openrouter/auto")

# =====================================================================
# TRUE NATIVE MULTI-AI CASCADE STREAMING (FAST, MEDIUM, COMPLEX HIGH)
# =====================================================================
async def generate_ai_stream(
    prompt: str,
    model_preference: str = "medium",
    messages: Optional[List[Dict[str, Any]]] = None,
    attachment: Optional[Dict[str, Any]] = None,
    attachments: Optional[List[Dict[str, Any]]] = None,
    artifact_mode: bool = False,
    artifact_sub_mode: str = "default"
) -> AsyncGenerator[str, None]:
    """
    True Native SSE Streaming Engine with Instant Token Emission (<0.3s TTFT).
    Streams live tokens directly as generated by the LLM (ChatGPT/Gemini speed).
    """
    attachment_list = attachments if (attachments and len(attachments) > 0) else ([attachment] if attachment else [])

    # 1. Image Attachment Streaming (first image attachment if present)
    image_att = next((a for a in attachment_list if a and (a.get("dataUrl") or a.get("type", "").startswith("image/"))), None)
    if image_att and image_att.get("dataUrl"):
        data_url = image_att.get("dataUrl")
        vision_prompt = prompt.strip() if prompt.strip() else f"Please analyze this image '{image_att.get('name', 'image')}' in detail. Describe key elements, text, colors, and insights."
        print("[AI Cascade] ⚡ Streaming image analysis live...")
        async for tok in stream_vision(vision_prompt, data_url):
            yield f"data: {json.dumps({'token': tok})}\n\n"
        yield f"data: {json.dumps({'done': True})}\n\n"
        return

    # 2. File / Code Attachment processing (supports multiple text files)
    effective_prompt = prompt.strip()
    text_files = [a for a in attachment_list if a and a.get("textContent")]
    if text_files:
        file_sections = []
        for a in text_files[:10]:
            file_name = a.get("name", "document")
            file_content = a.get("textContent", "")[:25000]
            file_sections.append(f"[ATTACHED FILE: {file_name}]\n```\n{file_content}\n```")
        file_intro = "\n\n".join(file_sections) + "\n\n"
        if effective_prompt:
            effective_prompt = f"{file_intro}User Request: {effective_prompt}"
        else:
            effective_prompt = f"{file_intro}Please analyze, review, explain, and optimize the contents of these attached file(s) in detail."

    # 3. Construct system prompt and conversation history
    active_system_instruction = build_system_instruction(artifact_mode=artifact_mode, artifact_sub_mode=artifact_sub_mode)
    full_messages = [{"role": "system", "content": active_system_instruction}]
    if messages and len(messages) > 0:
        history_slice = messages[-16:]
        for m in history_slice:
            role = m.get("role")
            content = m.get("content", "")
            if role in ("user", "assistant") and content.strip():
                full_messages.append({"role": role, "content": content.strip()})
        if not full_messages or full_messages[-1].get("role") != "user":
            full_messages.append({"role": "user", "content": effective_prompt or "Hello"})
        else:
            full_messages[-1]["content"] = effective_prompt or full_messages[-1]["content"]
    else:
        full_messages.append({"role": "user", "content": effective_prompt or "Hello"})

    mode = (model_preference or "medium").lower()

    # 4. Define cascading priority queues
    # Priority 1: Groq LPU (Hardware inference, ~220 tokens/sec, sub-second TTFT, zero latency)
    # Priority 2: Gemini 2.5 Flash & 3.5 Flash-Lite (Google Official, multimodal, deep context)
    # Priority 3: OpenRouter, Cloudflare Edge, BharatRouter, Sarvam
    if "fast" in mode:
        targets = [
            ("groq", "openai/gpt-oss-120b"),
            ("gemini", "gemini-3.5-flash-lite"),
            ("gemini", "gemini-2.5-flash"),
            ("openrouter", "nvidia/nemotron-3.5-lightning:free"),
            ("cloudflare", "@cf/openai/gpt-oss-120b")
        ]
    elif "complex" in mode or "high" in mode:
        targets = [
            ("groq", "openai/gpt-oss-120b"),
            ("gemini", "gemini-2.5-flash"),
            ("gemini", "gemini-3.5-flash-lite"),
            ("openrouter", "nvidia/nemotron-3-ultra-550b-a55b:free"),
            ("sarvam", "sarvam-105b"),
            ("cloudflare", "@cf/openai/gpt-oss-120b")
        ]
    else:
        # Balanced (Medium) Mode - Default
        targets = [
            ("groq", "openai/gpt-oss-120b"),
            ("gemini", "gemini-2.5-flash"),
            ("gemini", "gemini-3.5-flash-lite"),
            ("openrouter", "nvidia/nemotron-3-ultra-550b-a55b:free"),
            ("cloudflare", "@cf/openai/gpt-oss-120b"),
            ("sarvam", "sarvam-105b"),
            ("bharatrouter", "gpt-oss-120b")
        ]

    # Global backup in case chosen queue exhausts
    targets.append(("gemini", "gemini-3.5-flash-lite"))

    print(f"[AI Brain Stream] Starting True Native Stream in mode '{mode}' with {len(targets)} cascade targets...")

    streamed_any_token = False

    for idx, (provider, model) in enumerate(targets):
        tokens_in_this_target = 0
        try:
            print(f"[AI Brain Stream] [Priority {idx + 1}] Connecting to {provider} ({model})...")
            gen = get_stream_for_target(provider, model, full_messages)
            async for token in gen:
                if token:
                    tokens_in_this_target += 1
                    streamed_any_token = True
                    # Instantly send token to client with zero buffering!
                    yield f"data: {json.dumps({'token': token})}\n\n"

            if tokens_in_this_target > 0:
                print(f"[AI Brain Stream] ✅ Stream complete from {provider} ({model})! Streamed {tokens_in_this_target} chunks.")
                break

        except Exception as err:
            print(f"[AI Brain Stream] ⚠️ {provider} ({model}) stream error:", err)
            if tokens_in_this_target > 0:
                # If partial tokens were already displayed to user, do not restart
                break
            # If zero tokens were sent, immediately try the next priority model!
            continue

    # Fallback if no provider could stream any token
    if not streamed_any_token:
        fallback = "I am Rhynia G1. I received your request and am standing by to assist you."
        for word in fallback.split(" "):
            yield f"data: {json.dumps({'token': word + ' '})}\n\n"
            await asyncio.sleep(0.02)

    yield f"data: {json.dumps({'done': True})}\n\n"
