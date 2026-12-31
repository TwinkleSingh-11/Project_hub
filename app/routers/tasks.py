from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import Project, Task, User
from app.schemas import TaskCreate, TaskOut, TaskUpdate

router = APIRouter(prefix="/projects/{project_id}/tasks", tags=["tasks"])


def _recalculate_project_progress(db: Session, project: Project) -> None:
    tasks = db.query(Task).filter(Task.project_id == project.id).all()
    if not tasks:
        project.progress_pct = 0
        project.status_health = "on_track"
        return

    done_count = sum(1 for t in tasks if t.status == "done")
    blocked_count = sum(1 for t in tasks if t.status == "blocked")
    project.progress_pct = round((done_count / len(tasks)) * 100)

    if blocked_count >= 2:
        project.status_health = "delayed"
    elif blocked_count == 1:
        project.status_health = "at_risk"
    else:
        project.status_health = "on_track"


@router.post("", response_model=TaskOut, status_code=201)
def create_task(
    project_id: int,
    payload: TaskCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    task = Task(
        project_id=project_id,
        title=payload.title.strip(),
        description=payload.description,
        status=payload.status,
        priority=payload.priority,
        assignee_id=payload.assignee_id,
        due_date=payload.due_date,
    )
    db.add(task)
    _recalculate_project_progress(db, project)
    db.commit()
    db.refresh(task)
    return task


@router.get("", response_model=list[TaskOut])
def list_tasks(
    project_id: int,
    status_filter: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(Task).filter(Task.project_id == project_id)
    if status_filter:
        query = query.filter(Task.status == status_filter)
    return query.order_by(Task.position.asc(), Task.id.desc()).all()


@router.patch("/{task_id}", response_model=TaskOut)
def update_task(
    project_id: int,
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    task = db.query(Task).filter(Task.id == task_id, Task.project_id == project_id).first()
    if not project or not task:
        raise HTTPException(status_code=404, detail="Task or project not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(task, field, value)

    _recalculate_project_progress(db, project)
    db.commit()
    db.refresh(task)
    return task