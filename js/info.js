// Info panel: current road, upcoming cross streets, and the capture date of the current image.
// All from Street View service data (link descriptions, imageDate); names are missing in some areas.
import { $, dist } from "./util.js";
import { S } from "./state.js";

const esc = t => t.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fmtDate = s => {
  const m = /^(\d{4})-(\d{1,2})/.exec(s || ""); if (!m) return s || "";
  return new Date(+m[1], +m[2] - 1, 1).toLocaleString(undefined, { month: "short", year: "numeric" });
};
const names = (J, skip) => [...new Set(J.opts.map(o => o.desc).filter(n => n && n !== skip))];

let last = "";
export function updateInfo(cam) {
  const { curr, queue } = S;
  const loc = curr.data.location, road = (curr.via && curr.via.desc) || (curr.opts[0] && curr.opts[0].desc) || (loc.shortDescription || loc.description || "").replace(/^\d+(-\d+)?\s+/, "");   // fallback drops a leading house number
  // Next junction: the current node if it is one, else the first junction ahead in the plan.
  let J = curr.junction ? curr : null, d = 0;
  if (!J) {
    let prev = cam;
    for (const q of queue) { d += dist(prev, q.ll); prev = q.ll; if (q.junction) { J = q; break } }
  }
  const nx = J ? names(J, road) : [];
  const next = J ? (J === curr ? "At junction" : "Junction in " + Math.round(d / 5) * 5 + " m") + (nx.length ? ": " + nx.join(" · ") : "") : "";
  const date = fmtDate(curr.data.imageDate);
  const html = [road && `<b>${esc(road)}</b>`, next && `<span>${esc(next)}</span>`, date && `<small>Imagery ${esc(date)}</small>`,
    `<small title="Panoramas loaded into the viewer, and getPanorama lookups, since page load: a rough proxy for Google billing">Pano loads ${S.loads} · lookups ${S.lookups}</small>`].filter(Boolean).join("");
  if (html !== last) { last = html; $("info").innerHTML = html }
}
