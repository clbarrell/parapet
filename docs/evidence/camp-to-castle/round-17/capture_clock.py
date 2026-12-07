"""Drive the browser's regular animation callbacks and timers on the same clock."""
from datetime import datetime, timedelta, timezone
from playwright.sync_api import expect

SCHEDULER = """<script>
(() => {
  let next = 0;
  const pending = new Map();
  window.requestAnimationFrame = cb => { pending.set(++next, cb); return next };
  window.cancelAnimationFrame = id => pending.delete(id);
  window.drawCaptureFrame = () => {
    const current = Array.from(pending.values());
    pending.clear();
    for (const cb of current) cb(performance.now());
    return current.length;
  };
})();
</script>"""


def open_camp(page, url):
    origin = datetime.now(timezone.utc)
    page.clock.install(time=origin)
    def schedule_before_game(route):
        document = route.fetch()
        html = document.text().replace("<head>", "<head>" + SCHEDULER, 1)
        route.fulfill(response=document, body=html)
    page.route(url, schedule_before_game)
    page.goto(url)
    expect(page.locator("[data-gold] b")).to_have_text("4", timeout=60000)
    page.clock.pause_at(origin + timedelta(minutes=1))
    step(page, 100)


def step(page, ms):
    while ms:
        dt = min(ms, 25)
        page.clock.run_for(dt)
        assert page.evaluate("window.drawCaptureFrame()") > 0, "No draw callback"
        ms -= dt
