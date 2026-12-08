from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.user import User


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    """Resolve the signed-in Google identity to its persisted application account."""
    session = request.scope.get("session")
    google_sub = session.get("google_sub") if isinstance(session, dict) else None
    if not isinstance(google_sub, str) or not google_sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sign in with Google to access tasks.",
        )

    user = db.scalar(select(User).where(User.google_sub == google_sub))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your sign-in session is no longer valid. Sign in again.",
        )
    return user
