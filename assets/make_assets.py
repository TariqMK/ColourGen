"""Draws the README banner (assets/banner.png), the GitHub social card (assets/social-card.png)
and the brand board (assets/brand-board.png) from favicon.svg, the theme and the tagline.

Run from the project folder: python assets/make_assets.py
Needs Python 3.10 or later, Playwright with Chromium, and PySide6:
  pip install playwright PySide6 && python -m playwright install chromium
The brand board is drawn by make_brand_board.py from brand.json. Keep brand.json in step with styles.css.
"""

import subprocess
import sys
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


# Social card: GitHub's repo card layout (1280 x 640 px, full bleed, 80 px safe area).
# Icon 168 px with its top at 150 px, name 112 px beside it with a 40 px gap,
# tagline 34 px monospace with its baseline at 420 px.
def social_card_html() -> str:
    icon = (ROOT / "favicon.svg").read_text(encoding="utf-8")
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>
      html, body {{ margin: 0; }}
      .card {{ position: relative; width: 1280px; height: 640px; background: {BG}; overflow: hidden; }}
      .top {{ position: absolute; top: 150px; left: 0; right: 0; height: 168px;
              display: flex; align-items: center; justify-content: center; gap: 40px; }}
      .icon svg {{ width: 168px; height: 168px; display: block; }}
      .name {{ font: 500 112px/1 {SANS}; color: {TEXT}; letter-spacing: -0.02em; }}
      .tagline {{ position: absolute; left: 0; right: 0; top: 393px; text-align: center;
                  font: 400 34px/1 {MONO}; color: {MUTED}; }}
    </style></head><body>
      <div class="card">
        <div class="top"><div class="icon">{icon}</div><div class="name">{NAME}</div></div>
        <div class="tagline">{TAGLINE}</div>
      </div>
    </body></html>"""


def main() -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 320}, device_scale_factor=2)
        page.set_content(banner_html())
        page.locator(".banner").screenshot(path=str(ASSETS / "banner.png"), omit_background=True)

        page = browser.new_page(viewport={"width": 1280, "height": 640}, device_scale_factor=1)
        page.set_content(social_card_html())
        page.locator(".card").screenshot(path=str(ASSETS / "social-card.png"))
        browser.close()
    print("Wrote", ASSETS / "banner.png")
    print("Wrote", ASSETS / "social-card.png")

    subprocess.run(
        [sys.executable, str(ASSETS / "make_brand_board.py"), str(ASSETS / "brand.json"),
         "--out", str(ASSETS / "brand-board.png")],
        check=True,
    )


if __name__ == "__main__":
    main()
