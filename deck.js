// On-board 3D view. Boats are lofted from a handful of dimensions per design: stylised, not surveyed models.
(() => {
'use strict';
const D2R = Math.PI / 180;
let rival = null, land, landOut, landIn, farSea, landT = 0; const anchor = { lat: 0, lon: 0 };
let renderer, scene, cam, boat, sea, seaPos, sun, sunDisc, hemi, dome, wake, spec, P = {}, clock = 0, dist = 0, dispT = 0, ac = null, au = {};
const look = { yaw: 0, pitch: -0.06, orbit: 0.9, mode: 'helm', camX: 0 };
const st = { heel: 0, pitch: 0, heave: 0 };
let env = { tws: 10, twa: 45, bsp: 6, hdg: 0, twd: 0, wave: 0.5, sail: 'jib', hour: 12 };

// ---------- shape helpers ----------
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const halfBeam = (sp, s) => {
  let b = sp.beam / 2 * Math.pow(Math.min(1, s / sp.maxAt), sp.bowPow);
  if (s > sp.maxAt) b *= 1 - (1 - sp.transom) * Math.pow((s - sp.maxAt) / (1 - sp.maxAt), 2);
  return Math.max(0.03, b);
};
const sheer = (sp, s) => sp.fb * (1 + 0.2 * (1 - s) * (1 - s));
const zAt = (sp, s) => -sp.loa / 2 + s * sp.loa;          // bow at -z, stern at +z
const cockpitAt = sp => sp.cs || 0.68;
const floorY = sp => sp.fb - 0.42;
const std = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.05 }, o || {}));

function grid(nr, nc, mat) {              // a nr x nc sheet of quads whose points can be reset every frame
  const g = new THREE.BufferGeometry(), idx = [];
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(nr * nc * 3), 3));
  for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) { const a = r * nc + c; idx.push(a, a + nc, a + 1, a + 1, a + nc, a + nc + 1); }
  g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.userData = { nr, nc }; m.frustumCulled = false; return m;
}
function setRows(m, rows) {
  const a = m.geometry.attributes.position.array; let k = 0;
  for (const row of rows) for (const p of row) { a[k++] = p[0]; a[k++] = p[1]; a[k++] = p[2]; }
  m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals();
}
function sheet(rows, mat) { const m = grid(rows.length, rows[0].length, mat); setRows(m, rows); return m; }
function fan(center, ring, mat) {
  const pos = [...center], idx = []; ring.forEach(p => pos.push(...p));
  for (let i = 1; i < ring.length; i++) idx.push(0, i, i + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
function cyl(r, h, color) { return new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), std(color, { roughness: 0.45, metalness: 0.3 })); }
function box(w, h, d, color) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(color, { roughness: 0.8 })); }
function line(pts, color) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color })); l.frustumCulled = false; return l; }
function setLine(l, pts) { const a = l.geometry.attributes.position.array; pts.forEach((p, i) => { a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; }); l.geometry.attributes.position.needsUpdate = true; }

// ---------- boat ----------
function hullRing(sp, s) {
  const b = halfBeam(sp, s), sh = sheer(sp, s), z = zAt(sp, s), flat = sp.flat || 0.7;
  const d = sp.hullDraft * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + 0.9 * s)), 0.7), half = [];
  for (let k = 0; k <= 5; k++) { const t = k / 5 * Math.PI / 2; half.push([0.94 * b * Math.pow(Math.sin(t), flat), -d * Math.pow(Math.cos(t), 1.3)]); }
  half.push([0.975 * b, 0.5 * sh], [b, sh]);
  const ring = [];
  for (let k = half.length - 1; k >= 1; k--) ring.push([-half[k][0], half[k][1], z]);
  for (const h of half) ring.push([h[0], h[1], z]);
  return ring;
}
function setBoat(sp) {
  spec = sp; if (!scene) return;
  if (boat) scene.remove(boat); if (rival) scene.remove(rival.g);
  const b = makeBoat(sp); boat = b.g; P = b.P; scene.add(boat); look.camX = 0;
  rival = makeBoat(sp); rival.sp = sp; rival.heel = 0; rival.g.visible = false; scene.add(rival.g);
}
function setRival(sp) {                    // the rival may be a different design
  if (!scene || (rival && rival.sp === sp)) return;
  if (rival) scene.remove(rival.g);
  rival = makeBoat(sp); rival.sp = sp; rival.heel = 0; rival.g.visible = false; scene.add(rival.g);
}
function makeBoat(sp) {
  const boat = new THREE.Group(), P = {};
  const N = 36, cs = cockpitAt(sp), fl = floorY(sp), hullM = std(sp.hull, { roughness: 0.35 }), deckM = std(sp.deck, { roughness: 0.95 });
  // hull, transom, boot stripe
  const rings = []; for (let i = 0; i <= N; i++) rings.push(hullRing(sp, i / N));
  boat.add(sheet(rings, hullM));
  boat.add(fan([0, sp.fb * 0.5, zAt(sp, 1)], rings[N], hullM));
  // foredeck and side decks, cockpit well
  const dk = [], ck = [];
  for (let i = 0; i <= 26; i++) { const s = cs * i / 26, b = halfBeam(sp, s), y = sheer(sp, s), z = zAt(sp, s); dk.push([[-b, y, z], [0, y + 0.05 * b, z], [b, y, z]]); }
  for (let i = 0; i <= 10; i++) { const s = cs + (1 - cs) * i / 10, b = halfBeam(sp, s), y = sheer(sp, s), z = zAt(sp, s), w = Math.max(0.3, b - 0.42); ck.push([[-b, y, z], [-w, y, z], [-w, fl, z], [w, fl, z], [w, y, z], [b, y, z]]); }
  boat.add(sheet(dk, deckM), sheet(ck, deckM));
  const bw = Math.max(0.3, halfBeam(sp, cs) - 0.42), zc = zAt(sp, cs), yc = sheer(sp, cs);
  boat.add(sheet([[[-bw, fl, zc], [bw, fl, zc]], [[-bw, yc, zc], [bw, yc, zc]]], deckM));
  // coachroof
  const r0 = sp.mastAt - 0.07, roof = []; let rh = 0;
  for (let i = 0; i <= 14; i++) {
    const s = r0 + (cs - r0) * i / 14, f = i / 14, w = Math.min(0.56 * halfBeam(sp, s), halfBeam(sp, s) - 0.35), y = sheer(sp, s), z = zAt(sp, s); rh = (sp.roof || 0.42) * Math.min(1, f * 3.5);
    roof.push([[-w, y, z], [-0.84 * w, y + rh * 0.9, z], [0, y + rh, z], [0.84 * w, y + rh * 0.9, z], [w, y, z]]);
  }
  boat.add(sheet(roof, std(sp.deck, { roughness: 0.7 })));
  boat.add(fan([0, yc + rh * 0.5, zc], roof[14], std(sp.deck)));
  const hatch = box(0.62, rh + 0.5, 0.02, 0x15191d); hatch.position.set(0, yc + rh / 2 - 0.2, zc + 0.012); boat.add(hatch);
  for (const sx of [-1, 1]) {                     // windows, winches, tillers
    const rw = roof[9][0][0] * -1, win = box(0.02, rh * 0.42, sp.loa * 0.11, 0x15191d);
    win.position.set(sx * rw * 0.93, sheer(sp, 0.5) + rh * 0.5, zAt(sp, r0 + (cs - r0) * 0.62)); win.rotation.z = sx * 0.35; boat.add(win);
    const w1 = cyl(0.085, 0.17, 0xb8bdc2); w1.position.set(sx * bw * 0.75, yc + rh + 0.08, zc - 0.25); boat.add(w1);
    const s2 = cs + (1 - cs) * 0.45, w2 = cyl(0.1, 0.19, 0xb8bdc2); w2.position.set(sx * (halfBeam(sp, s2) - 0.22), sheer(sp, s2) + 0.1, zAt(sp, s2)); boat.add(w2);
    if (sx < 0) P.winchL = w2.position.clone(); else P.winchR = w2.position.clone();
    const tl = cyl(0.022, sp.loa * 0.13, 0x1b1d20); tl.rotation.x = Math.PI / 2 - 0.1; tl.rotation.z = sx * 0.12;
    tl.position.set(sx * halfBeam(sp, 0.95) * 0.5, fl + 0.62, zAt(sp, 0.93) - sp.loa * 0.05); boat.add(tl);
  }
  // rig
  const mz = zAt(sp, sp.mastAt), dkm = sheer(sp, sp.mastAt), tube = sp.loa * 0.008 + 0.035;
  const mast = cyl(tube, sp.mast, 0x1b1d20); mast.position.set(0, dkm + sp.mast / 2, mz); boat.add(mast);
  for (const f of [0.33, 0.62]) { const sp1 = cyl(0.02, halfBeam(sp, sp.mastAt) * (1.5 - f), 0x1b1d20); sp1.rotation.z = Math.PI / 2; sp1.position.set(0, dkm + sp.mast * f, mz); boat.add(sp1); }
  P.boomG = new THREE.Group(); P.boomG.position.set(0, dkm + (sp.roof || 0.42) + 0.75, mz); boat.add(P.boomG);
  const boom = cyl(tube * 0.9, sp.boom, 0x1b1d20); boom.rotation.x = Math.PI / 2; boom.position.set(0, 0, sp.boom / 2); P.boomG.add(boom);
  if (sp.sprit) { const s = cyl(0.05, sp.sprit + 0.6, 0x1b1d20); s.rotation.x = Math.PI / 2; s.position.set(0, sheer(sp, 0) - 0.06, -sp.loa / 2 - sp.sprit / 2 + 0.3); boat.add(s); }
  P.main = grid(14, 9, std(sp.sail, { roughness: 0.9 })); P.head = grid(12, 8, std(sp.sail, { roughness: 0.9 })); P.kite = grid(14, 12, std(sp.kite, { roughness: 0.85 }));
  boat.add(P.main, P.head, P.kite);
  boat.add(line([[0, sheer(sp, 0), -sp.loa / 2], [0, dkm + sp.mast * 0.9, mz]], 0x222222));
  for (const sx of [-1, 1]) {
    boat.add(line([[sx * halfBeam(sp, 1) * 0.9, sp.fb, sp.loa / 2], [0, dkm + sp.mast, mz]], 0x222222));
    boat.add(line([[sx * halfBeam(sp, sp.mastAt + 0.03), dkm, mz + 0.3], [sx * halfBeam(sp, sp.mastAt) * 0.58, dkm + sp.mast * 0.33, mz], [sx * halfBeam(sp, sp.mastAt) * 0.44, dkm + sp.mast * 0.62, mz], [0, dkm + sp.mast * 0.9, mz]], 0x222222));
    const tops = [];                               // stanchions, lifelines, pulpit
    for (let i = 0; i <= 11; i++) {
      const s = 0.03 + i * 0.087, p = [sx * (halfBeam(sp, s) - 0.04), sheer(sp, s), zAt(sp, s)];
      const c = cyl(0.014, 0.62, 0xc8ccd0); c.position.set(p[0], p[1] + 0.31, p[2]); boat.add(c); tops.push([p[0], p[1] + 0.62, p[2]]);
    }
    boat.add(line(tops, 0xe6e6e6), line(tops.map(p => [p[0], p[1] - 0.3, p[2]]), 0xe6e6e6));
  }
  boat.add(line([[-halfBeam(sp, 0.03), sheer(sp, 0.03) + 0.62, zAt(sp, 0.03)], [0, sheer(sp, 0) + 0.62, zAt(sp, 0) - 0.05], [halfBeam(sp, 0.03), sheer(sp, 0.03) + 0.62, zAt(sp, 0.03)]], 0xe6e6e6));
  P.jibSheet = line([[0, 0, 0], [0, 0, 0]], 0xd32f2f); P.mainSheet = line([[0, 0, 0], [0, 0, 0]], 0xf5f5f5); boat.add(P.jibSheet, P.mainSheet);
  if (sp.foils) for (const sx of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.TorusGeometry(sp.foils, 0.06 + sp.foils * 0.025, 6, 16, Math.PI * 0.55), std(sp.kite, { roughness: 0.4 }));
    f.position.set(sx * (sp.beam / 2 - 0.1), sp.fb * 0.5 - sp.foils * 0.15, zAt(sp, sp.mastAt + 0.04)); f.rotation.y = sx > 0 ? 0 : Math.PI; f.rotation.z = -1.2; boat.add(f);
  }
  // mast instrument display
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 256; P.dispCtx = cv.getContext('2d'); P.dispTex = new THREE.CanvasTexture(cv);
  const k = sp.loa / 10, disp = new THREE.Mesh(new THREE.PlaneGeometry(0.62 * k, 0.5 * k), new THREE.MeshBasicMaterial({ map: P.dispTex }));
  disp.position.set(0, dkm + (sp.roof || 0.42) + 1.35 * k, mz + tube + 0.03); boat.add(disp);
  P.windex = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, dkm + sp.mast + 0.3, mz), 1.4, 0xff3b30, 0.5, 0.3); boat.add(P.windex);
  return { g: boat, P };
}
function drawDisplay() {
  const c = P.dispCtx; c.fillStyle = '#05080a'; c.fillRect(0, 0, 320, 256);
  const rows = [['BSP', env.bsp.toFixed(1)], ['TWA', Math.abs(env.twa).toFixed(0) + '°'], ['TWS', env.tws.toFixed(1)], ['HDG', String(Math.round(env.hdg) % 360).padStart(3, '0')]];
  rows.forEach((r, i) => { const y = i * 64; c.strokeStyle = '#26323a'; c.strokeRect(2, y + 2, 316, 60); c.fillStyle = '#7f95a3'; c.font = 'bold 20px sans-serif'; c.textAlign = 'left'; c.fillText(r[0], 12, y + 28); c.fillStyle = '#eaf6ff'; c.font = 'bold 52px sans-serif'; c.textAlign = 'right'; c.fillText(r[1], 306, y + 52); });
  P.dispTex.needsUpdate = true;
}

// A sail lofted between luff and leech, with camber to leeward, roach and twist.
function loft(m, tack, head, clew, o) {
  const { nr, nc } = m.userData, rows = [], top = o.headAft || head;
  for (let r = 0; r < nr; r++) {
    const v = r / (nr - 1), bulge = 4 * v * (1 - v); let L = lerp3(tack, head, v), E = lerp3(clew, top, v);
    if (o.luff) L = [L[0] + o.luff[0] * bulge, L[1], L[2] + o.luff[2] * bulge];
    const cx = E[0] - L[0], cz = E[2] - L[2], cl = Math.hypot(cx, cz) || 1e-3, nx = o.side * cz / cl, nz = -o.side * cx / cl;
    const ro = (o.roach || 0) * bulge, tw = (o.twist || 0) * v * v;
    E = [E[0] + cx / cl * ro + nx * tw, E[1] + (o.lift || 0) * bulge, E[2] + cz / cl * ro + nz * tw];
    const row = [], depth = o.camber * cl * (0.55 + 0.45 * Math.sin(Math.PI * v));
    for (let c = 0; c < nc; c++) { const u = c / (nc - 1), bel = depth * Math.sin(Math.PI * Math.pow(u, 0.8)); row.push([L[0] + (E[0] - L[0]) * u + nx * bel, L[1] + (E[1] - L[1]) * u, L[2] + (E[2] - L[2]) * u + nz * bel]); }
    rows.push(row);
  }
  setRows(m, rows);
}

function trim(P, sp, twa, sail) {
  const side = twa >= 0 ? -1 : 1, atwa = Math.abs(twa), L = sp.loa;
  // sails
  const ease = Math.max(6, Math.min(86, atwa * 0.5)) * D2R, mz = zAt(sp, sp.mastAt), dkm = sheer(sp, sp.mastAt), bowZ = -L / 2, J = mz - bowZ, by = P.boomG.position.y;
  P.boomG.rotation.y = side * ease;
  const boomEnd = [side * Math.sin(ease) * sp.boom, by + 0.05, mz + Math.cos(ease) * sp.boom], headM = [0, dkm + sp.mast - 0.25, mz + 0.06];
  loft(P.main, [0, by + 0.05, mz + 0.08], headM, boomEnd, { side, camber: 0.1, roach: sp.boom * 0.16, twist: sp.boom * 0.22, headAft: [side * Math.sin(ease * 1.25) * sp.boom * 0.3, headM[1], mz + Math.cos(ease * 1.25) * sp.boom * 0.3] });
  const rot = (T, y, z, a) => [T[0] + side * z * Math.sin(a), T[1] + y, T[2] + z * Math.cos(a)];
  let clew;
  if (sail === 'jib') {
    const T = [0, sheer(sp, 0) + 0.15, bowZ + 0.2]; clew = rot(T, 0.55, J * 1.02, Math.min(ease * 0.8, 40 * D2R));
    loft(P.head, T, [0, dkm + sp.mast * 0.88, mz - 0.12], clew, { side, camber: 0.12, twist: J * 0.1 }); P.head.visible = true; P.kite.visible = false;
  } else {
    const kite = sail === 'a2', T = [0, sheer(sp, 0) + 0.2, bowZ - sp.sprit], a = kite ? Math.max(ease, 55 * D2R) : ease * 0.9, br = kite ? Math.sin(clock * 1.6) * 0.03 : 0;
    clew = rot(T, kite ? 1.7 : 1.0, J * (kite ? 1.7 : 1.5), a);
    loft(P.kite, T, [0, dkm + sp.mast * (kite ? 0.99 : 0.94), mz - 0.15], clew, kite
      ? { side, camber: 0.3 + br, roach: J * 0.35, twist: J * 0.25, lift: 0.4, luff: [side * J * 0.22, 0, -J * 0.3] }
      : { side, camber: 0.16, roach: J * 0.06, twist: J * 0.12 });
    P.kite.material.color.set(kite ? sp.kite : sp.sail); P.kite.visible = true; P.head.visible = false;
  }
  const wl = side < 0 ? P.winchL : P.winchR; setLine(P.jibSheet, [clew, [wl.x, wl.y + 0.1, wl.z]]);
  setLine(P.mainSheet, [boomEnd, [0, floorY(sp) + 0.05, zAt(sp, cockpitAt(sp)) + 0.9]]);
}

// ---------- land ----------
const EG = window.ELEV, EB = EG ? (() => { const t = atob(EG.b64), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; })() : null;
const LR = 137, LC = 49;
function rebuildLand(lat, lon, hazeless) {
  if (!EB) return; anchor.lat = lat; anchor.lon = lon;
  const ci = Math.round((lon - EG.w) / EG.dx), cj = Math.round((EG.n - lat) / EG.dy), mLon = 111320 * Math.cos(lat * D2R), mLat = 110540;
  const rows = [], col = land.geometry.attributes.color.array; let k = 0;
  for (let r = 0; r < LR; r++) {
    const j = cj - (LR >> 1) + r, N = (EG.n - (j + 0.5) * EG.dy - lat) * mLat, row = [];
    for (let c = 0; c < LC; c++) {
      const i = ci - (LC >> 1) + c, E = (EG.w + (i + 0.5) * EG.dx - lon) * mLon;
      const h = (i < 0 || j < 0 || i >= EG.nx || j >= EG.ny) ? 0 : EB[j * EG.nx + i] * 4;
      row.push([E, (h > 0 ? 6 + h * 1.3 : -30) - (E * E + N * N) / 1.274e7, -N]);
      const t = Math.min(1, h / 320), n = ((i * 13 + j * 7) % 9) / 90;
      col[k++] = 0.33 + 0.2 * t + n; col[k++] = 0.45 - 0.08 * t + n; col[k++] = 0.27 + 0.05 * t;
    }
    rows.push(row);
  }
  setRows(land, rows); land.geometry.attributes.color.needsUpdate = true;
}

// ---------- sea, sky, sound ----------
function wave(x, z, t) {
  const b = (env.twd + 180 - env.hdg) * D2R, dx = Math.sin(b), dz = -Math.cos(b), hs = Math.max(0.05, env.wave), chop = 0.02 + env.tws * 0.006;
  const u = x * dx + (z - dist) * dz, v = x * dz - (z - dist) * dx;
  return hs * 0.36 * Math.sin(u * 0.16 - t * 1.25) + hs * 0.2 * Math.sin(u * 0.29 + v * 0.07 - t * 1.7 + 1.3) + chop * Math.sin(u * 0.75 - v * 0.3 - t * 2.7) + chop * 0.6 * Math.sin(v * 0.9 + u * 0.4 - t * 2.2);
}
function sound(on) {
  if (on && !ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const mk = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(ac.destination); s.start(); return g; };
    au.wind = mk('bandpass', 650, 0.5); au.water = mk('lowpass', 320, 0.7);
  }
  if (ac) on ? ac.resume() : ac.suspend();
  return !!on;
}
function init(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true });
  scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x9fc4dd, 500, 30000);
  cam = new THREE.PerspectiveCamera(68, 1, 0.08, 70000); scene.add(cam);
  hemi = new THREE.HemisphereLight(0xdfefff, 0x23405a, 0.9); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff4e0, 1.6); scene.add(sun);
  const dg = new THREE.SphereGeometry(900, 24, 14); dg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(dg.attributes.position.count * 3), 3));
  dome = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, depthTest: false })); dome.renderOrder = -10; scene.add(dome);
  sunDisc = new THREE.Mesh(new THREE.SphereGeometry(22, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1c9, fog: false, depthWrite: false, depthTest: false })); sunDisc.renderOrder = -9; scene.add(sunDisc);
  const g = new THREE.PlaneGeometry(1000, 1000, 120, 120); g.rotateX(-Math.PI / 2);
  sea = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x1f5673, roughness: 0.3, metalness: 0.15, flatShading: true })); seaPos = g.attributes.position; scene.add(sea);
  const fg = new THREE.CircleGeometry(40000, 64); fg.rotateX(-Math.PI / 2);
  farSea = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0x1f5673, roughness: 0.3, metalness: 0.15 })); farSea.position.y = -0.45; scene.add(farSea);
  land = grid(LR, LC, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
  land.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(LR * LC * 3), 3));
  landOut = new THREE.Group(); landIn = new THREE.Group(); landIn.add(land); landOut.add(landIn); scene.add(landOut);
  wake = grid(14, 2, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })); scene.add(wake);
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY];
    if (look.mode === 'outside') { look.orbit -= dx * 0.008; look.pitch = Math.max(-0.2, Math.min(1.2, look.pitch + dy * 0.004)); }
    else { look.yaw += dx * 0.005; look.pitch = Math.max(-1.2, Math.min(1.3, look.pitch + dy * 0.004)); }
  });
  canvas.addEventListener('pointerup', () => drag = null);
  if (spec) setBoat(spec);
  resize();
}
function resize() {
  if (!renderer) return; const c = renderer.domElement, w = c.clientWidth || 2, h = c.clientHeight || 2;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
}
function setMode(m) { look.mode = m; look.yaw = 0; look.pitch = m === 'outside' ? 0.35 : m === 'bow' ? 0.15 : 0.05; }

function update(e, dt) {
  if (!renderer || !boat) return; env = e; clock += dt; dist -= e.bsp * 0.514 * dt;
  const sp = spec, side = e.twa >= 0 ? -1 : 1, atwa = Math.abs(e.twa), L = sp.loa;
  // sky, sun and light by time of day
  const elev = 42 * Math.cos((e.hour - 12.5) / 12 * Math.PI) - 8, day = Math.max(0, Math.min(1, (elev + 6) / 18));
  const hor = new THREE.Color(0x1a2a3d).lerp(new THREE.Color(0xc4dcec), day), zen = new THREE.Color(0x05080f).lerp(new THREE.Color(0x3f86cf), day);
  if (elev > -8 && elev < 10) hor.lerp(new THREE.Color(0xf0a36b), 0.45 * (1 - Math.abs(elev - 1) / 9));
  const dc = dome.geometry.attributes.color, dp = dome.geometry.attributes.position, tmp = new THREE.Color();
  for (let i = 0; i < dc.count; i++) { tmp.copy(hor).lerp(zen, Math.pow(Math.max(0, dp.getY(i) / 900), 0.55)); dc.setXYZ(i, tmp.r, tmp.g, tmp.b); }
  dc.needsUpdate = true; scene.fog.color.copy(hor); scene.background = hor;
  const az = ((e.hour - 12.5) * 15 + 180 - e.hdg) * D2R, el = Math.max(elev, 12) * D2R;
  sun.position.set(Math.sin(az) * Math.cos(el) * 300, Math.sin(el) * 300, -Math.cos(az) * Math.cos(el) * 300);
  sunDisc.position.set(Math.sin(az) * Math.cos(elev * D2R) * 820, Math.sin(elev * D2R) * 820, -Math.cos(az) * Math.cos(elev * D2R) * 820);
  sun.intensity = 0.4 + 1.5 * day; hemi.intensity = 0.45 + 0.55 * day;
  sea.material.color.copy(new THREE.Color(0x0e2a3d).lerp(new THREE.Color(0x1f5f7d), day)); farSea.material.color.copy(sea.material.color);
  // land: rebuilt around the boat every couple of seconds, turned to the boat's heading
  landT -= dt; if (e.lat != null && (landT <= 0 || Math.abs(e.lat - anchor.lat) > 0.05)) { rebuildLand(e.lat, e.lon); landT = 2; }
  if (e.lat != null) { landOut.rotation.y = e.hdg * D2R; landIn.position.set(-(e.lon - anchor.lon) * 111320 * Math.cos(e.lat * D2R), 0, (e.lat - anchor.lat) * 110540); }
  // rival boat
  if (rival) {
    const rv = e.rival; rival.g.visible = !!rv && Math.hypot(rv.e, rv.n) < 25000;
    if (rival.g.visible) {
      const h = e.hdg * D2R, f = rv.e * Math.sin(h) + rv.n * Math.cos(h), sd = rv.e * Math.cos(h) - rv.n * Math.sin(h), rs = rival.sp, rside = rv.twa >= 0 ? -1 : 1, ra = Math.abs(rv.twa);
      const rfa = ra < 70 ? 1 : Math.max(0.2, 1 - (ra - 70) / 105), rh = Math.min(rs.maxHeel, Math.pow(rv.tws / 16, 1.5) * rs.maxHeel * 0.8 * rfa) * D2R * -rside;
      rival.heel += (rh - rival.heel) * Math.min(1, dt * 2);
      rival.g.position.set(sd, wave(sd, -f, clock) * 0.8 - (f * f + sd * sd) / 1.274e7, -f); rival.g.rotation.set(0, -(rv.hdg - e.hdg) * D2R, rival.heel, 'YXZ');
      trim(rival.P, rs, rv.twa, rv.sail);
    }
  }
  // sea and wake
  for (let i = 0; i < seaPos.count; i++) seaPos.setY(i, wave(seaPos.getX(i), seaPos.getZ(i), clock));
  seaPos.needsUpdate = true; sea.geometry.computeVertexNormals();
  const wk = []; for (let i = 0; i < 14; i++) { const z = L / 2 - 0.3 + i * 3.2, w = halfBeam(sp, 1) * 0.7 + i * 0.28; wk.push([[-w, wave(-w, z, clock) + 0.05, z], [w, wave(w, z, clock) + 0.05, z]]); }
  setRows(wake, wk); wake.material.opacity = Math.min(0.38, e.bsp / 32) * (0.5 + 0.5 * day);
  // boat motion
  const fa = atwa < 70 ? 1 : Math.max(0.2, 1 - (atwa - 70) / 105), heelT = Math.min(sp.maxHeel, Math.pow(e.tws / 16, 1.5) * sp.maxHeel * 0.8 * fa) * D2R * -side, k = Math.min(1, dt * 2.5);
  st.heel += (heelT + (wave(1.5, 0, clock) - wave(-1.5, 0, clock)) / 3 * 0.6 - st.heel) * k;
  st.pitch += ((wave(0, L / 2, clock) - wave(0, -L / 2, clock)) / L * 0.8 - st.pitch) * k;
  st.heave += (wave(0, 0, clock) * 0.8 - st.heave) * k;
  boat.rotation.set(st.pitch, 0, st.heel); boat.position.y = st.heave;
  trim(P, sp, e.twa, e.sail);
  const wb = (e.twd + 180 - e.hdg) * D2R; P.windex.setDirection(new THREE.Vector3(Math.sin(wb), 0, -Math.cos(wb)).normalize());
  dispT -= dt; if (dispT <= 0) { drawDisplay(); dispT = 0.25; }
  if (ac && ac.state === 'running') { au.wind.gain.setTargetAtTime(Math.min(0.5, Math.pow(e.tws / 30, 2) * 0.7 + 0.01), ac.currentTime, 0.4); au.water.gain.setTargetAtTime(Math.min(0.5, e.bsp / 20 * 0.5), ac.currentTime, 0.4); }
  // camera: crew positions heel and pitch with the boat
  if (look.mode === 'outside') {
    if (cam.parent !== scene) scene.add(cam);
    const r = L * 2.0, h = Math.max(0.04, look.pitch); cam.position.set(Math.sin(look.orbit) * r * Math.cos(h), 1.2 + Math.sin(h) * r, Math.cos(look.orbit) * r * Math.cos(h)); cam.lookAt(0, sp.mast * 0.32, 0);
  } else {
    if (cam.parent !== boat) boat.add(cam);
    const cs = cockpitAt(sp); let p;
    if (look.mode === 'helm') { const s = cs + (1 - cs) * 0.62, tx = -side * (halfBeam(sp, s) - 0.28); look.camX += (tx - look.camX) * Math.min(1, dt * 1.5); p = [look.camX, sheer(sp, s) + 0.82, zAt(sp, s)]; }
    else if (look.mode === 'cockpit') p = [0, floorY(sp) + 1.62, zAt(sp, cs) + 0.55];
    else p = [0, sheer(sp, 0.1) + 1.55, zAt(sp, 0.1)];
    cam.position.set(p[0], p[1], p[2]); cam.rotation.set(0, 0, 0, 'YXZ'); cam.rotation.y = -look.yaw + (look.mode === 'bow' ? Math.PI : 0); cam.rotation.x = -look.pitch + 0.1;
  }
  renderer.render(scene, cam);
}
window.Deck = { init, setBoat, setRival, update, resize, setMode, sound, get ready() { return !!renderer; } };
})();
