// Single mutable state object shared across modules (ES module bindings can't be reassigned from outside).
export const S = {
  svc: null, pans: [], slot: [null, null, null], i: 0,          // Street View service, panorama ring, ring index
  curr: null, queue: [], gen: 0, filling: false, pre: null, rot: null,
  look: 0, lookKeys: { L: false, R: false },                    // head turn in degrees (-90..90) and held look keys
  speed: 30, paused: false, stopMode: true, e: 0, T: 1000, last: 0,
  map: null, mk: null, trail: null, upl: null, optPl: [], trailPts: [], mmBig: false, mapDirty: true, lastMap: 0, lastHint: "",
};
