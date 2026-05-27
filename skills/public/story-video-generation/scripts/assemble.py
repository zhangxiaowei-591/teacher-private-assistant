from __future__ import annotations

import argparse
import json
import shutil
import subprocess
from pathlib import Path
from typing import Any


def _run(args: list[str]) -> None:
    subprocess.run(args, check=True)


def _require_ffmpeg() -> None:
    if shutil.which("ffmpeg") is None:
        raise RuntimeError("ffmpeg is not available in PATH")


def _timestamp(seconds: float) -> str:
    millis = int(round(seconds * 1000))
    hours, remainder = divmod(millis, 3_600_000)
    minutes, remainder = divmod(remainder, 60_000)
    secs, ms = divmod(remainder, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{ms:03d}"


def _write_srt(shots: list[dict[str, Any]], srt_path: Path) -> None:
    cursor = 0.0
    blocks: list[str] = []
    for index, shot in enumerate(shots, start=1):
        duration = float(shot.get("duration", 4))
        text = str(shot.get("subtitle") or shot.get("narration") or "").strip()
        if text:
            blocks.append(
                "\n".join(
                    [
                        str(index),
                        f"{_timestamp(cursor)} --> {_timestamp(cursor + duration)}",
                        text,
                    ]
                )
            )
        cursor += duration
    srt_path.write_text("\n\n".join(blocks) + "\n", encoding="utf-8")


def _escape_filter_path(path: Path) -> str:
    return str(path).replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'")


def _concat_file_line(path: Path) -> str:
    escaped = str(path).replace("'", "'\\''")
    return f"file '{escaped}'"


def _resolution(manifest: dict[str, Any], fallback: str) -> tuple[int, int]:
    if "width" in manifest and "height" in manifest:
        return int(manifest["width"]), int(manifest["height"])
    width, height = fallback.lower().split("x", 1)
    return int(width), int(height)


def _make_segment(
    shot: dict[str, Any],
    output_path: Path,
    *,
    width: int,
    height: int,
    fps: int,
) -> None:
    duration = float(shot.get("duration", 4))
    vf = (
        f"scale={width}:{height}:force_original_aspect_ratio=decrease,"
        f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,"
        f"setsar=1,fps={fps}"
    )
    video_path = shot.get("video_path")
    image_path = shot.get("image_path") or shot.get("first_frame_path")
    audio_path = shot.get("audio_path") or shot.get("narration_audio_path")

    if video_path:
        if audio_path:
            _run(
                [
                    "ffmpeg",
                    "-y",
                    "-i",
                    str(video_path),
                    "-i",
                    str(audio_path),
                    "-map",
                    "0:v:0",
                    "-map",
                    "1:a:0",
                    "-t",
                    str(duration),
                    "-vf",
                    vf,
                    "-af",
                    f"apad,atrim=0:{duration},aresample=48000",
                    "-c:v",
                    "libx264",
                    "-pix_fmt",
                    "yuv420p",
                    "-c:a",
                    "aac",
                    str(output_path),
                ]
            )
            return
        _run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(video_path),
                "-f",
                "lavfi",
                "-t",
                str(duration),
                "-i",
                "anullsrc=channel_layout=stereo:sample_rate=48000",
                "-map",
                "0:v:0",
                "-map",
                "1:a:0",
                "-t",
                str(duration),
                "-vf",
                vf,
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                "-shortest",
                str(output_path),
            ]
        )
        return

    if not image_path:
        raise RuntimeError(f"Shot {shot.get('id', '?')} has neither video_path nor image_path")

    if audio_path:
        _run(
            [
                "ffmpeg",
                "-y",
                "-loop",
                "1",
                "-t",
                str(duration),
                "-i",
                str(image_path),
                "-i",
                str(audio_path),
                "-map",
                "0:v:0",
                "-map",
                "1:a:0",
                "-t",
                str(duration),
                "-vf",
                vf,
                "-af",
                f"apad,atrim=0:{duration},aresample=48000",
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                str(output_path),
            ]
        )
        return

    _run(
        [
            "ffmpeg",
            "-y",
            "-loop",
            "1",
            "-t",
            str(duration),
            "-i",
            str(image_path),
            "-f",
            "lavfi",
            "-t",
            str(duration),
            "-i",
            "anullsrc=channel_layout=stereo:sample_rate=48000",
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-vf",
            vf,
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-shortest",
            str(output_path),
        ]
    )


def assemble(
    manifest_file: Path,
    output_file: Path,
    *,
    work_dir: Path,
    resolution: str,
    fps: int,
    burn_subtitles: bool,
) -> None:
    _require_ffmpeg()
    manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
    shots = manifest.get("shots") or []
    if not shots:
        raise RuntimeError("manifest.shots is empty")

    width, height = _resolution(manifest, resolution)
    work_dir.mkdir(parents=True, exist_ok=True)
    output_file.parent.mkdir(parents=True, exist_ok=True)

    segment_paths: list[Path] = []
    for index, shot in enumerate(shots, start=1):
        segment_path = work_dir / f"segment-{index:03d}.mp4"
        _make_segment(shot, segment_path, width=width, height=height, fps=fps)
        segment_paths.append(segment_path)

    concat_list = work_dir / "segments.txt"
    concat_list.write_text(
        "\n".join(_concat_file_line(path) for path in segment_paths) + "\n",
        encoding="utf-8",
    )
    concat_output = work_dir / "concat.mp4"
    _run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_list),
            "-c",
            "copy",
            str(concat_output),
        ]
    )

    srt_path = output_file.with_suffix(".srt")
    _write_srt(shots, srt_path)

    subtitle_base = concat_output
    if burn_subtitles and srt_path.read_text(encoding="utf-8").strip():
        subtitle_base = work_dir / "subtitled.mp4"
        try:
            _run(
                [
                    "ffmpeg",
                    "-y",
                    "-i",
                    str(concat_output),
                    "-vf",
                    f"subtitles=filename='{_escape_filter_path(srt_path)}'",
                    "-c:a",
                    "copy",
                    str(subtitle_base),
                ]
            )
        except subprocess.CalledProcessError:
            print("Subtitle burn-in failed; continuing with external .srt subtitle file.")
            subtitle_base = concat_output

    bgm_path = manifest.get("bgm_path")
    if bgm_path:
        _run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(subtitle_base),
                "-stream_loop",
                "-1",
                "-i",
                str(bgm_path),
                "-filter_complex",
                "[1:a]volume=0.18[bgm];[0:a][bgm]amix=inputs=2:duration=first:dropout_transition=2[a]",
                "-map",
                "0:v:0",
                "-map",
                "[a]",
                "-c:v",
                "copy",
                "-c:a",
                "aac",
                "-shortest",
                str(output_file),
            ]
        )
    else:
        shutil.copyfile(subtitle_base, output_file)

    print(f"Story video assembled: {output_file}")
    print(f"Subtitle file: {srt_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Assemble story-video shots into a final MP4.")
    parser.add_argument("--manifest-file", required=True, type=Path)
    parser.add_argument("--output-file", required=True, type=Path)
    parser.add_argument("--work-dir", default="/mnt/user-data/workspace/story-video-build", type=Path)
    parser.add_argument("--resolution", default="1280x720")
    parser.add_argument("--fps", default=30, type=int)
    parser.add_argument("--no-burn-subtitles", action="store_true")
    args = parser.parse_args()

    assemble(
        args.manifest_file,
        args.output_file,
        work_dir=args.work_dir,
        resolution=args.resolution,
        fps=args.fps,
        burn_subtitles=not args.no_burn_subtitles,
    )


if __name__ == "__main__":
    main()
