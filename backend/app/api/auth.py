import re
import secrets
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.rate_limit import rate_limit_auth
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_password_hash,
    verify_password,
)
from app.core.seed import ensure_roles_and_permissions
from app.models.crm import Pipeline
from app.models.user import Organization, User
from app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserBrief,
)
from app.schemas.common import MessageResponse
from app.services.audit_service import log_audit

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _slugify(name: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "org"
    return f"{base}-{secrets.token_hex(3)}"


def _to_user_brief(user: User) -> UserBrief:
    role_name = user.role.name if user.role else "Sales Representative"
    perms = [p.code for p in (user.role.permissions if user.role else [])]
    org_name = user.organization.name if user.organization else "Nexus Organization"
    return UserBrief(
        id=user.id,
        email=user.email,
        first_name=user.first_name,
        last_name=user.last_name,
        full_name=user.full_name,
        job_title=user.job_title,
        role_name=role_name,
        organization_id=user.organization_id,
        organization_name=org_name,
        permissions=perms,
        theme_preference=user.theme_preference,
        email_notifications=user.email_notifications,
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit_auth)])
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email is already registered")

    roles_map = ensure_roles_and_permissions(db)
    org = Organization(name=payload.organization_name, slug=_slugify(payload.organization_name))
    db.add(org)
    db.flush()

    default_pipeline = Pipeline(organization_id=org.id, name="Standard Sales Pipeline", is_default=1)
    db.add(default_pipeline)

    admin_role = roles_map["Super Admin"]
    user = User(
        organization_id=org.id,
        role_id=admin_role.id,
        email=payload.email.lower(),
        hashed_password=get_password_hash(payload.password),
        first_name=payload.first_name,
        last_name=payload.last_name,
        job_title=payload.job_title or "Founder / Admin",
    )
    db.add(user)
    db.flush()

    log_audit(
        db,
        organization_id=org.id,
        user_id=user.id,
        action="USER_REGISTERED",
        resource_type="user",
        resource_id=user.id,
        details=f"Created organization {org.name}",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(user)

    access_token = create_access_token(user.id, {"org_id": org.id, "role": admin_role.name})
    refresh_token = create_refresh_token(user.id, {"org_id": org.id})
    return TokenResponse(access_token=access_token, refresh_token=refresh_token, user=_to_user_brief(user))


@router.post("/login", response_model=TokenResponse, dependencies=[Depends(rate_limit_auth)])
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is inactive")

    log_audit(
        db,
        organization_id=user.organization_id,
        user_id=user.id,
        action="USER_LOGIN",
        resource_type="user",
        resource_id=user.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()

    role_name = user.role.name if user.role else "Sales Representative"
    access_token = create_access_token(user.id, {"org_id": user.organization_id, "role": role_name})
    refresh_token = create_refresh_token(user.id, {"org_id": user.organization_id})
    return TokenResponse(access_token=access_token, refresh_token=refresh_token, user=_to_user_brief(user))


@router.post("/refresh", response_model=TokenResponse)
def refresh_token(payload: RefreshRequest, db: Session = Depends(get_db)):
    decoded = decode_token(payload.refresh_token)
    if not decoded or decoded.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

    user_id = decoded.get("sub")
    user = db.query(User).filter(User.id == int(user_id)).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")

    role_name = user.role.name if user.role else "Sales Representative"
    new_access = create_access_token(user.id, {"org_id": user.organization_id, "role": role_name})
    new_refresh = create_refresh_token(user.id, {"org_id": user.organization_id})
    return TokenResponse(access_token=new_access, refresh_token=new_refresh, user=_to_user_brief(user))


@router.post("/logout", response_model=MessageResponse)
def logout(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    log_audit(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="USER_LOGOUT",
        resource_type="user",
        resource_id=current_user.id,
    )
    db.commit()
    return MessageResponse(message="Logged out successfully")


@router.post("/forgot-password", response_model=MessageResponse, dependencies=[Depends(rate_limit_auth)])
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if user:
        token = secrets.token_urlsafe(32)
        user.reset_token = token
        db.commit()
    return MessageResponse(
        message="If an account with that email exists, password reset instructions have been generated."
    )


@router.post("/reset-password", response_model=MessageResponse, dependencies=[Depends(rate_limit_auth)])
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.reset_token == payload.token).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    user.hashed_password = get_password_hash(payload.new_password)
    user.reset_token = None
    db.commit()
    return MessageResponse(message="Password has been reset successfully")


@router.get("/me", response_model=UserBrief)
def get_me(current_user: User = Depends(get_current_user)):
    return _to_user_brief(current_user)
