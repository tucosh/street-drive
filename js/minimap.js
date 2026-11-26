// Mini-map: follows the car, shows trail, planned path and clickable turn lines.
import { $, PAL, pointAt, msg } from "./util.js";
import { S } from "./state.js";
import { undecided, start } from "./graph.js";
import { chooseOpt } from "./choose.js";

// Enlarged mode: bigger, pannable, no auto-follow; clicking the map restarts the drive there.
export function setBig(on) {
  S.mmBig = on;
  $("mm").classList.toggle("big", on); $("mmb").textContent = on ? "✕" : "⤢"; $("mmb").title = on ? "Close map (Esc)" : "Enlarge map";
  if (!S.map) return;
  S.map.setOptions({ draggable: on, gestureHandling: on ? "greedy" : "cooperative" });
  google.maps.event.trigger(S.map, "resize");
  if (on) msg("Click the map to drive from there"); else { msg(""); if (S.curr) S.map.setCenter(S.curr.ll) }
}

export function initMap() {
  S.map = new google.maps.Map($("mm"), { center: { lat: 0, lng: 0 }, zoom: 17, disableDefaultUI: true, zoomControl: true,
    draggable: false, gestureHandling: "cooperative", clickableIcons: false, keyboardShortcuts: false });
  S.mk = new google.maps.Marker({ map: S.map, zIndex: 9, icon: { path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 5,
    fillColor: "#ffee33", fillOpacity: 1, strokeColor: "#000", strokeWeight: 1, rotation: 0 } });
  S.trail = new google.maps.Polyline({ map: S.map, strokeColor: "#fff", strokeOpacity: .75, strokeWeight: 3 });
  S.upl = new google.maps.Polyline({ map: S.map, strokeColor: "#4dd2ff", strokeWeight: 5, zIndex: 2 });
  S.map.addListener("click", ev => {
    if (!S.mmBig) return;
    const ll = ev.latLng.toJSON(); setBig(false); start(ll.lat + "," + ll.lng);
  });
  $("mmb").onclick = () => setBig(!S.mmBig);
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
    S.lastMap = now; mk.setPosition(cam); if (!S.mmBig) map.setCenter(cam);
    mk.setIcon({ ...mk.getIcon(), rotation: h });
  }
}
