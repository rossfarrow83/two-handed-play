(() => {
'use strict';
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const $ = id => document.getElementById(id);
const norm360 = a => ((a % 360) + 360) % 360;
const norm180 = a => { a = norm360(a); return a > 180 ? a - 360 : a; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MIN_DEPTH = 3;   // metres of charted depth needed to float

// ---------- Course ----------
// Each race carries its own course, weather grids and fleet. Marks are rounding points placed in open water, not
// the official race marks. r = radius the router aims for, pr = radius the player must pass within (nm).
// A "via" mark only shapes the route: it counts as passed once the boat is nearer the next mark than it is.
// gw = wind and coarse current grid, gf = fine current grid, days = [wind, sea] forecast days, every = hours kept.
// Weather set-ups live in wxconfig.js so the game and the weather server share one copy.
// wind / sea = grid, forecast days, hours between kept steps. fine = extra tidal-stream grids, finest first.
const WXC = window.WXCFG;
const RACES = {
  fastnet: { id: 'fastnet', title: 'Cowes → Fastnet Rock → Cherbourg.', start: { lat: 50.785, lon: -1.31 }, zoom: 10, sizes: [8, 2, 1], ocean: false, irc: true,
    past: { t0: Date.UTC(2025, 6, 26, 12), label: '26 July 2025', days: 8 },      // the 2025 race started that day; the hour (midday UTC) is a placeholder
    marks: [{ lat: 51.389, lon: -9.603, r: 1.5, pr: 2, name: 'Fastnet Rock' },
      { lat: 49.82, lon: -6.50, r: 3, via: true, name: 'Bishop Rock' },     // south-west of the rock: Scillies left to port
      { lat: 49.70, lon: -1.62, r: 0.6, pr: 1, name: 'Finish, Cherbourg' }],
    bounds: [[49.3, -10], [51.9, -1]], wx: WXC.ch,
    // IRC boats: the seven designs in the game as they raced in 2025 (91 boats), one game boat for every three real ones.
    // Each design's split between two-handed and crewed is the real one, and each boat's pace comes from the real spread of
    // finishing times within its design (0.98 for the design's fastest boat). No real boat or owner names are used.
    // The IMOCA, Class40 and solo entries are illustrative, as before; the real race has no solo class.
    entries: [
      { name: 'IMOCA 1', rig: 'imoca', div: 'double', skill: 0.97 }, { name: 'IMOCA 2', rig: 'imoca', div: 'double', skill: 0.95 },
      { name: 'Class40 1', rig: 'class40', div: 'double', skill: 0.97 }, { name: 'Class40 2', rig: 'class40', div: 'double', skill: 0.95 },
      { name: 'Two-handed 1', rig: 'sf3200', div: 'double', skill: 0.975 }, { name: 'Two-handed 2', rig: 'figaro3', div: 'double', skill: 0.971 }, { name: 'Two-handed 3', rig: 'jpk1030', div: 'double', skill: 0.97 },
      { name: 'Two-handed 4', rig: 'sf3200', div: 'double', skill: 0.963 }, { name: 'Crewed 1', rig: 'jpk1080', div: 'crewed', skill: 0.96 }, { name: 'Crewed 2', rig: 'jpk1030', div: 'crewed', skill: 0.958 },
      { name: 'Crewed 3', rig: 'sf3200', div: 'crewed', skill: 0.958 }, { name: 'Two-handed 5', rig: 'jpk1010', div: 'double', skill: 0.957 }, { name: 'Crewed 4', rig: 'sf3600', div: 'crewed', skill: 0.956 },
      { name: 'Two-handed 6', rig: 'sf3300', div: 'double', skill: 0.954 }, { name: 'Two-handed 7', rig: 'sf3600', div: 'double', skill: 0.953 }, { name: 'Two-handed 8', rig: 'jpk1010', div: 'double', skill: 0.953 },
      { name: 'Crewed 5', rig: 'jpk1010', div: 'crewed', skill: 0.952 }, { name: 'Two-handed 9', rig: 'jpk1010', div: 'double', skill: 0.942 }, { name: 'Two-handed 10', rig: 'jpk1030', div: 'double', skill: 0.936 },
      { name: 'Crewed 6', rig: 'jpk1010', div: 'crewed', skill: 0.934 }, { name: 'Crewed 7', rig: 'sf3600', div: 'crewed', skill: 0.933 }, { name: 'Two-handed 11', rig: 'jpk1030', div: 'double', skill: 0.928 },
      { name: 'Crewed 8', rig: 'sf3600', div: 'crewed', skill: 0.922 }, { name: 'Two-handed 12', rig: 'sf3600', div: 'double', skill: 0.915 }, { name: 'Crewed 9', rig: 'sf3300', div: 'crewed', skill: 0.911 },
      { name: 'Crewed 10', rig: 'sf3600', div: 'crewed', skill: 0.908 }, { name: 'Two-handed 13', rig: 'sf3300', div: 'double', skill: 0.902 }, { name: 'Two-handed 14', rig: 'jpk1010', div: 'double', skill: 0.901 },
      { name: 'Two-handed 15', rig: 'sf3200', div: 'double', skill: 0.886 }, { name: 'Two-handed 16', rig: 'jpk1080', div: 'double', skill: 0.877 }, { name: 'Crewed 11', rig: 'sf3200', div: 'crewed', skill: 0.873 },
      { name: 'Two-handed 17', rig: 'sf3300', div: 'double', skill: 0.857 }, { name: 'Crewed 12', rig: 'sf3200', div: 'crewed', skill: 0.829 },
      { name: 'Solo 1', rig: 'figaro3', div: 'solo', skill: 0.93 }, { name: 'Solo 2', rig: 'sf3300', div: 'solo', skill: 0.92 }] },
  rhum: { id: 'rhum', title: 'Saint-Malo → round Guadeloupe → Pointe-à-Pitre, solo.', start: { lat: 48.75, lon: -2.05 }, zoom: 9, sizes: [1], ocean: true,
    marks: [{ lat: 16.45, lon: -61.80, r: 3, pr: 4, name: "Tête à l'Anglais" },
      { lat: 15.90, lon: -61.80, r: 3, pr: 4, name: 'Basse-Terre' },
      { lat: 16.10, lon: -61.50, r: 1.2, pr: 2, name: 'Finish, Pointe-à-Pitre' }],
    bounds: [[12, -64], [52, 0]], wx: WXC.oc,
    entries: [
      { name: 'Ultim 1', rig: 'ultim', div: 'solo', skill: 0.95 }, { name: 'Ultim 2', rig: 'ultim', div: 'solo', skill: 0.93 },
      { name: 'Ocean Fifty 1', rig: 'of50', div: 'solo', skill: 0.95 }, { name: 'Ocean Fifty 2', rig: 'of50', div: 'solo', skill: 0.93 },
      { name: 'IMOCA 1', rig: 'imoca', div: 'solo', skill: 0.95 }, { name: 'IMOCA 2', rig: 'imoca', div: 'solo', skill: 0.93 },
      { name: 'IMOCA 3', rig: 'imoca', div: 'solo', skill: 0.91 }, { name: 'Class40 1', rig: 'class40', div: 'solo', skill: 0.95 },
      { name: 'Class40 2', rig: 'class40', div: 'solo', skill: 0.93 }, { name: 'Class40 3', rig: 'class40', div: 'solo', skill: 0.92 },
      { name: 'Open 1', rig: 'figaro3', div: 'solo', skill: 0.94 }, { name: 'Open 2', rig: 'sf3300', div: 'solo', skill: 0.93 },
      { name: 'Open 3', rig: 'jpk1030', div: 'solo', skill: 0.93 }, { name: 'Open 4', rig: 'sf3600', div: 'solo', skill: 0.92 }] },
  tjv: { id: 'tjv', title: 'Le Havre → Fort-de-France, two-handed.', start: { lat: 49.60, lon: -0.15 }, zoom: 9, sizes: [2], ocean: true,
    marks: [{ lat: 14.55, lon: -61.15, r: 1.2, pr: 2, name: 'Finish, Fort-de-France' }],
    bounds: [[12, -64], [52, 0]], wx: WXC.oc,
    entries: [
      { name: 'Ultim 1', rig: 'ultim', div: 'double', skill: 0.97 }, { name: 'Ultim 2', rig: 'ultim', div: 'double', skill: 0.95 },
      { name: 'Ocean Fifty 1', rig: 'of50', div: 'double', skill: 0.97 }, { name: 'Ocean Fifty 2', rig: 'of50', div: 'double', skill: 0.95 },
      { name: 'IMOCA 1', rig: 'imoca', div: 'double', skill: 0.97 }, { name: 'IMOCA 2', rig: 'imoca', div: 'double', skill: 0.95 },
      { name: 'IMOCA 3', rig: 'imoca', div: 'double', skill: 0.93 }, { name: 'Class40 1', rig: 'class40', div: 'double', skill: 0.97 },
      { name: 'Class40 2', rig: 'class40', div: 'double', skill: 0.95 }, { name: 'Class40 3', rig: 'class40', div: 'double', skill: 0.94 },
      { name: 'Open 1', rig: 'figaro3', div: 'double', skill: 0.96 }, { name: 'Open 2', rig: 'sf3300', div: 'double', skill: 0.95 },
      { name: 'Open 3', rig: 'jpk1030', div: 'double', skill: 0.95 }, { name: 'Open 4', rig: 'sf3600', div: 'double', skill: 0.94 }] },
  first: { id: 'first', title: 'First sail: out to West mark and back, about 8 nm, with a coach.', start: { lat: 50.785, lon: -1.31 }, zoom: 12, sizes: [2], ocean: false, irc: true, training: true, guided: true,
    marks: [{ lat: 50.757, lon: -1.40, r: 0.15, pr: 0.3, name: 'West mark' }, { lat: 50.785, lon: -1.31, r: 0.15, pr: 0.3, name: 'Finish' }],
    bounds: [[50.70, -1.50], [50.84, -1.10]], wx: WXC.ch, entries: [] },
  training: { id: 'training', title: 'Training: Solent triangle, about 16 nm. Skills build four times faster here.', start: { lat: 50.785, lon: -1.31 }, zoom: 12, sizes: [8, 2, 1], ocean: false, irc: true, training: true,
    marks: [{ lat: 50.757, lon: -1.40, r: 0.15, pr: 0.3, name: 'West mark' }, { lat: 50.775, lon: -1.20, r: 0.15, pr: 0.3, name: 'East mark' }, { lat: 50.785, lon: -1.31, r: 0.15, pr: 0.3, name: 'Finish' }],
    bounds: [[50.70, -1.50], [50.84, -1.10]], wx: WXC.ch, entries: [] },
  rbi: { id: 'rbi', title: 'Round Britain and Ireland from Cowes, all islands to starboard.', start: { lat: 50.785, lon: -1.31 }, zoom: 10, sizes: [8, 2], ocean: false, irc: true,
    marks: [{ lat: 49.82, lon: -6.50, r: 3, via: true, name: 'Bishop Rock' },
      { lat: 51.65, lon: -10.75, r: 3, via: true, name: 'South-west Ireland' },
      { lat: 54.35, lon: -10.55, r: 3, pr: 8, name: 'West of Ireland' },
      { lat: 57.80, lon: -8.85, r: 3, pr: 10, name: 'St Kilda' },
      { lat: 60.95, lon: -0.90, r: 2, pr: 5, name: 'Muckle Flugga' },
      { lat: 53.00, lon: 1.95, r: 3, via: true, name: 'Off Norfolk' },
      { lat: 51.05, lon: 1.45, r: 2, via: true, name: 'Dover Strait' },
      { lat: 50.785, lon: -1.28, r: 0.6, pr: 1, name: 'Finish, Cowes' }],
    bounds: [[48.5, -12], [61.5, 3]], wx: WXC.uk,
    entries: [
      { name: 'IMOCA 1', rig: 'imoca', div: 'double', skill: 0.96 }, { name: 'Class40 1', rig: 'class40', div: 'double', skill: 0.97 },
      { name: 'Class40 2', rig: 'class40', div: 'double', skill: 0.95 }, { name: 'Crewed 1', rig: 'jpk1080', div: 'crewed', skill: 1.00 },
      { name: 'Crewed 2', rig: 'sf3600', div: 'crewed', skill: 0.99 }, { name: 'Crewed 3', rig: 'jpk1010', div: 'crewed', skill: 0.99 },
      { name: 'Crewed 4', rig: 'sf3200', div: 'crewed', skill: 0.98 }, { name: 'Duo 1', rig: 'sf3300', div: 'double', skill: 0.97 },
      { name: 'Duo 2', rig: 'jpk1030', div: 'double', skill: 0.96 }, { name: 'Duo 3', rig: 'sf3600', div: 'double', skill: 0.95 },
      { name: 'Duo 4', rig: 'figaro3', div: 'double', skill: 0.96 }] }
};
let race = RACES.fastnet;

// ---------- Geometry (great circle) ----------
function distNm(a, b) {
  const p1 = a.lat * D2R, p2 = b.lat * D2R, s1 = Math.sin((p2 - p1) / 2), s2 = Math.sin((b.lon - a.lon) * D2R / 2);
  return 2 * Math.asin(Math.min(1, Math.sqrt(s1 * s1 + Math.cos(p1) * Math.cos(p2) * s2 * s2))) * R2D * 60;
}
function bearing(a, b) {
  const p1 = a.lat * D2R, p2 = b.lat * D2R, dl = (b.lon - a.lon) * D2R;
  return norm360(Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) * R2D);
}

// ---------- Depth: EMODnet (about 400 m cells) where it covers, NOAA ETOPO1 (about 3 nm cells) beyond ----------
const unb64 = g => { const s = atob(g.b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
const DG = window.DEPTH, DB = unb64(DG), AG = window.DEPTH_ATL || null, AB = AG ? unb64(AG) : null, UG = window.DEPTH_UK || null, UB = UG ? unb64(UG) : null;
const inUK = (lat, lon) => !!UG && lon >= UG.w && lon < UG.w + UG.nx * UG.dx && lat <= UG.n && lat > UG.n - UG.ny * UG.dy;
const inChart = (lat, lon) => lon >= DG.w && lon < DG.w + DG.nx * DG.dx && lat <= DG.n && lat > DG.n - DG.ny * DG.dy;
function depthAt(lat, lon) {   // metres; 0 = land or drying; -1 = off the chart
  if (inChart(lat, lon)) return DB[Math.floor((DG.n - lat) / DG.dy) * DG.nx + Math.floor((lon - DG.w) / DG.dx)];
  if (inUK(lat, lon)) return UB[Math.floor((UG.n - lat) / UG.dy) * UG.nx + Math.floor((lon - UG.w) / UG.dx)];
  if (!AB) return -1;
  const i = Math.floor((lon - AG.w) / AG.dx), j = Math.floor((AG.n - lat) / AG.dy);
  if (i < 0 || j < 0 || i >= AG.nx || j >= AG.ny) return -1;
  return AB[j * AG.nx + i];
}
const shallow = (lat, lon) => depthAt(lat, lon) < MIN_DEPTH;
function segClear(a, b) {
  const fine = inChart(a.lat, a.lon) || inChart(b.lat, b.lon);
  const gap = fine ? 0.2 : (inUK(a.lat, a.lon) || inUK(b.lat, b.lon)) ? 0.5 : 1.5;      // about half a chart cell
  const n = Math.max(1, Math.ceil(distNm(a, b) / gap));
  // On the coarse charts each sample also checks the two corners of its step, so a route cannot cut between shallow cells
  // that touch corner to corner. The fine Channel chart skips this: its cells are 400 m and the check would slow routing sixfold.
  let la0 = a.lat, lo0 = a.lon;
  for (let k = 1; k <= n; k++) {
    const la = a.lat + (b.lat - a.lat) * k / n, lo = a.lon + (b.lon - a.lon) * k / n;
    if (shallow(la, lo) || (!fine && (shallow(la0, lo) || shallow(la, lo0)))) return false;
    la0 = la; lo0 = lo;
  }
  return true;
}

// ---------- Fleet ----------
// Length, beam, draft, displacement and sail areas come from polars.js where a design has public certificates.
// Everything else here (freeboard, mast height, hull shape factors) is approximate, from memory. up/down scale one shared base polar; tcc values are placeholders.
// None of this is builder, class or rating-office data.
// tcc of the seven IRC designs: the median IRC rating of that design in the 2025 Fastnet results (2 to 16 boats each).
const FLEET = {
  sf3200: { name: 'Sun Fast 3200', loa: 10.1, beam: 3.48, fb: 1.05, mast: 13.6, boom: 4.3, sprit: 1.3, mastAt: 0.40, maxAt: 0.62, bowPow: 0.62, transom: 0.93, hullDraft: 0.35, foils: 0, maxHeel: 26, hull: 0xf4f4f0, deck: 0xd9dcd6, sail: 0xe9e9e4, kite: 0x1565c0, up: 0.96, down: 0.93, tcc: 0.997 },
  sf3300: { name: 'Sun Fast 3300', loa: 10.0, beam: 3.40, fb: 1.05, mast: 14.0, boom: 4.4, sprit: 1.6, mastAt: 0.42, maxAt: 0.60, bowPow: 0.50, transom: 0.96, hullDraft: 0.30, foils: 0, maxHeel: 24, hull: 0xf4f4f0, deck: 0xcfd3d6, sail: 0x2b2d30, kite: 0xe53935, up: 1.00, down: 1.00, tcc: 1.026 },
  sf3600: { name: 'Sun Fast 3600', loa: 10.8, beam: 3.55, fb: 1.10, mast: 15.2, boom: 4.8, sprit: 1.5, mastAt: 0.41, maxAt: 0.62, bowPow: 0.60, transom: 0.94, hullDraft: 0.36, foils: 0, maxHeel: 25, hull: 0xf4f4f0, deck: 0xd9dcd6, sail: 0x2b2d30, kite: 0xfb8c00, up: 1.04, down: 1.02, tcc: 1.034 },
  jpk1010: { name: 'JPK 1010', loa: 10.0, beam: 3.39, fb: 1.02, mast: 13.8, boom: 4.4, sprit: 1.2, mastAt: 0.40, maxAt: 0.60, bowPow: 0.66, transom: 0.90, hullDraft: 0.36, foils: 0, maxHeel: 26, hull: 0xffffff, deck: 0xe2e2dc, sail: 0xe9e9e4, kite: 0x2e7d32, up: 0.97, down: 0.93, tcc: 0.994 },
  jpk1030: { name: 'JPK 1030', loa: 10.3, beam: 3.24, fb: 1.02, mast: 14.6, boom: 4.5, sprit: 1.6, mastAt: 0.42, maxAt: 0.60, bowPow: 0.54, transom: 0.95, hullDraft: 0.30, foils: 0, maxHeel: 24, hull: 0xffffff, deck: 0xd5d8da, sail: 0x2b2d30, kite: 0x00897b, up: 1.00, down: 0.98, tcc: 1.025 },
  jpk1080: { name: 'JPK 1080', loa: 10.8, beam: 3.65, fb: 1.08, mast: 15.0, boom: 4.8, sprit: 1.4, mastAt: 0.41, maxAt: 0.61, bowPow: 0.62, transom: 0.92, hullDraft: 0.36, foils: 0, maxHeel: 25, hull: 0xffffff, deck: 0xe2e2dc, sail: 0xe9e9e4, kite: 0x6a1b9a, up: 1.04, down: 1.00, tcc: 1.035 },
  figaro3: { name: 'Figaro Bénéteau 3', loa: 9.75, beam: 3.47, fb: 0.98, mast: 14.3, boom: 4.6, sprit: 1.8, mastAt: 0.44, maxAt: 0.60, bowPow: 0.56, transom: 0.96, hullDraft: 0.28, foils: 1.1, maxHeel: 22, hull: 0xf0f3f5, deck: 0xc9ced2, sail: 0x2b2d30, kite: 0xfdd835, up: 1.03, down: 1.10, tcc: 1.106 },
  imoca: { name: 'IMOCA 60 (foiling)', loa: 18.28, beam: 5.7, fb: 1.35, mast: 27.5, boom: 8.2, sprit: 2.4, mastAt: 0.52, maxAt: 0.62, bowPow: 0.50, transom: 0.97, hullDraft: 0.35, foils: 2.4, maxHeel: 18, hull: 0x15202b, deck: 0x9aa3ab, sail: 0x1b1d20, kite: 0xff5722, up: 1.55, down: 2.00, tcc: 1.650, cls: 'imoca' },
  class40: { name: 'Class40', loa: 12.19, beam: 4.5, fb: 1.15, mast: 19.0, boom: 5.8, sprit: 2.0, mastAt: 0.46, maxAt: 0.64, bowPow: 0.40, transom: 0.97, hullDraft: 0.30, foils: 0, maxHeel: 22, hull: 0xf5f5f5, deck: 0xcfd3d6, sail: 0x2b2d30, kite: 0x00acc1, up: 1.20, down: 1.40, tcc: 1.300, cls: 'class40' },
  // Multihulls are AI-only for now: no 3D model, and their speeds are placeholders scaled from the illustrative table.
  of50: { name: 'Ocean Fifty trimaran', up: 1.85, down: 2.30, tcc: 1, cls: 'of50', ai: true },
  ultim: { name: 'Ultim trimaran', up: 2.60, down: 3.20, tcc: 1, cls: 'ultim', ai: true }
};
let rig = FLEET.sf3300;
function boatK(twa, r) { r = r || rig; const a = Math.abs(twa), f = clamp((a - 70) / 50, 0, 1); return r.up + (r.down - r.up) * f; }

// ---------- Campaign: crew skills and boat set-up, saved in this browser ----------
// Every number here is a first guess for the prototype, not measured data or an IRC rule.
const MODS = {
  sails: { name: 'New racing sails', note: '+1.5% speed at every angle', tcc: 0 },
  ballast: { name: 'Water ballast', note: '+2.5% upwind and reaching above 12 kt', tcc: 0.012 },
  kite: { name: 'Bigger masthead kite', note: '+3% deeper than 110°', tcc: 0.010 },
  light: { name: 'Stripped interior', note: '+1.5% under 10 kt', tcc: 0.005 },
  nocode0: { name: 'Leave the Code 0 ashore', note: 'no Code 0 on board, lower rating', tcc: -0.006 },
  pilot: { name: 'Race autopilot', note: 'autopilot steers at 98.5% instead of 97%', tcc: 0 },
  solar: { name: 'Solar panels', note: 'up to 7 A of charge in daylight', tcc: 0 },
  hydro: { name: 'Hydrogenerator', note: 'charges when sailing above 5 kn, costs 1% of speed', tcc: 0 }
};
const SKILLS = { helm: 'Helming', man: 'Manoeuvres', stam: 'Stamina' };
const newCamp = () => ({ skills: { helm: 40, man: 40, stam: 40 }, mods: {}, hours: 0, sessions: 0 });
let camp = newCamp();
try { const c = JSON.parse(localStorage.getItem('th_campaign_v1') || 'null'); if (c && c.skills) camp = Object.assign(newCamp(), c); } catch (e) {}
const saveCamp = () => { try { localStorage.setItem('th_campaign_v1', JSON.stringify(camp)); } catch (e) {} };
const sk = k => camp.skills[k] / 100;
function gain(k, pts) { const v = camp.skills[k]; camp.skills[k] = Math.min(100, v + pts * (1 - v / 100) * (race.training ? 4 : 1)); }   // slower as you improve
function modK(tws, twa) {
  const a = Math.abs(twa), m = camp.mods; let k = 1;
  if (m.sails) k *= 1.015; if (m.ballast && tws > 12 && a < 110) k *= 1.025; if (m.kite && a >= 110) k *= 1.03; if (m.light && tws < 10) k *= 1.015; if (m.hydro) k *= 0.99;
  return k;
}
const modTcc = () => Object.keys(MODS).reduce((t, k) => t + (camp.mods[k] ? MODS[k].tcc : 0), 0);

// ---------- Polar (illustrative, not builder data) ----------
const P_TWS = [0, 4, 6, 8, 10, 12, 14, 16, 20, 25, 30, 40];
const P_TWA = [0, 30, 40, 52, 60, 75, 90, 110, 120, 135, 150, 165, 180];
const P = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1.4, 2.6, 3.3, 3.6, 3.9, 4.0, 4.0, 3.8, 3.3, 2.7, 2.3, 2.1],
  [0, 2.1, 3.9, 5.0, 5.4, 5.8, 6.0, 6.0, 5.8, 5.1, 4.2, 3.6, 3.2],
  [0, 2.6, 4.9, 5.9, 6.2, 6.6, 6.8, 6.9, 6.8, 6.2, 5.3, 4.6, 4.2],
  [0, 3.0, 5.6, 6.4, 6.7, 7.1, 7.4, 7.6, 7.5, 7.0, 6.2, 5.5, 5.0],
  [0, 3.2, 5.9, 6.7, 7.0, 7.4, 7.8, 8.1, 8.1, 7.8, 7.0, 6.3, 5.8],
  [0, 3.3, 6.1, 6.8, 7.1, 7.6, 8.1, 8.6, 8.8, 8.7, 7.9, 7.1, 6.5],
  [0, 3.4, 6.2, 6.9, 7.2, 7.7, 8.3, 9.0, 9.4, 9.6, 8.8, 7.8, 7.2],
  [0, 3.4, 6.3, 7.0, 7.4, 8.0, 8.8, 10.0, 10.8, 11.5, 10.8, 9.4, 8.6],
  [0, 3.3, 6.2, 7.0, 7.5, 8.2, 9.2, 10.8, 12.0, 13.5, 13.0, 11.5, 10.2],
  [0, 3.1, 6.0, 6.9, 7.4, 8.2, 9.3, 11.2, 12.8, 14.5, 14.5, 13.0, 11.5],
  [0, 2.5, 5.2, 6.2, 6.8, 7.6, 8.8, 10.5, 12.0, 13.5, 13.5, 12.5, 11.0]
];
function idx(arr, v) {
  v = clamp(v, arr[0], arr[arr.length - 1]);
  let i = 0; while (i < arr.length - 2 && arr[i + 1] < v) i++;
  return [i, (v - arr[i]) / (arr[i + 1] - arr[i])];
}
function interp2(TW, TA, T, tws, twa) {
  const [i, fi] = idx(TW, tws), [j, fj] = idx(TA, Math.abs(twa));
  const a = T[i][j] + (T[i][j + 1] - T[i][j]) * fj, b = T[i + 1][j] + (T[i + 1][j + 1] - T[i + 1][j]) * fj;
  return a + (b - a) * fi;
}
// Designs with public ORC certificates use their own measured-boat table; the rest scale the illustrative one.
const PL = window.POLARS || null;
if (PL) for (const k in FLEET) if (PL.boats[k]) {
  const d = PL.boats[k], sp = d.spec;
  FLEET[k].pol = d.v; FLEET[k].poln = d.n;
  if (sp) { FLEET[k].spec = sp; if (sp.loa) FLEET[k].loa = sp.loa; if (sp.beam) FLEET[k].beam = sp.beam; }      // measured length and beam also shape the 3D hull
}
function polar(tws, twa, r) {     // no boat given = the player's own, with its modifications
  const k = r ? 1 : modK(tws, twa); r = r || rig;
  if (r.polG) return interp2(r.polG.tws, r.polG.twa, r.polG.v, tws, twa) * k;
  if (r.sailK) { const sk2 = r.sailK, a = Math.abs(twa), f = clamp((a - 70) / 50, 0, 1), lw = clamp((22 - tws) / 12, 0.4, 1); return (r.pol ? interp2(PL.tws, PL.twa, r.pol, tws, twa) : interp2(P_TWS, P_TWA, P, tws, twa) * boatK(twa, r)) * k * (1 + ((sk2.up + (sk2.down - sk2.up) * f) - 1) * lw); }
  if (r.pol) return interp2(PL.tws, PL.twa, r.pol, tws, twa) * k;
  return interp2(P_TWS, P_TWA, P, tws, twa) * boatK(twa, r) * k;
}
function pw(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const f = (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
    return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f;
  }
  return pts[pts.length - 1][1];
}
const SAILS = {
  jib: { name: 'Jib', eff: (a, s) => pw([[0, 1], [65, 1], [110, .82], [180, .72]], a) },
  c0: { name: 'Code 0', eff: (a, s) => pw([[0, .5], [45, .6], [58, .92], [68, 1], [105, 1], [125, .9], [180, .75]], a) * pw([[16, 1], [24, .8]], s) },
  a2: { name: 'A2 kite', eff: (a, s) => pw([[0, .3], [80, .4], [95, .8], [112, 1], [180, 1]], a) * pw([[24, 1], [32, .8]], s) }
};
function bestSail(tws, twa, noC0) {
  let best = 'jib', be = 0;
  for (const k in SAILS) { if (noC0 && k === 'c0') continue; const e = SAILS[k].eff(Math.abs(twa), tws); if (e > be + 1e-6) { be = e; best = k; } }
  return best;
}
const bestSpeed = (tws, twa, r) => polar(tws, twa, r) * SAILS[bestSail(tws, twa, !r && camp.mods.nocode0)].eff(Math.abs(twa), tws);
// The router asks for a boat speed tens of thousands of times a step. A table per boat (every knot of wind, every degree of angle)
// answers about fifty times faster than working it out from the polar and the sails each time. Rebuilt when the set-up changes.
const SPD = { mine: new Map(), other: new Map() };
function speedTable(r) {
  const m = r ? SPD.other : SPD.mine, key = r || rig, sig = r ? '' : JSON.stringify(camp.mods);
  const e = m.get(key); if (e && e.sig === sig) return e.tab;
  const tab = new Float32Array(46 * 181);
  for (let w = 0; w <= 45; w++) for (let a = 0; a <= 180; a++) tab[w * 181 + a] = bestSpeed(w, a, r);
  m.set(key, { sig, tab }); return tab;
}
function fastSpeed(tab, tws, twa) {
  const w = Math.min(tws, 44.999), a = Math.min(Math.abs(twa), 179.999), wi = w | 0, ai = a | 0, fw = w - wi, fa = a - ai, k = wi * 181 + ai;
  return (tab[k] * (1 - fa) + tab[k + 1] * fa) * (1 - fw) + (tab[k + 181] * (1 - fa) + tab[k + 182] * fa) * fw;
}

// ---------- Weather ----------
const WX = { live: false, t0: 0, wind: null, sea: null, fine: [] };
function gridPts(g) { const p = []; for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) p.push([g.s + j * g.dy, g.w + i * g.dx]); return p; }
const pause = ms => new Promise(r => setTimeout(r, ms));
const wxProg = { done: 0, total: 0 };
// fetch that gives up: on a phone a stalled request otherwise hangs the game on "Loading weather" for ever
async function tfetch(url, ms) {
  const ac = new AbortController(), id = setTimeout(() => ac.abort(), ms);
  try { return await fetch(url, { signal: ac.signal }); } finally { clearTimeout(id); }
}
async function fetchPts(base, pts, vars, days, extra) {
  const out = [];
  for (let k = 0; k < pts.length; k += 100) {
    const c = pts.slice(k, k + 100);
    const url = `${base}?latitude=${c.map(p => p[0]).join(',')}&longitude=${c.map(p => p[1]).join(',')}&hourly=${vars}${days ? '&forecast_days=' + days : ''}&timezone=GMT${extra || ''}`;
    let r;
    for (let tries = 0; ; tries++) {      // the free feed is rate-limited: wait a minute and carry on
      try { r = await tfetch(url, 25000); } catch (e) {
        if (tries >= 2) throw new Error('weather feed not answering');
        say(`Weather feed is slow to answer. Trying again (${wxProg.done} of ${wxProg.total} points loaded)…`); await pause(1500); continue;
      }
      if (r.status !== 429 || tries >= 3) break;
      for (let w = 60; w > 0; w -= 5) { say(`Weather feed is rate-limited. Resuming in ${w} s (${wxProg.done} of ${wxProg.total} points loaded)…`); await pause(5000); }
    }
    if (!r.ok) throw new Error('weather feed ' + r.status);
    const j = await r.json();
    out.push(...(Array.isArray(j) ? j : [j]));
    wxProg.done += c.length; say(`Loading weather: ${wxProg.done} of ${wxProg.total} points…`);
  }
  return out;
}
const ERDDAP = 'https://pae-paha.pacioos.hawaii.edu/erddap/griddap/', TIDE_FEED = true;
// One gridded field from the data server as CSV: every time step from now to the end of the forecast, on our own grid.
// The server's grid is half a degree with longitudes 0 to 360, so a box that spans Greenwich is asked for in two parts.
async function fetchGrid(ds, vars, g, every, depth) {
  const t0 = new Date(Math.floor(Date.now() / 10800e3) * 10800e3).toISOString().slice(0, 19) + 'Z';
  const n = g.nx * g.ny, T = [], idx = new Map(), out = vars.map(() => []), o = depth ? 2 : 1, lonOf = i => g.w + i * g.dx;
  let ineg = 0; while (ineg < g.nx && lonOf(ineg) < 0) ineg++;
  const segs = []; if (ineg > 0) segs.push([lonOf(0) + 360, lonOf(ineg - 1) + 360]); if (ineg < g.nx) segs.push([lonOf(ineg), lonOf(g.nx - 1)]);
  for (const [a, b] of segs) {
    const dims = `[(${t0}):${every}:(last)]${depth ? '[(0.0)]' : ''}[(${g.s}):${Math.round(g.dy / 0.5)}:(${g.s + (g.ny - 1) * g.dy})][(${a}):${Math.round(g.dx / 0.5)}:(${b})]`;
    const url = (ERDDAP + ds + '.csv?' + vars.map(v => v + dims).join(',')).replace(/\[/g, '%5B').replace(/\]/g, '%5D');
    let r; for (let tries = 0; ; tries++) { try { r = await tfetch(url, 90000); if (r.ok) break; } catch (e) {} if (tries >= 1) throw new Error('weather server not answering'); await pause(2000); }
    const rows = (await r.text()).split('\n');
    for (let k = 2; k < rows.length; k++) {
      const c = rows[k].split(','); if (c.length < o + 2 + vars.length) continue;
      let ti = idx.get(c[0]); if (ti === undefined) { ti = T.length; idx.set(c[0], ti); T.push(c[0]); }
      const lon = +c[o + 1], j = Math.round((+c[o] - g.s) / g.dy), i = Math.round(((lon > 180 ? lon - 360 : lon) - g.w) / g.dx);
      if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) continue;
      for (let q = 0; q < vars.length; q++) { const v = c[o + 2 + q]; if (!out[q][ti]) out[q][ti] = new Array(n).fill(null); out[q][ti][j * g.nx + i] = v === 'NaN' || v === '' ? null : +v; }
    }
  }
  if (T.length < 2) throw new Error('no forecast returned');
  return { t0: Date.parse(T[0]), dt: (Date.parse(T[1]) - Date.parse(T[0])) / 3600e3, out };
}
function toUV(locs, spdKey, dirKey, scale, from, dec) {
  const nh = locs[0].hourly.time.length, U = [], V = [], rd = v => Math.round(v * dec) / dec;
  for (let h = 0; h < nh; h++) {
    const u = [], v = [];
    for (const l of locs) {
      const s = l.hourly[spdKey][h], d = l.hourly[dirKey][h];
      if (s == null || d == null) { const i = u.length, hold = from && h > 0; u.push(hold ? U[h - 1][i] : 0); v.push(hold ? V[h - 1][i] : 0); continue; }   // wind gaps hold the last value
      const k = (from ? -1 : 1) * s * scale;
      u.push(rd(k * Math.sin(d * D2R))); v.push(rd(k * Math.cos(d * D2R)));
    }
    U.push(u); V.push(v);
  }
  return { U, V };
}
async function loadWeather() {
  const R = race, W = R.wx, key = 'th_wx_v5_' + W.id, thin = (A, n) => n > 1 ? A.filter((_, i) => i % n === 0) : A;
  WX.live = false; WX.past = false;
  // A past race: the wind as it was, from the ERA5 reanalysis through Open-Meteo's archive (free tier: not for commercial use,
  // like the tide feed). The NOAA archive on the forecast server was tried first and does not match ERA5 for dates more than
  // a few weeks back, so it is not used. No waves and no tide. Kept in the browser, since it never changes.
  if (pastOn()) {
    const P = R.past, pk = 'th_wxp_v2_' + R.id + '_' + P.t0, day = ms => new Date(ms).toISOString().slice(0, 10);
    try { const c = JSON.parse(localStorage.getItem(pk) || 'null'); if (c && c.wind) { Object.assign(WX, c, { live: true, past: true, from: 'browser cache' }); return 'cached'; } } catch (e) {}
    say(`Loading the wind of ${P.label}…`);
    const g = W.wind.g; wxProg.done = 0; wxProg.total = g.nx * g.ny;
    const locs = await fetchPts('https://archive-api.open-meteo.com/v1/archive', gridPts(g), 'wind_speed_10m,wind_direction_10m', 0, `&wind_speed_unit=kn&start_date=${day(P.t0)}&end_date=${day(P.t0 + P.days * 86400e3)}`);
    if (race !== R || !pastOn()) return 'stale';
    const o = toUV(locs, 'wind_speed_10m', 'wind_direction_10m', 1, true, 10), t0 = Date.parse(locs[0].hourly.time[0] + ':00Z');
    const wx = { t0, wind: { g, dt: 1, t0, U: o.U, V: o.V }, wave: null, sea: null, fine: [] };
    Object.assign(WX, wx, { live: true, past: true, from: 'archive' });
    try { localStorage.setItem(pk, JSON.stringify(wx)); } catch (e) {}
    return 'past';
  }
  try { for (const k of Object.keys(localStorage)) if (/^th_wx_v[1234]/.test(k)) localStorage.removeItem(k); } catch (e) {}
  // Our own weather server, when the game is served by it: one cached forecast for everyone, no wait and no rate limit.
  try {
    const r = await tfetch('wx/' + W.id + '.json', 8000);
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) {
      const c = await r.json();
      if (race.wx !== W) return 'stale';
      if (c && c.v === 5 && c.wx && c.wx.wind) { Object.assign(WX, c.wx, { live: true, from: 'server' }); return 'server'; }
    }
  } catch (e) {}
  try {
    const c = JSON.parse(localStorage.getItem(key) || 'null');
    if (c && Date.now() - c.fetched < 3 * 3600e3) { Object.assign(WX, c.wx, { live: true, from: 'browser cache' }); return 'cached'; }
  } catch (e) {}
  // Wind and waves: NOAA GFS and WaveWatch III from the PacIOOS data server, free to use and redistribute. One request per field.
  say('Loading wind (NOAA GFS)…');
  const wd = await fetchGrid('ncep_global', ['ugrd10m', 'vgrd10m'], W.wind.g, 1, false);
  if (race.wx !== W) return 'stale';
  const KT = 1.94384, r1 = v => Math.round(v * 10) / 10, hold = (A, sc) => A.map((row, h) => row.map((v, i) => v == null ? (h ? null : 0) : r1(v * sc)));
  const fillT = A => { for (let h = 1; h < A.length; h++) for (let i = 0; i < A[h].length; i++) if (A[h][i] == null) A[h][i] = A[h - 1][i]; return A; };
  const wx = { t0: wd.t0, wind: { g: W.wind.g, dt: wd.dt, t0: wd.t0, U: fillT(hold(wd.out[0], KT)), V: fillT(hold(wd.out[1], KT)) }, wave: null, sea: null, fine: [] };
  try {
    say('Loading waves (WaveWatch III)…');
    const wv = await fetchGrid('ww3_global', ['Thgt'], W.wind.g, 3, true);
    wx.wave = { g: W.wind.g, dt: wv.dt, t0: wv.t0, H: wv.out[0].map(row => row.map(v => v == null ? 0 : r1(v))) };
  } catch (e) { console.warn('waves', e); }
  if (race.wx !== W) return 'stale';
  // Tidal streams and currents still come from Open-Meteo's free tier (not for commercial use). Set TIDE_FEED to false to run without them.
  if (TIDE_FEED) try {
    const n = g => g.nx * g.ny, CUR = 'ocean_current_velocity,ocean_current_direction';
    wxProg.done = 0; wxProg.total = n(W.sea.g) + W.fine.reduce((a, f) => a + n(f.g), 0);
    const cl = await fetchPts('https://marine-api.open-meteo.com/v1/marine', gridPts(W.sea.g), CUR, W.sea.days);
    const fls = []; for (const f of W.fine) fls.push(await fetchPts('https://marine-api.open-meteo.com/v1/marine', gridPts(f.g), CUR, f.days));
    if (race.wx !== W) return 'stale';
    // Grid points on land have no current. Give each the nearest sea point's, so a coastline does not water down the stream beside it.
    const fillLand = (g, locs) => {
      const ok = locs.map(l => l.hourly.ocean_current_velocity.some(v => v != null));
      locs.forEach((l, i) => {
        if (ok[i]) return;
        let b = -1, bd = 1e9; const x = i % g.nx, y = Math.floor(i / g.nx);
        for (let k = 0; k < locs.length; k++) if (ok[k]) { const d = (k % g.nx - x) ** 2 + (Math.floor(k / g.nx) - y) ** 2; if (d < bd) { bd = d; b = k; } }
        if (b >= 0 && bd <= 4) { l.hourly.ocean_current_velocity = locs[b].hourly.ocean_current_velocity; l.hourly.ocean_current_direction = locs[b].hourly.ocean_current_direction; }
      });
    };
    fillLand(W.sea.g, cl); W.fine.forEach((f, i) => fillLand(f.g, fls[i]));
    const ct0 = Date.parse(cl[0].hourly.time[0] + ':00Z');
    const mk = (cfg, l) => { const o = toUV(l, 'ocean_current_velocity', 'ocean_current_direction', 1 / 1.852, false, 10); return { g: cfg.g, dt: cfg.every, t0: ct0, U: thin(o.U, cfg.every), V: thin(o.V, cfg.every) }; };
    wx.sea = mk(W.sea, cl); wx.fine = W.fine.map((f, i) => mk(f, fls[i]));
  } catch (e) { console.warn('tide', e); }
  Object.assign(WX, wx, { live: true, from: 'feed' });
  const blob = JSON.stringify({ fetched: Date.now(), wx });
  try { localStorage.setItem(key, blob); } catch (e) {     // browser storage full: drop the other races' weather and try once more
    try { for (const k of Object.keys(localStorage)) if (/^th_wx_/.test(k)) localStorage.removeItem(k); localStorage.setItem(key, blob); } catch (e2) {}
  }
  return 'live';
}
function sample(F, A, lat, lon, t) {
  const g = F.g, fh = clamp((t - (F.t0 || WX.t0)) / 3600e3 / F.dt, 0, A.length - 1.001);
  const h = Math.floor(fh), ft = fh - h;
  const x = clamp((lon - g.w) / g.dx, 0, g.nx - 1.001), y = clamp((lat - g.s) / g.dy, 0, g.ny - 1.001);
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, k = j * g.nx + i;
  const f = a => (a[k] * (1 - fx) + a[k + 1] * fx) * (1 - fy) + (a[k + g.nx] * (1 - fx) + a[k + g.nx + 1] * fx) * fy;
  return f(A[h]) * (1 - ft) + f(A[h + 1]) * ft;
}
const inGrid = (g, lat, lon) => lon >= g.w && lon <= g.w + (g.nx - 1) * g.dx && lat >= g.s && lat <= g.s + (g.ny - 1) * g.dy;
const ended = (F, t) => (t - (F.t0 || WX.t0)) / 3600e3 / F.dt > F.U.length - 1;      // past the end of this forecast
// Set breeze: a steady 12 kn south-westerly with no tide and flat water. Always used for the guided first sail.
const BREEZE = { set: [225, 12, 'a steady 12 kn south-westerly'], w20: [270, 20, 'a fresh 20 kn westerly'], e8: [90, 8, 'a light 8 kn easterly'], n15: [0, 15, 'a steady 15 kn northerly'] };
const pastOn = () => !!race.past && !race.guided && $('wxmode').value === 'past';
let breeze = null;      // the set breeze in use, or null for the live forecast; chosen in setRace
const setWx = () => breeze;
function windAt(lat, lon, t) {
  if (breeze) return { u: -breeze[1] * Math.sin(breeze[0] * D2R), v: -breeze[1] * Math.cos(breeze[0] * D2R) };
  if (!WX.live) { // made-up fallback: south-westerly, slowly veering
    const d = (225 + 30 * Math.sin(t / 3600e3 / 18)) * D2R, s = 15 + 4 * Math.sin(t / 3600e3 / 7 + lon);
    return { u: -s * Math.sin(d), v: -s * Math.cos(d) };
  }
  return { u: sample(WX.wind, WX.wind.U, lat, lon, t), v: sample(WX.wind, WX.wind.V, lat, lon, t) };
}
// Tide turns every six hours, so a current is never held past its forecast: finest grid that still has data, else none.
function currentAt(lat, lon, t) {
  if (setWx() || !WX.live) return { u: 0, v: 0 };
  for (const F of WX.fine) if (inGrid(F.g, lat, lon) && !ended(F, t)) return { u: sample(F, F.U, lat, lon, t), v: sample(F, F.V, lat, lon, t) };
  if (!WX.sea || ended(WX.sea, t)) return { u: 0, v: 0 };
  return { u: sample(WX.sea, WX.sea.U, lat, lon, t), v: sample(WX.sea, WX.sea.V, lat, lon, t) };
}
function waveAt(lat, lon, t) { return WX.live && !setWx() && WX.wave ? sample(WX.wave, WX.wave.H, lat, lon, t) : 0; }

// ---------- Forecast: what the laptop shows and the router uses ----------
// The wind the boat sails in is the loaded data. The forecast on board is that wind with an error that grows with how far
// ahead it looks from the model run it came from: features arrive early or late, and the direction and strength drift.
// At three days ahead the error reaches about 3 hours, 18 degrees and 22 per cent. These sizes are first guesses.
// Model runs are at 00, 06, 12 and 18 UTC and can be downloaded five hours later. Each run has its own errors.
let viewMode = 'chart';
const fc = { issued: 0, seed: 1, n: 0 };
const realOn = () => !race.guided && $('real').value === 'full';
const fcOn = () => realOn() && !breeze;
const fcLatest = t => Math.floor((t - 5 * 3600e3) / 21600e3) * 21600e3;
function fcNoise(k, lat, lon, t) {
  const s = fc.seed * 12.9898 + k * 78.233, h = t / 3600e3;
  return 0.6 * Math.sin(lat * 0.9 + s) * Math.cos(lon * 0.6 + s * 1.7 + h / 31) + 0.4 * Math.sin(h / 17 + s * 2.3 + lon * 0.25);
}
function fcWindAt(lat, lon, t) {
  if (!fcOn()) return windAt(lat, lon, t);
  const g = clamp((t - fc.issued) / 3600e3, 0, 120) / 72;
  const w = windAt(lat, lon, t + 3 * 3600e3 * g * fcNoise(1, lat, lon, t));
  const a = 18 * g * fcNoise(2, lat, lon, t) * D2R, k = 1 + 0.22 * g * fcNoise(3, lat, lon, t), ca = Math.cos(a), sa = Math.sin(a);
  return { u: (w.u * ca - w.v * sa) * k, v: (w.u * sa + w.v * ca) * k };
}
function fcGet(quiet) {
  if (pwr.dead && !quiet) { say('No power: no forecast until the battery is charged.'); return false; }
  const l = fcLatest(sim.t); if (l <= fc.issued && !quiet) return false;
  if (!quiet) pwr.ah = Math.max(0, pwr.ah - 3);      // the satellite link is hungry
  fc.issued = l; fc.seed = 1 + Math.random() * 1000; fc.n++; nav.dirty = true;
  if (!quiet) { logEv(`Forecast downloaded: ${utc(l).slice(0, 12)} run.`); say(`New forecast on board: the ${utc(l).slice(0, 12)} run. Re-route to use it.`); }
  return true;
}
const utc = t => new Date(t).toUTCString().slice(5, 22).replace(/ 20\d\d/, '') + ' UTC';
// At the chart table: only in the Below view, with realism on, and not on a fully crewed boat (which carries a navigator).
const below = () => viewMode === 'chart' && realOn() && !crewed();
const skipBelow = () => below() && crew[0] && crew[0].up && crew.filter(c => c.up).length === 1;      // the only person on watch is at the laptop

// ---------- Weather router (isochrones) ----------
// Sails best sail at every angle, uses forecast wind and tide, keeps to water deeper than MIN_DEPTH.
// Ignores the time lost in tacks, gybes and sail changes.
const tick = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
async function routeLeg(o, t0, tgt, R, alive, rg, wf, lim) {
  wf = wf || windAt;
  let front = [{ lat: o.lat, lon: o.lon, t: t0, par: null }], t = t0;
  const span = distNm(o, tgt), tab = speedTable(rg);
  // Legs under 400 nm use flat-chart distance and bearing for ranking candidates: a few times faster than great-circle maths
  // and within about a tenth of one per cent at that range. Ocean legs keep the exact figures.
  const flat = span < 400;
  const dist = flat ? (a, b) => Math.hypot((b.lon - a.lon) * 60 * Math.cos((a.lat + b.lat) * 0.5 * D2R), (b.lat - a.lat) * 60) : distNm;
  const brg = flat ? (a, b) => { const x = Math.atan2((b.lon - a.lon) * Math.cos((a.lat + b.lat) * 0.5 * D2R), b.lat - a.lat) * R2D; return x < 0 ? x + 360 : x; } : bearing;
  for (let it = 0; it < 900; it++) {
    let dmin = 1e9; for (const p of front) dmin = Math.min(dmin, distNm(p, tgt));
    const dtH = (it < 12 || dmin < 20) ? 0.25 : (race.ocean && it > 40 && dmin > 300) ? 3 : 0.75;
    const sect = new Map(), close = new Map(); let arr = null;
    for (const p of front) {
      const w = wf(p.lat, p.lon, t), c = currentAt(p.lat, p.lon, t);
      const au = w.u - c.u, av = w.v - c.v, tws = Math.hypot(au, av), twd = norm360(Math.atan2(-au, -av) * R2D);
      if (lim && it > 0 && (tws > lim.w || waveAt(p.lat, p.lon, t) > lim.h)) continue;      // over the navigator's limits: no way on through here
      const bt = bearing(p, tgt), cl = Math.cos(p.lat * D2R);
      const tx = (tgt.lon - p.lon) * 60 * cl, ty = (tgt.lat - p.lat) * 60;
      for (let k = -22; k <= 22; k++) {
        const h = bt + k * 6, twa = norm180(twd - h);
        if (Math.abs(twa) < 32) continue;
        const bsp = fastSpeed(tab, tws, twa);
        const sx = (bsp * Math.sin(h * D2R) + c.u) * dtH, sy = (bsp * Math.cos(h * D2R) + c.v) * dtH;
        const l2 = sx * sx + sy * sy; if (l2 < 1e-6) continue;
        const f = clamp((tx * sx + ty * sy) / l2, 0, 1);
        if (Math.hypot(tx - f * sx, ty - f * sy) < R) {
          const q = { lat: p.lat + f * sy / 60, lon: p.lon + f * sx / (60 * cl), t: t + f * dtH * 3600e3, par: p };
          if ((!arr || q.t < arr.t) && segClear(p, q)) arr = q;
          continue;
        }
        const q = { lat: p.lat + sy / 60, lon: p.lon + sx / (60 * cl), par: p };
        if (shallow(q.lat, q.lon)) continue;
        const d0 = dist(o, q), dT = dist(q, tgt);
        if (lim && lim.d > MIN_DEPTH && d0 > 3 && dT > 3 && depthAt(q.lat, q.lon) < lim.d) continue;
        if (dT > span * 1.4 + 40) continue;
        const key = Math.floor(brg(o, q) * 2), cur = sect.get(key);
        let ok = -1;
        if (!cur || d0 > cur.d) { ok = segClear(p, q) ? 1 : 0; if (ok) { q.d = d0; sect.set(key, q); } }
        // Near the mark also keep the closest point on each bearing from it, or a long leg can sail past without arriving.
        if (dT < 120 && ok !== 0) {
          const k2 = Math.floor(brg(tgt, q) / 4), c2 = close.get(k2);
          if ((!c2 || dT < c2.dT) && (ok === 1 || segClear(p, q))) { q.dT = dT; close.set(k2, q); }
        }
      }
    }
    if (arr) { const path = []; for (let q = arr; q; q = q.par) path.push({ lat: q.lat, lon: q.lon, t: q.t }); return path.reverse(); }
    t += dtH * 3600e3; front = [...new Set([...sect.values(), ...close.values()])]; front.forEach(p => p.t = t);
    if (!front.length) return null;
    if (it % 3 === 0) { await tick(); if (!alive()) return null; }
  }
  return null;
}
async function routeVia(from, t0, legs, alive, say, rg, wf, lim) {
  let pts = [{ lat: from.lat, lon: from.lon, t: t0, k: 0 }], t = t0, o = from;
  for (let i = 0; i < legs.length; i++) {
    say && say(`Computing best route: leg ${i + 1} of ${legs.length}…`);
    const leg = await routeLeg(o, t, legs[i], legs[i].r, alive, rg, wf, lim);
    if (!leg) return null;
    pts = pts.concat(leg.slice(1).map(q => Object.assign(q, { k: i }))); o = leg[leg.length - 1]; t = o.t;
  }
  return { pts, eta: t };
}
const legsFrom = b => race.marks.slice(b.leg);
function dtfOf(b) {   // distance to the finish through the marks still to round
  const M = race.marks; let d = distNm(b, M[b.leg]);
  for (let i = b.leg; i < M.length - 1; i++) d += distNm(M[i], M[i + 1]);
  return d;
}
function along(route, t) {
  const p = route.pts;
  if (t >= route.eta) { const a = p[p.length - 2], b = p[p.length - 1]; return { lat: b.lat, lon: b.lon, hdg: bearing(a, b), done: true }; }
  let i = 0; while (i < p.length - 2 && p[i + 1].t < t) i++;
  const a = p[i], b = p[i + 1], f = clamp((t - a.t) / Math.max(1, b.t - a.t), 0, 1);
  return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f, hdg: bearing(a, b), done: false };
}

// ---------- Crew ----------
// Energy 0-100 per person. On watch drains it (faster hand steering and in rough weather), rest restores it.
// Tired crew sail slower, take longer over manoeuvres and can botch them. At zero a person is out until back to 30.
const CREW_NAMES = ['Skipper', 'Co-skipper'];
let crew = [];
const watch = { mode: 'A', rotate: 3, lastSwap: 0, helm: 'hand', size: 2, tired: false };
// Nobody hand-steers to collapse: below 45% the helm hands over to the autopilot, and takes the wheel back above 65%.
// Power: a 200 Ah house battery. With it flat there is no autopilot, no laptop and no plotter until it is back above 10%.
// Ocean races: solar panels and a hydrogenerator are standard kit, and there is twice the fuel.
const fit = k => !!camp.mods[k] || !!race.ocean;
const pwr = { ah: 200, cap: 200, fuel: 30, engine: false, dead: false, load: 0, chg: 0 };
const handNow = () => ((watch.helm === 'hand' && !watch.tired) || pwr.dead) && !skipBelow();
const crewed = () => watch.size === 8;
function newCrew() { return (crewed() ? ['Port watch (4)', 'Starboard watch (4)'] : CREW_NAMES.slice(0, watch.size)).map(n => ({ name: n, energy: 90, up: true, forced: false })); }
function applyWatch() {
  crew.forEach((c, i) => c.up = !c.forced && (watch.mode === 'both' || watch.mode === (i ? 'B' : 'A')));
  document.querySelectorAll('#watchbtns button').forEach(x => x.classList.toggle('on', x.dataset.w === watch.mode));
}
function setWatch(m) { watch.mode = m; watch.lastSwap = sim.t; applyWatch(); }
function crewState() {
  const up = crew.filter(c => c.up);
  if (!up.length) return { f: pwr.dead ? 0.55 : 0.92, n: 0, e: 0 };                      // nobody on deck: autopilot alone
  const e = up.reduce((a, c) => a + c.energy, 0) / up.length;
  let f = handNow() ? 0.975 + 0.035 * sk('helm') : camp.mods.pilot ? 0.985 : 0.97; if (up.length === 2 && !below()) f += 0.02; if (crewed()) f += 0.03; if (skipBelow()) f -= pwr.dead ? 0.4 : 0.02;       // nobody trimming while the watch is at the laptop      // weight on the rail, constant trimming
  f *= e > 60 ? 1 : e > 20 ? 0.90 + 0.10 * (e - 20) / 40 : 0.80 + 0.10 * e / 20;
  return { f, n: up.length, e };
}
function crewCost(pts) { crew.forEach(c => { if (c.up) c.energy = Math.max(0, c.energy - pts); }); }
function crewStep(dt) {
  const h = dt / 3600, wave = waveAt(player.lat, player.lon, sim.t);
  const rough = 1 + wave / 6 + Math.max(0, player.tws - 20) / 25, rest = 9 * (wave > 2.5 ? 0.7 : 1);
  if (watch.rotate && watch.size >= 2 && (watch.mode === 'A' || watch.mode === 'B') && sim.t - watch.lastSwap > watch.rotate * 3600e3) {
    const next = watch.mode === 'A' ? 1 : 0;
    if (!crew[next].forced) { setWatch(next ? 'B' : 'A'); say(`Watch change: ${crew[next].name} on deck.`); }
  }
  // Solo: with a rotation set, the skipper naps below for a third of each watch length, on autopilot.
  if (watch.rotate && watch.size === 1 && !crew[0].forced) {
    if (watch.mode === 'A' && sim.t - watch.lastSwap > watch.rotate * 3600e3) { setWatch('none'); say('Skipper below for a nap. Autopilot steering.'); }
    else if (watch.mode === 'none' && sim.t - watch.lastSwap > watch.rotate * 1200e3 * (crew[0].energy < 35 ? 3 : crew[0].energy < 55 ? 2 : 1)) { setWatch('A'); say('Skipper back on deck.'); }      // sleeps two or three times as long when run down
  }
  camp.hours += h; if (crew.some(c => c.up)) gain('stam', 0.1 * h);
  const upE = crew.filter(c => c.up).map(c => c.energy), bestE = upE.length ? Math.max(...upE) : -1;
  if (watch.helm === 'hand' && bestE >= 0) {
    if (!watch.tired && bestE < 45) { watch.tired = true; say('Helm is tired: autopilot on until they have recovered.'); }
    else if (watch.tired && bestE > 65) { watch.tired = false; say('Rested: back to hand steering.'); }
  }
  let helm = -1; if (handNow()) crew.forEach((c, i) => { if (c.up && (helm < 0 || c.energy > crew[helm].energy)) helm = i; });
  if (helm >= 0) gain('helm', 0.25 * h);
  crew.forEach((c, i) => {
    if (c.forced) { c.energy += rest * h; if (c.energy >= 30) { c.forced = false; applyWatch(); say(`${c.name} is back on their feet.`); } return; }
    if (c.up) {
      c.energy -= (i === helm ? 6 : 2.5) * rough * h * (crewed() ? 0.5 : 1) * (1.2 - 0.4 * sk('stam'));
      if (c.energy <= 0) { c.energy = 0; c.forced = true; c.up = false; say(`${c.name} is exhausted and out cold. The boat is short-handed until they recover.`); }
    } else if ((i === 0 && below()) || (player.repair && i === player.repair.who)) c.energy = Math.max(0, c.energy - 1 * h);      // off watch but at the laptop: awake, not resting
    else c.energy = Math.min(100, c.energy + rest * h);
  });
}
function buildCrewBox() {
  $('crewbox').innerHTML = crew.map((c, i) => `<div class="crew"><div><b>${c.name}</b> <span id="cs${i}"></span></div><div class="bar"><i id="cb${i}"></i></div></div>`).join('');
  document.querySelectorAll('#watchbtns button').forEach(x => {
    const w = x.dataset.w; x.style.display = (watch.size === 1 && (w === 'B' || w === 'both')) ? 'none' : '';
    x.textContent = watch.size === 1 ? (w === 'A' ? 'On watch' : 'Below, on autopilot') : crewed() ? { A: 'Port watch on', B: 'Starboard watch on', both: 'All hands', none: 'All below' }[w] : { A: 'Skipper on watch', B: 'Co-skipper on watch', both: 'Both on deck', none: 'Both below' }[w];
  });
  $('rotrow').firstElementChild.textContent = watch.size === 1 ? 'Nap for a third of every' : 'Swap watches every';
}

// ---------- Fleet and divisions ----------
// AI boats sail the best route for their own design, slowed by a skill factor that stands in for crew limits.
const CLS = {
  ultim: { name: 'Ultim', col: '#5f3dc4', el: true }, of50: { name: 'Ocean Fifty', col: '#0c8599', el: true },
  imoca: { name: 'IMOCA', col: '#e03131', el: true }, class40: { name: 'Class40', col: '#e8590c', el: true },
  crewed: { name: 'IRC fully crewed', col: '#1971c2' }, double: { name: 'IRC two-handed', col: '#2f9e44' }, solo: { name: 'IRC solo', col: '#9c36b5' },
  open: { name: 'Open monohull (not a real class in this race)', col: '#2f9e44' }
};
// One-design and box classes race on elapsed time within the class; IRC and the open class race on corrected time.
const clsOf = (r, div) => r.cls || (race.irc ? div : 'open');
let fleet = [];
const myDiv = () => watch.size === 8 ? 'crewed' : watch.size === 2 ? 'double' : 'solo';
const COURSE_NM = () => dtfOf({ lat: race.start.lat, lon: race.start.lon, leg: 0 });
async function buildFleet(my) {
  fleet = []; const cache = {};
  for (const en of race.entries) {
    if (!(en.rig in cache)) { cache[en.rig] = await routeVia(race.start, sim.start, legsFrom({ leg: 0 }), () => my === token, null, FLEET[en.rig]); if (my !== token) return; }
    const rt = cache[en.rig]; if (!rt) continue;
    const cum = [0]; for (let i = 1; i < rt.pts.length; i++) cum.push(cum[i - 1] + distNm(rt.pts[i - 1], rt.pts[i]));
    fleet.push(Object.assign({ route: rt, cum, r: FLEET[en.rig], cls: clsOf(FLEET[en.rig], en.div) }, en));
  }
}
function fleetState(f) {
  const t = sim.start + (sim.t - sim.start) * f.skill, g = along(f.route, t), p = f.route.pts, total = f.cum[f.cum.length - 1];
  let i = 0; while (i < p.length - 2 && p[i + 1].t < t) i++;
  const fr = clamp((t - p[i].t) / Math.max(1, p[i + 1].t - p[i].t), 0, 1), done = f.cum[i] + (f.cum[i + 1] - f.cum[i]) * fr;
  const el = (f.route.eta - sim.start) / f.skill;
  return { lat: g.lat, lon: g.lon, hdg: g.hdg, finished: g.done, dtf: g.done ? 0 : total - done, elapsed: el, corrected: el * f.r.tcc };
}
function standings() {
  const b = player, tcc = parseFloat($('tcc').value) || 1, total = COURSE_NM();
  const dtf = b.done ? 0 : dtfOf(b);
  const el = (b.done ? b.finishT : sim.t) - sim.start, prog = clamp(1 - dtf / total, 0, 1);
  const mc = clsOf(rig, myDiv()), proj = b.done ? el : prog > 0.05 ? el / prog : null;
  const rows = [{ name: 'You', boat: rig.name, cls: mc, dtf, time: proj == null ? null : CLS[mc].el ? proj : proj * tcc, me: true }];
  for (const f of fleet) { const s = fleetState(f); rows.push({ name: f.name, boat: f.r.name, cls: f.cls, dtf: s.dtf, time: CLS[f.cls].el ? s.elapsed : s.corrected }); }
  const big = x => x == null ? 1e18 : x, order = Object.keys(CLS), rank = c => c === mc ? -1 : order.indexOf(c);
  const irc = rows.filter(r => !CLS[r.cls].el).sort((x, y) => big(x.time) - big(y.time));
  rows.sort((x, y) => rank(x.cls) - rank(y.cls) || big(x.time) - big(y.time));
  let last = null, pos = 0, html = '<tr><th>#</th><th>Boat</th><th>To go</th><th>Time</th></tr>';
  for (const r of rows) {
    if (r.cls !== last) { last = r.cls; pos = 0; html += `<tr><td colspan="4" style="color:${CLS[r.cls].col};font-weight:700;padding-top:7px">${CLS[r.cls].name} · ${CLS[r.cls].el ? 'elapsed' : 'corrected'}</td></tr>`; }
    pos++;
    const ov = race.irc && !CLS[r.cls].el ? ` <i>(${irc.indexOf(r) + 1})</i>` : '';
    html += `<tr class="${r.me ? 'me' : ''}"><td>${pos}${ov}</td><td>${r.name}<br><span>${r.boat}</span></td><td>${r.dtf.toFixed(0)}</td><td>${r.time == null ? '–' : hms(r.time)}</td></tr>`;
  }
  $('standings').innerHTML = html;
}

// ---------- Boat ----------
let player, sim, ghostRoute = null, myRoute = null, token = 0, skill0 = Object.assign({}, camp.skills);
function newBoat() {
  return { lat: race.start.lat, lon: race.start.lon, hdg: 250, cmd: 250, mode: 'hdg', twaLock: 45, sail: 'jib', sailSel: 'auto', lastSign: 0,
    penUntil: 0, penFactor: 1, bsp: 0, sog: 0, cog: 0, twa: 0, tws: 0, twd: 0, cur: 0, set: 0, log: 0, track: [], lastTrack: 0,
    aground: false, leg: 0, done: false, finishT: 0, nTack: 0, nGybe: 0, nSail: 0, polSum: 0, polT: 0,
    reef: 0, reefSel: 'auto', nReef: 0, cond: { main: 100, jib: 100, c0: 100, a2: 100 }, repair: null };
}
const say = s => $('status').textContent = s;
// Start-time choices, each labelled with the forecast wind at the start line at that time.
function startLabels() {
  [...$('startoff').options].forEach(o => {
    const h = +o.value, w = windAt(race.start.lat, race.start.lon, Date.now() + h * 3600e3);
    o.textContent = (h ? `In ${h / 24} day${h > 24 ? 's' : ''}` : 'Now') + (WX.live && !WX.past && !setWx() ? `: ${Math.hypot(w.u, w.v).toFixed(0)} kn of wind at the start` : '');
  });
}
async function reset() {
  startLabels();
  const my = ++token, off = +$('startoff').value * 3600e3, past = pastOn() && WX.past ? race.past.t0 : 0, now = past || Date.now() + off;
  sim = { t: now, start: now, speed: 0 };
  player = newBoat(); ghostRoute = null; myRoute = null; fleet = [];
  skill0 = Object.assign({}, camp.skills); buildPrep();
  crew = newCrew(); watch.mode = 'A'; watch.tired = false; watch.lastSwap = now; buildCrewBox(); applyWatch();
  $('result').style.display = 'none'; setSpeed(0); setMode('hdg');
  $('i-course').textContent = race.title;
  const sp = rig.spec, kite = sp && (sp.asym || sp.sym);
  $('i-pol').textContent = rig.mine ? `Your own boat: ${rig.polG ? 'your polar' : 'the ' + (FLEET[$('mb-base').value] || {}).name + ' polar scaled for your sail areas'}. Main ${rig.spec.main || '–'} m², jib ${rig.spec.jib || '–'} m², kite ${rig.spec.asym || '–'} m².` : rig.pol ? `Polar and dimensions: median of ${rig.poln} public ORC certificates for this design.` + (sp ? ` Length ${sp.loa} m, beam ${sp.beam} m, draft ${sp.draft} m, ${Math.round(sp.dspl).toLocaleString('en-GB')} kg sailing. Main ${sp.main} m², jib ${sp.jib} m²${kite ? ', largest kite ' + kite + ' m²' : ''}.` : '') : 'Polar and dimensions: illustrative placeholders, no public measured data for this design.';
  Object.assign(pwr, { ah: pwr.cap, fuel: race.ocean ? 60 : 30, engine: false, dead: false }); Object.assign(al, { fcRun: 0, diffT: 0, diffAt: -1e15, reefT: 0, reefAt: -1e15, low: false });
  document.querySelectorAll('#reefs button').forEach(x => x.classList.toggle('on', x.dataset.r === 'auto')); document.querySelectorAll('#sails button').forEach(x => x.classList.toggle('on', x.dataset.sail === 'auto'));
  nav.fast = nav.safe = null; plan.seq = []; plan.edit = false; planUi(); logb.length = 0; nav.lastLog = now; $('fch').value = 0; nav.h = 0;
  fc.issued = 0; fc.n = 0; { const t = sim.t; fc.issued = fcLatest(t); fc.seed = 1 + Math.random() * 1000; }
  const r = await routeVia(race.start, now, legsFrom(player), () => my === token, say);
  if (my !== token) return;
  ghostRoute = r;
  let fr = null;
  if (fcOn() && r) { say('Routing on the forecast you have on board…'); fr = await routeVia(race.start, now, legsFrom(player), () => my === token, null, null, fcWindAt); if (my !== token) return; }
  if (fr) { fr.leg0 = 0; fr.kind = 'fast'; fr.made = now; nav.fast = myRoute = fr; }
  if (r && r.pts.length > 3) player.hdg = player.cmd = bearing(r.pts[0], r.pts[3]);
  const w00 = windAt(race.start.lat, race.start.lon, now), w0 = Math.hypot(w00.u, w00.v);
  const wEnd = WX.live && !setWx() ? (WX.wind.t0 || WX.t0) + (WX.wind.U.length - 1) * WX.wind.dt * 3600e3 : Infinity, held = r && r.eta > wEnd;
  say((breeze ? `Set breeze: ${breeze[2]}, no tide. ` : past ? `Wind of ${race.past.label}, as it was (ERA5 reanalysis). No waves or tide. ` : WX.live ? `Live forecast: wind${WX.wave ? ', waves' : ''}${WX.sea ? ' and tide' : ', no tide data'}. ` : 'No live weather: made-up south-westerly, no tide. ') +
    (fr ? `Your router's route on the forecast on board: ${hms(fr.eta - now)}, the orange dashed line. Forecasts are wrong in places: download new ones at the laptop and route again.` : r ? `Best route on this forecast: ${hms(r.eta - now)}. The grey boat sails it.` : 'No route found on this forecast.') +
    (w0 < 5 && !past ? ` Light air at the start: ${w0.toFixed(0)} kn of wind, so the boat will be slow. For more breeze pick a later start under Race.` : '') +
    (held ? ` The wind forecast ends after ${Math.round((wEnd - now) / 86400e3)} days; the rest uses the last forecast, held.` : ''));
  sim.start = sim.t = watch.lastSwap = past || Date.now() + off; { const sh = sim.t - now; for (const q of [r, fr]) if (q) { q.pts.forEach(p => p.t += sh); q.eta += sh; if (q.made) q.made += sh; } fc.issued = al.fcRun = fcLatest(sim.t); nav.lastLog = sim.t; }
  planReset(); logEv('Start.'); nav.dirty = true;
  setSpeed(0); if (!race.guided) $('status').textContent += ' Paused at the start line: pick a speed under Time to go.'; buildFleet(my); coachStart();
}
async function routeMe(kind) {
  kind = kind === 'safe' ? 'safe' : 'fast';
  if (pwr.dead) return say('No power: the laptop is off until the battery is charged.');
  const my = token, b = player, wasSpeed = sim.speed; setSpeed(0);
  const lim = kind === 'safe' ? { w: +$('lw').value || 99, h: +$('lh').value || 99, d: +$('ld').value || 0 } : null;
  const r = await routeVia(b, sim.t, legsFrom(b), () => my === token, say, null, fcWindAt, lim);
  if (my !== token) return;
  if (r) { r.leg0 = b.leg; r.kind = kind; r.made = sim.t; r.lim = lim; }
  nav[kind] = r; nav.dirty = true;
  // The new route goes to the autopilot when it replaces one of the same kind, or there is none. Otherwise it waits in the table.
  const go = r && (!myRoute || myRoute.kind === kind);
  if (go) myRoute = r;
  say(r ? `Route ${kind === 'safe' ? 'within your limits' : 'on the forecast on board'}: ${hms(r.eta - sim.t)} to the finish.` + (go ? ' Sent to the autopilot.' : ' Press Sail it in the Route table to use it.') : kind === 'safe' ? 'No route within those limits. Relax a limit and try again.' : 'No route found from here.');
  if (r) logEv(`Routed (${kind === 'safe' ? 'within limits' : 'fastest'}): ${hms(r.eta - sim.t)} to the finish.`);
  setSpeed(wasSpeed);      // stays paused if it was paused
}
// Follow-route steering: aim at the next point of the orange route (or the grey one if none), never closer than 40° to the wind.
function routeHdg(b, r, twd, tws, c) {
  const p = r.pts; if (b.rt !== r) { b.rt = r; b.ri = 1; }
  const cl = Math.cos(b.lat * D2R), open = i => p[i].k + (r.leg0 || 0) <= b.leg;     // only points of the leg being sailed
  while (b.ri < p.length - 1 && open(b.ri + 1)) {
    const a = p[b.ri - 1], c = p[b.ri], lx = (c.lon - a.lon) * cl, ly = c.lat - a.lat, bx = (b.lon - c.lon) * cl, by = b.lat - c.lat, d = distNm(b, c);
    const seg = distNm(a, c);
    // Reached it (near enough for the spacing of the route points: no tacking back to touch one), or sailed just past it.
    // Or it is close but on the other side of the wind: carry on to the next one, do not tack or gybe back for it.
    const wrong = d < Math.max(0.5, 0.6 * seg) && norm180(twd - bearing(b, c)) * (b.lastSign || 0) < 0;
    // Skipping a point the boat has not actually reached is only allowed with clear water straight to the next one,
    // or the boat can be left aiming across a spit or a headland the route went round.
    if (d < clamp(0.3 * seg, 0.15, 1.5) || ((wrong || (bx * lx + by * ly > 0 && d < Math.max(3, 1.5 * seg))) && segClear(b, p[b.ri + 1]))) b.ri++; else break;
  }
  const held = b.ri < p.length - 1 && !open(b.ri + 1) && distNm(b, p[b.ri]) < 0.3;      // at the end of a leg but the mark is not rounded yet
  const tgt = held ? race.marks[b.leg] : p[b.ri], dT = distNm(b, tgt);
  let h = bearing(b, tgt), twa = norm180(twd - h); const h0 = h;
  const sg = b.lastSign || (twa >= 0 ? 1 : -1);
  // Beating: judge the laylines on a route point up to 10 nm further up the beat, not the next one, so the boards are long ones.
  // Only inside a lane either side of the route (half the spacing of its points, 0.5 to 2.5 nm), so the boat does not wander off it.
  if (!held && Math.abs(twa) < 45 && b.ri > 0) {
    const a0 = p[b.ri - 1], lx = (tgt.lon - a0.lon) * cl * 60, ly = (tgt.lat - a0.lat) * 60, L = Math.hypot(lx, ly) || 1;
    const xt = Math.abs(((b.lon - a0.lon) * cl * 60 * ly - (b.lat - a0.lat) * 60 * lx) / L);
    b.lane = xt < clamp(0.5 * L, 0.5, 2.5) * (b.lane ? 1.3 : 0.7);      // some slack either way, so the choice does not flicker at the edge
    if (b.lane) {
      let j = b.ri;
      while (j < p.length - 1 && open(j + 1) && distNm(b, p[j + 1]) < 10 && Math.abs(norm180(twd - bearing(b, p[j + 1]))) < 50 && segClear(b, p[j + 1])) j++;
      if (j > b.ri) { h = bearing(b, p[j]); twa = norm180(twd - h); }
    }
  }
  // Just tacked or gybed: stay on this tack for a spell, as a crew would, in place of flipping at every route point.
  const fresh = sim.t - (b.manT || 0) < (race.training ? 300e3 : 480e3), a = Math.abs(twa);
  // Only when beating or running deep, where the side is a choice. On a reach the other side means the course has changed: follow it.
  if (fresh && twa * sg < 0 && (a < 45 || a > 155) && distNm(b, race.marks[b.leg]) > 1.5) h = norm360(twd - sg * (a < 45 ? 42 : 165));
  else if (Math.abs(twa) < 38) h = norm360(twd - sg * 40);            // beat on the present tack until the point can be laid
  else if (Math.abs(twa) > 168 || (twa * sg < 0 && a > 158)) h = norm360(twd - sg * 168);     // never dead downwind, and no gybe for a mark a few degrees the other side of it
  // Shoal on the track over the ground (heading plus tide): take the nearest sailable heading with clear water, and hold it a few minutes.
  const stab = speedTable();
  const clear = (x, near, lim) => {
    const v = Math.max(2, fastSpeed(stab, tws, norm180(twd - x))), gx = v * Math.sin(x * D2R) + c.u, gy = v * Math.cos(x * D2R) + c.v, g = Math.hypot(gx, gy) || 1;
    for (const d of (near ? [0.03, 0.06, 0.1, 0.15, 0.2] : [0.05, 0.1, 0.15, 0.25, 0.4, 0.6, 0.8])) if (!(d > lim) && shallow(b.lat + d / 60 * gy / g, b.lon + d / 60 * gx / g / cl)) return false;
    return true;
  };
  if (!b.aground) b.bad = []; else if (b.tryH != null) (b.bad = b.bad || []).push(b.tryH);      // headings the chart has just refused
  const refused = x => b.aground && (b.bad || []).some(y => Math.abs(norm180(x - y)) < 8);
  if (sim.t < b.avT && !b.aground && clear(b.avH, true)) return b.tryH = b.avH;
  // Boxed in (a narrow bay or a harbour approach): a second pass looks only a cable or two ahead, so the boat can always work its way out.
  // b.aground: the last step was refused (a sliver of shoal between two sample points), so the straight line is not clear whatever the samples say.
  if (b.aground || !(h === h0 ? clear(h, false, Math.max(0.1, dT + 0.05)) : clear(h))) pass: for (const side of [true, false]) for (const near of [false, true]) for (const off of near ? [0, 20, -20, 40, -40, 60, -60, 90, -90, 120, -120, 150, -150, 180] : [20, -20, 40, -40, 60, -60, 90, -90, 120, -120, 150, -150, 180]) {
    const x = norm360(h + off), xa = norm180(twd - x);
    if (side && (xa * sg < 0 || Math.abs(off) > 40)) continue;        // first look for a small turn that needs no tack or gybe; never run back the way she came to save one
    if (Math.abs(xa) >= 38 && !refused(x) && clear(x, near)) { h = x; b.avH = x; b.avT = sim.t + (near ? 60e3 : 240e3); break pass; }
  }
  return b.tryH = h;
}
// ---------- Reefs, wear and damage (all figures are first guesses) ----------
// The polar assumes the right amount of sail. Reefs needed: one from 19 kn of true wind, two from 25, three from 32;
// five knots later with the wind aft of 110°. Too much sail up is slower, wears the sail and tires the crew; too little is slower still.
const reefNeed = (tws, twa) => { const s = tws - (Math.abs(twa) > 110 ? 5 : 0); return s < 19 ? 0 : s < 25 ? 1 : s < 32 ? 2 : 3; };
function reefFactor(b, tws, twa) { const d = b.reef - reefNeed(tws, twa); return d > 0 ? 1 - 0.07 * d : d < 0 ? 1 + 0.04 * d : 1; }
const condF = b => (0.88 + 0.12 * b.cond[b.sail] / 100) * (0.9 + 0.1 * b.cond.main / 100);
const SNAME = { main: 'Mainsail', jib: 'Jib', c0: 'Code 0', a2: 'A2 kite' };
// Best sail still on board and in one piece. A prudent crew (auto) also keeps the kite in its bag above 25 kn and the Code 0 above 21.
function bestAvail(b, tws, twa, noC0, prudent) {
  let best = 'jib', be = 0;
  for (const k in SAILS) {
    if ((noC0 && k === 'c0') || b.cond[k] <= 0 || (prudent && ((k === 'a2' && tws > 25) || (k === 'c0' && tws > 21)))) continue;
    const e = SAILS[k].eff(Math.abs(twa), tws) * (0.88 + 0.12 * b.cond[k] / 100); if (e > be + 1e-6) { be = e; best = k; }
  }
  return best;
}
function reefStep(b, tws, twa, cs, slow, manF) {
  const need = reefNeed(tws, twa); let want = b.reef;
  if (b.reefSel !== 'auto') want = +b.reefSel;
  else if (need > b.reef) want = need;                                   // reef early
  else if (need < b.reef && reefNeed(tws + 3, twa) < b.reef) want = reefNeed(tws + 3, twa);      // shake out late
  const asleep = cs.n === 0, wake = asleep && b.reefSel === 'auto' && want > b.reef ? crew.find(c => !c.forced) : null;      // a sleeping crew is woken to reef, never to shake one out
  if (want === b.reef || (asleep && !wake)) { b.reefW = null; return; }
  if (b.reefSel === 'auto') { if (b.reefW !== want) { b.reefW = want; b.reefWT = sim.t; } if (sim.t - b.reefWT < 300e3) return; }      // five minutes of it first
  if (sim.t < b.penUntil) return;                                         // one job at a time
  const steps = Math.abs(want - b.reef), secs = 200 * steps * (cs.n === 2 ? 1 : 1.5) * slow * (crewed() ? 0.6 : 1) * manF;
  logEv(want > b.reef ? `Reefed: ${want} reef${want > 1 ? 's' : ''} in, ${tws.toFixed(0)} kn.` : want ? `Shook out to ${want} reef${want > 1 ? 's' : ''}.` : 'Reefs shaken out: full main.');
  b.reef = want; b.nReef++; b.reefW = null; b.penUntil = sim.t + secs * 1000; b.penFactor = 0.8; crewCost(1.5 * steps); if (wake) wake.energy = Math.max(0, wake.energy - 3 * steps); gain('man', 0.5);
}
function wearStep(b, tws, twa, dt, cs) {
  const h = dt / 3600, c = b.cond, k = b.sail, over = Math.max(0, reefNeed(tws, twa) - b.reef);
  c.main = Math.max(20, c.main - (0.04 + 1.5 * over * over) * h);
  const lim = k === 'a2' ? 24 : k === 'c0' ? 20 : 30, ex = Math.max(0, tws - lim);
  c[k] = Math.max(k === 'jib' ? 20 : 0, c[k] - (0.05 + (k === 'a2' ? 0.15 : k === 'c0' ? 0.2 : 0.05) * ex * ex) * h);
  if (over) crewCost(1.2 * over * h);                                    // hanging on, fighting the helm
  // Flying a light sail far above its range: it can go in one bang.
  const far = k === 'a2' ? tws - 27 : k === 'c0' ? tws - 23 : 0;
  if (far > 0 && Math.random() < Math.min(0.9, 0.08 * far * far) * h) {
    c[k] = Math.max(0, c[k] - 60); crewCost(4);
    alertNav(c[k] > 0 ? `Bang: the ${SNAME[k]} has torn in ${tws.toFixed(0)} kn. It can still fly, badly. Repair it when you can.` : `The ${SNAME[k]} has blown apart in ${tws.toFixed(0)} kn. It is gone for this race.`);
  }
  if (c[k] <= 0 && k !== 'jib') { b.sail = 'jib'; b.sailT = sim.t; b.penUntil = sim.t + 300e3; b.penFactor = 0.6; }      // getting the wreckage down
  if (b.repair && sim.t >= b.repair.until) { const r = b.repair; b.repair = null; c[r.k] = Math.min(80, c[r.k] + 40); alertNav(`${SNAME[r.k]} repaired: back to ${c[r.k].toFixed(0)}%.`, true); }
}
// Two hours with needle and sticky-back for one person, who is not resting while they do it.
function repairSail(k) {
  const b = player; if (b.repair || b.cond[k] <= 0 || b.cond[k] >= 80 || (k === b.sail && k !== 'main')) return;
  let who = crew.findIndex(c => !c.up && !c.forced); if (who < 0) who = crew.findIndex(c => !c.forced); if (who < 0) return say('Nobody is fit to do the repair.');
  b.repair = { k, until: sim.t + 2 * 3600e3, who }; logEv(`${crew[who].name} started repairing the ${SNAME[k]}.`); say(`${crew[who].name} is repairing the ${SNAME[k]}: two hours, and no rest while it is done.`);
}
// ---------- Power ----------
// Loads: instruments 1.5 A, navigation lights 1.2 A at night, autopilot 3.5 A and more in a seaway, laptop 2.5 A while you are below.
// Charge: engine 35 A for a litre of fuel an hour, solar panels and a hydrogenerator if fitted.
function powerStep(dt) {
  if (race.guided) return;
  const h = dt / 3600, b = player, hr = (new Date(sim.t).getUTCHours() + new Date(sim.t).getUTCMinutes() / 60 + b.lon / 15 + 24) % 24, sun = Math.max(0, Math.sin((hr - 6) / 12 * Math.PI));
  const pilot = !pwr.dead && !handNow();
  pwr.load = 1.5 + (sun <= 0 ? 1.2 : 0) + (pilot ? 3.5 * (1 + waveAt(b.lat, b.lon, sim.t) / 4) : 0) + (below() && !pwr.dead ? 2.5 : 0);
  if ($('engauto').checked && !pwr.engine && pwr.ah < 0.3 * pwr.cap && pwr.fuel > 0) { pwr.engine = true; logEv('Engine on to charge the battery.'); }
  if (pwr.engine && (pwr.fuel <= 0 || pwr.ah >= ($('engauto').checked ? 0.85 : 0.99) * pwr.cap)) { pwr.engine = false; logEv(pwr.fuel <= 0 ? 'Out of fuel: engine stopped.' : 'Battery charged: engine off.'); }
  if (pwr.engine) pwr.fuel = Math.max(0, pwr.fuel - 1 * h);
  pwr.chg = (pwr.engine ? 35 : 0) + (fit('solar') ? 7 * sun : 0) + (fit('hydro') ? clamp((b.bsp - 4) * 3, 0, 18) : 0);
  pwr.ah = clamp(pwr.ah + (pwr.chg - pwr.load) * h, 0, pwr.cap);
  if (!pwr.dead && pwr.ah <= 0) { pwr.dead = true; alertNav('The battery is flat. No autopilot, no laptop, no plotter: someone must steer by hand until it is charged.'); }
  else if (pwr.dead && pwr.ah > 0.1 * pwr.cap) { pwr.dead = false; alertNav('Power is back: autopilot and electronics on.', true); }
}
// ---------- Things that need a decision ----------
const al = { fcRun: 0, diffT: 0, diffAt: -1e15, reefT: 0, reefAt: -1e15, low: false };
function alertNav(txt, soft) { say(txt); logEv(txt); if (!soft && $('alpause').checked && sim.speed > 0 && !player.done) setSpeed(0); }
function alertStep(dt) {
  if (race.guided || player.done) return; const b = player;
  if (fcOn()) {
    const l = fcLatest(sim.t); if (l > fc.issued && l > al.fcRun) { al.fcRun = l; alertNav('A new forecast is ready. Go below to download it and check your route.'); }
    const w = fcWindAt(b.lat, b.lon, sim.t), fs = Math.hypot(w.u, w.v), fd = norm360(Math.atan2(-w.u, -w.v) * R2D);
    const off = Math.abs(fs - b.tws) > 6 || (b.tws > 6 && Math.abs(norm180(fd - b.twd)) > 30);
    al.diffT = off ? al.diffT + dt : 0;
    if (al.diffT > 1800 && sim.t - al.diffAt > 6 * 3600e3) { al.diffAt = sim.t; al.diffT = 0; alertNav(`The wind is not what your forecast said: ${deg(b.twd)} ${b.tws.toFixed(0)} kn here, forecast ${deg(fd)} ${fs.toFixed(0)} kn. Your route may no longer be the best one.`); }
  }
  const under = b.reefSel !== 'auto' && reefNeed(b.tws, b.twa) > b.reef;
  al.reefT = under ? al.reefT + dt : 0;
  if (al.reefT > 600 && sim.t - al.reefAt > 2 * 3600e3) { al.reefAt = sim.t; alertNav(`Too much sail up for ${b.tws.toFixed(0)} kn: the boat is slower, the main is wearing and the crew is tiring. Reef.`); }
  const lowNow = pwr.ah < 0.25 * pwr.cap;
  if (lowNow && !al.low && !pwr.engine) alertNav(`Battery at ${(100 * pwr.ah / pwr.cap).toFixed(0)}%. Charge it, or steer by hand to save power.`);
  al.low = lowNow || (al.low && pwr.ah < 0.4 * pwr.cap);
}
// Automatic sail choice only changes when the better sail is worth at least 6%, so the crew is not worn out by marginal changes.
function autoSail(b, tws, twa, noC0) {
  const best = bestAvail(b, tws, twa, noC0, true), a = Math.abs(twa);
  if (best === b.sail || (noC0 && b.sail === 'c0')) return best;
  const need = sim.t - (b.sailT || 0) < 1200e3 ? 1.15 : 1.06;      // within 20 minutes of the last change it has to be worth 15%
  if (!(SAILS[best].eff(a, tws) > SAILS[b.sail].eff(a, tws) * need) || sim.t < (b.avT || 0)) { b.wantS = null; return b.sail; }   // and never for a short dodge round a shoal
  if (b.wantS !== best) { b.wantS = best; b.wantT = sim.t; }
  return sim.t - b.wantT >= 180e3 ? best : b.sail;                  // the new sail has to stay the better one for three minutes first
}
function physics(b, dt) {
  const w = windAt(b.lat, b.lon, sim.t), c = currentAt(b.lat, b.lon, sim.t);
  const au = w.u - c.u, av = w.v - c.v;               // wind over the water
  const tws = Math.hypot(au, av), twd = norm360(Math.atan2(-au, -av) * R2D);
  // The helm sets a heading; the boat turns towards it at a real rate: 2° a second when stopped, up to 10° at speed.
  let wantH = b.cmd;
  if (b.mode === 'twa') wantH = norm360(twd - b.twaLock);
  if (b.mode === 'route') { const r = myRoute || (realOn() ? null : ghostRoute); if (r) wantH = routeHdg(b, r, twd, tws, c); }
  b.cmd = wantH;
  { const err = norm180(wantH - b.hdg), rate = clamp(2 + b.bsp * 0.8, 2, 10) * dt; b.hdg = Math.abs(err) <= rate ? norm360(wantH) : norm360(b.hdg + Math.sign(err) * rate); }
  const twa = norm180(twd - b.hdg);
  const cs = crewState(), slow = cs.e < 60 ? 1 + (60 - cs.e) / 60 : 1;
  const noC0 = !!camp.mods.nocode0, manF = 1.25 - 0.5 * sk('man');
  let want = cs.n === 0 ? b.sail : (b.sailSel === 'auto' || (noC0 && b.sailSel === 'c0') || b.cond[b.sailSel] <= 0 ? autoSail(b, tws, twa, noC0) : b.sailSel);
  if (b.cond[want] <= 0) want = 'jib';   // no sail changes with nobody on deck
  if (want !== b.sail) {
    let secs = 240 * (cs.n === 2 ? 1 : 1.6) * slow * (crewed() ? 0.6 : 1) * manF;
    if (b.log > 0) { b.nSail++; gain('man', 0.8); }
    if (cs.e < 25 && Math.random() < 0.4 - 0.3 * sk('man')) { secs *= 2; say('Tired hands: the sail change went wrong and took twice as long.'); }
    b.sail = want; b.sailT = sim.t; b.penUntil = sim.t + secs * 1000; b.penFactor = 0.7; crewCost(1.5);
  }
  reefStep(b, tws, twa, cs, slow, manF); wearStep(b, tws, twa, dt, cs);
  const sign = Math.sign(twa);
  if (b.lastSign && sign && sign !== b.lastSign) {
    const tack = Math.abs(twa) < 90, secs = (tack ? 60 : 45) * (cs.n === 2 ? 1 : 1.3) * slow * (crewed() ? 0.7 : 1) * manF;
    tack ? b.nTack++ : b.nGybe++; gain('man', 0.4); b.manT = sim.t;
    b.penUntil = Math.max(b.penUntil, sim.t + secs * 1000); b.penFactor = Math.min(b.penFactor, tack ? 0.5 : 0.6); crewCost(0.5);
  }
  if (sign) b.lastSign = sign;
  if (sim.t >= b.penUntil) b.penFactor = 1;
  let bsp = polar(tws, twa) * SAILS[b.sail].eff(Math.abs(twa), tws) * b.penFactor * cs.f * reefFactor(b, tws, twa) * condF(b);
  const tgtSpd = bestSpeed(tws, twa); if (tgtSpd > 0.5) { b.polSum += Math.min(1.1, bsp / tgtSpd) * dt; b.polT += dt; }
  const gu = bsp * Math.sin(b.hdg * D2R) + c.u, gv = bsp * Math.cos(b.hdg * D2R) + c.v;
  const nlat = b.lat + gv * dt / 3600 / 60, nlon = b.lon + gu * dt / 3600 / (60 * Math.cos(b.lat * D2R));
  if (shallow(nlat, nlon) || (shallow(b.lat, nlon) && shallow(nlat, b.lon))) { b.aground = true; bsp = 0; b.sog = 0; }      // no squeezing between two shoal cells that touch at a corner
  else {
    b.aground = false; b.lat = nlat; b.lon = nlon;
    b.sog = Math.hypot(gu, gv); b.cog = norm360(Math.atan2(gu, gv) * R2D); b.log += b.sog * dt / 3600;
  }
  Object.assign(b, { bsp, twa, tws, twd, cur: Math.hypot(c.u, c.v), set: norm360(Math.atan2(c.u, c.v) * R2D) });
  if (sim.t - b.lastTrack > 300e3) { b.track.push([b.lat, b.lon]); b.lastTrack = sim.t; }
}
function stepAll(dt) {
  sim.t += dt * 1000;
  if (player.done) return;
  crewStep(dt); physics(player, dt); navStep(); powerStep(dt); alertStep(dt);
  const M = race.marks, m = M[player.leg], d = distNm(player, m);
  if (player.leg === M.length - 1) { if (d < m.pr) { player.done = true; player.finishT = sim.t; finish(); } }
  else if (m.via ? (d < m.r || distNm(player, M[player.leg + 1]) < distNm(m, M[player.leg + 1])) : d < m.pr) { player.leg++; logEv(`${m.name} rounded.`); planTrim(); }
}
const hms = ms => { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400); return (d ? d + 'd ' : '') + String(Math.floor(s % 86400 / 3600)).padStart(2, '0') + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function finish() {
  const el = player.finishT - sim.start, tcc = parseFloat($('tcc').value) || 1;
  const g = ghostRoute ? `Best route on the start forecast: <b>${hms(ghostRoute.eta - sim.start)}</b>. You were ${el > ghostRoute.eta - sim.start ? hms(el - (ghostRoute.eta - sim.start)) + ' slower' : hms((ghostRoute.eta - sim.start) - el) + ' faster'}.` : '';
  $('resulttext').innerHTML = `Elapsed <b>${hms(el)}</b><br>Corrected (TCC ${tcc.toFixed(3)}) <b>${hms(el * tcc)}</b><br>Distance sailed ${player.log.toFixed(0)} nm<br>Crew energy at the finish: ${crew.map(c => c.name + ' ' + c.energy.toFixed(0) + '%').join(', ')}<br>Manoeuvres: ${player.nTack} tacks, ${player.nGybe} gybes, ${player.nSail} sail changes. Sailed at ${(player.polT ? player.polSum / player.polT * 100 : 0).toFixed(0)}% of the boat's best speed on average.<br>Skills: ${Object.keys(SKILLS).map(k => `${SKILLS[k]} ${skill0[k].toFixed(0)} → <b>${camp.skills[k].toFixed(0)}</b>`).join(', ')}<br><br>${g}`;
  camp.sessions++; saveCamp(); buildPrep();
  surveyOpen(false); setSpeed(0);
}

// ---------- Chart ----------
const map = L.map('map', { keyboard: false, zoomSnap: 0.5, attributionControl: true }).setView([50.6, -1.6], 10);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 17, attribution: '© OpenStreetMap' }).addTo(map);
const lyDepth = L.tileLayer.wms('https://ows.emodnet-bathymetry.eu/wms', { layers: 'emodnet:contours', format: 'image/png', transparent: true, opacity: 0.9, attribution: 'Depth: EMODnet Bathymetry' }).addTo(map);
const lyMarks = L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', { maxZoom: 17, attribution: 'Sea marks: OpenSeaMap' }).addTo(map);
const cv = $('overlay'), ctx = cv.getContext('2d');
const view = { follow: true };
const layers = { wind: true, tide: true, route: true };
let CW = 0, CH = 0;
function resize() { const d = window.devicePixelRatio || 1; CW = cv.clientWidth; CH = cv.clientHeight; cv.width = CW * d; cv.height = CH * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
const px = (lat, lon) => { const p = map.latLngToContainerPoint([lat, lon]); return [p.x, p.y]; };
const unpx = (x, y) => { const l = map.containerPointToLatLng([x, y]); return { lat: l.lat, lon: l.lng }; };
function windCol(k) { return k < 6 ? '#5f8fb0' : k < 12 ? '#1f9d55' : k < 18 ? '#c9a400' : k < 25 ? '#e67700' : '#d7263d'; }
function arrow(x, y, ang, len, col, wid) {
  const dx = Math.sin(ang) * len, dy = -Math.cos(ang) * len, hx = x + dx / 2, hy = y + dy / 2, a = Math.atan2(dy, dx);
  const path = () => {
    ctx.beginPath(); ctx.moveTo(x - dx / 2, y - dy / 2); ctx.lineTo(hx, hy);
    ctx.moveTo(hx, hy); ctx.lineTo(hx - 6 * Math.cos(a - .5), hy - 6 * Math.sin(a - .5));
    ctx.moveTo(hx, hy); ctx.lineTo(hx - 6 * Math.cos(a + .5), hy - 6 * Math.sin(a + .5));
  };
  ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = wid + 2.5; path(); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = wid; path(); ctx.stroke();
}
// Wind: streaks that drift with the wind, coloured by strength, plus a speed figure every 150 px. The field is sampled
// on a 40 px grid and refreshed when the chart moves or the forecast time changes.
const wf = { key: '', t: 0, n: 0, m: 0, u: null, v: null }, parts = [];
function windGrid(vt) {
  const c = map.getCenter(), key = [map.getZoom(), c.lat.toFixed(4), c.lng.toFixed(4), Math.round(vt / 900e3), CW, CH, fc.seed, breeze ? 1 : 0].join();
  if (key === wf.key && performance.now() - wf.t < 3000) return; wf.key = key; wf.t = performance.now();
  wf.n = Math.ceil(CW / 40) + 1; wf.m = Math.ceil(CH / 40) + 1; wf.u = new Float32Array(wf.n * wf.m); wf.v = new Float32Array(wf.n * wf.m);
  for (let j = 0; j < wf.m; j++) for (let i = 0; i < wf.n; i++) { const p = unpx(i * 40, j * 40), w = fcWindAt(p.lat, p.lon, vt); wf.u[j * wf.n + i] = w.u; wf.v[j * wf.n + i] = w.v; }
}
function windAtPx(x, y) {
  const fx = clamp(x / 40, 0, wf.n - 1.001), fy = clamp(y / 40, 0, wf.m - 1.001), i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, k = j * wf.n + i;
  const f = A => (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + wf.n] * (1 - a) + A[k + wf.n + 1] * a) * b;
  return [f(wf.u), f(wf.v)];
}
function windDraw(vt) {
  windGrid(vt);
  const want = Math.round(CW * CH / (view.touch ? 2600 : 1800));
  while (parts.length < want) parts.push({ x: Math.random() * CW, y: Math.random() * CH, age: Math.random() * 80 });
  parts.length = Math.min(parts.length, want);
  ctx.lineCap = 'round';
  for (const p of parts) {
    if (++p.age > 90 || p.x < 0 || p.y < 0 || p.x > CW || p.y > CH) { p.x = Math.random() * CW; p.y = Math.random() * CH; p.age = 0; }
    const [u, v] = windAtPx(p.x, p.y), s = Math.hypot(u, v); p.x += u * 0.09; p.y -= v * 0.09;
    const L = 0.75 + s * 0.06, fade = Math.min(1, p.age / 12, (90 - p.age) / 12);
    ctx.globalAlpha = 0.85 * fade; ctx.strokeStyle = windCol(s); ctx.lineWidth = s > 25 ? 2.6 : 2;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - u * L, p.y + v * L); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let y = 75; y < CH; y += 150) for (let x = 75; x < CW; x += 150) {
    const [u, v] = windAtPx(x, y), s = Math.hypot(u, v); arrow(x, y, Math.atan2(u, v), 16, windCol(s), 2); label(s.toFixed(0) + ' kn', x + 10, y + 14, windCol(s));
  }
}
function tideArrow(x, y, ang, len, col, wid) {
  const dx = Math.sin(ang) * len, dy = -Math.cos(ang) * len, tx = x + dx / 2, ty = y + dy / 2, a = Math.atan2(dy, dx), hw = 3 + wid;
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = wid + 2.5; ctx.beginPath(); ctx.moveTo(x - dx / 2, y - dy / 2); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = wid; ctx.beginPath(); ctx.moveTo(x - dx / 2, y - dy / 2); ctx.lineTo(tx - Math.cos(a) * hw, ty - Math.sin(a) * hw); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(tx + Math.cos(a) * 2, ty + Math.sin(a) * 2); ctx.lineTo(tx - Math.cos(a - .45) * hw * 2, ty - Math.sin(a - .45) * hw * 2); ctx.lineTo(tx - Math.cos(a + .45) * hw * 2, ty - Math.sin(a + .45) * hw * 2); ctx.closePath(); ctx.fill();
}
function label(t, x, y, col) { ctx.font = 'bold 11px sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); }
function boatShape(lat, lon, hdg, col) {
  const [x, y] = px(lat, lon);
  ctx.save(); ctx.translate(x, y); ctx.rotate(hdg * D2R);
  ctx.fillStyle = col; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(6, 8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function routeLine(r, col, dash, t0, wid) {
  ctx.setLineDash(dash); ctx.strokeStyle = col; ctx.lineWidth = wid || 2; ctx.beginPath();
  r.pts.forEach((p, i) => { const [x, y] = px(p.lat, p.lon); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.stroke(); ctx.setLineDash([]);
  const st = r.eta - t0 > 6 * 86400e3 ? 24 : 12;
  for (let h = st; t0 + h * 3600e3 < r.eta; h += st) {
    const q = along(r, t0 + h * 3600e3), [x, y] = px(q.lat, q.lon);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill(); label(st === 24 ? 'day ' + h / 24 : '+' + h + 'h', x + 6, y - 5, col);
  }
}
function mark(m, text, rNm) {
  const [x, y] = px(m.lat, m.lon), [, y2] = px(m.lat + rNm / 60, m.lon);
  ctx.strokeStyle = '#c2185b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, Math.max(5, y - y2), 0, 7); ctx.stroke();
  label(text, x + 9, y - 8, '#c2185b');
}
function draw() {
  if (view.follow) { const [x, y] = px(player.lat, player.lon); if (Math.hypot(x - CW / 2, y - CH / 2) > 3) map.setView([player.lat, player.lon], map.getZoom(), { animate: false }); }
  ctx.clearRect(0, 0, CW, CH);
  const vt = sim.t + nav.h * 3600e3, hide = realOn() && !player.done;      // the laptop can look ahead; the best route in hindsight stays hidden until the finish
  if (layers.tide && WX.live && !breeze) for (let y = 40; y < CH; y += 78) for (let x = 40; x < CW; x += 78) {
    const p = unpx(x, y), c = currentAt(p.lat, p.lon, vt), s = Math.hypot(c.u, c.v);
    if (s > 0.15 && depthAt(p.lat, p.lon) > 0) { const col = s < 0.7 ? '#4dabf7' : s < 1.5 ? '#1c7ed6' : '#0b4f9c'; tideArrow(x, y, Math.atan2(c.u, c.v), clamp(10 + s * 8, 12, 34), col, clamp(1.2 + s * 0.8, 1.2, 3.2)); if (s >= 1) label(s.toFixed(1), x + 8, y + 14, col); }
  }
  if (layers.wind) windDraw(vt);
  if (layers.route && ghostRoute && !hide) routeLine(ghostRoute, '#555', [], sim.start);
  if (layers.route) for (const k of ['fast', 'safe']) if (nav[k] && nav[k] !== myRoute) routeLine(nav[k], KCOL[k], [3, 6], nav[k].pts[0].t, 1.2);
  if (layers.route && myRoute) routeLine(myRoute, KCOL[myRoute.kind] || '#e8590c', [7, 5], myRoute.pts[0].t);
  if (layers.route && plan.seq.some(q => !q.mark) && (!myRoute || myRoute.kind !== 'plan' || plan.edit)) { const pr = planRoute(); routeLine(pr, pr.shoal ? '#d7263d' : KCOL.plan, [2, 4], sim.t, 2); }
  if (nav.h > 0) { label(`Forecast for ${utc(vt)} (+${nav.h} h)`, 14, CH - 78, '#c2185b'); if (myRoute && vt < myRoute.eta) { const q = along(myRoute, vt), [x, y] = px(q.lat, q.lon); ctx.strokeStyle = '#c2185b'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.stroke(); label('you, on this route', x + 11, y + 4, '#c2185b'); } }
  mark(race.start, 'Start', 0.3); race.marks.forEach(m => mark(m, m.name, m.pr || m.r));
  if (player.track.length) {
    ctx.strokeStyle = '#e8590c'; ctx.lineWidth = 2.5; ctx.beginPath();
    player.track.forEach((p, i) => { const [x, y] = px(p[0], p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    const [x, y] = px(player.lat, player.lon); ctx.lineTo(x, y); ctx.stroke();
  }
  for (const f of fleet) { const s = fleetState(f); boatShape(s.lat, s.lon, s.hdg, CLS[f.cls].col); const [x, y] = px(s.lat, s.lon); label(f.name, x + 9, y + 4, CLS[f.cls].col); }
  if (ghostRoute && !hide) { const g = along(ghostRoute, sim.t); boatShape(g.lat, g.lon, g.hdg, '#8a8f94'); }
  const [bx, by] = px(player.lat, player.lon);
  ctx.strokeStyle = 'rgba(232,89,12,.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(bx, by);
  ctx.lineTo(bx + Math.sin(player.hdg * D2R) * 80, by - Math.cos(player.hdg * D2R) * 80); ctx.stroke();
  if (Math.abs(norm180(player.cmd - player.hdg)) > 2) { ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,212,59,.9)'; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.sin(player.cmd * D2R) * 70, by - Math.cos(player.cmd * D2R) * 70); ctx.stroke(); ctx.setLineDash([]); }
  boatShape(player.lat, player.lon, player.hdg, '#ff922b');
}

// ---------- Coach (guided first sail) ----------
// Each step shows a prompt and waits for the player to do it. Time pauses on every new prompt so there is no rush to read it.
const COACH = [
  { t: 'Welcome aboard. This is a short sail in a steady 12 knot south-westerly with no tide. The arrows on the chart show the wind. Your first mark, West mark, is straight upwind. Press <b>Continue</b> to start the clock.', ok: () => sim.speed > 0 },
  { t: 'No boat sails straight into the wind. Press <b>Hold wind angle</b>: the boat then keeps a fixed angle to the wind, which is how you sail upwind.', ok: b => b.mode === 'twa' },
  { t: 'Now use the <b>degree buttons</b> until <b>TWA</b> reads between 40° and 50°. Watch <b>Boat spd</b> against <b>Target spd</b>. Closer to the wind is slower but points nearer the mark; <b>VMG mark</b> is the speed that counts.', ok: b => b.mode === 'twa' && Math.abs(b.twa) >= 38 && Math.abs(b.twa) <= 52 && b.bsp > 3 },
  { t: 'You are beating. You cannot reach the mark on this tack alone, so you zigzag. Sail on for a few minutes, then press <b>Tack / gybe</b>. A tack costs about a minute at half speed.', ok: b => b.nTack > 0 },
  { t: 'Tacked. Keep going, and tack again when the mark is about level with you. Pass within 0.3 nm of West mark: the <b>Next mark</b> tile shows the distance.', ok: b => b.leg > 0 },
  { t: 'Mark rounded. The finish is downwind. Press <b>Hold compass course</b>, then <b>tap the chart</b> just to one side of the Finish to steer there. The crew will change to a downwind sail, which takes a few minutes at reduced speed.', ok: b => b.mode === 'hdg' && Math.abs(b.twa) > 110 },
  { t: 'Straight downwind is slow. Press <b>Hold wind angle</b> and set <b>TWA</b> near 150°: watch <b>Boat spd</b> rise. To change sides downwind, press <b>Tack / gybe</b>. Try one gybe now.', ok: b => b.nGybe > 0 },
  { t: 'Last tool. The grey line is the fastest route on this wind. Press <b>Follow route</b> and the boat steers it for you. Offshore this is how you sail while you rest.', ok: b => b.mode === 'route' },
  { t: 'Sit back and let her run to the finish. You can speed up time with the buttons under <b>Time</b>.', ok: b => b.done },
  { t: 'Finished. Next, try <b>Training</b> under Race: the same water with the real wind and tide. If the real wind is light, pick a later <b>Start</b> or the <b>Set breeze</b> weather.', ok: () => false }];
let coachI = -1, coachAg = false;
function coachShow() {
  const on = !!race.guided && coachI >= 0; $('s-coach').style.display = on ? '' : 'none'; if (!on) return;
  $('coachtext').innerHTML = COACH[coachI].t + (player.aground ? '<br><br><b>You have touched the bottom.</b> Press <b>Tack / gybe</b> to turn back towards deep water. The <b>Depth m</b> tile warns you: turn before it drops below 5.' : ''); $('coachn').textContent = `Step ${coachI + 1} of ${COACH.length}`;
  $('coachgo').style.display = coachI < COACH.length - 1 ? '' : 'none';
}
function coachStart() { coachI = race.guided ? 0 : -1; if (race.guided) showTab('helm', true); coachShow(); }
function coachTick() {
  if (coachI < 0 || !race.guided) return;
  if (!!player.aground !== coachAg) { coachAg = !!player.aground; coachShow(); }
  if (!COACH[coachI].ok(player)) return;
  const was = coachI;
  while (coachI < COACH.length - 1 && COACH[coachI].ok(player)) coachI++;      // skip any step already done
  if (!player.done && was > 0) setSpeed(0);
  coachShow();
}

// ---------- Panel ----------
const deg = v => String(Math.round(norm360(v)) % 360).padStart(3, '0') + '°';
function hud() {
  coachTick();
  const b = player, tgt = race.marks[b.leg], brg = bearing(b, tgt);
  const tg = bestSpeed(b.tws, b.twa);
  $('i-tgt').textContent = tg.toFixed(1); $('i-pct').textContent = tg > 0.3 ? Math.round(100 * b.bsp / tg) + '%' : '–';
  $('i-bsp').textContent = b.bsp.toFixed(1); $('i-sog').textContent = b.sog.toFixed(1); $('i-cog').textContent = deg(b.cog);
  $('i-hdg').textContent = deg(b.hdg);
  $('i-twa').textContent = Math.abs(b.twa).toFixed(0) + '°' + (b.twa >= 0 ? ' S' : ' P');
  $('i-tws').textContent = b.tws.toFixed(1); $('i-twd').textContent = deg(b.twd);
  $('i-cur').textContent = b.cur.toFixed(1); $('i-set').textContent = b.cur > 0.05 ? deg(b.set) : '–';
  $('i-dtw').textContent = distNm(b, tgt).toFixed(1); $('i-btw').textContent = deg(brg);
  $('i-vmc').textContent = (b.sog * Math.cos((b.cog - brg) * D2R)).toFixed(1);
  const el = (b.done ? b.finishT : sim.t) - sim.start, tcc = parseFloat($('tcc').value) || 1;
  $('i-el').textContent = hms(el); $('i-ct').textContent = hms(el * tcc);
  $('i-wav').textContent = waveAt(b.lat, b.lon, sim.t).toFixed(1);
  const d = depthAt(b.lat, b.lon); $('i-dep').textContent = d < 0 ? '–' : d >= 255 ? '255+' : d;
  $('i-dep').style.color = d >= 0 && d < 10 ? '#ff6b6b' : '';
  $('i-best').textContent = realOn() && !b.done ? 'at finish' : ghostRoute ? hms(ghostRoute.eta - sim.start) : '–';
  $('i-eta').textContent = myRoute ? hms(Math.max(0, myRoute.eta - sim.t)) : '–';
  $('i-leg').textContent = `Mark ${b.leg + 1} of ${race.marks.length}: ${tgt.name} (${tgt.via ? 'leave to port' : 'pass within ' + tgt.pr + ' nm'}). Sailed ${b.log.toFixed(0)} nm, ${b.done ? 0 : dtfOf(b).toFixed(0)} nm to the finish.`;
  $('i-sail').textContent = `Flying: ${SAILS[b.sail].name}` + (sim.t < b.penUntil ? ' (manoeuvre in progress, boat slowed)' : '') + `. Best for this angle: ${SAILS[bestSail(b.tws, b.twa, camp.mods.nocode0)].name}.`;
  if (!(hud.n = (hud.n || 0) + 1) || hud.n % 20 === 1) standings();
  if (hud.n % 600 === 0) saveCamp();
  const cs = crewState();
  crew.forEach((c, i) => {
    $('cs' + i).textContent = (c.forced ? 'out cold' : c.up ? 'on watch' : 'resting') + ' · ' + c.energy.toFixed(0) + '%';
    const bar = $('cb' + i); bar.style.width = c.energy + '%'; bar.style.background = c.energy > 60 ? '#51cf66' : c.energy > 25 ? '#fcc419' : '#ff6b6b';
  });
  $('i-crew').textContent = `Boat is sailing at ${(cs.f * 100).toFixed(0)}% of its polar` + (cs.n === 0 ? ': nobody on deck, autopilot only, no sail changes.' : cs.n === 2 ? ', both on deck.' : handNow() ? ', one hand steering.' : ', one on watch with the autopilot.') + (skipBelow() ? ' The watch is below at the laptop: nobody is trimming.' : '');
  if (hud.n % 20 === 1) { navHud(); sysHud(); }
  $('clock').textContent = new Date(sim.t).toUTCString().slice(5, 22) + ' UTC';
  const m = $('msg'); m.style.display = b.aground ? 'block' : 'none';
  if (b.aground) m.textContent = depthAt(b.lat, b.lon) < 0 ? 'Edge of the chart. Turn back.' : 'Aground: under 3 m ahead. Steer for deeper water.';
}
const setTcc = () => $('tcc').value = (rig.tcc + (rig.mine ? 0 : modTcc())).toFixed(3);
function buildPrep() {
  $('prep').innerHTML = Object.keys(SKILLS).map(k => `<div class="crew"><div><b>${SKILLS[k]}</b> <span>${camp.skills[k].toFixed(0)} / 100</span></div><div class="bar"><i style="width:${camp.skills[k]}%;background:#4dabf7"></i></div></div>`).join('') +
    `<div class="sub">${camp.hours.toFixed(0)} hours at sea, ${camp.sessions} races and sessions finished.</div>` +
    Object.keys(MODS).map(k => `<label class="mod"><input type="checkbox" data-mod="${k}"${camp.mods[k] ? ' checked' : ''}> <b>${MODS[k].name}</b> <span>${MODS[k].note}${MODS[k].tcc ? ', TCC ' + (MODS[k].tcc > 0 ? '+' : '') + MODS[k].tcc.toFixed(3) : ''}</span></label>`).join('');
  $('prep').querySelectorAll('input').forEach(x => x.onchange = () => { camp.mods[x.dataset.mod] = x.checked; saveCamp(); setTcc(); reset(); });
  document.querySelectorAll('#sails button').forEach(x => { if (x.dataset.sail === 'c0') x.style.display = camp.mods.nocode0 ? 'none' : ''; });
}
function setSpeed(s) { sim.speed = s; document.querySelectorAll('#speeds button').forEach(x => x.classList.toggle('on', +x.dataset.s === s)); }
function setMode(m) {
  if (m === 'hdg' && player.mode !== 'hdg') player.cmd = player.hdg;
  player.mode = m; if (m === 'twa' && player.tws > 0) player.twaLock = clamp(player.twa, -179, 179);
  $('m-hdg').classList.toggle('on', m === 'hdg'); $('m-twa').classList.toggle('on', m === 'twa'); $('m-route').classList.toggle('on', m === 'route');
}
function turn(d) { if (player.mode === 'route') setMode('hdg'); if (player.mode === 'twa') player.twaLock = clamp(norm180(player.twaLock - d), -179, 179); else player.cmd = norm360(player.cmd + d); }
function tack() { if (player.mode === 'route') setMode('hdg'); if (player.mode === 'twa') player.twaLock = -player.twaLock; else player.cmd = norm360(2 * player.twd - player.cmd); }
function setFollow(f) { view.follow = f; $('follow').classList.toggle('on', f); }

document.querySelectorAll('#speeds button').forEach(x => x.onclick = () => setSpeed(+x.dataset.s));
document.querySelectorAll('[data-d]').forEach(x => x.onclick = () => turn(+x.dataset.d));
document.querySelectorAll('#sails button').forEach(x => x.onclick = () => { player.sailSel = x.dataset.sail; document.querySelectorAll('#sails button').forEach(y => y.classList.toggle('on', y === x)); });
$('coachgo').onclick = () => setSpeed(60);
$('m-hdg').onclick = () => setMode('hdg'); $('m-twa').onclick = () => setMode('twa'); $('m-route').onclick = () => setMode('route'); $('tack').onclick = tack;
for (const k of ['wind', 'tide', 'route']) $('l-' + k).onclick = e => { layers[k] = !layers[k]; e.target.classList.toggle('on', layers[k]); };
$('l-depth').onclick = e => { const on = !map.hasLayer(lyDepth); on ? lyDepth.addTo(map) : map.removeLayer(lyDepth); e.target.classList.toggle('on', on); };
$('l-marks').onclick = e => { const on = !map.hasLayer(lyMarks); on ? lyMarks.addTo(map) : map.removeLayer(lyMarks); e.target.classList.toggle('on', on); };
document.querySelectorAll('#watchbtns button').forEach(x => x.onclick = () => setWatch(x.dataset.w));
document.querySelectorAll('#helm button').forEach(x => x.onclick = () => { watch.helm = x.dataset.h; document.querySelectorAll('#helm button').forEach(y => y.classList.toggle('on', y === x)); });
document.querySelectorAll('#size button').forEach(x => x.onclick = () => { watch.size = +x.dataset.n; document.querySelectorAll('#size button').forEach(y => y.classList.toggle('on', y === x)); reset(); });
$('rot').onchange = e => watch.rotate = +e.target.value;
$('boat').innerHTML = Object.keys(FLEET).filter(k => !FLEET[k].ai).map(k => `<option value="${k}"${FLEET[k] === rig ? ' selected' : ''}>${FLEET[k].name}</option>`).join('');
$('boat').onchange = e => { rig = FLEET[e.target.value]; setTcc(); if (window.Deck) Deck.setBoat(rig); reset(); };
// ---------- My boat: the player's own polar and sail areas ----------
// A pasted polar has wind angles down the side and wind speeds across the top. Without one, the base design's polar is used,
// scaled by sail area: speed changes with about the cube root of area in light air, half as much from 22 kn up. A first guess.
function parsePolar(txt) {
  const rows = txt.split(/\r?\n/).map(l => l.trim()).filter(l => l && !/^[#!]/.test(l)).map(l => l.split(/[\s;,\t]+/).filter(Boolean));
  if (rows.length < 3) throw new Error('needs a header row and at least two rows of wind angles');
  const hdr = rows[0].map(Number), tws = (isNaN(hdr[0]) ? hdr.slice(1) : hdr.slice(1)).filter(x => !isNaN(x));
  if (tws.length < 2) throw new Error('the first row must list at least two wind speeds');
  const body = rows.slice(1).map(r => r.map(Number)).filter(r => !r.some(isNaN));
  const twa = body.map(r => r[0]);
  for (const r of body) if (r.length < tws.length + 1) throw new Error(`the row for ${r[0]}° has ${r.length - 1} speeds, expected ${tws.length}`);
  const inc = a => a.every((x, i) => !i || x > a[i - 1]);
  if (!inc(tws) || !inc(twa)) throw new Error('wind speeds and angles must each go up in order');
  if (twa[0] < 0 || twa[twa.length - 1] > 180 || tws[0] < 0 || tws[tws.length - 1] > 60) throw new Error('angles must be 0 to 180° and wind speeds 0 to 60 kn');
  if (body.some(r => r.slice(1, tws.length + 1).some(v => v < 0 || v > 50))) throw new Error('boat speeds must be between 0 and 50 kn');
  // Our tables run [wind speed][angle], from 0 kn and 0°, held flat beyond the last column.
  const T = [0].concat(tws[0] > 0 ? tws : tws.slice(1)), A = [0].concat(twa[0] > 0 ? twa : twa.slice(1)), A2 = A[A.length - 1] < 180 ? A.concat([180]) : A;
  const v = T.map((w, i) => A2.map((a, j) => { if (!w || !a) return 0; const bi = body.findIndex(r => r[0] === a), r = bi < 0 ? body[body.length - 1] : body[bi]; return r[tws.indexOf(w) + 1]; }));
  return { tws: T, twa: A2, v };
}
const MB_KEY = 'th_myboat_v1';
function mbApply(d, quiet) {
  const base = FLEET[d.base] || FLEET.sf3300, sp = Object.assign({}, base.spec || {}, { main: d.main, jib: d.jib, asym: d.kite, c0: d.c0 });
  const up0 = (base.spec ? base.spec.main + base.spec.jib : 0), dn0 = base.spec ? base.spec.main + (base.spec.asym || base.spec.sym || 0) : 0;
  const ratio = (a, b) => a > 0 && b > 0 ? Math.pow(a / b, 1 / 3) : 1;
  FLEET.mine = Object.assign({}, base, { name: d.name || 'My boat', tcc: d.tcc || base.tcc, spec: sp, polG: d.polar ? parsePolar(d.polar) : null, poln: 0, mine: true,
    sailK: d.polar ? null : { up: ratio(d.main + d.jib, up0), down: ratio(d.main + d.kite, dn0) } });
  SPD.mine.clear(); SPD.other.delete(FLEET.mine);
  const o = $('boat').querySelector('option[value="mine"]') || $('boat').appendChild(document.createElement('option'));
  o.value = 'mine'; o.textContent = FLEET.mine.name + ' (mine)';
}
function mbFill(d) {
  const base = FLEET[d.base] || FLEET.sf3300, sp = base.spec || {};
  $('mb-base').value = d.base; $('mb-name').value = d.name || ''; $('mb-tcc').value = (d.tcc || base.tcc).toFixed(3);
  $('mb-main').value = d.main ?? sp.main ?? ''; $('mb-jib').value = d.jib ?? sp.jib ?? ''; $('mb-c0').value = d.c0 ?? ''; $('mb-kite').value = d.kite ?? (sp.asym || sp.sym || ''); $('mb-pol').value = d.polar || '';
}
$('mb-base').innerHTML = Object.keys(FLEET).filter(k => !FLEET[k].ai && k !== 'mine').map(k => `<option value="${k}">${FLEET[k].name}</option>`).join('');
$('mb-base').onchange = () => { const k = $('mb-base').value; mbFill({ base: k, name: $('mb-name').value, polar: $('mb-pol').value }); };
$('mb-load').onclick = () => $('mb-file').click();
$('mb-file').onchange = e => { const f = e.target.files[0]; if (!f) return; if (f.size > 200e3) { $('mb-note').textContent = 'That file is too big for a polar (over 200 kB).'; return; } const rd = new FileReader(); rd.onload = () => { $('mb-pol').value = rd.result; $('mb-note').textContent = `Loaded ${f.name}. Press Save to use it.`; }; rd.readAsText(f); };
$('mb-save').onclick = () => {
  const num = id => { const v = parseFloat($(id).value); return isFinite(v) && v > 0 ? v : 0; };
  const d = { base: $('mb-base').value, name: $('mb-name').value.trim().slice(0, 30) || 'My boat', tcc: clamp(num('mb-tcc') || 1, 0.8, 2), main: num('mb-main'), jib: num('mb-jib'), c0: num('mb-c0'), kite: num('mb-kite'), polar: $('mb-pol').value.trim() };
  try { mbApply(d); } catch (err) { $('mb-note').textContent = 'Polar not used: ' + err.message + '.'; $('mb-note').style.color = '#ff6b6b'; return; }
  $('mb-note').style.color = ''; try { localStorage.setItem(MB_KEY, JSON.stringify(d)); } catch (e) {}
  const pg = FLEET.mine.polG;
  $('mb-note').textContent = `Saved. ${pg ? `Your polar: ${pg.tws.length - 1} wind speeds, ${pg.twa.length - 1} angles. Upwind in 12 kn: ${bestSpeed(12, vmgAngles12()).toFixed(1)} kn.` : 'Using the base polar scaled for your sails.'} The race restarts with your boat; check her curves under Laptop, Polars.`;
  $('boat').value = 'mine'; rig = FLEET.mine; setTcc(); if (window.Deck) Deck.setBoat(rig); reset();
};
const vmgAngles12 = () => { let best = 40, bv = 0; for (let a = 30; a <= 60; a++) { const v = bestSpeed(12, a) * Math.cos(a * D2R); if (v > bv) { bv = v; best = a; } } return best; };
$('mb-del').onclick = () => { try { localStorage.removeItem(MB_KEY); } catch (e) {} const o = $('boat').querySelector('option[value="mine"]'); if (o) o.remove(); if (rig === FLEET.mine) { rig = FLEET.sf3300; $('boat').value = 'sf3300'; setTcc(); reset(); } delete FLEET.mine; mbFill({ base: 'sf3300' }); $('mb-note').textContent = 'Removed.'; };
{ let d = null; try { d = JSON.parse(localStorage.getItem(MB_KEY) || 'null'); } catch (e) {} if (d) { try { mbApply(d, true); } catch (e) {} mbFill(d); } else mbFill({ base: 'sf3300' }); }
function setView(v) {
  viewMode = v; plotShow(v === 'helm' || v === 'cockpit'); planMarkers();
  if (v === 'chart' && realOn() && !player.done) showTab('nav', true); else if (v !== 'chart' && tab === 'nav') showTab('helm', true); $('deck').style.display = v === 'chart' ? 'none' : 'block'; $('legend').style.display = v === 'chart' ? '' : 'none';
  document.querySelectorAll('#views button').forEach(x => x.classList.toggle('on', x.dataset.v === v));
  if (v !== 'chart' && window.Deck) { if (!Deck.ready) { Deck.setBoat(rig); Deck.init($('deck')); } Deck.setMode(v); Deck.resize(); }
}
document.querySelectorAll('#views button[data-v]').forEach(x => x.onclick = () => setView(x.dataset.v));
$('snd').onclick = e => { if (!window.Deck) return; const on = Deck.sound(!e.target.classList.contains('on')); e.target.classList.toggle('on', on); };
window.addEventListener('resize', () => window.Deck && Deck.resize());
$('prepreset').onclick = () => { camp = newCamp(); saveCamp(); setTcc(); reset(); };
$('restart').onclick = reset; $('again').onclick = reset; $('routeme').onclick = () => routeMe('fast'); $('routesafe').onclick = () => routeMe('safe');
$('follow').onclick = () => setFollow(!view.follow);
$('whole').onclick = () => { setFollow(false); map.fitBounds(race.bounds); };
function applySizes() {
  if (!race.sizes.includes(watch.size)) watch.size = race.sizes[0];
  document.querySelectorAll('#size button').forEach(x => { x.style.display = race.sizes.includes(+x.dataset.n) ? '' : 'none'; x.classList.toggle('on', +x.dataset.n === watch.size); });
}
async function setRace(id) {
  if (!RACES[id]) return;
  race = RACES[id]; token++; $('race').value = id; setSpeed(0); applySizes();
  fleet = []; ghostRoute = null; myRoute = null; player = newBoat(); crew = newCrew(); buildCrewBox(); applyWatch();
  map.setView([race.start.lat, race.start.lon], race.zoom, { animate: false }); setFollow(true);
  say('Loading weather…');
  const R = race;
  const po = $('wxmode').querySelector('option[value="past"]'); po.hidden = po.disabled = !race.past;
  if (race.past) po.textContent = `Race of ${race.past.label}: the wind as it was, no waves or tide`; else if ($('wxmode').value === 'past') $('wxmode').value = 'live';
  $('wxmode').disabled = !!race.guided; $('startoff').disabled = !!race.guided || $('wxmode').value !== 'live';
  breeze = race.guided ? BREEZE.set : BREEZE[$('wxmode').value] || null;
  if (!setWx()) try { await loadWeather(); } catch (err) { WX.live = false; console.warn(err); }
  if (race === R) reset();
}
$('race').onchange = e => setRace(e.target.value);
$('startoff').onchange = reset; $('real').onchange = reset;
$('wxmode').onchange = () => setRace(race.id);
map.on('dragstart', () => setFollow(false));
map.on('click', e => { if (plan.edit) return planAdd(e.latlng.lat, e.latlng.lng); setMode('hdg'); player.cmd = bearing(player, { lat: e.latlng.lat, lon: e.latlng.lng }); });
map.on('resize', resize);
window.addEventListener('keydown', e => {
  const t = e.target.tagName; if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || e.metaKey || e.ctrlKey) return;
  if (e.key === 'ArrowLeft') turn(e.shiftKey ? -10 : -1); else if (e.key === 'ArrowRight') turn(e.shiftKey ? 10 : 1);
  else if (e.key === 't' || e.key === 'T') tack(); else if (e.key === ' ') { setSpeed(sim.speed ? 0 : 600); e.preventDefault(); }
  else return; e.preventDefault();
});
window.addEventListener('resize', resize);

// ---------- Navigation station (the laptop below) ----------
const VERSION = 'Prototype 0.8, December 2026';
const KCOL = { fast: '#e8590c', safe: '#9c36b5', plan: '#1c7ed6' }, KNAME = { fast: 'Router: fastest', safe: 'Router: within limits', plan: 'My own route' };
const nav = { h: 0, fast: null, safe: null, tab: 'wx', dirty: true, lastLog: 0 };
const plan = { seq: [], edit: false, markers: [] };
const logb = [];
function logEv(txt) { if (!sim) return; logb.push({ t: sim.t, txt }); if (logb.length > 400) logb.shift(); nav.dirty = true; }
const dm = (v, pos, neg, w) => { const a = Math.abs(v), d = Math.floor(a); return String(d).padStart(w, '0') + '°' + ((a - d) * 60).toFixed(1).padStart(4, '0') + "'" + (v >= 0 ? pos : neg); };
const posTxt = b => dm(b.lat, 'N', 'S', 2) + ' ' + dm(b.lon, 'E', 'W', 3);
function navStep() {      // the hourly line in the log
  if (sim.t - nav.lastLog < 3600e3) return; nav.lastLog = sim.t; const b = player;
  logEv(`${posTxt(b)} · course ${deg(b.hdg)} · ${b.bsp.toFixed(1)} kn · wind ${deg(b.twd)} ${b.tws.toFixed(0)} kn · ${SAILS[b.sail].name} · log ${b.log.toFixed(0)} nm`);
}
// Best angles to the wind for making ground upwind and downwind, from the boat's own polar.
function vmgAngles(tws) {
  let up = 42, uv = 0, dn = 150, dv = 0;
  for (let a = 30; a <= 60; a++) { const v = bestSpeed(tws, a) * Math.cos(a * D2R); if (v > uv) { uv = v; up = a; } }
  for (let a = 120; a <= 178; a++) { const v = -bestSpeed(tws, a) * Math.cos(a * D2R); if (v > dv) { dv = v; dn = a; } }
  return { up, uv, dn, dv };
}
// Time to sail a straight line on the forecast: best speed on the bearing, or the made-good speed of tacking or gybing down it.
function planRoute() {
  const tab = speedTable(), pts = [{ lat: player.lat, lon: player.lon, t: sim.t, k: 0 }]; let t = sim.t, o = player, shoal = false;
  for (const it of plan.seq) {
    const d = distNm(o, it), n = clamp(Math.ceil(d / 3), 1, 40), k = it.leg - player.leg;
    if (!segClear(o, it)) shoal = true;
    for (let i = 1; i <= n; i++) {
      const f = (i - 0.5) / n, lat = o.lat + (it.lat - o.lat) * f, lon = o.lon + (it.lon - o.lon) * f;
      const w = fcWindAt(lat, lon, t), c = currentAt(lat, lon, t), au = w.u - c.u, av = w.v - c.v, tws = Math.hypot(au, av), twd = norm360(Math.atan2(-au, -av) * R2D);
      const br = bearing(o, it), a = Math.abs(norm180(twd - br));
      let v = a < 42 ? fastSpeed(tab, tws, 42) * Math.cos(42 * D2R) / Math.cos(a * D2R) : a > 160 ? fastSpeed(tab, tws, 160) * Math.cos(20 * D2R) / Math.cos((180 - a) * D2R) : fastSpeed(tab, tws, a);
      v = Math.max(0.3, v + c.u * Math.sin(br * D2R) + c.v * Math.cos(br * D2R));
      t += d / n / v * 3600e3;
      pts.push({ lat: o.lat + (it.lat - o.lat) * i / n, lon: o.lon + (it.lon - o.lon) * i / n, t, k });
    }
    o = it;
  }
  return { pts, eta: t, leg0: player.leg, kind: 'plan', made: sim.t, shoal };
}
function routeStats(r) {
  let d = 0, mw = 0, beat = 0, light = 0; const p = r.pts;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], h = (b.t - a.t) / 3600e3, w = fcWindAt(a.lat, a.lon, a.t), s = Math.hypot(w.u, w.v);
    d += distNm(a, b); mw = Math.max(mw, s); if (Math.abs(norm180(norm360(Math.atan2(-w.u, -w.v) * R2D) - bearing(a, b))) < 50) beat += h; if (s < 6) light += h;
  }
  return { d, mw, beat, light };
}
function planReset() { plan.seq = race.marks.slice(player.leg).map((m, i) => ({ lat: m.lat, lon: m.lon, leg: player.leg + i, mark: true, name: m.name })); planUi(); }
function planTrim() { plan.seq = plan.seq.filter(q => q.leg >= player.leg); planUi(); }
function planAdd(lat, lon) {      // goes into the nearest stretch of the route
  if (!plan.seq.length) planReset();
  const all = [player].concat(plan.seq), cl = Math.cos(lat * D2R); let bi = 1, bd = 1e9;
  for (let i = 1; i < all.length; i++) {
    const a = all[i - 1], b = all[i], sx = (b.lon - a.lon) * cl, sy = b.lat - a.lat, l2 = sx * sx + sy * sy || 1e-9;
    const f = clamp(((lon - a.lon) * cl * sx + (lat - a.lat) * sy) / l2, 0, 1), dd = Math.hypot((lon - a.lon) * cl - f * sx, lat - a.lat - f * sy);
    if (dd < bd) { bd = dd; bi = i; }
  }
  plan.seq.splice(bi - 1, 0, { lat, lon, leg: plan.seq[bi - 1].leg }); planUi();
}
// Reduce a router route to a handful of waypoints per leg (the corners that matter), ready to drag about.
function planFrom(r) {
  if (!r) return; planReset(); const out = [];
  const keep = (p, a, b, tol) => {
    if (b - a < 2) return []; const cl = Math.cos(p[a].lat * D2R), sx = (p[b].lon - p[a].lon) * cl * 60, sy = (p[b].lat - p[a].lat) * 60, L = Math.hypot(sx, sy) || 1e-9; let m = 0, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(((p[i].lon - p[a].lon) * cl * 60 * sy - (p[i].lat - p[a].lat) * 60 * sx) / L); if (d > m) { m = d; mi = i; } }
    return m > tol ? keep(p, a, mi, tol).concat([mi], keep(p, mi, b, tol)) : [];
  };
  for (const mk of plan.seq.slice()) {
    const k = mk.leg - (r.leg0 || 0), p = r.pts.filter(q => q.k === k); if (p.length < 3) { out.push(mk); continue; }
    let len = 0; for (let i = 1; i < p.length; i++) len += distNm(p[i - 1], p[i]);
    let tol = Math.max(0.25, len * 0.012), ids = keep(p, 0, p.length - 1, tol);
    while (ids.length > 9) { tol *= 1.5; ids = keep(p, 0, p.length - 1, tol); }
    // A straight line between two kept corners must not cut across a shoal or a headland the route went round: put points back until it does not.
    for (let pass = 0; pass < 8; pass++) { const all = [0].concat(ids, [p.length - 1]), add = []; for (let i = 1; i < all.length; i++) if (all[i] - all[i - 1] > 1 && !segClear(p[all[i - 1]], p[all[i]])) add.push((all[i] + all[i - 1]) >> 1); if (!add.length) break; ids = ids.concat(add).sort((x, y) => x - y); }
    // The plan runs through the centre of each mark, the router only to its edge: keep the router's own point either side where the centre is not in clear sight.
    const wp = i => ({ lat: p[i].lat, lon: p[i].lon, leg: mk.leg }), first = ids.length ? ids[0] : p.length - 1, lastI = ids.length ? ids[ids.length - 1] : 0, prev = out.length ? out[out.length - 1] : player;
    if (first > 0 && !segClear(prev, p[first])) out.push(wp(0));
    for (const i of ids) if (distNm(p[i], player) > 0.3 || mk.leg > player.leg) out.push(wp(i));
    if (lastI < p.length - 1 && !segClear(p[lastI], mk)) out.push(wp(p.length - 1));
    out.push(mk);
  }
  plan.seq = out; planUi();
}
function planMarkers() {
  plan.markers.forEach(m => m.remove()); plan.markers = [];
  if (viewMode !== 'chart') return;
  plan.seq.forEach((q, i) => {
    if (q.mark) return;
    const m = L.marker([q.lat, q.lon], { draggable: true, icon: L.divIcon({ className: '', html: '<div class="wp"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(map);
    m.on('drag', e => { const l = e.target.getLatLng(); q.lat = l.lat; q.lon = l.lng; });
    m.on('dragend', () => { nav.dirty = true; planList(); });
    m.on('click', () => { if (plan.edit) { plan.seq.splice(plan.seq.indexOf(q), 1); planUi(); } });
    plan.markers.push(m);
  });
}
function planList() {
  const n = plan.seq.filter(q => !q.mark).length;
  $('planlist').innerHTML = plan.edit ? `<b style="color:#4dabf7">Editing.</b> ${view.touch ? 'Tap' : 'Click'} the chart to add a waypoint, drag a blue dot to move it, ${view.touch ? 'tap' : 'click'} a dot to delete it. ${n} waypoint${n === 1 ? '' : 's'} plus the race marks.` : n ? `My route: ${n} waypoint${n === 1 ? '' : 's'} plus the race marks.` : 'No route of your own yet: the blue line would run mark to mark.';
}
function planUi() { $('planedit').classList.toggle('on', plan.edit); $('planedit').textContent = plan.edit ? 'Done editing' : 'Edit my own route'; $('map').style.cursor = plan.edit ? 'copy' : ''; planMarkers(); planList(); nav.dirty = true; }
function sail(kind) {
  const r = kind === 'plan' ? planRoute() : nav[kind]; if (!r) return;
  myRoute = r; player.rt = null; setMode('route'); nav.dirty = true;
  logEv(`Autopilot route: ${KNAME[kind].toLowerCase()}, ${hms(r.eta - sim.t)} to the finish.`); say(`${KNAME[kind]} sent to the autopilot. Following it.`);
}
function cmpTable() {
  const rows = [];
  for (const k of ['fast', 'safe', 'plan']) {
    const r = k === 'plan' ? (plan.seq.length ? planRoute() : null) : nav[k]; if (!r) continue;
    const st = routeStats(r), on = myRoute && myRoute.kind === k, age = (sim.t - r.made) / 3600e3;
    rows.push(`<tr class="${on ? 'on' : ''}"><td><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${KCOL[k]}"></i> ${KNAME[k]}${age > 0.5 ? `<br><span style="color:var(--dim)">worked out ${age.toFixed(0)} h ago</span>` : ''}${r.shoal ? '<br><b style="color:#ff6b6b">crosses shoal water or land</b>' : ''}</td><td>${utc(r.eta).slice(0, 12)}<br><span style="color:var(--dim)">in ${hms(Math.max(0, r.eta - sim.t)).replace(/:\d\d$/, '')}</span></td><td>${st.d.toFixed(0)}</td><td>${st.mw.toFixed(0)}</td><td>${st.beat.toFixed(0)}</td><td>${st.light.toFixed(0)}</td><td><button data-sail="${k}">${on && k !== 'plan' ? 'On' : 'Sail it'}</button></td></tr>`);
  }
  $('cmp').innerHTML = rows.length ? '<tr><th>Route</th><th>Finish</th><th>nm</th><th>Max kn</th><th>Beat h</th><th>Light h</th><th></th></tr>' + rows.join('') : '';
  $('cmp').querySelectorAll('button').forEach(x => x.onclick = () => sail(x.dataset.sail));
}
function polarDraw() {
  const c = $('polcv'), g = c.getContext('2d'), W = c.width, H = c.height, ox = 40, oy = H / 2, tw = Math.max(4, player.tws || 12);
  let mx = 0; for (let a = 30; a <= 180; a += 5) mx = Math.max(mx, bestSpeed(Math.max(tw, 20), a)); const sc = (H / 2 - 30) / Math.ceil(mx);
  g.clearRect(0, 0, W, H); g.font = '20px sans-serif'; g.lineWidth = 1;
  for (let v = 2; v <= Math.ceil(mx); v += 2) { g.strokeStyle = '#1f4159'; g.beginPath(); g.arc(ox, oy, v * sc, -Math.PI / 2, Math.PI / 2); g.stroke(); g.fillStyle = '#8fa9ba'; g.fillText(v, ox - 30, oy - v * sc + 7); }
  for (const a of [30, 60, 90, 120, 150]) { g.strokeStyle = '#1f4159'; g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + Math.sin(a * D2R) * (H / 2 - 20), oy - Math.cos(a * D2R) * (H / 2 - 20)); g.stroke(); g.fillStyle = '#8fa9ba'; g.fillText(a + '°', ox + Math.sin(a * D2R) * (H / 2 - 12), oy - Math.cos(a * D2R) * (H / 2 - 12) + 6); }
  const curve = (t, col, wid) => { g.strokeStyle = col; g.lineWidth = wid; g.beginPath(); for (let a = 32; a <= 180; a += 2) { const v = bestSpeed(t, a) * sc, x = ox + Math.sin(a * D2R) * v, y = oy - Math.cos(a * D2R) * v; a === 32 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); };
  for (const t of [6, 10, 16, 24]) curve(t, windCol(t), 2);
  curve(tw, '#fff', 4);
  const a = Math.abs(player.twa), v = player.bsp * sc; g.fillStyle = '#ffb347'; g.beginPath(); g.arc(ox + Math.sin(a * D2R) * v, oy - Math.cos(a * D2R) * v, 9, 0, 7); g.fill();
  const q = vmgAngles(tw);
  $('polt').innerHTML = `${rig.name}. White: her best speed at every wind angle in the ${tw.toFixed(0)} kn you have now; the dot is you. Colours: 6, 10, 16 and 24 kn.<br>Upwind, sail at <b>${q.up}°</b> to the wind: ${bestSpeed(tw, q.up).toFixed(1)} kn through the water, ${q.uv.toFixed(1)} kn made good. Downwind, <b>${q.dn}°</b>: ${bestSpeed(tw, q.dn).toFixed(1)} kn, ${q.dv.toFixed(1)} kn made good.`;
}
function navHud() {
  if (viewMode !== 'chart') return;
  $('navcost').textContent = below() ? (crew[0].up ? (skipBelow() ? 'You are on watch and below: the autopilot has the helm and nobody is trimming.' : 'You are below; your co-skipper has the deck alone.') : 'This is your time off watch: at the laptop you are not resting.') + ' Go to Helm or Cockpit when you are done.' : realOn() ? 'A fully crewed boat carries a navigator: no cost for being here.' : '';
  const on = fcOn(), l = fcLatest(sim.t), newer = on && l > fc.issued;
  $('fcinfo').innerHTML = on ? `On board: the <b>${utc(fc.issued).slice(0, 12)}</b> run, ${((sim.t - fc.issued) / 3600e3).toFixed(0)} h old. ${newer ? '<b style="color:var(--acc)">A newer run is ready.</b>' : `Next run ready ${utc(l + 6 * 3600e3 + 5 * 3600e3).slice(0, 12)}.`} The further ahead a forecast looks, the less it is worth: the wind lines on the chart show the forecast, the instruments show the truth.` : breeze ? 'Set breeze: the wind does not change, so there is no forecast to download.' : 'Relaxed realism: the forecast shown is exactly the wind you will get.';
  $('fcget').disabled = !newer; $('fcget').style.opacity = newer ? 1 : 0.5;
  $('fchl').textContent = nav.h ? `Chart shows ${utc(sim.t + nav.h * 3600e3)}, ${nav.h} h ahead` + (nav.h > 72 ? ': treat this far out as a guess.' : '.') : 'Chart shows the forecast for now. Drag to see the wind and tide to come.';
  if (nav.tab === 'pol') polarDraw();
  if (!nav.dirty && !(nav.tab === 'rt' && hud.n % 200 === 1)) return; nav.dirty = false;
  if (nav.tab === 'rt') cmpTable();
  if (nav.tab === 'log') $('logbox').innerHTML = logb.slice(-80).reverse().map(e => `<div><span>${utc(e.t).slice(0, 12)}</span> ${e.txt}</div>`).join('') || '<div>Nothing logged yet. A line is written every hour at sea.</div>';
}
document.querySelectorAll('#navtabs button').forEach(x => x.onclick = () => { nav.tab = x.dataset.t; document.querySelectorAll('#navtabs button').forEach(y => y.classList.toggle('on', y === x)); for (const k of ['wx', 'rt', 'pol', 'log']) $('nav-' + k).hidden = k !== nav.tab; nav.dirty = true; navHud(); });
$('fch').oninput = e => { nav.h = +e.target.value; navHud(); }; $('fc0').onclick = () => { $('fch').value = 0; nav.h = 0; navHud(); };
$('fcget').onclick = () => { fcGet(); navHud(); };
$('planedit').onclick = () => { plan.edit = !plan.edit; if (plan.edit && !plan.seq.length) planReset(); planUi(); };
$('planfrom').onclick = () => { planFrom(myRoute && myRoute.kind !== 'plan' ? myRoute : nav.fast || nav.safe); plan.edit = true; planUi(); };
$('planclear').onclick = () => { planReset(); };
view.touch = 'ontouchstart' in window;

// ---------- Plotter (on deck) ----------
// A small chart plotter in the Helm and Cockpit views: chart, track, the route in the autopilot, laylines to the next
// waypoint, depth, and other boats within 12 nm (as AIS would show). Tap it to put a waypoint in; drag the yellow one to move it.
// No forecast and no routing on deck: those are below.
const plot = { on: false, m: null, z: 11, last: 0, drag: false };
const dest = (p, b, nm) => ({ lat: p.lat + nm / 60 * Math.cos(b * D2R), lon: p.lon + nm / 60 * Math.sin(b * D2R) / Math.cos(p.lat * D2R) });
function plotInit() {
  const m = plot.m = L.map('plotmap', { keyboard: false, zoomControl: false, attributionControl: false, dragging: false, doubleClickZoom: false, scrollWheelZoom: false, touchZoom: false, zoomSnap: 0.5 }).setView([player.lat, player.lon], plot.z);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 17 }).addTo(m);
  L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', { maxZoom: 17 }).addTo(m);
  plot.track = L.polyline([], { color: '#e8590c', weight: 2.5 }).addTo(m);
  plot.route = L.polyline([], { color: '#111', weight: 2, dashArray: '6 5' }).addTo(m);
  plot.head = L.polyline([], { color: '#e8590c', weight: 1.5 }).addTo(m);
  plot.lay = L.polyline([], { color: '#2f9e44', weight: 1.5, dashArray: '3 5' }).addTo(m);
  plot.ais = L.layerGroup().addTo(m); plot.marks = L.layerGroup().addTo(m);
  plot.boat = L.marker([player.lat, player.lon], { interactive: false, icon: L.divIcon({ className: '', html: '<div class="pboat">▲</div>', iconSize: [20, 20], iconAnchor: [10, 10] }) }).addTo(m);
  plot.wp = L.marker([0, 0], { draggable: true, icon: L.divIcon({ className: '', html: '<div class="pwp"></div>', iconSize: [14, 14], iconAnchor: [7, 7] }) });
  plot.wp.on('dragstart', () => plot.drag = true);
  plot.wp.on('dragend', e => { plot.drag = false; const r = plotRoute(), l = e.target.getLatLng(); if (r) { r.pts[player.ri].lat = l.lat; r.pts[player.ri].lon = l.lng; logEv('Waypoint moved on the plotter.'); } });
  m.on('click', e => {
    const r = plotRoute(), q = { lat: e.latlng.lat, lon: e.latlng.lng };
    if (r) { r.pts.splice(player.ri, 0, { lat: q.lat, lon: q.lon, t: r.pts[player.ri - 1].t, k: r.pts[player.ri].k }); logEv('Waypoint added on the plotter.'); }
    else { setMode('hdg'); player.cmd = bearing(player, q); }
    plot.last = 0;
  });
}
// The route the plotter can edit: the one in the autopilot, while it is being followed.
const plotRoute = () => player.mode === 'route' && myRoute && player.rt === myRoute && player.ri > 0 && player.ri < myRoute.pts.length ? myRoute : null;
function plotShow(on) {
  plot.on = on; $('plot').style.display = on ? 'flex' : 'none'; if (!on) return;
  if (!plot.m) plotInit(); setTimeout(() => { plot.m.invalidateSize(); plot.last = 0; }, 50);
}
function plotTick(now) {
  if (!plot.on || !plot.m || now - plot.last < 500) return; plot.last = now;
  $('plotmap').style.visibility = pwr.dead ? 'hidden' : ''; if (pwr.dead) { $('plotbar').textContent = 'No power'; return; }
  const b = player, m = plot.m, r = plotRoute(), act = myRoute || (realOn() ? null : ghostRoute);
  m.setView([b.lat, b.lon], plot.z, { animate: false });
  plot.boat.setLatLng([b.lat, b.lon]); const ic = plot.boat.getElement(); if (ic) ic.firstChild.style.transform = `rotate(${b.hdg}deg)`;
  plot.track.setLatLngs(b.track.slice(-300).concat([[b.lat, b.lon]]));
  plot.route.setLatLngs(act ? act.pts.slice(Math.max(0, (b.rt === act ? b.ri : 1) - 1)).map(q => [q.lat, q.lon]) : []);
  const hp = dest(b, b.hdg, 60); plot.head.setLatLngs([[b.lat, b.lon], [hp.lat, hp.lon]]);
  const tgt = r ? r.pts[b.ri] : race.marks[b.leg], dT = distNm(b, tgt), bT = bearing(b, tgt), ta = Math.abs(norm180(b.twd - bT)), q = vmgAngles(Math.max(4, b.tws));
  const ang = ta < q.up + 8 ? q.up : ta > q.dn - 8 ? q.dn : 0, len = Math.min(40, dT * 1.3);
  plot.lay.setLatLngs(ang && !b.done ? [-1, 1].map(s => { const e = dest(tgt, b.twd + s * ang + 180, len); return [[tgt.lat, tgt.lon], [e.lat, e.lon]]; }) : []);
  if (r) { if (!plot.drag) plot.wp.setLatLng([tgt.lat, tgt.lon]); if (!m.hasLayer(plot.wp)) plot.wp.addTo(m); } else if (m.hasLayer(plot.wp)) plot.wp.remove();
  plot.marks.clearLayers(); race.marks.slice(b.leg).forEach(k => L.circleMarker([k.lat, k.lon], { radius: 6, color: '#c2185b', weight: 2, fill: false, interactive: false }).addTo(plot.marks));
  plot.ais.clearLayers(); for (const f of fleet) { const s = fleetState(f); if (!s.finished && distNm(b, s) < 12) L.circleMarker([s.lat, s.lon], { radius: 4, color: '#111', weight: 1, fillColor: CLS[f.cls].col, fillOpacity: 1, interactive: false }).addTo(plot.ais); }
  let xte = '';
  if (r) { const a = r.pts[b.ri - 1], cl = Math.cos(b.lat * D2R), lx = (tgt.lon - a.lon) * cl * 60, ly = (tgt.lat - a.lat) * 60, L2 = Math.hypot(lx, ly) || 1; xte = ` · off track ${Math.abs(((b.lon - a.lon) * cl * 60 * ly - (b.lat - a.lat) * 60 * lx) / L2).toFixed(1)}`; }
  const d = depthAt(b.lat, b.lon);
  $('plotbar').textContent = `${r ? 'WP' : tgt.name || 'Mark'} ${dT.toFixed(1)} nm ${deg(bT)}${xte} · depth ${d < 0 ? '–' : d >= 255 ? '255+' : d} m · wind ${deg(b.twd)} ${b.tws.toFixed(0)} kn${ang ? ' · laylines on' : ''}`;
  $('plotbar').style.color = d >= 0 && d < 10 ? '#ff6b6b' : '';
}
$('p-in').onclick = () => { plot.z = Math.min(16, plot.z + 1); plot.last = 0; }; $('p-out').onclick = () => { plot.z = Math.max(5, plot.z - 1); plot.last = 0; };
$('p-big').onclick = () => { $('plot').classList.toggle('big'); setTimeout(() => { plot.m && plot.m.invalidateSize(); plot.last = 0; }, 50); };
$('p-skip').onclick = () => { const r = plotRoute(), b = player; if (r && b.ri < r.pts.length - 1 && r.pts[b.ri + 1].k + (r.leg0 || 0) <= b.leg) { b.ri++; plot.last = 0; } };

// ---------- Sails, power and the pre-start plan in the panel ----------
let condKey = '', briefKey = '';
function sysHud() {
  const b = player, need = reefNeed(b.tws, b.twa), d = b.reef - need;
  $('i-reef').textContent = `${b.reef ? b.reef + ' reef' + (b.reef > 1 ? 's' : '') + ' in' : 'Full main'}. ` + (d < 0 ? `Too much sail for ${b.tws.toFixed(0)} kn: ${-4 * d}% slower, wearing the main and the crew.` : d > 0 ? `Under-canvassed: ${7 * d}% slower. Shake a reef out.` : 'Right for this wind.') + (b.reefSel === 'auto' ? ' The crew reefs when it is needed.' : '');
  const key = ['main', 'jib', 'c0', 'a2'].map(k => Math.round(b.cond[k])).join() + (b.repair ? b.repair.k : '') + b.sail + !!camp.mods.nocode0;
  if (key !== condKey) {
    condKey = key;
    $('sailcond').innerHTML = ['main', 'jib', 'c0', 'a2'].filter(k => !(k === 'c0' && camp.mods.nocode0)).map(k => { const v = b.cond[k], rep = b.repair && b.repair.k === k;
      return `<div><b>${SNAME[k]}</b><div class="bar"><i style="width:${v}%;background:${v > 70 ? '#51cf66' : v > 35 ? '#fcc419' : '#ff6b6b'}"></i></div><span>${v <= 0 ? 'lost' : v.toFixed(0) + '%'}</span>${rep ? '<span style="width:auto">repairing</span>' : v > 0 && v < 80 && !b.repair && (k === 'main' || k !== b.sail) ? `<button data-rep="${k}">Repair</button>` : ''}</div>`; }).join('');
    $('sailcond').querySelectorAll('button').forEach(x => x.onclick = () => { repairSail(x.dataset.rep); condKey = ''; });
  }
  const pc = 100 * pwr.ah / pwr.cap, net = pwr.chg - pwr.load, bar = $('pw-b');
  $('pw-t').textContent = `${pc.toFixed(0)}% · ${pwr.ah.toFixed(0)} Ah`; bar.style.width = pc + '%'; bar.style.background = pc > 50 ? '#51cf66' : pc > 25 ? '#fcc419' : '#ff6b6b';
  $('eng').textContent = pwr.engine ? 'Stop the engine' : 'Run engine to charge'; $('eng').classList.toggle('on', pwr.engine);
  $('i-pw').textContent = race.guided ? 'Power is not counted on the guided sail.' : `Using ${pwr.load.toFixed(1)} A, charging ${pwr.chg.toFixed(1)} A: ` + (net >= 0 ? 'gaining.' : pwr.ah > 0 ? `${(pwr.ah / -net).toFixed(0)} h to flat at this rate.` : 'flat.') + ` Fuel ${pwr.fuel.toFixed(0)} L. The autopilot is the big load: hand steering saves it.` + (fit('solar') || fit('hydro') ? '' : ' No solar or hydrogenerator fitted (see Preparation).');
  // Before the start: the plan, as it stands.
  const pre = !race.guided && !b.done && sim.t === sim.start && !!ghostRoute; $('s-brief').style.display = pre ? '' : 'none';
  if (pre) {
    const r = myRoute || (realOn() ? null : ghostRoute), st = r ? routeStats(r) : null, w = fcWindAt(b.lat, b.lon, sim.t), ws = Math.hypot(w.u, w.v);
    const html = `<div><b>1 Weather.</b> ${fcOn() ? `Forecast on board: the ${utc(fc.issued).slice(0, 12)} run.` : breeze ? 'Set breeze.' : 'Perfect forecast (relaxed).'} At the start ${deg(Math.atan2(-w.u, -w.v) * R2D)} ${ws.toFixed(0)} kn${st ? `, up to ${st.mw.toFixed(0)} kn on your route` : ''}.</div>` +
      `<div><b>2 Route.</b> ${r ? `${KNAME[r.kind] || 'Best route'}: ${st.d.toFixed(0)} nm, finish ${utc(r.eta).slice(0, 12)}, ${st.beat.toFixed(0)} h of it upwind.` : 'None yet.'} Compare others or draw your own at the laptop.</div>` +
      `<div><b>3 Sails.</b> Sail choice ${b.sailSel === 'auto' ? 'automatic' : 'by hand'}, reefing ${b.reefSel === 'auto' ? 'automatic' : 'by hand'}.${st && st.mw >= 19 ? ` Expect to reef: ${st.mw.toFixed(0)} kn is forecast.` : ''}${st && st.mw > 26 ? ' Too much for the kite at times.' : ''}</div>` +
      `<div><b>4 Watches.</b> ${watch.size === 8 ? 'Two watches of four' : watch.size === 2 ? 'Two of you' : 'Solo'}, ${watch.rotate ? 'swapping every ' + watch.rotate + ' h' : 'no rota'}, ${watch.helm === 'hand' ? 'hand steering' : 'autopilot'}.</div>` +
      `<div><b>5 Power.</b> Battery ${pc.toFixed(0)}%, fuel ${pwr.fuel.toFixed(0)} L, ${fit('solar') || fit('hydro') ? [fit('solar') && 'solar', fit('hydro') && 'hydrogenerator'].filter(Boolean).join(' and ') + ' fitted' : 'engine charging only'}${$('engauto').checked ? ', charging automatically' : ''}.</div>` +
      `<div style="color:var(--dim)">During the race a new forecast arrives every six hours. Each time: go below, download it, route again, and change the plan if it has changed.</div>`;
    if (html !== briefKey) { briefKey = html; $('brieftext').innerHTML = html; }
  }
}
document.querySelectorAll('#reefs button').forEach(x => x.onclick = () => { player.reefSel = x.dataset.r; document.querySelectorAll('#reefs button').forEach(y => y.classList.toggle('on', y === x)); });
$('eng').onclick = () => { if (!pwr.engine && pwr.fuel <= 0) return say('No fuel left.'); pwr.engine = !pwr.engine; logEv(pwr.engine ? 'Engine on to charge the battery.' : 'Engine off.'); sysHud(); };
$('brieflap').onclick = () => { setView('chart'); document.querySelector('#navtabs [data-t=rt]').click(); $('s-nav').scrollIntoView({ block: 'start' }); };
$('briefgo').onclick = () => setSpeed(race.training ? 60 : 600);
$('fcgo').onclick = async () => { fcGet(); await routeMe(myRoute && myRoute.kind === 'safe' ? 'safe' : 'fast'); navHud(); };

// ---------- Panel tabs ----------
const TABS = { helm: ['s-steer'], nav: ['s-nav'], boat: ['s-sail', 's-power', 's-myboat'], crew: ['s-crew'], race: ['s-setup', 's-stand', 's-rating'], more: ['s-layers', 's-prep', 's-fb', 's-note'] };
let tab = 'helm';
function showTab(t, fromView) {
  if (!TABS[t]) return; tab = t;
  for (const k in TABS) for (const id of TABS[k]) { const e = $(id); if (e) { e.classList.add('tab'); e.style.display = k === t ? '' : 'none'; } }
  document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === t));
  if (t === 'nav' && !fromView && viewMode !== 'chart') setView('chart');
  if (t === 'nav') { nav.dirty = true; navHud(); }
  if (t === 'boat' || t === 'race') sysHud();
}
document.querySelectorAll('#tabs button').forEach(x => x.onclick = () => showTab(x.dataset.tab));
$('instmore').onclick = () => { const few = $('s-inst').classList.toggle('few'); $('instmore').textContent = few ? 'All instruments' : 'Fewer instruments'; };

// ---------- Helm compass: heading up, click or drag to steer ----------
const wheel = { drag: false };
function wheelDraw() {
  const c = $('wheel'); if (!c || tab !== 'helm' || !c.offsetParent) return;
  const g = c.getContext('2d'), W = c.width, R = W / 2 - 14, b = player, h = b.hdg;
  g.clearRect(0, 0, W, W); g.save(); g.translate(W / 2, W / 2);
  g.fillStyle = '#0c2030'; g.beginPath(); g.arc(0, 0, R + 10, 0, 7); g.fill();
  // no-go zone either side of the wind
  const wr = norm180(b.twd - h) * D2R, ng = 40 * D2R;
  g.fillStyle = 'rgba(215,38,61,.22)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, wr - ng - Math.PI / 2, wr + ng - Math.PI / 2); g.closePath(); g.fill();
  g.strokeStyle = '#2b5470'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke();
  g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let d = 0; d < 360; d += 10) {
    const a = (d - h) * D2R, big = d % 30 === 0, r1 = big ? R - 16 : R - 9;
    g.strokeStyle = '#8fa9ba'; g.lineWidth = big ? 3 : 1.5; g.beginPath(); g.moveTo(Math.sin(a) * r1, -Math.cos(a) * r1); g.lineTo(Math.sin(a) * R, -Math.cos(a) * R); g.stroke();
    if (big) { g.fillStyle = d % 90 === 0 ? '#ffb347' : '#e6f0f6'; g.fillText(d % 90 === 0 ? 'NESW'[d / 90] : String(d / 10), Math.sin(a) * (R - 34), -Math.cos(a) * (R - 34)); }
  }
  // wind: arrow from the rim pointing in
  const wa = norm180(b.twd - h) * D2R; g.strokeStyle = windCol(b.tws); g.fillStyle = windCol(b.tws); g.lineWidth = 6;
  g.beginPath(); g.moveTo(Math.sin(wa) * (R + 6), -Math.cos(wa) * (R + 6)); g.lineTo(Math.sin(wa) * (R - 60), -Math.cos(wa) * (R - 60)); g.stroke();
  g.beginPath(); const tx = Math.sin(wa) * (R - 70), ty = -Math.cos(wa) * (R - 70), px2 = Math.cos(wa) * 14, py2 = Math.sin(wa) * 14;
  g.moveTo(tx, ty); g.lineTo(Math.sin(wa) * (R - 48) + px2, -Math.cos(wa) * (R - 48) + py2); g.lineTo(Math.sin(wa) * (R - 48) - px2, -Math.cos(wa) * (R - 48) - py2); g.closePath(); g.fill();
  // commanded heading bug
  const ca = norm180(b.cmd - h) * D2R; g.fillStyle = '#ffd43b'; g.beginPath(); g.moveTo(Math.sin(ca) * (R + 10), -Math.cos(ca) * (R + 10)); g.lineTo(Math.sin(ca - 0.08) * (R - 8), -Math.cos(ca - 0.08) * (R - 8)); g.lineTo(Math.sin(ca + 0.08) * (R - 8), -Math.cos(ca + 0.08) * (R - 8)); g.closePath(); g.fill();
  // boat
  g.fillStyle = '#ff922b'; g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -46); g.quadraticCurveTo(22, -6, 14, 40); g.lineTo(-14, 40); g.quadraticCurveTo(-22, -6, 0, -46); g.fill(); g.stroke();
  g.fillStyle = '#e6f0f6'; g.font = 'bold 30px sans-serif'; g.fillText(deg(h), 0, 76);
  g.restore();
  $('i-wheel').textContent = `${b.mode === 'twa' ? 'Holding ' + Math.abs(b.twaLock).toFixed(0) + '° to the wind' : b.mode === 'route' ? 'Autopilot on the route' : 'Steering ' + deg(b.cmd)} · wind ${Math.abs(b.twa).toFixed(0)}° ${b.twa >= 0 ? 'starboard' : 'port'} · red: too close to sail`;
}
function wheelSet(e) {
  const c = $('wheel'), r = c.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
  if (Math.hypot(x, y) < r.width * 0.12) return;
  const brg = norm360(player.hdg + Math.atan2(x, -y) * R2D);
  if (player.mode === 'twa') player.twaLock = clamp(norm180(player.twd - brg), -179, 179); else { setMode('hdg'); player.cmd = Math.round(brg); }
}
$('wheel').addEventListener('pointerdown', e => { wheel.drag = true; $('wheel').setPointerCapture(e.pointerId); wheelSet(e); });
$('wheel').addEventListener('pointermove', e => { if (wheel.drag) wheelSet(e); });
$('wheel').addEventListener('pointerup', () => wheel.drag = false);

// ---------- Keyboard ----------
const SPEEDS = [...document.querySelectorAll('#speeds button')].map(x => +x.dataset.s), VIEWS = ['chart', 'helm', 'cockpit', 'bow', 'outside'];
const overlay = id => getComputedStyle($(id)).display !== 'none';
function keyNav(e) {
  const k = e.key, t = e.target.tagName;
  if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') { if (k === 'Escape') e.target.blur(); return true; }
  if (k === 'Escape') { for (const id of ['keys', 'welcome', 'result']) if (overlay(id)) { $(id).style.display = 'none'; return true; } return true; }
  if (k === '?') { $('keys').style.display = overlay('keys') ? 'none' : 'flex'; return true; }
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  const lk = k.toLowerCase(), b = player;
  if (lk === 'q') turn(-10); else if (lk === 'e') turn(10);
  else if (lk === 'h') setMode('hdg'); else if (lk === 'w') setMode('twa'); else if (lk === 'r') setMode('route');
  else if (k === ']' || k === '[') { const r = clamp(b.reef + (k === ']' ? 1 : -1), 0, 3); b.reefSel = String(r); document.querySelectorAll('#reefs button').forEach(x => x.classList.toggle('on', x.dataset.r === String(r))); say(`Reefs set by hand: ${r ? r + ' reef' + (r > 1 ? 's' : '') : 'full main'}. Auto is under Boat.`); }
  else if (lk === 's') { b.sailSel = 'auto'; document.querySelectorAll('#sails button').forEach(x => x.classList.toggle('on', x.dataset.sail === 'auto')); say('Sail choice: automatic.'); }
  else if (k === '+' || k === '=' || k === '-' || k === '_') { const i = SPEEDS.indexOf(sim.speed), j = clamp((i < 0 ? 6 : i) + (k === '+' || k === '=' ? 1 : -1), 0, SPEEDS.length - 1); setSpeed(SPEEDS[j]); }
  else if (k >= '1' && k <= '5') setView(VIEWS[+k - 1]);
  else if (lk === 'n') $('fcgo').click();
  else if (lk === 'f') setFollow(!view.follow); else if (lk === 'c') $('whole').click();
  else if (lk === 'p') $('p-big').click();
  else if (k === 'Tab') { const ks = Object.keys(TABS), i = ks.indexOf(tab); showTab(ks[(i + (e.shiftKey ? ks.length - 1 : 1)) % ks.length]); }
  else return false;
  return true;
}
window.addEventListener('keydown', e => { if (keyNav(e)) e.preventDefault(); }, true);
$('keysbtn').onclick = () => $('keys').style.display = 'flex'; $('keysclose').onclick = () => $('keys').style.display = 'none';

// ---------- Survey and sharing ----------
const svAns = {};
document.querySelectorAll('#survey .q').forEach(q => {
  const opts = q.dataset.opts ? q.dataset.opts.split('|') : ['1', '2', '3', '4', '5'], row = document.createElement('div'); row.className = 'row';
  opts.forEach(o => { const bt = document.createElement('button'); bt.textContent = o; bt.onclick = () => { svAns[q.dataset.q] = o; row.querySelectorAll('button').forEach(y => y.classList.toggle('on', y === bt)); }; row.appendChild(bt); });
  q.appendChild(row);
});
async function sendText(text, note, ok1) {
  let ok = false;
  try { if (navigator.share && view.touch) { await navigator.share({ text }); ok = true; } } catch (e) {}
  if (!ok) try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {}
  $(note).textContent = ok ? ok1 : 'Could not copy automatically. Select the text in the box and copy it.';
  return ok;
}
$('svsend').onclick = async () => {
  const Q = [...document.querySelectorAll('#survey .q')].map(q => `${q.firstChild.textContent.trim()} ${svAns[q.dataset.q] || '(no answer)'}`);
  const b = player, text = `Two-Handed survey (${VERSION})\n\n${Q.join('\n')}\nIdeas: ${$('svidea').value.trim() || '(none)'}\n\n--\nRace: ${race.title} Boat: ${rig.name}, crew of ${watch.size}. ${b.done ? 'Finished in ' + hms(b.finishT - sim.start) : 'Sailed ' + hms(sim.t - sim.start)}, ${b.log.toFixed(0)} nm. Realism ${realOn() ? 'full' : 'relaxed'}. Screen ${innerWidth}×${innerHeight}${view.touch ? ', touch' : ''}.`;
  const ok = await sendText(text, 'svnote', 'Copied. Paste it into a message to whoever sent you the link. Thank you.');
  if (!ok) { $('svidea').value = text; $('svidea').select(); }
};
document.querySelectorAll('.sharebtn').forEach(x => x.onclick = async () => {
  const url = 'https://rossfarrow83.github.io/two-handed-play/', text = 'Two-Handed: an offshore racing simulator for crews of two, on real charts with real wind and tide. ' + url;
  try { if (navigator.share) { await navigator.share({ title: 'Two-Handed', text, url }); return; } } catch (e) { return; }
  try { await navigator.clipboard.writeText(text); say('Link to the game copied: paste it to a friend.'); } catch (e) { say('Share this link: ' + url); }
});
function surveyOpen(only) { $('resmain').style.display = only ? 'none' : ''; $('again').style.display = only ? 'none' : ''; $('result').style.display = 'flex'; if (only && sim.speed) setSpeed(0); }
$('survopen').onclick = () => surveyOpen(true);
$('resclose').onclick = () => $('result').style.display = 'none';

// ---------- Welcome and feedback ----------
$('ver').textContent = VERSION + '.';
$('about').onclick = () => { $('welcome').style.display = 'flex'; if (sim.speed) setSpeed(0); };
$('wclose').onclick = () => $('welcome').style.display = 'none';
document.querySelectorAll('#welcome [data-go]').forEach(x => x.onclick = () => { $('welcome').style.display = 'none'; if (x.dataset.go !== 'first' && $('wxmode').value === 'past') $('wxmode').value = 'live'; setRace(x.dataset.go); });
$('fbsend').onclick = async () => {
  const note = $('fbtext').value.trim(), b = player;
  const text = `Two-Handed feedback (${VERSION})\n\n${note || '(no note written)'}\n\n--\nRace: ${race.title} Weather: ${$('wxmode').selectedOptions[0].textContent.split(':')[0]}. Realism: ${realOn() ? 'full' : 'relaxed'}. Boat: ${rig.name}, crew of ${watch.size}.\nElapsed ${hms(sim.t - sim.start)}, sailed ${b.log.toFixed(0)} nm, ${b.nTack} tacks, ${b.nGybe} gybes${b.done ? ', finished' : ''}. View: ${viewMode}. Screen ${innerWidth}×${innerHeight}${view.touch ? ', touch' : ''}.`;
  let ok = false;
  try { if (navigator.share && view.touch) { await navigator.share({ text }); ok = true; } } catch (e) {}
  if (!ok) try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {}
  if (!ok) { $('fbtext').value = text; $('fbtext').select(); }
  $('fbnote').textContent = ok ? 'Copied. Paste it into a message to whoever sent you the link. Thank you.' : 'Could not copy automatically: the full text is in the box above. Select it, copy it and send it on.';
};

// ---------- Loop ----------
let last = performance.now();
function frame(now) {
  const real = Math.min(0.5, (now - last) / 1000); last = now;
  let simDt = real * sim.speed;
  const cap = sim.speed > 1800 ? 120 : 20;
  while (simDt > 0) { const d = Math.min(cap, simDt); stepAll(d); simDt -= d; }
  draw(); hud(); plotTick(now); if (!(frame.n = (frame.n || 0) + 1) || frame.n % 3 === 0) wheelDraw();
  if (viewMode !== 'chart' && window.Deck && Deck.ready) {
    const b = player, hr = (new Date(sim.t).getUTCHours() + new Date(sim.t).getUTCMinutes() / 60 + b.lon / 15 + 24) % 24;
    let rv = null, near = null, nd = 1e9;
    for (const f of fleet) { if (f.r.ai) continue; const s = fleetState(f), d = distNm(b, s); if (d < nd) { nd = d; near = { g: s, r: f.r }; } }
    if (!near && ghostRoute) near = { g: along(ghostRoute, sim.t), r: rig };
    if (near) {
      Deck.setRival(near.r);
      const g = near.g, w = windAt(g.lat, g.lon, sim.t), c = currentAt(g.lat, g.lon, sim.t), au = w.u - c.u, av = w.v - c.v;
      const gtws = Math.hypot(au, av), gtwa = norm180(norm360(Math.atan2(-au, -av) * R2D) - g.hdg);
      rv = { e: (g.lon - b.lon) * 111320 * Math.cos(b.lat * D2R), n: (g.lat - b.lat) * 110540, hdg: g.hdg, twa: gtwa, tws: gtws, sail: bestSail(gtws, gtwa) };
    }
    Deck.update({ tws: b.tws, twa: b.twa, bsp: b.bsp, hdg: b.hdg, twd: b.twd, wave: waveAt(b.lat, b.lon, sim.t), sail: b.sail, hour: hr, lat: b.lat, lon: b.lon, rival: rv }, real);
  }
  requestAnimationFrame(frame);
}
window.TH = { hud, sysHud, navHud, pwr, repairSail, reefNeed, segClear, fc, fcGet, fcWindAt, nav, plan, planRoute, planAdd, realOn, get myRoute() { return myRoute; }, fastSpeed, speedTable, setMode, routeMe, get camp() { return camp; }, MODS, FLEET, RACES, setRace, polar, bestSpeed, distNm, get race() { return race; }, get fleet() { return fleet; }, setView, get rig() { return rig; }, get crew() { return crew; }, watch, crewState, get player() { return player; }, get sim() { return sim; }, get ghostRoute() { return ghostRoute; }, get myRoute() { return myRoute; }, WX, depthAt, stepAll, windAt, currentAt, routeVia, legsFrom, map };
sim = { t: Date.now(), start: Date.now(), speed: 0 }; player = newBoat(); crew = newCrew(); buildCrewBox(); applyWatch();
setTcc(); resize(); setFollow(true); say('Loading weather…');
requestAnimationFrame(t => { last = t; frame(t); });
let seen = true; try { seen = !!localStorage.getItem('th_seen'); localStorage.setItem('th_seen', '1'); } catch (e) {}
showTab('helm', true); setView('chart'); setRace(seen ? race.id : 'first'); if (!seen) $('welcome').style.display = 'flex';
})();

// Phone: the ▤ button swaps the control panel between small and large.
document.getElementById('pt').onclick = () => { document.getElementById('app').classList.toggle('big'); setTimeout(() => { window.TH.map.invalidateSize(); window.dispatchEvent(new Event('resize')); }, 60); };
