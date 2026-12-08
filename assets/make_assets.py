"""Draws the README banner (assets/banner.png) from favicon.svg, the app's dark theme and the tagline.

Run from the project folder: python assets/make_assets.py
Needs Playwright with Chromium: pip install playwright && python -m playwright install chromium
"""

from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"

NAME = "ColourGen"
TAGLINE = "Matching colours, in your browser."

# Dark theme tokens from styles.css.
BG = "#161615"
BORDER = "#34332f"
TEXT = "#eeede9"
MUTED = "#9a9993"
SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'


def banner_html() -> str:
    icon = (ROOT / "favicon.svg").read_text(encoding="utf-8")
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>
      html, body {{ margin: 0; background: transparent; }}
      .banner {{
        box-sizing: border-box; width: 1280px; height: 320px;
        background: {BG}; border: 1px solid {BORDER}; border-radius: 24px;
        display: flex; align-items: center; justify-content: center; gap: 44px;
      }}
      .icon svg {{ width: 176px; height: 176px; display: block; }}
      .name {{ font: 600 96px/1 {SANS}; color: {TEXT}; letter-spacing: -0.02em; }}
      .tagline {{ font: 400 24px/1 {MONO}; color: {MUTED}; margin-top: 22px; }}
    </style></head><body>
      <div class="banner">
        <div class="icon">{icon}</div>
        <div><div class="name">{NAME}</div><div class="tagline">{TAGLINE}</div></div>
      </div>
    </body></html>"""


def main() -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 320}, device_scale_factor=2)
        page.set_content(banner_html())
        page.locator(".banner").screenshot(path=str(ASSETS / "banner.png"), omit_background=True)
        browser.close()
    print("Wrote", ASSETS / "banner.png")


if __name__ == "__main__":
    main()
