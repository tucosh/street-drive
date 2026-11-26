// SVG overlay: the planned route and junction branches as thin, outlined blue lines laid on the ground
// (ground-plane projection; alignment is approximate while moving, best when stopped).
import { $, FOV, GH, PAL, MPD, rad, clamp, pointAt } from "./util.js";
import { S } from "./state.js";
import { undecided } from "./graph.js";
import { pickIdx } from "./choose.js";

const NEAR = 1.5, LINE_W = 0.09, BLUE = "#4dd2ff";    // nearest drawn distance (m); ground line width (m); line colour

// Ground-plane position of ll relative to the camera: f = metres ahead, r = metres to the right.
function rel(ll, cam, ch) {
  const dy = (ll.lat - cam.lat) * MPD, dx = (ll.lng - cam.lng) * MPD * Math.cos(cam.lat * rad), h = ch * rad;
  return { f: dy * Math.cos(h) + dx * Math.sin(h), r: dx * Math.cos(h) - dy * Math.sin(h) };
}
const scr = (p, W, H, F) => ({ x: W / 2 + F * p.r / p.f, y: H / 2 + F * GH / p.f, f: p.f });
const lerp = (a, b, t) => ({ f: a.f + (b.f - a.f) * t, r: a.r + (b.r - a.r) * t });
// f is linear along a ground segment, so clipping to f >= NEAR is a simple interpolation.
function clipNear(a, b) {
  if (a.f < NEAR && b.f < NEAR) return null;
  if (a.f < NEAR) a = lerp(a, b, (NEAR - a.f) / (b.f - a.f));
  else if (b.f < NEAR) b = lerp(b, a, (NEAR - b.f) / (a.f - b.f));
  return [a, b];
}

// A polyline of ground points as a dark halo plus a blue core. Width follows perspective, so it tapers with distance.
function ribbon(pts, W, H, F) {
  let halo = "", core = "";
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = clipNear(pts[i], pts[i + 1]); if (!seg) continue;
    const a = scr(seg[0], W, H, F), b = scr(seg[1], W, H, F), w = clamp(F * LINE_W / ((a.f + b.f) / 2), 1.2, 6);
    const l = `x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}"`;
    halo += `<line ${l} stroke-width="${(w + 3).toFixed(1)}"/>`; core += `<line ${l} stroke-width="${w.toFixed(1)}"/>`;
  }
  // Group opacity composites each layer once, so overlapping round caps don't show as dots.
  return `<g stroke="#000" opacity=".4" stroke-linecap="round">${halo}</g><g stroke="${BLUE}" opacity=".9" stroke-linecap="round">${core}</g>`;
}
// Panorama positions wobble sideways around the road centre; a few passes of a 1-2-1 filter give a calm line.
function smooth(pts, passes = 3) {
  for (let n = 0; n < passes; n++)
    pts = pts.map((q, i) => i === 0 || i === pts.length - 1 ? q :
      { lat: (pts[i - 1].lat + 2 * q.lat + pts[i + 1].lat) / 4, lng: (pts[i - 1].lng + 2 * q.lng + pts[i + 1].lng) / 4 });
  return pts;
}
const lbl = o => Math.abs(o.rel) > 150 ? "▼" : o.rel < -20 ? "◀" : o.rel > 20 ? "▶" : "▲";
const BRANCH_M = [0, 3, 10, 20, 32, 45];              // metres out along a junction branch

export function overlay(cam, ch) {
  const { queue, curr } = S;
  const W = innerWidth, H = innerHeight, F = 0.6 * W / Math.tan(FOV / 2 * rad); let s = "";
  if (queue.length) s += ribbon(smooth([cam, ...queue.map(q => q.ll)]).map(ll => rel(ll, cam, ch)), W, H, F);   // planned route, follows the road

  const J = undecided();
  if (J) {
    const side = { l: 0, r: 0 };
    J.opts.forEach((o, k) => {
      const col = PAL[k % PAL.length], pts = BRANCH_M.map(m => rel(pointAt(J.ll, o.heading, m), cam, ch));
      const pa = pts[1], pb = pts[pts.length - 1], sb = pb.f > NEAR && scr(pb, W, H, F);
      if (pa.f > NEAR && sb && sb.x > W * .06 && sb.x < W * .94) {
        const sa = scr(pa, W, H, F);
        s += ribbon(pts, W, H, F) +
          `<g data-o="${k}" pointer-events="auto"><line x1="${sa.x}" y1="${sa.y}" x2="${sb.x}" y2="${sb.y}" stroke="rgba(0,0,0,.01)" stroke-width="28" stroke-linecap="round"/>` +
          `<text x="${sb.x}" y="${sb.y - 10}" text-anchor="middle" font-size="16" font-weight="700" fill="${col}" stroke="#000" stroke-width="3" paint-order="stroke">${lbl(o)}</text></g>`;
      } else {                                                   // off-screen branch: edge badge
        const right = o.rel > 0, n = right ? side.r++ : side.l++, x = right ? W - 118 : 14, y = H * .38 + n * 46;
        s += `<g data-o="${k}" pointer-events="auto"><rect x="${x}" y="${y}" width="104" height="36" rx="10" fill="rgba(0,0,0,.7)" stroke="${col}" stroke-width="3"/>` +
          `<text x="${x + 52}" y="${y + 24}" text-anchor="middle" font-size="16" font-weight="700" fill="#fff">${Math.abs(o.rel) > 150 ? "▼ U-turn" : right ? "Right ▶" : "◀ Left"}</text></g>`;
      }
    });
    if (J === curr && J.back && !J.opts.includes(J.back))
      s += `<g data-o="B" pointer-events="auto"><rect x="${W / 2 - 52}" y="${H * .74}" width="104" height="36" rx="10" fill="rgba(0,0,0,.7)" stroke="#fff" stroke-width="2"/>` +
        `<text x="${W / 2}" y="${H * .74 + 24}" text-anchor="middle" font-size="16" font-weight="700" fill="#fff">▼ U-turn</text></g>`;
  }
  $("ov").innerHTML = s;
}

export function initOverlay() {
  $("ov").addEventListener("pointerdown", ev => { const t = ev.target.closest("[data-o]"); if (t) pickIdx(t.dataset.o) });
}
