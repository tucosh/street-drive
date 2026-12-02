// Parse a pasted Google Maps / Street View URL into { ll, heading, pano } (any may be missing).
// Handles: .../maps/@LAT,LNG,3a,75y,HEADINGh,90t/data=...   (copied from the address bar)
//          ...maps/@?api=1&map_action=pano&viewpoint=LAT,LNG&heading=H&pano=ID   (our debug window)
//          ?cbll=LAT,LNG&cbp=12,HEADING,,0,0   and   ?ll= / ?q=LAT,LNG   and   data=...!3dLAT!4dLNG
// Returns null if the text is not a URL, or { error } for a URL we can't use (e.g. short links).
const NUM = "-?\\d+(?:\\.\\d+)?";
const pair = s => { const m = new RegExp("^\\s*(" + NUM + ")\\s*,\\s*(" + NUM + ")\\s*$").exec(s || ""); return m ? { lat: +m[1], lng: +m[2] } : null };
const norm = h => ((h % 360) + 360) % 360;

export function parseViewUrl(text) {
  let u; try { u = new URL(text.trim()) } catch (_) { return null }
  const host = u.hostname.toLowerCase();
  if (/(^|\.)goo\.gl$/.test(host) || host === "g.co") return { error: "Short links can't be read here. Open it in a browser tab and paste the full address" };
  if (!/(^|\.)google\.[a-z.]+$/.test(host)) return { error: "That is not a Google Maps link" };

  const p = u.searchParams, path = decodeURIComponent(u.pathname + (u.hash || ""));
  let ll = pair(p.get("viewpoint")) || pair(p.get("cbll")), heading = p.get("heading") != null ? parseFloat(p.get("heading")) : null;
  let pano = p.get("pano") || null;

  const at = new RegExp("@(" + NUM + "),(" + NUM + ")((?:,[-\\d.]+[a-z])*)").exec(path);   // @lat,lng,3a,75y,172h,90t
  if (at) {
    ll = ll || { lat: +at[1], lng: +at[2] };
    const h = /,(-?[\d.]+)h/.exec(at[3]); if (h && heading == null) heading = parseFloat(h[1]);
  }
  const cbp = (p.get("cbp") || "").split(",");                                          // cbp=12,HEADING,,0,0
  if (heading == null && cbp.length > 1 && cbp[1] !== "" && !isNaN(+cbp[1])) heading = parseFloat(cbp[1]);
  ll = ll || pair(p.get("ll")) || pair(p.get("q"));
  const d = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(u.pathname + u.search + u.hash);          // place pin in data=
  if (!ll && d) ll = { lat: +d[1], lng: +d[2] };
  const id = /!1s([A-Za-z0-9_-]{22})!2e/.exec(path); if (!pano && id) pano = id[1];     // pano id inside data=

  if (!ll && !pano) return { error: "No location found in that link" };
  return { ll, heading: heading == null || isNaN(heading) ? null : norm(heading), pano };
}
