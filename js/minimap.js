// Mini-map: pannable, movable and resizable. Shows trail, planned path, clickable turn lines and
// Street View coverage (blue). Clicking anywhere on it restarts the drive at that spot.
import { $, PAL, pointAt } from "./util.js";
import { S } from "./state.js";
import { undecided, start } from "./graph.js";
import { chooseOpt } from "./choose.js";

const root = document.documentElement.style, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const resized = () => google.maps.event.trigger(S.map, "resize");

// Enlarged mode: a big fixed-size map; click a spot or press Esc / ✕ to go back.
export function setBig(on) {
  S.mmBig = on;
  $("mmw").classList.toggle("big", on); $("mmb").textContent = on ? "✕" : "⤢"; $("mmb").title = on ? "Close map (Esc)" : "Enlarge map";
  resized();
  if (!on) recentre();
}

function recentre() { S.mmFree = false; if (S.curr) S.map.setCenter(S.curr.ll) }

// Pointer-drag helper: calls move(dx, dy) relative to where the drag began.
function dragger(handle, begin, move) {
  handle.addEventListener("pointerdown", ev => {
    ev.preventDefault(); handle.setPointerCapture(ev.pointerId);
    const r = $("mmw").getBoundingClientRect(), x0 = ev.clientX, y0 = ev.clientY, st = begin(r);
    const mv = e => move(e.clientX - x0, e.clientY - y0, r, st);
    const up = () => { handle.removeEventListener("pointermove", mv); handle.removeEventListener("pointerup", up) };
    handle.addEventListener("pointermove", mv); handle.addEventListener("pointerup", up);
  });
}

function initBox() {
  // Move: the box is anchored by its top-right corner (--my, --mx).
  dragger($("mmd"), r => ({ right: innerWidth - r.right, top: r.top }), (dx, dy, r, st) => {
    root.setProperty("--mx", clamp(st.right - dx, 0, innerWidth - r.width) + "px");
    root.setProperty("--my", clamp(st.top + dy, 0, innerHeight - r.height) + "px");
  });
  // Resize: bottom-left grip; top-right corner stays put.
  dragger($("mmr"), () => null, (dx, dy, r) => {
    root.setProperty("--mw", clamp(r.width - dx, 140, r.right) + "px");
    root.setProperty("--mh", clamp(r.height + dy, 140, innerHeight - r.top) + "px");
    resized();
  });
}

export function initMap() {
  S.map = new google.maps.Map($("mm"), { center: { lat: 0, lng: 0 }, zoom: 17, disableDefaultUI: true, zoomControl: true,
    draggable: true, gestureHandling: "greedy", clickableIcons: false, keyboardShortcuts: false,
    draggableCursor: "crosshair", draggingCursor: "grabbing" });          // crosshair = click to drive there; drag still pans
  S.mk = new google.maps.Marker({ map: S.map, zIndex: 9, clickable: false, icon: { path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 5,
    fillColor: "#ffee33", fillOpacity: 1, strokeColor: "#000", strokeWeight: 1, rotation: 0 } });
  S.trail = new google.maps.Polyline({ map: S.map, strokeColor: "#fff", strokeOpacity: .75, strokeWeight: 3, clickable: false });
  S.upl = new google.maps.Polyline({ map: S.map, strokeColor: "#4dd2ff", strokeWeight: 5, zIndex: 2, clickable: false });
  // Blue lines on roads that have Street View, like the Street View web page.
  new google.maps.StreetViewCoverageLayer().setMap(S.map);

  S.map.addListener("dragstart", () => { S.mmFree = true });            // panning stops the auto-follow
  S.map.addListener("click", ev => {                                    // click a spot (e.g. on a blue line) to drive from there
    const ll = ev.latLng.toJSON(); S.mmFree = false;
    if (S.mmBig) setBig(false);
    start(ll.lat + "," + ll.lng);
  });
  $("mmb").onclick = () => setBig(!S.mmBig);
  $("mmc").onclick = recentre;
  initBox();
  addEventListener("keydown", ev => { if (ev.key === "Escape" && S.mmBig) setBig(false) });
}

export function updateMap(now, cam, h) {
  const { map, mk } = S;
  if (!map) return;
  if (S.mapDirty) {
    S.mapDirty = false;
    S.upl.setPath([S.curr.ll, ...S.queue.map(q => q.ll)]); S.trail.setPath(S.trailPts);
    S.optPl.forEach(p => p.setMap(null)); S.optPl = [];
    const J = undecided();
    if (J) J.opts.forEach((o, k) => {
      const pl = new google.maps.Polyline({ map, path: [J.ll, pointAt(J.ll, o.heading, 45)], strokeColor: PAL[k % PAL.length], strokeWeight: 8, zIndex: 5 });
      pl.addListener("click", () => chooseOpt(J, o)); S.optPl.push(pl);
    });
  }
  if (now - S.lastMap > 90) {
    S.lastMap = now; mk.setPosition(cam); if (!S.mmFree) map.setCenter(cam);
    mk.setIcon({ ...mk.getIcon(), rotation: h });
  }
}
