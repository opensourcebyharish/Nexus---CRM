from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_permission
from app.core.security import get_password_hash, verify_password
from app.core.seed import ensure_roles_and_permissions
from app.models.user import Role, User
from app.schemas.common import MessageResponse
from app.schemas.user import PasswordChange, ProfileUpdate, RoleOut, UserCreate, UserOut, UserUpdate
from app.services.audit_service import log_audit

router = APIRouter(prefix="/users", tags=["Users & Roles"])


def _to_user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        first_name=user.first_name,
        last_name=user.last_name,
        full_name=user.full_name,
        phone=user.phone,
        job_title=user.job_title,
        role_name=user.role.name if user.role else "Sales Representative",
        organization_id=user.organization_id,
        is_active=user.is_active,
        theme_preference=user.theme_preference,
        email_notifications=user.email_notifications,
        created_at=user.created_at,
    )


@router.get("", response_model=List[UserOut])
def list_users(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    users = (
        db.query(User)
        .filter(User.organization_id == current_user.organization_id)
        .order_by(User.created_at.desc())
        .all()
    )
    return [_to_user_out(u) for u in users]


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    current_user: User = Depends(require_permission("users:manage")),
    db: Session = Depends(get_db),
):
    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(status_code=400, detail="Email already exists")

    roles_map = ensure_roles_and_permissions(db)
    role = roles_map.get(payload.role_name)
    if not role:
        raise HTTPException(status_code=400, detail=f"Invalid role: {payload.role_name}")

    new_user = User(
        organization_id=current_user.organization_id,
        role_id=role.id,
        email=payload.email.lower(),
        hashed_password=get_password_hash(payload.password),
        first_name=payload.first_name,
        last_name=payload.last_name,
        phone=payload.phone,
        job_title=payload.job_title,
    )
    db.add(new_user)
    db.flush()

    log_audit(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="USER_CREATED",
        resource_type="user",
        resource_id=new_user.id,
        details=f"Added {new_user.email} as {role.name}",
    )
    db.commit()
    db.refresh(new_user)
    return _to_user_out(new_user)


@router.put("/me/profile", response_model=UserOut)
def update_my_profile(
    payload: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(current_user, field, val)
    db.commit()
    db.refresh(current_user)
    return _to_user_out(current_user)


@router.post("/me/change-password", response_model=MessageResponse)
def change_my_password(
    payload: PasswordChange,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    current_user.hashed_password = get_password_hash(payload.new_password)
    db.commit()
    return MessageResponse(message="Password updated successfully")


@router.put("/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: UserUpdate,
    current_user: User = Depends(require_permission("users:manage")),
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .filter(User.id == user_id, User.organization_id == current_user.organization_id)
        .first()
    )
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    data = payload.model_dump(exclude_unset=True)
    if "role_name" in data:
        role = db.query(Role).filter(Role.name == data.pop("role_name")).first()
        if not role:
            raise HTTPException(status_code=400, detail="Invalid role")
        user.role_id = role.id

    for field, val in data.items():
        setattr(user, field, val)

    log_audit(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="USER_UPDATED",
        resource_type="user",
        resource_id=user.id,
    )
    db.commit()
    db.refresh(user)
    return _to_user_out(user)


@router.get("/roles", response_model=List[RoleOut])
def list_roles(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_roles_and_permissions(db)
    roles = db.query(Role).order_by(Role.id.asc()).all()
    return [
        RoleOut(
            id=r.id,
            name=r.name,
            description=r.description,
            permissions=[p.code for p in r.permissions],
        )
        for r in roles
    ]
