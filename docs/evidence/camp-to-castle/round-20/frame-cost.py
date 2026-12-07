"""Measure WebGL draws and submitted triangle counts in a stationary opening."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


PROBE = """(() => {
    const api = WebGL2RenderingContext.prototype;
    let calls = 0, triangles = 0;
    for (const method of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced']) {
        const original = api[method];
        api[method] = function (...args) {
            calls++;
            if (args[0] === this.TRIANGLES) {
                const count = method.startsWith('drawElements') ? args[1] : args[2];
                const instances = method.endsWith('Instanced') ? args.at(-1) : 1;
                triangles += count * instances / 3;
            }
            return original.apply(this, args);
        };
    }
    window.surveyFrame = async () => {
        const rows = [];
        let previous = await new Promise(requestAnimationFrame);
        for (let i = 0; i < 480 && rows.length < 75; i++) {
            calls = triangles = 0;
            const time = await new Promise(requestAnimationFrame);
            if (calls > 0) {
                rows.push([time - previous, calls, triangles]);
                previous = time;
            }
        }
        if (!rows.length) throw new Error('No measured WebGL draw calls');
        const median = column => {
            const sorted = rows.map(row => row[column]).sort((a, b) => a - b);
            return sorted[Math.floor(sorted.length / 2)];
        };
        return {sample: rows.length, intervalMs: median(0), calls: median(1), triangles: median(2)};
    };
})()"""


def sample(url, output):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        page.add_init_script(PROBE)
        page.goto(url)
        page.wait_for_load_state("networkidle")
        page.wait_for_timeout(2500)
        measures = {"opening": page.evaluate("surveyFrame()")}
        canvas = page.locator("canvas")
        canvas.press("-")
        canvas.press("-")
        page.wait_for_timeout(1200)
        measures["openingWide"] = page.evaluate("surveyFrame()")
        output.write_text(json.dumps(measures, indent=2) + "\n")
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    sample(args.url, args.output)
