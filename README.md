# ColourGen

Make matching colour palettes of up to 6 colours, built on colour theory. Runs in your browser. Sends no data.

**Contents:** [What it does](#what-it-does) · [Privacy](#privacy) · [Open it](#open-it) · [How to use](#how-to-use) · [For developers](#for-developers) · [Licence](#licence)

## What it does

ColourGen picks colours that go together. Each palette follows a colour harmony, a rule from colour theory about which hues work well side by side.

### Colour harmonies

Choose a harmony, or let **Auto** pick one for each palette. The bar at the bottom of the page names the harmony and explains it in one line.

| Harmony | What you get |
|---|---|
| Analogous | Neighbouring hues. Calm and cohesive. |
| Monochromatic | One hue in several tints and shades. |
| Complementary | Two opposite hues (180° apart). High contrast. |
| Split complementary | One hue plus the two hues beside its opposite. |
| Triadic | Three hues spaced 120° apart. Vibrant and balanced. |
| Square (tetradic) | Four hues spaced 90° apart. Rich and varied. |

### Lock the colours you like

Lock a colour and it stays when you generate again. The other colours are chosen to fit around it, so the palette still follows the harmony.

### Hex, RGB and HSL values

Every colour shows its hex code, RGB and HSL values. Click a hex code to copy it.

### Export as text or image

Save the palette as text: a hex list, CSS variables, SCSS variables or JSON. Or save it as a PNG image, 1600 x 1000 px, with each colour's hex and RGB values on it.

### Share a palette

The page address holds the palette, including which colours are locked. Copy the address to share the palette or come back to it later.

## Privacy

- Everything runs in your browser. Nothing you make is sent anywhere.
- No accounts, no tracking, no adverts, no cookies.
- The page loads no outside fonts, scripts or services. It only loads its own files from GitHub Pages.
- Exports are made on your device and saved straight to your downloads.

## Open it

Open **https://tariqmk.github.io/ColourGen/** in any current web browser, on a computer or a phone. There is nothing to install.

## How to use

### Make a palette

1. Select a harmony in **Harmony**, or keep **Auto (any harmony)**.
2. Set the number of colours with **−** and **+** (2 to 6).
3. Select **Generate**, or press the Space bar.

> [!TIP]
> Select **Undo**, or press Ctrl+Z (⌘Z on a Mac), to go back to the previous palette.

### Keep or change a colour

1. Move the pointer over a colour to show its tools. On a phone, the tools are always visible.
2. Select the lock to keep the colour. Select it again to unlock it.
3. Select the pencil to choose your own colour. A colour you choose is locked automatically.
4. Select **×** to remove that colour.

### Export the palette

1. Select **Export text**, select a format, then select **Copy** or **Download file**.
2. Select **Export PNG** to save the palette as an image.

## For developers

Building the app yourself or changing it? Everything you need is below.

<details>
<summary><strong>Run from source</strong></summary>

The site is plain HTML, CSS and JavaScript. There is no build step and there are no dependencies.

1. Clone the repository.
2. In the project folder, start a local web server:

       python3 -m http.server 8000

3. Open http://localhost:8000.

> [!NOTE]
> Opening `index.html` directly from disk does not work. The scripts are ES modules, which browsers do not load from `file://`.

</details>

<details>
<summary><strong>Run the tests</strong></summary>

The tests use the test runner built into Node.js 18 or later. Run from the project folder:

    node --test

</details>

<details>
<summary><strong>How it works</strong></summary>

- `palette.js` holds the colour maths and the harmonies. It has no page code, so the tests run it directly.
- `app.js` draws the page and handles locking, editing, undo, the page address and exports.
- Colours are generated in OKLCH, a colour space where equal steps look equal to the eye. Each harmony turns the hue by fixed angles from a base colour. Colours outside the sRGB range lose saturation until they fit.
- The first locked colour is the base colour. Each locked colour replaces the generated colour closest to it.

</details>

<details>
<summary><strong>Publishing</strong></summary>

GitHub Pages serves the site from the `main` branch, root folder. Every push to `main` updates the live site within a few minutes. The `.nojekyll` file stops GitHub Pages from processing the files with Jekyll.

</details>

## Licence

GPL v3. See [LICENSE](LICENSE).
