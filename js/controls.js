// HUD buttons and keyboard shortcuts.
import { $, clamp } from "./util.js";
import { S } from "./state.js";
import { fill, start } from "./graph.js";
import { pickDir, cancelPre } from "./choose.js";
import { toggleDebug } from "./debug.js";

const setSpeed = v => { S.speed = clamp(v, 5, 120); $("spd").value = S.speed; $("spv").textContent = S.speed };

export function initControls() {
  $("pp").onclick = () => { S.paused = !S.paused; $("pp").textContent = S.paused ? "Resume" : "Pause" };
  document.querySelectorAll("[data-d]").forEach(b => b.onclick = () => pickDir(b.dataset.d));
  $("stp").onchange = ev => { S.stopMode = ev.target.checked; ev.target.blur(); if (!S.stopMode) fill() };
  $("spd").oninput = ev => { setSpeed(+ev.target.value); ev.target.blur() };
  $("pre").onchange = () => start($("pre").value);
  $("go").onclick = () => { const v = $("loc").value.trim(); if (v) start(v) };
  $("fs").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  const LOOK_STEP = 15;                                          // degrees per A / D press; the turn stays until changed
  const look = d => { S.lookTarget = d === 0 ? 0 : clamp(S.lookTarget + d, -90, 90) };
  addEventListener("keydown", ev => {
    if (ev.target.type === "text" && ev.key !== "Escape") { if (ev.key === "Enter") $("go").click(); return }
    const k = ev.key, d = { ArrowLeft: "L", ArrowRight: "R", ArrowUp: "S", ArrowDown: "B" }[k];
    if (d) { ev.preventDefault(); pickDir(d) }
    else if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    else if (k.toLowerCase() === "a") { if (!ev.repeat) look(-LOOK_STEP) }
    else if (k.toLowerCase() === "d") { if (!ev.repeat) look(LOOK_STEP) }
    else if (k.toLowerCase() === "c") look(0);
    else if (k === "Escape") cancelPre();                                // cancels a registered turn
    else if (k.toLowerCase() === "u") toggleDebug();
    else if (k === " ") { ev.preventDefault(); $("pp").click() }
    else if (k === "+" || k === "=") setSpeed(S.speed + 5);
    else if (k === "-") setSpeed(S.speed - 5);
    else if (k.toLowerCase() === "h") { $("hud").hidden = !$("hud").hidden; $("mmw").hidden = $("cmp").hidden = $("info").hidden = $("hud").hidden }
  });
}
