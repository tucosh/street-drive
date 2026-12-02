// HUD buttons and keyboard shortcuts.
import { $, clamp, msg, FOV } from "./util.js";
import { applyViews } from "./ring.js";
import { parseViewUrl } from "./parseurl.js";
import { S } from "./state.js";
import { fill, start } from "./graph.js";
import { pickDir, cancelPre } from "./choose.js";

const setSpeed = v => { S.speed = clamp(v, 5, 120); $("spd").value = S.speed; $("spv").textContent = S.speed };

export function initControls() {
  $("pp").onclick = () => { S.paused = !S.paused; $("pp").textContent = S.paused ? "Resume" : "Pause" };
  document.querySelectorAll("[data-d]").forEach(b => b.onclick = () => pickDir(b.dataset.d));
  $("stp").onchange = ev => { S.stopMode = ev.target.checked; ev.target.blur(); if (!S.stopMode) fill() };
  $("spd").oninput = ev => { setSpeed(+ev.target.value); ev.target.blur() };
  $("pre").onchange = () => start($("pre").value);
  // The box takes "lat,lng", an address, or a pasted Google Maps / Street View URL.
  const isUrl = v => /^https?:\/\//i.test(v);
  $("go").onclick = () => {
    const v = $("loc").value.trim(); if (!v) return;
    if (!isUrl(v)) return start(v);
    const r = parseViewUrl(v);
    if (!r || r.error) return msg(r ? r.error : "That is not a Google Maps link");
    start(r);
  };
  $("loc").addEventListener("paste", () => setTimeout(() => { if (isUrl($("loc").value.trim())) $("go").click() }));   // pasting a link starts the drive
  $("fs").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  // Drag the view like real Street View: the scene follows the pointer (drag right = look left), up to 90° either way.
  // The turn stays where you leave it; double-click (or C) re-centres.
  const stage = $("stage"); let drag = null;
  stage.addEventListener("pointerdown", ev => {
    if (ev.button !== 0) return;
    ev.preventDefault(); stage.setPointerCapture(ev.pointerId);
    drag = { x: ev.clientX, look: S.look }; document.body.classList.add("dragging");
  });
  stage.addEventListener("pointermove", ev => {
    if (!drag) return;
    S.lookTarget = S.look = clamp(drag.look - (ev.clientX - drag.x) * FOV / innerWidth, -90, 90);   // follows the hand exactly, no easing
    if (S.curr) applyViews();
  });
  const endDrag = () => { drag = null; document.body.classList.remove("dragging") };
  stage.addEventListener("pointerup", endDrag); stage.addEventListener("pointercancel", endDrag);
  stage.addEventListener("dblclick", () => { S.lookTarget = 0 });
  addEventListener("keydown", ev => {
    if (ev.target.type === "text" && ev.key !== "Escape") { if (ev.key === "Enter") $("go").click(); return }
    const k = ev.key, d = { ArrowLeft: "L", ArrowRight: "R", ArrowUp: "S", ArrowDown: "B" }[k];
    if (d) { ev.preventDefault(); if (!ev.repeat) pickDir(d) }       // one press = one decision; auto-repeat is ignored
    else if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    else if (k.toLowerCase() === "c") S.lookTarget = 0;
    else if (k === "Escape") cancelPre();                                // cancels a registered turn
    else if (k.toLowerCase() === "u") { if (!ev.repeat) pickDir("B") }   // U-turn right here (↓ does the same)
    else if (k === " ") { ev.preventDefault(); $("pp").click() }
    else if (k === "+" || k === "=") setSpeed(S.speed + 5);
    else if (k === "-") setSpeed(S.speed - 5);
    else if (k.toLowerCase() === "h") { $("hud").hidden = !$("hud").hidden; $("mmw").hidden = $("cmp").hidden = $("info").hidden = $("hud").hidden }
  });
}
