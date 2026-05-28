from __future__ import annotations

import importlib.util
import json
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parents[2]
SCRIPT_PATH = REPO_ROOT / "skills" / "public" / "video-generation" / "scripts" / "generate.py"

spec = importlib.util.spec_from_file_location("video_generation_script", SCRIPT_PATH)
assert spec is not None
assert spec.loader is not None
video_generation = importlib.util.module_from_spec(spec)
spec.loader.exec_module(video_generation)


class FakeResponse:
    def __init__(self, payload=None, content: bytes = b"") -> None:
        self._payload = payload
        self.content = content

    def json(self):
        return self._payload

    def raise_for_status(self) -> None:
        return None


def test_dashscope_vidu_creates_task_polls_and_downloads_video(tmp_path, monkeypatch):
    prompt_file = tmp_path / "prompt.json"
    output_file = tmp_path / "out.mp4"
    prompt_file.write_text(
        json.dumps({"prompt": "A classroom friendly story video."}, ensure_ascii=False),
        encoding="utf-8",
    )
    calls = {"post": [], "get": []}

    def fake_post(url, headers, json, timeout):
        calls["post"].append(
            {
                "url": url,
                "headers": headers,
                "json": json,
                "timeout": timeout,
            }
        )
        return FakeResponse({"output": {"task_id": "task-123", "task_status": "PENDING"}})

    def fake_get(url, headers=None, timeout=None):
        calls["get"].append({"url": url, "headers": headers, "timeout": timeout})
        if url.endswith("/tasks/task-123"):
            return FakeResponse(
                {"output": {"task_status": "SUCCEEDED", "video_url": "https://example.test/video.mp4"}}
            )
        return FakeResponse(content=b"fake mp4 bytes")

    monkeypatch.setenv("DASHSCOPE_API_KEY", "main-model-key")
    monkeypatch.setenv("DASHSCOPE_VIDEO_API_KEY", "video-key")
    monkeypatch.setenv("DASHSCOPE_VIDEO_BASE_URL", "https://dashscope.aliyuncs.com/api/v1")
    monkeypatch.setattr(video_generation.requests, "post", fake_post)
    monkeypatch.setattr(video_generation.requests, "get", fake_get)
    monkeypatch.setattr(video_generation.time, "sleep", lambda _: None)

    result = video_generation.generate_video(
        str(prompt_file),
        [],
        str(output_file),
        provider="dashscope_vidu",
        model="vidu/viduq3-turbo_text2video",
        duration=5,
        poll_interval=1,
        timeout_seconds=30,
    )

    assert str(output_file) in result
    assert output_file.read_bytes() == b"fake mp4 bytes"
    create_call = calls["post"][0]
    assert create_call["url"].endswith("/services/aigc/video-generation/video-synthesis")
    assert create_call["headers"]["Authorization"] == "Bearer video-key"
    assert create_call["headers"]["X-DashScope-Async"] == "enable"
    assert create_call["json"]["model"] == "vidu/viduq3-turbo_text2video"
    assert create_call["json"]["input"]["prompt"] == "A classroom friendly story video."
    assert create_call["json"]["parameters"]["duration"] == 5
    assert calls["get"][0]["url"].endswith("/tasks/task-123")


def test_provider_defaults_to_dashscope_when_video_key_exists(monkeypatch):
    monkeypatch.setenv("DASHSCOPE_VIDEO_API_KEY", "video-key")
    assert video_generation._resolve_provider(None) == "dashscope_vidu"


def test_provider_defaults_to_dashscope_when_main_key_exists_for_compatibility(monkeypatch):
    monkeypatch.delenv("DASHSCOPE_VIDEO_API_KEY", raising=False)
    monkeypatch.setenv("DASHSCOPE_API_KEY", "main-model-key")
    assert video_generation._resolve_provider(None) == "dashscope_vidu"


def test_prompt_loader_prefers_prompt_field(tmp_path):
    prompt_file = tmp_path / "prompt.json"
    prompt_file.write_text(
        json.dumps({"prompt": "Use this prompt", "ignored": "no"}, ensure_ascii=False),
        encoding="utf-8",
    )

    assert video_generation._load_prompt(str(prompt_file)) == "Use this prompt"
