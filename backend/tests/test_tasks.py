import json
import os
import re
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from google.genai import errors as genai_errors
from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.api.v1.endpoints import tasks as task_endpoints  # noqa: E402
from app.db import database  # noqa: E402
from app.core.config import Settings  # noqa: E402
from app.db.database import Base  # noqa: E402
from app.models.task import Task  # noqa: E402
from app.models.user import User  # noqa: E402
from app.schemas.task import TaskCreate, TaskStatus, TaskUpdate  # noqa: E402
from app.services import gemini_service  # noqa: E402

BASE_URL = os.environ.get("PRIORITASK_TEST_URL", "http://127.0.0.1:8015")


def http_json(method: str, path: str, body: dict | None = None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"} if data is not None else {}
    request = urllib.request.Request(
        f"{BASE_URL}{path}",
        data=data,
        headers=headers,
        method=method,
    )
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            raw = response.read().decode("utf-8")
            return response.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as err:
        with err:
            raw = err.read().decode("utf-8")
            return err.code, (json.loads(raw) if raw else None)


class TestAutomatedAiTaskManager(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        db_path = Path(self.temp_dir.name) / "test.db"
        self.engine = create_engine(
            f"sqlite:///{db_path.as_posix()}",
            connect_args={"check_same_thread": False},
        )
        Base.metadata.create_all(bind=self.engine)
        TestingSession = sessionmaker(
            autocommit=False, autoflush=False, bind=self.engine
        )
        self.db = TestingSession()
        self.user = User(google_sub="test-google-sub")
        self.db.add(self.user)
        self.db.flush()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()
        self.temp_dir.cleanup()

    def _single_analysis_json(
        self,
        *,
        category="Personal",
        priority="High",
        reason="Required today before exam.",
        due_iso=None,
        block="morning",
        confidence="confirmed",
        duration="15 mins",
        immediate=True,
        clarification=None,
    ):
        return json.dumps(
            {
                "category": category,
                "priority": priority,
                "priority_reason": reason,
                "suggested_due_date": due_iso,
                "suggested_schedule_block": block,
                "schedule_confidence": confidence,
                "estimated_duration": duration,
                "requires_immediate_attention": immediate,
                "clarification_question": clarification,
            }
        )

    def test_task_reads_are_scoped_to_the_signed_in_user(self):
        other_user = User(google_sub="another-google-sub")
        own_task = Task(
            owner_id=self.user.id,
            title="My private task",
            priority="Low",
        )
        other_task = Task(
            owner_id=None,
            title="Unassigned legacy task",
            priority="Low",
        )
        self.db.add_all([other_user, own_task, other_task])
        self.db.flush()
        other_user_task = Task(
            owner_id=other_user.id,
            title="Another account's task",
            priority="Low",
        )
        self.db.add(other_user_task)
        self.db.commit()

        visible = task_endpoints.list_tasks(
            category=None,
            priority=None,
            status_filter=None,
            db=self.db,
            current_user=self.user,
        )
        self.assertEqual([task.id for task in visible], [own_task.id])
        pending = task_endpoints.task_service._get_active_pending_tasks(
            self.db,
            self.user.id,
        )
        self.assertEqual([task.id for task in pending], [own_task.id])

        with self.assertRaises(HTTPException) as raised:
            task_endpoints.get_task(
                other_user_task.id,
                db=self.db,
                current_user=self.user,
            )
        self.assertEqual(raised.exception.status_code, 404)

        with self.assertRaises(HTTPException):
            task_endpoints.update_task(
                other_user_task.id,
                TaskUpdate(status=TaskStatus.COMPLETED),
                db=self.db,
                current_user=self.user,
            )
        with self.assertRaises(HTTPException):
            task_endpoints.delete_task(
                other_user_task.id,
                db=self.db,
                current_user=self.user,
            )

    def test_existing_sqlite_tasks_migrate_without_being_assigned(self):
        migration_engine = create_engine("sqlite:///:memory:")
        with migration_engine.begin() as connection:
            connection.execute(text("CREATE TABLE users (id INTEGER PRIMARY KEY)"))
            connection.execute(
                text("CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT NOT NULL)")
            )
            connection.execute(
                text("INSERT INTO tasks (id, title) VALUES (1, 'Existing task')")
            )

        with (
            patch.object(database, "engine", migration_engine),
            patch.object(database, "SQLALCHEMY_DATABASE_URL", "sqlite:///:memory:"),
        ):
            database._ensure_sqlite_columns()

        with migration_engine.connect() as connection:
            columns = {
                row[1] for row in connection.execute(text("PRAGMA table_info(tasks)"))
            }
            task = connection.execute(
                text("SELECT id, title, owner_id FROM tasks WHERE id = 1")
            ).one()
        migration_engine.dispose()

        self.assertIn("owner_id", columns)
        self.assertEqual(tuple(task), (1, "Existing task", None))

    def test_single_and_global_ordering_and_status_toggle(self):
        now_iso = datetime.now(timezone.utc).isoformat()
        next_month_iso = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()

        def mock_generate_content(**kwargs):
            prompt = kwargs["contents"]
            if "All pending tasks" in prompt:
                ids = [int(m) for m in re.findall(r"task_id=(\d+)", prompt)]
                # Expect pen task (second created) ranked #1 above birthday task (first created)
                first_id, second_id = ids[0], ids[1]
                return SimpleNamespace(
                    text=json.dumps(
                        {
                            "ordered_tasks": [
                                {
                                    "task_id": second_id,
                                    "ai_order": 1,
                                    "category": "Personal",
                                    "priority": "High",
                                    "priority_reason": "Exam is today so buying the pen is immediately required.",
                                    "suggested_due_date": now_iso,
                                    "suggested_schedule_block": "morning",
                                    "schedule_confidence": "confirmed",
                                    "estimated_duration": "15 mins",
                                    "requires_immediate_attention": True,
                                    "clarification_question": None,
                                },
                                {
                                    "task_id": first_id,
                                    "ai_order": 2,
                                    "category": "Family",
                                    "priority": "Low",
                                    "priority_reason": "Birthday present is needed next month.",
                                    "suggested_due_date": next_month_iso,
                                    "suggested_schedule_block": "flexible",
                                    "schedule_confidence": "suggested",
                                    "estimated_duration": "1 hour",
                                    "requires_immediate_attention": False,
                                    "clarification_question": None,
                                },
                            ]
                        }
                    )
                )
            if "Buy a pen" in prompt:
                return SimpleNamespace(
                    text=self._single_analysis_json(
                        category="Personal",
                        priority="High",
                        reason="Needed for exam today.",
                        due_iso=now_iso,
                        block="morning",
                        confidence="confirmed",
                        duration="15 mins",
                        immediate=True,
                    )
                )
            return SimpleNamespace(
                text=self._single_analysis_json(
                    category="Family",
                    priority="Low",
                    reason="Birthday is next month.",
                    due_iso=next_month_iso,
                    block="flexible",
                    confidence="suggested",
                    duration="1 hour",
                    immediate=False,
                )
            )

        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = mock_generate_content

        with (
            patch(
                "app.services.gemini_service.get_settings",
                return_value=Settings(GEMINI_API_KEY="test-key"),
            ),
            patch(
                "app.services.gemini_service.genai.Client",
                return_value=mock_client,
            ),
        ):
            t1 = task_endpoints.create_task(
                TaskCreate(title="Buy a birthday present for my mother next month"),
                db=self.db,
                current_user=self.user,
            )
            self.assertEqual(self.db.get(Task, t1.id).owner_id, self.user.id)
            self.assertEqual(t1.ai_order, 1)

            t2 = task_endpoints.create_task(
                TaskCreate(title="Buy a pen for my exam today"),
                db=self.db,
                current_user=self.user,
            )
            self.assertEqual(t2.ai_order, 1)

            ordered = task_endpoints.list_tasks(
                category=None,
                priority=None,
                status_filter=None,
                db=self.db,
                current_user=self.user,
            )
            self.assertEqual([x.id for x in ordered], [t2.id, t1.id])
            self.assertEqual([x.ai_order for x in ordered], [1, 2])

        # Status-only update must NOT invoke Gemini
        with (
            patch("app.services.task_service.reevaluate_updated_task") as mock_re,
            patch(
                "app.services.task_service.generate_recommended_task_order"
            ) as mock_rank,
        ):
            completed = task_endpoints.update_task(
                t2.id,
                TaskUpdate(status=TaskStatus.COMPLETED),
                db=self.db,
                current_user=self.user,
            )
            mock_re.assert_not_called()
            mock_rank.assert_not_called()
            self.assertEqual(completed.status, TaskStatus.COMPLETED)
            self.assertIsNone(completed.ai_order)

        remaining = task_endpoints.list_tasks(
            category=None,
            priority=None,
            status_filter=None,
            db=self.db,
            current_user=self.user,
        )
        self.assertEqual(remaining[0].id, t1.id)
        self.assertEqual(remaining[0].ai_order, 1)

    def test_no_deadline_does_not_fabricate_confirmed_date(self):
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = SimpleNamespace(
            text=self._single_analysis_json(
                category="Personal",
                priority="Low",
                reason="No deadline provided; can be done flexibly.",
                due_iso=None,
                block="unscheduled",
                confidence="confirmed",
                duration="30 mins",
                immediate=False,
                clarification="Do you have a target date for organizing these folders?",
            )
        )

        with (
            patch(
                "app.services.gemini_service.get_settings",
                return_value=Settings(GEMINI_API_KEY="test-key"),
            ),
            patch(
                "app.services.gemini_service.genai.Client",
                return_value=mock_client,
            ),
        ):
            analysis = gemini_service.analyze_new_task(
                title="Organize old photo folders",
                description=None,
            )
            self.assertIsNone(analysis.suggested_due_date)
            self.assertEqual(analysis.schedule_confidence.value, "uncertain")
            self.assertIsNotNone(analysis.clarification_question)

    def test_cannot_submit_or_override_ai_metadata(self):
        for payload in [
            {"title": "Test", "priority": "Critical"},
            {"title": "Test", "category": "Work"},
            {"title": "Test", "due_date": "2026-12-05T10:00:00Z"},
            {"title": "Test", "ai_order": 1},
        ]:
            with self.assertRaises(ValidationError):
                TaskCreate.model_validate(payload)

        for upd in [
            {"priority": "Low"},
            {"priority_reason": "Override"},
            {"category": "Health"},
            {"ai_order": 1},
        ]:
            with self.assertRaises(ValidationError):
                TaskUpdate.model_validate(upd)

    def test_gemini_error_classifications(self):
        auth_err = genai_errors.ClientError(
            401, {"error": {"code": 401, "message": "API key not valid", "status": "UNAUTHENTICATED"}}
        )
        quota_err = genai_errors.ClientError(
            429, {"error": {"code": 429, "message": "Quota exceeded", "status": "RESOURCE_EXHAUSTED"}}
        )
        model_err = genai_errors.ClientError(
            404, {"error": {"code": 404, "message": "Model not found", "status": "NOT_FOUND"}}
        )
        for exc, expected_type, expected_status in [
            (auth_err, "invalid_api_key", 502),
            (quota_err, "quota_exceeded", 429),
            (model_err, "unsupported_model", 502),
            (ConnectionError("DNS unreachable"), "network_error", 503),
        ]:
            err_client = MagicMock()
            err_client.models.generate_content.side_effect = exc
            with (
                patch(
                    "app.services.gemini_service.get_settings",
                    return_value=Settings(GEMINI_API_KEY="test-key"),
                ),
                patch(
                    "app.services.gemini_service.genai.Client",
                    return_value=err_client,
                ),
            ):
                with self.assertRaises(gemini_service.GeminiServiceError) as cm:
                    gemini_service.analyze_new_task(title="Error check")
                self.assertEqual(cm.exception.error_type, expected_type)
                self.assertEqual(cm.exception.status_code, expected_status)


class TestLiveHttpContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server_proc = subprocess.Popen(
            [
                sys.executable,
                "-u",
                "-m",
                "uvicorn",
                "app.main:app",
                "--host",
                "127.0.0.1",
                "--port",
                "8015",
            ],
            cwd=str(BACKEND_DIR),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        for _ in range(25):
            if cls.server_proc.poll() is not None:
                raise RuntimeError("Uvicorn test server exited early")
            try:
                urllib.request.urlopen(f"{BASE_URL}/api/health", timeout=1)
                break
            except Exception:
                time.sleep(0.4)

    @classmethod
    def tearDownClass(cls):
        if cls.server_proc and cls.server_proc.poll() is None:
            cls.server_proc.terminate()
            cls.server_proc.wait(timeout=5)

    def test_http_rejects_manual_fields_and_exposes_schema(self):
        status_422, _ = http_json(
            "POST",
            "/api/v1/tasks",
            {"title": "Manual priority test", "priority": "High"},
        )
        self.assertEqual(status_422, 422)

        status_oa, openapi = http_json("GET", "/openapi.json")
        self.assertEqual(status_oa, 200)
        schemas = openapi["components"]["schemas"]
        self.assertEqual(
            set(schemas["TaskCreate"]["properties"].keys()),
            {"title", "description"},
        )
        self.assertIn("ai_order", schemas["TaskResponse"]["properties"])
        self.assertIn("suggested_due_date", schemas["TaskResponse"]["properties"])
        self.assertIn("estimated_duration", schemas["TaskResponse"]["properties"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
