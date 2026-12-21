#!/usr/bin/env python3
"""Generate the game's sound effects with the ElevenLabs sound-effects API (stdlib + ffmpeg).

Usage:
  python tools/sfx/generate_sfx.py                    # every sound of sounds.json that has no file yet
  python tools/sfx/generate_sfx.py --only blunt-hit   # the sounds whose key starts with the text
  python tools/sfx/generate_sfx.py --force            # again, over existing files
  python tools/sfx/generate_sfx.py --dry-run          # list what would be generated, no cost

`tools/sfx/sounds.json` lists the sounds: for each key the prompt, the length in seconds, how
many takes, the folder the files go to and, for a quiet sound, its loudness (`lufs`). A take is written as <key>-<n>.mp3 with a
<file>.gen.json record beside it (design bible 10, 11). The raw answer is trimmed of silence,
brought to one loudness and given a short fade at the end by ffmpeg; the record says so.

API key: env ELEVENLABS_API_KEY, else the repository's .env. The key is never printed or stored.
"""
from __future__ import annotations

import argparse
import datetime
import hashlib
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = "https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128"
MODELS = ["eleven_text_to_sound_v3", "eleven_text_to_sound_v2"]
# Design bible 11: effects sit at -14 LUFS; a sound that must stay under the others names its own (`lufs`).
DEFAULT_LUFS = -14
FILTER = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.01,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,loudnorm=I={lufs}:TP=-1.5:LRA=11,afade=t=out:st={fade_at}:d=0.06"


def api_key() -> str:
    key = os.environ.get("ELEVENLABS_API_KEY")
    if not key:
        env = ROOT / ".env"
        if env.exists():
            for line in env.read_text(encoding="utf-8").splitlines():
                if line.startswith("ELEVENLABS_API_KEY="):
                    key = line.split("=", 1)[1].strip().strip('"')
    if not key:
        sys.exit("no ELEVENLABS_API_KEY in the environment or in .env")
    return key


def request(key: str, prompt: str, seconds: float, influence: float) -> tuple[bytes, str]:
    last = ""
    for model in MODELS:
        body = json.dumps({"text": prompt, "duration_seconds": seconds, "prompt_influence": influence, "model_id": model}).encode()
        req = urllib.request.Request(URL, data=body, headers={"xi-api-key": key, "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=120) as res:
                return res.read(), model
        except urllib.error.HTTPError as err:
            last = f"{model}: HTTP {err.code} {err.read().decode('utf-8', 'replace')[:300]}"
            if err.code not in (400, 404, 422):
                break
    sys.exit(f"generation failed: {last}")


def duration(path: pathlib.Path) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)], capture_output=True, text=True, check=True)
    return float(out.stdout.strip())


def finish(raw: pathlib.Path, out: pathlib.Path, lufs: float = DEFAULT_LUFS) -> None:
    """Trim, level and fade the raw take into the shipped file."""
    with tempfile.TemporaryDirectory() as tmp:
        trimmed = pathlib.Path(tmp) / "trimmed.wav"
        trim = FILTER.split(",loudnorm")[0]
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-af", trim, str(trimmed)], check=True)
        fade_at = max(0.0, duration(trimmed) - 0.06)
        rest = "loudnorm" + FILTER.split(",loudnorm")[1].format(fade_at=f"{fade_at:.3f}", lufs=lufs)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(trimmed), "-af", rest, "-ar", "44100", "-b:a", "128k", str(out)], check=True)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", help="generate only keys starting with this")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    spec = json.loads((pathlib.Path(__file__).parent / "sounds.json").read_text(encoding="utf-8"))
    jobs = []
    for s in spec["sounds"]:
        if args.only and not s["key"].startswith(args.only):
            continue
        for n in range(1, s.get("takes", 1) + 1):
            out = ROOT / s.get("dir", spec["dir"]) / f"{s['key']}-{n}.mp3"
            if out.exists() and not args.force:
                continue
            jobs.append((s, out))
    for s, out in jobs:
        print(f"{'would generate' if args.dry_run else 'generating'} {out.relative_to(ROOT).as_posix()} ({s['seconds']} s)")
    if args.dry_run or not jobs:
        return
    key = api_key()
    for s, out in jobs:
        prompt = f"{s['prompt']} {spec['style']}"
        influence = s.get("influence", spec.get("influence", 0.6))
        lufs = s.get("lufs", DEFAULT_LUFS)
        data, model = request(key, prompt, s["seconds"], influence)
        out.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory() as tmp:
            raw = pathlib.Path(tmp) / "raw.mp3"
            raw.write_bytes(data)
            finish(raw, out, lufs)
        record = {
            "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
            "tool": "elevenlabs-sound-effects",
            "endpoint": "POST /v1/sound-generation",
            "model": model,
            "params": {"duration_seconds": s["seconds"], "prompt_influence": influence, "output_format": "mp3_44100_128"},
            "prompt": prompt,
            "asset_type": "sfx",
            "output": out.name,
            "sha256_raw": hashlib.sha256(data).hexdigest(),
            "post_processing": ["silence trimmed at both ends (ffmpeg silenceremove, -45 dB)", f"loudness to {lufs} LUFS, true peak -1.5 dB (ffmpeg loudnorm)", "60 ms fade out"],
            "seconds_shipped": round(duration(out), 2),
            "sha256_shipped": hashlib.sha256(out.read_bytes()).hexdigest(),
        }
        (out.parent / f"{out.name}.gen.json").write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"  saved {out.name} ({record['seconds_shipped']} s, {model})")


if __name__ == "__main__":
    main()
