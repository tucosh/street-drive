// SVG overlay: upcoming frames and junction branches projected onto the view (ground-plane model).
import { $, FOV, GH, PAL, MPD, rad, clamp, pointAt } from "./util.js";
import { S } from "./state.js";
import { undecided } from "./graph.js";
import { pickIdx } from "./choose.js";

function proj(ll, cam, ch, W, H, F) {
  const dy = (ll.lat - cam.lat) * MPD, dx = (ll.lng - cam.lng) * MPD * Math.cos(cam.lat * rad), h = ch * rad;
  const f = dy * Math.cos(h) + dx * Math.sin(h), r = dx * Math.cos(h) - dy * Math.sin(h);
  return f < 1.5 ? null : { x: W / 2 + F * r / f, y: H / 2 + F * GH / f, f };
}
const lbl = o => Math.abs(o.rel) > 150 ? "▼" : o.rel < -20 ? "◀" : o.rel > 20 ? "▶" : "▲";

export function overlay(cam, ch) {
  const { queue, curr } = S;
  const W = innerWidth, H = innerHeight, F = 0.6 * W / Math.tan(FOV / 2 * rad); let s = "", prev = null;
  for (const ll of queue.map(q => q.ll)) {                      // upcoming frames
    const p = proj(ll, cam, ch, W, H, F); if (!p) { if (prev) break; continue }
    const op = clamp(1.2 - p.f / 90, .2, .9), r = clamp(F * .3 / p.f, 2, 14);
    if (prev) s += `<line x1="${prev.x}" y1="${prev.y}" x2="${p.x}" y2="${p.y}" stroke="#4dd2ff" stroke-opacity="${op * .6}" stroke-width="${r * 1.2}" stroke-linecap="round"/>`;
    s += `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="#fff" fill-opacity="${op}" stroke="#4dd2ff" stroke-width="2"/>`; prev = p;
  }
  const J = undecided();
  if (J) {
    const side = { l: 0, r: 0 };
    J.opts.forEach((o, k) => {
      const col = PAL[k % PAL.length], pa = proj(pointAt(J.ll, o.heading, 3), cam, ch, W, H, F), pb = proj(pointAt(J.ll, o.heading, 18), cam, ch, W, H, F);
      if (pa && pb && pb.x > W * .06 && pb.x < W * .94) {
        const w = clamp(F * .45 / pa.f, 4, 30), ang = Math.atan2(pb.y - pa.y, pb.x - pa.x), hl = w * 2.2, hw = w * 1.6;
        const bx = pb.x - Math.cos(ang) * hl, by = pb.y - Math.sin(ang) * hl, nx = -Math.sin(ang) * hw, ny = Math.cos(ang) * hw;
        s += `<g data-o="${k}" pointer-events="auto"><line x1="${pa.x}" y1="${pa.y}" x2="${bx}" y2="${by}" stroke="rgba(0,0,0,.01)" stroke-width="${w * 2.5}" stroke-linecap="round"/>` +
          `<line x1="${pa.x}" y1="${pa.y}" x2="${bx}" y2="${by}" stroke="${col}" stroke-opacity=".85" stroke-width="${w}" stroke-linecap="round"/>` +
          `<polygon points="${pb.x},${pb.y} ${bx + nx},${by + ny} ${bx - nx},${by - ny}" fill="${col}" fill-opacity=".9"/>` +
          `<text x="${pb.x}" y="${pb.y - 12}" text-anchor="middle" font-size="20" font-weight="700" fill="${col}" stroke="#000" stroke-width="3" paint-order="stroke">${lbl(o)}</text></g>`;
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
