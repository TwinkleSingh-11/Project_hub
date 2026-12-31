import json
from google import genai
from google.genai import types

from app.config import settings

EMBEDDING_DIMS = 1536


def _get_client() -> genai.Client:
    if not settings.GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not set in backend .env")
    return genai.Client(api_key=settings.GEMINI_API_KEY)


def embed_text(text: str, task_type: str = "RETRIEVAL_DOCUMENT") -> list[float]:
    client = _get_client()
    result = client.models.embed_content(
        model=settings.GEMINI_EMBEDDING_MODEL,
        contents=text,
        config=types.EmbedContentConfig(
            output_dimensionality=EMBEDDING_DIMS,
            task_type=task_type,
        ),
    )
    if not result.embeddings or not result.embeddings[0].values:
        raise RuntimeError("Empty embedding returned by Gemini")
    return list(result.embeddings[0].values)


def summarize_doubt_thread(title: str, body: str, replies: list[str], accepted_reply: str | None) -> dict:
    client = _get_client()
    replies_text = "\n".join(f"- {r}" for r in replies) if replies else "(No replies yet)"
    prompt = f"""
Summarize this project development doubt thread clearly and concisely.

Doubt Title: {title}
Doubt Details: {body}
Replies:
{replies_text}
Accepted Solution: {accepted_reply or "None marked yet"}

Return ONLY valid JSON matching this exact structure:
{{
  "problem": "1-2 sentence summary of the blocker or question",
  "discussion": "1-2 sentence summary of replies or attempted fixes",
  "resolution": "Current resolution or next step to unblock"
}}
"""
    res = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.2,
        ),
    )
    raw = (res.text or "").strip()
    try:
        parsed = json.loads(raw)
        return {
            "problem": str(parsed.get("problem", "")).strip() or title,
            "discussion": str(parsed.get("discussion", "")).strip() or "No discussion summary available.",
            "resolution": str(parsed.get("resolution", "")).strip() or "Open — needs resolution.",
        }
    except json.JSONDecodeError:
        return {
            "problem": title,
            "discussion": raw or "Summary generated.",
            "resolution": accepted_reply or "See thread above.",
        }


def generate_draft_tasks(project_name: str, notes: str) -> list[dict]:
    client = _get_client()
    prompt = f"""
Break down the following project notes or status update into concrete, actionable development tasks for "{project_name}".

Notes:
{notes}

Return ONLY valid JSON as a list of objects (3 to 6 tasks max), each with:
- "title": short actionable task title
- "description": 1 sentence of scope
- "priority": one of "low", "medium", "high", "critical"

Example format:
[
  {{"title": "Set up JWT refresh flow", "description": "Add token expiry handling on login and API requests.", "priority": "high"}}
]
"""
    res = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.3,
        ),
    )
    raw = (res.text or "").strip()
    try:
        data = json.loads(raw)
        if not isinstance(data, list):
            return []
        cleaned = []
        for item in data:
            if isinstance(item, dict) and item.get("title"):
                prio = str(item.get("priority", "medium")).lower()
                if prio not in {"low", "medium", "high", "critical"}:
                    prio = "medium"
                cleaned.append(
                    {
                        "title": str(item["title"]).strip()[:255],
                        "description": str(item.get("description", "")).strip(),
                        "priority": prio,
                    }
                )
        return cleaned
    except json.JSONDecodeError:
        return []


def answer_project_question(question: str, context_items: list[dict]) -> dict:
    client = _get_client()
    if not context_items:
        formatted_ctx = "No project knowledge items have been indexed yet."
    else:
        formatted_ctx = "\n\n".join(
            f"[Source #{i + 1} | {item['source_type']} | {item['title']}]\n{item['content']}"
            for i, item in enumerate(context_items)
        )

    prompt = f"""
Answer the user's question using ONLY the provided project context whenever possible.
If the context does not contain enough information, say clearly what is missing instead of guessing.

Context:
{formatted_ctx}

Question:
{question}
"""
    res = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(temperature=0.2),
    )
    return {
        "answer": (res.text or "Could not generate an answer.").strip(),
        "sources": [
            {
                "source_type": item["source_type"],
                "source_id": item["source_id"],
                "title": item["title"],
            }
            for item in context_items
        ],
    }