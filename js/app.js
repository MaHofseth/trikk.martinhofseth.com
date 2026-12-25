(() => {
"use strict";
const N = window.NETWORK, B = window.BASEMAP, Y0 = 1875, Y1 = 2026;
const $ = s => document.querySelector(s), SVG = "http://www.w3.org/2000/svg";
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k != null)); return e; };
const sv = (tag, attrs = {}, ...kids) => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
const yr = d => d ? +String(d).slice(0, 4) : null;
const calm = matchMedia("(prefers-reduced-motion:reduce)"), narrow = matchMedia("(max-width:820px)");
const T = I18N.t, X = window.TEXT, MODE = T.mode, VERB = T.verb;
const fmtDate = d => { const [y, m, dd] = String(d).split("-"); return (dd ? T.day(+dd) : "") + (m ? T.months[m - 1] + " " : "") + y; };
const word = v => X.words[v] ?? v;

/* ---------- texts: the network file has no language, js/text.*.js holds the words by id ---------- */
for (const s of N.segments) { const t = X.segments[s.id]; s.name = t.name; s.line = t.line; s.ends = t.ends; s.op = s.op.map((d, i) => [d, t.op[i]]); s.sus = s.sus.map(([a, b, yard], i) => [a, b, t.why[i], yard]); }
for (const e of N.events) [e.title, e.text] = X.events[e.id];
N.eras = N.eras.map((from, i) => ({ from, name: X.eras[i][0], text: X.eras[i][1] }));

/* Set to true to show track that closed in earlier years as dotted lines, on the map and in the legend. The data is always there. */
const SHOW_CLOSED_EARLIER = false;

/* ---------- model ---------- */
const segs = N.segments, byId = Object.fromEntries(segs.map(s => [s.id, s]));
for (const s of segs) { s.p = []; for (let i = 0; i < s.pts.length; i += 2) s.p.push([s.pts[i], s.pts[i + 1]]); s.yo = yr(s.open); s.yc = yr(s.close); s.ye = yr(s.elec); }
const eventsBy = {}; for (const e of N.events) (eventsBy[e.y] ||= []).push(e);
const modeAt = (s, y) => { let m = s.modes[0][1]; for (const [d, k] of s.modes) if (yr(d) <= y) m = k; return m; };
function stateAt(s, y) {
  const live = s.yo <= y && (s.yc === null || s.yc > y);
  const off = (a, b, k) => yr(a) <= k && (!b || yr(b) > k), was = s.yo < y && s.sus.some(([a, b]) => off(a, b, y - 1));
  const sure = !(s.depot === 3 && s.conf === "low");   // a loop first seen on a map is not an opening that year
  const mode = modeAt(s, y), run = live && (s.co[s.op.findLastIndex(([d]) => yr(d) <= y)] || null);
  return { live, elec: live && s.ye === y && s.yo < y, stopped: live && !was && s.sus.some(([a, b]) => yr(a) === y && off(a, b, y)), back: live && was && !s.sus.some(([a, b]) => off(a, b, y)), isNew: sure && s.yo === y, gone: sure && s.yc === y, past: SHOW_CLOSED_EARLIER && s.yc !== null && s.yc < y + !sure, mode,
    co: !live ? null : mode === "suburban" ? (y >= 1975 ? "all" : run || "os") : y < 1924 ? run : null,   // street trams were one company from 1924; "os" is Oslo Sporveier, and "all" is the years when it ran every light rail line
    conv: s.yo < y && s.modes.slice(1).some(([d, , quiet]) => !quiet && yr(d) === y), horse: live && s.ye !== null && s.ye > y,
    susp: live && s.sus.some(([a, b]) => off(a, b, y)), yard: live && s.sus.some(([a, b, , d]) => d && off(a, b, y)) };   // yard: no passengers, but still the way to a depot
}
const perYear = []; for (let y = Y0; y <= Y1; y++) {
  const r = { y, up: 0, down: 0, tram: 0, suburban: 0, metro: 0 };
  for (const s of segs) { if (s.depot) continue; const t = stateAt(s, y); if (t.live && !t.susp) r[t.mode] += s.len; if ((t.isNew && !t.stopped && !t.gone) || t.back) r.up += s.len; if (t.gone && !t.isNew || t.stopped) r.down += s.len; }
  perYear.push(r);
}
const at = y => perYear[y - Y0];
const changeYears = perYear.filter(r => r.up || r.down || (eventsBy[r.y] || []).some(e => e.segs.length || e.imp >= 2)).map(r => r.y);
const km = m => { const k = m / 1000; return k === 0 ? "0" : k < 10 ? k.toFixed(1).replace(".", T.decimal) : Math.round(k).toString(); };

/* ---------- view ---------- */
const map = $("#map"), canvas = $("#base"), ctx = canvas.getContext("2d"), world = $("#world"), over = $("#over"), callouts = $("#callouts");
const view = { x: 0, y: 0, s: .05 }; let W = 0, H = 0, follow = true, year = Y0, anim = 0, focusIds = null, line = null;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
let marks = { arrows: [], pins: [], swaps: [], ends: [] }, C = {}; const readColors = () => { for (const k of ["land","block","water","wood","park","road","road2","rail","place"]) C[k] = css("--" + k); };
const P = {}; for (const k of ["sea","lakes","wood","park","river"]) P[k] = new Path2D(B[k]);
/* Dated parts of the background: [from, path], railways [from, to, path], and water that has since been filled in [until, path]. 0 = there before 1875. */
const past = window.HISTORY, H0 = {}; for (const k of ["blocks","streets","roadMinor","roadMajor","rail","sea"]) H0[k] = past[k].map(r => ({ a: r[0], b: r.length > 2 ? r[1] : null, p: new Path2D(r.at(-1)) }));
const then = k => H0[k].filter(r => k === "sea" ? year < r.a : r.a <= year && (r.b === null || year < r.b));
const [bx0, by0, bx1, by1] = B.box;
const toScreen = (x, y) => [(x - view.x) * view.s + W / 2, (y - view.y) * view.s + H / 2];
const toWorld = (px, py) => [(px - W / 2) / view.s + view.x, (py - H / 2) / view.s + view.y];
const minS = () => Math.max(W / (bx1 - bx0), H / (by1 - by0));
function clampView() {
  view.s = Math.min(1.1, Math.max(minS(), view.s));
  const hw = W / 2 / view.s, hh = H / 2 / view.s;
  view.x = Math.min(bx1 - hw, Math.max(bx0 + hw, view.x)); view.y = Math.min(by1 - hh, Math.max(by0 + hh, view.y));
}
/* The scanned maps themselves, used as background until 1969: [first year, file, x0, y0, x1, y1]. */
const SCANS = [[0, "1881", -4000, -4300, 3600, 3100], [1896, "1913", -5800, -8400, 9400, 3700], [1932, "1932", -5800, -8400, 9400, 3700], [1949, "1949", -5800, -8400, 9400, 3700], [1970, null]];
const scanOf = y => SCANS.findLast(s => s[0] <= y), sheets = {};
/* Every sheet is recoloured beforehand in the colours of the website (tools/background/recolor.py). */
function sheet(name) {
  const q = sheets[name] ||= new Image();
  if (!q.src) { q.onload = () => { q.ok = true; repaint(); }; q.src = `maps/${name}.webp${I18N.v}`; }
  return q.ok ? q : null;
}
const backgroundText = () => T.background(scanOf(year)[1] || past.maps.findLast(m => m[0] <= year)[1]);
function drawBase() {
  const dpr = Math.min(2, devicePixelRatio || 1), s = view.s, px = 1 / s;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = C.land; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (W / 2 - view.x * s), dpr * (H / 2 - view.y * s));
  ctx.lineJoin = ctx.lineCap = "round";
  const fill = (k, c) => { ctx.fillStyle = c; ctx.fill(P[k], "evenodd"); }, line = (k, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w * px; for (const r of P[k] ? [{ p: P[k] }] : then(k)) ctx.stroke(r.p); };
  const fillThen = (k, c) => { ctx.fillStyle = c; for (const r of then(k)) ctx.fill(r.p, "evenodd"); };
  fill("wood", C.wood); fill("park", C.park); fillThen("blocks", C.block); fill("sea", C.water); fill("lakes", C.water); fillThen("sea", C.water); line("river", C.water, Math.max(1.4, 9 * s * 1.6));
  if (s > .1) line("streets", C.road, Math.max(.6, Math.min(3, 5 * s)));   // from 1970; before that the old maps show the streets themselves
  line("roadMinor", C.road, Math.max(.7, Math.min(4, 10 * s))); line("roadMajor", C.road, Math.max(1, Math.min(4, 12 * s))); line("rail", C.rail, .8);
  const fade = Math.min(1, (s - .07) / .06), m = fade > 0 && scanOf(year), im = m && m[1] && sheet(m[1]); if (im) { ctx.globalAlpha = fade; ctx.imageSmoothingQuality = "high"; ctx.drawImage(im, m[2], m[3], m[4] - m[2], m[5] - m[3]); ctx.globalAlpha = 1; }
  drawPlaces(dpr);
}
function drawPlaces(dpr) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  const used = labelBoxes.map(b => [b[0] + b[2] / 2, b[1] + b[3] / 2, b[2] / 2]).concat([[W - 180, H - 12, 185]]), names = new Set(marks.ends.map(q => q.n)), pts = netPts();
  for (const p of N.places) {
    if (names.has(p.n) || year < p.from || year > p.to) continue;
    if (view.s < p.s || (view.s > .12 && year < 1970)) continue;
    let [x, y] = toScreen(p.x, p.y); if (x < -60 || y < -20 || x > W + 60 || y > H + 20) continue;
    ctx.font = `${p.w ? "italic " : ""}500 ${p.r === 1 ? 14 : 12.5}px ${css("--txt")}`;
    const w = ctx.measureText(p.n).width / 2 + 7;
    const taken = (a, b) => used.some(u => Math.abs(u[0] - a) < u[2] + w && Math.abs(u[1] - b) < 17);
    if (!p.w) { let best = null; for (const [dx, dy] of [[0, 0], [0, -15], [0, 15], [w * .6, 0], [-w * .6, 0], [0, -28], [0, 28], [w * 1.1, 0], [-w * 1.1, 0], [w * 1.7, 0], [-w * 1.7, 0]]) { const n = pts.filter(q => Math.abs(q[0] - x - dx) < w && Math.abs(q[1] - y - dy) < 11).length * 3 + (Math.abs(dx) + Math.abs(dy)) * .05 + (taken(x + dx, y + dy) ? 99 : 0); if (!best || n < best[0]) best = [n, dx, dy]; if (!n) break; } if (best[0] > 12) continue; x += best[1]; y += best[2]; }
    if (taken(x, y)) continue;
    used.push([x, y, w]); ctx.strokeStyle = p.w ? C.water : C.land; ctx.lineWidth = 3; ctx.strokeText(p.n, x, y); ctx.fillStyle = C.place; ctx.fillText(p.n, x, y);
  }
}
/* Screen points along every visible line, at most ~10 px apart, for label placement. */
function netPts() {
  const out = []; for (const s of segs) { if (!s.on) continue; for (let i = 1; i < s.p.length; i++) { const a = toScreen(...s.p[i - 1]), b = toScreen(...s.p[i]), n = Math.min(60, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10)); for (let j = 0; j < n; j++) { const x = a[0] + (b[0] - a[0]) * j / n, y = a[1] + (b[1] - a[1]) * j / n; if (x > -20 && y > -20 && x < W + 20 && y < H + 20) out.push([x, y]); } } } return out;
}
let raf = 0;
function paint() { raf = 0; clampView(); world.setAttribute("transform", `translate(${W / 2 - view.x * view.s} ${H / 2 - view.y * view.s}) scale(${view.s})`); world.style.setProperty("--k", 1 / view.s); drawOver(); drawBase(); }
const repaint = () => { if (!raf) raf = requestAnimationFrame(paint); };

function boundsOf(list) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const s of list) for (const [x, y] of s.p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; }
function fitTarget(b, pad = W < 620 ? .06 : .13, maxS = .42) {
  const w = Math.max(300, b[2] - b[0]), h = Math.max(300, b[3] - b[1]);
  return { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, s: Math.max(minS(), Math.min(maxS, W * (1 - 2 * pad) / w, H * (1 - 2 * pad) / h)) };
}
function flyTo(t, ms = 650) {
  cancelAnimationFrame(anim); if (calm.matches || document.hidden || !ms) { Object.assign(view, t); paint(); layoutCallouts(); return; }
  const a = { ...view }, t0 = performance.now(); callouts.style.opacity = 0;
  const step = now => { const u = Math.min(1, (now - t0) / ms), e = 1 - (1 - u) ** 3; view.s = a.s * (t.s / a.s) ** e; view.x = a.x + (t.x - a.x) * e; view.y = a.y + (t.y - a.y) * e; paint(); if (u < 1) anim = requestAnimationFrame(step); else layoutCallouts(); };
  anim = requestAnimationFrame(step);
}
function followNetwork(force) {
  const shown = segs.filter(s => { const t = stateAt(s, year); return t.live || t.gone; }); if (!shown.length) return false;
  const b = boundsOf(shown), t = fitTarget(b), [ax, ay] = toWorld(0, 0), [cx, cy] = toWorld(W, H);
  const inside = b[0] > ax && b[1] > ay && b[2] < cx && b[3] < cy;
  if (!force && inside && t.s / view.s < 1.3) return false;           // leave the camera alone for small changes
  flyTo(t); return true;
}
function setFollow(v) { follow = v; map.classList.toggle("free", !v); $("#fit").setAttribute("aria-pressed", v); }

/* ---------- network layer ---------- */
/* Separate layers, so a casing never cuts into a neighbouring line at a junction. The metro covers the light rail where they share track, and trams go on top: they run in the street above the tunnels. Depot tracks and loops go below all of them. */
const under = sv("g"), side = sv("g"), lines = sv("g"), cores = sv("g"), metro = sv("g"), metroCores = sv("g"), street = sv("g"), route = sv("g", { id: "route" }); world.append(under, side, lines, cores, metro, metroCores, street, route);
for (const s of [...segs].sort((a, b) => b.len - a.len)) {
  const d = "M" + s.p.map(p => p.join(" ")).join("L");
  s.g = sv("g", { class: "seg", "data-id": s.id });
  s.halo = sv("path", { d, class: "halo", pathLength: 1 });
  s.u = sv("g", { class: "seg" }, sv("path", { d, class: "hi" }), s.halo, sv("path", { d, class: "case" }));
  s.g.append(sv("path", { d, class: "main" })); s.c = sv("g", { class: "seg" }, sv("path", { d, class: "core" }));
  under.append(s.u); lines.append(s.g); cores.append(s.c);
}
const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
const segDist2 = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return (x - a[0] - u * dx) ** 2 + (y - a[1] - u * dy) ** 2; };
const near = (p, list, r = 70) => list.some(s => { for (let i = 1; i < s.p.length; i++) if (segDist2(p[0], p[1], s.p[i - 1], s.p[i]) < r * r) return true; return false; });
/* Arrows are only for new track that was used in one direction. They point the way the trams ran. */
const oneWayNew = y => segs.filter(s => s.yo === y && s.way && stateAt(s, y).live).map(s => ({ s, dir: s.way.find(([, a, b]) => yr(a) <= y && (!b || yr(b) > y))?.[0] })).filter(a => a.dir);
function drawNetwork() {
  const st = new Map(segs.map(s => [s, stateAt(s, year)])), before = segs.filter(s => { const t = stateAt(s, year - 1); return t.live; });
  for (const [s, t] of st) {
    s.on = t.live || t.gone; const cls = ["seg"];
    if (t.live) { cls.push("live", t.mode); if (t.isNew) cls.push("new"); if (t.conv || t.elec || t.back) cls.push("conv"); if (t.stopped) cls.push("stopped"); if (t.co) cls.push(t.co); if (t.horse) cls.push("horse"); if (t.susp && !t.yard) cls.push("susp"); if (s.depot || t.yard) cls.push(s.depot === 3 ? "loop" : "depot"); }
    else if (t.gone) cls.push("gone"); else if (t.past) cls.push("ghost");
    if (focusIds?.has(s.id)) cls.push("focus");
    for (const g of [s.u, s.g, s.c]) g.setAttribute("class", cls.join(" "));
    const red = t.live && t.mode === "metro", layer = t.live && (s.depot || t.yard) ? side : red ? metro : t.live && t.mode === "tram" ? street : lines, core = red ? metroCores : cores; if (s.g.parentNode !== layer) layer.append(s.g); if (s.c.parentNode !== core) core.append(s.c);
  }
  const live = segs.filter(s => st.get(s).live), added = segs.filter(s => st.get(s).isNew), gone = segs.filter(s => st.get(s).gone);
  marks = { arrows: [], pins: [], swaps: [], ends: termini(live.filter(s => !st.get(s).susp && !s.depot)).concat(live.filter(s => s.depot === 1).map(s => ({ p: s.p.at(-1), n: s.ends[1], s }))) };
  for (const s of oneWayNew(year)) marks.arrows.push(s);
  const list = pinned(year);
  list.forEach(e => { if (e.n) { const p = anchor(e); marks.pins.push({ e, x: p[0], y: p[1] }); } });
  for (const e of list) { const o = e.segs.map(i => byId[i]).filter(Boolean), a = o.filter(s => s.yc === year), b = o.filter(s => s.yo === year); if (e.type === "reroute" && a.length && b.length) marks.swaps.push([mid(a), mid(b)]); }
  if (line) drawRoute();
  if (year === lastDrawn) return; lastDrawn = year;
  for (const s of added) { s.halo.classList.remove("go"); void s.halo.getBoundingClientRect(); s.halo.setAttribute("stroke-dasharray", 1); s.halo.classList.add("go"); }
}
let lastDrawn = null;
/* ---------- one line's route ---------- */
/* Routes come from the build (tools/routes.py) as pieces of stretches: [stretch, 1 or -1] is all of it, [stretch, from, to] a part, in metres from its first point. */
function part([i, a, b]) {
  const s = segs[i]; if (b === undefined) return { s, p: a > 0 ? s.p : [...s.p].reverse() };
  const lo = Math.min(a, b), hi = Math.max(a, b), out = []; let run = 0;
  for (let j = 1; j < s.p.length; j++) { const u = s.p[j - 1], v = s.p[j], d = Math.sqrt(dist2(u, v)), on = m => { const f = Math.max(0, Math.min(1, (m - run) / (d || 1))); return [u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f]; }; if (run + d >= lo && run <= hi) { if (!out.length) out.push(on(lo)); out.push(on(hi)); } run += d; }
  return { s, p: a < b ? out : out.reverse() };
}
/* Track that has closed since an older list was made is left out. */
const still = s => { const t = stateAt(s, year); return line.y === year || (t.live && !t.susp); };
const routeParts = () => [...line.r.o, ...(line.r.b || [])].map(part).filter(q => still(q.s));
function drawRoute() {
  const groups = [sv("g"), sv("g"), sv("g")], out = line.r.o.map(part), end = (q, p, n) => q.filter(x => still(x.s)).map(x => ({ p, n: word(n), s: { len: 1e6 } }));
  for (const { s, p } of routeParts()) { const t = stateAt(s, year), d = "M" + p.map(q => q.join(" ")).join("L"); ["case", "main", "core"].forEach((k, i) => groups[i].append(sv("g", { class: ["seg live", t.mode, t.co, t.horse && "horse"].filter(Boolean).join(" ") }, sv("path", { d, class: k })))); }
  route.replaceChildren(...groups);
  const ends = [...end([out[0]], out[0].p[0], line.a), ...(line.a === line.b ? [] : end([out.at(-1)], out.at(-1).p.at(-1), line.b))]; marks = { arrows: [], pins: [], swaps: [], ends };
}
const lineName = l => [l.n && (/\d/.test(l.n) ? T.line(l.n) : l.n), `${word(l.a)} – ${word(l.b)}`].filter(Boolean).join(" ");
const sameLine = (l, k) => l && k && l.y === k.y && l.i === k.i;
const listed = (l, i) => ({ y: l.y, i, n: l.l[i][0], m: l.l[i][1], a: l.l[i][2], b: l.l[i][3], r: l.l[i][5] });
const listFor = metro => N.lines.findLast(l => l.y <= year && l.l.some(x => (x[1] === "metro") === metro));
/* The same line in the list for another year: same number and at least one end in common, or both ends if it had no number. */
function lineNow() {
  const l = listFor(line.m === "metro"); if (!l || (line.m === "metro" && !at(year).metro)) return null; if (l.y === line.y) return line;
  const same = l.l.map((_, i) => listed(l, i)).filter(k => k.r && (k.m === "metro") === (line.m === "metro") && k.n === line.n).map(k => [k, [k.a, k.b].filter(q => q === line.a || q === line.b).length]).filter(([k, n]) => n >= (k.n ? 1 : 2)).sort((a, b) => b[1] - a[1]);
  return same[0]?.[0] || null;
}
function setLine(l) {
  const before = !!line; line = l; $("#net").classList.toggle("line", !!l); if (!l) route.replaceChildren();
  const box = $("#picked"), had = box.contains(document.activeElement); box.replaceChildren();
  if (l) box.append(el("button", { title: T.clearLine, onclick: () => pickLine(null) }, el("span", { textContent: lineName(l) + (l.y === year ? "" : ` (${l.y})`) }), el("span", { className: "x", textContent: "×", "aria-hidden": "true" }), el("span", { className: "vh", textContent: T.clearLine })));
  for (const b of document.querySelectorAll(".lines button")) { b.setAttribute("aria-pressed", sameLine(b.line, l)); b.querySelector(".cut").hidden = !(sameLine(b.line, l) && routeParts().length < l.r.o.length + (l.r.b || []).length); }
  if (had && before && !l) document.querySelector(".lines button.last")?.focus({ preventScroll: true });
}
let wasFollowing = true;
/* The whole route in view, below the box with its name. */
function fitLine(parts) { const b = boundsOf(parts), top = $("#picked").offsetHeight + 14, t = fitTarget(b, W < 620 ? .1 : .13, .5); t.s = Math.max(minS(), Math.min(t.s, (H - top) * .84 / Math.max(300, b[3] - b[1]))); t.y -= top / 2 / t.s; return t; }
function pickLine(l) {
  if (l && sameLine(l, line)) l = null; if (!l && !line) return;
  if (l && !line) wasFollowing = follow; sticky = null; document.querySelectorAll(".ev.on").forEach(x => x.classList.remove("on")); setFocus(null); hideTip();
  for (const b of document.querySelectorAll(".lines button")) b.classList.toggle("last", sameLine(b.line, l || line));
  setLine(l); drawNetwork(); placed = []; callouts.replaceChildren();
  if (l) { const q = routeParts(); setFollow(false); if (q.length) flyTo(fitLine(q)); else paint(); if (narrow.matches) map.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" }); }
  else if (wasFollowing) wholeNetwork(); else { paint(); layoutCallouts(); }
}
const pinned = y => eventsBy[y] || [];
function pointAt(s, f) { let want = f * s.p.slice(1).reduce((n, p, i) => n + Math.sqrt(dist2(p, s.p[i])), 0); for (let i = 1; i < s.p.length; i++) { const d = Math.sqrt(dist2(s.p[i], s.p[i - 1])); if (want <= d) { const u = d ? want / d : 0; return [s.p[i - 1][0] + (s.p[i][0] - s.p[i - 1][0]) * u, s.p[i - 1][1] + (s.p[i][1] - s.p[i - 1][1]) * u]; } want -= d; } return s.p.at(-1); }
const mid = list => pointAt(list.reduce((a, b) => b.len > a.len ? b : a), .5);
function anchor(e) { const l = e.segs.map(i => byId[i]).filter(Boolean); const now = l.filter(s => s.yo === year || s.yc === year); return now.length ? mid(now) : l.length && !e.at ? mid(l) : e.at; }
function termini(live) {
  const nodes = []; for (const s of live) {
    let other = null;   // the two ends of a short stretch are never the same place
    for (const [p, n] of [[s.p[0], s.ends[0]], [s.p.at(-1), s.ends[1]]]) { let hit = nodes.filter(q => q !== other && dist2(q.p, p) < 80 * 80).sort((a, b) => dist2(a.p, p) - dist2(b.p, p))[0]; if (hit) hit.c++; else nodes.push(hit = { p, n, c: 0, s }), hit.c = 1; other = hit; }
  }
  return nodes.filter(q => q.c === 1 && !near(q.p, live.filter(s => s !== q.s), 60));
}

/* Screen positions for pins, nudged apart so no two overlap. */
function pinSpots() {
  const q = (notes || narrow.matches ? marks.pins : []).map(p => { const [x, y] = toScreen(p.x, p.y); return { p, x, y }; });
  for (let n = 0; n < 12; n++) { let hit = false; for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) { let dx = q[j].x - q[i].x, dy = q[j].y - q[i].y, d = Math.hypot(dx, dy); if (d >= 22) continue; hit = true; if (d < .5) { dx = Math.cos(j * 2.4); dy = Math.sin(j * 2.4); d = 1; } const m = (22.5 - Math.min(d, 22)) / 2 / d; q[i].x -= dx * m; q[i].y -= dy * m; q[j].x += dx * m; q[j].y += dy * m; } if (!hit) break; }
  return q;
}
/* ---------- overlay: arrows, termini, callouts ---------- */
function arrowPath(x, y, a, r) { const c = Math.cos(a), s = Math.sin(a), q = (u, v) => `${(x + u * c - v * s).toFixed(1)} ${(y + u * s + v * c).toFixed(1)}`; return `M${q(r, 0)}L${q(-r * .75, r * .82)}L${q(-r * .3, 0)}L${q(-r * .75, -r * .82)}Z`; }
function drawOver() {
  over.replaceChildren(); const add = (t, a, txt) => { const e = sv(t, a); if (txt) e.textContent = txt; over.append(e); return e; };
  const style = "fill:var(--open);stroke:var(--land);stroke-width:1.5;paint-order:stroke";
  for (const { s, dir } of marks.arrows) {
    const pts = (dir > 0 ? s.p : [...s.p].reverse()).map(p => toScreen(...p)); let total = 0; for (let i = 1; i < pts.length; i++) total += Math.sqrt(dist2(pts[i], pts[i - 1]));
    if (total < 14) continue;
    const at = []; for (let d = total - 7; d > 12; d -= 74) at.push(d);           // repeat along the line so the direction reads on long stretches
    let run = 0; for (let i = 1; i < pts.length; i++) { const d = Math.sqrt(dist2(pts[i], pts[i - 1])); for (const q of at) if (q > run && q <= run + d) { const u = (q - run) / d; add("path", { d: arrowPath(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u, Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]), q === at[0] ? 10 : 6.5), style }); } run += d; }
  }
  for (const [a, b] of marks.swaps) {
    const [x1, y1] = toScreen(...a), [x2, y2] = toScreen(...b), L = Math.hypot(x2 - x1, y2 - y1); if (L < 26) continue;
    const cx = (x1 + x2) / 2 - (y2 - y1) * .3, cy = (y1 + y2) / 2 + (x2 - x1) * .3; add("path", { d: `M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}`, style: "fill:none;stroke:var(--ink);stroke-width:2;stroke-dasharray:1 5;stroke-linecap:round" });
    add("path", { d: arrowPath(x2, y2, Math.atan2(y2 - cy, x2 - cx), 9), style: "fill:var(--ink);stroke:var(--land);stroke-width:1.5" });
  }
  const spots = pinSpots(), used = [narrow.matches ? [0, H - 22, 215, 22] : [W - 52, 0, 52, 118], ...(folded() ? [[0, 0, $("#panel").offsetWidth + 18, $("#panel").offsetHeight + 18]] : []), ...spots.map(({ x, y }) => [x - 10, y - 10, 20, 20])], clash = b => used.some(u => b[0] < u[0] + u[2] && b[0] + b[2] > u[0] && b[1] < u[1] + u[3] && b[1] + b[3] > u[1]);
  for (const q of marks.ends) { const [x, y] = toScreen(...q.p); used.push([x - 5, y - 5, 10, 10]); }
  const pts = netPts();
  for (const q of [...marks.ends].sort((a, b) => b.s.len - a.s.len)) {
    const [x, y] = toScreen(...q.p); if (x < 0 || y < 0 || x > W || y > H || (q.s.depot && view.s < .16)) continue;
    add("circle", { cx: x, cy: y, r: 3.6, style: "fill:var(--panel);stroke:var(--ink);stroke-width:2" });
    const w = q.n.length * 6.7 + 6; let best = null;
    for (const [bx, by, an, ax, ay] of [[x + 8, y - 8, "start", 9, 4], [x - 8 - w, y - 8, "end", -9, 4], [x - w / 2, y + 7, "middle", 0, 19], [x - w / 2, y - 22, "middle", 0, -10]]) { const b = [bx, by, w, 16]; if (clash(b) || bx < 4 || bx + w > W - 4) continue; const c = pts.filter(p => p[0] > bx && p[0] < bx + w && p[1] > by && p[1] < by + 16).length; if (!best || c < best[0]) best = [c, b, an, ax, ay]; }
    if (!best) continue; used.push(best[1]); add("text", { x: x + best[3], y: y + best[4], "text-anchor": best[2] }, q.n);
  }
  labelBoxes = used;
  for (const c of placed) {
    const { x, y } = spots.find(q => q.p === c.pin) || spots[0], bx = x + c.dx, by = y + c.dy, ex = Math.max(bx, Math.min(bx + c.w, x)), ey = Math.max(by, Math.min(by + c.h, y)), L = Math.hypot(x - ex, y - ey);
    c.box.style.transform = `translate(${bx}px,${by}px)`;
    if (L > 14) { const u = (L - 12) / L, tx = ex + (x - ex) * u, ty = ey + (y - ey) * u, col = c.k === "o" ? "--open" : c.k === "c" ? "--close" : "--ink2"; add("path", { d: `M${ex} ${ey}L${tx} ${ty}`, style: `stroke:var(--land);stroke-width:4.5` }); add("path", { d: `M${ex} ${ey}L${tx} ${ty}`, style: `stroke:var(${col});stroke-width:1.8` }); }
  }
  for (const { p, x, y } of spots) { add("circle", { cx: x, cy: y, r: 9.5, style: `fill:var(${kindVar(p.e)});stroke:var(--land);stroke-width:2` }); add("text", { x, y: y + 4, "text-anchor": "middle", style: "fill:var(--panel);stroke:none;font-size:11.5px;font-weight:700" }, String(p.e.n)); }
}
const kindVar = e => e.kind === "o" ? "--open" : e.kind === "c" ? "--close" : "--ink2";
let placed = [], labelBoxes = [], notes = true;
/* The text boxes can be switched off. The numbered dots stay, as they match the list. */
function showNotes(on, save) {
  notes = on; $("#notes").setAttribute("aria-pressed", on);
  if (save) { layoutCallouts(); try { localStorage.setItem("notes", on ? 1 : 0); } catch { /* storage switched off */ } }
}
function layoutCallouts() {
  callouts.replaceChildren(); placed = []; drawOver(); if (narrow.matches || line || !notes) return; const small = W < 620, max = small ? (H < 360 ? 2 : 3) : 7;
  const spots = pinSpots(), pins = spots.map(({ p, x, y }) => ({ ...p, pin: p, q: [x, y] })).filter(p => p.q[0] > 0 && p.q[1] > 0 && p.q[0] < W && p.q[1] < H).sort((a, b) => b.e.imp - a.e.imp || a.e.n - b.e.n).slice(0, max);
  const pts = netPts();
  const no = [[W - 96, 0, 96, 96], narrow.matches ? [0, H - 22, W, 40] : [0, H - $("#legend").offsetHeight - 20, $("#legend").offsetWidth + 20, 400]], boxes = [], card = $("#panel"); if (folded()) no.push([0, 0, card.offsetWidth + 24, card.offsetHeight + 24]);
  const hit = (a, b, m = 0) => a[0] < b[0] + b[2] + m && a[0] + a[2] + m > b[0] && a[1] < b[1] + b[3] + m && a[1] + a[3] + m > b[1];
  for (const p of pins) {
    const box = el("div", { className: "call " + (p.e.kind || "") }, el("b", { textContent: `${VERB[p.e.type] || T.event} ${fmtDate(p.e.date).replace(/ \d{4}$/, "").replace(/^\d{4}$/, "")}`.trim() }), p.e.title); callouts.append(box);
    const w = box.offsetWidth, h = box.offsetHeight; let best = null;
    for (const r of [34, 60, 95, 140, 195]) for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, cx = p.q[0] + Math.cos(a) * (r + w / 2), cy = p.q[1] + Math.sin(a) * (r + h / 2), b = [cx - w / 2, cy - h / 2, w, h];
      let cost = r * .12; if (b[0] < 8 || b[1] < 8 || b[0] + w > W - 8 || b[1] + h > H - 22) cost += 900;
      for (const n of no) if (hit(b, n)) cost += 500; for (const n of boxes) if (hit(b, n, 8)) cost += 800;
      for (const n of labelBoxes) if (hit(b, n, 2)) cost += 90;
      for (const q of pts) if (q[0] > b[0] - 4 && q[0] < b[0] + w + 4 && q[1] > b[1] - 4 && q[1] < b[1] + h + 4) cost += 1.6;
      if (!best || cost < best.cost) best = { cost, b };
    }
    if (best.cost > 480) { box.remove(); continue; }
    boxes.push(best.b); placed.push({ box, pin: p.pin, dx: best.b[0] - p.q[0], dy: best.b[1] - p.q[1], w, h, k: p.e.kind });
  }
  callouts.style.opacity = 1; drawOver();
}

/* ---------- panel ---------- */
const COLOR = { horse: "--horse", ks: "--ks", kes: "--tram", kks: "--kks" }, EDGE = { hkb: "--hkb", kes: "--tram", eb: "--eb", ak: "--ak", bb: "--bb", os: "--tram", all: "--suburban" };   // light rail is yellow, with the colour of the company round it
const swatch = (m, rail) => { const s = sv("svg", { width: 34, height: 12, viewBox: "0 0 34 12" }), l = (c, w, d) => s.append(sv("path", { d: "M2 6H32", style: `stroke:var(${c});stroke-width:${w};${d ? `stroke-dasharray:${d}` : "stroke-linecap:round"}` }));
  if (m === "tram") l("--tram", 3.4); if (m === "depot") l("--ink2", 1.8); if (rail && m === "all") { l("--suburban", 4.8); return s; } if (rail) { l("--land", 9); l(EDGE[m], 6.4); l("--suburban", 3.2); return s; } if (m === "metro") { l("--metro", 6); l("--panel", 1.5); }
  if (m === "horse") l("--horse", 3.4, "7 4"); else if (COLOR[m]) l(COLOR[m], 3.4); if (m === "gone") l("--close", 3.4, "7 5"); if (m === "ghost") s.append(sv("path", { d: "M2 6H32", style: "stroke:var(--ghost);stroke-width:2;stroke-dasharray:.1 4.4;stroke-linecap:round" })); if (m === "susp") s.append(sv("path", { d: "M3 6H32", style: "stroke:var(--ink2);stroke-width:3;stroke-dasharray:.1 6;stroke-linecap:round" }));
  if (m === "stopped") s.append(sv("path", { d: "M5 6H28", style: "stroke:var(--close);stroke-width:11;opacity:.28;stroke-linecap:round" }));
  if (m === "new") { s.append(sv("path", { d: "M5 6H28", style: "stroke:var(--open);stroke-width:11;opacity:.32;stroke-linecap:round" })); } if (m === "loop") s.append(sv("circle", { cx: 17, cy: 6, r: 4.6, style: "fill:none;stroke:var(--tram);stroke-width:1.8" })); if (m === "way") s.append(sv("path", { d: arrowPath(17, 6, 0, 6), style: "fill:var(--open)" })); return s; };
/* Metres of track per company: street trams before the merger in 1924, and light rail. Horse trams, all run by one company, are counted apart. */
function companies(y, mode) { const c = {}; for (const s of segs) { const t = stateAt(s, y); if (t.live && !t.susp && !s.depot && t.mode === mode && t.co) { const k = t.horse ? "horse" : t.co; c[k] = (c[k] || 0) + s.len; } } return c; }
const lineCompany = (y, n) => y >= 1924 ? "" : y < 1894 ? "horse" : !n || (n >= 4 && n <= 11) ? "ks" : n <= 3 ? "kes" : "joint";   // 1910: Blue took 1–3, Green 4 and up
/* The side panel can be folded away. A small card with the year then stays on the map; on phones there is no side panel to fold. */
const folded = () => !narrow.matches && $("#app").classList.contains("folded");
function fold(on, save) {
  $("#app").classList.toggle("folded", on); const b = $("#fold"), text = on ? T.unfold : T.fold; b.setAttribute("aria-expanded", !on); b.setAttribute("aria-label", text); b.title = text;
  if (save) try { localStorage.setItem("folded", on ? 1 : 0); } catch { /* storage switched off */ }
}
$("#fold").onclick = () => fold(!folded(), true);
function drawPanel() {
  $("#year").textContent = year; $("#year").dataset.word = T.year.toLowerCase(); const era = N.eras.findLast(e => e.from <= year); $("#era-name").textContent = era.name; $("#era-text").textContent = era.text;
  const r = at(year), tot = $("#totals"); tot.replaceChildren();
  for (const m of ["tram", "suburban", "metro"]) {
    if (!r[m]) continue;
    const co = companies(year, m), split = Object.keys(co).length > 1, only = Object.keys(co)[0], horse = only === "horse" && !split;
    tot.append(el("div", { className: split ? "tot head" : "tot" }, split ? el("span") : swatch(horse || m === "suburban" ? only : m, m === "suburban"), horse ? T.horse : MODE[m], el("b", { textContent: km(r[m]) + " km" })));
    if (split) for (const c of m === "tram" ? ["horse", "ks", "kes", "kks"] : Object.keys(EDGE)) if (co[c]) tot.append(el("div", { className: "tot part" }, swatch(c, m === "suburban"), T.company[c][0], el("b", { textContent: km(co[c]) + " km" })));
  }
  tot.append(el("div", { className: "tot sum" }, el("span"), el("span", { textContent: T.route }), el("b", { textContent: km(r.tram + r.suburban + r.metro) + " km" })));
  drawLoops(); drawFacts(); drawLines(); drawCars();
  const list = pinned(year), ol = $("#changes"), q = $("#quiet"); ol.replaceChildren(); q.replaceChildren(); q.hidden = list.length > 0; $("#changes-title").textContent = list.length ? T.changed(year) : T.unchanged(year);
  for (const e of list) {
    const phone = narrow.matches, text = el("p", { textContent: e.text }), body = el("span", {}, el("span", { className: "t", textContent: e.title }), el("div", { className: "d", textContent: `${VERB[e.type] || T.event} · ${fmtDate(e.date)}` }), phone ? null : text);
    const pin = el("span", { className: "pin " + (e.n ? e.kind || "" : "n"), textContent: e.n || "·" }), row = el(e.n || phone ? "button" : "div", { className: "ev" }, pin, body), src = e.src.length ? el("div", { className: "src" }, T.cites, ...e.src.flatMap(([n, u]) => [el("a", { href: u, target: "_blank", rel: "noopener", textContent: word(n) }), " "])) : null;
    if (phone) {   // title and date only; a tap opens the text
      const more = el("div", { className: "more", hidden: list.length > 1 }, text, e.n ? el("button", { className: "jump", textContent: T.show, onclick: () => focusEvent(e, row) }) : null, src), mark = () => row.setAttribute("aria-expanded", !more.hidden);
      row.onclick = () => { more.hidden = !more.hidden; mark(); }; mark(); ol.append(el("li", {}, row, more)); continue;
    }
    if (e.n) { row.title = T.show; row.onclick = () => focusEvent(e, row); row.onpointerenter = () => setFocus(e.segs); row.onpointerleave = () => setFocus(sticky?.segs); }
    ol.append(el("li", {}, row, src));
  }
  if (!list.length) { const p = changeYears.findLast(y => y < year), n = changeYears.find(y => y > year); q.append(el("p", { textContent: T.quiet })); if (p) q.append(el("button", { textContent: `← ${p}`, onclick: () => go(p) })); if (n) q.append(el("button", { textContent: `${n} →`, onclick: () => go(n) })); }
}
function drawFacts() {
  const f = $("#facts"), num = v => v >= 1e6 ? T.million((v / 1e6).toFixed(v < 1e7 ? 1 : 0).replace(".", T.decimal)) : v.toLocaleString(T.locale); f.replaceChildren(); const pop = N.stats.pop[year]; const box = $("#pop"), asOf = N.stats.popAt?.[year], when = asOf ? T.popAt(fmtDate(asOf).replace(/(\p{L}{3})\p{L}* \d{4}$/u, "$1")) : ""; box.hidden = !pop; if (pop) { $("#pop b").textContent = num(pop); $("#pop span").textContent = T.people; $("#pop small").textContent = when; }
  const rows = [[T.byTram, N.stats["tram passengers"][year] && num(N.stats["tram passengers"][year])], [T.byCity, N.stats.city?.[year] && num(N.stats.city[year])], [T.bySuburban, N.stats["suburban railway passengers"][year] && num(N.stats["suburban railway passengers"][year])], [T.byMetro, N.stats["metro passengers"][year] && num(N.stats["metro passengers"][year])]].filter(r => r[1]);
  if (rows.length) f.append(el("h2", { textContent: T.journeys(year) }), el("div", {}, ...rows.map(([k, v]) => el("div", { className: "fact" }, el("span", { textContent: k }), el("b", { textContent: v })))));
  $("#more").hidden = !f.childElementCount;
}
/* Turning loops come and go without an event of their own, and many are only known from maps. Say so in the year it shows. */
function drawLoops() {
  const seen = segs.flatMap(s => X.loops[s.id] ? [[s, s.yo === year && X.loops[s.id][0]], [s, s.yc === year && X.loops[s.id][1]]] : []).filter(([, text]) => text);
  $("#loops").replaceChildren(...seen.map(([s, text]) => el("li", {}, el("button", { title: T.show, onclick: () => { if (line) pickLine(null); setFollow(false); flyTo(fitTarget(boundsOf([s]), .3, .6)); if (narrow.matches) map.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" }); } }, swatch("loop"), el("span", { textContent: text })))));
}
/* Line list: the exact year when known, otherwise the closest earlier list, clearly labelled. */
function drawLines() {
  const f = $("#view-lines"); f.replaceChildren();
  for (const [title, pick] of [[T.tramLines, m => m !== "metro"], [T.metroLines, m => m === "metro"]]) {
    const s = listFor(pick("metro")), hasMetro = at(year).metro > 0; if (!s || (pick("metro") && !hasMetro)) continue;
    const notes = []; if (s.y !== year) notes.push(T.older); if (s.no && !pick("metro")) notes.push(T.noEkeberg);
    f.append(el("h2", { textContent: `${title}, ${s.y}` })); if (notes.length) f.append(el("p", { className: "d", textContent: notes.join(" ") }));
    if (s.l.some(x => pick(x[1]) && x[5])) f.append(el("p", { className: "d", textContent: T.pickLine }));
    f.append(el("ul", { className: "lines" }, ...s.l.map((x, i) => [x, i]).filter(([x]) => pick(x[1])).map(([[n, m, a, b, v, r], i]) => {
      const text = [el("span", { className: "num " + (m === "tram" && lineCompany(s.y, n) || m), textContent: n || "·" }), el("span", {}, `${word(a)} – ${word(b)}`, v ? el("small", { textContent: v.startsWith("(") ? word(v) : T.via + word(v) }) : null, el("small", { className: "cut", hidden: !!r, textContent: r ? T.cutLine : T.noRoute }))];
      if (!r) return el("li", {}, el("div", {}, ...text));
      const row = el("button", { onclick: () => pickLine(row.line) }, ...text); row.line = listed(s, i); row.setAttribute("aria-pressed", false); return el("li", {}, row);
    })));
  }
  if (!f.childElementCount) f.append(el("p", { className: "d", textContent: T.noLines }));
}
/* The company that ran each group of light rail lines, by the last year it did. */
const RAN = { eb: [[1964, "eb"], [1973, "os"]], west: [[1974, "hkb"], [Y1, "all"]], east: [[1923, "kes"], [1970, "bb"], [1973, "os"]] };
const carSwatch = m => { if (!RAN[m]) return swatch(m); const c = RAN[m].find(([y]) => year <= y); return c ? swatch(c[1], true) : swatch("tram"); };
/* Vehicle types in use, grouped by the kind of line they ran on. */
function drawCars() {
  const v = $("#view-cars"), on = N.cars.map((c, i) => ({ ...c, i })).filter(c => c.from <= year && (c.to || Y1) >= year);
  v.replaceChildren(el("p", { className: "dev" }, el("b", { textContent: T.carsDev }), T.carsNote), el("h2", { textContent: T.carsIn(year) }));
  N.carModes.forEach((m, g) => {
    const list = on.filter(c => c.g === g).sort((a, b) => b.from - a.from); if (!list.length) return;
    v.append(el("h3", {}, carSwatch(m), X.carGroups[g].findLast(([y]) => y <= year)[1]), el("ul", { className: "cars" }, ...list.map(c => {
      const [name, text] = X.cars[c.i], tag = c.from === year ? T.carNew : c.to === year && !c.open && year < Y1 ? T.carLast : null;
      const pic = el("div", { className: "pic" }); pic.innerHTML = window.CARS[c.icon];
      return el("li", {}, pic, el("div", { className: "car" }, el("b", { textContent: name }), el("span", { textContent: `${c.from}–${c.open ? "?" : c.to || ""}` }), tag ? el("em", { className: c.from === year ? "o" : "c", textContent: tag }) : null),
        el("p", { textContent: text + (c.open ? " " + T.carKnown(c.to) : "") }), el("div", { className: "src" }, T.cites, ...c.src.flatMap(([n, u]) => [el("a", { href: u, target: "_blank", rel: "noopener", textContent: word(n) }), " "])));
    })));
  });
}
let sticky = null;
function setFocus(ids) { if (line) ids = null; focusIds = ids?.length ? new Set(ids) : null; $("#net").classList.toggle("focus", !!focusIds); for (const s of segs) for (const g of [s.u, s.g, s.c]) g.classList.toggle("focus", !!focusIds?.has(s.id)); }
function focusEvent(e, row) {
  if (line) { setLine(null); setFollow(wasFollowing); drawNetwork(); }
  document.querySelectorAll(".ev.on").forEach(x => x.classList.remove("on")); if (sticky === e) { sticky = null; setFocus(null); followNetwork(true); return; }
  sticky = e; row.classList.add("on"); setFocus(e.segs); setFollow(false); const l = e.segs.map(i => byId[i]).filter(Boolean); flyTo(l.length ? fitTarget(boundsOf(l), .24, .5) : { x: e.at[0], y: e.at[1], s: .3 });
  if (innerWidth <= 820) map.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
}
function buildAll() {
  const v = $("#view-all"); v.append(el("p", { className: "d", textContent: T.allIntro }));
  for (const r of perYear) { const y = r.y; if (!r.up && !r.down && !pinned(y).length) continue; v.append(el("h3", {}, el("button", { textContent: y, onclick: () => { tab("year"); go(y); if (narrow.matches) scrollTo(0, 0); } })), el("div", { className: "k", textContent: `${T.updown(km(r.up), km(r.down))}. ${T.inService(km(r.tram), km(r.suburban), km(r.metro))}` }), el("ul", {}, ...pinned(y).map(e => el("li", {}, el("span", { className: "k " + (e.kind || ""), textContent: VERB[e.type] || T.event }), el("span", { textContent: e.title }))))); }
}
function buildAbout() { const v = $("#view-about"); v.innerHTML = X.about; const t = v.querySelector("#uncertain"); if (t) for (const s of segs.filter(s => s.conf === "low")) t.append(el("tr", {}, el("td", { textContent: s.name }), el("td", { textContent: `${fmtDate(s.open)} – ${s.close ? fmtDate(s.close) : T.today}` }))); }
const TABS = ["year", "lines", "cars", "all", "about"];
function tab(id) { for (const k of TABS) { const on = k === id; $("#tab-" + k).setAttribute("aria-selected", on); $("#tab-" + k).tabIndex = on ? 0 : -1; $("#view-" + k).hidden = !on; } $("#app").classList.toggle("reading", id === "all" || id === "about"); }   // these two are about all years: phones hide the map and the timeline
for (const k of TABS) $("#tab-" + k).onclick = () => tab(k);
$(".tabs").onkeydown = e => { const o = TABS, i = o.findIndex(k => $("#tab-" + k) === document.activeElement), n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (i < 0 || !n) return; const k = o[(i + n + o.length) % o.length]; tab(k); $("#tab-" + k).focus(); e.stopPropagation(); };
/* Two groups: what the lines are, and what happened to them. */
function drawLegend() {
  const st = segs.map(s => stateAt(s, year)), L = T.legend, co = companies(year, "tram"), rail = companies(year, "suburban"), running = f => st.some(t => t.live && !t.susp && f(t));
  const row = (m, text, show, small, rail) => show && el("div", { className: "row" }, swatch(m, rail), el("span", { textContent: text }, small ? el("small", { textContent: small }) : null));
  const lines = [...["horse", "ks", "kes", "kks"].map(c => row(c, T.company[c][0], co[c], T.company[c][1])), row("tram", L.tram, running(t => t.mode === "tram" && !t.horse && !t.co)), ...Object.keys(EDGE).map(c => row(c, T.company[c][0], rail[c], T.company[c][1] || L.suburban, true)), row("metro", L.metro, running(t => t.mode === "metro")), row("depot", L.depot, segs.some((s, i) => (s.depot && s.depot !== 3 && st[i].live) || st[i].yard))];
  const changes = [row("new", L.new, st.some(t => t.isNew && t.live || t.conv || t.elec || t.back)), row("way", L.way, oneWayNew(year).length), row("stopped", L.stopped, st.some(t => t.stopped)), row("gone", L.gone, st.some(t => t.gone)), row("susp", L.susp, st.some(t => t.susp && !t.yard)), row("ghost", L.ghost, st.some(t => t.past))];
  $("#legend").replaceChildren(...[lines, changes].map(g => g.filter(Boolean)).filter(g => g.length).map(g => el("div", { className: "grp" }, ...g)));
}

/* ---------- timeline ---------- */
const range = $("#range"), track = $("#track"), bars = $("#bars"); const THUMB = 16;
const tx = y => THUMB / 2 + (y - Y0) / (Y1 - Y0) * (track.clientWidth - THUMB);
function drawBars() {
  if (!track.clientWidth) return; bars.replaceChildren(); const w = track.clientWidth, h = track.clientHeight, area = h - 23, base = Math.round(area * .64), up = base - 1, bw = Math.max(1.5, (w - THUMB) / (Y1 - Y0) - 1.6);
  const scale = Math.min(up / Math.max(...perYear.map(r => r.up)), (area - base - 1) / Math.max(1, ...perYear.map(r => r.down)));
  bars.append(sv("rect", { id: "cursor", x: 0, y: 0, width: 2, height: h - 20, rx: 1, style: "fill:var(--ink)" }), sv("path", { d: `M${THUMB / 2} ${base}H${w - THUMB / 2}`, style: "stroke:var(--line);stroke-width:1" }));
  for (const r of perYear) { const x = tx(r.y) - bw / 2; if (r.up) { const v = Math.max(1.5, r.up * scale); bars.append(sv("rect", { x, y: base - v - .5, width: bw, height: v, rx: Math.min(2, bw / 2), style: "fill:var(--open)" })); } if (r.down) { const v = Math.max(1.5, r.down * scale); bars.append(sv("rect", { x, y: base + .5, width: bw, height: v, rx: Math.min(2, bw / 2), style: "fill:var(--cut)" })); } }
  const step = w < 560 ? 25 : 10; for (let y = 1875; y <= Y1; y++) if (y === 1875 || y === Y1 || (y % step === 0 && y > 1880 + (step === 25 ? 5 : 0) && y < Y1 - (w < 1000 ? 10 : 5))) { const t = sv("text", { x: tx(y), y: h - 5, "text-anchor": y === 1875 ? "start" : y === Y1 ? "end" : "middle" }); t.textContent = y; if (y === 1875) t.setAttribute("x", 0); if (y === Y1) t.setAttribute("x", w); bars.append(t); }
  moveCursor();
}
function moveCursor() { const x = tx(year); $("#cursor")?.setAttribute("x", x - 1); const b = $("#bubble"); b.textContent = year; b.style.left = Math.max(22, Math.min(track.clientWidth - 22, x)) + "px"; const r = b.getBoundingClientRect(); for (const t of bars.querySelectorAll("text")) { const q = t.getBoundingClientRect(); t.style.opacity = q.right > r.left - 3 && q.left < r.right + 3 ? 0 : 1; } range.setAttribute("aria-valuetext", `${year}: ${T.updown(km(at(year).up), km(at(year).down))}`); }
const peek = $("#peek"), hidePeek = () => peek.hidden = true;
track.onpointermove = e => { const r = track.getBoundingClientRect(), x = e.clientX - r.left, y = Math.round(Y0 + (x - THUMB / 2) / (r.width - THUMB) * (Y1 - Y0)); if (e.buttons || y === year || y < Y0 || y > Y1) return hidePeek();   // the chosen year already has its own marker
  peek.textContent = y; peek.style.left = Math.max(12, Math.min(r.width - 12, x)) + "px"; peek.hidden = false; };
track.onpointerdown = track.onpointerleave = hidePeek;

/* ---------- tooltip on lines ---------- */
const tip = $("#tip"); const hideTip = () => tip.hidden = true;
function showTip(x, y, lines) { tip.replaceChildren(...lines.filter(Boolean).map((t, i) => el(i ? "span" : "b", { textContent: t, style: i ? "display:block" : "" }))); tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.transform = `translate(${Math.max(6, Math.min(W - w - 6, x + 14))}px,${Math.max(6, y + 16 + h > H ? y - h - 12 : y + 16)}px)`; }
function pick(px, py) {
  const [x, y] = toWorld(px, py), r = 11 / view.s; let best = null, bd = r * r;
  for (const s of segs) { const t = stateAt(s, year); if (!t.live && !t.gone && !t.past) continue; const rank = t.live || t.gone ? 1 : 1.8;
    for (let i = 1; i < s.p.length; i++) { const d = segDist2(x, y, s.p[i - 1], s.p[i]) * rank; if (d < bd) { bd = d; best = s; } } }
  return best;
}
function hoverLine(e) {
  const m = map.getBoundingClientRect(), px = e.clientX - m.left, py = e.clientY - m.top, s = pick(px, py); if (!s) { hideTip(); return; }
  const t = stateAt(s, year), op = s.op.findLast(([d]) => yr(d) <= year)?.[1], pause = s.sus.find(([a, b]) => yr(a) <= year && (!b || yr(b) >= year));
  showTip(px, py, [s.name, s.depot === 3 ? T.loop : s.depot || t.yard ? T.depot : `${t.horse ? T.horse : MODE[t.mode]}, ${s.line}`, T.opened(fmtDate(s.open)) + (s.close ? T.closed(fmtDate(s.close)) : ""), t.live && op ? T.runBy(op) + (COLOR[t.co] ? ` (${T.company[t.co][0]})` : "") : null, pause ? T.paused(fmtDate(pause[0]), pause[1] ? fmtDate(pause[1]) : T.ongoing, pause[2]) : null, s.conf === "low" ? T.unsure : null]);
}

/* ---------- year changes ---------- */
function go(y, opt = {}) {
  y = Math.max(Y0, Math.min(Y1, Math.round(y))); if (y === year && !opt.force) return; year = y; range.value = y; I18N.keepYear(y); sticky = null; focusIds = null; $("#net").classList.remove("focus"); hideTip();
  const keep = line && lineNow(), inList = document.activeElement?.closest(".lines"); if (line && !keep) { setLine(null); setFollow(wasFollowing); } if (keep) line = keep;
  drawNetwork(); drawPanel(); if (keep) { setLine(keep); if (inList) document.querySelector('.lines [aria-pressed="true"]')?.focus({ preventScroll: true }); } drawLegend(); moveCursor(); $("#bg").textContent = backgroundText(); for (const k of ["year", "cars"]) $("#view-" + k).scrollTop = 0; placed = []; callouts.replaceChildren();
  if (!(follow && followNetwork(opt.force))) { paint(); clearTimeout(go.t); go.t = setTimeout(layoutCallouts, opt.drag ? 160 : 0); }
  clearTimeout(go.h); go.h = setTimeout(() => history.replaceState(null, "", "#" + y), 250);
}
range.oninput = () => { go(+range.value, { drag: true }); };
addEventListener("keydown", e => { if (e.key === "Escape" && line && !e.target.closest?.("dialog")) { pickLine(null); return; } if (e.target.closest?.("input,.tabs,dialog") || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === "ArrowRight") go(year + 1); else if (e.key === "ArrowLeft") go(year - 1); });
addEventListener("hashchange", () => { const y = +location.hash.slice(1); if (y >= Y0 && y <= Y1) go(y); });

/* ---------- pan and zoom ---------- */
const ptr = new Map(); let pinch = 0, settle = 0, moved = false, start = [0, 0], lastTap = 0; const settled = () => { clearTimeout(settle); settle = setTimeout(layoutCallouts, 180); };
function zoomAt(px, py, f) { cancelAnimationFrame(anim); const [x, y] = toWorld(px, py); view.s = Math.min(1.1, Math.max(minS(), view.s * f)); view.x = x - (px - W / 2) / view.s; view.y = y - (py - H / 2) / view.s; setFollow(false); hideTip(); repaint(); settled(); }
map.addEventListener("wheel", e => { e.preventDefault(); const m = map.getBoundingClientRect(); zoomAt(e.clientX - m.left, e.clientY - m.top, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0022))); }, { passive: false });
map.addEventListener("pointerdown", e => { if (e.target.closest("button,a,#legend")) return; map.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); map.classList.add("drag"); pinch = 0; if (ptr.size === 1) { moved = false; start = [e.clientX, e.clientY]; } });
map.addEventListener("pointermove", e => {
  const o = ptr.get(e.pointerId); if (!o) { if (e.pointerType === "mouse" && !e.target.closest("button,a,#legend")) hoverLine(e); else hideTip(); return; }
  if (!moved && ptr.size === 1 && e.pointerType !== "mouse" && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 7) return;   // a finger is never quite still
  moved = true;
  if (ptr.size === 1) { const dx = e.clientX - o[0], dy = e.clientY - o[1]; if (dx || dy) { cancelAnimationFrame(anim); view.x -= dx / view.s; view.y -= dy / view.s; if (Math.abs(dx) + Math.abs(dy) > 1) setFollow(false); hideTip(); repaint(); settled(); } ptr.set(e.pointerId, [e.clientX, e.clientY]); }
  else { ptr.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = map.getBoundingClientRect(); if (pinch) zoomAt((a[0] + b[0]) / 2 - m.left, (a[1] + b[1]) / 2 - m.top, d / pinch); pinch = d; }
});
const wholeNetwork = () => { hideTip(); setFollow(true); wasFollowing = true; followNetwork(true); };
const drop = e => { const tap = e.type === "pointerup" && e.pointerType !== "mouse" && ptr.size === 1 && !moved; ptr.delete(e.pointerId); pinch = 0; if (!ptr.size) map.classList.remove("drag");
  if (tap) { const twice = e.timeStamp - lastTap < 320; lastTap = twice ? 0 : e.timeStamp; if (twice) wholeNetwork(); else hoverLine(e); }
  else if (moved && !ptr.size && !follow && narrow.matches && view.s <= fitTarget(boundsOf(segs.filter(s => { const t = stateAt(s, year); return t.live || t.gone; }))).s * 1.05) wholeNetwork();   // phones have no buttons: zooming all the way out shows the whole network again
};
map.addEventListener("pointerup", drop); map.addEventListener("pointercancel", drop); map.addEventListener("pointerleave", () => hideTip());
$("#zin").onclick = () => zoomAt(W / 2, H / 2, 1.5); $("#zout").onclick = () => zoomAt(W / 2, H / 2, 1 / 1.5); $("#fit").onclick = wholeNetwork; $("#notes").onclick = () => showNotes(!notes, true);

/* ---------- start ---------- */
new ResizeObserver(() => { const w = map.clientWidth, h = map.clientHeight; if (!w || !h || w === W && h === H) return; W = w; H = h; if (follow) { Object.assign(view, fitTarget(boundsOf(segs.filter(s => { const t = stateAt(s, year); return t.live || t.gone; })))); } paint(); layoutCallouts(); }).observe(map);
new ResizeObserver(drawBars).observe(track);
try { fold(localStorage.getItem("folded") === "1"); showNotes(localStorage.getItem("notes") !== "0"); } catch { fold(false); showNotes(true); }
readColors(); buildAll(); buildAbout(); W = map.clientWidth; H = map.clientHeight;
const arrange = () => { (narrow.matches ? $("#key") : map).append($("#legend")); if (narrow.matches) $("#key").append($("#barkey")); else $("#time").prepend($("#barkey")); $("#more").open = !narrow.matches; };   // on phones the legend and the figures are folded away
narrow.addEventListener("change", () => { arrange(); drawPanel(); layoutCallouts(); }); arrange();
const h = +location.hash.slice(1); go(h >= Y0 && h <= Y1 ? h : Y0, { force: true }); drawBars();
window.OSLO = { go, stateAt, segs, perYear, view };
})();
