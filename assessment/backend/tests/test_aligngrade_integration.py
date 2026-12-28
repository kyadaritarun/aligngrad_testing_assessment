import sys
import tempfile
import unittest
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from fastapi.testclient import TestClient

import app as backend_app


class AlignGradeIntegrationTests(unittest.TestCase):
    def setUp(self) -> None:
        backend_app._login_attempts.clear()

    def test_launch_mcq_only_rating_webhook_and_privacy_isolation(self) -> None:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            old_db = backend_app.DB_PATH
            old_force = backend_app.FORCE_SQLITE
            old_rep = backend_app.AUTO_REPLENISH_AI
            old_id = backend_app.REQUIRE_ID_CHECK
            old_inv = backend_app.REQUIRE_INVITE
            old_key = backend_app.INTERNAL_ALIGNGRADE_KEY
            old_api = backend_app.ALIGNGRADE_API_URL
            old_post = backend_app.ALIGNGRADE_HTTP_POST

            webhook_calls: list[tuple[str, dict[str, str], dict[str, object]]] = []
            backend_app.DB_PATH = Path(tmp) / "aligngrade_int.sqlite"
            backend_app.FORCE_SQLITE = True
            backend_app.AUTO_REPLENISH_AI = False
            backend_app.REQUIRE_ID_CHECK = False
            backend_app.REQUIRE_INVITE = False
            backend_app.INTERNAL_ALIGNGRADE_KEY = "shared-test-key-123"
            backend_app.ALIGNGRADE_API_URL = "http://127.0.0.1:5001/api"
            backend_app.ALIGNGRADE_HTTP_POST = lambda url, headers, payload: webhook_calls.append(
                (url, headers, payload)
            )

            try:
                backend_app.init_db()
                with TestClient(backend_app.app) as client:
                    admin_login = client.post(
                        "/api/auth/login",
                        json={"password": backend_app.ADMIN_PASSWORD, "portal": "admin"},
                    )
                    admin_headers = {"Authorization": f"Bearer {admin_login.json()['token']}"}

                    # Seed 10 Python MCQs + 1 written item (MCQ-only launch must skip written)
                    items = [
                        {
                            "id": f"py-c-{i}",
                            "kind": "choice",
                            "prompt": f"Python question {i}?",
                            "options": [{"id": "a", "label": "True"}, {"id": "b", "label": "False"}],
                            "answer": "a",
                        }
                        for i in range(1, 11)
                    ]
                    items.append(
                        {
                            "id": "py-written-1",
                            "kind": "written",
                            "prompt": "Write an essay about Python.",
                        }
                    )
                    self.assertEqual(
                        client.post(
                            "/api/admin/questions/bulk",
                            headers=admin_headers,
                            json={"skill": "Python", "items": items},
                        ).status_code,
                        200,
                    )

                    # Auth guard on internal endpoint
                    self.assertEqual(
                        client.post("/api/internal/aligngrade/launch", json={}).status_code,
                        401,
                    )

                    # Internal launch mints locked single-use invite
                    launch = client.post(
                        "/api/internal/aligngrade/launch",
                        headers={"X-Internal-Key": "shared-test-key-123"},
                        json={
                            "launchId": "LCH-001",
                            "externalUserId": "65f000000000000000000001",
                            "externalRegNo": "AG2026001",
                            "candidateName": "Riya Sharma",
                            "candidateEmail": "riya@example.com",
                            "skill": "Python",
                            "questionCount": 10,
                            "profileId": "hiring",
                            "passScorePercent": 70.0,
                            "minTrustScore": 70,
                            "returnUrl": "http://localhost:5174/tests?launchId=LCH-001",
                        },
                    )
                    self.assertEqual(launch.status_code, 200, launch.text)
                    launch_data = launch.json()
                    self.assertTrue(launch_data["inviteToken"].startswith("INV1."))

                    # Verify invite returns AlignGrad skill + regNo + returnUrl
                    verified = client.post("/api/invites/verify", json={"code": launch_data["inviteToken"]})
                    self.assertEqual(verified.status_code, 200)
                    v_json = verified.json()
                    self.assertEqual(v_json["externalSource"], "aligngrade")
                    self.assertEqual(v_json["externalLaunchId"], "LCH-001")
                    self.assertEqual(v_json["externalRegNo"], "AG2026001")
                    self.assertEqual(v_json["skill"], "Python")
                    self.assertTrue(v_json["showCandidateScore"])

                    # Candidate starts exam -> fires started webhook & selects only 10 MCQs (no written)
                    created = client.post(
                        "/api/attempts",
                        json={
                            "candidateName": "Ignored Override Name",
                            "profileId": "hiring",
                            "examTitle": "AlignGrad Skill Verification",
                            "durationMs": 1_200_000,
                            "inviteCode": launch_data["inviteToken"],
                        },
                    )
                    self.assertEqual(created.status_code, 200, created.text)
                    attempt = created.json()
                    aid = attempt["id"]
                    self.assertEqual(attempt["candidateName"], "Riya Sharma")
                    self.assertEqual(len(webhook_calls), 1)
                    self.assertTrue(webhook_calls[0][0].endswith("/internal/assessments/started"))
                    self.assertEqual(webhook_calls[0][2]["launchId"], "LCH-001")

                    cand_headers = {"X-Candidate-Token": attempt["candidateToken"]}
                    qs = client.get(f"/api/attempts/{aid}/questions", headers=cand_headers).json()
                    self.assertEqual(len(qs), 10)
                    self.assertTrue(all(q["kind"] == "choice" for q in qs))

                    # Answer 5 right, 5 wrong -> 50% -> rating 5/10, passed = False (< 70%)
                    ans = {q["id"]: ("a" if i < 5 else "b") for i, q in enumerate(qs)}
                    sub = client.post(
                        f"/api/attempts/{aid}/submit",
                        headers=cand_headers,
                        json={"answers": ans},
                    )
                    self.assertEqual(sub.status_code, 200)
                    s_json = sub.json()
                    self.assertEqual(s_json["correct"], 5)
                    self.assertEqual(s_json["choiceCount"], 10)
                    self.assertEqual(s_json["overallPercent"], 50.0)
                    self.assertEqual(s_json["rating"], 5)
                    self.assertFalse(s_json["passed"])
                    # Answer key / question-by-question sheet STILL shielded from candidate
                    self.assertEqual(s_json["answers"], {})
                    self.assertEqual(s_json["answerSheet"], [])

                    # Result webhook dispatched with HMAC signature
                    self.assertEqual(len(webhook_calls), 2)
                    url2, hdr2, pay2 = webhook_calls[1]
                    self.assertTrue(url2.endswith("/internal/assessments/result"))
                    self.assertIn("X-Webhook-Signature", hdr2)
                    self.assertEqual(pay2["rating"], 5)
                    self.assertEqual(pay2["percent"], 50)
                    self.assertFalse(pay2["passed"])

                    # Internal pull endpoint returns exact same saved score
                    pulled = client.get(
                        "/api/internal/aligngrade/launches/LCH-001",
                        headers={"X-Internal-Key": "shared-test-key-123"},
                    )
                    self.assertEqual(pulled.status_code, 200)
                    self.assertEqual(pulled.json()["rating"], 5)
                    self.assertEqual(pulled.json()["percent"], 50)
            finally:
                backend_app.DB_PATH = old_db
                backend_app.FORCE_SQLITE = old_force
                backend_app.AUTO_REPLENISH_AI = old_rep
                backend_app.REQUIRE_ID_CHECK = old_id
                backend_app.REQUIRE_INVITE = old_inv
                backend_app.INTERNAL_ALIGNGRADE_KEY = old_key
                backend_app.ALIGNGRADE_API_URL = old_api
                backend_app.ALIGNGRADE_HTTP_POST = old_post


if __name__ == "__main__":
    unittest.main()
