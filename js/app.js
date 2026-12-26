(() => {
"use strict";
const N = window.NETWORK, Y0 = 1875, Y1 = 2026;
const $ = s => document.querySelector(s), SVG = "http://www.w3.org/2000/svg";
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k != null)); return e; };
const sv = (tag, attrs = {}, ...kids) => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
const yr = d => d ? +String(d).slice(0, 4) : null;
const calm = matchMedia("(prefers-reduced-motion:reduce)"), narrow = matchMedia("(max-width:820px)"), dark = matchMedia("(prefers-color-scheme:dark)");
const T = I18N.t, X = window.TEXT, MODE = T.mode, VERB = T.verb;
const fmtDate = d => { const [y, m, dd] = String(d).split("-"); return (dd ? T.day(+dd) : "") + (m ? T.months[m - 1] + " " : "") + y; };
const word = v => X.words[v] ?? v;

/* ---------- texts: the network file has no language, js/text.*.js holds the words by id ---------- */
for (const s of N.segments) { const t = X.segments[s.id]; s.name = t.name; s.line = t.line; s.ends = t.ends; s.op = s.op.map((d, i) => [d, t.op[i]]); s.sus = s.sus.map(([a, b, yard], i) => [a, b, t.why[i], yard]); }
for (const e of N.events) [e.title, e.text] = X.events[e.id];
N.eras = N.eras.map((from, i) => ({ from, name: X.eras[i][0], text: X.eras[i][1] }));
N.notes.forEach((n, i) => [n.title, n.text] = X.notes[i]);

/* Set to true to show track that closed in earlier years as dotted lines, on the map and in the legend. The data is always there. */
const SHOW_CLOSED_EARLIER = false;

/* ---------- model ---------- */
const segs = N.segments, byId = Object.fromEntries(segs.map(s => [s.id, s]));
for (const s of segs) { s.p = []; for (let i = 0; i < s.pts.length; i += 2) s.p.push([s.pts[i], s.pts[i + 1]]); s.parts = [s.p, ...(s.more || []).map(q => q.flatMap((v, i) => i % 2 ? [] : [[v, q[i + 1]]]))]; s.yo = yr(s.open); s.yc = yr(s.close); s.ye = yr(s.elec);
  s.ym = s.modes.map(([d, k, quiet]) => [yr(d), k, quiet]); s.yp = s.op.map(([d]) => yr(d)); s.ma = (s.main || []).map(([a, b]) => [yr(a), yr(b) ?? 9999]); s.te = (s.stop || []).map(([a, b]) => [yr(a), yr(b) ?? 9999]); s.ys = s.sus.map(([a, b, , yard]) => [yr(a), yr(b) ?? 9999, yard]);   // years as numbers: stateAt runs for every stretch and year
  let [a, b] = s.p[0], [c, d] = s.p[0]; for (const [x, y] of s.parts.flat()) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } s.box = [a, b, c, d]; }
const eventsBy = {}; for (const e of N.events) (eventsBy[e.y] ||= []).push(e);
const modeAt = (s, y) => { let m = s.ym[0][1]; for (const [d, k] of s.ym) if (d <= y) m = k; return m; };
const recent = new Map();   // states of the last few years, by stretch
function stateAt(s, y) {
  let m = recent.get(y); if (!m) { if (recent.size > 5) recent.delete(recent.keys().next().value); recent.set(y, m = new Map()); }
  let t = m.get(s); if (!t) m.set(s, t = findState(s, y)); return t;
}
function findState(s, y) {
  const live = s.yo <= y && (s.yc === null || s.yc > y);
  const paused = k => s.ys.some(([a, b]) => a <= k && b > k), now = paused(y), was = s.yo < y && paused(y - 1);
  const sure = !(s.depot >= 3 && s.conf === "low");   // a loop or siding with an uncertain date is not an opening that year
  const mode = modeAt(s, y), run = live && (s.co[s.yp.findLastIndex(d => d <= y)] || null);
  const side = !!s.depot && !s.ma.some(([a, b]) => a <= y && b > y);   // a loop is main track while the line ends there, and a siding once the line runs past it
  return { live, side, elec: live && s.ye === y && s.yo < y, stopped: live && !was && s.ys.some(([a, b]) => a === y && b > y), back: live && was && !now, isNew: sure && s.yo === y, gone: sure && s.yc === y, past: SHOW_CLOSED_EARLIER && s.yc !== null && s.yc < y + !sure, mode,
    co: !live ? null : mode === "suburban" ? (y >= 1975 ? "all" : run || "os") : y < 1924 ? run : null,   // street trams were one company from 1924; "os" is Oslo Sporveier, and "all" is the years when it ran every light rail line
    conv: s.yo < y && s.ym.some(([d, , quiet], i) => i && !quiet && d === y), horse: live && s.ye !== null && s.ye > y,
    susp: live && now, yard: live && s.ys.some(([a, b, d]) => d && a <= y && b > y) };   // yard: no passengers, but still the way to a depot
}
const perYear = []; for (let y = Y0; y <= Y1; y++) {
  const r = { y, up: 0, down: 0, tram: 0, suburban: 0, metro: 0 };
  for (const s of segs) { if (s.depot && !s.ma.length || s.yo > y || s.yc && s.yc < y) continue; const t = findState(s, y); if (t.side) continue; if (t.live && !t.susp) r[t.mode] += s.len; if ((t.isNew && !t.stopped && !t.gone) || t.back) r.up += s.len; if (t.gone && !t.isNew || t.stopped) r.down += s.len; }
  perYear.push(r);
}
const at = y => perYear[y - Y0];
const changeYears = perYear.filter(r => r.up || r.down || (eventsBy[r.y] || []).some(e => e.segs.length || e.imp >= 2)).map(r => r.y);
const km = m => { const k = m / 1000; return k === 0 ? "0" : k < 10 ? k.toFixed(1).replace(".", T.decimal) : Math.round(k).toString(); };

/* ---------- view ---------- */
const map = $("#map"), stage = $("#stage"), canvas = $("#base"), ctx = canvas.getContext("2d"), names = $("#names"), pen = names.getContext("2d"), world = $("#world"), over = $("#over"), callouts = $("#callouts");
const view = { x: 0, y: 0, s: .05 }; let W = 0, H = 0, follow = true, year = Y0, anim = 0, focusIds = null, line = null;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
let marks = { arrows: [], pins: [], swaps: [], ends: [] }, C = {}; const readColors = () => { for (const k of ["land","town","block","water","wood","park","road","road2","rail","place","print"]) C[k] = css("--" + k); C.txt = css("--txt"); };
/* The background comes in separate files after the page has started: water and woods, dated parts, and the city blocks of the period shown. The lines are on the map before any of it. */
const files = {}; function need(name) { return files[name] ||= new Promise((ok, no) => document.body.append(Object.assign(document.createElement("script"), { src: `js/${name}.js${I18N.v}`, async: true, onload: ok, onerror: () => { delete files[name]; no(); } }))); }
const shape = d => { let p; return () => p ||= new Path2D(d); };   // made the first time it is drawn
const P = {}, H0 = {}, BLOCKS = [[0, 1890], [1890, 1899], [1899, 1912], [1912, 1921], [1921, 1932], [1932, 1938], [1938, 1949], [1949, 1970], [1970, 1979]], blocks = {}; let past = null;
const blocksAt = y => BLOCKS.find(([a, b]) => a <= y && y < b)?.[1];
function wantBlocks(b) { if (!b || blocks[b]) return; need("blocks-" + b).then(() => { blocks[b] ||= shape(window.BLOCKS[b]); repaint(); }, () => {}); }
function loadBackground() {
  need("basemap").then(() => { for (const k of ["sea","lakes","wood","park","river"]) P[k] = shape(window.BASEMAP[k]); repaint(); }, () => {});
  /* Dated parts of the background: [from, path], railways [from, to, path], and water that has since been filled in [until, path]. 0 = there before 1875. */
  need("history").then(() => { past = window.HISTORY; for (const k of ["rail","sea"]) H0[k] = past[k].map(r => ({ a: r[0], b: r.length > 2 ? r[1] : null, p: shape(r.at(-1)) })); $("#bg").textContent = backgroundText(); repaint(); }, () => {});
}
/* Today's streets, from 1970, in squares with the year each part is from: [year, x0, y0, x1, y1, path]. Main roads come first, and side streets with finer parks and lakes when the reader zooms in. Before 1970 the old maps show the streets. */
let roadYears = [1970]; const ROADS = {}, NEAR = .1, closeUp = (z, v = view) => year >= 1970 && z > NEAR && !inSheet(v.s, v);
const addRoads = o => { for (const k in o) ROADS[k] = typeof o[k] === "string" ? shape(o[k]) : o[k].map(([y, a, b, c, d, p]) => ({ y, box: [a, b, c, d], p: shape(p) })); roadYears = [...new Set(Object.values(ROADS).flatMap(v => Array.isArray(v) ? v.map(r => r.y) : 1970))].sort((a, b) => a - b); repaint(); };
function wantRoads(s) { if (year < 1970) return; if (!ROADS.major) need("roads").then(() => ROADS.major || addRoads(window.ROADS), () => {}); if (closeUp(s) && !ROADS.street) need("streets").then(() => ROADS.street || addRoads(window.STREETS), () => {}); }
/* Railways: only for testing, see the switch at the end of the file. js/trains.js holds the lines. They lie below all trams and metros, in a layer of their own, and take no part in the figures, the lists or the changes of the year. */
let trains = null;   // null: switched off
function makeTrains(o) {
  const g = sv("g", { id: "trains" }), low = sv("g"), mid = sv("g"), top = sv("g"), dots = sv("g"), shown = r => r.from <= year && !(r.to <= year), hide = (r, on) => r.g.forEach(q => q.classList.toggle("live", on)); g.append(low, mid, top, dots);
  const lines = o.lines.map(([id, , kind, from, to, parts]) => { const r = { from, to: to ?? 9999, d: parts.map(p => p[0]), g: [low, mid, top].map(l => l.appendChild(sv("g", { class: `rail ${kind}`, "data-id": id }))) }; for (const [d, deep] of parts) ["case", "main", "core"].forEach((c, i) => r.g[i].append(sv("path", { d, class: c + (deep ? " deep" : "") }))); return r; });
  const stations = o.stations.map(([id, , from, to, [x, y]]) => ({ from, to: to ?? 9999, g: ["case", "main", "core"].map(c => dots.appendChild(sv("path", { d: `M${x} ${y}h0`, class: "rail stop " + c, "data-id": id }))) }));
  /* The thin grey railways of the background are left out where they follow one of these lines, or both would show. */
  const kept = {}, steps = (d, f) => { let x = 0, y = 0; for (const [, c, t] of d.matchAll(/([MLl])([^MLl]*)/g)) { const n = t.match(/-?[\d.]+/g).map(Number); for (let i = 0; i < n.length; i += 2) { const a = x, b = y; x = c === "l" ? x + n[i] : n[i]; y = c === "l" ? y + n[i + 1] : n[i + 1]; f(a, b, x, y, c === "M" && !i); } } }, R = 25, cell = (x, y) => Math.floor(x / R) * 1e5 + Math.floor(y / R);
  function grey(k) {
    if (!k.startsWith("rail") || !H0[k]) return null; const on = lines.filter(shown), key = k + on.map(r => lines.indexOf(r)); if (kept[key]) return kept[key]; const near = new Set();
    for (const r of on) for (const d of r.d) steps(d, (a, b, x, y, first) => { if (first) return; const n = Math.ceil(Math.hypot(x - a, y - b) / R); for (let i = 0; i <= n; i++) for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) near.add(cell(a + (x - a) * i / n + u * R, b + (y - b) * i / n + v * R)); });
    return kept[key] = (k === "rail" ? past.rail : window.OUTSIDE.rail).map(q => { let d = "", open = false; steps(q.at(-1), (a, b, x, y, first) => { if (first || [0, .5, 1].every(t => near.has(cell(a + (x - a) * t, b + (y - b) * t)))) return void (open = false); d += (open ? "" : `M${a} ${b}`) + `L${x} ${y}`; open = true; }); return { a: q[0], b: q.length > 2 ? q[1] : null, p: shape(d) }; });
  }
  return { g, grey, draw() { for (const r of [...lines, ...stations]) hide(r, shown(r)); }, any: () => lines.some(shown), off: () => g.remove(), on: () => world.prepend(g) };
}
const then = k => (trains?.grey(k) || H0[k] || []).filter(r => k === "sea" ? year < r.a : r.a <= year && (r.b === null || year < r.b));
const [bx0, by0, bx1, by1] = N.box, FAR0 = -23950, FAR1 = 26170;   // the map, and how far north and south outside.js reaches. A tall window needs more height than the map has
const toScreen = (x, y) => [(x - view.x) * view.s + W / 2, (y - view.y) * view.s + H / 2];
const toWorld = (px, py) => [(px - W / 2) / view.s + view.x, (py - H / 2) / view.s + view.y];
const minS = () => Math.max(W / (bx1 - bx0), H / (FAR1 - FAR0)), taller = (s, h = H) => h / s > by1 - by0;
function clampView() {
  view.s = Math.min(1.1, Math.max(minS(), view.s));
  const hw = W / 2 / view.s, hh = H / 2 / view.s;
  view.x = Math.min(bx1 - hw, Math.max(bx0 + hw, view.x)); const a = by0 + hh, b = by1 - hh; view.y = Math.min(Math.max(a, b), FAR1 - hh, Math.max(Math.min(a, b), FAR0 + hh, view.y));   // never past the edge, or, when the window is taller than the map, all of the map in view
}
/* Woods and parks before 1970: wood = woods on the oldest sheets that show them, old = woods that have gone since [until, path], grown = woods that have come since [from, path], park = [from, path]. The file is fetched a little before it is needed. */
let EARLY = null; const early = () => EARLY.old.filter(r => year < r.y).concat(EARLY.grown.filter(r => r.y <= year), EARLY.park.filter(r => r.y <= year));
function wantEarly() { if (year < 1985 && !EARLY) need("early").then(() => { if (EARLY) return; const o = window.EARLY, dated = a => a.map(([y, d]) => ({ y, p: shape(d) })); P.woodE = shape(o.wood); EARLY = { old: dated(o.old), grown: dated(o.grown || []), park: dated(o.park) }; repaint(); }, () => {}); }
/* How far out the map is, 1 = all the way, 0 = close enough for the old maps. Zoomed out, every year shows the built-up area as one plain shape instead of a scanned map, so the years can be compared. js/town.js has what was new in each step: [first year, path in units of 10 metres]. Each path overlaps the one before, so there are no seams. */
const farOut = z => 1 - Math.max(0, Math.min(1, (z - .07) / .06)), townAt = () => window.TOWN?.findLast(t => t[0] <= year)[0]; let townShape = {};
function wantTown() { if ((farOut(view.s) > 0 || tint) && !window.TOWN) need("town").then(() => repaint(), () => {}); }
let townTint = null;   // the strength of the town colour under an old map. The sheets from 1979 colour the town themselves, and more would hide their streets
function drawTown(z) {
  const much = townTint ?? (tint ? .36 + (scanOf(year)[1] ? .64 * farOut(z) : 0) : farOut(z)); if (!window.TOWN || !much && !tint) return; const y = townAt();
  if (townShape.y !== y) { const p = new Path2D(), m = new DOMMatrix([10, 0, 0, 10, 0, 0]); for (const [from, d] of window.TOWN) if (from <= y) p.addPath(new Path2D(d), m); townShape = { y, p }; }
  if (tint) { ctx.fillStyle = C.land; ctx.fill(townShape.p); }   // no woods under the town: they would show through close in, but not from afar
  if (townTint && drawGround(townTint)) return;
  ctx.globalAlpha = much; ctx.fillStyle = C.town; ctx.fill(townShape.p); ctx.globalAlpha = 1;
}
function drawEarly(z) { if (!EARLY) return drawTown(z); ctx.fillStyle = C.wood; ctx.fill(P.woodE(), "evenodd"); const all = early(), parks = all.filter(r => EARLY.park.includes(r)); for (const r of all) if (!parks.includes(r)) ctx.fill(r.p(), "evenodd"); drawTown(z); ctx.fillStyle = C.park; for (const r of parks) ctx.fill(r.p(), "evenodd"); }
function wantOutside(s) { if (taller(s) && !P.seaO) need("outside").then(() => { if (P.seaO) return; const o = window.OUTSIDE; for (const k of ["sea", "lakes", "wood"]) P[k + "O"] = shape(o[k]); H0.railO = o.rail.map(([a, b, d]) => ({ a, b, p: shape(d) })); addRoads(Object.fromEntries(["major", "minor", "majorT", "minorT"].map(k => [k + "O", o[k]]))); }, () => {}); }
/* The scanned maps themselves, used as background until 1969: [first year, file, x0, y0, x1, y1, file of the map underneath]. City maps stop at the edge of town, so a map of the whole area lies under them. */
const SCANS = [[0, "1881", -4000, -4300, 3600, 3100], [1890, "1894", -4000, -4300, 4600, 3700, "1881"], [1899, "1902", -4000, -3500, 3900, 3800, "1908"], [1906, "1908", -5800, -8400, 9400, 3700], [1912, "1913", -5800, -8400, 9400, 3700], [1921, "1924", -5800, -8400, 9400, 3700], [1932, "1932", -5800, -8400, 9400, 3700], [1938, "1938", -4200, -2900, 3100, 3300, "1932"], [1949, "1949", -5800, -8400, 9400, 3700], [1960, "1960", -5800, -8400, 9400, 3700], [1970, "1970", -8200, -8000, 10920, 9800], [1979, "1981", -15400, -8500, 11600, 9500], [1991, "1991", -15400, -8500, 11600, 9500], [2000, "2000", -15400, -8500, 11600, 9500], [2007, null]];
const scanOf = y => SCANS.findLast(s => s[0] <= y), sheets = {}, layersOf = m => m[1] ? [SCANS.find(s => s[1] === m[6]), m].filter(Boolean) : [];   // bottom first
/* The city sheets end at Lysaker. For the lines to Lilleaker (1919), Bekkestua (1924) and Kolsås (1930) a sheet of Bærum lies under them: [first year, file, x0, y0, x1, y1]. It is fetched only when the view reaches that far west, and the city sheet does not wait for it. */
const WEST = [[1919, "1882w", -15400, -7600, -5040, 3900], [1924, "1935w", -15400, -7600, -5040, 3900], [1949, "1963w", -15400, -8500, -5040, 5600]], westAt = y => y < 1979 ? WEST.findLast(w => w[0] <= y) : undefined;
const westOf = (v = view) => { const m = westAt(year); return m && v.x - (W / 2 + EDGE_PX()) / v.s < -5500 ? [m] : []; }, readyWest = v => westOf(v).filter(m => sheet(m[1]));
/* The 1970 map ends just west of Jar. Today's streets are drawn where it ends, fade in with it, and are left out when all of the view lies on the map. The last test is the corner in the south-west, where the sheet has its title. */
const on1970 = () => year >= 1970 && year < 1979;
const inSheet = (s, v = view) => { if (!on1970()) return false; const m = scanOf(year), e = 280 + EDGE_PX() / s, w = W / 2 / s + e, h = H / 2 / s + e; return v.x - w > m[2] && v.x + w < m[4] && v.y - h > m[3] && v.y + h < m[5] && !(v.x - w < -1720 && v.y + h > 5650); };
const readyLayers = () => { const l = layersOf(scanOf(year)); return l.map(m => sheet(m[1])).every(Boolean) ? l : []; };   // both or none, so the lower map never shows alone while the other loads
/* Every sheet is recoloured beforehand in the light colours of the website (tools/background/recolor.py). In dark mode a sheet is a canvas, and darken() below fills it with the same map in the dark colours: there is no second set of files. */
function fetchSheet(name) {
  const q = sheets[name] ||= dark.matches || SHARP[name] ? document.createElement("canvas") : new Image(); if (q.src) return q;
  q.src = `maps/${name}.webp${I18N.v}`; (SHARP[name] ? wholeSheet(q, name) : q.decode ? q.decode() : darken(q, name)).then(() => { q.ok = true; repaint(); }, () => { q.bad = true; repaint(); }); return q;   // decoded in the background, so the map never stops for it
}
/* While someone drags along the timeline, maps they only pass are not fetched, and the last picture stays until the next map is ready. */
const REST = 90, HOLD = 1500; let turned = -1e4, turnedTo = null;   // when the year last came to another map, and which
function noteMap() { const m = scanOf(year); if (m === turnedTo) return; if (turnedTo) { turned = performance.now(); setTimeout(repaint, REST + 10); setTimeout(repaint, HOLD + 10); } turnedTo = m; }
const sheet = name => { const q = sheets[name]; if (q?.ok) { q.used = performance.now(); return q; } if (!q?.src && performance.now() - turned >= REST) fetchSheet(name); return null; };
const mapOnItsWay = () => fadeAt(view.s) > 0 && performance.now() - turned < HOLD && [...westOf(), ...layersOf(scanOf(year))].some(l => !sheets[l[1]]?.ok && !sheets[l[1]]?.bad) || fadeAt(view.s) > 0 && performance.now() - turned < HOLD && sharpOnItsWay();
function fetchNeighbours() {
  if (slow || narrow.matches || navigator.connection?.saveData || !readyLayers().length) return;
  const i = SCANS.indexOf(scanOf(year)); (window.requestIdleCallback || setTimeout)(() => { for (const m of [SCANS[i + 1], SCANS[i - 1]]) if (m) for (const l of layersOf(m)) fetchSheet(l[1]); });
}
/* A pixel in a sheet is always a mix of a few printed colours: land, water, block or wood, with ink on top. How dark, how blue or yellow and how green it is says how much there is of each, and the same mix of the dark colours goes in a table. So land, water, blocks and woods become exactly the colours of the drawn map around the sheet. Faint ink (hatching, stains, noise from the compression) fades out, as it is much more visible on a dark ground. */
const PRINT = { land: "#f5f5f0", water: "#a9cde1", block: "#e4d5bb", wood: "#d5e5cb", print: "#849197" };   // must be the same as in tools/background/stronger.py
const colourful = name => name > "1975";   // the later sheets also have woods, and main roads that are whiter than the land
let tables = {};
function mixTable(more) {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), unit = v => Math.max(0, Math.min(1, v)), mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f), at = h => { const [r, g, b] = rgb(h); return [(r + 2 * g + b) / 4, b - r, g - (r + b) / 2]; };
  const zero = at(PRINT.land), [ink, water, block, wood] = ["print", "water", "block", "wood"].map(k => { const v = at(PRINT[k]); return [zero[0] - v[0], v[1] - zero[1], v[2] - zero[2]]; }), D = Object.fromEntries([...Object.keys(PRINT), "road2"].map(k => [k, rgb(C[k])])), out = new Uint32Array(1 << 17);
  for (let l = 0; l < 128; l++) for (let c = 0; c < 64; c++) for (let g = 0; g < 16; g++) {
    const dark = zero[0] - l - 128, blue = c * 2 - 63.5 - zero[1], green = g * 2 - 3.5 - zero[2]; let w = 0, a = 0, i = 0, area = "block";
    for (let n = 0; n < 4; n++) {   // woods first, then what is left is two of the others: bluer than ink on land is water, yellower is a block
      if (more) w = unit((green - (area === "water" ? a * water[2] : 0) - i * ink[2]) / wood[2]);
      const d = dark - w * wood[0], e = blue - w * wood[1]; area = d * ink[1] - e * ink[0] < 0 ? "water" : "block"; const q = area === "water" ? water : block, det = q[0] * ink[1] - q[1] * ink[0];
      a = unit((d * ink[1] - e * ink[0]) / det); i = unit((q[0] * e - q[1] * d) / det); if (!more) break;
    }
    // a narrow street is only a pixel or two wide and partly block colour, so blocks need a clearer majority than the rest
    const part = v => unit((v / (1.001 - Math.min(i, .9)) - .1) / .8), ground = mix(mix(D.land, D.wood, part(w)), D[area], area === "block" ? unit((a / (1.001 - Math.min(i, .9)) - .3) / .5) : part(a)), [r, g2, b] = mix(more ? mix(ground, D.road2, unit((-dark - 3) / 5)) : ground, D.print, unit((i - .1) / .75) ** 1.25);
    out[(l << 6 | c) << 4 | g] = Math.round(r) | Math.round(g2) << 8 | Math.round(b) << 16;
  }
  return out;
}
/* 4 bytes for every pixel, so only the last few are kept: room for three of the largest. Phones, tablets and weak computers get less, and iPhones have no canvas above 16.7 million pixels. */
let queue = Promise.resolve();
const darken = (q, name) => queue = queue.catch(() => {}).then(async () => {   // one at a time, and in short steps, so the page never freezes
  const small = slow || narrow.matches || matchMedia("(pointer:coarse)").matches;
  const wanted = () => { const i = SCANS.indexOf(scanOf(year)); return sheets[name] === q && (westAt(year)?.[1] === name || [SCANS[i], SCANS[i + 1], SCANS[i - 1]].some(m => m && layersOf(m).some(l => l[1] === name))); }, drop = () => { q.width = 0; if (sheets[name] === q) delete sheets[name]; throw name; }; if (!wanted()) drop();   // the reader has moved on to another year
  const im = await createImageBitmap(await (await fetch(q.src)).blob()), k = Math.min(1, Math.sqrt((small ? 16.7e6 : 25e6) / im.width / im.height)), w = q.width = Math.floor(im.width * k), h = q.height = Math.floor(im.height * k), ROWS = 128;
  let left = (small ? 34e6 : 80e6) - w * h; for (const [n, s] of Object.entries(sheets).filter(([, s]) => s.ok).sort((a, b) => b[1].used - a[1].used)) if ((left -= s.width * s.height) < 0) { s.width = 0; delete sheets[n]; }
  const table = tables[colourful(name)] ||= mixTable(colourful(name)), to = q.getContext("2d"), strip = document.createElement("canvas"); strip.width = w; strip.height = ROWS; const pen = strip.getContext("2d");   // reading back from an ordinary canvas is by far the fastest in Safari
  for (let y = 0, t = performance.now(); y < h; y += ROWS) {
    pen.clearRect(0, 0, w, ROWS); pen.drawImage(im, 0, -y, w, h); const d = pen.getImageData(0, 0, w, ROWS), px = new Uint32Array(d.data.buffer);
    for (let i = 0, last = 0, mixed = 0; i < px.length; i++) {
      const v = px[i]; if (v === last) { px[i] = mixed; continue; }   // most neighbours are alike
      const r = v & 255, g = v >> 8 & 255, b = v >> 16 & 255, l = (r + 2 * g + b >> 2) - 128, c = b - r + 64 >> 1, n = (2 * g - r - b >> 1) + 4 >> 1; last = v;
      px[i] = mixed = v & 0xff000000 | table[((l < 0 ? 0 : l) << 6 | (c < 0 ? 0 : c > 63 ? 63 : c)) << 4 | (n < 0 ? 0 : n > 15 ? 15 : n)];
    }
    to.putImageData(d, 0, y); if (performance.now() - t > 8) { await new Promise(ok => setTimeout(ok)); t = performance.now(); if (!wanted()) { im.close(); drop(); } }
  }
  im.close(); q.used = performance.now();
});
/* The reader's device can change between light and dark while the page is open. */
dark.addEventListener("change", () => { for (const k in sheets) { if (sheets[k].getContext) sheets[k].width = 0; delete sheets[k]; } squares.clear(); tinted = {}; tables = {}; readColors(); pic = null; paint(); layoutCallouts(); });
const backgroundText = () => past ? T.background([...scanOf(year).slice(1), westAt(year)?.[1].slice(0, 4)].filter(v => typeof v === "string").join(", ").replace(/, (?=[^,]*$)/, T.and) || past.maps.findLast(m => m[0] <= year)[1]) : "";
/* The background is slow to draw, so it is kept as a picture a little larger than the map (EDGE_PX on each side). Moving the map moves the picture; it is only drawn again when it no longer covers the map, when the year changes something in it, or when the map comes to rest at a new scale. */
const EDGE_PX = () => W < 620 ? 64 : 120, slow = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
const dprNow = () => Math.min(2, devicePixelRatio || 1);
let pic = null, aim = null;   // the view the picture was drawn for, and where a flight is going
const sizeTo = (c, w, h) => { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } };
const noFade = true, tint = true;   // the old maps stay when zoomed out, and lie as a drawing over the colours of the basic map
const mapOut = s => noFade ? 0 : farOut(s), sharp = () => year < 1985 || tint && !!SHARP[scanOf(year)[1]], fadeAt = s => sharp() ? 1 - mapOut(s) : 1 - mapOut(s) - Math.max(0, Math.min(1, (s - .3) / .06));   // how strong the old maps are. Zoomed out they give way to drawTown(). Later sheets are calm enough for every other zoom, but blurry close up; from 1985 a closer view shows the dated streets instead, which are sharper
function baseKey(p) { const m = fadeAt(p.z) > 0 ? [...readyWest(p), ...readyLayers()].map(l => l[1]).join() + sharpKey(p) : ""; return [W, H, noFade, tint, dprNow(), farOut(p.z) > 0 || tint ? [townAt(), year >= 1970 && year < 1985 ? year : ""].join() : "", !!P.sea, !!P.seaO, blocksAt(year) && blocks[blocksAt(year)] ? blocksAt(year) : "", m, year < 1970 ? EARLY ? early().map(r => r.y).join() : "" : roadYears.findLast(y => y <= year) + (ROADS.major ? "r" : "") + (closeUp(p.z, p) ? ROADS.street ? "s" : "n" : ""), ...["rail","railO","sea"].map(k => (H0[k] || []).map((r, i) => (k === "sea" ? year < r.a : r.a <= year && (r.b === null || year < r.b)) ? i : "").join())].join("|"); }
const covers = (p, v) => { const e = EDGE_PX(), hw = (W / 2 + e + 1) / p.s, hh = (H / 2 + e + 1) / p.s; return Math.abs(v.x - p.x) + W / 2 / v.s <= hw && Math.abs(v.y - p.y) + H / 2 / v.s <= hh; };
function placeBase(moving) {
  noteMap(); wantBlocks(blocksAt(year)); wantRoads(view.s); wantOutside(view.s); wantEarly(); wantTown(); const fresh = pic && pic.key === baseKey(pic);
  const keep = !fresh && pic && pic.W === W && pic.H === H && covers(pic, view) && mapOnItsWay();
  if (!moving) wantSharp();
  if (keep) { readyLayers(); readyWest(view); }   // asks for the map
  else if (!fresh || !covers(pic, view) || (moving ? view.s / pic.s > 2.5 || !aim && !slow && Math.abs(fadeAt(view.s) - fadeAt(pic.z)) > .12 : pic.s !== view.s)) {
    const v = !moving ? view : aim && covers(aim, view) ? aim : pic && view.s < pic.s ? { x: view.x, y: view.y, s: view.s / 1.5 } : view;   // zooming out: draw more than is needed now, and sharpen it at rest
    pic = { x: v.x, y: v.y, s: v.s, z: v === aim ? v.s : view.s, W, H }; pic.key = baseKey(pic); drawBase(pic); fetchNeighbours();   // z: the zoom it is seen at. How strong the old map is and how wide the lines are follow that, or the map would flash whenever a larger picture is drawn in advance
  }
  const d = dprNow(), k = view.s / pic.s, r = q => Math.round(q * d) / d;
  canvas.style.transform = `translate(${r((pic.x - view.x) * view.s)}px,${r((pic.y - view.y) * view.s)}px)${k === 1 ? "" : ` scale(${k})`}`;
}
const [tintSheet, drySheet] = [0, 1].map(() => document.createElement("canvas"));
function drawBase(v) {
  const dpr = slow ? Math.min(1.5, dprNow()) : dprNow(), s = v.s, z = v.z, px = 1 / z, e = EDGE_PX(), w = W + 2 * e, h = H + 2 * e;
  sizeTo(canvas, Math.round(w * dpr), Math.round(h * dpr)); canvas.style.cssText = `left:${-e}px;top:${-e}px;width:${w}px;height:${h}px`;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = C.land; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (w / 2 - v.x * s), dpr * (h / 2 - v.y * s));
  ctx.lineJoin = ctx.lineCap = "round";
  const fill = (k, c) => { if (!P[k]) return; ctx.fillStyle = c; ctx.fill(P[k](), "evenodd"); }, line = (k, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w * px; for (const p of P[k] ? [P[k]] : then(k).map(r => r.p)) ctx.stroke(p()); };
  const over = tint && fadeAt(z) > 0, town = !over && blocks[blocksAt(year)];
  const fine = closeUp(z, v) && ROADS.park; if (fine) { P.park1 = ROADS.park; P.lakes1 = ROADS.lakes; P.river1 = ROADS.river; } const out = taller(s, h) ? "O" : null; const ground = () => { if (year < 1970) drawEarly(z); else { fill("wood", C.wood); if (out) fill("woodO", C.wood); drawTown(z); fill(fine ? "park1" : "park", C.park); } }; if (over) townTint = year < 1979 ? .36 + .36 * farOut(z) : 0; ground(); townTint = null; if (town) { ctx.fillStyle = C.block; ctx.fill(town(), "evenodd"); } const flat = (c, f) => { sizeTo(c, canvas.width, canvas.height); const g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, c.width, c.height); f(g); return c; }, dry = over && flat(drySheet, g => g.drawImage(canvas, 0, 0));   // land, woods and parks before any water is drawn
  if (over) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = C.land; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore(); ground(); }   // and once more for the places outside the old maps
  fill("sea", C.water); if (out) { fill("seaO", C.water); fill("lakesO", C.water); } fill(fine ? "lakes1" : "lakes", C.water); ctx.fillStyle = C.water; for (const r of then("sea")) ctx.fill(r.p(), "evenodd"); if (P.river && !over) line(fine ? "river1" : "river", C.water, Math.max(1.4, 9 * z * 1.6));
  const there = 1 - farOut(z) * (1 - Math.min(1, (year - 1969) / 16));   // the drawn streets start in 1970. Zoomed out they come in little by little until 1985, or the city would seem to change overnight
  if (year >= 1970 && there > 0 && !inSheet(s, v)) {
    const x0 = v.x - w / 2 / s, x1 = v.x + w / 2 / s, y0 = v.y - h / 2 / s, y1 = v.y + h / 2 / s; ctx.strokeStyle = C.road;
    const roads = (k, width, alpha = 1) => { ctx.lineWidth = width * px; ctx.globalAlpha = alpha * there; for (const q of ROADS[k] || []) if (q.y <= year && q.box[0] < x1 && q.box[2] > x0 && q.box[1] < y1 && q.box[3] > y0) ctx.stroke(q.p()); ctx.globalAlpha = 1; };
    const major = Math.max(1, Math.min(4, 12 * z)), minor = Math.max(.7, Math.min(4, 10 * z)); if (out) { roads("minorTO", minor, .4); roads("majorTO", major, .4); roads("minorO", minor); roads("majorO", major); } roads("minorT", minor, .4); roads("majorT", major, .4);   // tunnels are paler: no streets meet them
    if (closeUp(z, v)) roads("street", Math.max(.6, Math.min(3, 5 * z))); roads("minor", minor); roads("major", major);
  }
  line("rail", C.rail, .8); if (out) line("railO", C.rail, .8);
  const fade = fadeAt(z), layers = fade > 0 ? [...readyWest(v), ...readyLayers()] : []; const put = (to, alpha) => { layers.forEach((m, i) => drawSheet(to, m, v, alpha, layers[i + 1], dpr)); to.globalAlpha = 1; };
  if (!over) put(ctx, fade); else if (layers.length) {   // the sheets are put together first, so a lower one does not shine through
    const old = flat(tintSheet, g => { g.setTransform(ctx.getTransform()); put(g, 1); }), g = dry.getContext("2d"), lay = how => { g.globalCompositeOperation = how; g.drawImage(old, 0, 0); };
    for (let i = 0; i < 4; i++) lay(dark.matches ? "lighten" : "darken");   // for each point the darker of map and basic colour is kept (the lighter in dark mode): colour shows where the old map is blank. Four times, so the soft edge of a sheet gets its full colour too
    lay("destination-in"); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = fade; ctx.drawImage(dry, 0, 0); ctx.restore();   // today's water and the drawn railways go away where there is a sheet: shoreline, rivers and railways are the old map's own
  }
}
/* The old maps in full sharpness. maps/<map>/<level>/<x>_<y>.webp are squares of 600 x 600 pixels, at level 0 as fine as the scan, then half as fine for each level. Only the squares on screen are fetched, at the level the zoom needs. The coarsest level is the whole sheet, small, shown until they are there.
   A square holds no colours, only how much there is of each thing: first of the sheet itself (soft at its edge), then of the things in LAYERS, one below the other. They are filled with the colours in style.css, so light and dark share the files. SOLID: how strong large black buildings are, next to lines and letters.
   SHARP, written by tools/background/sharp/pack.py: [metres per pixel, what the squares hold, for each level its rows of squares: 0 = none, 1 = the sheet ends in it, 2 = whole, the steps of js/town.js in its ground.webp] */
const SHARP = {"1881":[0.75,"bwsi",[["00000000001110000","00000000011110000","00001111111110000","00011211112110000","00011222222210000","00112222222211000","00112222222211100","01122222222221100","01122222222221000","11222222222221100","11222222222221111","11122222222222210","00111122222222110","00001111222222100","00000011112111100","00000000111100000","00000000000000000"],["000011100","011111100","011222100","112222110","112222110","112222111","011122210","000111110","000000000"],["11110","11210","12211","11110","00000"],["110","111","000"],["11","00"]],[0,1890]],"1882w":[2.0,"bwi",[["111111111","122222221","122222221","122222221","122222221","122222221","122222221","122222221","122222221","111111111"],["11111","12221","12221","12221","11111"],["111","121","111"],["11","11"]],[1912,1921]],"1894":[1.0,"bwi",[["000100000000000","000111110000000","001111111100000","001222222111100","011222222221100","012222222221110","112222222222210","112222222222110","112222222222100","111122222221100","000111222221000","000001112211000","000000011110000","000000000110000"],["01110000","01111110","11222110","12222210","11222110","01112100","00011100"],["1111","1211","1111","0110"],["11","11"],["1"]],[1890]],"1902":[1.5,"bwsi",[["000011100","011112100","011222100","112222100","122222110","111112210","000111110","000011000","000000000"],["11110","11210","11110","01110","00000"],["110","110","000"],["10","00"]],[1899]],"1908":[2.0,"bwi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1111111111110","0000000000000"],["1111110","1222210","1222210","1222210","1111110","0000000"],["1110","1210","1110"],["11","11"]],[1899,1906]],"1913":[2.0,"bwi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1111111111110","0000000000000"],["1111110","1222210","1222210","1222210","1111110","0000000"],["1110","1210","1110"],["11","11"]],[1912]],"1924":[2.0,"bwi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1111111111111","0000000000000"],["1111110","1222210","1222210","1222210","1111111","0000000"],["1110","1210","1111"],["11","11"]],[1921,1927]],"1932":[2.0,"bwi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1111111111110","0000000000000"],["1111110","1222210","1222210","1222210","1111110","0000000"],["1110","1210","1110"],["11","11"]],[1932,1936,1939,1944]],"1935w":[2.0,"bwi",[["111111111","122222221","122222221","122222221","122222221","122222221","122222221","122222221","122222221","111111111"],["11111","12221","12221","12221","11111"],["111","121","111"],["11","11"]],[1921,1927,1932,1936,1939,1944]],"1938":[1.0,"bwsi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222110","1111111111110","1111111111100"],["1111110","1222210","1222210","1222210","1111110","1111110"],["1110","1210","1110"],["11","11"],["1"]],[1936,1939,1944]],"1949":[2.0,"bwi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1111111111110","0000000000000"],["1111110","1222210","1222210","1222210","1111110","0000000"],["1110","1210","1110"],["11","11"]],[1949,1955]],"1960":[2.0,"bwi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1111111111110","0000000000000"],["1111110","1222210","1222210","1222210","1111110","0000000"],["1110","1210","1110"],["11","11"]],[1960,1965]],"1963w":[2.0,"bwsi",[["111111111","122222221","122222221","122222221","122222221","122222221","122222221","122222221","122222221","122222221","122222221","111111111"],["11111","12221","12221","12221","12221","11111"],["111","121","111"],["11","11"]],[1949,1955,1960,1965,1970,1976]],"1970":[2.0,"bwi",[["1111111111111111","1222222222222221","1222222222222221","1222222222222221","1222222222222221","1222222222222221","1222222222222221","1222222222222221","1222222222222221","1222222222222221","1222222222222221","1111112222222221","0000012222222221","0000012222222221","0000011111111111"],["11111111","12222221","12222221","12222221","12222221","11122221","00122221","00111111"],["1111","1221","1121","0111"],["11","11"]],[1970,1976]],"1981":[2.25,"obwrsi",[["11111111111111111111","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","11111111111111111111"],["1111111111","1222222221","1222222221","1222222221","1222222221","1222222221","1111111111"],["11111","12221","12221","11111"],["111","111"]],[]],"1991":[2.25,"obwrsi",[["11111111111111111111","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","11111111111111111111"],["1111111111","1222222221","1222222221","1222222221","1222222221","1222222221","1111111111"],["11111","12221","12221","11111"],["111","111"]],[]],"2000":[2.25,"obwrsi",[["11111111111111111111","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","11111111111111111111"],["1111111111","1222222221","1222222221","1222222221","1222222221","1222222221","1111111111"],["11111","12221","12221","11111"],["111","111"]],[]]}, LAYERS = { o: "wood", b: "block", w: "water", r: "road2", s: "print", i: "print" }, SOLID = .65, SIDE = 600, touch = matchMedia("(pointer:coarse)").matches;
const squares = new Map(), waiting = []; let mixing = false;   // waiting: files that have arrived but are not coloured yet
const load = src => new Promise((ok, no) => Object.assign(new Image(), { onload() { ok(this); }, onerror: no, src }));
const scrap = document.createElement("canvas"), fileOf = (name, k, x, y) => `maps/${name}/${k}/${x}_${y}.webp${I18N.v}`;
function colourIn(im, name) {
  const to = document.createElement("canvas"), g = to.getContext("2d"), p = scrap.getContext("2d"), n = SIDE; to.width = to.height = n; sizeTo(scrap, n, n); g.fillStyle = C.land; g.fillRect(0, 0, n, n);
  [...SHARP[name][1]].forEach((k, i) => { p.globalCompositeOperation = "copy"; p.drawImage(im, 0, (i + 1) * n, n, n, 0, 0, n, n); p.globalCompositeOperation = "source-in"; p.fillStyle = C[LAYERS[k]]; p.fillRect(0, 0, n, n); g.globalAlpha = k === "s" ? SOLID : 1; g.drawImage(scrap, 0, 0); });
  g.globalCompositeOperation = "destination-in"; g.drawImage(im, 0, 0, n, n, 0, 0, n, n); return to;
}
const breathe = () => new Promise(ok => setTimeout(ok));
async function wholeSheet(q, name) {   // the coarsest level in one picture
  const m = [...SCANS, ...WEST].find(s => s[1] === name), [res, , levels] = SHARP[name], k = levels.length - 1, r = res * 2 ** k, w = Math.ceil((m[4] - m[2]) / r), h = Math.ceil((m[5] - m[3]) / r), g = q.getContext("2d"), all = levels[k].flatMap((row, y) => [...row].map((v, x) => +v && load(fileOf(name, k, x, y)).then(im => [im, x, y]))).filter(Boolean);
  if (!grounds[name] && SHARP[name][3].length) all.push(load(`maps/${name}/ground.webp${I18N.v}`).then(im => { grounds[name] = im; }, () => {}));
  const got = (await Promise.all(all)).filter(Boolean); q.width = w; q.height = h; for (const [im, x, y] of got) { const s = colourIn(im, name); g.drawImage(s, x * SIDE, y * SIDE); s.width = 0; await breathe(); }
  let left = 24e6; for (const [n, s] of Object.entries(sheets).filter(([n, s]) => s.ok && SHARP[n]).sort((a, b) => b[1].used - a[1].used)) if ((left -= s.width * s.height) < 0) { s.width = 0; delete sheets[n]; }
  q.used = performance.now();
}
/* The ground of the town under an old map: the same places as the shape in js/town.js, but with the edge at the houses the map shows, and not on its water. One small picture for each map, with a strip for each step of town.js. */
const grounds = {}; let tinted = {};
function groundOf(name) {
  const im = grounds[name], y = townAt(), i = im ? SHARP[name][3].indexOf(y) : -1; if (i < 0) return null; const h = im.height / SHARP[name][3].length;
  return tinted[name + y] ||= [C.land, C.town].map(c => { const q = document.createElement("canvas"), g = q.getContext("2d"); q.width = im.width; q.height = h; g.drawImage(im, 0, i * h, im.width, h, 0, 0, im.width, h); g.globalCompositeOperation = "source-in"; g.fillStyle = c; g.fillRect(0, 0, im.width, h); return q; });
}
function drawGround(much) {   // top map first: each keeps the ones below out of its frame. On whole pixels, so no seams show
  const on = [...westOf(), ...layersOf(scanOf(year))].map(m => [m, groundOf(m[1])]).filter(m => m[1]).reverse(), t = ctx.getTransform(), px = (v, o) => Math.round(v * t.a + o); if (!on.length) return false;
  ctx.save(); ctx.imageSmoothingQuality = "medium";
  for (const [m, [land, town]] of on) {
    const x = px(m[2], t.e), y = px(m[3], t.f), w = px(m[4], t.e) - x, h = px(m[5], t.f) - y, p = new Path2D(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(land, x, y, w, h); ctx.globalAlpha = much; ctx.drawImage(town, x, y, w, h);
    p.rect(0, 0, canvas.width, canvas.height); p.rect(x, y, w, h); ctx.clip(p, "evenodd");
  }
  ctx.setTransform(t); ctx.globalAlpha = much; ctx.fillStyle = C.town; ctx.fill(townShape.p); ctx.restore(); return true;
}
const budget = () => slow || touch || narrow.matches ? 16e6 : 50e6;   // pixels kept in coloured squares, 4 bytes each
/* The squares of a map that a view needs. null: the whole sheet is sharp enough. */
function squaresFor(m, v, above) {
  if (!SHARP[m[1]]) return null; const [res, , levels] = SHARP[m[1]], last = levels.length - 1, e = EDGE_PX() / 2, w = (W / 2 + e) / v.s, h = (H / 2 + e) / v.s, dpr = slow ? Math.min(1.5, dprNow()) : dprNow();
  for (let k = Math.max(0, Math.floor(Math.log2((touch ? 1.5 : 1.3) / (v.z * dpr) / res))); k < last; k++) {
    const d = res * 2 ** k * SIDE, rows = levels[k], out = [], x0 = Math.max(0, Math.floor((v.x - w - m[2]) / d)), y0 = Math.max(0, Math.floor((v.y - h - m[3]) / d));
    for (let y = y0; y < rows.length && y * d + m[3] < v.y + h; y++) for (let x = x0; x < rows[y].length && x * d + m[2] < v.x + w; x++) if (+rows[y][x] && !(above && hides(above, m[2] + x * d, m[3] + y * d, d))) out.push({ key: `${m[1]}/${k}/${x}_${y}`, name: m[1], k, x, y, at: [m[2] + x * d, m[3] + y * d, d] });
    if (out.length * SIDE * SIDE <= budget() * .8) return out;
  }
  return null;
}
const hides = (m, x, y, d) => { if (!SHARP[m[1]]) return false; const [res, , [rows]] = SHARP[m[1]], c = res * SIDE; for (let j = Math.floor((y - m[3]) / c); j * c + m[3] < y + d; j++) for (let i = Math.floor((x - m[2]) / c); i * c + m[2] < x + d; i++) if (rows[j]?.[i] !== "2") return false; return true; };   // nothing of a lower map shows through here
const sharpNow = v => { const l = [...westOf(v), ...layersOf(scanOf(year))]; return l.map((m, i) => [m, squaresFor(m, v, l[i + 1])]); }, sharpWanted = () => fadeAt(view.s) > 0 ? sharpNow({ ...view, z: view.s }).flatMap(l => l[1] || []) : [];
const sharpKey = v => sharpNow(v).map(([, l]) => l ? l.length && l[0].k + ":" + l.map(q => squares.get(q.key)?.pic ? 1 : 0).join("") : "").join();
const sharpOnItsWay = () => sharpWanted().some(q => !squares.get(q.key)?.done);
function wantSharp() {   // only when the map lies still and the year has rested
  if (performance.now() - turned < REST) return;
  for (const q of sharpWanted()) { const s = squares.get(q.key); if (s) { s.used = performance.now(); continue; } const n = { used: performance.now(), name: q.name }; squares.set(q.key, n); load(fileOf(q.name, q.k, q.x, q.y)).then(im => { waiting.push([q.key, n, im]); mixSharp(); }, () => { n.done = true; repaint(); }); }
}
async function mixSharp() {   // one square at a time, so the page never freezes
  if (mixing) return; mixing = true; let t = performance.now();
  while (waiting.length) {
    const [key, n, im] = waiting.shift(); if (squares.get(key) !== n) continue; if (!sharpWanted().some(q => q.key === key)) { squares.delete(key); continue; }   // the reader has moved on
    n.pic = colourIn(im, n.name); n.done = true; await breathe(); if (performance.now() - t > 400) { t = performance.now(); repaint(); }
  }
  mixing = false; repaint(); let left = budget() / SIDE / SIDE; const keep = new Set(sharpWanted().map(q => q.key));
  for (const [key, s] of [...squares].filter(q => q[1].pic).sort((a, b) => b[1].used - a[1].used)) if (--left < 0 && !keep.has(key)) { s.pic.width = 0; squares.delete(key); }
}
/* Draws one old map: the squares when all are there, or the whole sheet with those that have come on top. Every square is set on whole pixels, so no seams show. */
function drawSheet(ctx, m, v, fade, above, dpr) {
  const list = squaresFor(m, v, above) || [], have = list.filter(q => squares.get(q.key)?.pic), all = list.length && have.length === list.length, e = EDGE_PX(), k = dpr * v.s, ox = dpr * (W / 2 + e) - v.x * k, oy = dpr * (H / 2 + e) - v.y * k; ctx.globalAlpha = fade; ctx.imageSmoothingQuality = slow ? "medium" : "high";
  if (!all || !reach(list, m, v)) ctx.drawImage(sheet(m[1]), m[2], m[3], m[4] - m[2], m[5] - m[3]);
  if (!all && fade < 1) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); for (const q of have) { const [x, y, d] = q.at, a = Math.round(x * k + ox), b = Math.round(y * k + oy); ctx.drawImage(squares.get(q.key).pic, a, b, Math.round((x + d) * k + ox) - a, Math.round((y + d) * k + oy) - b); } ctx.restore();
}
const reach = (list, m, v) => { const e = EDGE_PX(), w = (W / 2 + e) / v.s, h = (H / 2 + e) / v.s, x = list.flatMap(q => [q.at[0], q.at[0] + q.at[2]]), y = list.flatMap(q => [q.at[1], q.at[1] + q.at[2]]); return Math.min(...x) <= Math.max(m[2], v.x - w) && Math.max(...x) >= Math.min(m[4], v.x + w) && Math.min(...y) <= Math.max(m[3], v.y - h) && Math.max(...y) >= Math.min(m[5], v.y + h); };   // the squares go as far as the picture does
const widths = new Map();
function drawPlaces() {
  const ctx = pen, dpr = dprNow(), e = EDGE_PX(), w0 = W + 2 * e, h0 = H + 2 * e; sizeTo(names, Math.round(w0 * dpr), Math.round(h0 * dpr)); names.style.cssText = `left:${-e}px;top:${-e}px;width:${w0}px;height:${h0}px`;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, names.width, names.height);
  ctx.setTransform(dpr, 0, 0, dpr, dpr * e, dpr * e); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  const used = labelBoxes.map(b => [b[0] + b[2] / 2, b[1] + b[3] / 2, b[2] / 2]).concat([[180, H - 12, 185]]), ends = new Set(marks.ends.map(q => q.n)), crowd = netPts(), printed = year >= 1979 && sharp() ? .075 : .12;   // from this zoom the names on the old map itself can be read. The sheets from 1979 on have the largest
  for (const p of N.places) {
    if (ends.has(p.n) || year < p.from || year > p.to) continue;
    if (view.s < p.s || (view.s > printed && scanOf(year)[1] && fadeAt(view.s) > .5)) continue;
    let [x, y] = toScreen(p.x, p.y); if (x < -e || y < -e || x > W + e || y > H + e) continue;
    ctx.font = `${p.w ? "italic " : ""}500 ${p.r === 1 ? 14 : 12.5}px ${C.txt}`;
    let w = widths.get(p); if (!w) widths.set(p, w = ctx.measureText(p.n).width / 2 + 7);
    const taken = (a, b) => used.some(u => Math.abs(u[0] - a) < u[2] + w && Math.abs(u[1] - b) < 17);
    if (!p.w) { let best = null; for (const [dx, dy] of [[0, 0], [0, -15], [0, 15], [w * .6, 0], [-w * .6, 0], [0, -28], [0, 28], [w * 1.1, 0], [-w * 1.1, 0], [w * 1.7, 0], [-w * 1.7, 0]]) { const n = crowd(x + dx - w, y + dy - 11, x + dx + w, y + dy + 11) * 3 + (Math.abs(dx) + Math.abs(dy)) * .05 + (taken(x + dx, y + dy) ? 99 : 0); if (!best || n < best[0]) best = [n, dx, dy]; if (!n) break; } if (best[0] > 12) continue; x += best[1]; y += best[2]; }
    if (taken(x, y)) continue;
    used.push([x, y, w]); ctx.strokeStyle = p.w ? C.water : C.land; ctx.lineWidth = 3; ctx.strokeText(p.n, x, y); ctx.fillStyle = C.place; ctx.fillText(p.n, x, y);
  }
}
/* How many screen points, at most ~10 px apart along every visible line, are inside a box. For label placement. Points are sorted into squares of 32 px, so a box only looks at its own. */
let crowdKey = "", crowdNow = null, drawing = 0; const CELL = 32;
function netPts() {
  const key = [view.x, view.y, view.s, W, H, drawing].join(); if (key === crowdKey) return crowdNow; crowdKey = key;
  const cols = Math.ceil((W + 40) / CELL) + 1, rows = Math.ceil((H + 40) / CELL) + 1, grid = new Array(cols * rows), s = view.s, ox = W / 2 - view.x * s, oy = H / 2 - view.y * s;
  for (const g of segs) {
    if (!g.on || g.box[2] * s + ox < -20 || g.box[0] * s + ox > W + 20 || g.box[3] * s + oy < -20 || g.box[1] * s + oy > H + 20) continue;
    let ax = g.p[0][0] * s + ox, ay = g.p[0][1] * s + oy;
    for (let i = 1; i < g.p.length; i++) { const bx = g.p[i][0] * s + ox, by = g.p[i][1] * s + oy, n = Math.min(60, Math.ceil(Math.hypot(bx - ax, by - ay) / 10)); for (let j = 0; j < n; j++) { const x = ax + (bx - ax) * j / n, y = ay + (by - ay) * j / n; if (x > -20 && y > -20 && x < W + 20 && y < H + 20) (grid[((y + 20) / CELL | 0) * cols + ((x + 20) / CELL | 0)] ||= []).push(x, y); } ax = bx; ay = by; }
  }
  const col = v => Math.max(0, Math.min(cols - 1, (v + 20) / CELL | 0)), row = v => Math.max(0, Math.min(rows - 1, (v + 20) / CELL | 0));
  return crowdNow = (x0, y0, x1, y1) => { let n = 0; for (let r = row(y0), re = row(y1); r <= re; r++) for (let c = col(x0), ce = col(x1); c <= ce; c++) { const q = grid[r * cols + c]; if (q) for (let i = 0; i < q.length; i += 2) if (q[i] > x0 && q[i] < x1 && q[i + 1] > y0 && q[i + 1] < y1) n++; } return n; };
}
let raf = 0, onlyMoving = true, shown = null;   // shown: the view the lines and labels were last drawn for
/* While the map is dragged, everything on it is one finished picture that is only moved. */
function paint(moving = false) {
  clampView();
  if (moving && shown && shown.s === view.s && pic && pic.s === view.s && covers(pic, view)) { stage.style.transform = `translate(${(shown.x - view.x) * view.s}px,${(shown.y - view.y) * view.s}px)`; return; }
  stage.style.transform = ""; shown = { ...view };
  world.setAttribute("transform", `translate(${W / 2 - view.x * view.s} ${H / 2 - view.y * view.s}) scale(${view.s})`); under.style.setProperty("--k", 1 / view.s);
  drawOver(); placeBase(moving); drawPlaces();
}
const repaint = (moving = false) => { onlyMoving &&= moving; if (!raf) raf = requestAnimationFrame(() => { const m = onlyMoving; raf = 0; onlyMoving = true; paint(m); }); };

function boundsOf(list) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const s of list) { if (s.box) { const q = s.box; a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[2]); d = Math.max(d, q[3]); continue; } for (const [x, y] of s.p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } } return [a, b, c, d]; }
function fitTarget(b, pad = W < 620 ? .06 : .13, maxS = .42) {
  const w = Math.max(300, b[2] - b[0]), h = Math.max(300, b[3] - b[1]);
  return { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, s: Math.max(minS(), Math.min(maxS, W * (1 - 2 * pad) / w, H * (1 - 2 * pad) / h)) };
}
/* The whole network in view, clear of the legend: moved a little, or a bit smaller when that is not enough. */
function overview(list) {
  const t = fitTarget(boundsOf(list)), key = $("#legend"); if (narrow.matches || !key.offsetWidth) return t;
  const b = boundsOf(list), lw = key.offsetWidth + 34, lh = key.offsetHeight + 34, pts = list.flatMap(s => s.p), M = 34;
  for (const k of [1, .94, .88, .82, .76, .7, .64, .58, .52]) {
    const s = Math.max(minS(), t.s * k), left = W / 2 + (b[0] - t.x) * s - M, up = H / 2 + (b[1] - t.y) * s - M, hidden = (dx, dy) => pts.some(([x, y]) => (x - t.x) * s + W / 2 - dx > W - lw && (y - t.y) * s + H / 2 - dy > H - lh), ways = [];
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) ways.push([Math.max(0, left) * i / 6, Math.max(0, up) * j / 6]);
    const way = ways.sort((p, q) => p[0] + p[1] - q[0] - q[1]).find(([dx, dy]) => !hidden(dx, dy)); if (way) return { x: t.x + way[0] / s, y: t.y + way[1] / s, s };
    if (s === minS()) break;
  }
  return t;
}
/* Is part of the network under the legend now? */
const covered = list => { const key = $("#legend"); if (narrow.matches || !key.offsetWidth) return false; const x0 = W - key.offsetWidth - 20, y0 = H - key.offsetHeight - 20; return list.some(s => s.p.some(p => { const [x, y] = toScreen(...p); return x > x0 && y > y0; })); };
function flyTo(t, ms = 650) {
  cancelAnimationFrame(anim); if (calm.matches || document.hidden || !ms) { Object.assign(view, t); paint(); layoutCallouts(); return; }
  const a = { ...view }, t0 = performance.now(); callouts.style.opacity = 0; Object.assign(view, t); clampView(); aim = { ...view }; Object.assign(view, a);
  const step = now => { const u = Math.min(1, (now - t0) / ms), e = 1 - (1 - u) ** 3; view.s = a.s * (t.s / a.s) ** e; view.x = a.x + (t.x - a.x) * e; view.y = a.y + (t.y - a.y) * e; if (u < 1) { paint(true); anim = requestAnimationFrame(step); } else { aim = null; paint(); layoutCallouts(); } };
  anim = requestAnimationFrame(step);
}
function followNetwork(force) {
  const shown = segs.filter(s => { const t = stateAt(s, year); return t.live || t.gone; }); if (!shown.length) return false;
  const b = boundsOf(shown), t = overview(shown), [ax, ay] = toWorld(0, 0), [cx, cy] = toWorld(W, H);
  const inside = b[0] > ax && b[1] > ay && b[2] < cx && b[3] < cy;
  if (!force && inside && t.s / view.s < 1.3 && !covered(shown)) return false;           // leave the camera alone for small changes
  flyTo(t); return true;
}
function setFollow(v) { follow = v; map.classList.toggle("free", !v); $("#fit").setAttribute("aria-pressed", v); }

/* ---------- network layer ---------- */
/* Separate layers, so a casing never cuts into a neighbouring line at a junction. The metro covers the light rail where they share track, and trams go on top: they run in the street above the tunnels. Depot tracks and loops go below all of them. */
const under = sv("g"), side = sv("g"), lines = sv("g"), cores = sv("g"), metro = sv("g"), metroCores = sv("g"), street = sv("g"), route = sv("g", { id: "route" }); world.append(under, side, lines, cores, metro, metroCores, street, route);
for (const s of [...segs].sort((a, b) => b.len - a.len)) {
  const d = s.parts.map(q => "M" + q.map(p => p.join(" ")).join("L")).join("");   // a yard has several tracks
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
  trains?.draw();
  drawing++; shown = null;   // labels and pins must be drawn again, not just moved
  const st = new Map(segs.map(s => [s, stateAt(s, year)]));
  for (const [s, t] of st) {
    s.on = t.live || t.gone; const cls = ["seg"];
    if (t.live) { cls.push("live", t.mode); if (t.isNew) cls.push("new"); if (t.conv || t.elec || t.back) cls.push("conv"); if (t.stopped) cls.push("stopped"); if (t.co) cls.push(t.co); if (t.horse) cls.push("horse"); if (t.susp && !t.yard) cls.push("susp"); if (t.side || t.yard) cls.push(s.depot === 3 ? "loop" : "depot"); }
    else if (t.gone) cls.push("gone"); else if (t.past) cls.push("ghost");
    if (focusIds?.has(s.id)) cls.push("focus");
    const c = cls.join(" "); if (s.cls !== c) { s.cls = c; for (const g of [s.u, s.g, s.c]) g.setAttribute("class", c); }
    const red = t.live && t.mode === "metro", layer = t.live && (t.side || t.yard) ? side : red ? metro : t.live && t.mode === "tram" ? street : lines, core = red ? metroCores : cores; if (s.g.parentNode !== layer) layer.append(s.g); if (s.c.parentNode !== core) core.append(s.c);
  }
  const live = segs.filter(s => st.get(s).live), added = segs.filter(s => st.get(s).isNew), gone = segs.filter(s => st.get(s).gone);
  marks = { arrows: [], pins: [], swaps: [], ends: lineEnds(live.filter(s => !st.get(s).susp && !s.depot)).concat(live.filter(s => s.depot === 1).map(s => ({ p: s.p.at(-1), n: s.ends[1], s }))) };
  for (const s of oneWayNew(year)) marks.arrows.push(s);
  const list = pinned(year);
  list.forEach(e => { if (e.n) { const p = anchor(e); marks.pins.push({ e, x: p[0], y: p[1] }); } });
  for (const e of list) { const o = e.segs.map(i => byId[i]).filter(Boolean), a = o.filter(s => s.yc === year), b = o.filter(s => s.yo === year); if (e.type === "reroute" && a.length && b.length) marks.swaps.push([mid(a), mid(b)]); }
  if (line) drawRoute();
  if (year === lastDrawn) return; lastDrawn = year;
  for (const s of added) { s.halo.setAttribute("stroke-dasharray", 1); s.halo.classList.add("go"); s.halo.classList.toggle("b"); }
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
/* Where the track stops, and also where a line stops although another one runs on (years in s.te). */
function lineEnds(live) { const l = termini(live); return l.concat(live.filter(s => s.te.some(([a, b]) => a <= year && b > year)).map(s => ({ p: s.p.at(-1), n: s.ends[1], s })).filter(q => !l.some(e => dist2(e.p, q.p) < 80 * 80))); }
function termini(live) {
  const nodes = []; for (const s of live) {
    let other = null;   // the two ends of a short stretch are never the same place
    for (const [p, n] of [[s.p[0], s.ends[0]], [s.p.at(-1), s.ends[1]]]) { let hit = nodes.filter(q => q !== other && dist2(q.p, p) < 80 * 80).sort((a, b) => dist2(a.p, p) - dist2(b.p, p))[0]; if (hit) hit.c++; else nodes.push(hit = { p, n, c: 0, s }), hit.c = 1; other = hit; }
  }
  return nodes.filter(q => q.c === 1 && !near(q.p, live.filter(s => s !== q.s), 60));
}

/* Screen positions for pins, nudged apart so no two overlap. */
function pinSpots() {
  const q = marks.pins.filter(p => notes || narrow.matches || p.e === sticky).map(p => { const [x, y] = toScreen(p.x, p.y); return { p, x, y }; });
  for (let n = 0; n < 12; n++) { let hit = false; for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) { let dx = q[j].x - q[i].x, dy = q[j].y - q[i].y, d = Math.hypot(dx, dy); if (d >= 22) continue; hit = true; if (d < .5) { dx = Math.cos(j * 2.4); dy = Math.sin(j * 2.4); d = 1; } const m = (22.5 - Math.min(d, 22)) / 2 / d; q[i].x -= dx * m; q[i].y -= dy * m; q[j].x += dx * m; q[j].y += dy * m; } if (!hit) break; }
  return q;
}
/* ---------- overlay: arrows, termini, callouts ---------- */
function arrowPath(x, y, a, r) { const c = Math.cos(a), s = Math.sin(a), q = (u, v) => `${(x + u * c - v * s).toFixed(1)} ${(y + u * s + v * c).toFixed(1)}`; return `M${q(r, 0)}L${q(-r * .75, r * .82)}L${q(-r * .3, 0)}L${q(-r * .75, -r * .82)}Z`; }
function drawOver() {
  const all = document.createDocumentFragment(), add = (t, a, txt) => { const e = sv(t, a); if (txt) e.textContent = txt; all.append(e); return e; };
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
  const spots = pinSpots(), used = [...narrow.matches ? [[0, H - 22, 215, 22], [W - 58, H - 58, 58, 58]] : [[W - 52, 0, 52, 118], [W - $("#legend").offsetWidth - 16, H - $("#legend").offsetHeight - 16, 400, 400]], ...(folded() ? [[0, 0, $("#panel").offsetWidth + 18, $("#panel").offsetHeight + 18]] : []), ...spots.map(({ x, y }) => [x - 10, y - 10, 20, 20])], clash = b => used.some(u => b[0] < u[0] + u[2] && b[0] + b[2] > u[0] && b[1] < u[1] + u[3] && b[1] + b[3] > u[1]);
  for (const q of marks.ends) { const [x, y] = toScreen(...q.p); used.push([x - 5, y - 5, 10, 10]); }
  const crowd = netPts();
  for (const q of [...marks.ends].sort((a, b) => b.s.len - a.s.len)) {
    const [x, y] = toScreen(...q.p); if (x < 0 || y < 0 || x > W || y > H || (q.s.depot && view.s < .16)) continue;
    add("circle", { cx: x, cy: y, r: 3.6, style: "fill:var(--panel);stroke:var(--ink);stroke-width:2" });
    const w = q.n.length * 6.7 + 6; let best = null;
    for (const [bx, by, an, ax, ay] of [[x + 8, y - 8, "start", 9, 4], [x - 8 - w, y - 8, "end", -9, 4], [x - w / 2, y + 7, "middle", 0, 19], [x - w / 2, y - 22, "middle", 0, -10]]) { const b = [bx, by, w, 16]; if (clash(b) || bx < 4 || bx + w > W - 4) continue; const c = crowd(bx, by, bx + w, by + 16); if (!best || c < best[0]) best = [c, b, an, ax, ay]; }
    if (!best) continue; used.push(best[1]); add("text", { x: x + best[3], y: y + best[4], "text-anchor": best[2] }, q.n);
  }
  labelBoxes = used;
  for (const c of placed) {
    const spot = spots.find(q => q.p === c.pin); if (!spot) continue; const { x, y } = spot, bx = x + c.dx, by = y + c.dy, ex = Math.max(bx, Math.min(bx + c.w, x)), ey = Math.max(by, Math.min(by + c.h, y)), L = Math.hypot(x - ex, y - ey);
    c.box.style.transform = `translate(${bx}px,${by}px)`;
    if (L > 14) { const u = (L - 12) / L, tx = ex + (x - ex) * u, ty = ey + (y - ey) * u, col = c.k === "o" ? "--open" : c.k === "c" ? "--close" : "--ink2"; add("path", { d: `M${ex} ${ey}L${tx} ${ty}`, style: `stroke:var(--land);stroke-width:4.5` }); add("path", { d: `M${ex} ${ey}L${tx} ${ty}`, style: `stroke:var(${col});stroke-width:1.8` }); }
  }
  for (const { p, x, y } of spots) { add("circle", { cx: x, cy: y, r: 9.5, style: `fill:var(${kindVar(p.e)});stroke:var(--land);stroke-width:2` }); add("text", { x, y: y + 4, "text-anchor": "middle", style: "fill:#fff;stroke:none;font-size:11.5px;font-weight:700" }, String(p.e.n)); }
  over.replaceChildren(all);
}
const kindVar = e => e.kind === "o" ? "--open" : e.kind === "c" ? "--close" : "--ink2";
let placed = [], labelBoxes = [], notes = true;
/* The text boxes can be switched off. The numbered dots stay, as they match the list. */
function showNotes(on, save) {
  notes = on; $("#notes").setAttribute("aria-pressed", on);
  if (save) { layoutCallouts(); try { localStorage.setItem("notes", on ? 1 : 0); } catch { /* storage switched off */ } }
}
/* Phones have room for one box only: the change the reader has picked. It is shown on every screen, also when the boxes are switched off. */
function layoutCallouts() {
  if (stage.style.transform) paint();
  callouts.replaceChildren(); placed = []; drawOver(); if (line || !sticky && (narrow.matches || !notes)) return; const small = W < 620, max = small ? (H < 360 ? 2 : 3) : 7;
  const spots = pinSpots(), pins = spots.map(({ p, x, y }) => ({ ...p, pin: p, q: [x, y] })).filter(p => p.q[0] > 0 && p.q[1] > 0 && p.q[0] < W && p.q[1] < H && (p.e === sticky || notes && !narrow.matches)).sort((a, b) => (b.e === sticky) - (a.e === sticky) || b.e.imp - a.e.imp || a.e.n - b.e.n).slice(0, max);
  const crowd = netPts();
  const no = [narrow.matches ? [W - 118, H - 70, 118, 70] : [W - 96, 0, 96, 96], narrow.matches ? [0, H - 22, W, 40] : [W - $("#legend").offsetWidth - 20, H - $("#legend").offsetHeight - 20, 400, 400]], boxes = [], card = $("#panel"); if (folded()) no.push([0, 0, card.offsetWidth + 24, card.offsetHeight + 24]);
  const hit = (a, b, m = 0) => a[0] < b[0] + b[2] + m && a[0] + a[2] + m > b[0] && a[1] < b[1] + b[3] + m && a[1] + a[3] + m > b[1];
  for (const p of pins) {
    const box = el("div", { className: "call " + (p.e.kind || "") }, el("b", { textContent: `${VERB[p.e.type] || T.event} ${fmtDate(p.e.date).replace(/ \d{4}$/, "").replace(/^\d{4}$/, "")}`.trim() }), p.e.title); callouts.append(box);
    const w = box.offsetWidth, h = box.offsetHeight; let best = null;
    for (const r of [34, 60, 95, 140, 195]) for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, cx = p.q[0] + Math.cos(a) * (r + w / 2), cy = p.q[1] + Math.sin(a) * (r + h / 2), b = [cx - w / 2, cy - h / 2, w, h];
      let cost = r * .12; if (b[0] < 8 || b[1] < 8 || b[0] + w > W - 8 || b[1] + h > H - 22) cost += 900;
      for (const n of no) if (hit(b, n)) cost += 500; for (const n of boxes) if (hit(b, n, 8)) cost += 800;
      for (const n of labelBoxes) if (hit(b, n, 2)) cost += 90;
      cost += 1.6 * crowd(b[0] - 4, b[1] - 4, b[0] + w + 4, b[1] + h + 4);
      if (!best || cost < best.cost) best = { cost, b };
    }
    if (best.cost > 480 && p.e !== sticky) { box.remove(); continue; }
    boxes.push(best.b); placed.push({ box, pin: p.pin, dx: best.b[0] - p.q[0], dy: best.b[1] - p.q[1], w, h, k: p.e.kind });
  }
  callouts.style.opacity = 1; drawOver();
}

/* ---------- panel ---------- */
const COLOR = { horse: "--horse", ks: "--ks", kes: "--tram", kks: "--kks" }, EDGE = { hkb: "--hkb", kes: "--tram", eb: "--eb", ak: "--ak", bb: "--bb", os: "--tram", all: "--suburban" };   // light rail is yellow, with the colour of the company round it
const swatch = (m, rail) => { const s = sv("svg", { width: 34, height: 12, viewBox: "0 0 34 12" }), l = (c, w, d) => s.append(sv("path", { d: "M2 6H32", style: `stroke:var(${c});stroke-width:${w};${d ? `stroke-dasharray:${d}` : "stroke-linecap:round"}` }));
  if (m === "tram") l("--tram", 3.4); if (m === "depot") l("--ink2", 1.8); if (rail && m === "all") { l("--suburban", 4.4); return s; } if (rail) { l(EDGE[m], 7.4); l("--suburban", 3); return s; } if (m === "metro") { l("--metro", 6); l("--panel", 1.5); }
  if (m === "train") { l("--train", 5); l("--panel", 2, "5 5"); }
  if (m === "horse") l("--horse", 3.4, "7 4"); else if (COLOR[m]) l(COLOR[m], 3.4); if (m === "gone") l("--close", 3.4, "7 5"); if (m === "ghost") s.append(sv("path", { d: "M2 6H32", style: "stroke:var(--ghost);stroke-width:2;stroke-dasharray:.1 4.4;stroke-linecap:round" })); if (m === "susp") s.append(sv("path", { d: "M3 6H32", style: "stroke:var(--ink2);stroke-width:3;stroke-dasharray:.1 6;stroke-linecap:round" }));
  if (m === "stopped") s.append(sv("path", { d: "M5 6H28", style: "stroke:var(--close);stroke-width:11;opacity:var(--glow2);stroke-linecap:round" }));
  if (m === "new") { s.append(sv("path", { d: "M5 6H28", style: "stroke:var(--open);stroke-width:11;opacity:var(--glow);stroke-linecap:round" })); } if (m === "loop") s.append(sv("circle", { cx: 17, cy: 6, r: 4.6, style: "fill:none;stroke:var(--tram);stroke-width:1.8" })); if (m === "way") s.append(sv("path", { d: arrowPath(17, 6, 0, 6), style: "fill:var(--open)" })); return s; };
/* Metres of track per company: street trams before the merger in 1924, and light rail. Horse trams, all run by one company, are counted apart. */
function companies(y, mode) { const c = {}; for (const s of segs) { const t = stateAt(s, y); if (t.live && !t.susp && !t.side && t.mode === mode && t.co) { const k = t.horse ? "horse" : t.co; c[k] = (c[k] || 0) + s.len; } } return c; }
const lineCompany = (y, n) => y >= 1924 ? "" : y < 1894 ? "horse" : !n || (n >= 4 && n <= 11) ? "ks" : n <= 3 ? "kes" : "joint";   // 1910: Blue took 1–3, Green 4 and up
/* The side panel can be folded away. A small card with the year then stays on the map; on phones there is no side panel to fold. */
const folded = () => !narrow.matches && $("#app").classList.contains("folded");
function fold(on, save) {
  $("#app").classList.toggle("folded", on); const b = $("#fold"), text = on ? T.unfold : T.fold; b.setAttribute("aria-expanded", !on); b.setAttribute("aria-label", text); b.title = text;
  if (save) try { localStorage.setItem("folded", on ? 1 : 0); } catch { /* storage switched off */ }
}
$("#prev").onclick = () => go(year - 1); $("#next").onclick = () => go(year + 1);   // phones: one year at a time, where the thumb is
$("#down").onclick = () => scrollTo({ top: map.offsetTop + map.offsetHeight, behavior: calm.matches ? "auto" : "smooth" });   // phones: past the map, to the text
$("#fold").onclick = () => fold(!folded(), true);
function drawPanel() {
  $("#year").textContent = year; const era = N.eras.findLast(e => e.from <= year); $("#era-name").textContent = era.name; $("#era-text").textContent = era.text.replaceAll("T-bane", "T-\u2060bane");   // never split at the hyphen
 
  const r = at(year), tot = $("#totals"); tot.replaceChildren();
  for (const m of ["tram", "suburban", "metro"]) {
    if (!r[m]) continue;
    const co = companies(year, m), split = Object.keys(co).length > 1, only = Object.keys(co)[0], horse = only === "horse" && !split;
    tot.append(el("div", { className: split ? "tot head" : "tot" }, split ? el("span") : swatch(horse || m === "suburban" ? only : m, m === "suburban"), horse ? T.horse : MODE[m], el("b", { textContent: km(r[m]) + " km" })));
    if (split) for (const c of m === "tram" ? ["horse", "ks", "kes", "kks"] : Object.keys(EDGE)) if (co[c]) tot.append(el("div", { className: "tot part" }, swatch(c, m === "suburban"), T.company[c][0], el("b", { textContent: km(co[c]) + " km" })));
  }
  tot.append(el("div", { className: "tot sum" }, el("span", { textContent: T.route }), el("b", { textContent: km(r.tram + r.suburban + r.metro) + " km" })));
  drawLoops(); drawFacts(); fillTab();
  const list = pinned(year), ol = $("#changes"), q = $("#quiet"); ol.replaceChildren(); q.replaceChildren(); const facts = N.notes.filter(n => n.from <= year && year <= n.to); q.hidden = list.length > 0 && !facts.length; $("#changes-title").textContent = list.length ? T.changed(year) : T.unchanged(year);
  for (const e of list) {
    const phone = narrow.matches, text = el("p", { textContent: e.text }), body = el("span", {}, el("span", { className: "t", textContent: e.title }), el("div", { className: "d", textContent: [VERB[e.type] || T.event, phone ? fmtDate(e.date).replace(/ ?\d{4}$/, "") : fmtDate(e.date)].filter(Boolean).join(" · ") }), phone ? null : text);
    const pin = el("span", { className: "pin " + (e.n ? e.kind || "" : "n"), textContent: e.n || "·" }), row = el(e.n || phone ? "button" : "div", { className: "ev" }, pin, body), src = e.src.length ? el("div", { className: "src" }, T.cites, ...e.src.flatMap(([n, u]) => [el("a", { href: u, target: "_blank", rel: "noopener", textContent: word(n) }), " "])) : null, photo = photoButton(e.id, e.title), snap = photo ? el("div", { className: "snap" }, photo) : null;
    if (phone) {   // title and date only; a tap opens the text
      const more = el("div", { className: "more", hidden: list.length > 1 }, text, e.n ? el("button", { className: "jump", textContent: T.show, onclick: () => focusEvent(e, row) }) : null, photo, src), mark = () => row.setAttribute("aria-expanded", !more.hidden);
      row.onclick = () => { more.hidden = !more.hidden; mark(); }; mark(); ol.append(el("li", {}, row, more)); continue;
    }
    if (e.n) { row.title = T.show; row.onclick = () => focusEvent(e, row); row.onpointerenter = () => setFocus(e.segs); row.onpointerleave = () => setFocus(sticky?.segs); }
    ol.append(el("li", {}, row, snap, src));
  }
  if (list.length && facts.length) q.append(el("h2", { textContent: T.also(year) })); for (const n of facts) q.append(el("div", { className: "note" }, el("strong", { textContent: n.title }), n.from < n.to ? el("div", { className: "d", textContent: `${n.from}–${n.to}` }) : "", el("p", { textContent: n.text }), el("div", { className: "src" }, T.cites, ...n.src.flatMap(([t, u]) => [el("a", { href: u, target: "_blank", rel: "noopener", textContent: word(t) }), " "]))));   // what else went on: not a change, so no number and no mark on the map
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
  $("#loops").replaceChildren(...seen.map(([s, all]) => { const [text, ask] = all.split("\n"); return el("li", {}, el("button", { title: T.show, onclick: () => { if (line) pickLine(null); setFollow(false); if (narrow.matches) { tab("year"); scrollTo(0, 0); } flyTo(fitTarget(boundsOf([s]), .3, .6)); } }, swatch("loop"), el("span", { textContent: text })),
    ask ? el("p", {}, ...ask.split(/(\S+@\S+)/).map(w => w.includes("@") ? el("a", { href: "mailto:" + w, textContent: w }) : w)) : null); }));   // the address is a link, so it can’t be inside the button
}
/* Line list: the exact year when known, otherwise the closest earlier list, clearly labelled. */
/* An older list gets a note only when at least 15 % of the track has opened or closed since. The heading always says which year it is from. */
function outdated(from, metro) {
  if (from === year) return false; const on = (s, y) => { const t = findState(s, y); return t.live && !t.susp && (t.mode === "metro") === metro; };
  let all = 0, changed = 0; for (const s of segs) if (!s.depot) { const a = on(s, from), b = on(s, year); if (a) all += s.len; if (a !== b) changed += s.len; }
  return changed >= .15 * all;
}
function drawLines() {
  const f = $("#view-lines"); f.replaceChildren();
  for (const [title, pick] of [[T.tramLines, m => m !== "metro"], [T.metroLines, m => m === "metro"]]) {
    const s = listFor(pick("metro")), hasMetro = at(year).metro > 0; if (!s || (pick("metro") && !hasMetro)) continue;
    const notes = []; if (outdated(s.y, pick("metro"))) notes.push(T.older); if (s.no && !pick("metro")) notes.push(T.noEkeberg);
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
const RAN = { eb: [[1964, "eb"], [1973, "os"]], west: [[1974, "hkb"], [Y1, "all"]], east: [[1923, "kes"], [1943, "bb"], [1973, "os"]] };
const carSwatch = m => { if (!RAN[m]) return swatch(m); const c = RAN[m].find(([y]) => year <= y); return c ? swatch(c[1], true) : swatch("tram"); };
/* A real photo of a vehicle type or an event. It is only fetched when someone asks for it. */
const CAMERA = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7 5l1-1.8h4L13 5h3.2A1.3 1.3 0 0 1 17.5 6.300v8.400a1.3 1.3 0 0 1-1.3 1.300H3.800a1.3 1.3 0 0 1-1.3-1.300V6.300A1.3 1.3 0 0 1 3.8 5z"/><circle cx="10" cy="10.3" r="2.9"/></svg>';
function photoButton(id, name) {
  const p = N.photos[id]; if (!p) return null;
  const b = p.link ? el("a", { className: "photo", href: p.link, target: "_blank", rel: "noopener", title: X.photos[id] + ". " + T.photoAt(p.site) }) : el("button", { className: "photo", onclick: () => showPhoto(id, name) });
  b.innerHTML = CAMERA; b.append(T.photo + (p.link ? " ↗" : "")); b.setAttribute("aria-label", `${T.photo}: ${name}` + (p.link ? `. ${T.photoAt(p.site)}` : "")); return b;
}
function showPhoto(id, name) {
  const p = N.photos[id], d = $("#photo"), im = el("img", { alt: X.photos[id], width: p.w, height: p.h }), box = el("div", { className: "shot" }, im);
  for (const [e, k] of [[box, "--ratio"], [d, "--fit"]]) e.style.setProperty(k, p.w / p.h); im.onload = () => box.classList.add("ready"); im.onerror = () => box.replaceChildren(el("p", { textContent: T.photoFail })); im.src = p.img;
  const link = (u, t) => u ? el("a", { href: u, target: "_blank", rel: "noopener", textContent: t }) : t;
  d.replaceChildren(el("button", { className: "shut", ariaLabel: T.closePhoto, textContent: "×", onclick: () => d.close() }), box,
    el("div", { className: "cap" }, el("h2", { textContent: name }), el("p", { textContent: X.photos[id] }), el("small", {}, T.photoBy, link(p.page, p.by.replace("Unknown author", T.photoUnknown)), " · ", link(p.licUrl, T.licence[p.lic] || p.lic))));
  d.setAttribute("aria-label", name); d.showModal();
}
$("#photo").onclick = e => { if (e.target === e.currentTarget) e.currentTarget.close(); };   // a click beside the photo closes it
$("#photo").onclose = e => e.currentTarget.replaceChildren();
/* Vehicle types in use, grouped by the kind of line they ran on. */
function drawCars() {
  const v = $("#view-cars"), on = N.cars.map((c, i) => ({ ...c, i })).filter(c => c.from <= year && (c.to || Y1) >= year);
  v.replaceChildren(el("h2", { textContent: T.carsIn(year) }));
  N.carModes.forEach((m, g) => {
    const list = on.filter(c => c.g === g).sort((a, b) => b.from - a.from); if (!list.length) return;
    v.append(el("h3", {}, carSwatch(m), X.carGroups[g].findLast(([y]) => y <= year)[1]), el("ul", { className: "cars" }, ...list.map(c => {
      const [name, text] = X.cars[c.i], tag = c.from === year ? T.carNew : c.to === year && !c.open && year < Y1 ? T.carLast : null;
      const pic = el("div", { className: "pic" }); pic.innerHTML = window.CARS[c.icon];
      return el("li", {}, el("div", { className: "look" }, pic, photoButton(c.photo || c.icon, name)), el("div", { className: "car" }, el("b", { textContent: name }), el("span", { textContent: `${c.from}–${c.open ? "?" : c.to || ""}` }), tag ? el("em", { className: c.from === year ? "o" : "c", textContent: tag }) : null),
        el("p", { textContent: text + (c.open ? " " + T.carKnown(c.to) : "") }), el("div", { className: "src" }, T.cites, ...c.src.flatMap(([n, u]) => [el("a", { href: u, target: "_blank", rel: "noopener", textContent: word(n) }), " "])));
    })));
  });
}
let sticky = null;
function setFocus(ids) { if (line) ids = null; focusIds = ids?.length ? new Set(ids) : null; $("#net").classList.toggle("focus", !!focusIds); for (const s of segs) { s.cls = null; for (const g of [s.u, s.g, s.c]) g.classList.toggle("focus", !!focusIds?.has(s.id)); } }
function focusEvent(e, row) {
  if (narrow.matches) { tab("year"); scrollTo(0, 0); }
  if (line) { setLine(null); setFollow(wasFollowing); drawNetwork(); }
  document.querySelectorAll(".ev.on").forEach(x => x.classList.remove("on")); if (sticky === e) { sticky = null; setFocus(null); followNetwork(true); return; }
  sticky = e; row.classList.add("on"); setFocus(e.segs); setFollow(false); const l = e.segs.map(i => byId[i]).filter(Boolean); 
  if (!l.length) return flyTo({ x: e.at[0], y: e.at[1], s: .3 }); const b = boundsOf(l), [x, y] = anchor(e); flyTo(fitTarget([Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], .24, .5));   // the number too, which can lie outside the stretches
}
/* From the list of all changes: the year, the place on the map and the text. A change without a place opens its text, which phones have in this same tab. */
function showEvent(e, y, from) {
  picked = { y, from, top: from.getBoundingClientRect().top };
  const stay = narrow.matches && !e.n; if (!stay) tab("year"); if (line) pickLine(null); go(y); sticky = null; const row = $("#changes").children[pinned(y).indexOf(e)].firstElementChild;
  if (e.n) focusEvent(e, row); else { followNetwork(true); document.querySelectorAll(".ev.on").forEach(x => x.classList.remove("on")); if (!stay) row.classList.add("on"); else if (row.getAttribute("aria-expanded") === "false") row.click(); }
  if (narrow.matches) scrollTo(0, 0); else row.scrollIntoView({ block: "nearest" });
}
function buildAll() {
  const v = $("#view-all"); v.append(el("h2", { textContent: T.allTitle }), el("p", { className: "d", textContent: T.allIntro }));
  for (const r of perYear) { const y = r.y; if (!r.up && !r.down && !pinned(y).length) continue; v.append(el("h3", {}, el("button", { textContent: y, onclick: () => { tab("year"); go(y); if (narrow.matches) scrollTo(0, 0); } })), el("div", { className: "k", textContent: `${T.updown(km(r.up), km(r.down))}. ${T.inService(km(r.tram), km(r.suburban), km(r.metro))}` }), el("ul", {}, ...pinned(y).map(e => el("li", {}, el("button", { title: T.show, onclick: ev => showEvent(e, y, ev.currentTarget) }, el("span", { className: "k " + (e.kind || ""), textContent: VERB[e.type] || T.event }), el("span", { textContent: e.title })))))); }
}
function buildAbout() { const v = $("#view-about"); v.innerHTML = X.about; const t = v.querySelector("#uncertain"); if (t) for (const s of segs.filter(s => s.conf === "low")) t.append(el("tr", {}, el("td", { textContent: s.name }), el("td", { textContent: `${fmtDate(s.open)} – ${s.close ? fmtDate(s.close) : T.today}` }))); }
/* Tabs are filled when they are open, and only when the year has changed since the last time. */
let open = "year"; const filled = {};
function fillTab() {
  const key = open === "lines" || open === "cars" ? year : 1; if (filled[open] === key) return; filled[open] = key;
  if (open === "lines") { drawLines(); if (line) setLine(line); }
  if (open === "cars") { if (window.CARS) drawCars(); else need("cars").then(() => { if (open === "cars") drawCars(); }, () => { filled.cars = null; }); }
  if (open === "all") buildAll(); if (open === "about") buildAbout();
}
const TABS = ["year", "lines", "cars", "all", "about"];
let aboutAt = 0, picked = null;   // phones: how far down "Om" was read, and the change that was last picked in the list, with its height in the window
function tab(id) { hideTip(); const again = id === open; if (narrow.matches && open === "about") aboutAt = scrollY; open = id; fillTab(); for (const k of TABS) { const on = k === id; $("#tab-" + k).setAttribute("aria-selected", on); $("#tab-" + k).tabIndex = on ? 0 : -1; $("#view-" + k).hidden = !on; } $("#app").classList.toggle("reading", id === "all" || id === "about"); $("#app").dataset.tab = id;  if (narrow.matches) { const back = !again && (id === "about" ? aboutAt : id === "all" && picked?.y === year ? picked.from.getBoundingClientRect().top + scrollY - picked.top : 0); scrollTo(0, back || 0); } }   // these two are about all years: phones hide the map and the timeline
for (const k of TABS) $("#tab-" + k).onclick = () => tab(k);
$(".tabs").onkeydown = e => { const o = TABS, i = o.findIndex(k => $("#tab-" + k) === document.activeElement), n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (i < 0 || !n) return; const k = o[(i + n + o.length) % o.length]; tab(k); $("#tab-" + k).focus(); e.stopPropagation(); };
/* Two groups: what the lines are, and what happened to them. */
function drawLegend() {
  const st = segs.map(s => stateAt(s, year)), L = T.legend, co = companies(year, "tram"), rail = companies(year, "suburban"), running = f => st.some(t => t.live && !t.susp && f(t));
  const row = (m, text, show, small, rail) => show && el("div", { className: "row" }, swatch(m, rail), el("span", { textContent: text }, small ? el("small", { textContent: small }) : null));
  const lines = [...["horse", "ks", "kes", "kks"].map(c => row(c, T.company[c][0], co[c], T.company[c][1])), row("tram", L.tram, running(t => t.mode === "tram" && !t.horse && !t.co)), ...Object.keys(EDGE).map(c => row(c, T.company[c][0], rail[c], T.company[c][1] ?? L.suburban, true)), row("metro", L.metro, running(t => t.mode === "metro")), row("train", L.train, trains?.any()), row("depot", L.depot, segs.some((s, i) => (s.depot && s.depot !== 3 && st[i].live) || st[i].yard))];
  const changes = [row("new", L.new, st.some(t => t.isNew && t.live || t.conv || t.elec || t.back)), row("way", L.way, oneWayNew(year).length), row("stopped", L.stopped, st.some(t => t.stopped)), row("gone", L.gone, st.some(t => t.gone)), row("susp", L.susp, st.some(t => t.susp && !t.yard)), row("ghost", L.ghost, st.some(t => t.past))];
  $("#legend").replaceChildren(...[lines, changes].map(g => g.filter(Boolean)).filter(g => g.length).map(g => el("div", { className: "grp" }, ...g)));
}

/* ---------- timeline ---------- */
const range = $("#range"), track = $("#track"), bars = $("#bars"); let THUMB = 16;
const tx = y => THUMB / 2 + (y - Y0) / (Y1 - Y0) * (trackW - THUMB); let trackW = track.clientWidth;
function drawBars() {
  if (!(trackW = track.clientWidth)) return; bars.replaceChildren(); if (narrow.matches) return drawLine(); THUMB = 16; const w = track.clientWidth, h = track.clientHeight, area = h - 23, base = Math.round(area * .64), up = base - 1, bw = Math.max(1.5, (w - THUMB) / (Y1 - Y0) - 1.6);
  const scale = Math.min(up / Math.max(...perYear.map(r => r.up)), (area - base - 1) / Math.max(1, ...perYear.map(r => r.down)));
  bars.append(sv("rect", { id: "cursor", x: 0, y: 0, width: 2, height: h - 20, rx: 1, style: "fill:var(--ink)" }), sv("path", { d: `M${THUMB / 2} ${base}H${w - THUMB / 2}`, style: "stroke:var(--line);stroke-width:1" }));
  for (const r of perYear) { const x = tx(r.y) - bw / 2; if (r.up) { const v = Math.max(1.5, r.up * scale); bars.append(sv("rect", { x, y: base - v - .5, width: bw, height: v, rx: Math.min(2, bw / 2), style: "fill:var(--open)" })); } if (r.down) { const v = Math.max(1.5, r.down * scale); bars.append(sv("rect", { x, y: base + .5, width: bw, height: v, rx: Math.min(2, bw / 2), style: "fill:var(--cut)" })); } }
  const step = w < 560 ? 25 : 10; for (let y = 1875; y <= Y1; y++) if (y === 1875 || y === Y1 || (y % step === 0 && y > 1880 + (step === 25 ? 5 : 0) && y < Y1 - (w < 1000 ? 10 : 5))) { const t = sv("text", { x: tx(y), y: h - 5, "text-anchor": y === 1875 ? "start" : y === Y1 ? "end" : "middle" }); t.textContent = y; if (y === 1875) t.setAttribute("x", 0); if (y === Y1) t.setAttribute("x", w); bars.append(t); }
  const left = track.getBoundingClientRect().left; ticks = [...bars.querySelectorAll("text")].map(t => { const q = t.getBoundingClientRect(); return [t, q.left - left, q.right - left]; }); half = $("#bubble").offsetWidth / 2;
  moveCursor();
}
/* Phones are too narrow for one bar a year: a line with years, and the chosen year is the handle. */
function drawLine() {
  THUMB = 44; ticks = []; bars.append(sv("path", { d: `M1.5 12H${trackW - 1.5}`, style: "stroke:var(--line);stroke-width:3;stroke-linecap:round" }));   // 44: the width of the handle in style.css
  for (const y of [1875, 1900, 1925, 1950, 1975, 2000, Y1]) { const t = sv("text", { x: tx(y), y: track.clientHeight - 2, "text-anchor": "middle" }); t.textContent = y; bars.append(t); }
  moveCursor();
}
let ticks = [], half = 20;   // measured once, so changing year does not make the browser lay out the page
function moveCursor() { const x = tx(year); $("#cursor")?.setAttribute("x", x - 1); const b = $("#bubble"); b.textContent = year; const at0 = Math.max(22, Math.min(trackW - 22, x)); b.style.left = at0 + "px"; for (const [t, l, r] of ticks) t.style.opacity = r > at0 - half - 3 && l < at0 + half + 3 ? 0 : 1; range.setAttribute("aria-valuetext", `${year}: ${T.updown(km(at(year).up), km(at(year).down))}`); }
const peek = $("#peek"), hidePeek = () => peek.hidden = true;
track.onpointermove = e => { const r = track.getBoundingClientRect(), x = e.clientX - r.left, y = Math.round(Y0 + (x - THUMB / 2) / (r.width - THUMB) * (Y1 - Y0)); if (e.buttons || y === year || y < Y0 || y > Y1) return hidePeek();   // the chosen year already has its own marker
  peek.textContent = y; peek.style.left = Math.max(12, Math.min(r.width - 12, x)) + "px"; peek.hidden = false; };
track.onpointerdown = track.onpointerleave = hidePeek;

/* ---------- tooltip on lines ---------- */
const tip = $("#tip"); const hideTip = () => tip.hidden = true;
function showTip(x, y, lines) { tip.replaceChildren(...lines.filter(Boolean).map((t, i) => el(i ? "span" : "b", { textContent: t, style: i ? "display:block" : "" }))); tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.transform = `translate(${Math.max(6, Math.min(W - w - 6, x + 14))}px,${Math.max(6, y + 16 + h > H ? y - h - 12 : y + 16)}px)`; }
function pick(px, py) {
  const [x, y] = toWorld(px, py), r = 11 / view.s; let best = null, bd = r * r;
  for (const s of segs) { if (x < s.box[0] - r || x > s.box[2] + r || y < s.box[1] - r || y > s.box[3] + r) continue; const t = stateAt(s, year); if (!t.live && !t.gone && !t.past) continue; const rank = t.live || t.gone ? 1 : 1.8;
    for (const p of s.parts) for (let i = 1; i < p.length; i++) { const d = segDist2(x, y, p[i - 1], p[i]) * rank; if (d < bd) { bd = d; best = s; } } }
  return best;
}
function hoverLine(e) {
  const m = map.getBoundingClientRect(), px = e.clientX - m.left, py = e.clientY - m.top, s = pick(px, py); if (!s) { hideTip(); return; }
  const t = stateAt(s, year), op = s.op.findLast(([d]) => yr(d) <= year)?.[1], pause = s.sus.find(([a, b]) => yr(a) <= year && (!b || yr(b) >= year));
  showTip(px, py, [s.name, s.depot === 4 ? T.siding : s.depot === 3 ? T.loop : s.depot || t.yard ? T.depot : `${t.horse ? T.horse : MODE[t.mode]}, ${s.line}`, T.opened(fmtDate(s.open)) + (s.close ? T.closed(fmtDate(s.close)) : ""), t.live && op ? T.runBy(op) + (COLOR[t.co] ? ` (${T.company[t.co][0]})` : "") : null, pause ? T.paused(fmtDate(pause[0]), pause[1] ? fmtDate(pause[1]) : T.ongoing, pause[2]) : null, s.conf === "low" ? T.unsure : null]);
}

/* Phones: a tap on a number tells what happened there. */
function pinTip(e) {
  const m = map.getBoundingClientRect(), px = e.clientX - m.left, py = e.clientY - m.top, near = pinSpots().map(q => [Math.hypot(q.x - px, q.y - py), q.p.e]).filter(q => q[0] < 22).sort((a, b) => a[0] - b[0])[0]; if (!near) return false;
  const v = near[1]; showTip(px, py, [v.title, `${VERB[v.type] || T.event} · ${fmtDate(v.date)}`, v.text]); return true;
}
/* ---------- year changes ---------- */
function go(y, opt = {}) {
  y = Math.max(Y0, Math.min(Y1, Math.round(y))); if (y === year && !opt.force) return; year = y; range.value = y; $("#prev").disabled = y === Y0; $("#next").disabled = y === Y1; I18N.keepYear(y); sticky = null; focusIds = null; $("#net").classList.remove("focus"); hideTip();
  const keep = line && lineNow(), inList = document.activeElement?.closest(".lines"); if (line && !keep) { setLine(null); setFollow(wasFollowing); } if (keep) line = keep;
  drawNetwork(); drawPanel(); if (keep) { setLine(keep); if (inList) document.querySelector('.lines [aria-pressed="true"]')?.focus({ preventScroll: true }); } drawLegend(); moveCursor(); $("#bg").textContent = backgroundText(); for (const k of ["year", "cars"]) $("#view-" + k).scrollTop = 0; placed = []; callouts.replaceChildren();
  if (!(follow && followNetwork(opt.force))) { paint(); clearTimeout(go.t); go.t = setTimeout(layoutCallouts, opt.drag ? 160 : 0); }
  clearTimeout(go.h); go.h = setTimeout(() => history.replaceState(null, "", "#" + y), 250);
}
let sliding = 0, slideTo = 0; const slide = y => { slideTo = y; sliding ||= requestAnimationFrame(() => { sliding = 0; go(slideTo, { drag: true }); }); };   // never more than one year per frame
range.oninput = () => slide(+range.value);
/* Touch screens: the marker follows the finger from anywhere on the timeline. The browser's own slider only moves when the handle itself is dragged, so style.css lets touches pass through it. */
const timeline = $("#time"); let finger = null;
const toFinger = e => { const r = track.getBoundingClientRect(); slide(Y0 + (e.clientX - r.left - THUMB / 2) / (r.width - THUMB) * (Y1 - Y0)); };
timeline.addEventListener("pointerdown", e => {
  if (finger !== null || e.button || getComputedStyle(range).pointerEvents !== "none" || e.clientX < track.getBoundingClientRect().left - 24) return;   // on wide screens the colour key is to the left of the line
  finger = e.pointerId; timeline.setPointerCapture(finger); toFinger(e);
});
timeline.addEventListener("pointermove", e => { if (e.pointerId === finger) toFinger(e); });
for (const k of ["pointerup", "pointercancel", "lostpointercapture"]) timeline.addEventListener(k, e => { if (e.pointerId === finger) finger = null; });
timeline.addEventListener("touchstart", e => { if (finger !== null && e.cancelable) e.preventDefault(); }, { passive: false });   // Safari: no going back a page when the finger starts at the edge, and no text selection
addEventListener("keydown", e => { if (e.key === "Escape" && line && !e.target.closest?.("dialog")) { pickLine(null); return; } if (e.target.closest?.("input,.tabs,dialog") || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === "ArrowRight") go(year + 1); else if (e.key === "ArrowLeft") go(year - 1); });
/* Safari on iPhone zooms on a double tap even with touch-action: manipulation. Stop the second tap, but let it still press what it hits. Two fingers still zoom. */
let tapAt = 0, tapFrom = null;
document.addEventListener("touchstart", e => { tapFrom = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
document.addEventListener("touchend", e => {
  const p = e.changedTouches[0], tap = tapFrom && !e.touches.length && Math.hypot(p.clientX - tapFrom[0], p.clientY - tapFrom[1]) < 12, quick = e.timeStamp - tapAt < 500;
  tapAt = tap ? e.timeStamp : 0; if (!tap || !quick || !e.cancelable) return;   // a swipe is not a tap
  e.preventDefault(); e.target.closest("button,a,summary")?.click();
}, { passive: false });
addEventListener("hashchange", () => { const y = +location.hash.slice(1); if (y >= Y0 && y <= Y1) go(y); });

/* ---------- pan and zoom ---------- */
let hoverAt = null; const ptr = new Map(); let pinch = 0, settle = 0, moved = false, start = [0, 0], lastTap = 0; const settled = () => { clearTimeout(settle); settle = setTimeout(() => { paint(); layoutCallouts(); }, 180); };
function zoomAt(px, py, f) { cancelAnimationFrame(anim); const [x, y] = toWorld(px, py); view.s = Math.min(1.1, Math.max(minS(), view.s * f)); view.x = x - (px - W / 2) / view.s; view.y = y - (py - H / 2) / view.s; setFollow(false); hideTip(); repaint(true); settled(); }
map.addEventListener("wheel", e => { e.preventDefault(); const m = map.getBoundingClientRect(); zoomAt(e.clientX - m.left, e.clientY - m.top, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0022))); }, { passive: false });
map.addEventListener("pointerdown", e => { if (e.target.closest("button,a,#legend")) return; map.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); map.classList.add("drag"); pinch = 0; if (ptr.size === 1) { moved = false; start = [e.clientX, e.clientY]; } });
map.addEventListener("pointermove", e => {
  const o = ptr.get(e.pointerId); if (!o) { if (e.pointerType === "mouse" && !e.target.closest("button,a,#legend")) { if (!hoverAt) requestAnimationFrame(() => { const q = hoverAt; hoverAt = null; if (q && !ptr.size) hoverLine(q); }); hoverAt = e; } else hideTip(); return; }
  if (!moved && ptr.size === 1 && e.pointerType !== "mouse" && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 7) return;   // a finger is never quite still
  moved = true;
  if (ptr.size === 1) { const dx = e.clientX - o[0], dy = e.clientY - o[1]; if (dx || dy) { cancelAnimationFrame(anim); view.x -= dx / view.s; view.y -= dy / view.s; if (Math.abs(dx) + Math.abs(dy) > 1) setFollow(false); hideTip(); repaint(true); settled(); } ptr.set(e.pointerId, [e.clientX, e.clientY]); }
  else { ptr.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = map.getBoundingClientRect(); if (pinch) zoomAt((a[0] + b[0]) / 2 - m.left, (a[1] + b[1]) / 2 - m.top, d / pinch); pinch = d; }
});
const wholeNetwork = () => { hideTip(); if (narrow.matches && sticky) { sticky = null; setFocus(null); } setFollow(true); wasFollowing = true; followNetwork(true); };
const drop = e => { const tap = e.type === "pointerup" && e.pointerType !== "mouse" && ptr.size === 1 && !moved; ptr.delete(e.pointerId); pinch = 0; if (!ptr.size) map.classList.remove("drag");
  if (tap) { const twice = e.timeStamp - lastTap < 320; lastTap = twice ? 0 : e.timeStamp; if (twice) wholeNetwork(); else if (!pinTip(e)) hoverLine(e); }
  else if (moved && !ptr.size && !follow && narrow.matches && view.s <= fitTarget(boundsOf(segs.filter(s => { const t = stateAt(s, year); return t.live || t.gone; }))).s * 1.05) wholeNetwork();   // phones have no buttons: zooming all the way out shows the whole network again
};
map.addEventListener("pointerup", drop); map.addEventListener("pointercancel", drop); map.addEventListener("pointerleave", e => { if (e.pointerType !== "mouse") return; hoverAt = null; hideTip(); });   // a finger leaves as soon as it is lifted: the box it opened stays until the next touch
$("#zin").onclick = () => zoomAt(W / 2, H / 2, 1.5); $("#zout").onclick = () => zoomAt(W / 2, H / 2, 1 / 1.5); $("#fit").onclick = wholeNetwork; $("#notes").onclick = () => showNotes(!notes, true);

/* ---------- start ---------- */
new ResizeObserver(() => { const w = map.clientWidth, h = map.clientHeight; if (!w || !h || w === W && h === H) return; W = w; H = h; if (follow) { Object.assign(view, overview(segs.filter(s => { const t = stateAt(s, year); return t.live || t.gone; }))); } paint(); layoutCallouts(); }).observe(map);
new ResizeObserver(drawBars).observe(track);
try { fold(localStorage.getItem("folded") === "1"); showNotes(localStorage.getItem("notes") !== "0"); } catch { fold(false); showNotes(true); }
readColors(); W = map.clientWidth; H = map.clientHeight;
const arrange = () => { (narrow.matches ? $("#key") : map).append($("#legend")); // on phones the legend is folded away
  /* On phones "Året" is only the map and the timeline: figures and legend go to "Linjer", the changes of the year to "Endringer". */
  $("#tab-year").textContent = narrow.matches ? T.tabMap : T.tabYear;   // on phones this tab is only the map
  if (narrow.matches) { $("#view-lines").before($("#totals")); $("#view-lines").after($("#more"), $("#key")); $("#view-all").before($("#changes-title"), $("#changes"), $("#quiet"), $("#loops")); $("#view-about").before($(".lang")); }
  else $(".top").append($(".lang")), $("#view-year").append(...["totals", "changes-title", "changes", "quiet", "loops", "more", "key"].map(k => $("#" + k)));
};
narrow.addEventListener("change", () => { arrange(); drawBars(); drawPanel(); layoutCallouts(); }); arrange();
const h = +location.hash.slice(1); go(h >= Y0 && h <= Y1 ? h : Y0, { force: true }); drawBars();
loadBackground();
(window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => { if (!navigator.connection?.saveData && !/2g/.test(navigator.connection?.effectiveType)) { for (const [, b] of BLOCKS) wantBlocks(b); for (const f of ["town", "roads", "streets"]) need(f).catch(() => {}); } }, { timeout: 6000 });   // the other periods, once the page is ready
window.OSLO = { go, stateAt, segs, perYear, view };
/* For testing: buttons that switch between light and dark, and that keep the old maps when zoomed out. They only exist when the site runs on this computer, never on the published page. */
if (/^(localhost|127\.0\.0\.1|100\.\d+\.\d+\.\d+)$/.test(location.hostname)) {
  const rules = []; const find = list => { for (const r of list) { if (r.media?.mediaText.includes("prefers-color-scheme")) rules.push(r.media); if (r.cssRules) find(r.cssRules); } }; for (const s of document.styleSheets) find(s.cssRules);
  const b = el("button", { type: "button", style: "position:absolute;z-index:5;top:12px;left:50%;transform:translateX(-50%);padding:7px 13px;border-radius:8px;background:var(--panel);color:var(--ink);font-size:13px;box-shadow:0 1px 5px rgb(10 25 35/.35)" });
  const set = on => { Object.defineProperty(dark, "matches", { value: on, configurable: true }); for (const m of rules) m.mediaText = on ? "all" : "not all"; document.documentElement.style.colorScheme = on ? "dark" : "light"; b.textContent = on ? "☀ Test: light" : "☾ Test: dark"; dark.dispatchEvent(new Event("change")); };
  const kept = sessionStorage.getItem("test-dark"); b.onclick = () => { set(!dark.matches); sessionStorage.setItem("test-dark", dark.matches ? 1 : ""); }; $("#map").append(b);
  if (kept !== null) set(!!kept); else b.textContent = dark.matches ? "☀ Test: light" : "☾ Test: dark";
  const r = b.cloneNode(); let ready = null, wanted = (sessionStorage.getItem("test-trains") ?? (location.hostname === "127.0.0.1" ? "" : "1")) === "1";
  const run = () => { r.textContent = "Trains: " + (wanted ? "on" : "off"); if (wanted && !window.TRAINS) return need("trains").then(run, () => { r.textContent = "Trains: no file"; }); if (!!trains === wanted) return; trains?.off(); trains = wanted ? ready ||= makeTrains(window.TRAINS) : null; trains?.on(); trains?.draw(); drawLegend(); pic = null; repaint(); };
  r.onclick = () => { wanted = !wanted; sessionStorage.setItem("test-trains", wanted ? 1 : 0); run(); }; $("#map").append(el("div", { style: "position:absolute;z-index:5;top:12px;left:50%;transform:translateX(-50%);display:flex;gap:6px" }, b, r)); for (const q of [b, r]) q.style.cssText += ";position:static;transform:none;padding:6px 9px;font-size:12px;white-space:nowrap"; run();   // one row, so they cover little of the map
}
})();
