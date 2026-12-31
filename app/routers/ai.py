from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import Doubt, DoubtReply, KnowledgeChunk, Project, User
from app.services.gemini_ai import (
    answer_project_question,
    embed_text,
    generate_draft_tasks,
    summarize_doubt_thread,
)
from app.services.groq_ai import (
    groq_answer_question,
    groq_draft_tasks,
    groq_summarize_doubt,
)

router = APIRouter(prefix="/projects/{project_id}/ai", tags=["ai"])


class SummarizeDoubtRequest(BaseModel):
    doubt_id: int
    provider: str = Field(default="gemini")  # "gemini" | "groq"


class DraftTasksRequest(BaseModel):
    notes: str = Field(min_length=3)
    provider: str = Field(default="gemini")  # "gemini" | "groq"


class IndexKnowledgeRequest(BaseModel):
    source_type: str = Field(default="note", max_length=30)  # spec | note | doubt_resolution
    source_id: int = Field(default=0)
    title: str = Field(min_length=1, max_length=255)
    content: str = Field(min_length=5)


class AskProjectRequest(BaseModel):
    question: str = Field(min_length=2)
    provider: str = Field(default="gemini")  # "gemini" | "groq"


@router.post("/summarize-doubt")
def summarize_doubt(
    project_id: int,
    payload: SummarizeDoubtRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    doubt = db.query(Doubt).filter(Doubt.id == payload.doubt_id, Doubt.project_id == project_id).first()
    if not doubt:
        raise HTTPException(status_code=404, detail="Doubt not found")

    replies = db.query(DoubtReply).filter(DoubtReply.doubt_id == doubt.id).order_by(DoubtReply.id.asc()).all()
    reply_texts = [r.body for r in replies]
    accepted_text = next((r.body for r in replies if r.id == doubt.accepted_reply_id), None)

    try:
        if payload.provider.lower() == "groq":
            return groq_summarize_doubt(doubt.title, doubt.body, reply_texts, accepted_text)
        return summarize_doubt_thread(doubt.title, doubt.body, reply_texts, accepted_text)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI error ({payload.provider}): {exc}")


@router.post("/draft-tasks")
def draft_tasks(
    project_id: int,
    payload: DraftTasksRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    try:
        if payload.provider.lower() == "groq":
            tasks = groq_draft_tasks(project.name, payload.notes)
        else:
            tasks = generate_draft_tasks(project.name, payload.notes)
        return {"tasks": tasks}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI error ({payload.provider}): {exc}")


@router.post("/index-knowledge", status_code=201)
def index_knowledge(
    project_id: int,
    payload: IndexKnowledgeRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    try:
        vec = embed_text(f"{payload.title}\n\n{payload.content}", task_type="RETRIEVAL_DOCUMENT")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Gemini embedding error: {exc}")

    chunk = KnowledgeChunk(
        project_id=project_id,
        source_type=payload.source_type,
        source_id=payload.source_id,
        title=payload.title.strip(),
        content=payload.content.strip(),
        embedding=vec,
    )
    db.add(chunk)
    db.commit()
    db.refresh(chunk)
    return {"id": chunk.id, "title": chunk.title, "source_type": chunk.source_type}


@router.post("/ask")
def ask_project(
    project_id: int,
    payload: AskProjectRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    try:
        q_vec = embed_text(payload.question, task_type="RETRIEVAL_QUERY")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Gemini embedding error: {exc}")

    top_chunks = (
        db.query(KnowledgeChunk)
        .filter(KnowledgeChunk.project_id == project_id, KnowledgeChunk.embedding.isnot(None))
        .order_by(KnowledgeChunk.embedding.cosine_distance(q_vec))
        .limit(4)
        .all()
    )

    context_items = [
        {
            "source_type": c.source_type,
            "source_id": c.source_id,
            "title": c.title,
            "content": c.content,
        }
        for c in top_chunks
    ]

    try:
        if payload.provider.lower() == "groq":
            return groq_answer_question(payload.question, context_items)
        return answer_project_question(payload.question, context_items)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI error ({payload.provider}): {exc}")