from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import Doubt, DoubtReply, Project, Task, User
from app.schemas import DoubtCreate, DoubtOut, DoubtReplyCreate, DoubtReplyOut, TaskOut

router = APIRouter(prefix="/projects/{project_id}/doubts", tags=["doubts"])


@router.post("", response_model=DoubtOut, status_code=201)
def create_doubt(
    project_id: int,
    payload: DoubtCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    doubt = Doubt(
        project_id=project_id,
        linked_task_id=payload.linked_task_id,
        author_id=current_user.id,
        title=payload.title.strip(),
        body=payload.body,
        code_snippet=payload.code_snippet,
        status="open",
    )
    db.add(doubt)
    db.commit()
    db.refresh(doubt)
    return doubt


@router.get("", response_model=list[DoubtOut])
def list_doubts(
    project_id: int,
    status_filter: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(Doubt).filter(Doubt.project_id == project_id)
    if status_filter:
        query = query.filter(Doubt.status == status_filter)
    return query.order_by(Doubt.id.desc()).all()


@router.post("/{doubt_id}/replies", response_model=DoubtReplyOut, status_code=201)
def add_reply(
    project_id: int,
    doubt_id: int,
    payload: DoubtReplyCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doubt = db.query(Doubt).filter(Doubt.id == doubt_id, Doubt.project_id == project_id).first()
    if not doubt:
        raise HTTPException(status_code=404, detail="Doubt not found")

    reply = DoubtReply(doubt_id=doubt.id, author_id=current_user.id, body=payload.body)
    if doubt.status == "open":
        doubt.status = "answered"
    db.add(reply)
    db.commit()
    db.refresh(reply)
    return reply


@router.post("/{doubt_id}/accept/{reply_id}", response_model=DoubtOut)
def accept_solution(
    project_id: int,
    doubt_id: int,
    reply_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    doubt = db.query(Doubt).filter(Doubt.id == doubt_id, Doubt.project_id == project_id).first()
    reply = db.query(DoubtReply).filter(DoubtReply.id == reply_id, DoubtReply.doubt_id == doubt_id).first()
    if not doubt or not reply:
        raise HTTPException(status_code=404, detail="Doubt or reply not found")

    doubt.accepted_reply_id = reply.id
    doubt.status = "resolved"
    db.commit()
    db.refresh(doubt)
    return doubt


@router.post("/{doubt_id}/convert-to-task", response_model=TaskOut, status_code=201)
def convert_doubt_to_task(
    project_id: int,
    doubt_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    doubt = db.query(Doubt).filter(Doubt.id == doubt_id, Doubt.project_id == project_id).first()
    if not doubt:
        raise HTTPException(status_code=404, detail="Doubt not found")

    task = Task(
        project_id=project_id,
        title=doubt.title[:255],
        description=f"Converted from Doubt #{doubt.id}:\n\n{doubt.body}",
        status="todo",
        priority="high",
    )
    doubt.linked_task_id = task.id
    db.add(task)
    db.commit()
    db.refresh(task)
    return task