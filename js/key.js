// API key handling and Google Maps script loading.
import { $, msg } from "./util.js";

const KEY_FILE = "api-key.txt";

// Key priority: api-key.txt next to index.html, then a key saved in localStorage.
export async function readKey() {
  try {
    const r = await fetch(KEY_FILE, { cache: "no-store" });
    if (r.ok) {
      const k = (await r.text()).trim();
      if (k && !k.startsWith("<")) return k;                     // ignore HTML fallback pages from some servers
    }
  } catch (_) {}
  try { return localStorage.getItem("sv_key") } catch (_) { return null }
}

export function showSetup(text) {
  $("setup").hidden = false; $("hud").hidden = true;
  if (text) msg(text);
}

export function loadMaps(k, callbackName) {
  window.gm_authFailure = () => showSetup("API key rejected. Check key, billing and enabled APIs.");
  const s = document.createElement("script");
  s.src = "https://maps.googleapis.com/maps/api/js?key=" + encodeURIComponent(k) + "&v=weekly&callback=" + callbackName;
  s.onerror = () => msg("Could not load Google Maps");
  document.head.appendChild(s);
}

// Manual entry fallback, used when api-key.txt is missing.
export function bindSetup(onKey) {
  $("save").onclick = () => {
    const k = $("key").value.trim(); if (!k) return;
    try { localStorage.setItem("sv_key", k) } catch (_) {}
    onKey(k);
  };
}
