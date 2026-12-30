#!/usr/bin/env python3
"""Bundle UMBRA v8 modular sources into zero-dependency standalone HTML outputs."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
SRC = Path(__file__).resolve().parent / "src"
WWW = Path(__file__).resolve().parent / "www"
ARTIFACT = Path("/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/8c4a9f27-2146-4f5c-aea4-dec224579e85/umbra_game.html")

template = (SRC / "template.html").read_text(encoding="utf-8")
chapters = (SRC / "chapters.js").read_text(encoding="utf-8")
engine = (SRC / "engine.js").read_text(encoding="utf-8")

assert "/*__CHAPTERS_JS__*/" in template, "Missing /*__CHAPTERS_JS__*/ placeholder"
assert "/*__ENGINE_JS__*/" in template, "Missing /*__ENGINE_JS__*/ placeholder"

bundled = (
    template
    .replace("/*__CHAPTERS_JS__*/", chapters.strip())
    .replace("/*__ENGINE_JS__*/", engine.strip())
)

outputs = [
    WWW / "index.html",
    ROOT / "index.html",
    ARTIFACT,
]
for out in outputs:
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(bundled, encoding="utf-8")
    print(f"Wrote {out} ({len(bundled):,} bytes)")
