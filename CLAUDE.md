# Street Drive

A browser app that "drives" through Google Street View automatically, so you don't have to click the forward arrows. It plans ahead along the road, glides between panoramas with a zoom-and-crossfade, and stops at junctions until the user picks a direction.

## Files

- `index.html`: markup only (stage, SVG overlay, mini-map container, API-key setup screen, HUD controls).
- `style.css`: all styling.
- `js/`: ES modules loaded from `js/main.js` via `<script type="module">` (no build step):
  - `main.js` entry point and `initApp` callback; `key.js` API key loading and Maps script loading
  - `util.js` constants and helpers; `state.js` the shared mutable state object `S`
  - `graph.js` nodes, junction options, `fill()` planning, `start()`; `choose.js` junction decisions and turn rotation
  - `ring.js` panorama ring and `render()`; `overlay.js` SVG overlay; `minimap.js` mini-map; `compass.js` heading dial (top-left); `info.js` road, next junction and imagery date
  - `loop.js` per-frame loop; `controls.js` HUD and keyboard; `parseurl.js` pasted Maps URL parser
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
- **Graph and planning:** `mkE()` builds a node from `StreetViewService.getPanorama` data. Links are grouped by direction (25° buckets) into `opts`. The back link is never an option (kept as `node.back` for U-turns). At a dead end `opts` is empty, so `fill()` stops the car with "End of the road"; ↓ turns it around. A node with 2 or more options is a `junction`. `fill()` plans up to `LOOK` nodes ahead using each node's `chosen` option and stops at the first undecided junction.
- **Junction decisions:** "Stop at junctions" is off by default (`S.stopMode`, checkbox `#stp`); with it on, the car halts at an undecided junction (`blocked()`). The user picks with arrow keys, HUD buttons, a click on an overlay arrow, or a click on the mini-map line (`pickDir`, `chooseOpt`). With stop-at-junctions off the car still waits at a junction that has no straight-ahead road (`optFor(…, "S")` undefined, e.g. a T), because guessing a side is how a missed press used to turn left (`blocked()`, `fill()`). A left/right/ahead press is one decision per key press (auto-repeat ignored). If a planned junction already offers that turn the nearest such junction is re-decided; otherwise the press is stored in `S.pre` and waits for the first junction that has that turn (junctions without it are skipped, Esc cancels). Left/right pick the sharpest option on that side. `turnAhead()` feeds the bottom hint: "↱ Turning right ahead", then "… onto <street> in N m" once the junction is planned. Esc cancels a pending `pre`. Turns of 30° or more rotate the view first (`startRot`).
- **Speed:** step duration is the real distance between panoramas divided by the chosen speed (km/h), clamped to 200–5000 ms.
- **Load counter:** the info panel shows `Pano loads` (panoramas set into the ring, `S.loads` in `ring.js load()`) and `lookups` (`getPanorama` calls, `S.lookups` in `graph.js getPano`), counted since page load, as a rough proxy for Google billing. The route line only reaches as far as the planned queue (`LOOK` nodes); raising `LOOK` lengthens it but costs more loads.
- **Overlay:** `overlay()` draws the planned route (smoothed with a 1-2-1 filter) and each undecided junction branch (straight, 45 m) as thin blue lines with a dark halo, projected onto the view as SVG, using a ground-plane model controlled by `FOV` (90°) and `GH` (2.5 m camera height). Alignment is approximate because the dolly motion is a visual effect, not real geometry, and is best when stopped. Calibrate by adjusting `FOV` and `GH`.
- **Info panel (`info.js`, top-left under the compass):** current road name (the `description` of the link we arrived by, `node.via`; falls back to the panorama's location description minus house number), the next junction with distance and the street names of its options, and the imagery date (`imageDate`). Names come from Street View link descriptions and are missing in some areas; the panel just omits what it doesn't have.
- **U-turn:** the `U` key (or ↓; there is no HUD button) means "turn around right here", anywhere, not just at junctions. `uturn()` (`choose.js`) sets `S.uturnReq`; the frame loop calls `doUturn()` as soon as the car is on a panorama (`e === 0`, not rotating), speeding up the current step first if mid-step. It chooses `curr.back`, drops the plan and refills. Overlay/dead-end badges still pick a specific option via `chooseOpt`.
- **Start from a link (`parseurl.js`, `controls.js`, `graph.js start()`):** the HUD location box (`#loc`) accepts `lat,lng`, an address, or a pasted Google Maps / Street View URL (pasting a URL starts immediately). `parseViewUrl()` reads `@lat,lng,…,HEADINGh` (address bar), `viewpoint=&heading=&pano=` (our debug link), `cbll=&cbp=`, `ll=`/`q=`, and the pano id in `data=!1s<id>!2e`. `start({ ll, heading, pano })` loads that exact pano when given an id (else nearest within 1500 m), travels along the link nearest the heading and sets the remaining angle (≤ 90°) as the head turn. Short links (`maps.app.goo.gl`) can't be resolved client-side and give an error.
- **Debug URL window (`debug.js`):** The HUD "URL" button toggles a panel with a `google.com/maps/@?api=1&map_action=pano&viewpoint=…&heading=…&fov=90` link for the current view (adds `&pano=<id>` when sitting on a panorama). It refreshes at ~4 Hz, pauses while its text box is focused, and has Copy and Open buttons.
- **Head turn:** drag on the Street View (`#stage`, handlers in `controls.js`) like real Street View: the scene follows the pointer (drag right = look left, `FOV` degrees per screen width), up to 90° either way, and it stays where you leave it; double-click or C re-centres (eased). During a drag `S.look` is set directly and `applyViews()` is called; otherwise `S.look` eases toward `S.lookTarget`. Horizontal only (no pitch). `S.look` is added to every panorama's heading (`applyViews` in `ring.js`, `loop.js`) and to the overlay and compass heading, but not to the mini-map arrow. Driving, junction logic and the zoom effect are unaffected.
- **Mini-map interaction (`minimap.js`):** the map is always pannable (panning sets `S.mmFree`, which stops it following the car; ⌖ recentres). The pointer is a crosshair (grabbing while dragging); the car marker, trail and route lines are `clickable: false` so they never swallow a click. Clicking anywhere on it, e.g. on a blue line, calls `start("lat,lng")` to reposition the drive (nearest Street View within 1500 m). Box layout lives in `#mmw` with CSS vars: drag the ✥ grip (top-left) to move it (`--mx/--my`, anchored top-right), the ⇙ grip (bottom-left) to resize it (`--mw/--mh`). ⤢ toggles a big fixed-size view; Esc or ✕ closes it. A `StreetViewCoverageLayer` draws the blue lines of roads that have Street View.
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
