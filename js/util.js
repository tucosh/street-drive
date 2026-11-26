// Constants, DOM helpers and small geometry helpers shared by every module.
export const $ = id => document.getElementById(id);
export const K = 0.15, LOOK = 8;
export const FOV = 90, GH = 2.5;           // overlay calibration: Street View field of view (deg), camera height (m)
export const PAL = ["#ffd84d", "#4dffb0", "#ff8a4d", "#c58bff", "#4db8ff", "#ff6b9a"];
export const rad = Math.PI / 180, MPD = 111320;

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const sd = (a, b) => ((a - b + 540) % 360) - 180;   // signed heading difference, + = clockwise (right)
export const pointAt = (ll, h, m) => ({ lat: ll.lat + m * Math.cos(h * rad) / MPD, lng: ll.lng + m * Math.sin(h * rad) / (MPD * Math.cos(ll.lat * rad)) });
export function dist(a, b) { const dy = (b.lat - a.lat) * MPD, dx = (b.lng - a.lng) * MPD * Math.cos(a.lat * rad); return Math.hypot(dx, dy) }

export const msg = t => $("msg").textContent = t;
export const flash = t => { msg(t); setTimeout(() => msg(""), 1600) };
