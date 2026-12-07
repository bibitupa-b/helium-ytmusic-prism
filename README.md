# Helium Prism TUI for YouTube Music

![Helium Prism TUI for YouTube Music](docs/assets/helium-prism-readme.png)

**[Download latest release](https://github.com/bibitupa-b/helium-ytmusic-prism/releases/latest)**

A lightweight, zero-blur **ASCII-2 / TUI** overhaul for `music.youtube.com` built as a standalone Manifest V3 extension for **Helium** (and other Chromium browsers).

Designed to match the **Helium Prism** aesthetic with a live 24 FPS WebGL2 Shimmer backdrop, **JetBrains Mono** typography, uniform square album grids, an `ncmpcpp`-inspired Now Playing queue, and minimal GPU/CPU overhead.

---

## Showcase

### Home & Clean TUI Grids
![Home & TUI Grids](assets/showcase-home.png)

### 1:1 Now Playing & `ncmpcpp`-style Queue
![Now Playing & Queue](assets/showcase-now-playing.png)

---

## Features

- **Helium Prism WebGL2 Shimmer (24 FPS):** Uses the authentic Helium Prism GLSL shimmer & grain renderer (`ogl`), throttled to ~24 FPS with automatic pause on hidden tabs and `prefers-reduced-motion` support.
- **Zero-Blur TUI / ASCII-2 Surfaces:** Replaces heavy `backdrop-filter: blur` layers with crisp, semi-opaque midnight-indigo panels (`0–2px` sharp corners, `1px` indigo borders) and `>` active cursors.
- **Clean Home, Explore & Library Grids:**
  - Converts horizontal carousels into tidy, scrollable-free grids (capped at 8 items per shelf) with `content-visibility: auto` lazy rendering.
  - Forces all thumbnails (including 16:9 video previews) into uniform `1:1` squares and removes giant white play overlays.
  - Hides Home mood chip bars, shelf avatars/usernames, view counts, and Upgrade/Premium promos.
  - Adds ASCII-2 section headers (`┌──[ TITLE ]──`) and `[ ЕЩЁ ]` / `[ MORE ]` buttons.
- **1:1 Square Now Playing Monitor & `ncmpcpp` Queue:**
  - Eliminates 16:9 black pillarboxes around square covers in `ytmusic-player`.
  - Adds a `┌──[ NOW PLAYING ]` header with `[▶ PLAY]` / `[II PAUSE]` status and clean title/artist readout.
  - Styles queue tabs as `[ ДАЛЕЕ ] [ ТЕКСТ ] [ ПОХОЖИЕ ]`, hides the Comments tab, fixes Save button contrast, and renders a numbered (`01`, `02`, …) text-only queue with `>` on the active track.
- **TUI Bottom Dock (`ytmusic-miniplayer`):**
  - Replaces YouTube's red progress bar with a crisp indigo gradient.
  - Strips view/like counts from the track byline and extracts cover-art ambient glow (`--prism-ambient-rgb`) with monochrome fallback to Helium Prism cobalt.
- **JetBrains Mono Everywhere:** Applies `JetBrains Mono` (with `ui-monospace` fallback) across the UI without breaking SVG icons.

---

## Installation (Unpacked)

1. Download or clone this repository (or grab the release ZIP and extract it).
2. Open `chrome://extensions` (or `helium://extensions`) in your browser.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the `helium-ytmusic-prism` folder.
5. Open or refresh `https://music.youtube.com`.

*(For the full typography experience, install [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono/releases) on your system.)*

---

## Building from Source

Requires [Bun](https://bun.sh):

```bash
bun install
bun run build
```

This bundles `src/prism.js` and the GLSL shaders from `src/vendor/prism/` into `scripts/prism.js`.

---

## License & Credits

- Licensed under **GPL-3.0-only** (see [LICENSE](LICENSE)) because it bundles the [Helium Prism](https://github.com/imputnet/helium-prism) WebGL Shimmer renderer and shaders (`GPL-3.0-only`) alongside [OGL](https://github.com/oframe/ogl) (`Unlicense`).
- Inspired by [exsesx/helium-new-tab](https://github.com/exsesx/helium-new-tab).
