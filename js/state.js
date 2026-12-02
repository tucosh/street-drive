// Single mutable state object shared across modules (ES module bindings can't be reassigned from outside).
export const S = {
  svc: null, pans: [], slot: [null, null, null], i: 0,          // Street View service, panorama ring, ring index
  curr: null, queue: [], gen: 0, filling: false, pre: null, rot: null,
  look: 0, lookTarget: 0, uturnReq: false,                      // head turn now / wanted (degrees, -90..90); pending U-turn request
  loads: 0, lookups: 0,                                         // panorama loads into the ring / getPanorama calls (cost proxies)
  speed: 30, paused: false, stopMode: false, e: 0, T: 1000, last: 0,
  map: null, mk: null, trail: null, upl: null, optPl: [], trailPts: [], mmBig: false, mmFree: false, mapDirty: true, lastMap: 0, lastHint: "",
};
