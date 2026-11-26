# Street Drive

A browser app that "drives" through Google Street View automatically, so you don't have to click the forward arrows. It plans ahead along the road, glides between panoramas with a zoom-and-crossfade, and stops at junctions until the user picks a direction.

## Files

- `index.html`: markup only (stage, SVG overlay, mini-map container, API-key setup screen, HUD controls).
- `style.css`: all styling.
- `js/`: ES modules loaded from `js/main.js` via `<script type="module">` (no build step):
  - `main.js` entry point and `initApp` callback; `key.js` API key loading and Maps script loading
  - `util.js` constants and helpers; `state.js` the shared mutable state object `S`
  - `graph.js` nodes, junction options, `fill()` planning, `start()`; `choose.js` junction decisions and turn rotation
  - `ring.js` panorama ring and `render()`; `overlay.js` SVG overlay; `minimap.js` mini-map; `compass.js` heading dial (top-left)
  - `loop.js` per-frame loop; `controls.js` HUD and keyboard
- `api-key.txt`: your Google Maps API key (gitignored; copy `api-key.example.txt`).

## Running it

Serve the folder locally and open it in a browser:

```
python3 -m http.server 8000
# then open http://localhost:8000/
```

It needs a Google Maps API key with the **Maps JavaScript API** enabled (Geocoding API too, for address search). The key is read from `api-key.txt` next to `index.html` (fetched at startup). If that file is missing, the first screen asks for it and stores it in `localStorage` under `sv_key`. If the key is referrer-restricted, allow `http://localhost:8000/*`. There are no tests and no dependencies other than the Google Maps script, which is loaded dynamically with callback `initApp`. ES modules require serving over HTTP; opening `index.html` via `file://` won't work.

## How it works (js/)

- **Panorama ring:** three `StreetViewPanorama` instances stacked in `#stage` (`pans`, `slot`, index `i`). Slot `i` is the current view, `i+1` is the next (preloaded), `i+2` is loading. `render()` zooms the current one (`1 + K*e`) while crossfading the next in. `e` is step progress from 0 to 1. Opacity never goes fully to 0 (it uses 0.01) so hidden panos keep loading tiles.
- **Graph and planning:** `mkE()` builds a node from `StreetViewService.getPanorama` data. Links are grouped by direction (25° buckets) into `opts`. The back link is excluded, except at dead ends. A node with 2 or more options is a `junction`. `fill()` plans up to `LOOK` nodes ahead using each node's `chosen` option and stops at the first undecided junction.
- **Junction decisions:** with "Stop at junctions" on, the car halts at an undecided junction (`blocked()`). The user picks with arrow keys, HUD buttons, a click on an overlay arrow, or a click on the mini-map line (`pickDir`, `chooseOpt`). A direction pressed early is stored in `pre` and applied when the next junction is planned. Turns of 30° or more rotate the view first (`startRot`).
- **Speed:** step duration is the real distance between panoramas divided by the chosen speed (km/h), clamped to 200–5000 ms.
- **Overlay:** `overlay()` projects upcoming frames and junction branches onto the view as SVG, using a ground-plane model controlled by `FOV` (90°) and `GH` (2.5 m camera height). Alignment is approximate because the dolly motion is a visual effect, not real geometry, and is best when stopped. Calibrate by adjusting `FOV` and `GH`.
- **Head turn:** hold A / D to look left / right up to 90° (150°/s); release to ease back to centre. `S.look` is added to every panorama's heading (`applyViews` in `ring.js`, `loop.js`) and to the overlay and compass heading, but not to the mini-map arrow. Driving, junction logic and the zoom effect are unaffected.
- **Enlarged mini-map:** the ⤢ button (`setBig` in `minimap.js`) enlarges the map, makes it pannable and stops it following the car. Clicking a spot calls `start("lat,lng")` to reposition the drive (nearest Street View within 1500 m) and collapses the map. Esc or ✕ closes it without moving.
- **Mini-map:** a Google Map in `#mm` that follows the car, with a heading marker, a trail, the planned path, and clickable colored lines for the available turns.

## Constraints and decisions

- Use only the official Google Maps JavaScript API. Do not fetch Street View tiles directly or build a custom renderer, because that violates Google's terms. This is why transitions are zoom plus crossfade.
- Keep Google's attribution and logo visible.
- Every panorama load counts toward the user's Google billing quota. Be careful with changes that increase loads (a larger `LOOK`, reloading panos).
- Keep it dependency-free and buildless unless there is a strong reason.
- `google.maps.Marker` is used for the mini-map arrow. It is deprecated but still supported. `AdvancedMarkerElement` would need a `mapId`.

## Known issues and ideas

- Street View sometimes links driveways or parallel paths, which can cause extra junction stops. Possible fixes are a larger minimum angle or a distance filter.
- Slow connections can show a blurry frame, because the API has no "tiles loaded" event. Lowering the speed helps.
- Ideas: a satellite toggle on the mini-map, a "wander randomly" mode, saving and replaying routes.
