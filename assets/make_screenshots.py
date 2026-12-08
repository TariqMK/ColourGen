"""Takes the README screenshots of the real ColourGen page in headless Chromium, in light and dark mode.

Run from the project folder: python assets/make_screenshots.py
Needs Playwright with Chromium: pip install playwright && python -m playwright install chromium
The page is loaded from the project files, with no server and no network. A fixed random seed
makes every run give the same palettes.
"""

from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "screenshots"
ORIGIN = "http://colourgen.test"
SIZE = {"width": 1120, "height": 720}
SEED = 20261208

# Replaces Math.random with a seeded generator before the page's scripts run.
SEEDED_RANDOM = f"""(() => {{
  let s = {SEED} >>> 0;
  Math.random = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}})();"""


def serve_from_disk(route):
    path = route.request.url.removeprefix(ORIGIN).split("#")[0].split("?")[0].lstrip("/") or "index.html"
    file = (ROOT / path).resolve()
    if ROOT in file.parents and file.is_file():
        route.fulfill(path=str(file))
    else:
        route.fulfill(status=404, body="")


def open_page(browser, theme):
    context = browser.new_context(viewport=SIZE, device_scale_factor=2, color_scheme=theme)
    context.add_init_script(SEEDED_RANDOM)
    context.route(f"{ORIGIN}/**", serve_from_disk)
    page = context.new_page()
    page.goto(f"{ORIGIN}/")
    page.wait_for_selector(".swatch")
    return context, page


def settle(page):
    page.mouse.move(0, 0)
    page.wait_for_timeout(350)


def shoot(page, name, theme):
    page.wait_for_timeout(350)
    page.screenshot(path=str(OUT / f"{name}-{theme}.png"))


def take_views(browser, theme):
    # Main view: a triadic palette of 5 colours.
    context, page = open_page(browser, theme)
    page.select_option("#scheme", "triadic")
    settle(page)
    shoot(page, "palette", theme)

    # Lock two colours, generate again, and show the tools on a locked colour.
    page.hover(".swatch:nth-child(2)")
    page.click(".swatch:nth-child(2) .lock")
    page.hover(".swatch:nth-child(4)")
    page.click(".swatch:nth-child(4) .lock")
    page.click("#generate")
    page.hover(".swatch:nth-child(2)")
    shoot(page, "locked", theme)

    # Copy a hex code: the "Copied" message shows.
    settle(page)
    page.click(".swatch:nth-child(3) .hex")
    page.mouse.move(0, 0)
    page.wait_for_timeout(150)
    page.screenshot(path=str(OUT / f"copy-{theme}.png"))

    # Text export with CSS variables selected.
    page.wait_for_timeout(1800)
    page.click("#export-text")
    page.click("#format-tabs button:has-text('CSS variables')")
    page.mouse.move(0, 0)
    shoot(page, "export-text", theme)
    context.close()

    # A monochromatic palette of 6 colours.
    context, page = open_page(browser, theme)
    page.select_option("#scheme", "monochromatic")
    page.click("#count-up")
    settle(page)
    shoot(page, "monochromatic", theme)
    context.close()


def take_png_export(browser):
    # Saves the image the Export PNG button makes, as an example of the export.
    context, page = open_page(browser, "light")
    page.select_option("#scheme", "triadic")
    with page.expect_download() as download:
        page.click("#export-png")
    download.value.save_as(str(OUT / "export-png.png"))
    context.close()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for theme in ("light", "dark"):
            take_views(browser, theme)
        take_png_export(browser)
        browser.close()
    for f in sorted(OUT.glob("*.png")):
        print("Wrote", f.relative_to(ROOT))


if __name__ == "__main__":
    main()
