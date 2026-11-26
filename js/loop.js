// Main animation loop: advances the car, drives the ring, overlay and mini-map.
import { $, clamp, dist, sd } from "./util.js";
import { S } from "./state.js";
import { blocked, fill } from "./graph.js";
import { startRot } from "./choose.js";
import { load, render, applyViews } from "./ring.js";
import { overlay } from "./overlay.js";
import { updateMap } from "./minimap.js";
import { updateCompass } from "./compass.js";

export function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(now - S.last, 100); S.last = now;
  if (!S.curr) return;
  const { queue } = S;
  load(S.i, S.curr);
  if (queue[0]) load((S.i + 1) % 3, queue[0]);
  if (queue[1]) load((S.i + 2) % 3, queue[1]);
  // Head turn: hold to turn (150°/s) up to 90° either way; release to ease back to centre.
  const lk = S.lookKeys, dir = (lk.R ? 1 : 0) - (lk.L ? 1 : 0), prevLook = S.look;
  if (dir) S.look = clamp(S.look + dir * 150 * dt / 1000, -90, 90);
  else if (S.look) S.look = Math.abs(S.look) <= 300 * dt / 1000 ? 0 : S.look - Math.sign(S.look) * 300 * dt / 1000;
  const lookMoved = S.look !== prevLook;
  if (S.rot) {
    const r = S.rot, p = Math.min(1, (now - r.t0) / r.dur), s = p * p * (3 - 2 * p);
    r.cur = r.from + r.delta * s;
    if (p >= 1) { S.curr.heading = (r.from + r.delta + 360) % 360; S.rot = null }
    applyViews();
  } else if (lookMoved) applyViews();
  if (!S.paused && queue.length && !blocked() && !S.rot) {
    if (S.e === 0) S.T = clamp(Math.max(dist(S.curr.ll, queue[0].ll), 1) / (S.speed / 3.6) * 1000, 200, 5000);
    S.e += dt / S.T;
    if (S.e >= 1) {
      S.curr = queue.shift(); S.i = (S.i + 1) % 3; S.e = 0; S.trailPts.push(S.curr.ll);
      if (S.trailPts.length > 400) S.trailPts.shift();
      S.mapDirty = true; fill(); if (S.curr.chosen) startRot();
    }
  }
  render();
  const { curr, e } = S, nx = queue[0], base = S.rot ? S.rot.cur : curr.heading;
  const cam = nx && e > 0 ? { lat: curr.ll.lat + (nx.ll.lat - curr.ll.lat) * e, lng: curr.ll.lng + (nx.ll.lng - curr.ll.lng) * e } : curr.ll;
  const ch = nx && e > 0 ? base + sd(nx.heading, curr.heading) * e : base;
  overlay(cam, ch + S.look); updateMap(now, cam, ch); updateCompass(ch + S.look);   // view heading = travel heading + head turn
  const h = blocked() ? "Junction: choose ← ↑ → ↓ or click an arrow" : "";
  if (h !== S.lastHint) { S.lastHint = h; $("hint").textContent = h }
}
