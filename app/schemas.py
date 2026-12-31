from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: EmailStr
    full_name: str
    created_at: datetime


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class WorkspaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=150)


class WorkspaceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    owner_id: int
    created_at: datetime


class ProjectCreate(BaseModel):
    workspace_id: int
    name: str = Field(min_length=1, max_length=150)
    description: str = ""
    target_date: Optional[date] = None


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    workspace_id: int
    name: str
    description: str
    status_health: str
    progress_pct: int
    target_date: Optional[date]
    created_at: datetime


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str = ""
    status: str = "todo"  # todo | in_progress | blocked | in_review | done
    priority: str = "medium"  # low | medium | high | critical
    assignee_id: Optional[int] = None
    due_date: Optional[datetime] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    assignee_id: Optional[int] = None
    due_date: Optional[datetime] = None
    position: Optional[int] = None


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    project_id: int
    title: str
    description: str
    status: str
    priority: str
    assignee_id: Optional[int]
    due_date: Optional[datetime]
    position: int
    created_at: datetime
    updated_at: datetime


class DoubtCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    body: str = Field(min_length=1)
    code_snippet: Optional[str] = None
    linked_task_id: Optional[int] = None


class DoubtReplyCreate(BaseModel):
    body: str = Field(min_length=1)


class DoubtReplyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    doubt_id: int
    author_id: int
    body: str
    created_at: datetime


class DoubtOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    project_id: int
    linked_task_id: Optional[int]
    author_id: int
    title: str
    body: str
    code_snippet: Optional[str]
    status: str
    accepted_reply_id: Optional[int]
    created_at: datetime
    replies: list[DoubtReplyOut] = []