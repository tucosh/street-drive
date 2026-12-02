// Street View graph: nodes, junction options, look-ahead planning, and starting a drive.
import { LOOK, MPD, rad, sd, clamp, msg, flash } from "./util.js";
import { S } from "./state.js";
import { showPre } from "./choose.js";

export const getPano = req => new Promise(r => (S.lookups++, S.svc.getPanorama(req, (d, s) => r(s === "OK" ? d : null))));

// One graph node: panorama + the distinct ways to continue from it (opts), grouped by direction.
export function mkE(d, h, all) {
  const ll = { lat: d.location.latLng.lat(), lng: d.location.latLng.lng() };
  const links = (d.links || []).filter(l => l && l.pano != null).map(l => ({ pano: l.pano, heading: l.heading, rel: sd(l.heading, h), desc: l.description || "" }));
  const fw = (all ? links : links.filter(l => Math.abs(l.rel) <= 150)).sort((a, b) => a.rel - b.rel), cl = [];
  for (const l of fw) { const p = cl[cl.length - 1];
    if (p && l.rel - p.rel < 25) { if (Math.abs(l.rel) < Math.abs(p.rel)) cl[cl.length - 1] = l } else cl.push(l) }
  const back = links.filter(l => Math.abs(l.rel) > 150).sort((a, b) => Math.abs(b.rel) - Math.abs(a.rel))[0] || null;
  const opts = cl;                                  // empty at a dead end: the car stops (↓ still turns around via `back`)
  return { pano: d.location.pano, heading: h, data: d, ll, opts, back, junction: opts.length >= 2 };
}

export function optFor(J, dir) {
  const op = J.opts;
  if (dir === "L") return op.filter(x => x.rel < -20).sort((a, b) => a.rel - b.rel)[0];
  if (dir === "R") return op.filter(x => x.rel > 20).sort((a, b) => b.rel - a.rel)[0];
  if (dir === "B") return J.back || undefined;
  const s = op.slice().sort((a, b) => Math.abs(a.rel) - Math.abs(b.rel))[0];
  return s && (dir !== "S" || Math.abs(s.rel) <= 45 || op.length === 1) ? s : undefined;
}

export const undecided = () => { const J = S.queue[S.queue.length - 1] || S.curr; return J && J.junction && !J.chosen ? J : null };
// The car waits at an undecided junction if "Stop at junctions" is on, or if there is no straight-ahead road to default to
// (a T-junction): guessing a side there is how a missed → press used to turn left.
export const blocked = () => S.curr.junction && !S.curr.chosen && (S.stopMode || !optFor(S.curr, "S"));

// Plan ahead along the road. Stops at the first undecided junction.
export async function fill() {
  if (S.filling) return; S.filling = true;
  while (S.queue.length < LOOK) {
    const g = S.gen, from = S.queue[S.queue.length - 1] || S.curr;
    if (!from.chosen) {
      if (from.junction) {
        const ahead = S.stopMode ? null : optFor(from, "S");       // default only when there is a straight-ahead road
        if (!ahead) break;                                          // otherwise wait for the user's choice
        from.chosen = ahead;
      }
      else from.chosen = from.opts[0];
      S.mapDirty = true;
      if (!from.chosen) { msg("End of the road. Press ↓ to turn around"); break }
    }
    const o = from.chosen, d = await getPano({ pano: o.pano });
    if (g !== S.gen) continue;
    if (!d) { msg("Lost the trail"); break }
    const en = mkE(d, o.heading); en.via = o;                     // via = the link we arrived by (its desc is the road name)
    if (en.junction && S.pre) {                                     // a pre-picked turn waits for the first junction that has it
      const p = optFor(en, S.pre);
      if (p) { en.chosen = p; S.pre = null; showPre() }
    }
    S.queue.push(en); S.mapDirty = true;
  }
  S.filling = false;
}

// v is "lat,lng" or an address, or { ll, heading, pano } from a pasted Street View URL (see parseurl.js).
export async function start(v) {
  S.gen++; S.queue = []; S.slot = [null, null, null]; S.e = 0; S.rot = null; S.pre = null; S.trailPts = []; msg("Finding Street View…");
  let ll = null, heading = null, d = null;
  if (typeof v === "object") {
    ({ ll, heading } = v);
    if (v.pano) d = await getPano({ pano: v.pano });                // exact panorama when the link has its id
  } else {
    const m = v.match(/^\s*(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)\s*$/);
    if (m) ll = { lat: +m[1], lng: +m[3] };
    else {
      const r = await new google.maps.Geocoder().geocode({ address: v }).catch(() => null);
      if (!r || !r.results[0]) return msg("Location not found (address search needs the Geocoding API)");
      ll = r.results[0].geometry.location.toJSON();
    }
  }
  if (!d && ll) d = await getPano({ location: ll, radius: 1500,
    preference: google.maps.StreetViewPreference.NEAREST, source: google.maps.StreetViewSource.OUTDOOR });
  if (!d || !(d.links || []).length) return msg("No Street View coverage there");
  // Travel along the link closest to the requested view heading, and look the remaining angle (up to 90°) off-axis.
  let h = d.links[0].heading;
  if (heading != null) {
    h = d.links.slice().sort((a, b) => Math.abs(sd(a.heading, heading)) - Math.abs(sd(b.heading, heading)))[0].heading;
    S.look = S.lookTarget = clamp(sd(heading, h), -90, 90);
  }
  S.curr = mkE(d, h, true); S.i = 0; S.trailPts = [S.curr.ll]; S.mapDirty = true; msg(""); fill();
}
