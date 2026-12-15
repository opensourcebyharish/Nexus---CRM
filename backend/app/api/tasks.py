from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_permission
from app.models.user import User
from app.models.workflow import Task
from app.schemas.common import MessageResponse
from app.schemas.task import TaskCreate, TaskOut, TaskUpdate
from app.services.audit_service import log_activity
from app.services.notification_service import create_notification

router = APIRouter(prefix="/tasks", tags=["Tasks & Follow-ups"])


def _to_task_out(task: Task) -> TaskOut:
    now = datetime.now(timezone.utc)
    due = task.due_date
    if due and due.tzinfo is None:
        due = due.replace(tzinfo=timezone.utc)
    is_overdue = bool(not task.is_completed and due and due < now)
    return TaskOut(
        id=task.id,
        organization_id=task.organization_id,
        assigned_to_id=task.assigned_to_id,
        created_by_id=task.created_by_id,
        assigned_to_name=task.assigned_to.full_name if task.assigned_to else None,
        lead_id=task.lead_id,
        customer_id=task.customer_id,
        deal_id=task.deal_id,
        title=task.title,
        description=task.description,
        task_type=task.task_type,
        priority=task.priority,
        due_date=task.due_date,
        is_completed=task.is_completed,
        completed_at=task.completed_at,
        is_overdue=is_overdue,
        created_at=task.created_at,
        updated_at=task.updated_at,
    )


@router.get("", response_model=List[TaskOut])
def list_tasks(
    assigned_to_id: Optional[int] = None,
    is_completed: Optional[bool] = None,
    overdue_only: bool = False,
    current_user: User = Depends(require_permission("tasks:read")),
    db: Session = Depends(get_db),
):
    query = db.query(Task).filter(Task.organization_id == current_user.organization_id)
    if assigned_to_id:
        query = query.filter(Task.assigned_to_id == assigned_to_id)
    if is_completed is not None:
        query = query.filter(Task.is_completed == is_completed)

    tasks = query.order_by(Task.is_completed.asc(), Task.due_date.asc()).all()
    results = [_to_task_out(t) for t in tasks]
    if overdue_only:
        results = [r for r in results if r.is_overdue]
    return results


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    current_user: User = Depends(require_permission("tasks:write")),
    db: Session = Depends(get_db),
):
    assigned_id = payload.assigned_to_id or current_user.id
    task = Task(
        organization_id=current_user.organization_id,
        created_by_id=current_user.id,
        assigned_to_id=assigned_id,
        **payload.model_dump(exclude={"assigned_to_id"}),
    )
    db.add(task)
    db.flush()

    if assigned_id != current_user.id:
        create_notification(
            db,
            organization_id=current_user.organization_id,
            user_id=assigned_id,
            title="New Task Assigned",
            message=f"Task '{task.title}' was assigned to you.",
            category="task",
            link="/tasks",
        )
    db.commit()
    db.refresh(task)
    return _to_task_out(task)


@router.put("/{task_id}", response_model=TaskOut)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    current_user: User = Depends(require_permission("tasks:write")),
    db: Session = Depends(get_db),
):
    task = (
        db.query(Task)
        .filter(Task.id == task_id, Task.organization_id == current_user.organization_id)
        .first()
    )
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(task, field, val)
    db.commit()
    db.refresh(task)
    return _to_task_out(task)


@router.patch("/{task_id}/complete", response_model=TaskOut)
def toggle_complete_task(
    task_id: int,
    current_user: User = Depends(require_permission("tasks:write")),
    db: Session = Depends(get_db),
):
    task = (
        db.query(Task)
        .filter(Task.id == task_id, Task.organization_id == current_user.organization_id)
        .first()
    )
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    task.is_completed = not task.is_completed
    task.completed_at = datetime.now(timezone.utc) if task.is_completed else None

    if task.is_completed:
        entity_type = "customer" if task.customer_id else ("lead" if task.lead_id else "task")
        entity_id = task.customer_id or task.lead_id or task.id
        log_activity(
            db,
            organization_id=current_user.organization_id,
            user_id=current_user.id,
            entity_type=entity_type,
            entity_id=entity_id,
            activity_type="task_completed",
            subject=f"Completed task: {task.title}",
        )

    db.commit()
    db.refresh(task)
    return _to_task_out(task)


@router.delete("/{task_id}", response_model=MessageResponse)
def delete_task(
    task_id: int,
    current_user: User = Depends(require_permission("tasks:delete")),
    db: Session = Depends(get_db),
):
    task = (
        db.query(Task)
        .filter(Task.id == task_id, Task.organization_id == current_user.organization_id)
        .first()
    )
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()
    return MessageResponse(message="Task deleted successfully")
