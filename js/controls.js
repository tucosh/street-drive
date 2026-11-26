// HUD buttons and keyboard shortcuts.
import { $, clamp } from "./util.js";
import { S } from "./state.js";
import { fill, start } from "./graph.js";
import { pickDir } from "./choose.js";

const setSpeed = v => { S.speed = clamp(v, 5, 120); $("spd").value = S.speed; $("spv").textContent = S.speed };

export function initControls() {
  $("pp").onclick = () => { S.paused = !S.paused; $("pp").textContent = S.paused ? "Resume" : "Pause" };
  document.querySelectorAll("[data-d]").forEach(b => b.onclick = () => pickDir(b.dataset.d));
  $("stp").onchange = ev => { S.stopMode = ev.target.checked; ev.target.blur(); if (!S.stopMode) fill() };
  $("spd").oninput = ev => { setSpeed(+ev.target.value); ev.target.blur() };
  $("pre").onchange = () => start($("pre").value);
  $("go").onclick = () => { const v = $("loc").value.trim(); if (v) start(v) };
  $("fs").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  const lookKey = k => ({ a: "L", d: "R" })[k.toLowerCase()];
  addEventListener("keyup", ev => { const l = lookKey(ev.key); if (l) S.lookKeys[l] = false });
  addEventListener("blur", () => { S.lookKeys.L = S.lookKeys.R = false });
  addEventListener("keydown", ev => {
    if (ev.target.type === "text" && ev.key !== "Escape") { if (ev.key === "Enter") $("go").click(); return }
    const k = ev.key, d = { ArrowLeft: "L", ArrowRight: "R", ArrowUp: "S", ArrowDown: "B" }[k];
    if (d) { ev.preventDefault(); pickDir(d) }
    else if (lookKey(k) && !ev.metaKey && !ev.ctrlKey) S.lookKeys[lookKey(k)] = true;
    else if (k === " ") { ev.preventDefault(); $("pp").click() }
    else if (k === "+" || k === "=") setSpeed(S.speed + 5);
    else if (k === "-") setSpeed(S.speed - 5);
    else if (k.toLowerCase() === "h") { $("hud").hidden = !$("hud").hidden; $("mm").hidden = $("cmp").hidden = $("mmb").hidden = $("hud").hidden }
  });
}
