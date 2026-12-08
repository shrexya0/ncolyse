import base64
import hashlib
import json
import time
import unittest
from http.cookies import SimpleCookie
from urllib.parse import parse_qs, urlencode, urlsplit
from unittest.mock import patch

from fastapi import FastAPI, HTTPException, Request, Response
from starlette.middleware.sessions import SessionMiddleware
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.api.v1.endpoints import auth
from app.api.v1.dependencies import get_current_user
from app.core.config import Settings
from app.db.database import Base
from app.models.user import User


async def empty_receive():
    return {"type": "http.request", "body": b"", "more_body": False}


def make_request(session=None):
    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "GET",
        "scheme": "http",
        "path": "/api/v1/auth/google",
        "raw_path": b"/api/v1/auth/google",
        "query_string": b"",
        "headers": [],
        "client": ("testclient", 50000),
        "server": ("testserver", 80),
    }
    if session is not None:
        scope["session"] = session
    return Request(scope, receive=empty_receive)


class TestGoogleOAuth(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(bind=self.engine)
        self.db = sessionmaker(bind=self.engine)()
        self.settings = Settings(
            GOOGLE_OAUTH_CLIENT_ID="test-client-id",
            GOOGLE_OAUTH_CLIENT_SECRET="test-client-secret",
            GOOGLE_OAUTH_REDIRECT_URI=(
                "http://localhost:5173/api/v1/auth/google/callback"
            ),
            SESSION_SECRET_KEY="test-session-key-with-at-least-32-characters",
            AUTH_COOKIE_SECURE=False,
            FRONTEND_BASE_URL="http://localhost:5173",
        )

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    async def asgi_request(self, app, path, method="GET", cookie=None):
        parsed = urlsplit(path)
        headers = [(b"host", b"localhost:5173")]
        if cookie:
            headers.append((b"cookie", cookie.encode("ascii")))
        scope = {
            "type": "http",
            "asgi": {"version": "3.0"},
            "http_version": "1.1",
            "method": method,
            "scheme": "http",
            "path": parsed.path,
            "raw_path": parsed.path.encode("ascii"),
            "query_string": parsed.query.encode("ascii"),
            "headers": headers,
            "client": ("testclient", 50000),
            "server": ("localhost", 5173),
        }
        messages = []
        request_sent = False

        async def receive():
            nonlocal request_sent
            if request_sent:
                return {"type": "http.disconnect"}
            request_sent = True
            return {"type": "http.request", "body": b"", "more_body": False}

        async def send(message):
            messages.append(message)

        await app(scope, receive, send)
        response_start = next(message for message in messages if message["type"] == "http.response.start")
        response_body = b"".join(
            message.get("body", b"")
            for message in messages
            if message["type"] == "http.response.body"
        )
        return response_start["status"], dict(response_start["headers"]), response_body

    @staticmethod
    def session_cookie(headers):
        cookie_header = headers.get(b"set-cookie", b"").decode("latin-1")
        cookie = SimpleCookie()
        cookie.load(cookie_header)
        return cookie, f"ncolyse_session={cookie['ncolyse_session'].value}"

    def test_code_exchange_uses_backend_credentials_and_returns_only_subject(self):
        class FakeResponse:
            def __init__(self, body):
                self.body = body

            def __enter__(self):
                return self

            def __exit__(self, *_args):
                return None

            def read(self, _limit):
                return self.body

        with patch.object(
            auth.urllib.request,
            "urlopen",
            side_effect=[
                FakeResponse(b'{"access_token":"server-only-token"}'),
                FakeResponse(
                    b'{"sub":"google-subject","email":"private@example.test",'
                    b'"email_verified":true,"name":"Test User"}'
                ),
            ],
        ) as urlopen:
            identity = auth._exchange_code_for_identity(
                "authorization-code",
                "pkce-verifier",
                self.settings,
            )

        self.assertEqual(
            identity,
            auth.GoogleIdentity(
                subject="google-subject",
                email="private@example.test",
                name="Test User",
            ),
        )
        token_request, userinfo_request = [item.args[0] for item in urlopen.call_args_list]
        token_fields = parse_qs(token_request.data.decode("ascii"))
        self.assertEqual(token_fields["code"], ["authorization-code"])
        self.assertEqual(token_fields["client_secret"], ["test-client-secret"])
        self.assertEqual(
            token_fields["redirect_uri"], [self.settings.GOOGLE_OAUTH_REDIRECT_URI]
        )
        self.assertEqual(token_fields["code_verifier"], ["pkce-verifier"])
        self.assertEqual(
            userinfo_request.get_header("Authorization"),
            "Bearer server-only-token",
        )

    async def test_login_redirect_uses_state_and_pkce(self):
        session = {}
        with patch.object(auth, "get_settings", return_value=self.settings):
            response = await auth.start_google_sign_in(make_request(session))

        self.assertEqual(response.status_code, 303)
        query = parse_qs(urlsplit(response.headers["location"]).query)
        self.assertEqual(query["redirect_uri"], [self.settings.GOOGLE_OAUTH_REDIRECT_URI])
        self.assertEqual(query["code_challenge_method"], ["S256"])
        self.assertEqual(query["state"], [session[auth.OAUTH_STATE_KEY]])

        expected_challenge = base64.urlsafe_b64encode(
            hashlib.sha256(
                session[auth.OAUTH_VERIFIER_KEY].encode("ascii")
            ).digest()
        ).rstrip(b"=").decode("ascii")
        self.assertEqual(query["code_challenge"], [expected_challenge])

    async def test_callback_rejects_mismatched_state_without_exchange(self):
        session = {
            auth.OAUTH_STATE_KEY: "expected",
            auth.OAUTH_VERIFIER_KEY: "verifier",
            auth.OAUTH_STARTED_AT_KEY: 1,
        }
        with (
            patch.object(auth, "get_settings", return_value=self.settings),
            patch.object(auth, "_exchange_code_for_identity") as exchange,
        ):
            response = await auth.google_oauth_callback(
                make_request(session),
                code="authorization-code",
                state="wrong",
            )

        exchange.assert_not_called()
        self.assertEqual(session, {})
        self.assertIn("auth_error=invalid_state", response.headers["location"])

    async def test_callback_sets_only_subject_in_session(self):
        session = {
            auth.OAUTH_STATE_KEY: "matching-state",
            auth.OAUTH_VERIFIER_KEY: "verifier",
            auth.OAUTH_STARTED_AT_KEY: int(time.time()),
        }
        identity = auth.GoogleIdentity(subject="google-subject")
        with (
            patch.object(auth, "get_settings", return_value=self.settings),
            patch.object(
                auth,
                "_exchange_code_for_identity",
                return_value=identity,
            ) as exchange,
        ):
            response = await auth.google_oauth_callback(
                make_request(session),
                code="authorization-code",
                state="matching-state",
                db=self.db,
            )

        exchange.assert_called_once_with(
            "authorization-code", "verifier", self.settings
        )
        self.assertEqual(session, {auth.GOOGLE_SUBJECT_KEY: "google-subject"})
        self.assertIn("auth=success", response.headers["location"])
        self.assertEqual(
            self.db.scalar(
                select(User).where(User.google_sub == "google-subject")
            ).google_sub,
            "google-subject",
        )

    async def test_callback_rejects_expired_state(self):
        session = {
            auth.OAUTH_STATE_KEY: "matching-state",
            auth.OAUTH_VERIFIER_KEY: "verifier",
            auth.OAUTH_STARTED_AT_KEY: (
                int(time.time()) - auth.OAUTH_STATE_MAX_AGE_SECONDS - 1
            ),
        }
        with (
            patch.object(auth, "get_settings", return_value=self.settings),
            patch.object(auth, "_exchange_code_for_identity") as exchange,
        ):
            response = await auth.google_oauth_callback(
                make_request(session),
                code="authorization-code",
                state="matching-state",
            )

        exchange.assert_not_called()
        self.assertIn("auth_error=invalid_state", response.headers["location"])
        self.assertEqual(session, {})

    async def test_sign_out_clears_session(self):
        session = {auth.GOOGLE_SUBJECT_KEY: "google-subject"}
        response = await auth.logout(make_request(session))
        self.assertEqual(response, {"authenticated": False})
        self.assertEqual(session, {})

    def test_task_auth_dependency_rejects_missing_or_unknown_account(self):
        with self.assertRaises(HTTPException) as missing:
            get_current_user(make_request({}), self.db)
        self.assertEqual(missing.exception.status_code, 401)

        with self.assertRaises(HTTPException) as unknown:
            get_current_user(make_request({auth.GOOGLE_SUBJECT_KEY: "not-in-db"}), self.db)
        self.assertEqual(unknown.exception.status_code, 401)

    async def test_oauth_start_fails_when_session_middleware_is_missing(self):
        with patch.object(auth, "get_settings", return_value=self.settings):
            with self.assertRaises(HTTPException) as raised:
                await auth.start_google_sign_in(make_request())
        self.assertEqual(raised.exception.status_code, 503)

    async def test_oauth_is_disabled_when_frontend_and_callback_origins_differ(self):
        settings = self.settings.model_copy(
            update={"FRONTEND_BASE_URL": "https://ncolyse.ooguy.com"}
        )
        with patch.object(auth, "get_settings", return_value=settings):
            auth_status = await auth.get_auth_session(make_request({}), Response())
        self.assertFalse(auth_status["oauth_enabled"])

    async def test_signed_cookie_session_login_status_and_logout(self):
        test_app = FastAPI()
        test_app.add_middleware(
            SessionMiddleware,
            secret_key=self.settings.SESSION_SECRET_KEY,
            session_cookie="ncolyse_session",
            max_age=8 * 60 * 60,
            same_site="lax",
            https_only=False,
        )
        test_app.include_router(auth.router, prefix="/api/v1/auth")
        test_app.dependency_overrides[auth.get_db] = lambda: self.db

        with patch.object(auth, "get_settings", return_value=self.settings):
            status_code, headers, _ = await self.asgi_request(
                test_app, "/api/v1/auth/google"
            )
        self.assertEqual(status_code, 303)
        cookie, request_cookie = self.session_cookie(headers)
        self.assertTrue(cookie["ncolyse_session"]["httponly"])
        self.assertEqual(cookie["ncolyse_session"]["samesite"], "lax")
        state = parse_qs(urlsplit(headers[b"location"].decode()).query)["state"][0]

        identity = auth.GoogleIdentity(subject="google-subject")
        callback_path = "/api/v1/auth/google/callback?" + urlencode(
            {"code": "authorization-code", "state": state}
        )
        with (
            patch.object(auth, "get_settings", return_value=self.settings),
            patch.object(auth, "_exchange_code_for_identity", return_value=identity),
        ):
            status_code, headers, _ = await self.asgi_request(
                test_app, callback_path, cookie=request_cookie
            )
        self.assertEqual(status_code, 303)
        self.assertIn("auth=success", headers[b"location"].decode())
        _, request_cookie = self.session_cookie(headers)

        with patch.object(auth, "get_settings", return_value=self.settings):
            status_code, status_headers, body = await self.asgi_request(
                test_app, "/api/v1/auth/session", cookie=request_cookie
            )
        self.assertEqual(status_code, 200)
        self.assertEqual(status_headers[b"cache-control"], b"no-store")
        self.assertEqual(json.loads(body), {"authenticated": True, "oauth_enabled": True})

        status_code, headers, _ = await self.asgi_request(
            test_app, "/api/v1/auth/logout", method="POST", cookie=request_cookie
        )
        self.assertEqual(status_code, 200)
        self.assertIn(b"expires=", headers[b"set-cookie"].lower())
        self.assertIn(b"1970", headers[b"set-cookie"].lower())
        with patch.object(auth, "get_settings", return_value=self.settings):
            status_code, _, body = await self.asgi_request(
                test_app, "/api/v1/auth/session"
            )
        self.assertEqual(status_code, 200)
        self.assertEqual(json.loads(body), {"authenticated": False, "oauth_enabled": True})


if __name__ == "__main__":
    unittest.main()
