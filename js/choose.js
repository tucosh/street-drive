// Junction decisions: picking a direction, pre-selecting, and rotating the view for turns.
import { sd } from "./util.js";
import { S } from "./state.js";
import { optFor, undecided, fill } from "./graph.js";
import { flash } from "./util.js";

export function chooseOpt(J, o) {
  J.chosen = o; S.pre = null; showPre(); S.mapDirty = true;
  if (J === S.curr) startRot();
  fill();
}

// U-turn means "turn around right here", wherever we are (not just at a junction). It is queued and
// applied by the frame loop the moment the car is sitting on a panorama (e === 0).
export function uturn() {
  S.uturnReq = true;
  if (S.e > 0) S.T = Math.min(S.T, 350);                   // mid-step: finish the step quickly, then turn
}
export function doUturn() {
  S.uturnReq = false;
  const c = S.curr, b = c.back;
  if (!b) return flash("Can't turn around here");
  S.gen++; S.queue = []; c.chosen = b; S.pre = null; showPre(); S.mapDirty = true;
  startRot(); fill();
}

export function pickDir(dir) {
  if (dir === "B") return uturn();
  const J = undecided();
  if (!J) { S.pre = dir; showPre(); return }
  const o = optFor(J, dir);
  if (!o) return flash("No option that way");
  chooseOpt(J, o);
}

export function pickIdx(k) {
  const J = undecided(); if (!J) return;
  if (k === "B") pickDir("B"); else if (J.opts[+k]) chooseOpt(J, J.opts[+k]);
}

export function showPre() {
  document.querySelectorAll("[data-d]").forEach(b => b.style.background = b.dataset.d === S.pre ? "#2a6" : "");
}

export function startRot() {
  const c = S.curr.chosen; if (!c) return;
  const dl = sd(c.heading, S.curr.heading); if (Math.abs(dl) < 30) return;
  S.rot = { from: S.curr.heading, delta: dl, t0: performance.now(), dur: Math.min(1100, Math.max(350, Math.abs(dl) * 7)), cur: S.curr.heading };
}
