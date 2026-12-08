import asyncio
import base64
import hashlib
import hmac
import json
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.database import get_db
from app.models.user import User

router = APIRouter()

GOOGLE_AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_ENDPOINT = "https://openidconnect.googleapis.com/v1/userinfo"
OAUTH_STATE_KEY = "google_oauth_state"
OAUTH_VERIFIER_KEY = "google_oauth_verifier"
OAUTH_STARTED_AT_KEY = "google_oauth_started_at"
GOOGLE_SUBJECT_KEY = "google_sub"
OAUTH_STATE_MAX_AGE_SECONDS = 10 * 60


@dataclass(frozen=True)
class GoogleIdentity:
    subject: str
    email: str | None = None
    name: str | None = None


class OAuthProviderError(Exception):
    """Raised when Google does not return a usable authorization response."""


def _is_valid_frontend_url(value: str) -> bool:
    try:
        parsed = urlsplit(value)
    except ValueError:
        return False
    return (
        parsed.scheme in {"http", "https"}
        and bool(parsed.netloc)
        and parsed.username is None
        and parsed.password is None
        and parsed.path in {"", "/"}
        and not parsed.query
        and not parsed.fragment
        and (parsed.scheme == "https" or parsed.hostname in {"localhost", "127.0.0.1"})
    )


def _oauth_configuration_error(settings: Settings) -> str | None:
    if not settings.GOOGLE_OAUTH_CLIENT_ID or not settings.GOOGLE_OAUTH_CLIENT_SECRET:
        return "Google OAuth client credentials are not configured."
    if not settings.GOOGLE_OAUTH_REDIRECT_URI:
        return "Google OAuth redirect URI is not configured."
    if len(settings.SESSION_SECRET_KEY) < 32:
        return "A session signing key of at least 32 characters is required."

    try:
        redirect = urlsplit(settings.GOOGLE_OAUTH_REDIRECT_URI)
    except ValueError:
        return "Google OAuth redirect URI is invalid."
    if (
        redirect.scheme not in {"http", "https"}
        or not redirect.netloc
        or redirect.username is not None
        or redirect.password is not None
        or redirect.path != "/api/v1/auth/google/callback"
        or redirect.query
        or redirect.fragment
        or (
            redirect.scheme == "http"
            and redirect.hostname not in {"localhost", "127.0.0.1"}
        )
    ):
        return "Google OAuth redirect URI must use the configured callback route."
    if redirect.scheme == "https" and not settings.AUTH_COOKIE_SECURE:
        return "Secure session cookies are required for HTTPS OAuth redirects."
    if redirect.scheme == "http" and settings.AUTH_COOKIE_SECURE:
        return "AUTH_COOKIE_SECURE must be false for local HTTP OAuth redirects."
    if not _is_valid_frontend_url(settings.FRONTEND_BASE_URL):
        return "Frontend base URL must be a valid HTTP or HTTPS origin."
    frontend = urlsplit(settings.FRONTEND_BASE_URL)
    if (redirect.scheme, redirect.netloc) != (frontend.scheme, frontend.netloc):
        return "OAuth redirect URI and frontend base URL must use the same origin."
    return None


def _require_oauth_session(request: Request, settings: Settings) -> dict[str, Any]:
    if _oauth_configuration_error(settings) or "session" not in request.scope:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google sign-in is not configured.",
        )
    return request.session


def _frontend_redirect(settings: Settings, result: str) -> RedirectResponse:
    destination = f"{settings.FRONTEND_BASE_URL.rstrip('/')}/dashboard?{result}"
    return RedirectResponse(destination, status_code=status.HTTP_303_SEE_OTHER)


def _google_json_request(request: urllib.request.Request) -> dict[str, Any]:
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            body = response.read(64 * 1024)
    except (urllib.error.URLError, TimeoutError) as exc:
        raise OAuthProviderError("Google OAuth request failed.") from exc

    try:
        payload = json.loads(body)
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise OAuthProviderError("Google OAuth returned an invalid response.") from exc
    if not isinstance(payload, dict):
        raise OAuthProviderError("Google OAuth returned an invalid response.")
    return payload


def _exchange_code_for_identity(
    code: str,
    code_verifier: str,
    settings: Settings,
) -> GoogleIdentity:
    token_body = urllib.parse.urlencode(
        {
            "code": code,
            "client_id": settings.GOOGLE_OAUTH_CLIENT_ID,
            "client_secret": settings.GOOGLE_OAUTH_CLIENT_SECRET,
            "redirect_uri": settings.GOOGLE_OAUTH_REDIRECT_URI,
            "grant_type": "authorization_code",
            "code_verifier": code_verifier,
        }
    ).encode("ascii")
    token_request = urllib.request.Request(
        GOOGLE_TOKEN_ENDPOINT,
        data=token_body,
        headers={"Accept": "application/json"},
        method="POST",
    )
    token_payload = _google_json_request(token_request)
    access_token = token_payload.get("access_token")
    if not isinstance(access_token, str) or not access_token:
        raise OAuthProviderError("Google OAuth did not return an access token.")

    userinfo_request = urllib.request.Request(
        GOOGLE_USERINFO_ENDPOINT,
        headers={
            "Accept": "application/json",
            "Authorization": f"Bearer {access_token}",
        },
    )
    userinfo = _google_json_request(userinfo_request)
    subject = userinfo.get("sub")
    if not isinstance(subject, str) or not subject:
        raise OAuthProviderError("Google OAuth did not return a user identity.")
    email = userinfo.get("email")
    email_verified = userinfo.get("email_verified") is True
    name = userinfo.get("name")
    return GoogleIdentity(
        subject=subject,
        email=email if email_verified and isinstance(email, str) else None,
        name=name if isinstance(name, str) else None,
    )


def _persist_google_user(db: Session, identity: GoogleIdentity) -> User:
    user = db.scalar(select(User).where(User.google_sub == identity.subject))
    if user is not None:
        if identity.email is not None:
            user.email = identity.email
        if identity.name is not None:
            user.name = identity.name
        db.commit()
        db.refresh(user)
        return user

    user = User(
        google_sub=identity.subject,
        email=identity.email,
        name=identity.name,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        user = db.scalar(select(User).where(User.google_sub == identity.subject))
        if user is None:
            raise
        if identity.email is not None:
            user.email = identity.email
        if identity.name is not None:
            user.name = identity.name
        db.commit()
    db.refresh(user)
    return user


@router.get("/session", tags=["Authentication"])
async def get_auth_session(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict[str, bool]:
    settings = get_settings()
    session = request.scope.get("session", {})
    if not isinstance(session, dict):
        session = {}
    subject = session.get(GOOGLE_SUBJECT_KEY)
    authenticated = (
        isinstance(subject, str)
        and db.scalar(select(User.id).where(User.google_sub == subject)) is not None
    )
    response.headers["Cache-Control"] = "no-store"
    return {
        "authenticated": authenticated,
        "oauth_enabled": _oauth_configuration_error(settings) is None,
    }


@router.get("/google", tags=["Authentication"])
async def start_google_sign_in(request: Request) -> RedirectResponse:
    settings = get_settings()
    session = _require_oauth_session(request, settings)

    state = secrets.token_urlsafe(32)
    code_verifier = secrets.token_urlsafe(64)
    code_challenge = (
        base64.urlsafe_b64encode(hashlib.sha256(code_verifier.encode("ascii")).digest())
        .rstrip(b"=")
        .decode("ascii")
    )
    session[OAUTH_STATE_KEY] = state
    session[OAUTH_VERIFIER_KEY] = code_verifier
    session[OAUTH_STARTED_AT_KEY] = int(time.time())

    query = urllib.parse.urlencode(
        {
            "client_id": settings.GOOGLE_OAUTH_CLIENT_ID,
            "redirect_uri": settings.GOOGLE_OAUTH_REDIRECT_URI,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "code_challenge": code_challenge,
            "code_challenge_method": "S256",
        }
    )
    return RedirectResponse(
        f"{GOOGLE_AUTHORIZATION_ENDPOINT}?{query}",
        status_code=status.HTTP_303_SEE_OTHER,
    )


@router.get("/google/callback", tags=["Authentication"])
async def google_oauth_callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    db: Session = Depends(get_db),
) -> RedirectResponse:
    settings = get_settings()
    session = _require_oauth_session(request, settings)
    expected_state = session.pop(OAUTH_STATE_KEY, None)
    code_verifier = session.pop(OAUTH_VERIFIER_KEY, None)
    started_at = session.pop(OAUTH_STARTED_AT_KEY, None)
    state_age = time.time() - started_at if isinstance(started_at, int) else -1

    if (
        not isinstance(expected_state, str)
        or not isinstance(state, str)
        or not hmac.compare_digest(expected_state, state)
        or state_age < 0
        or state_age > OAUTH_STATE_MAX_AGE_SECONDS
    ):
        session.clear()
        return _frontend_redirect(settings, "auth_error=invalid_state")

    if error or not code or not isinstance(code_verifier, str):
        session.clear()
        return _frontend_redirect(settings, "auth_error=oauth_failed")

    try:
        identity = await asyncio.to_thread(
            _exchange_code_for_identity,
            code,
            code_verifier,
            settings,
        )
    except OAuthProviderError:
        session.clear()
        return _frontend_redirect(settings, "auth_error=oauth_failed")

    _persist_google_user(db, identity)
    session.clear()
    session[GOOGLE_SUBJECT_KEY] = identity.subject
    return _frontend_redirect(settings, "auth=success")


@router.post("/logout", tags=["Authentication"])
async def logout(request: Request) -> dict[str, bool]:
    session = request.scope.get("session")
    if isinstance(session, dict):
        session.clear()
    return {"authenticated": False}
