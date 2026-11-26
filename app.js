const $ = id => document.getElementById(id);
const K = 0.15, LOOK = 8;
const FOV = 90, GH = 2.5;                 // overlay calibration: Street View field of view (deg), camera height (m)
const PAL = ["#ffd84d", "#4dffb0", "#ff8a4d", "#c58bff", "#4db8ff", "#ff6b9a"];
const rad = Math.PI / 180, MPD = 111320;
let svc, pans = [], slot = [null, null, null], i = 0;
let curr, queue = [], gen = 0, filling = false, pre = null, rot = null;
let speed = 30, paused = false, stopMode = true, e = 0, T = 1000, last = 0;
let map, mk, trail, upl, optPl = [], trailPts = [], mapDirty = true, lastMap = 0, lastHint = "";

/* ---------- setup ---------- */
const saved = (() => { try { return localStorage.getItem("sv_key") } catch (_) { return null } })();
if (saved) { $("key").value = saved; loadMaps(saved) }
$("save").onclick = () => { const k = $("key").value.trim(); if (!k) return;
  try { localStorage.setItem("sv_key", k) } catch (_) {} loadMaps(k) };
function loadMaps(k) {
  window.gm_authFailure = () => { $("setup").hidden = false; $("hud").hidden = true; msg("API key rejected. Check key, billing and enabled APIs.") };
  const s = document.createElement("script");
  s.src = "https://maps.googleapis.com/maps/api/js?key=" + encodeURIComponent(k) + "&v=weekly&callback=initApp";
  s.onerror = () => msg("Could not load Google Maps");
  document.head.appendChild(s);
}
const msg = t => $("msg").textContent = t;
const flash = t => { msg(t); setTimeout(() => msg(""), 1600) };

window.initApp = function () {
  svc = new google.maps.StreetViewService();
  const o = { disableDefaultUI: true, clickToGo: false, linksControl: false, scrollwheel: false,
    disableDoubleClickZoom: true, motionTracking: false, motionTrackingControl: false, showRoadLabels: false,
    addressControl: false, fullscreenControl: false, panControl: false, zoomControl: false, enableCloseButton: false };
  for (let n = 0; n < 3; n++) {
    const d = document.createElement("div"); d.className = "pano"; $("stage").appendChild(d);
    pans.push({ div: d, p: new google.maps.StreetViewPanorama(d, o) });
  }
  $("setup").hidden = true; $("hud").hidden = false; $("mm").hidden = false;
  map = new google.maps.Map($("mm"), { center: { lat: 0, lng: 0 }, zoom: 17, disableDefaultUI: true, zoomControl: true,
    draggable: false, gestureHandling: "cooperative", clickableIcons: false, keyboardShortcuts: false });
  mk = new google.maps.Marker({ map, zIndex: 9, icon: { path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 5,
    fillColor: "#ffee33", fillOpacity: 1, strokeColor: "#000", strokeWeight: 1, rotation: 0 } });
  trail = new google.maps.Polyline({ map, strokeColor: "#fff", strokeOpacity: .75, strokeWeight: 3 });
  upl = new google.maps.Polyline({ map, strokeColor: "#4dd2ff", strokeWeight: 5, zIndex: 2 });
  start($("pre").value);
  requestAnimationFrame(frame);
};

/* ---------- Street View graph ---------- */
const getPano = req => new Promise(r => svc.getPanorama(req, (d, s) => r(s === "OK" ? d : null)));
const sd = (a, b) => ((a - b + 540) % 360) - 180;                 // signed heading difference, + = clockwise (right)
const pointAt = (ll, h, m) => ({ lat: ll.lat + m * Math.cos(h * rad) / MPD, lng: ll.lng + m * Math.sin(h * rad) / (MPD * Math.cos(ll.lat * rad)) });
function dist(a, b) { const dy = (b.lat - a.lat) * MPD, dx = (b.lng - a.lng) * MPD * Math.cos(a.lat * rad); return Math.hypot(dx, dy) }

// One graph node: panorama + the distinct ways to continue from it (opts), grouped by direction.
function mkE(d, h, all) {
  const ll = { lat: d.location.latLng.lat(), lng: d.location.latLng.lng() };
  const links = (d.links || []).filter(l => l && l.pano != null).map(l => ({ pano: l.pano, heading: l.heading, rel: sd(l.heading, h) }));
  const fw = (all ? links : links.filter(l => Math.abs(l.rel) <= 150)).sort((a, b) => a.rel - b.rel), cl = [];
  for (const l of fw) { const p = cl[cl.length - 1];
    if (p && l.rel - p.rel < 25) { if (Math.abs(l.rel) < Math.abs(p.rel)) cl[cl.length - 1] = l } else cl.push(l) }
  const back = links.filter(l => Math.abs(l.rel) > 150).sort((a, b) => Math.abs(b.rel) - Math.abs(a.rel))[0] || null;
  const opts = cl.length ? cl : (back ? [back] : []);
  return { pano: d.location.pano, heading: h, data: d, ll, opts, back, junction: opts.length >= 2 };
}
function optFor(J, dir) {
  const op = J.opts;
  if (dir === "L") return op.filter(x => x.rel < -20).sort((a, b) => a.rel - b.rel)[0];
  if (dir === "R") return op.filter(x => x.rel > 20).sort((a, b) => b.rel - a.rel)[0];
  if (dir === "B") return J.back || undefined;
  const s = op.slice().sort((a, b) => Math.abs(a.rel) - Math.abs(b.rel))[0];
  return s && (dir !== "S" || Math.abs(s.rel) <= 45 || op.length === 1) ? s : undefined;
}
const undecided = () => { const J = queue[queue.length - 1] || curr; return J && J.junction && !J.chosen ? J : null };
const blocked = () => stopMode && curr.junction && !curr.chosen;

// Plan ahead along the road. Stops at the first undecided junction.
async function fill() {
  if (filling) return; filling = true;
  while (queue.length < LOOK) {
    const g = gen, from = queue[queue.length - 1] || curr;
    if (!from.chosen) {
      if (from.junction) { if (stopMode) break; from.chosen = optFor(from, "S") || from.opts[0] }
      else from.chosen = from.opts[0];
      mapDirty = true;
      if (!from.chosen) { msg("End of the road"); break }
    }
    const o = from.chosen, d = await getPano({ pano: o.pano });
    if (g !== gen) continue;
    if (!d) { msg("Lost the trail"); break }
    const en = mkE(d, o.heading);
    if (en.junction && pre) { const p = optFor(en, pre); pre = null; showPre(); if (p) en.chosen = p; else flash("No such turn at the next junction") }
    queue.push(en); mapDirty = true;
  }
  filling = false;
}

async function start(v) {
  gen++; queue = []; slot = [null, null, null]; e = 0; rot = null; pre = null; trailPts = []; msg("Finding Street View…");
  let ll;
  const m = v.match(/^\s*(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)\s*$/);
  if (m) ll = { lat: +m[1], lng: +m[3] };
  else {
    const r = await new google.maps.Geocoder().geocode({ address: v }).catch(() => null);
    if (!r || !r.results[0]) return msg("Location not found (address search needs the Geocoding API)");
    ll = r.results[0].geometry.location.toJSON();
  }
  const d = await getPano({ location: ll, radius: 1500,
    preference: google.maps.StreetViewPreference.NEAREST, source: google.maps.StreetViewSource.OUTDOOR });
  if (!d || !(d.links || []).length) return msg("No Street View coverage there");
  curr = mkE(d, d.links[0].heading, true); i = 0; trailPts = [curr.ll]; mapDirty = true; msg(""); fill();
}

/* ---------- choosing ---------- */
function chooseOpt(J, o) {
  J.chosen = o; pre = null; showPre(); mapDirty = true;
  if (J === curr) startRot();
  fill();
}
function pickDir(dir) {
  const J = undecided();
  if (!J) { pre = dir; showPre(); return }
  const o = optFor(J, dir);
  if (!o) return flash("No option that way");
  chooseOpt(J, o);
}
function pickIdx(k) { const J = undecided(); if (!J) return; if (k === "B") pickDir("B"); else if (J.opts[+k]) chooseOpt(J, J.opts[+k]) }
function showPre() { document.querySelectorAll("[data-d]").forEach(b => b.style.background = b.dataset.d === pre ? "#2a6" : "") }
function startRot() {
  const c = curr.chosen; if (!c) return;
  const dl = sd(c.heading, curr.heading); if (Math.abs(dl) < 30) return;
  rot = { from: curr.heading, delta: dl, t0: performance.now(), dur: Math.min(1100, Math.max(350, Math.abs(dl) * 7)), cur: curr.heading };
}

/* ---------- panorama ring ---------- */
function load(s, en) {
  if (slot[s] === en.pano) return;
  slot[s] = en.pano; const p = pans[s].p;
  p.setPano(en.pano); p.setPov({ heading: en.heading, pitch: 0 }); p.setZoom(1);
}
function render() {
  for (let n = 0; n < 3; n++) {
    const r = (n - i + 3) % 3, el = pans[n].div.style; let s, o, z;
    if (r === 0) { s = 1 + K * e; o = 1; z = 1 }
    else if (r === 1 && queue.length) {
      const f = Math.min(1, Math.max(0, (e - 0.3) / 0.6));
      o = Math.max(0.01, f * f * (3 - 2 * f)); s = (1 + K * e) / (1 + K); z = 2;
    } else { s = 1; o = 0.01; z = 0 }
    el.transform = "scale(" + s + ")"; el.opacity = o; el.zIndex = z;
  }
}

/* ---------- overlay (ground arrows projected onto the view) ---------- */
function proj(ll, cam, ch, W, H, F) {
  const dy = (ll.lat - cam.lat) * MPD, dx = (ll.lng - cam.lng) * MPD * Math.cos(cam.lat * rad), h = ch * rad;
  const f = dy * Math.cos(h) + dx * Math.sin(h), r = dx * Math.cos(h) - dy * Math.sin(h);
  return f < 1.5 ? null : { x: W / 2 + F * r / f, y: H / 2 + F * GH / f, f };
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lbl = o => Math.abs(o.rel) > 150 ? "▼" : o.rel < -20 ? "◀" : o.rel > 20 ? "▶" : "▲";
function overlay(cam, ch) {
  const W = innerWidth, H = innerHeight, F = 0.6 * W / Math.tan(FOV / 2 * rad); let s = "", prev = null;
  for (const ll of queue.map(q => q.ll)) {                      // upcoming frames
    const p = proj(ll, cam, ch, W, H, F); if (!p) { if (prev) break; continue }
    const op = clamp(1.2 - p.f / 90, .2, .9), r = clamp(F * .3 / p.f, 2, 14);
    if (prev) s += `<line x1="${prev.x}" y1="${prev.y}" x2="${p.x}" y2="${p.y}" stroke="#4dd2ff" stroke-opacity="${op * .6}" stroke-width="${r * 1.2}" stroke-linecap="round"/>`;
    s += `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="#fff" fill-opacity="${op}" stroke="#4dd2ff" stroke-width="2"/>`; prev = p;
  }
  const J = undecided();
  if (J) {
    const side = { l: 0, r: 0 };
    J.opts.forEach((o, k) => {
      const col = PAL[k % PAL.length], pa = proj(pointAt(J.ll, o.heading, 3), cam, ch, W, H, F), pb = proj(pointAt(J.ll, o.heading, 18), cam, ch, W, H, F);
      if (pa && pb && pb.x > W * .06 && pb.x < W * .94) {
        const w = clamp(F * .45 / pa.f, 4, 30), ang = Math.atan2(pb.y - pa.y, pb.x - pa.x), hl = w * 2.2, hw = w * 1.6;
        const bx = pb.x - Math.cos(ang) * hl, by = pb.y - Math.sin(ang) * hl, nx = -Math.sin(ang) * hw, ny = Math.cos(ang) * hw;
        s += `<g data-o="${k}" pointer-events="auto"><line x1="${pa.x}" y1="${pa.y}" x2="${bx}" y2="${by}" stroke="rgba(0,0,0,.01)" stroke-width="${w * 2.5}" stroke-linecap="round"/>` +
          `<line x1="${pa.x}" y1="${pa.y}" x2="${bx}" y2="${by}" stroke="${col}" stroke-opacity=".85" stroke-width="${w}" stroke-linecap="round"/>` +
          `<polygon points="${pb.x},${pb.y} ${bx + nx},${by + ny} ${bx - nx},${by - ny}" fill="${col}" fill-opacity=".9"/>` +
          `<text x="${pb.x}" y="${pb.y - 12}" text-anchor="middle" font-size="20" font-weight="700" fill="${col}" stroke="#000" stroke-width="3" paint-order="stroke">${lbl(o)}</text></g>`;
      } else {                                                   // off-screen branch: edge badge
        const right = o.rel > 0, n = right ? side.r++ : side.l++, x = right ? W - 118 : 14, y = H * .38 + n * 46;
        s += `<g data-o="${k}" pointer-events="auto"><rect x="${x}" y="${y}" width="104" height="36" rx="10" fill="rgba(0,0,0,.7)" stroke="${col}" stroke-width="3"/>` +
          `<text x="${x + 52}" y="${y + 24}" text-anchor="middle" font-size="16" font-weight="700" fill="#fff">${Math.abs(o.rel) > 150 ? "▼ U-turn" : right ? "Right ▶" : "◀ Left"}</text></g>`;
      }
    });
    if (J === curr && J.back && !J.opts.includes(J.back))
      s += `<g data-o="B" pointer-events="auto"><rect x="${W / 2 - 52}" y="${H * .74}" width="104" height="36" rx="10" fill="rgba(0,0,0,.7)" stroke="#fff" stroke-width="2"/>` +
        `<text x="${W / 2}" y="${H * .74 + 24}" text-anchor="middle" font-size="16" font-weight="700" fill="#fff">▼ U-turn</text></g>`;
  }
  $("ov").innerHTML = s;
}
$("ov").addEventListener("pointerdown", ev => { const t = ev.target.closest("[data-o]"); if (t) pickIdx(t.dataset.o) });

/* ---------- minimap ---------- */
function updateMap(now, cam, h) {
  if (!map) return;
  if (mapDirty) {
    mapDirty = false;
    upl.setPath([curr.ll, ...queue.map(q => q.ll)]); trail.setPath(trailPts);
    optPl.forEach(p => p.setMap(null)); optPl = [];
    const J = undecided();
    if (J) J.opts.forEach((o, k) => {
      const pl = new google.maps.Polyline({ map, path: [J.ll, pointAt(J.ll, o.heading, 45)], strokeColor: PAL[k % PAL.length], strokeWeight: 8, zIndex: 5 });
      pl.addListener("click", () => chooseOpt(J, o)); optPl.push(pl);
    });
  }
  if (now - lastMap > 90) {
    lastMap = now; mk.setPosition(cam); map.setCenter(cam);
    mk.setIcon({ ...mk.getIcon(), rotation: h });
  }
}

/* ---------- main loop ---------- */
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(now - last, 100); last = now;
  if (!curr) return;
  load(i, curr);
  if (queue[0]) load((i + 1) % 3, queue[0]);
  if (queue[1]) load((i + 2) % 3, queue[1]);
  if (rot) {
    const p = Math.min(1, (now - rot.t0) / rot.dur), s = p * p * (3 - 2 * p);
    rot.cur = rot.from + rot.delta * s; pans[i].p.setPov({ heading: rot.cur, pitch: 0 });
    if (p >= 1) { curr.heading = (rot.from + rot.delta + 360) % 360; rot = null }
  }
  if (!paused && queue.length && !blocked() && !rot) {
    if (e === 0) T = clamp(Math.max(dist(curr.ll, queue[0].ll), 1) / (speed / 3.6) * 1000, 200, 5000);
    e += dt / T;
    if (e >= 1) {
      curr = queue.shift(); i = (i + 1) % 3; e = 0; trailPts.push(curr.ll);
      if (trailPts.length > 400) trailPts.shift();
      mapDirty = true; fill(); if (curr.chosen) startRot();
    }
  }
  render();
  const nx = queue[0], base = rot ? rot.cur : curr.heading;
  const cam = nx && e > 0 ? { lat: curr.ll.lat + (nx.ll.lat - curr.ll.lat) * e, lng: curr.ll.lng + (nx.ll.lng - curr.ll.lng) * e } : curr.ll;
  const ch = nx && e > 0 ? base + sd(nx.heading, curr.heading) * e : base;
  overlay(cam, ch); updateMap(now, cam, ch);
  const h = blocked() ? "Junction: choose ← ↑ → ↓ or click an arrow" : "";
  if (h !== lastHint) { lastHint = h; $("hint").textContent = h }
}

/* ---------- controls ---------- */
const setSpeed = v => { speed = clamp(v, 5, 120); $("spd").value = speed; $("spv").textContent = speed };
$("pp").onclick = () => { paused = !paused; $("pp").textContent = paused ? "Resume" : "Pause" };
document.querySelectorAll("[data-d]").forEach(b => b.onclick = () => pickDir(b.dataset.d));
$("stp").onchange = ev => { stopMode = ev.target.checked; ev.target.blur(); if (!stopMode) fill() };
$("spd").oninput = ev => { setSpeed(+ev.target.value); ev.target.blur() };
$("pre").onchange = () => start($("pre").value);
$("go").onclick = () => { const v = $("loc").value.trim(); if (v) start(v) };
$("fs").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
addEventListener("keydown", ev => {
  if (ev.target.type === "text" && ev.key !== "Escape") { if (ev.key === "Enter") $("go").click(); return }
  const k = ev.key, d = { ArrowLeft: "L", ArrowRight: "R", ArrowUp: "S", ArrowDown: "B" }[k];
  if (d) { ev.preventDefault(); pickDir(d) }
  else if (k === " ") { ev.preventDefault(); $("pp").click() }
  else if (k === "+" || k === "=") setSpeed(speed + 5);
  else if (k === "-") setSpeed(speed - 5);
  else if (k.toLowerCase() === "h") { $("hud").hidden = !$("hud").hidden; $("mm").hidden = $("hud").hidden }
});
