"""Private stdio worker for the two trusted local inspection harnesses.
No shell, network endpoint, arbitrary modules or model-authored Python.
Each job gets fresh offline browser contexts, even after a previous success.
"""
import contextlib
import importlib.util
import json
import pathlib
import re
import shutil
import sys
import tempfile
import time
import traceback
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
TEMP = pathlib.Path(tempfile.gettempdir()).resolve()
MAX_LINE = 16384
HARNESS = {"visual": ("film-agent-render.py", "myway-film-agent-"),
           "interaction": ("experience-inspect.py", "myway-experience-inspect-")}


def load_harness(kind):
    spec = importlib.util.spec_from_file_location("myway_" + kind, HERE / HARNESS[kind][0])
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.run


def job_root(request):
    kind = request.get("kind")
    if kind not in HARNESS or set(request) != {"id", "kind", "directory"}:
        raise ValueError("Unknown inspection request")
    root = pathlib.Path(request["directory"])
    if (not root.is_absolute() or root.is_symlink() or root.resolve().parent != TEMP
            or not root.name.startswith(HARNESS[kind][1]) or not root.is_dir()):
        raise ValueError("Invalid temporary inspection directory")
    for name, limit in (("job.json", 131072), ("frame.html", 16 * 1024 * 1024)):
        f = root / name
        if f.is_symlink() or not f.is_file() or f.stat().st_size > limit:
            raise ValueError("Invalid inspection input")
    job = json.loads((root / "job.json").read_text(encoding="utf8"))
    if job.get("video") or not re.fullmatch(r"[0-9a-f]{32}", job["channel"]):
        raise ValueError("Invalid inspection job")
    return root, job


def main():
    # Stdout is exclusively the response protocol. Harness output is not a response.
    wire = sys.stdout
    def reply(row):
        wire.write(json.dumps(row, ensure_ascii=True) + "\n")
        wire.flush()
    with contextlib.redirect_stdout(sys.stderr), sync_playwright() as p:
        browser = None
        runners = {kind: load_harness(kind) for kind in HARNESS}
        try:
            while True:
                line = sys.stdin.buffer.readline(MAX_LINE + 1)
                if not line:
                    return
                request = {}
                try:
                    if len(line) > MAX_LINE or not line.endswith(b"\n"):
                        raise ValueError("Inspection request exceeds limit")
                    request = json.loads(line)
                    if not isinstance(request, dict) or not re.fullmatch(r"[0-9a-f-]{36}", request.get("id", "")):
                        raise ValueError("Invalid inspection identity")
                    root, job = job_root(request)
                    launch_ms = 0
                    cold = browser is None
                    if cold:
                        start = time.monotonic()
                        opts = {"headless": True, "args": ["--disable-dev-shm-usage"]}
                        if sys.platform.startswith("linux") and shutil.which("chromium"):
                            opts.update(executable_path=shutil.which("chromium"))
                            opts["args"].append("--no-sandbox")
                        browser = p.chromium.launch(**opts)
                        launch_ms = round((time.monotonic() - start) * 1000, 3)
                    if not browser.is_connected() or browser.contexts:
                        raise RuntimeError("Browser not clean at inspection start")
                    start = time.monotonic()
                    try:
                        runners[request["kind"]](root, browser)
                    finally:
                        # Visual harness leaves its context open; failed interaction tests may too.
                        for ctx in list(browser.contexts):
                            ctx.close()
                    if not browser.is_connected() or browser.contexts:
                        raise RuntimeError("Browser not clean at inspection end")
                    reply({"id": request["id"], "ok": True, "cold": cold,
                           "launch_ms": launch_ms, "job_ms": round((time.monotonic() - start) * 1000, 3),
                           "contexts": 1 if request["kind"] == "visual" else len(job["timeline"]["explorations"])})
                except Exception:
                    # No automatic retry and no reuse of a possibly compromised process.
                    reply({"id": request.get("id") if isinstance(request, dict) else None,
                           "ok": False, "error": traceback.format_exc()[-3000:]})
                    return
        finally:
            if browser is not None:
                browser.close()


if __name__ == "__main__":
    main()
