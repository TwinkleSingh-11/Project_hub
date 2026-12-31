import json
from groq import Groq

from app.config import settings


def _get_groq_client() -> Groq:
    if not settings.GROQ_API_KEY:
        raise RuntimeError("GROQ_API_KEY is not set in backend .env")
    return Groq(api_key=settings.GROQ_API_KEY)


def groq_generate_json_or_text(prompt: str, expect_json: bool = False) -> str:
    client = _get_groq_client()
    kwargs = {
        "model": settings.GROQ_MODEL,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.2,
    }
    if expect_json:
        kwargs["response_format"] = {"type": "json_object"}
    resp = client.chat.completions.create(**kwargs)
    return (resp.choices[0].message.content or "").strip()


def groq_summarize_doubt(title: str, body: str, replies: list[str], accepted_reply: str | None) -> dict:
    replies_text = "\n".join(f"- {r}" for r in replies) if replies else "(No replies yet)"
    prompt = f"""
Summarize this project development doubt thread clearly and concisely.

Doubt Title: {title}
Doubt Details: {body}
Replies:
{replies_text}
Accepted Solution: {accepted_reply or "None marked yet"}

Return ONLY valid JSON:
{{
  "problem": "1-2 sentence summary of the blocker or question",
  "discussion": "1-2 sentence summary of replies or attempted fixes",
  "resolution": "Current resolution or next step to unblock"
}}
"""
    raw = groq_generate_json_or_text(prompt, expect_json=True)
    try:
        parsed = json.loads(raw)
        return {
            "problem": str(parsed.get("problem", "")).strip() or title,
            "discussion": str(parsed.get("discussion", "")).strip() or "No discussion summary available.",
            "resolution": str(parsed.get("resolution", "")).strip() or "Open — needs resolution.",
        }
    except json.JSONDecodeError:
        return {"problem": title, "discussion": raw, "resolution": accepted_reply or "See thread above."}


def groq_draft_tasks(project_name: str, notes: str) -> list[dict]:
    prompt = f"""
Break down these project notes into 3 to 6 actionable development tasks for "{project_name}".

Notes:
{notes}

Return ONLY valid JSON as an object with key "tasks":
{{
  "tasks": [
    {{"title": "Short title", "description": "1 sentence scope", "priority": "low|medium|high|critical"}}
  ]
}}
"""
    raw = groq_generate_json_or_text(prompt, expect_json=True)
    try:
        parsed = json.loads(raw)
        items = parsed.get("tasks", []) if isinstance(parsed, dict) else []
        cleaned = []
        for item in items:
            if isinstance(item, dict) and item.get("title"):
                prio = str(item.get("priority", "medium")).lower()
                if prio not in {"low", "medium", "high", "critical"}:
                    prio = "medium"
                cleaned.append({
                    "title": str(item["title"]).strip()[:255],
                    "description": str(item.get("description", "")).strip(),
                    "priority": prio,
                })
        return cleaned
    except json.JSONDecodeError:
        return []


def groq_answer_question(question: str, context_items: list[dict]) -> dict:
    formatted_ctx = (
        "No project knowledge items have been indexed yet."
        if not context_items
        else "\n\n".join(
            f"[Source #{i + 1} | {item['source_type']} | {item['title']}]\n{item['content']}"
            for i, item in enumerate(context_items)
        )
    )
    prompt = f"""
Answer using ONLY the provided project context whenever possible. If information is missing, say so clearly.

Context:
{formatted_ctx}

Question:
{question}
"""
    answer = groq_generate_json_or_text(prompt, expect_json=False)
    return {
        "answer": answer or "Could not generate an answer.",
        "sources": [
            {"source_type": c["source_type"], "source_id": c["source_id"], "title": c["title"]}
            for c in context_items
        ],
    }