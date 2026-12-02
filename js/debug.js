// Debug window: a google.com/maps Street View URL for the current view, to paste into another tab.
// Uses the documented Maps URLs format (map_action=pano). Toggle with the HUD "URL" button.
import { $, FOV } from "./util.js";
import { S } from "./state.js";

let last = 0, url = "";

export function viewUrl(cam, heading) {
  const h = (((heading % 360) + 360) % 360).toFixed(1);
  let u = "https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=" + cam.lat.toFixed(7) + "," + cam.lng.toFixed(7) +
    "&heading=" + h + "&pitch=0&fov=" + FOV;
  if (S.e === 0 && S.curr) u += "&pano=" + encodeURIComponent(S.curr.pano);    // exact panorama when sitting on one
  return u;
}

export function toggleDebug(on = $("dbg").hidden) { $("dbg").hidden = !on; last = 0 }

export function initDebug() {
  $("dbgb").onclick = () => { toggleDebug(); $("dbgb").blur() };
  $("dbgx").onclick = () => toggleDebug(false);
  $("dbgu").onfocus = () => $("dbgu").select();
  $("dbgc").onclick = async () => {
    try { await navigator.clipboard.writeText(url) } catch (_) { $("dbgu").focus(); $("dbgu").select(); document.execCommand("copy") }
    $("dbgc").textContent = "Copied"; setTimeout(() => $("dbgc").textContent = "Copy", 1200); $("dbgc").blur();
  };
}

// Called every frame; refreshes at ~4 Hz and not while the box is focused (so a selection isn't lost).
export function updateDebug(now, cam, heading) {
  if ($("dbg").hidden || now - last < 250 || document.activeElement === $("dbgu")) return;
  last = now; url = viewUrl(cam, heading);
  $("dbgu").value = url; $("dbgo").href = url;
}
