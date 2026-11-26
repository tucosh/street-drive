// Compass: a dial that rotates opposite to the view heading, plus a cardinal label and degrees.
import { $ } from "./util.js";

const NAMES = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
let lastDeg = -1;

export function updateCompass(heading) {
  const deg = Math.round(((heading % 360) + 360) % 360) % 360;
  if (deg === lastDeg) return;
  lastDeg = deg;
  $("cmpd").setAttribute("transform", `rotate(${-deg})`);
  $("cmpt").textContent = NAMES[Math.round(deg / 45) % 8] + " " + deg + "°";
}
