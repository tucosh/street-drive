// Panorama ring: three stacked StreetViewPanoramas, zoomed and crossfaded as the car advances.
import { $, K } from "./util.js";
import { S } from "./state.js";

const PANO_OPTS = { disableDefaultUI: true, clickToGo: false, linksControl: false, scrollwheel: false,
  disableDoubleClickZoom: true, motionTracking: false, motionTrackingControl: false, showRoadLabels: false,
  addressControl: false, fullscreenControl: false, panControl: false, zoomControl: false, enableCloseButton: false };

export function initRing() {
  S.svc = new google.maps.StreetViewService();
  for (let n = 0; n < 3; n++) {
    const d = document.createElement("div"); d.className = "pano"; $("stage").appendChild(d);
    S.pans.push({ div: d, p: new google.maps.StreetViewPanorama(d, PANO_OPTS) });
  }
}

export function load(s, en) {
  if (S.slot[s] === en.pano) return;
  S.slot[s] = en.pano; S.loads++; const p = S.pans[s].p;
  p.setPano(en.pano); p.setPov({ heading: en.heading + S.look, pitch: 0 }); p.setZoom(1);
}

// Apply travel heading + head turn to every panorama that is on screen or preloading.
export function applyViews() {
  const { curr, queue, i, rot } = S, set = (s, h) => S.pans[s].p.setPov({ heading: h + S.look, pitch: 0 });
  set(i, rot ? rot.cur : curr.heading);
  if (queue[0]) set((i + 1) % 3, queue[0].heading);
  if (queue[1]) set((i + 2) % 3, queue[1].heading);
}

// Opacity never reaches 0 (uses 0.01) so hidden panos keep loading tiles.
export function render() {
  for (let n = 0; n < 3; n++) {
    const r = (n - S.i + 3) % 3, el = S.pans[n].div.style; let s, o, z;
    if (r === 0) { s = 1 + K * S.e; o = 1; z = 1 }
    else if (r === 1 && S.queue.length) {
      const f = Math.min(1, Math.max(0, (S.e - 0.3) / 0.6));
      o = Math.max(0.01, f * f * (3 - 2 * f)); s = (1 + K * S.e) / (1 + K); z = 2;
    } else { s = 1; o = 0.01; z = 0 }
    el.transform = "scale(" + s + ")"; el.opacity = o; el.zIndex = z;
  }
}
