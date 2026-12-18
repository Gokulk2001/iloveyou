# I love you — in every language

A single 3D rose, and “I love you” in 121 languages orbiting it. A small, quiet,
interactive love letter. No build step, no dependencies to install.

```
index.html          the page
css/style.css       all styling
js/main.js          loop, controls, caption cycling, list panel
js/scene.js         renderer, lights, camera, bloom
js/rose.js          procedural rose (petals, sepals, stem, leaves, thorns)
js/petals.js        falling petals + dust motes
js/textOrbit.js     the orbiting halo of phrases
js/languages.js     the 121 translations  <-- edit this to add your own
serve.ps1           one-click local preview server (PowerShell only)
assets/og.jpg       1200×630 share-card image for link previews
.nojekyll           tells GitHub Pages to serve the files as-is
```

## Preview it locally

The site uses ES modules, which browsers won't load from `file://`. Use any
static server — `serve.ps1` is included so you don't need to install anything:

- **Right-click `serve.ps1` → Run with PowerShell**, or
- run `powershell -ExecutionPolicy Bypass -File .\serve.ps1` in this folder.

Then open <http://localhost:8080/>. Press `Ctrl+C` in the window to stop it.

> If PowerShell blocks the script ("running scripts is disabled"), run this once:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

## Put it on GitHub Pages

Works from the GitHub website alone — no Git required.

1. Create a new repository on <https://github.com/new> (e.g. `love`). Public.
2. On the new repo's page click **Add file → Upload files**.
3. Drag **the contents of this folder** (not the folder itself) into the
   upload area. Make sure `index.html` sits at the top level of the repo,
   not inside another folder. Commit.
   - The `.nojekyll` file is hidden; if your file picker doesn't show it,
     skip it — it isn't required. (You can also create it with
     **Add file → Create new file**, name it `.nojekyll`, leave it empty.)
4. Go to **Settings → Pages**.
5. Under *Build and deployment*: Source **Deploy from a branch**,
   Branch **main**, folder **/ (root)** → **Save**.
6. Wait a minute or two. The link appears at the top of the Pages settings:
   `https://<your-username>.github.io/love/`

Every push to `main` redeploys automatically.

A 1200×630 share card is already included at `assets/og.jpg` (captured from the
site itself). Replace it if you change the direction, otherwise links to the
page will unfurl with a rose preview in WhatsApp, iMessage, Slack, X, etc.

## Using it

| Action | Effect |
|---|---|
| Drag | Orbit the camera around the rose |
| Scroll / pinch | Zoom |
| Click / tap the rose | Bloom pulse + a few petals shaken loose (once it has opened) |
| Double-click | Glide back to the home view |
| `←` / `→` | Previous / next language |
| `Space` | Pause / resume motion |
| `L` | Open the full list of 121 languages (click one to jump to it) |
| `F` | Fullscreen |
| `R` | Reset the view |

The orbit halo is decorative; the **☰** button opens the complete list as plain
text, which is also what screen readers and search engines see.

## Adding or changing a language

Open `js/languages.js` and add one line:

```js
{ name: 'Klingon', native: 'tlhIngan Hol', phrase: 'qamuSHa’' },
```

`name` is the English name shown in the caption, `native` is optional.
For right-to-left scripts add `rtl: true`. The counter, the orbit and the list
all update themselves.

Two notes on the translations: many languages gender the speaker or the person
being addressed, so a single phrase is only one valid form (for example the
Hindi and Arabic entries use the masculine-speaker / masculine-addressee form).
They were curated carefully but not every one has been checked by a native
speaker — corrections are one-line edits.

## How it works (short version)

- **The rose** is pure geometry: a parametric petal surface that can cup, lean,
  roll its outer edges and lift into a small point at the rim. 65 petals in six
  whorls of 5 / 8 / 13 / 13 / 13 / 13 are threaded on a golden-angle spiral:
  a tight, dark spiral heart inside a goblet of crimson, with rolled outer lips
  and a slightly paler rim, all vertex-coloured from oxblood at the base to
  crimson at the edge and lit by a physical sheen material with a warm key, a
  pink rim and a soft studio environment. A tube along a spline forms the stem;
  leaves are curved shapes; thorns are tiny cones; five sepals wrap the bud.
- **The grow-in**: every visit plays a slow ~7-second opening. First the stem
  rises from the bottom of the frame, a soft tip swelling ahead of it while
  leaves and thorns unfurl as it passes. Then a tight green calyx appears at
  the top and swells around a closed bud. Finally the whorls unfurl from the
  inside out (three and a half seconds), the sepals peel back and droop, the
  outer guard petals roll open last, and the loose petals and dust fade in.
  Once open, breathing, sway and tap-for-pulse take over. Pause / Space freezes
  the growth wherever it is; reloading replays it. The timings live in one
  place: `TIMELINE` at the top of `js/rose.js`.
- **The motion**: the camera orbits slowly on its own (OrbitControls
  `autoRotate`), the bloom breathes at about 1%, the stem sways, and loose
  petals + dust drift down. Reduced-motion users skip the grow-in and get the
  fully bloomed rose immediately, still.
- **The words** are real DOM text (so they stay razor sharp in any script)
  placed by projecting 3D points into the screen every frame. The halo lives in
  camera space, so it always faces you. The centre caption crossfades every
  3.4 s and loops forever.
- **Performance**: one draw call for all falling petals (instanced), capped
  pixel ratio, and an automatic one-way drop to a lighter setting (no bloom,
  lower resolution) if the device can't hold ~40 fps.

## Privacy

No analytics, no cookies, no backend. The only network requests are Three.js
from jsDelivr and the Cormorant Garamond font from Google Fonts. To be fully
self-contained, download those two and point `index.html`'s import map /
`<link>` at local copies.
