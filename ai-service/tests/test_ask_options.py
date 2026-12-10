import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from pydantic import ValidationError

from app import main
from app.config import settings


class AskOptionsTests(unittest.TestCase):
    def test_defaults_are_empty(self):
        self.assertIsNone(main.AskOptions().model)

    def test_bounds_are_enforced(self):
        for bad in (
            {"temperature": 1.5},
            {"temperature": -0.1},
            {"maxTokens": 0},
            {"maxTokens": 4097},
            {"similarityThreshold": 2},
            {"candidateLimit": 51},
            {"contextChunkLimit": 13},
        ):
            with self.subTest(bad=bad), self.assertRaises(ValidationError):
                main.AskOptions(**bad)
        main.AskOptions(temperature=1, maxTokens=4096, candidateLimit=50, contextChunkLimit=12)

    def test_model_must_be_allowlisted(self):
        with patch.object(settings, "allowed_models", ""):
            main.AskOptions(model=settings.groq_model)
            with self.assertRaises(ValidationError):
                main.AskOptions(model="someone-elses-expensive-model")
        with patch.object(settings, "allowed_models", "a, b"):
            main.AskOptions(model="b")
            with self.assertRaises(ValidationError):
                main.AskOptions(model=settings.groq_model)

    def test_ask_endpoint_rejects_out_of_bounds_options(self):
        with patch.object(settings, "ai_service_token", "t"):
            client = TestClient(main.app)  # no context manager: lifespan (Qdrant/embeddings) is not started
            resp = client.post(
                "/ask",
                headers={"X-AI-Service-Token": "t"},
                json={"groupId": "g", "question": "q", "options": {"maxTokens": 100000}},
            )
        self.assertEqual(resp.status_code, 422)


if __name__ == "__main__":
    unittest.main()
