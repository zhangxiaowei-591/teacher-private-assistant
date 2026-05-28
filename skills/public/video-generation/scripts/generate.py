from __future__ import annotations

import argparse
import base64
import json
import os
import time
from pathlib import Path
from typing import Any

import requests


DASHSCOPE_DEFAULT_BASE_URL = "https://dashscope.aliyuncs.com/api/v1"
DASHSCOPE_DEFAULT_MODEL = "vidu/viduq3-turbo_text2video"
GEMINI_DEFAULT_MODEL = "veo-3.1-generate-preview"


def _load_repo_env() -> None:
    """Load repo-root .env when the script is called outside the dev launcher."""
    try:
        from dotenv import load_dotenv
    except ImportError:
        return

    for parent in Path(__file__).resolve().parents:
        env_file = parent / ".env"
        if env_file.exists():
            load_dotenv(env_file, override=False)
            return


_load_repo_env()


class VideoGenerationError(RuntimeError):
    """Raised when a provider cannot complete video generation."""


def _load_prompt(prompt_file: str) -> str:
    raw = Path(prompt_file).read_text(encoding="utf-8")
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError:
        return raw.strip()

    if isinstance(payload, dict):
        for key in ("prompt", "video_prompt", "description"):
            value = payload.get(key)
            if isinstance(value, str) and value.strip():
                return value.strip()
        return json.dumps(payload, ensure_ascii=False, indent=2)
    return raw.strip()


def _compact_prompt(prompt: str, max_chars: int = 5000) -> str:
    prompt = prompt.strip()
    if len(prompt) <= max_chars:
        return prompt
    return prompt[:max_chars]


def _raise_for_response(response: Any) -> None:
    if hasattr(response, "raise_for_status"):
        response.raise_for_status()


def _response_json(response: Any) -> dict[str, Any]:
    _raise_for_response(response)
    payload = response.json()
    if not isinstance(payload, dict):
        raise VideoGenerationError(f"Provider returned non-object JSON: {payload!r}")
    return payload


def _extract_task_id(payload: dict[str, Any]) -> str:
    output = payload.get("output")
    if isinstance(output, dict):
        task_id = output.get("task_id")
        if isinstance(task_id, str) and task_id:
            return task_id
    task_id = payload.get("task_id")
    if isinstance(task_id, str) and task_id:
        return task_id
    raise VideoGenerationError(f"DashScope response did not include task_id: {payload}")


def _extract_task_status(payload: dict[str, Any]) -> str:
    output = payload.get("output")
    if isinstance(output, dict):
        status = output.get("task_status") or output.get("status")
        if isinstance(status, str):
            return status.upper()
    status = payload.get("task_status") or payload.get("status")
    if isinstance(status, str):
        return status.upper()
    return ""


def _extract_video_url(payload: dict[str, Any]) -> str:
    output = payload.get("output")
    candidates: list[Any] = []
    if isinstance(output, dict):
        candidates.extend(
            [
                output.get("video_url"),
                output.get("url"),
                output.get("output_url"),
            ]
        )
        results = output.get("results")
        if isinstance(results, list):
            candidates.extend(results)
        result = output.get("result")
        if isinstance(result, dict):
            candidates.append(result)
    candidates.extend([payload.get("video_url"), payload.get("url")])

    for candidate in candidates:
        if isinstance(candidate, str) and candidate:
            return candidate
        if isinstance(candidate, dict):
            for key in ("video_url", "url", "output_url"):
                value = candidate.get(key)
                if isinstance(value, str) and value:
                    return value
    raise VideoGenerationError(f"Completed DashScope task did not include video URL: {payload}")


def _download(url: str, output_file: str, headers: dict[str, str] | None = None) -> None:
    response = requests.get(url, headers=headers or {}, timeout=120)
    _raise_for_response(response)
    Path(output_file).parent.mkdir(parents=True, exist_ok=True)
    with open(output_file, "wb") as f:
        f.write(response.content)


def _build_dashscope_payload(
    prompt: str,
    *,
    model: str,
    size: str,
    resolution: str,
    duration: int,
    watermark: bool,
) -> dict[str, Any]:
    return {
        "model": model,
        "input": {"prompt": _compact_prompt(prompt)},
        "parameters": {
            "size": size,
            "resolution": resolution,
            "duration": duration,
            "watermark": watermark,
        },
    }


def _dashscope_headers(api_key: str, *, async_request: bool = False) -> dict[str, str]:
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    if async_request:
        headers["X-DashScope-Async"] = "enable"
    return headers


def generate_dashscope_vidu_video(
    prompt_file: str,
    output_file: str,
    *,
    model: str | None = None,
    base_url: str | None = None,
    size: str = "1024*576",
    resolution: str = "540P",
    duration: int = 5,
    watermark: bool = True,
    poll_interval: int = 10,
    timeout_seconds: int = 600,
) -> str:
    api_key = os.getenv("DASHSCOPE_VIDEO_API_KEY") or os.getenv("DASHSCOPE_API_KEY")
    if not api_key:
        raise VideoGenerationError("DASHSCOPE_VIDEO_API_KEY or DASHSCOPE_API_KEY is not set")

    prompt = _load_prompt(prompt_file)
    base_url = (base_url or os.getenv("DASHSCOPE_VIDEO_BASE_URL") or DASHSCOPE_DEFAULT_BASE_URL).rstrip("/")
    model = model or os.getenv("DASHSCOPE_VIDEO_MODEL") or DASHSCOPE_DEFAULT_MODEL
    create_url = f"{base_url}/services/aigc/video-generation/video-synthesis"
    query_url_template = os.getenv("DASHSCOPE_VIDEO_QUERY_URL") or f"{base_url}/tasks/{{task_id}}"

    create_response = requests.post(
        create_url,
        headers=_dashscope_headers(api_key, async_request=True),
        json=_build_dashscope_payload(
            prompt,
            model=model,
            size=size,
            resolution=resolution,
            duration=duration,
            watermark=watermark,
        ),
        timeout=60,
    )
    task_id = _extract_task_id(_response_json(create_response))

    deadline = time.monotonic() + timeout_seconds
    last_payload: dict[str, Any] | None = None
    while time.monotonic() < deadline:
        query_response = requests.get(
            query_url_template.format(task_id=task_id),
            headers=_dashscope_headers(api_key),
            timeout=60,
        )
        payload = _response_json(query_response)
        last_payload = payload
        status = _extract_task_status(payload)
        if status in {"SUCCEEDED", "SUCCESS", "COMPLETED"}:
            video_url = _extract_video_url(payload)
            _download(video_url, output_file)
            return f"The video has been generated successfully to {output_file}"
        if status in {"FAILED", "ERROR", "CANCELED", "CANCELLED"}:
            raise VideoGenerationError(f"DashScope task {task_id} failed: {payload}")
        time.sleep(poll_interval)

    raise VideoGenerationError(
        f"DashScope task {task_id} timed out after {timeout_seconds}s. Last response: {last_payload}"
    )


def generate_gemini_video(
    prompt_file: str,
    reference_images: list[str],
    output_file: str,
    aspect_ratio: str = "16:9",
    *,
    model: str | None = None,
) -> str:
    prompt = _load_prompt(prompt_file)
    reference_images_payload = []
    payload = {
        "instances": [{"prompt": prompt}],
    }
    for reference_image in reference_images:
        with open(reference_image, "rb") as f:
            image_b64 = base64.b64encode(f.read()).decode("utf-8")
        reference_images_payload.append(
            {
                "image": {"mimeType": "image/jpeg", "bytesBase64Encoded": image_b64},
                "referenceType": "asset",
            }
        )
    if reference_images_payload:
        payload["instances"][0]["referenceImages"] = reference_images_payload
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise VideoGenerationError("GEMINI_API_KEY is not set")

    model = model or os.getenv("GEMINI_VIDEO_MODEL") or GEMINI_DEFAULT_MODEL
    response = requests.post(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:predictLongRunning",
        headers={
            "x-goog-api-key": api_key,
            "Content-Type": "application/json",
        },
        json=payload,
        timeout=60,
    )
    operation_name = _response_json(response)["name"]
    while True:
        response = requests.get(
            f"https://generativelanguage.googleapis.com/v1beta/{operation_name}",
            headers={
                "x-goog-api-key": api_key,
            },
            timeout=60,
        )
        payload = _response_json(response)
        if payload.get("done", False):
            sample = payload["response"]["generateVideoResponse"]["generatedSamples"][0]
            url = sample["video"]["uri"]
            _download(url, output_file, headers={"x-goog-api-key": api_key})
            break
        time.sleep(3)
    return f"The video has been generated successfully to {output_file}"


def _resolve_provider(provider: str | None) -> str:
    provider = provider or os.getenv("VIDEO_GENERATION_PROVIDER")
    if provider:
        return provider
    if os.getenv("DASHSCOPE_VIDEO_API_KEY") or os.getenv("DASHSCOPE_API_KEY"):
        return "dashscope_vidu"
    return "gemini_veo"


def generate_video(
    prompt_file: str,
    reference_images: list[str],
    output_file: str,
    aspect_ratio: str = "16:9",
    *,
    provider: str | None = None,
    model: str | None = None,
    duration: int = 5,
    resolution: str = "540P",
    size: str = "1024*576",
    watermark: bool = True,
    poll_interval: int = 10,
    timeout_seconds: int = 600,
) -> str:
    resolved_provider = _resolve_provider(provider)
    if resolved_provider in {"dashscope_vidu", "vidu", "dashscope"}:
        return generate_dashscope_vidu_video(
            prompt_file,
            output_file,
            model=model,
            size=size,
            resolution=resolution,
            duration=duration,
            watermark=watermark,
            poll_interval=poll_interval,
            timeout_seconds=timeout_seconds,
        )
    if resolved_provider in {"gemini", "gemini_veo", "veo"}:
        return generate_gemini_video(
            prompt_file,
            reference_images,
            output_file,
            aspect_ratio,
            model=model,
        )
    raise VideoGenerationError(f"Unsupported VIDEO_GENERATION_PROVIDER: {resolved_provider}")


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Generate videos using a configured provider")
    parser.add_argument("--prompt-file", required=True, help="Absolute path to prompt file")
    parser.add_argument(
        "--reference-images",
        nargs="*",
        default=[],
        help="Absolute paths to reference images (provider-dependent)",
    )
    parser.add_argument("--output-file", required=True, help="Output path for generated video")
    parser.add_argument("--aspect-ratio", default="16:9", help="Aspect ratio of the generated video")
    parser.add_argument(
        "--provider",
        default=None,
        help="Provider: dashscope_vidu or gemini_veo. Defaults to VIDEO_GENERATION_PROVIDER.",
    )
    parser.add_argument("--model", default=None, help="Provider model name")
    parser.add_argument("--duration", type=int, default=5, help="Video duration in seconds")
    parser.add_argument("--resolution", default="540P", help="DashScope video resolution")
    parser.add_argument("--size", default="1024*576", help="DashScope video size")
    parser.add_argument(
        "--watermark",
        action=argparse.BooleanOptionalAction,
        default=True,
        help="Whether DashScope should add watermark",
    )
    parser.add_argument("--poll-interval", type=int, default=10, help="Polling interval in seconds")
    parser.add_argument("--timeout-seconds", type=int, default=600, help="Task timeout in seconds")
    return parser.parse_args()


if __name__ == "__main__":
    args = _parse_args()
    try:
        print(
            generate_video(
                args.prompt_file,
                args.reference_images,
                args.output_file,
                args.aspect_ratio,
                provider=args.provider,
                model=args.model,
                duration=args.duration,
                resolution=args.resolution,
                size=args.size,
                watermark=args.watermark,
                poll_interval=args.poll_interval,
                timeout_seconds=args.timeout_seconds,
            )
        )
    except Exception as e:
        print(f"Error while generating video: {e}")
        raise
