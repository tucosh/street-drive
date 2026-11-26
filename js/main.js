// Entry point: find the API key, load Google Maps, then wire everything together.
import { $ } from "./util.js";
import { S } from "./state.js";
import { readKey, loadMaps, bindSetup } from "./key.js";
import { initRing } from "./ring.js";
import { initMap } from "./minimap.js";
import { initOverlay } from "./overlay.js";
import { initControls } from "./controls.js";
import { start } from "./graph.js";
import { frame } from "./loop.js";
import { initDebug } from "./debug.js";

window.initApp = function () {
  initRing();
  $("setup").hidden = true; $("hud").hidden = false; $("mmw").hidden = false; $("cmp").hidden = $("info").hidden = false;
  initMap(); initOverlay(); initControls(); initDebug();
  start($("pre").value);
  requestAnimationFrame(frame);
};

const go = k => loadMaps(k, "initApp");
bindSetup(go);
readKey().then(k => { if (k) { $("key").value = k; go(k) } });
