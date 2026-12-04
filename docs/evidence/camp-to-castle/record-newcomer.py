"""Observe an unaided human session in a clean game window. Close the window to finish.

Usage: python record-newcomer.py LOCAL_GAME_URL CANDIDATE_SHA EMPTY_OUTPUT_DIRECTORY
Requires Google Chrome and Python Playwright with its video encoder.
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import Error, sync_playwright


def record(url, revision, folder):
    address = urlsplit(url)
    if address.scheme != "http" or address.hostname not in {"localhost", "127.0.0.1", "::1"}:
        raise ValueError("Use the local playtest build")
    folder.mkdir(parents=True, exist_ok=True)
    if any(folder.iterdir()):
        raise ValueError("Choose an empty output directory for this participant")
    with sync_playwright() as pw, (folder / "actions.jsonl").open("x") as events:
        browser = pw.chromium.launch(channel="chrome", headless=False)
        context = browser.new_context(no_viewport=True, record_video_dir=folder,
                                      record_video_size={"width": 1440, "height": 900})

        def observe(source, entry):
            frame = source["frame"]
            if frame == source["page"].main_frame and urlsplit(frame.url).netloc == address.netloc:
                events.write(json.dumps(entry, ensure_ascii=False) + "\n")
                events.flush()

        context.expose_binding("recordPlaytestEvent", observe)
        context.add_init_script("""(() => {
            const log = (event, fields) => window.recordPlaytestEvent({
                time: Date.now(), elapsed: Math.round(performance.now()), event, ...fields
            });
            document.addEventListener('pointerup', e => {
                const element = e.target.closest('button,a,canvas');
                if (element) log('pointer', {x:e.clientX, y:e.clientY, button:e.button,
                    target:element.tagName, label:element.innerText || element.getAttribute('aria-label')});
            }, {capture:true, passive:true});
            document.addEventListener('keydown', e => {
                if (!e.metaKey && !e.ctrlKey && !e.altKey && /^(?:[qewasdch+\\-=]|Enter|Escape|ArrowLeft|ArrowRight|Tab)$/i.test(e.key))
                    log('game key', {key:e.key});
            }, {capture:true, passive:true});
            document.addEventListener('DOMContentLoaded', () => {
                log('device', {width:innerWidth, height:innerHeight, dpr:devicePixelRatio,
                    browser:navigator.userAgent, coarse:matchMedia('(pointer: coarse)').matches, path:location.pathname+location.search});
                let previous = '';
                // Keep the on-screen account and feedback. Screen positions and animation stay in the video.
                setInterval(() => {
                    const text = document.querySelector('main')?.innerText;
                    if (text && text !== previous) {previous=text; log('game text', {text});}
                }, 400);
            });
        })();""")
        page = context.new_page()
        video = Path(page.video.path())
        page.goto(url)
        page.locator("canvas").wait_for(timeout=30000)
        (folder / "session.json").write_text(json.dumps({
            "revision": revision, "entry": url, "started": datetime.now(timezone.utc).isoformat(),
            "recording": "Clean Chrome context. Game window only. Audio and observer quotes are separate."
        }, indent=2) + "\n")
        print("Recording this game window. Close the game window when the participant finishes.", flush=True)
        try:
            page.wait_for_event("close", timeout=0)
        finally:
            try:
                context.close()
            except Error:
                if browser.is_connected():
                    raise
            browser.close()
            if video.exists():
                video.rename(folder / "session.webm")


if __name__ == "__main__":
    record(sys.argv[1], sys.argv[2], Path(sys.argv[3]))
