"""Optional browser test. Serve the repo locally and run with Playwright installed."""
import shutil
import sys

from playwright.sync_api import sync_playwright


def check(page, name, action, target):
    """Count actual changes to geometry between frames, not just scheduled timers."""
    result = page.evaluate(
        """async ([action, target]) => {
            const [selector, index] = action;
            const el = document.querySelector(selector);
            if (index == null) el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
            else {
                el.selectedIndex = index;
                el.dispatchEvent(new Event("change"));
            }
            function geometry() {
                return Array.from(document.querySelectorAll(target), n =>
                    n.getAttribute("d") || n.getAttribute("transform") ||
                    n.getAttribute("r") || n.style.transform).join("");
            }
            let previous = geometry(), changes = 0;
            const deadline = performance.now() + 5000;
            while (animations.size && performance.now() < deadline) {
                await new Promise(requestAnimationFrame);
                const current = geometry();
                if (current !== previous) changes++;
                previous = current;
            }
            return [changes, animations.size, !!document.querySelector('[d*=NaN]')];
        }""",
        [action, target],
    )
    frames, pending, invalid = result
    print(name, frames, "changing frames")
    assert frames >= 3 and not pending and not invalid, (name, result)


def run(page):
    page.select_option("#motion", "full")
    wheel = "#charts section:first-child"
    map_paths = "#charts section:nth-child(2) path"
    toggle = '[aria-label^="Switch between"]'
    check(page, "Wheel", ["nav button:nth-child(3)"], wheel + " path")
    check(page, "Labels", ['[aria-label="Add genre"]', 1], wheel + " text")
    check(page, "Back", ['[aria-label="Previous genre"]'], wheel + " path")
    check(page, "Rings", [toggle], map_paths)
    check(page, "Metric", ['[aria-label="Investment metric"]', 1], map_paths)
    check(page, "Tiles", [toggle], map_paths)
    check(page, "Scatter", ["nav button:nth-child(2)"], ".pair circle")
    compare = '[aria-label="Compare with"]'
    mesh = 'svg[aria-label="Show or hide exact scores"] path'
    check(page, "Add comparison", [compare, 2], mesh)
    check(page, "Open", [".pair"], "#zoom")
    check(page, "Close", ["#zoom button"], "#zoom")
    page.select_option("#motion", "subtle")
    check(page, "Subtle", [compare, 3], mesh)
    page.locator("nav button").first.click()
    page.select_option("#motion", "off")
    assert page.evaluate("!animations.size && !document.querySelector('#charts svg').style.clipPath")
    page.emulate_media(reduced_motion="reduce")
    page.reload()
    assert page.input_value("#motion") == "off"
    page.locator("nav button").nth(2).click()
    page.locator(toggle).click()
    assert page.evaluate("!animations.size && !!document.querySelector('#charts path[d]')")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page(viewport={"width": 1194, "height": 834}, has_touch=True)
        errors = []
        page.on("pageerror", lambda error: errors.append(error))
        page.goto(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000/")
        run(page)
        assert not errors, errors
        browser.close()
