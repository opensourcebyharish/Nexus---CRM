from typing import Optional
from sqlalchemy.orm import Session
from app.models.audit import Notification


def create_notification(
    db: Session,
    organization_id: int,
    user_id: int,
    title: str,
    message: str,
    category: str = "system",
    link: Optional[str] = None,
) -> Notification:
    notif = Notification(
        organization_id=organization_id,
        user_id=user_id,
        title=title,
        message=message,
        category=category,
        link=link,
    )
    db.add(notif)
    return notif
