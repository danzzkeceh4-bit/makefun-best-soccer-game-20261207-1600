"""Play-test Kilat Cup live + regenerate the 4 deterministic screenshots."""
import os
import sys
from playwright.sync_api import sync_playwright

BASE = "http://localhost:8080"
OUT = "/home/hatch/workspace/makefun/best-soccer-game-20261207-1600/build/screenshots"
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path="/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome",
        args=["--no-sandbox", "--disable-gpu"])
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)

    # Live play-test: title -> kick-off -> move + kick -> run a few seconds.
    page.goto(BASE + "/", wait_until="load")
    page.wait_for_timeout(800)
    page.keyboard.press("Space")  # start game
    page.wait_for_timeout(500)
    page.keyboard.down("KeyD")
    page.wait_for_timeout(1200)
    page.keyboard.up("KeyD")
    page.keyboard.down("KeyW")
    page.keyboard.down("Space")  # charge a kick
    page.wait_for_timeout(600)
    page.keyboard.up("Space")
    page.keyboard.up("KeyW")
    page.wait_for_timeout(2500)
    page.screenshot(path="/tmp/kilatcup-live.jpg", type="jpeg", quality=82)
    print("live play-test ok, shot size:", os.path.getsize("/tmp/kilatcup-live.jpg"))

    # Deterministic screenshots.
    for name, shot in [("1-start.jpg", "start"), ("2-play.jpg", "play"),
                       ("3-goal.jpg", "goal"), ("4-end.jpg", "end")]:
        page.goto(f"{BASE}/?shot={shot}&seed=7", wait_until="load")
        page.wait_for_timeout(900)
        page.screenshot(path=f"{OUT}/{name}", type="jpeg", quality=82)
        print(name, os.path.getsize(f"{OUT}/{name}"), "bytes")
    browser.close()
print("ERRORS:", errors if errors else "none")
sys.exit(1 if errors else 0)
