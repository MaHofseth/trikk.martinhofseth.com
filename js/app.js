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
  const sure = s.conf !== "guess" && !(s.depot >= 3 && s.conf === "low");   // a loop or siding with an uncertain date, or a depot whose dates are a guess, is not an opening that year
  const ended = sure || s.conf !== "guess" && s.close?.length === 10 && segs.some(l => !l.depot && l.close === s.close);   // but when it went on the same day as a line, that date is known
  const mode = modeAt(s, y), run = live && (s.co[s.yp.findLastIndex(d => d <= y)] || null);
  const side = !!s.depot && !s.ma.some(([a, b]) => a <= y && b > y);   // a loop is main track while the line ends there, and a siding once the line runs past it
  return { live, side, elec: live && s.ye === y && s.yo < y, stopped: live && !was && s.ys.some(([a, b]) => a === y && b > y), back: live && was && !now, isNew: sure && s.yo === y, gone: ended && s.yc === y, past: SHOW_CLOSED_EARLIER && s.yc !== null && s.yc < y + !ended, mode,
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
let marks = { arrows: [], pins: [], swaps: [], ends: [] }, C = {}; const readColors = () => { for (const k of ["land","field","town","block","water","wood","park","road","road2","rail","place","print","limit"]) C[k] = css("--" + k); C.txt = css("--txt"); }, openLand = () => year < 1970 ? C.field : C.land;   // before 1970 the open land round the city was mostly farms, so it has a colour of its own
/* The background comes in separate files after the page has started: water and woods, dated parts, and the city blocks of the period shown. The lines are on the map before any of it. */
const files = {}; function need(name) { return files[name] ||= new Promise((ok, no) => document.body.append(Object.assign(document.createElement("script"), { src: `js/${name}.js${I18N.v}`, async: true, onload: ok, onerror: () => { delete files[name]; no(); } }))); }
const shape = d => { let p; return () => p ||= new Path2D(d); };   // made the first time it is drawn
const P = {}, H0 = {}, BLOCKS = [[0, 1890], [1890, 1899], [1899, 1912], [1912, 1921], [1921, 1932], [1932, 1938], [1938, 1949], [1949, 1970], [1970, 1979]], blocks = {}; let past = null;
const blocksAt = y => BLOCKS.find(([a, b]) => a <= y && y < b)?.[1];
function wantBlocks(b) { if (!b || blocks[b]) return; need("blocks-" + b).then(() => { blocks[b] ||= shape(window.BLOCKS[b]); repaint(); }, () => {}); }
function loadBackground() {
  need("basemap").then(() => { for (const k of ["sea","lakes","wood","park","river"]) P[k] = shape(window.BASEMAP[k]); repaint(); }, () => {});
  /* Dated parts of the background: [from, path], railways [from, to, path], the city limits [from, to, path], and water that has since been filled in [until, path]. 0 = there before 1875. */
  need("history").then(() => { past = window.HISTORY; for (const k of ["rail","sea","limits","garden"]) H0[k] = (past[k] || []).map(r => ({ a: r[0], b: r.length > 2 ? r[1] : null, p: shape(r.at(-1)) })); $("#bg").textContent = backgroundText(); repaint(); if (!aim) layoutCallouts(); }, () => {});
}
/* Today's streets, from 1970, in squares with the year each part is from: [year, x0, y0, x1, y1, path]. Main roads come first, and side streets with finer parks and lakes when the reader zooms in. Before 1970 the old maps show the streets. */
let roadYears = [1970]; const ROADS = {}, NEAR = .1, closeUp = (z, v = view) => year >= 1970 && z > NEAR && !inSheet(v.s, v);
const addRoads = o => { for (const k in o) ROADS[k] = typeof o[k] === "string" ? shape(o[k]) : o[k].map(([y, a, b, c, d, p]) => ({ y, box: [a, b, c, d], p: shape(p) })); roadYears = [...new Set(Object.values(ROADS).flatMap(v => Array.isArray(v) ? v.map(r => r.y) : 1970))].sort((a, b) => a - b); repaint(); };
function wantRoads(s) { if (year < 1970) return; if (!ROADS.major) need("roads").then(() => ROADS.major || addRoads(window.ROADS), () => {}); if (closeUp(s) && !ROADS.street) need("streets").then(() => ROADS.street || addRoads(window.STREETS), () => {}); }
/* Railways: only for testing, see the switch at the end of the file. All of it is in js/trains.js, which visitors never fetch. */
let trains = null;   // null: switched off
const then = k => (trains?.grey(k) || H0[k] || []).filter(r => k === "sea" ? year < r.a : r.a <= year && (r.b === null || year < r.b));
const [bx0, by0, bx1, by1] = N.box, FAR0 = -23950, FAR1 = 26170;   // the map, and how far north and south outside.js reaches. A tall window needs more height than the map has
const toScreen = (x, y) => [(x - view.x) * view.s + W / 2, (y - view.y) * view.s + H / 2];
const toWorld = (px, py) => [(px - W / 2) / view.s + view.x, (py - H / 2) / view.s + view.y];
const minS = () => Math.max(W / (bx1 - bx0), H / (FAR1 - FAR0)), taller = (s, h = H) => h / s > by1 - by0 || cardRoom() > 0 && view.y - h / 2 / s < by0;
function clampView() {
  view.s = Math.min(1.1, Math.max(minS(), view.s));
  const hw = W / 2 / view.s, hh = H / 2 / view.s;
  view.x = Math.min(bx1 - hw, Math.max(bx0 + hw, view.x)); const a = by0 + hh, b = by1 - hh; view.y = Math.min(Math.max(a, b), FAR1 - hh, Math.max(Math.min(a, b) - cardRoom() / view.s, FAR0 + hh, view.y));   // never past the edge (but for what the cards cover), or, when the window is taller than the map, all of the map in view
}
/* Woods and parks before 1970: wood = woods on the oldest sheets that show them, old = woods that have gone since [until, path], grown = woods that have come since [from, path], park = [from, path]. The file is fetched a little before it is needed. */
let EARLY = null; const early = () => EARLY.old.filter(r => year < r.y).concat(EARLY.grown.filter(r => r.y <= year), EARLY.park.filter(r => r.y <= year));
function wantEarly() { if (year < 1985 && !EARLY) need("early").then(() => { if (EARLY) return; const o = window.EARLY, dated = a => a.map(([y, d]) => ({ y, p: shape(d) })); P.woodE = shape(o.wood); EARLY = { old: dated(o.old), grown: dated(o.grown || []), park: dated(o.park) }; repaint(); }, () => {}); }
/* How far out the map is, 1 = all the way, 0 = close enough for the old maps. Zoomed out, every year shows the built-up area as one plain shape instead of a scanned map, so the years can be compared. js/town.js has what was new in each step: [first year, path in units of 10 metres]. Each path overlaps the one before, so there are no seams. */
const TOWN = .6, UNDER = .1, UNDER70 = .9;   // the strength of the town colour: where no old map lies, under the maps before 1970 (almost none, so streets and quays are white between the coloured blocks), and under the 1970 map, where it follows the housing areas. The same at every zoom, or the town would seem to change when the reader zooms
const farOut = z => 1 - Math.max(0, Math.min(1, (z - .07) / .06)), townAt = () => window.TOWN?.findLast(t => t[0] <= year)[0]; let townShape = {};
function wantTown() { if ((farOut(view.s) > 0 || tint) && !window.TOWN) need("town").then(() => repaint(), () => {}); }
let townTint = null;   // the strength of the town colour under an old map. The sheets from 1979 colour the town themselves, and more would hide their streets
function drawTown(z) {
  const much = townTint ?? (tint ? TOWN : farOut(z)); if (!window.TOWN || !much && !tint) return; const y = townAt();
  if (townShape.y !== y) { const p = new Path2D(), m = new DOMMatrix([10, 0, 0, 10, 0, 0]); for (const [from, d] of window.TOWN) if (from <= y) p.addPath(new Path2D(d), m); townShape = { y, p }; }
  if (tint) { ctx.fillStyle = townTint ? openLand() : C.land; ctx.fill(townShape.p); }   // no woods under the town. Under an old map this is open land: the map itself shows how far the houses reach
  if (townTint && drawGround(townTint)) return;
  ctx.globalAlpha = much; ctx.fillStyle = C.town; ctx.fill(townShape.p); ctx.globalAlpha = 1;
}
function drawEarly(z) { if (!EARLY) return drawTown(z); ctx.fillStyle = C.wood; ctx.fill(P.woodE(), "evenodd"); const all = early(), parks = all.filter(r => EARLY.park.includes(r)); for (const r of all) if (!parks.includes(r)) ctx.fill(r.p(), "evenodd"); drawTown(z); ctx.fillStyle = C.park; for (const r of parks) ctx.fill(r.p(), "evenodd"); }
function wantOutside(s) { if (taller(s) && !P.seaO) need("outside").then(() => { if (P.seaO) return; const o = window.OUTSIDE; for (const k of ["sea", "lakes", "wood"]) P[k + "O"] = shape(o[k]); H0.railO = o.rail.map(([a, b, d]) => ({ a, b, p: shape(d) })); addRoads(Object.fromEntries(["major", "minor", "majorT", "minorT"].map(k => [k + "O", o[k]]))); }, () => {}); }
/* The scanned maps themselves, used as background until 1969: [first year, file, x0, y0, x1, y1, file of the map underneath]. City maps stop at the edge of town, so a map of the whole area lies under them. */
const SCANS = [[0, "1881", -4000, -4300, 3600, 3100], [1886, "1886", -3900, -4300, 2850, 3350], [1899, "1900", -5800, -8400, 9400, 3700], [1906, "1908", -5800, -8400, 9400, 3700], [1912, "1913", -5800, -8400, 9400, 3700], [1921, "1924", -5800, -8400, 9400, 3700], [1932, "1932", -5800, -8400, 9400, 3700], [1938, "1938", -4200, -2900, 3100, 3300, "1932"], [1949, "1949", -5800, -8400, 9400, 3700], [1960, "1960", -5800, -8400, 9400, 3700], [1970, "1970", -8200, -8000, 10920, 9800], [1979, "1981", -15400, -8500, 11600, 9500], [1991, "1991", -15400, -8500, 11600, 9500], [2000, "2000", -15400, -8500, 11600, 9500], [2007, "2007", -15400, -8500, 11600, 9500], [2015, "2015", -15400, -8500, 11600, 9500], [2020, "2024", -15400, -8500, 11600, 9500]];
const scanOf = y => SCANS.findLast(s => s[0] <= y), sheets = {}, layersOf = m => m[1] ? [SCANS.find(s => s[1] === m[6]), m].filter(Boolean) : [];   // bottom first
/* Until 1918 the country round the city is six sheets from the 1880s, joined to one map. It is fetched when the city sheets do not cover all of the view.
   Later the city sheets end at Lysaker. For the lines to Lilleaker (1919), Bekkestua (1924) and Kolsås (1930) a sheet of Bærum lies under them: [first year, file, x0, y0, x1, y1]. It is fetched only when the view reaches that far west, and the city sheet does not wait for it. */
const WEST = [[0, "omegn1880s", -19530, -9470, 8800, 11700], [1919, "1882w", -15400, -7600, -5040, 3900], [1924, "1935w", -15400, -7600, -5040, 3900], [1949, "1963w", -15400, -8500, -5040, 5600]], westAt = y => y < 1979 ? WEST.findLast(w => w[0] <= y) : undefined;
/* The city sheets before 1970 also end in the south, by Ekeberg. Another sheet lies under them there: [first year, file, x0, y0, x1, y1, file of the map underneath]. Like the one in the west it is fetched only when the view reaches it, and the city sheet does not wait for it. The one underneath is left out where the upper one covers the view. */
const SOUTH = [[1919, "1920s", -5800, 2900, 9400, 11700], [1932, "1934s", -5800, 2900, 9400, 11700], [1957, "1970s", -5800, 2900, 9400, 9800, "1934s"]], southAt = y => y < 1970 ? SOUTH.findLast(m => m[0] <= y) : undefined, southBoth = y => { const t = southAt(y); return t ? [SOUTH.find(m => m[1] === t[6]), t].filter(Boolean) : []; };
const southOf = (v = view) => { const w = (W / 2 + EDGE_PX()) / v.s, h = (H / 2 + EDGE_PX()) / v.s, x = v.x - w, y = Math.max(v.y - h, 3400), t = southAt(year); return southBoth(year).filter(m => v.y + h > 3000 && v.y - h < m[5] && v.x + w > m[2] && x < m[4] && (m === t || !hides(t, x, y, Math.max(2 * w, v.y + h - y)))); };
const pastCity = v => { const m = layersOf(scanOf(year))[0], r = (Math.max(W, H) / 2 + EDGE_PX()) / v.s; return !m || !hides(m, v.x - r, v.y - r, 2 * r); };   // the oldest city sheets are cut along the edge of town, so their corners are empty: what counts is whether the sheet covers all of the view
const westOf = (v = view) => { const m = westAt(year); return [...m?.[1] && (m[0] ? v.x - (W / 2 + EDGE_PX()) / v.s < -5000 : pastCity(v)) ? [m] : [], ...southOf(v)]; }, readyWest = v => westOf(v).filter(m => sheet(m[1]));
/* The 1970 map ends just west of Jar. Today's streets are drawn where it ends, fade in with it, and are left out when all of the view lies on the map. The last test is the corner in the south-west, where the sheet has its title. */
const on1970 = () => year >= 1970 && year < 1979;
const inSheet = (s, v = view) => { if (!on1970()) return false; const m = scanOf(year), e = 280 + EDGE_PX() / s, w = W / 2 / s + e, h = H / 2 / s + e; return v.x - w > m[2] && v.x + w < m[4] && v.y - h > m[3] && v.y + h < m[5] && !(v.x - w < -1720 && v.y + h > 5650); };
const readyLayers = () => { const l = layersOf(scanOf(year)); return l.map(m => sheet(m[1])).every(Boolean) ? l : []; };   // both or none, so the lower map never shows alone while the other loads
/* Every sheet is recoloured beforehand in the light colours of the website (tools/background/recolor.py). In dark mode a sheet is a canvas, and darken() below fills it with the same map in the dark colours: there is no second set of files. */
function fetchSheet(name) {
  const q = sheets[name] ||= dark.matches || SHARP[name] ? document.createElement("canvas") : new Image(); if (q.src) return q;
  q.src = `maps/${name}.webp${I18N.v}`; (SHARP[name] ? wholeSheet(q, name) : q.decode ? q.decode() : darken(q, name)).then(() => { q.ok = true; repaint(); }, () => { q.bad = true; repaint(); setTimeout(() => { if (sheets[name] === q) delete sheets[name]; }, 5000); }); return q;   // decoded in the background, so the map never stops for it
}
/* While someone drags along the timeline, maps they only pass are not fetched, and the last picture stays until the next map is ready. */
const REST = 90, HOLD = 1500; let turned = -1e4, turnedTo = null;   // when the year last came to another map, and which
function noteMap() { const m = scanOf(year); if (m === turnedTo) return; if (turnedTo) { turned = performance.now(); setTimeout(repaint, REST + 10); setTimeout(repaint, HOLD + 10); } turnedTo = m; }
const sheet = name => { const q = sheets[name]; if (q?.ok) { q.used = performance.now(); return q; } if (!q?.src && performance.now() - turned >= REST) fetchSheet(name); return null; };
const mapOnItsWay = () => fadeAt(view.s) > 0 && performance.now() - turned < HOLD && [...westOf(), ...layersOf(scanOf(year))].some(l => !sheets[l[1]]?.ok && !sheets[l[1]]?.bad) || fadeAt(view.s) > 0 && performance.now() - turned < HOLD && sharpOnItsWay();
/* What may be needed later is fetched once the map on screen is finished, so it never stands in the way. */
const finished = () => [...westOf(), ...layersOf(scanOf(year))].every(l => sheets[l[1]]?.ok || sheets[l[1]]?.bad) && !sharpOnItsWay();
const later = f => { if (finished()) (window.requestIdleCallback || setTimeout)(f); else setTimeout(later, 250, f); }; let soon = false;
/* The last year before the maps on screen came and the first year with other ones, and the maps of a year. */
const turns = () => { const all = [...SCANS, ...WEST, ...SOUTH].map(m => m[0]).sort((a, b) => a - b); return [all.findLast(y => y <= year) - 1, all.find(y => y > year)]; }, mapsOf = y => y >= Y0 && y <= Y1 ? [westAt(y), ...southOf().length ? southBoth(y) : [], ...layersOf(scanOf(y))].filter(m => m?.[1]).map(m => m[1]) : [];
function fetchNeighbours() {
  if (soon || slow || narrow.matches || navigator.connection?.saveData || !readyLayers().length) return;
  soon = true; later(() => { soon = false; for (const n of turns().flatMap(mapsOf)) fetchSheet(n); });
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
  const wanted = () => { const i = SCANS.indexOf(scanOf(year)); return sheets[name] === q && (westAt(year)?.[1] === name || southBoth(year).some(l => l[1] === name) || [SCANS[i], SCANS[i + 1], SCANS[i - 1]].some(m => m && layersOf(m).some(l => l[1] === name))); }, drop = () => { q.width = 0; if (sheets[name] === q) delete sheets[name]; throw name; }; if (!wanted()) drop();   // the reader has moved on to another year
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
const backgroundText = () => past ? T.background([...scanOf(year).slice(1), westAt(year)?.[0] ? westAt(year)[1]?.slice(0, 4) : westAt(year) && T.eighties, ...southBoth(year).reverse().map(m => m[1].slice(0, 4))].filter(v => typeof v === "string").join(", ").replace(/, (?=[^,]*$)/, T.and) || past.maps.findLast(m => m[0] <= year)[1]) : "";
/* The background is slow to draw, so it is kept as a picture a little larger than the map (EDGE_PX on each side). Moving the map moves the picture; it is only drawn again when it no longer covers the map, when the year changes something in it, or when the map comes to rest at a new scale. */
const EDGE_PX = () => W < 620 ? 64 : 120, slow = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
const dprNow = () => Math.min(2, devicePixelRatio || 1);
let pic = null, aim = null;   // the view the picture was drawn for, and where a flight is going
const sizeTo = (c, w, h) => { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } };
const noFade = true, tint = true;   // the old maps stay when zoomed out, and lie as a drawing over the colours of the basic map
const mapOut = s => noFade ? 0 : farOut(s), sharp = () => year < 1985 || tint && !!SHARP[scanOf(year)[1]], fadeAt = s => sharp() ? 1 - mapOut(s) : 1 - mapOut(s) - Math.max(0, Math.min(1, (s - .3) / .06));   // how strong the old maps are. Zoomed out they give way to drawTown(). Later sheets are calm enough for every other zoom, but blurry close up; from 1985 a closer view shows the dated streets instead, which are sharper
function baseKey(p) { const m = fadeAt(p.z) > 0 ? [...readyWest(p), ...readyLayers()].map(l => l[1]).join() + sharpKey(p) : ""; return [W, H, noFade, tint, dprNow(), farOut(p.z) > 0 || tint ? [townAt(), year >= 1970 && year < 1985 ? year : ""].join() : "", !!P.sea, !!P.seaO, blocksAt(year) && blocks[blocksAt(year)] ? blocksAt(year) : "", m, year < 1970 ? EARLY ? early().map(r => r.y).join() : "" : roadYears.findLast(y => y <= year) + (ROADS.major ? "r" : "") + (closeUp(p.z, p) ? ROADS.street ? "s" : "n" : ""), ...["rail","railO","sea","limits","garden"].map(k => (H0[k] || []).map((r, i) => (k === "sea" ? year < r.a : r.a <= year && (r.b === null || year < r.b)) ? i : "").join())].join("|"); }
const covers = (p, v) => { const e = EDGE_PX(), hw = (W / 2 + e + 1) / p.s, hh = (H / 2 + e + 1) / p.s; return Math.abs(v.x - p.x) + W / 2 / v.s <= hw && Math.abs(v.y - p.y) + H / 2 / v.s <= hh; };
function placeBase(moving) {
  noteMap(); if (!(tint && fadeAt(view.s) > 0)) wantBlocks(blocksAt(year)); wantRoads(view.s); wantOutside(view.s); wantEarly(); wantTown(); const fresh = pic && pic.key === baseKey(pic);
  const keep = !fresh && pic && pic.W === W && pic.H === H && covers(pic, view) && mapOnItsWay();
  if (!moving || (aim || pic?.s === view.s) && performance.now() - asked > 100) wantSharp();
  if (keep) { readyLayers(); readyWest(view); }   // asks for the map
  else if (!fresh || !covers(pic, view) || (moving ? view.s / pic.s > 2.5 || !aim && !slow && Math.abs(fadeAt(view.s) - fadeAt(pic.z)) > .12 : pic.s !== view.s)) {
    const v = !moving ? view : aim && covers(aim, view) ? aim : pic && view.s < pic.s ? { x: view.x, y: view.y, s: view.s / 1.5 } : view;   // zooming out: draw more than is needed now, and sharpen it at rest
    pic = { x: v.x, y: v.y, s: v.s, z: v === aim ? v.s : view.s, W, H }; pic.key = baseKey(pic); drawBase(pic); fetchNeighbours();   // z: the zoom it is seen at. How strong the old map is and how wide the lines are follow that, or the map would flash whenever a larger picture is drawn in advance
  }
  const d = dprNow(), k = view.s / pic.s, r = q => Math.round(q * d) / d;
  canvas.style.transform = `translate(${r((pic.x - view.x) * view.s)}px,${r((pic.y - view.y) * view.s)}px)${k === 1 ? "" : ` scale(${k})`}`;
}
const [tintSheet, drySheet] = [0, 1].map(() => document.createElement("canvas"));
/* The city limits of the year: a grey striped line, over the old maps and under the lines and names. The colour of the land comes first, so the print of an old map does not hide it. All stretches go in one path, or the band would be darker where two meet. */
let limitPath = {};
function drawLimits(z) {
  const on = then("limits"), key = on.map(r => H0.limits.indexOf(r)).join(), px = 1 / z; if (!on.length) return;
  if (limitPath.key !== key) { const p = new Path2D(); for (const r of on) p.addPath(r.p()); limitPath = { key, p }; }
  ctx.save(); for (const [c, w, a, dash] of [[openLand(), 4.5, .8, []], [C.limit, 1.6, 1, [8, 5]]]) { ctx.strokeStyle = c; ctx.lineWidth = w * px; ctx.globalAlpha = a; ctx.setLineDash(dash.map(d => d * px)); ctx.stroke(limitPath.p); } ctx.restore();
}
/* Before 1970 the yellow fields lie under the old maps, and that takes a little blue out of the water there. The drawn sea around the maps gets the same colour, or the edge of a map shows as a line across the fjord. */
const besideField = () => { const a = rgb2(C.water), b = rgb2(C.field); return `rgb(${a.map((v, i) => Math[dark.matches ? "max" : "min"](v, b[i])).join()})`; }, rgb2 = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
function drawBase(v) {
  const dpr = slow ? Math.min(1.5, dprNow()) : dprNow(), s = v.s, z = v.z, px = 1 / z, e = EDGE_PX(), w = W + 2 * e, h = H + 2 * e;
  sizeTo(canvas, Math.round(w * dpr), Math.round(h * dpr)); canvas.style.cssText = `left:${-e}px;top:${-e}px;width:${w}px;height:${h}px`;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = openLand(); ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (w / 2 - v.x * s), dpr * (h / 2 - v.y * s));
  ctx.lineJoin = ctx.lineCap = "round";
  const fill = (k, c) => { if (!P[k]) return; ctx.fillStyle = c; ctx.fill(P[k](), "evenodd"); }, line = (k, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w * px; for (const p of P[k] ? [P[k]] : then(k).map(r => r.p)) ctx.stroke(p()); };
  const over = tint && fadeAt(z) > 0, town = !over && blocks[blocksAt(year)];
  const fine = closeUp(z, v) && ROADS.park; if (fine) { P.park1 = ROADS.park; P.lakes1 = ROADS.lakes; P.river1 = ROADS.river; } const out = taller(s, h) ? "O" : null; const ground = () => { if (year < 1970) drawEarly(z); else { fill("wood", C.wood); if (out) fill("woodO", C.wood); drawTown(z); fill(fine ? "park1" : "park", C.park); } ctx.fillStyle = C.park; for (const r of then("garden")) ctx.fill(r.p(), "evenodd"); }; if (over) townTint = year < 1970 ? UNDER : year < 1979 ? UNDER70 : 0; ground(); townTint = null; if (town) { ctx.fillStyle = C.block; ctx.fill(town(), "evenodd"); } const flat = (c, f) => { sizeTo(c, canvas.width, canvas.height); const g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, c.width, c.height); f(g); return c; }, dry = over && flat(drySheet, g => g.drawImage(canvas, 0, 0));   // land, woods and parks before any water is drawn
  if (over) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = openLand(); ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore(); ground(); }   // and once more for the places outside the old maps
  const sea = year < 1970 ? besideField() : C.water; fill("sea", sea); if (out) { fill("seaO", sea); fill("lakesO", sea); } fill(fine ? "lakes1" : "lakes", sea); ctx.fillStyle = sea; for (const r of then("sea")) ctx.fill(r.p(), "evenodd"); if (P.river && !over) line(fine ? "river1" : "river", C.water, Math.max(1.4, 9 * z * 1.6));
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
  drawLimits(z);
}
/* The old maps in full sharpness. maps/<map>/<level>/<x>_<y>.webp are squares of 600 x 600 pixels, at level 0 as fine as the scan, then half as fine for each level. Only the squares on screen are fetched, at the level the zoom needs. The coarsest level is the whole sheet, small, shown until they are there.
   A square holds no colours, only how much there is of each thing: first of the sheet itself (soft at its edge), then of the things in LAYERS, one below the other. They are filled with the colours in style.css, so light and dark share the files. SOLID: how strong large black buildings are, next to lines and letters.
   SHARP, written by tools/background/sharp/pack.py: [metres per pixel, what the squares hold, for each level its rows of squares: 0 = none, 1 = the sheet ends in it, 2 = whole, the steps of js/town.js in its ground.webp] */
const SHARP = {"1881":[0.75,"bwsi",[["00000000001100000","00000000001100000","00000000001110000","00000000011110000","00000000111110000","00000000112210000","00000111122210000","00011122222210000","01112222222211000","01222222222221100","11222222222221110","11112222222222110","00111122222222110","00001111222221100","00000001111111100","00000000011100000","00000000000000000"],["000001000","000011100","000011100","011112100","112222110","112222110","011122110","000111110","000000000"],["00110","11110","12210","11110","00000"],["110","110","000"],["10","00"]],[0]],"1882w":[2.0,"bwi",[["111111111","122222221","122222221","122222221","122222221","122222221","122222221","122222221","122222221","111111111"],["11111","12221","12221","12221","11111"],["111","121","111"],["11","11"]],[1912,1921]],"1886":[0.75,"obwsi",[["000000000011000","000000000111000","000000000111000","000000000121000","000000111121000","000001111221100","000111222221100","000112222222100","011122222222100","112222222222100","111222222222110","011122222222211","000111222222211","000001112222211","000000011111110","000000000000000","000000000000000"],["00001100","00001100","00111110","01122110","11222210","11222211","01112211","00011110","00000000"],["0010","1111","1221","1111","0000"],["11","11","00"],["1","0"]],[0,1890]],"1900":[2.0,"bwi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1111111111110","0000000000000"],["1111110","1222210","1222210","1222210","1111110","0000000"],["1110","1210","1110"],["11","11"]],[1899]],"1908":[2.0,"bwi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1111111111110","0000000000000"],["1111110","1222210","1222210","1222210","1111110","0000000"],["1110","1210","1110"],["11","11"]],[1906]],"1913":[2.0,"bwi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1111111111110","0000000000000"],["1111110","1222210","1222210","1222210","1111110","0000000"],["1110","1210","1110"],["11","11"]],[1912]],"1920s":[2.0,"bwi",[["1222222222221","1222222222221","1222222222221","1222222222221","1222222222221","1222222222221","1222222222221","1111111111111"],["1222221","1222221","1222221","1111111"],["1221","1111"],["11"]],[1912,1921,1927]],"1924":[2.0,"bwi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1111111111111","0000000000000"],["1111110","1222210","1222210","1222210","1111111","0000000"],["1110","1210","1111"],["11","11"]],[1921,1927]],"1932":[2.0,"bwi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1111111111110","0000000000000"],["1111110","1222210","1222210","1222210","1111110","0000000"],["1110","1210","1110"],["11","11"]],[1932,1936,1939,1944]],"1934s":[2.0,"bwi",[["1222222222210","1222222222210","1222222222210","1222222222210","1222222222211","1222222222211","1222222222211","1111111111111"],["1222210","1222210","1222211","1111111"],["1210","1111"],["11"]],[1932,1936,1939,1944,1949,1955,1960,1965]],"1935w":[2.0,"bwi",[["111111111","122222221","122222221","122222221","122222221","122222221","122222221","122222221","122222221","111111111"],["11111","12221","12221","12221","11111"],["111","121","111"],["11","11"]],[1921,1927,1932,1936,1939,1944]],"1938":[1.0,"bwsi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222110","1111111111110","1111111111100"],["1111110","1222210","1222210","1222210","1111110","1111110"],["1110","1210","1110"],["11","11"],["1"]],[1936,1939,1944]],"1949":[2.0,"bwi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1111111111110","0000000000000"],["1111110","1222210","1222210","1222210","1111110","0000000"],["1110","1210","1110"],["11","11"]],[1949,1955]],"1960":[2.0,"bwi",[["1111111111110","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1222222222210","1111111111110","0000000000000"],["1111110","1222210","1222210","1222210","1111110","0000000"],["1110","1210","1110"],["11","11"]],[1960,1965]],"1963w":[2.0,"bwsi",[["111111111","122222221","122222221","122222221","122222221","122222221","122222221","122222221","122222221","122222221","122222221","111111111"],["11111","12221","12221","12221","12221","11111"],["111","121","111"],["11","11"]],[1949,1955,1960,1965,1970,1976]],"1970":[1.5,"otvbwsi",[["1111111111111111111111","1222222222222222222221","1222222222222222222221","1222222222222222222221","1222222222222222222221","1222222222222222222221","1222222222222222222221","1222222222222222222221","1222222222222222222221","1222222222222222222221","1222222222222222222221","1222222222222222222221","1222222222222222222221","1222222222222222222221","1111111122222222222221","1111111122222222222221","0000000122222222222221","0000000122222222222221","0000000122222222222221","0000000111111111111111"],["11111111111","12222222221","12222222221","12222222221","12222222221","12222222221","12222222221","11112222221","00012222221","00011111111"],["111111","122221","122221","112221","011111"],["111","121","111"]],[1970,1976,"land"]],"1970s":[2.0,"bwi",[["1222222222210","1222222222210","1111222222210","0001222222210","0001222222210","0001111111110"],["1222210","1122210","0111110"],["1210","1110"],["11"]],[1955,1960,1965]],"1981":[2.25,"obwrsin",[["11111111111111111111","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","11111111111111111111"],["1111111111","1222222221","1222222221","1222222221","1222222221","1222222221","1111111111"],["11111","12221","12221","11111"],["111","111"]],[]],"1991":[2.25,"obwrsin",[["11111111111111111111","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","11111111111111111111"],["1111111111","1222222221","1222222221","1222222221","1222222221","1222222221","1111111111"],["11111","12221","12221","11111"],["111","111"]],[]],"2000":[2.25,"obwrsin",[["11111111111111111111","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","11111111111111111111"],["1111111111","1222222221","1222222221","1222222221","1222222221","1222222221","1111111111"],["11111","12221","12221","11111"],["111","111"]],[]],"2007":[2.25,"obwrsin",[["11111111111111111111","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","11111111111111111111"],["1111111111","1222222221","1222222221","1222222221","1222222221","1222222221","1111111111"],["11111","12221","12221","11111"],["111","111"]],[]],"2015":[2.25,"obwrsin",[["11111111111111111111","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","11111111111111111111"],["1111111111","1222222221","1222222221","1222222221","1222222221","1222222221","1111111111"],["11111","12221","12221","11111"],["111","111"]],[]],"2024":[2.25,"obwrsin",[["11111111111111111111","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","12222222222222222221","11111111111111111111"],["1111111111","1222222221","1222222221","1222222221","1222222221","1222222221","1111111111"],["11111","12221","12221","11111"],["111","111"]],[]],"omegn1880s":[2.0,"bwi",[["222222222222222222222111","222222222222222222222221","222222222222222222222221","222222222222222222222221","222222222222222222222221","222222222222222222222221","222222222222222222222221","222222222222222222222221","222222222222222222222221","222222222222222222222221","222222222222222222222221","222222222222222222222221","222222222222222222222221","222222222222222222222221","222222222222222222222221","222222222222222222222221","122222222222222222222221","111111111111111111111111"],["222222222211","222222222221","222222222221","222222222221","222222222221","222222222221","222222222221","222222222221","111111111111"],["222221","222221","222221","222221","111111"],["221","221","111"]],[0,1890,1899,1906,1912]]}, LAYERS = { o: "wood", t: "town", v: "land", b: "block", w: "water", r: "road2", s: "print", i: "print" }, SOLID = .65, SIDE = 600, touch = matchMedia("(pointer:coarse)").matches;
const squares = new Map(), waiting = []; let mixing = false;   // waiting: files that have arrived but are not coloured yet
/* Opened as a file the page may not read the squares itself, only show them. Otherwise they are decoded in the background, a few at a time: each takes several MB until it is coloured. */
const plainFile = location.protocol === "file:" || !window.createImageBitmap;
const fetchIt = (src, how) => plainFile ? new Promise((ok, no) => Object.assign(new Image(), { onload() { ok(this); }, onerror: no, src })) : fetch(src, how).then(r => r.ok ? r.blob() : Promise.reject(r.status));
const decode = file => plainFile ? file : createImageBitmap(file), load = src => fetchIt(src).then(decode);
const scrap = document.createElement("canvas"), fileOf = (name, k, x, y) => `maps/${name}/${k}/${x}_${y}.webp${I18N.v}`;
/* In dark mode the print is lighter than the blocks and the streets darker. Zoomed out they share a pixel and would become just the colour of the blocks, so there the lines fade and the streets stay. The names on the map do not fade: there the squares hold them once more (n), after the other layers. Only on the sheets from 1979 on: on the older ones the roads outside the city are themselves lines. */
function colourIn(im, name, level) {
  const fine = SHARP[name][0] * 2 ** level, ink = dark.matches && fine > 3.5 && /[rv]/.test(SHARP[name][1]) ? fine > 7 ? .1 : .65 : 1, at = SHARP[name][1].indexOf("n") + 1, names = ink < 1 && at && im.height > at * SIDE;
  const to = document.createElement("canvas"), g = to.getContext("2d"), p = scrap.getContext("2d"), n = SIDE; to.width = to.height = n; sizeTo(scrap, n, n); g.fillStyle = C.land; g.fillRect(0, 0, n, n);
  [...SHARP[name][1]].forEach((k, i) => { if (k === "n") return; const own = k === "i" && names; p.globalCompositeOperation = "copy"; p.globalAlpha = own ? ink : 1; p.drawImage(im, 0, (i + 1) * n, n, n, 0, 0, n, n);
    if (own) { p.globalCompositeOperation = "lighter"; p.globalAlpha = 1 - ink; p.drawImage(im, 0, at * n, n, n, 0, 0, n, n); }
    p.globalAlpha = 1; p.globalCompositeOperation = "source-in"; p.fillStyle = C[LAYERS[k]]; p.fillRect(0, 0, n, n); g.globalAlpha = k === "s" ? SOLID : k === "t" ? UNDER70 : k === "i" && !own ? ink : 1; g.drawImage(scrap, 0, 0); });
  g.globalAlpha = 1; g.globalCompositeOperation = "destination-in"; g.drawImage(im, 0, 0, n, n, 0, 0, n, n); return to;
}
const breathe = () => new Promise(ok => setTimeout(ok));
async function wholeSheet(q, name) {   // the coarsest level in one picture
  const m = [...SCANS, ...WEST, ...SOUTH].find(s => s[1] === name), [res, , levels] = SHARP[name], k = levels.length - 1, r = res * 2 ** k, w = Math.ceil((m[4] - m[2]) / r), h = Math.ceil((m[5] - m[3]) / r), g = q.getContext("2d"), all = levels[k].flatMap((row, y) => [...row].map((v, x) => +v && load(fileOf(name, k, x, y)).then(im => [im, x, y]))).filter(Boolean);
  const step = stepOf(name); all.push(...SHARP[name][3].filter(y => y === step || isNaN(y)).map(y => fetchGround(name, y)));
  const got = (await Promise.all(all)).filter(Boolean); q.width = w; q.height = h; q.here = true; wantSharp(); let t = performance.now(); for (const [im, x, y] of got) { const s = colourIn(im, name, k); im.close?.(); g.drawImage(s, x * SIDE, y * SIDE); s.width = 0; if (performance.now() - t > 6) { await breathe(); t = performance.now(); } }
  let left = 24e6; for (const [n, s] of Object.entries(sheets).filter(([n, s]) => s.ok && SHARP[n]).sort((a, b) => b[1].used - a[1].used)) if ((left -= s.width * s.height) < 0) { s.width = 0; delete sheets[n]; }
  q.used = performance.now(); later(() => { for (const y of SHARP[name][3]) fetchGround(name, y); });   // the other steps, so the next years have theirs at once
}
/* The ground of the town under an old map: the same places as the shape in js/town.js, but with the edge at the houses the map shows, and not on its water. One small picture for each map and step of town.js. Until it has come the nearest step is shown. */
const grounds = {}; let tinted = {};
const stepOf = name => { const l = SHARP[name][3].filter(y => !isNaN(y)); return l.findLast(y => y <= year) ?? l[0]; }, fetchGround = (name, y) => grounds[name + "/" + y] ||= load(`maps/${name}/ground_${y}.webp${I18N.v}`).then(im => { grounds[name + "/" + y] = im; if (isNaN(y) || y === townAt()) repaint(); }, () => { setTimeout(() => { delete grounds[name + "/" + y]; }, 5000); });
const groundHere = (name, y) => { const l = SHARP[name]?.[3] || []; if (!l.includes(y)) return null; const near = isNaN(y) ? [y] : l.filter(v => !isNaN(v)).sort((a, b) => Math.abs(a - y) - Math.abs(b - y)); if (!grounds[name + "/" + y] && sheets[name]?.ok) fetchGround(name, y); return near.find(v => grounds[name + "/" + v]?.width) ?? null; };   // the step there is a picture of
function groundOf(name, much, y = townAt()) {   // y "wood": the woods under the 1970 map, from the sheets of 1979
  y = groundHere(name, y); if (y === null) return null; const im = grounds[name + "/" + y], h = im.height;
  return tinted[name + y + much] ||= (() => { const q = document.createElement("canvas"), g = q.getContext("2d"); q.width = im.width; q.height = h; g.drawImage(im, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = C.land; g.fillRect(0, 0, im.width, h); g.globalCompositeOperation = "source-atop"; g.globalAlpha = y === "wood" ? 1 : much; g.fillStyle = y === "wood" ? C.wood : C.town; g.fillRect(0, 0, im.width, h); return q; })();   // land and town mixed before they are laid down, or the soft edge shows as a white rim against the fields
}
function drawGround(much) {   // top map first: each keeps the ones below out of its frame. On whole pixels, so no seams show
  const on = [...westOf(), ...layersOf(scanOf(year))].map(m => [m, groundOf(m[1], much)]).filter(m => m[1]).reverse(), t = ctx.getTransform(), px = (v, o) => Math.round(v * t.a + o); if (!on.length) return false;
  ctx.save(); ctx.imageSmoothingQuality = "medium";
  for (const [m, town] of on) {
    const x = px(m[2], t.e), y = px(m[3], t.f), w = px(m[4], t.e) - x, h = px(m[5], t.f) - y, p = new Path2D(), land = groundOf(m[1], 0, "land"); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; if (land) ctx.drawImage(land, x, y, w, h); ctx.drawImage(town, x, y, w, h); const wood = groundOf(m[1], 1, "wood"); if (wood) ctx.drawImage(wood, x, y, w, h);
    p.rect(0, 0, canvas.width, canvas.height); p.rect(x, y, w, h); ctx.clip(p, "evenodd");
  }
  ctx.setTransform(t); ctx.globalAlpha = 1; ctx.fillStyle = C.land; ctx.fill(townShape.p); ctx.globalAlpha = much; ctx.fillStyle = C.town; ctx.fill(townShape.p); ctx.restore(); return true;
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
const sharpNow = v => { const l = [...westOf(v), ...layersOf(scanOf(year))]; return l.map((m, i) => [m, squaresFor(m, v, l[i + 1])]); }, sharpWanted = (v = aim || view) => fadeAt(v.s) > 0 ? sharpNow({ ...v, z: v.s }).flatMap(l => l[1] || []) : [];   // in a flight: what is needed where it ends
const sharpKey = v => sharpNow(v).map(([, l]) => l ? l.length && l[0].k + ":" + l.map(q => squares.get(q.key)?.pic ? 1 : 0).join("") : "").join() + (tint ? sharpNow(v).map(([m]) => sheets[m[1]]?.ok ? groundHere(m[1], townAt()) : "").join() : "");
const sharpOnItsWay = () => sharpWanted().some(q => !squares.get(q.key)?.done);
let asked = 0, flying = 0, queued = [];
function wantSharp() {   // only when the year has rested, and when the map lies still, is dragged or flies to a known place. The whole sheets come first
  if (performance.now() - turned < REST || ![...westOf(), ...layersOf(scanOf(year))].every(l => sheets[l[1]]?.here || sheets[l[1]]?.bad)) return; asked = performance.now();
  const wanted = sharpWanted(), keys = new Set(wanted.map(q => q.key)); for (const [key, s] of squares) if (s.stop && !keys.has(key)) { squares.delete(key); s.stop.abort(); }   // not needed any more: makes room for those that are
  const c = aim || view, far = q => Math.hypot(q.at[0] + q.at[2] / 2 - c.x, q.at[1] + q.at[2] / 2 - c.y);   // from the middle of the view and out, so two maps that meet there get sharp together
  queued = wanted.sort((a, b) => far(a) - far(b)).filter(q => { const s = squares.get(q.key); if (s) s.used = performance.now(); return !s; }); nextSharp();
}
function nextSharp() {   // ten at a time, so they come from the middle and out, and little is on its way in vain when the reader moves on
  while (flying < 10 && queued.length) {
    const q = queued.shift(), n = { used: performance.now(), name: q.name, stop: new AbortController() }, end = () => { n.stop = null; flying--; nextSharp(); }; if (squares.has(q.key)) continue; squares.set(q.key, n); flying++;
    fetchIt(fileOf(q.name, q.k, q.x, q.y), { signal: n.stop.signal }).then(file => { end(); waiting.push([q.key, n, file]); mixSharp(); }, () => { end(); n.done = true; if (squares.get(q.key) !== n) return; repaint(); setTimeout(() => { if (squares.get(q.key) === n) squares.delete(q.key); }, 5000); });   // did not come: asked for again when the map is next moved
  }
}
let shownAt = 0, showing = 0; const showSharp = () => { const wait = sharpOnItsWay() ? shownAt + 200 - performance.now() : 0; if (wait > 0) showing ||= setTimeout(() => { showing = 0; showSharp(); }, wait); else { shownAt = performance.now(); repaint(); } };   // the whole picture is drawn again each time, so not for every single square
async function mixSharp() {   // in short steps, so the page never freezes
  if (mixing) return; mixing = true; let t = performance.now();
  while (waiting.length) {
    const keys = new Set(sharpWanted().map(q => q.key)), some = waiting.splice(0, 6).filter(([key, n]) => squares.get(key) === n && (keys.has(key) || !squares.delete(key))).map(([key, n, file]) => [key, n, Promise.resolve(decode(file)).catch(() => null)]);   // left out: the reader has moved on
    for (const [key, n, coming] of some) { const im = await coming; if (im) { if (squares.get(key) === n) n.pic = colourIn(im, n.name, +key.split("/")[1]); im.close?.(); } n.done = true; if (performance.now() - t > 6) { await breathe(); t = performance.now(); } }
    showSharp();
  }
  mixing = false; showSharp(); let left = budget() / SIDE / SIDE; const keep = new Set(sharpWanted().map(q => q.key));
  for (const [key, s] of [...squares].filter(q => q[1].pic).sort((a, b) => b[1].used - a[1].used)) if (--left < 0 && !keep.has(key)) { s.pic.width = 0; squares.delete(key); }
}
/* Draws one old map. Every square is filled from one picture only: its own or, until that has come, the best that is there already: the finer or coarser squares of the last zoom, or else the whole sheet. So the map never gets less sharp while it waits, and its soft edge is never laid on twice. All on whole pixels, so no seams show. */
function drawSheet(ctx, m, v, fade, above, dpr) {
  const list = squaresFor(m, v, above), whole = sheet(m[1]); ctx.globalAlpha = fade; ctx.imageSmoothingQuality = slow ? "medium" : "high"; if (!list) { ctx.drawImage(whole, m[2], m[3], m[4] - m[2], m[5] - m[3]); return; }
  const [res, , levels] = SHARP[m[1]], last = levels.length - 1, e = EDGE_PX(), k = dpr * v.s, ox = dpr * (W / 2 + e) - v.x * k, oy = dpr * (H / 2 + e) - v.y * k, X = x => Math.round((m[2] + x) * k + ox), Y = y => Math.round((m[3] + y) * k + oy);
  const got = (j, x, y) => squares.get(`${m[1]}/${j}/${x}_${y}`)?.pic, parts = (x, y) => [[2 * x, 2 * y], [2 * x + 1, 2 * y], [2 * x, 2 * y + 1], [2 * x + 1, 2 * y + 1]], finer = (j, x, y) => j > 0 && parts(x, y).some(q => got(j - 1, ...q) || finer(j - 1, ...q));
  const put = (j, x, y) => {
    if (!+(levels[j][y]?.[x] || 0)) return; let i = j, pic = got(j, x, y); if (!pic && finer(j, x, y)) { for (const q of parts(x, y)) put(j - 1, ...q); return; }
    while (!pic && ++i < last) pic = got(i, x >> i - j, y >> i - j);
    const f = 2 ** (i - j), n = SIDE / f, d = res * 2 ** j * SIDE, a = X(x * d), b = Y(y * d), c = pic ? f : Infinity; ctx.drawImage(pic || whole, x % c * n, y % c * n, n, n, a, b, X((x + 1) * d) - a, Y((y + 1) * d) - b);
  };
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); for (const q of list) put(q.k, q.x, q.y); ctx.restore();
}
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
    used.push([x, y, w]); ctx.strokeStyle = p.w ? C.water : openLand(); ctx.lineWidth = 3; ctx.strokeText(p.n, x, y); ctx.fillStyle = C.place; ctx.fillText(p.n, x, y);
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
let glowing = [];   // the stretches with a halo this year. Only they need the scale, and setting it on all of them made the browser work out every style again for each picture
let raf = 0, onlyMoving = true, shown = null;   // shown: the view the lines and labels were last drawn for
/* While the map is dragged, everything on it is one finished picture that is only moved. */
function paint(moving = false) {
  clampView();
  if (moving && shown && shown.s === view.s && pic && pic.s === view.s && covers(pic, view)) { stage.style.transform = `translate(${(shown.x - view.x) * view.s}px,${(shown.y - view.y) * view.s}px)`; return; }
  stage.style.transform = ""; shown = { ...view };
  world.setAttribute("transform", `translate(${W / 2 - view.x * view.s} ${H / 2 - view.y * view.s}) scale(${view.s})`); for (const s of glowing) s.halo.style.setProperty("--k", 1 / view.s); trains?.zoom(view.s); fitStrands(moving);
  drawOver(moving); placeBase(moving); drawPlaces();
}
const repaint = (moving = false) => { onlyMoving &&= moving; if (!raf) raf = requestAnimationFrame(() => { const m = onlyMoving; raf = 0; onlyMoving = true; paint(m); }); };

function boundsOf(list) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const s of list) { if (s.box) { const q = s.box; a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[2]); d = Math.max(d, q[3]); continue; } for (const [x, y] of s.p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } } return [a, b, c, d]; }
function fitTarget(b, pad = W < 620 ? .06 : .13, maxS = .42, low = 0) {   // clear of the cards at the top on phones, and of the lowest part of the map (low)
  const w = Math.max(300, b[2] - b[0]), h = Math.max(300, b[3] - b[1]), top = cardRoom(), s = Math.max(minS(), Math.min(maxS, W * (1 - 2 * pad) / w, (H - top - low) * (1 - 2 * pad) / h));
  return { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 - (top - low) / 2 / s, s };
}
/* What lies over the left side of the map: the legend in the lower corner or, when the panel is folded, the card with the year and the legend in the upper one. [width, height, upper corner?] */
const cornerBox = () => { const up = folded(), box = $(up ? "#panel" : "#legend"); return narrow.matches || !box.offsetWidth ? null : [box.offsetWidth + 20, box.offsetHeight + 20, up]; };
/* The whole network in view, clear of that box: moved a little, or a bit smaller when that is not enough. */
/* Phones: do the buttons in the lower corner lie over part of the network in this view? */
const underButtons = (list, v) => narrow.matches && ["#step", "#down"].some(k => { const b = $(k).getBoundingClientRect(), m = map.getBoundingClientRect(); return b.width && list.some(s => s.p.some(([x, y]) => { const X = (x - v.x) * v.s + W / 2 + m.left, Y = (y - v.y) * v.s + H / 2 + m.top; return X > b.left - 8 && X < b.right + 8 && Y > b.top - 8 && Y < b.bottom + 8; })); });
const aboveStep = () => $("#step").offsetHeight + 14;
function overview(list) {
  const t = fitTarget(boundsOf(list)), box = cornerBox();
  if (!box) { return underButtons(list, t) ? fitTarget(boundsOf(list), .05, t.s, aboveStep()) : t; }
  const b = boundsOf(list), lw = box[0] + 14, lh = box[1] + 14, up = box[2], pts = list.flatMap(s => s.p), M = 34; let best = null;   // in small windows: the place that hides the least
  for (const k of [1, .94, .88, .82, .76, .7, .64, .58, .52]) {
    const s = Math.max(minS(), t.s * k); best = null; const right = W / 2 - (b[2] - t.x) * s - M, free = up ? H / 2 - (b[3] - t.y) * s - M : H / 2 + (b[1] - t.y) * s - M, hidden = (dx, dy) => pts.filter(([x, y]) => { const v = (y - t.y) * s + H / 2; return (x - t.x) * s + W / 2 + dx < lw && (up ? v + dy < lh : v - dy > H - lh); }).length, ways = [];
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) ways.push([Math.max(0, right) * i / 6, Math.max(0, free) * j / 6]);
    let least = 1e9; for (const [dx, dy] of ways.sort((p, q) => p[0] + p[1] - q[0] - q[1])) { const n = hidden(dx, dy); if (n >= least) continue; least = n; best = { x: t.x - dx / s, y: t.y + (up ? -dy : dy) / s, s }; if (!n) return best; }
    if (s === minS()) break;
  }
  return best || t;
}
/* Is part of the network under it now? */
const covered = list => { const box = cornerBox(); return underButtons(list, view) || !!box && list.some(s => s.p.some(p => { const [x, y] = toScreen(...p); return x < box[0] && (box[2] ? y < box[1] : y > H - box[1]); })); };
function flyTo(t, ms = 650) {
  cancelAnimationFrame(anim); if (calm.matches || document.hidden || !ms) { Object.assign(view, t); paint(); layoutCallouts(); return; }
  const a = { ...view }, t0 = performance.now(); callouts.style.opacity = 0; Object.assign(view, t); clampView(); aim = { ...view }; Object.assign(view, a);
  const step = now => { const u = Math.min(1, (now - t0) / ms), e = 1 - (1 - u) ** 3; view.s = a.s * (t.s / a.s) ** e; view.x = a.x + (t.x - a.x) * e; view.y = a.y + (t.y - a.y) * e; if (u < 1) { paint(true); anim = requestAnimationFrame(step); } else { aim = null; paint(); layoutCallouts(); } };
  anim = requestAnimationFrame(step);
}
function followNetwork(force) {
  const shown = segs.filter(s => { const t = stateAt(s, year); return t.live || t.gone; }); if (!shown.length) return false;
  const b = boundsOf(shown), t = overview(shown), top = cardRoom(), m = top && 12, [ax, ay] = toWorld(m, top + m), [cx, cy] = toWorld(W - m, H - m);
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
  wear(); drawing++; shown = null;   // labels and pins must be drawn again, not just moved
  const st = new Map(segs.map(s => [s, stateAt(s, year)]));
  for (const [s, t] of st) {
    s.on = t.live || t.gone; const cls = ["seg"];
    if (t.live) { cls.push("live", t.mode); if (t.isNew) cls.push("new"); if (t.conv || t.elec || t.back) cls.push("conv"); if (t.stopped) cls.push("stopped"); if (t.co) cls.push(t.co); if (t.horse) cls.push("horse"); if (t.susp && !t.yard) cls.push("susp"); if (t.side || t.yard) cls.push(s.depot === 3 ? "loop" : "depot"); }
    else if (t.gone) cls.push("gone"); else if (t.past) cls.push("ghost");
    if (focusIds?.has(s.id)) cls.push("focus");
    if (t.live && plain(s, t)) cls.push("plain", ...full.has(s) ? ["covered"] : []); if (aside(s, t)) cls.push("aside");
    const c = cls.join(" "); if (s.cls !== c) { s.cls = c; for (const g of [s.u, s.g, s.c]) g.setAttribute("class", c); }
    const red = t.live && t.mode === "metro", layer = t.live && (t.side || t.yard) ? side : red ? metro : t.live && t.mode === "tram" ? street : lines, core = red ? metroCores : cores; if (s.g.parentNode !== layer) layer.append(s.g); if (s.c.parentNode !== core) core.append(s.c);
  }
  glowing = segs.filter(s => /\b(new|conv|stopped)\b/.test(s.cls));
  const live = segs.filter(s => st.get(s).live), added = segs.filter(s => st.get(s).isNew), gone = segs.filter(s => st.get(s).gone);
  marks = { arrows: [], pins: [], swaps: [], ends: lineEnds(live.filter(s => !st.get(s).susp && !s.depot)).concat(live.filter(s => s.depot === 1 && !aside(s, st.get(s))).map(s => ({ p: s.p.at(-1), n: s.ends[1], s }))) };
  const list = open === "lines" ? [] : pinned(year); if (open !== "lines") for (const s of oneWayNew(year)) marks.arrows.push(s);   // the tab with the lines has no notes about the year's changes, except those on the chosen line: see drawRoute()
  list.forEach(e => { if (e.n) { const p = anchor(e); marks.pins.push({ e, x: p[0], y: p[1] }); } }); if (trains && open !== "lines") marks.pins.push(...trains.pins());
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
const still = (s, l = line) => { const t = stateAt(s, year); return l.y === year || (t.live && !t.susp); };
const routeParts = (l = line) => [...l.r.o, ...(l.r.b || [])].map(part).filter(q => still(q.s, l));
/* The year's changes on the track the chosen line uses, each with its number at a place on the line. */
function pinsOn(parts) {
  const on = new Set(parts.map(q => q.s)), by = p => parts.some(q => q.p.some((b, i) => i && segDist2(p[0], p[1], q.p[i - 1], b) < 60 * 60));
  return pinned(year).filter(e => e.n).map(e => { const l = e.segs.map(i => byId[i]).filter(s => on.has(s)); if (!l.length) return null; let p = anchor(e); if (!by(p)) p = mid(l); return { e, x: p[0], y: p[1] }; }).filter(Boolean);
}
const routeLook = l => { const groups = [sv("g"), sv("g"), sv("g")]; for (const { s, p } of routeParts(l)) { const t = stateAt(s, year), d = "M" + p.map(q => q.join(" ")).join("L"); ["case", "main", "core"].forEach((k, i) => groups[i].append(sv("g", { class: ["seg live", t.mode, t.co, t.horse && "horse"].filter(Boolean).join(" ") }, sv("path", { d, class: k })))); } return groups; };
function drawRoute() {
  const out = line.r.o.map(part), end = (q, p, n) => q.filter(x => still(x.s)).map(x => ({ p, n: word(n), s: { len: 1e6 } }));
  route.replaceChildren(...routeLook(line)); if (world.lastChild !== chosen) world.append(route, chosen);
  const cut = line.r.c || 0, ends = [...end([out[0]], out[0].p[0], cut & 1 ? "" : line.a), ...(line.a === line.b && !cut ? [] : end([out.at(-1)], out.at(-1).p.at(-1), cut & 2 ? "" : line.b)), ...(line.r.d || []).map(([k, m]) => ({ p: part([k, m, m + 1]).p[0], n: "", s: { len: 0 } }))]; marks = { arrows: [], pins: open === "lines" ? pinsOn(routeParts()) : [], swaps: [], ends };
}
/* ---------- the lines in their own colours ---------- */
/* In the tab with the lines the map is like the official ones: each line in its own colour, side by side where they share a track. Metro lines are thicker, and without the white stripe, which would make the colours pale. N.colours has the colours by period, and N.strands which lines ran and how far each lies to the right of its track, in half strands of metro and half strands of tram (tools/strands.py). Before the first map with colours, and in the other tabs, nothing of this shows. */
const coloursOf = m => N.colours[m === "metro" ? "metro" : "tram"].findLast(q => q[0] <= year)?.[1], dressed = m => open === "lines" && !!coloursOf(m);
const hues = c => `--a:${c[0]};--b:${c[1]}`, badgeHues = c => `--a:${c[2]};--b:${c[3]};--ta:${c[4]};--tb:${c[5]}`;   // the line on the map, and its badge: [light, dark] and the number on it (badge() in tools/strands.py)
const badge = (n, m, plain) => { const c = coloursOf(m)?.[n]; return el("span", { className: "num " + (c ? "own" : plain), style: c ? badgeHues(c) : "", textContent: n || "·" }); };
const strandsM = sv("g", { class: "strands" }), strandsT = sv("g", { class: "strands" }); metroCores.after(strandsM); street.after(strandsT);
const chosen = sv("g", { class: "strands" }); world.append(chosen);   // the chosen line, above everything else
/* The line under the cursor lights up in the tab with the lines, on the map and in the list. It is drawn once more on top, and the others step back. */
const glow = sv("g", { id: "hint" }); let hinted = null;
function hint(l) {
  if (l && sameLine(l, line)) l = null; if (l ? sameLine(l, hinted) : !hinted) return; hinted = l; $("#net").classList.toggle("hint", !!l); for (const b of document.querySelectorAll(".lines button")) b.classList.toggle("hint", !!sameLine(b.line, l));
  const w = l && worn?.find(q => q.y === l.y && q.i === l.i); glow.setAttribute("class", w ? "strands" : ""); if (w) glow.style.setProperty("--w", (w.metro ? strandsM : strandsT).style.getPropertyValue("--w"));
  glow.replaceChildren(...!l ? [] : w ? w.g.map(g => { const c = g.cloneNode(); c.classList.add("on"); return c; }) : routeLook(l)); if (l) world.append(glow);
}
/* The lines at a place on the map: one if they have their own colours and lie side by side, or all that share the track. reach: in pixels. */
function linesAt(px, py, reach) {
  if (open !== "lines") return []; const [x, y] = toWorld(px, py), r2 = (reach / view.s) ** 2, away = p => { let d = 1e12; for (let i = 1; i < p.length; i++) d = Math.min(d, segDist2(x, y, p[i - 1], p[i])); return d; };
  let best = null, far = r2; for (const w of worn || []) for (const p of w.at || []) { const d = away(p); if (d < far) { far = d; best = w; } }
  if (best) return [listed(N.lines.find(l => l.y === best.y), best.i)];
  const s = pick(px, py), metro = s && stateAt(s, year).mode === "metro"; if (!s || dressed(metro ? "metro" : "tram")) return []; const list = listFor(metro); if (!list) return [];
  return list.l.map((_, i) => listed(list, i)).filter(k => k.r && (k.m === "metro") === metro && [...k.r.o, ...(k.r.b || [])].some(q => segs[q[0]] === s && away(part(q).p) < (12 / view.s) ** 2));
}
/* What a click there chooses: the line, or the next one when several share the track. Another click on the last of them lets go. */
const nextLine = l => { const i = l.findIndex(k => sameLine(k, line)); return i < 0 ? l[0] : l[i + 1] || l[i]; };
function clickLine(px, py, reach) { const l = linesAt(px, py, reach); if (!l.length) return false; pickLine(nextLine(l)); document.querySelector('.lines [aria-pressed="true"]')?.scrollIntoView({ block: "nearest" }); return true; }
let worn = null, wornKey = "", wornAt = 0, wearTime = 0, full = new Set();   // worn: the lines drawn now. full: stretches that a line covers from end to end
/* The tab with the lines shows only where the lines go: no side tracks or loops, and from the first map with colours no other track without a line either. What opened that year stays, as the lists of lines can be from the year before. */
const aside = (s, t) => open === "lines" && t.live && (t.side || t.yard || plain(s, t) && !full.has(s) && !t.isNew);
const plain = (s, t) => dressed("tram") || dressed("metro") && (t.mode === "metro" || full.has(s));
function wear() {
  const set = dressed("metro") ? N.strands.findLast(q => q.y <= year) : null, open_ = (s, y) => { const t = stateAt(s, year); return y === year || (t.live && !t.susp); };
  for (const m of ["metro", "tram"]) $("#totals").classList.toggle("own-" + m, dressed(m));
  route.style.display = set && line && dressed(line.m) ? "none" : ""; if (!set) { if (worn) { worn = null; wornKey = ""; full = new Set(); for (const g of [strandsM, strandsT, chosen]) g.replaceChildren(); } return; }
  const colours = [coloursOf("metro"), coloursOf("tram")], key = [set.y, ...["metro", "tram"].map(k => N.colours[k].findLastIndex(q => q[0] <= year)), line ? line.y + "/" + line.i : "", ...set.l.flatMap(([y, , ...paths]) => y === year ? "" : paths.flatMap(p => p.filter((_, j) => j % 5 === 0 && !open_(segs[p[j]], y))))].join();
  if (key === wornKey) return; wornKey = key; wornAt = 0; full = new Set(); worn = set.l.map(([y, i, ...paths]) => {
    const x = N.lines.find(l => l.y === y).l[i], [n, m] = x, r = routeOf(x), metro = m === "metro", c = colours[metro ? 0 : 1]?.[n], on = line && line.y === y && line.i === i ? " on" : ""; for (const [k, , b] of [...r.o, ...(r.b || [])]) if (b === undefined && open_(segs[k], y)) full.add(segs[k]);
    const runs = []; for (const p of paths) { let run = null; for (let j = 0; j < p.length; j += 5) if (!open_(segs[p[j]], y)) run = null; else { if (!run) runs.push(run = []); run.push({ s: p[j], c: (p[j + 1] + p[j + 2]) / 2, p: part(p.slice(j, j + 3)).p, side: p[j + 2] > p[j + 1] ? 1 : -1, m: p[j + 3], t: p[j + 4] }); } }
    return { y, i, metro, on, runs, g: ["case", "main"].map(k => sv("path", { class: k + " own" + on, "data-line": n, style: c ? hues(c) : "--a:var(--tram);--b:var(--tram)" })) };
  });
  const beside = {}; for (const w of worn) for (const run of w.runs) for (const b of run) { const a = beside[b.s] ||= []; a.push([b, w]); }   // how many lines share each piece
  for (const l of Object.values(beside)) for (const [b] of l) b.n = new Set(l.filter(([q]) => Math.abs(q.c - b.c) < 8).map(q => q[1])).size;
  for (const [g, metro] of [[strandsM, true], [strandsT, false]]) { const l = worn.filter(w => w.metro === metro && !w.on); g.replaceChildren(...[0, 1].flatMap(k => l.map(w => w.g[k]))); }
  chosen.replaceChildren(...worn.filter(w => w.on).flatMap(w => w.g)); if (line && world.lastChild !== chosen) world.append(route, chosen);   // the railways for testing are added later
}
/* Points that matter at this scale: what lies less than half a pixel off a straight line is left out. */
function sparse(p, tol) {
  if (p.length < 3) return p; const keep = new Uint8Array(p.length), todo = [[0, p.length - 1]]; keep[0] = keep[p.length - 1] = 1;
  while (todo.length) { const [a, b] = todo.pop(); let far = 0, at = 0; for (let i = a + 1; i < b; i++) { const d = segDist2(p[i][0], p[i][1], p[a], p[b]); if (d > far) { far = d; at = i; } } if (far > tol * tol) { keep[at] = 1; todo.push([a, at], [at, b]); } }
  return p.filter((_, i) => keep[i]);
}
/* One line beside its tracks. k: metres in a pixel, wide(piece): metres to the right. Where other lines join or leave, the line moves over little by little on the side where it has fewer beside it, so that it runs straight through the junction. Cuts are in whole metres, so two pieces can overlap by up to a metre: such a step back would turn right into left, and is left out. */
function strand(run, k, wide) {
  const q = [], ends = []; let t = 0; const EASE = 9 * k, LONG = 45 * k;
  for (const r of run) { const o = wide(r) * r.side; for (const p of r.sparse) { const a = q.at(-1), d = a ? Math.sqrt(dist2(a, p)) : 0; if (a && d < 1.2) continue; t += d; q.push([p[0], p[1], t]); } ends.push([t, o, r.n]); }
  if (q.length < 2) return ""; const steps = []; for (let i = 1; i < ends.length; i++) if (ends[i][1] !== ends[i - 1][1]) steps.push(i);
  const moves = steps.map((i, j) => { const v = ends[i - 1][0], n = ends[i][2] - ends[i - 1][2], back = v - (j ? ends[steps[j - 1] - 1][0] : 0), on = (j < steps.length - 1 ? ends[steps[j + 1] - 1][0] : t) - v, far = d => Math.min(LONG, d); return [n > 0 ? v - far(back) : n < 0 ? v : v - Math.min(EASE, back / 2), n > 0 ? v : n < 0 ? v + far(on) : v + Math.min(EASE, on / 2), ends[i][1] - ends[i - 1][1], n && (n > 0 ? back : on) <= LONG]; });
  const beside = v => { let o = ends[0][1]; for (const [a, b, d, even] of moves) if (v >= b) o += d; else if (v > a) { const f = (v - a) / (b - a); o += d * (even ? f : f * f * (3 - 2 * f)); } return o; };   // on a short stretch straight across from end to end
  const more = moves.flatMap(([a, b]) => [0, .2, .35, .5, .65, .8, 1].map(f => a + (b - a) * f)).filter(v => v > 0 && v < t).sort((a, b) => a - b), c = [q[0]]; let j = 0;
  for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i]; for (; j < more.length && more[j] < b[2]; j++) if (more[j] > c.at(-1)[2] + .2 * k && more[j] < b[2] - .2 * k) { const f = (more[j] - a[2]) / (b[2] - a[2]); c.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, more[j]]); } c.push(b); }
  const out = [], n = c.length, unit = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y) || 1; return [x / d, y / d]; };
  for (let i = 0; i < n; i++) {
    const p = c[i], o = beside(p[2]), u = unit(c[Math.max(0, i - 1)], c[Math.max(1, i)]), v = unit(c[Math.min(n - 2, i)], c[Math.min(n - 1, i + 1)]); let x = u[0] + v[0], y = u[1] + v[1]; const d = Math.hypot(x, y); if (d < .3) { x = v[0]; y = v[1]; } else { x /= d; y /= d; }
    const w = o / Math.max(o * (u[0] * v[1] - u[1] * v[0]) > 0 ? .3 : .55, x * v[0] + y * v[1]), X = p[0] - y * w, Y = p[1] + x * w, far = Math.abs(o); let ok = true;
    if (far > .6 * k) { const lim = (far * .86) ** 2, reach = far * 3 + 2 * k; for (let h = i; h > 0 && ok && p[2] - c[h][2] < reach; h--) if (segDist2(X, Y, c[h - 1], c[h]) < lim) ok = false; for (let h = i; h < n - 1 && ok && c[h][2] - p[2] < reach; h++) if (segDist2(X, Y, c[h], c[h + 1]) < lim) ok = false; }   // inside a sharp bend a point can end up nearer to the track than it should be
    if (ok || !i || i === n - 1) out.push([X, Y]);
  }
  strand.last = out; const f = v => Math.round(v * 10) / 10; let d = `M${f(out[0][0])} ${f(out[0][1])}`;
  for (let i = 1; i < out.length - 1; i++) {   // corners a little rounded
    const p = out[i], a = out[i - 1], b = out[i + 1], u = unit(a, p), v = unit(p, b); if (u[0] * v[0] + u[1] * v[1] > .97) { d += `L${f(p[0])} ${f(p[1])}`; continue; }
    const la = Math.min(5 * k, Math.sqrt(dist2(a, p)) / 2), lb = Math.min(5 * k, Math.sqrt(dist2(p, b)) / 2); d += `L${f(p[0] - u[0] * la)} ${f(p[1] - u[1] * la)}Q${f(p[0])} ${f(p[1])} ${f(p[0] + v[0] * lb)} ${f(p[1] + v[1] * lb)}`;
  }
  return d + `L${f(out.at(-1)[0])} ${f(out.at(-1)[1])}`;
}
/* Widths are in pixels, so the lines are laid out anew for each scale. While the map zooms, small changes wait, and longer on slow computers. */
function fitStrands(moving) {
  if (!worn) return; const s = view.s, r = wornAt ? s / wornAt : 9, slack = !moving ? 1.0001 : wearTime > 9 ? 1.2 : 1.03; if (r < slack && r > 1 / slack) return; const t0 = performance.now(), k = 1 / s, z = Math.log2(s / .045);
  const wm = Math.max(3.7, Math.min(6.4, 4.3 + .8 * z)), wt = Math.max(2.2, Math.min(4.4, 2.8 + .57 * z)), gap = Math.max(.5, Math.min(1.1, .6 + .15 * z)), pm = (wm + gap) * k / 2, pt = (wt + gap) * k / 2, tol = .45 * k;
  strandsM.style.setProperty("--w", wm + "px"); strandsT.style.setProperty("--w", wt + "px"); chosen.style.setProperty("--w", (line?.m === "metro" ? wm : wt) + "px");
  for (const w of worn) { for (const run of w.runs) for (const b of run) b.sparse = sparse(b.p, tol); w.at = []; const d = w.runs.map(run => { strand.last = null; const q = strand(run, k, b => b.m * pm + b.t * pt); if (strand.last) w.at.push(strand.last); return q; }).join(""); for (const e of w.g) e.setAttribute("d", d); }
  wornAt = s; wearTime = performance.now() - t0;
}
/* A stop of the chosen line lies on the line as it is drawn, beside the middle of the track. */
function onLine(p) {
  const w = line && worn?.find(q => q.on); if (!w?.at) return p; let best = p, far = (12 / view.s) ** 2;
  for (const l of w.at) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], x = b[0] - a[0], y = b[1] - a[1], u = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))), q = [a[0] + x * u, a[1] + y * u], d = dist2(p, q); if (d < far) { far = d; best = q; } }
  return best;
}
/* A row in the legend with the numbers of the lines in their colours. */
function ownRow(m) {
  const metro = m === "metro", l = listFor(metro); if (!l || !at(year)[metro ? "metro" : "tram"]) return null; const s = swatch(""), add = w => s.append(sv("path", { d: "M2 6H32", style: `stroke:var(${w[0]});stroke-width:${w[1]};stroke-linecap:round` })); add(["--ink2", metro ? 5.4 : 3]); if (metro) add(["--panel", 1.4]);
  return el("div", { className: "row told" }, s, el("span", { textContent: T.legend[m] }, el("span", { className: "badges" }, ...l.l.filter(x => (x[1] === "metro") === metro).map(x => badge(x[0], x[1], x[1])))), el("b", { textContent: km(at(year)[m]) + " km" }));
}
const lineName = l => [l.n && (/\d/.test(l.n) ? T.line(l.n) : l.n), `${word(l.a)} – ${word(l.b)}`].filter(Boolean).join(" ");
const sameLine = (l, k) => l && k && l.y === k.y && l.i === k.i;
/* The way of a line in the year shown. When track closed between two lists of lines, the build has laid the line anew on what was still open: [6] has [[first year, way], ...], or only the year when the old way was open again. "c" in a way tells that it was cut short: 1 at the first stop, 2 at the last. */
const routeOf = x => x[6]?.findLast(q => q[0] <= year)?.[1] || x[5];
const listed = (l, i) => { const x = l.l[i], r = routeOf(x); return { y: l.y, i, n: x[0], m: x[1], a: x[2], b: x[3], r, moved: r !== x[5] }; };
const listFor = metro => N.lines.findLast(l => l.y <= year && l.l.some(x => (x[1] === "metro") === metro));
/* The same line in the list for another year: same number and at least one end in common, or both ends if it had no number. */
function lineNow() {
  const l = listFor(line.m === "metro"); if (!l || (line.m === "metro" && !at(year).metro)) return null; if (l.y === line.y) return listed(l, line.i);
  const same = l.l.map((_, i) => listed(l, i)).filter(k => k.r && (k.m === "metro") === (line.m === "metro") && k.n === line.n).map(k => [k, [k.a, k.b].filter(q => q === line.a || q === line.b).length]).filter(([k, n]) => n >= (k.n ? 1 : 2)).sort((a, b) => b[1] - a[1]);
  return same[0]?.[0] || null;
}
function setLine(l) {
  const before = !!line; line = l; $("#net").classList.toggle("line", !!l); if (!l) route.replaceChildren();
  const box = $("#picked"), had = box.contains(document.activeElement); box.replaceChildren();
  if (l) box.append(el("button", { title: T.clearLine, onclick: () => pickLine(null) }, el("span", { textContent: lineName(l) + (l.y === year ? "" : ` (${l.y})`) }), el("span", { className: "x", textContent: "×", "aria-hidden": "true" }), el("span", { className: "vh", textContent: T.clearLine })));
  for (const b of document.querySelectorAll(".lines button")) { b.setAttribute("aria-pressed", sameLine(b.line, l)); const note = b.querySelector(".cut"); note.hidden = !(sameLine(b.line, l) && l.moved); if (!note.hidden) note.textContent = l.r.c ? T.cutLine : T.movedLine; }
  if (had && before && !l) document.querySelector(".lines button.last")?.focus({ preventScroll: true });
}
/* The whole route in view, below the box with its name. */
function fitLine(parts) {
  const b = boundsOf(parts), pad = W < 620 ? .1 : .13, top = $("#picked").offsetHeight + 14, low = narrow.matches ? $("#step").offsetHeight + 14 : 0, box = cornerBox();
  const fit = left => { const s = Math.max(minS(), Math.min(.5, (W - left) * (1 - 2 * pad) / Math.max(300, b[2] - b[0]), (H - top - low) * (low ? .9 : .84) / Math.max(300, b[3] - b[1]))); return { x: (b[0] + b[2]) / 2 - left / 2 / s, y: (b[1] + b[3]) / 2 - (top - low) / 2 / s, s }; }, t = fit(0);
  return box && parts.some(q => q.p.some(([x, y]) => { const v = (y - t.y) * t.s + H / 2; return (x - t.x) * t.s + W / 2 < box[0] && (box[2] ? v < box[1] : v > H - box[1]); })) ? fit(box[0]) : t;   // clear of the legend and the card with the year, and on phones of the buttons
}
function pickLine(l) {
  if (l && sameLine(l, line)) l = null; if (!l && !line) return;
  if (l) before = remember(); sticky = reading = null; document.querySelectorAll(".ev.on").forEach(x => x.classList.remove("on")); setFocus(null); hideTip();
  for (const b of document.querySelectorAll(".lines button")) b.classList.toggle("last", sameLine(b.line, l || line));
  setLine(l); drawNetwork(); placed = []; callouts.replaceChildren();
  if (l) { const q = routeParts(); setFollow(false); if (q.length) flyTo(fitLine(q)); else paint(); if (narrow.matches) map.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" }); }
  else goBack();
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
  for (let n = 0; n < 12; n++) { let hit = false; for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) { let dx = q[j].x - q[i].x, dy = q[j].y - q[i].y, d = Math.hypot(dx, dy); if (d >= 22) continue; hit = true; if (d < .5) { dx = Math.cos(j * 2.4); dy = Math.sin(j * 2.4); d = 1; } const m = (22.5 - Math.min(d, 22)) / 2 / d; const t = q[j].p.e.rail && !q[i].p.e.rail ? 1 : 0; q[i].x -= dx * m * (1 - t); q[i].y -= dy * m * (1 - t); q[j].x += dx * m * (1 + t); q[j].y += dy * m * (1 + t); } if (!hit) break; }
  return q;
}
/* ---------- overlay: arrows, termini, callouts ---------- */
function arrowPath(x, y, a, r) { const c = Math.cos(a), s = Math.sin(a), q = (u, v) => `${(x + u * c - v * s).toFixed(1)} ${(y + u * s + v * c).toFixed(1)}`; return `M${q(r, 0)}L${q(-r * .75, r * .82)}L${q(-r * .3, 0)}L${q(-r * .75, -r * .82)}Z`; }
const creditBox = moving => { const [w, h, x, y] = sizeOf("#credit", moving); return [x - 4, y - 2, w + 8, h + 8]; };
/* The sizes of the boxes on the map. While it moves they stay as they were: asking the browser makes it lay out the page at once. */
let sizes = {}; const sizeOf = (id, moving) => { const key = [drawing, W, H, folded()].join(), e = $(id); if (sizes.key !== key) sizes = { key }; return moving && sizes[id] || (sizes[id] = [e.offsetWidth, e.offsetHeight, e.offsetLeft, e.offsetTop]); };
function drawOver(moving) {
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
  const spots = pinSpots(), used = [...narrow.matches ? [...cardRoom() ? [[0, 0, W, cardRoom()]] : [], [0, H - 22, 215, 22], [W - 118, H - 70, 118, 70], ...(open === "lines" ? [W < 370 ? [0, H - 76, 56, 76] : [W - 173, H - 70, 60, 70]] : [])] : [[W - 172, 0, 172, 54], creditBox(moving), ...(folded() ? [[0, 0, sizeOf("#panel", moving)[0] + 18, sizeOf("#panel", moving)[1] + 18]] : [[0, H - sizeOf("#legend", moving)[1] - 16, sizeOf("#legend", moving)[0] + 16, 400]])], ...spots.map(({ x, y }) => [x - 10, y - 10, 20, 20])], clash = b => used.some(u => b[0] < u[0] + u[2] && b[0] + b[2] > u[0] && b[1] < u[1] + u[3] && b[1] + b[3] > u[1]);
  for (const q of marks.ends) { q.at = onLine(q.p); const [x, y] = toScreen(...q.at); used.push([x - 5, y - 5, 10, 10]); }
  const crowd = netPts();
  for (const q of [...marks.ends].sort((a, b) => b.s.len - a.s.len)) {
    const [x, y] = toScreen(...q.at); if (x < 0 || y < 0 || x > W || y > H || (q.s.depot && view.s < .16)) continue;
    add("circle", { cx: x, cy: y, r: 3.6, style: "fill:var(--panel);stroke:var(--ink);stroke-width:2" }); if (!q.n) continue;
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
  for (const { p, x, y } of spots) { if (!seen(p)) continue; add(...p.e.rail ? ["rect", { x: x - 9, y: y - 9, width: 18, height: 18, rx: 4.5, style: `fill:var(${kindVar(p.e)});stroke:var(--land);stroke-width:2` }] : ["circle", { cx: x, cy: y, r: 9.5, style: `fill:var(${kindVar(p.e)});stroke:var(--land);stroke-width:2` }]); add("text", { x, y: y + 4, "text-anchor": "middle", style: "fill:#fff;stroke:none;font-size:11.5px;font-weight:700" }, String(p.e.n)); }
  over.replaceChildren(all);
}
const kindVar = e => e.kind === "o" ? "--open" : e.kind === "c" ? "--close" : "--ink2";
let placed = [], labelBoxes = [], notes = true;
/* A change that is chosen, or pointed at in the list, is alone on the map: the numbers and boxes of the others are hidden until it is let go. */
let pointed = null, alone = null; const lone = () => pointed || sticky, seen = p => !lone() || p.e === lone();
/* The text boxes can be switched off. The numbered dots stay, as they match the list. */
function showNotes(on, save) {
  notes = on; $("#notes").setAttribute("aria-pressed", on);
  if (save) { layoutCallouts(); try { localStorage.setItem("notes", on ? 1 : 0); } catch { /* storage switched off */ } }
}
/* The change the reader has picked has its box also when the boxes are switched off. Phones have no boxes: the text is on the card at the top. */
function layoutCallouts() {
  if (stage.style.transform) paint();
  const was = placed.find(q => q.pin.e === lone()); alone = lone(); callouts.replaceChildren(); placed = []; drawOver(); if (narrow.matches ? !sticky?.rail : !sticky && !notes) return; const small = W < 620, max = small ? (H < 360 ? 2 : 3) : 7;
  const spots = pinSpots(), pins = spots.map(({ p, x, y }) => ({ ...p, pin: p, q: [x, y] })).filter(p => p.q[0] > 0 && p.q[1] > 0 && p.q[0] < W && p.q[1] < H && seen(p) && (p.e === sticky || notes && !narrow.matches)).sort((a, b) => (b.e === sticky) - (a.e === sticky) || !!a.e.rail - !!b.e.rail || b.e.imp - a.e.imp || a.e.n - b.e.n).slice(0, max).filter((p, i, l) => !p.e.rail || l.slice(0, i).filter(q => q.e.rail).length < 3);
  const crowd = netPts();
  const no = [narrow.matches ? [W - 118, H - 70, 118, 70] : [W - 176, 0, 176, 58], narrow.matches ? [0, H - 22, W, 40] : folded() ? [0, 0, $("#panel").offsetWidth + 24, $("#panel").offsetHeight + 24] : [0, H - $("#legend").offsetHeight - 20, $("#legend").offsetWidth + 20, 400], ...narrow.matches ? [] : [creditBox()]], boxes = [];
  const hit = (a, b, m = 0) => a[0] < b[0] + b[2] + m && a[0] + a[2] + m > b[0] && a[1] < b[1] + b[3] + m && a[1] + a[3] + m > b[1];
  for (const p of pins) {
    const box = el("button", { className: "call " + (p.e.kind || ""), tabIndex: -1, title: T.read, onclick: () => readEvent(p.e) }, el("b", { textContent: `${VERB[p.e.type] || T.event} ${fmtDate(p.e.date).replace(/ \d{4}$/, "").replace(/^\d{4}$/, "")}`.trim() }), p.e.title); callouts.append(box);
    const w = box.offsetWidth, h = box.offsetHeight; let best = null;
    if (was) { const b = [p.q[0] + was.dx, p.q[1] + was.dy, w, h]; if (b[0] >= 8 && b[1] >= 8 && b[0] + w <= W - 8 && b[1] + h <= H - 22 && !no.some(n => hit(b, n))) best = { cost: -1, b }; }   // where it already was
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
  if (m === "limit") l("--limit", 1.6, "7 4.5");
  if (m === "horse") l("--horse", 3.4, "7 4"); else if (COLOR[m]) l(COLOR[m], 3.4); if (m === "gone") l("--close", 3.4, "7 5"); if (m === "ghost") s.append(sv("path", { d: "M2 6H32", style: "stroke:var(--ghost);stroke-width:2;stroke-dasharray:.1 4.4;stroke-linecap:round" })); if (m === "susp") s.append(sv("path", { d: "M3 6H32", style: "stroke:var(--ink2);stroke-width:3;stroke-dasharray:.1 6;stroke-linecap:round" }));
  if (m === "stopped") s.append(sv("path", { d: "M5 6H28", style: "stroke:var(--close);stroke-width:11;opacity:var(--glow2);stroke-linecap:round" }));
  if (m === "new") { s.append(sv("path", { d: "M5 6H28", style: "stroke:var(--open);stroke-width:11;opacity:var(--glow);stroke-linecap:round" })); } if (m === "loop") s.append(sv("circle", { cx: 17, cy: 6, r: 4.6, style: "fill:none;stroke:var(--tram);stroke-width:1.8" })); if (m === "way") s.append(sv("path", { d: arrowPath(17, 6, 0, 6), style: "fill:var(--open)" })); return s; };
/* The cursor on "Trikk", "T-bane" or a company in the panel or the legend: its track stands out on the map while the rest steps back. mode, and the company if it is only one. */
let kindOn = false;
function showKind(mode, co) {
  if (!mode && !kindOn) return; kindOn = !!mode; $("#net").classList.toggle("kind", kindOn); strandsM.classList.toggle("kind", mode === "metro"); strandsT.classList.toggle("kind", !!mode && mode !== "metro");
  for (const s of segs) { const t = mode && stateAt(s, year), on = !!t && t.live && t.mode === mode && (!co || (t.horse ? "horse" : t.co) === co); for (const g of [s.u, s.g, s.c]) g.classList.toggle("kind", on); }
}
function lights(row, mode, co) { row.onpointerenter = e => { if (e.pointerType === "mouse") showKind(mode, co); }; row.onpointerleave = () => showKind(); return row; }
/* Metres of track per company: street trams before the merger in 1924, and light rail. Horse trams, all run by one company, are counted apart. */
function companies(y, mode) { const c = {}; for (const s of segs) { const t = stateAt(s, y); if (t.live && !t.susp && !t.side && t.mode === mode && t.co) { const k = t.horse ? "horse" : t.co; c[k] = (c[k] || 0) + s.len; } } return c; }
const lineCompany = (y, n) => y >= 1924 ? "" : y < 1894 ? "horse" : !n || (n >= 4 && n <= 11) ? "ks" : n <= 3 ? "kes" : "joint";   // 1910: Blue took 1–3, Green 4 and up
/* The side panel can be folded away. A small card with the year and the legend then stays on the map; on phones there is no side panel to fold. */
function placeLegend() { $(narrow.matches ? "#key" : folded() ? ".yearhead" : "#map").append($("#legend")); }   // on phones it is folded away
const folded = () => !narrow.matches && $("#app").classList.contains("folded");
function fold(on, save) {
  $("#app").classList.toggle("folded", on); const b = $("#fold"), text = on ? T.unfold : T.fold; b.setAttribute("aria-expanded", !on); b.setAttribute("aria-label", text); b.title = text;
  placeLegend(); if (party.years.includes(year)) celebrate(); if (save) try { localStorage.setItem("folded", on ? 1 : 0); } catch { /* storage switched off */ }
}
$("#prev").onclick = () => go(year - 1); $("#next").onclick = () => go(year + 1);   // phones: one year at a time, where the thumb is
$("#down").onclick = () => scrollTo({ top: map.offsetTop + map.offsetHeight, behavior: calm.matches ? "auto" : "smooth" });   // phones: past the map, to the text
$("#fold").onclick = () => fold(!folded(), true);
/* The trams turn 100 and 150: a party hat on the year (not on the folded card) and fireworks behind it, in the colours of the lines. The fireworks stop by themselves. */
const party = { years: [1975, 2025], anim: 0, wait: 0 };
function celebrate() {
  const on = party.years.includes(year), cv = $("#sparks"), c = cv.getContext("2d"); $("#year").classList.toggle("hat", on);
  cancelAnimationFrame(party.anim); clearTimeout(party.wait); cv.hidden = !on; if (cv.hidden) return;
  const w = cv.clientWidth, h = cv.clientHeight, era = $(".era"), text = era.offsetLeft - 8, below = era.offsetTop - 4, q = devicePixelRatio || 1, cols = ["--tram", "--metro", "--suburban", "--ks"].map(css), bits = []; cv.width = w * q; cv.height = h * q; c.lineCap = "round"; let shots = 0;
  const burst = () => {
    const x = w * [.2, .78, .42, .1, .92, .6][shots % 6] + Math.random() * 16 - 8, y = h * [.34, .3, .6, .7, .62, .24][shots % 6], n = 26, col = cols[shots++ % cols.length], pow = h * (.9 + Math.random() * .3);
    for (let i = 0; i < n; i++) { const a = (i + Math.random() * .6) / n * 2 * Math.PI, v = pow * (i % 2 ? 1 : .6); bits.push({ x, y, a, v, col, t: 0, life: 1.1 + Math.random() * .5 }); }
  };
  const draw = dt => {   // each spark slows down as it flies out, and falls a little
    c.setTransform(q, 0, 0, q, 0, 0); c.clearRect(0, 0, w, h); c.lineWidth = 1.7;
    for (const b of bits) { b.t += dt; const k = b.t / b.life; if (k >= 1) continue; const at = t => { const r = b.v * .5 * (1 - Math.exp(-2.6 * t)); return [b.x + Math.cos(b.a) * r, b.y + Math.sin(b.a) * r + 16 * t * t]; }; c.globalAlpha = ((folded() ? at(b.t)[1] > below : at(b.t)[0] > text) ? .45 : .9) * (1 - k * k); c.strokeStyle = b.col; c.beginPath(); c.moveTo(...at(Math.max(0, b.t - .13))); c.lineTo(...at(b.t)); c.stroke(); }
  };
  if (calm.matches) { for (let i = 0; i < 5; i++) burst(); draw(.4); return; }
  let last = 0, next = 0, run = 0; const step = now => { const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now; run += dt; if (run >= next && run < 7) { burst(); next = run + .38; } draw(dt); if (run < 9) party.anim = requestAnimationFrame(step); else c.clearRect(0, 0, w, h); };
  c.clearRect(0, 0, w, h); party.wait = setTimeout(() => { party.anim = requestAnimationFrame(step); }, 160);   // not while the slider only passes by
}
function drawPanel() {
  $("#year").textContent = year; const era = N.eras.findLast(e => e.from <= year); $("#era-name").textContent = era.name; $("#era-text").textContent = era.text.replaceAll("T-bane", "T-\u2060bane");   // never split at the hyphen
  celebrate();
 
  showKind(); const r = at(year), tot = $("#totals"); tot.replaceChildren();
  for (const m of ["tram", "suburban", "metro"]) {
    if (!r[m]) continue;
    const co = companies(year, m), only = Object.keys(co)[0], split = Object.keys(co).length > 1 || m === "suburban" && only !== "all", horse = only === "horse" && !split;
    tot.append(lights(el("div", { className: split ? "tot head" : "tot" }, split ? el("span") : swatch(horse || m === "suburban" ? only : m, m === "suburban"), horse ? T.horse : MODE[m], el("b", { textContent: km(r[m]) + " km" })), m));
    if (split) for (const c of m === "tram" ? ["horse", "ks", "kes", "kks"] : Object.keys(EDGE)) if (co[c]) tot.append(lights(el("div", { className: "tot part" }, swatch(c, m === "suburban"), T.company[c][0], el("b", { textContent: km(co[c]) + " km" })), m, c));
  }
  tot.append(el("div", { className: "tot sum" }, el("span", { textContent: T.route }), el("b", { textContent: km(r.tram + r.suburban + r.metro) + " km" })));
  drawLoops(); drawFacts(); fillTab();
  const list = pinned(year), ol = $("#changes"), q = $("#quiet"); ol.replaceChildren(); q.replaceChildren(); const facts = N.notes.filter(n => n.from <= year && year <= n.to); q.hidden = list.length > 0 && !facts.length; $("#changes-title").textContent = list.length ? T.changed(year) : T.unchanged(year);
  const rows = drawPanel.rows = (list, ol) => { for (const e of list) {
    const phone = narrow.matches, text = el("p", { textContent: e.text }), body = el("span", {}, el("span", { className: "t", textContent: e.title }), el("div", { className: "d", textContent: [VERB[e.type] || T.event, phone ? fmtDate(e.date).replace(/ ?\d{4}$/, "") : fmtDate(e.date)].filter(Boolean).join(" · ") }), phone ? null : text);
    const pin = el("span", { className: "pin " + (e.n ? e.kind || "" : "n"), textContent: e.n || "·" }), row = el(e.n || phone ? "button" : "div", { className: "ev" }, pin, body), src = e.src.length ? el("div", { className: "src" }, T.cites, ...e.src.flatMap(([n, u]) => [el("a", { href: u, target: "_blank", rel: "noopener", textContent: word(n) }), " "])) : null, photo = photoButton(e.id, e.title), snap = photo ? el("div", { className: "snap" }, photo) : null;
    if (phone) {   // title and date only; a tap opens the text
      const more = el("div", { className: "more", hidden: list.length > 1 }, text, e.n ? el("button", { className: "jump", textContent: T.show, onclick: () => { if (sticky === e) sticky = null; focusEvent(e, row); } }) : null, photo, src), mark = () => row.setAttribute("aria-expanded", !more.hidden);
      row.onclick = () => { more.hidden = !more.hidden; mark(); }; mark(); ol.append(el("li", {}, row, more)); continue;
    }
    if (e.n) { row.title = T.show; row.onclick = () => focusEvent(e, row); row.onpointerenter = () => { pointed = e; setFocus(e.segs); }; row.onpointerleave = () => { pointed = null; setFocus(sticky?.segs); }; }
    ol.append(el("li", {}, row, snap, src));
  } }; rows(list, ol); trains?.panel();
  if (list.length && facts.length) q.append(el("h2", { textContent: T.also(year) })); for (const n of facts) q.append(el("div", { className: "note" }, el("strong", { textContent: n.title }), n.from < n.to ? el("div", { className: "d", textContent: `${n.from}–${n.to}` }) : "", el("p", { textContent: n.text }), (n.photo && photoButton(n.photo, n.title)) || "", el("div", { className: "src" }, T.cites, ...n.src.flatMap(([t, u]) => [el("a", { href: u, target: "_blank", rel: "noopener", textContent: word(t) }), " "]))));   // what else went on: not a change, so no number and no mark on the map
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
      const text = [badge(n, m, m === "tram" && lineCompany(s.y, n) || m), el("span", {}, `${word(a)} – ${word(b)}`, v ? el("small", { textContent: v.startsWith("(") ? word(v) : T.via + word(v) }) : null, el("small", { className: "cut", hidden: !!r, textContent: r ? T.cutLine : T.noRoute }))];
      if (!r) return el("li", {}, el("div", {}, ...text));
      const row = el("button", { onclick: () => pickLine(row.line) }, ...text); row.line = listed(s, i); row.setAttribute("aria-pressed", false); return el("li", {}, row);
    })));
  }
  if (coloursOf("metro") && f.childElementCount) f.append(el("p", { className: "d hue", textContent: T.lineColours }));
  if (!f.childElementCount) f.append(el("p", { className: "d", textContent: T.noLines }));
}
/* The company that ran each group of light rail lines, by the last year it did. */
const RAN = { eb: [[1964, "eb"], [1973, "os"]], west: [[1974, "hkb"], [Y1, "all"]], east: [[1923, "kes"], [1943, "bb"], [1973, "os"]] };
const carSwatch = m => { if (!RAN[m]) return swatch(m); const c = RAN[m].find(([y]) => year <= y); return c ? swatch(c[1], true) : swatch("tram"); };
/* A real photo of a vehicle type or an event. It is only fetched when someone asks for it. */
const CAMERA = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7 5l1-1.8h4L13 5h3.2A1.3 1.3 0 0 1 17.5 6.300v8.400a1.3 1.3 0 0 1-1.3 1.300H3.800a1.3 1.3 0 0 1-1.3-1.300V6.300A1.3 1.3 0 0 1 3.8 5z"/><circle cx="10" cy="10.3" r="2.9"/></svg>';
function photoButton(id, name) {
  const p = N.photos[id]; if (!p) return null;
  const b = p.link ? el("a", { className: "photo", href: p.link, target: "_blank", rel: "noopener", title: X.photos[id].replace(/\.$/, "") + ". " + T.photoAt(p.site) }) : el("button", { className: "photo", onclick: () => showPhoto(id, name) });
  b.innerHTML = CAMERA; b.append(T.photo + (p.link ? " ↗" : "")); b.setAttribute("aria-label", `${T.photo}: ${name}` + (p.link ? `. ${T.photoAt(p.site)}` : "")); return b;
}
function showPhoto(id, name) {
  const p = N.photos[id], d = $("#photo"), im = el("img", { alt: X.photos[id], width: p.w, height: p.h }), box = el("div", { className: "shot" }, im);
  for (const [e, k] of [[box, "--ratio"], [d, "--fit"]]) e.style.setProperty(k, p.w / p.h); im.onload = () => box.classList.add("ready"); im.onerror = () => box.replaceChildren(el("p", { textContent: T.photoFail })); im.src = p.img;
  const link = (u, t) => u ? el("a", { href: u, target: "_blank", rel: "noopener", textContent: t }) : t;
  d.replaceChildren(el("button", { className: "shut", ariaLabel: T.closePhoto, textContent: "×", onclick: () => d.close() }), box,
    el("div", { className: "cap" }, el("h2", { textContent: name }), el("p", { textContent: X.photos[id] }), el("small", {}, T.photoBy, link(p.page, p.by.replace("Unknown author", T.photoUnknown)), " · ", link(p.licUrl, T.licence[p.lic] || p.lic))));
  d.setAttribute("aria-label", name); d.tabIndex = -1; d.showModal(); d.focus();
}
$("#photo").onclick = e => { if (e.target === e.currentTarget) e.currentTarget.close(); };   // a click beside the photo closes it
$("#photo").onclose = e => e.currentTarget.replaceChildren();
/* Vehicle types in use, grouped by the kind of line they ran on. The filter keeps its choice from year to year; nothing chosen shows them all. */
const CAR_KINDS = [["horse"], ["tram"], ["eb", "east", "west"], ["metro"]], carShow = new Set();
function carFilter(on) {
  return el("div", { className: "kinds", role: "group", ariaLabel: T.carFilter }, ...CAR_KINDS.map((modes, k) => {
    const b = el("button", { type: "button", textContent: T.carKinds[k], className: on.some(c => modes.includes(N.carModes[c.g])) ? "" : "none", onclick: () => { carShow.has(k) ? carShow.delete(k) : carShow.add(k); drawCars(); $("#view-cars").querySelectorAll(".kinds button")[k].focus({ preventScroll: true }); } });
    b.setAttribute("aria-pressed", carShow.has(k)); return b;
  }));
}
function drawCars() {
  const v = $("#view-cars"), on = N.cars.map((c, i) => ({ ...c, i })).filter(c => c.from <= year && (c.to || Y1) >= year);
  v.replaceChildren(el("h2", { textContent: T.carsIn(year) }), carFilter(on)); const wanted = m => !carShow.size || [...carShow].some(k => CAR_KINDS[k].includes(m));
  if (!on.some(c => wanted(N.carModes[c.g]))) v.append(el("p", { className: "d", textContent: T.carNone(year) }));
  N.carModes.forEach((m, g) => {
    if (!wanted(m)) return; const list = on.filter(c => c.g === g).sort((a, b) => b.from - a.from); if (!list.length) return;
    v.append(el("h3", {}, carSwatch(m), X.carGroups[g].findLast(([y]) => y <= year)[1]), el("ul", { className: "cars" }, ...list.map(c => {
      const [name, text] = X.cars[c.i], tag = c.from === year ? T.carNew : c.to === year && !c.open && year < Y1 ? T.carLast : null;
      const pic = el("div", { className: "pic" }); pic.innerHTML = window.CARS[c.icon];
      return el("li", {}, el("div", { className: "look" }, pic, photoButton(c.photo || c.icon, name)), el("div", { className: "car" }, el("b", { textContent: name }), el("span", { textContent: `${c.from}–${c.open ? "?" : c.to || ""}` }), tag ? el("em", { className: c.from === year ? "o" : "c", textContent: tag }) : null),
        el("p", { textContent: text + (c.open ? " " + T.carKnown(c.to) : "") }), el("div", { className: "src" }, T.cites, ...c.src.flatMap(([n, u]) => [el("a", { href: u, target: "_blank", rel: "noopener", textContent: word(n) }), " "])));
    })));
  });
}
let sticky = null, before = null;   // the chosen change, and how the map was before it or a line was chosen (null when someone has moved the map since)
const remember = () => before || { ...(aim || view), follow };
function goBack() { const b = before; before = null; if (!b) { paint(); layoutCallouts(); } else if (b.follow) wholeNetwork(); else flyTo({ x: b.x, y: b.y, s: b.s }); }
function setFocus(ids) { if (line) ids = null; focusIds = ids?.length ? new Set(ids) : null; $("#net").classList.toggle("focus", !!focusIds); for (const s of segs) { s.cls = null; for (const g of [s.u, s.g, s.c]) g.classList.toggle("focus", !!focusIds?.has(s.id)); } trains?.focus(); markCards(); if (lone() !== alone) layoutCallouts(); }
function focusEvent(e, row) {
  if (narrow.matches) { tab("year"); scrollTo(0, 0); }
  if (line) { setLine(null); drawNetwork(); }
  document.querySelectorAll(".ev.on").forEach(x => x.classList.remove("on")); if (sticky === e) { sticky = null; setFocus(null); goBack(); return; }
  before = remember(); sticky = e; row.classList.add("on"); setFocus(e.segs); setFollow(false); flyToEvent(e);
}
function flyToEvent(e) {
  const l = e.box ? [e] : e.segs.map(i => byId[i]).filter(Boolean);
  if (!l.length) return flyTo({ x: e.at[0], y: e.at[1] - cardRoom() / 2 / .3, s: .3 }); const b = boundsOf(l), [x, y] = anchor(e), all = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], t = fitTarget(all, .24, .5); flyTo(underButtons([...l.filter(s => s.p), { p: [[x, y]] }], t) ? fitTarget(all, .16, t.s, aboveStep()) : t);   // the number too, which can lie outside the stretches
}
/* From the map to the text: a click on a box or its number opens the change in the list and marks it like a click there. The map stays where it is. Phones have cards instead. */
const rowOf = e => e.row || $("#changes").children[pinned(year).indexOf(e)].firstElementChild;
function readEvent(e) {
  if (narrow.matches && !e.rail) { if (sticky !== e) focusEvent(e, rowOf(e)); else if (reading !== e) tapCard(hand.find(c => c.q === e)); return; }   // the first tap finds the card, the next one opens it
  if (folded()) fold(false); picked = null; if (line) { setLine(null); setFollow(false); drawNetwork(); } tab(narrow.matches ? "all" : "year"); const row = rowOf(e), li = row.closest("li");
  document.querySelectorAll(".ev.on").forEach(x => x.classList.remove("on")); sticky = e; row.classList.add("on"); setFocus(e.segs); if (row.getAttribute("aria-expanded") === "false") row.click();
  li.scrollIntoView({ block: li.offsetHeight > innerHeight * .6 ? "start" : "center", behavior: calm.matches ? "auto" : "smooth" });
}
/* From the list of all changes: the year, the place on the map and the text. A change without a place opens its text. */
function showEvent(e, y, from) {
  picked = { y, from, top: from.getBoundingClientRect().top };
  tab("year"); if (line) pickLine(null); const was = remember(); go(y); sticky = null; before = was; const row = rowOf(e);
  if (e.n) focusEvent(e, row); else { goBack(); document.querySelectorAll(".ev.on").forEach(x => x.classList.remove("on")); const c = narrow.matches && hand.find(c => c.q === e); if (c) { reading = null; setFocus(null); tapCard(c); } else row.classList.add("on"); }
  if (narrow.matches) scrollTo(0, 0); else row.scrollIntoView({ block: "nearest" });
}
function buildAll() {
  const v = $("#view-all"); v.append(el("h2", { textContent: T.allTitle }), el("p", { className: "d", textContent: T.allIntro }));
  for (const r of perYear) { const y = r.y; if (!r.up && !r.down && !pinned(y).length) continue; v.append(el("h3", {}, el("button", { textContent: y, onclick: () => { tab("year"); go(y); if (narrow.matches) scrollTo(0, 0); } })), el("div", { className: "k", textContent: `${T.updown(km(r.up), km(r.down))}. ${T.inService(km(r.tram), km(r.suburban), km(r.metro))}` }), el("ul", {}, ...pinned(y).map(e => el("li", {}, el("button", { title: T.show, onclick: ev => showEvent(e, y, ev.currentTarget) }, el("span", { className: "k " + (e.kind || ""), textContent: VERB[e.type] || T.event }), el("span", { textContent: e.title })))))); }
}
function buildAbout() { const v = $("#view-about"); v.innerHTML = X.about; const t = v.querySelector("#uncertain"); if (t) for (const s of segs.filter(s => /low|guess/.test(s.conf))) t.append(el("tr", {}, el("td", { textContent: s.name }), el("td", { textContent: `${fmtDate(s.open)} – ${s.close ? fmtDate(s.close) : T.today}` }))); }
/* Tabs are filled when they are open, and only when the year has changed since the last time. */
let open = "year"; const filled = {};
function fillTab() {
  const key = open === "lines" || open === "cars" ? year : 1; if (filled[open] === key) return; filled[open] = key;
  if (open === "lines") { drawLines(); if (line) setLine(line); }
  if (open === "cars") { if (window.CARS) drawCars(); else need("cars").then(() => { if (open === "cars") drawCars(); }, () => { filled.cars = null; }); }
  if (open === "all") { buildAll(); trains?.all(); } if (open === "about") buildAbout();
}
const TABS = ["year", "lines", "cars", "all", "about"];
let aboutAt = 0, picked = null;   // phones: how far down "Om" was read, and the change that was last picked in the list, with its height in the window
function tab(id) { hideTip(); const again = id === open, wasLines = open === "lines"; if (narrow.matches && open === "about") aboutAt = scrollY; open = id; if (id === "lines" && sticky) { sticky = before = null; for (const x of document.querySelectorAll(".ev.on")) x.classList.remove("on"); setFocus(null); } fillTab(); for (const k of TABS) { const on = k === id; $("#tab-" + k).setAttribute("aria-selected", on); $("#tab-" + k).tabIndex = on ? 0 : -1; $("#view-" + k).hidden = !on; } $("#app").classList.toggle("reading", id === "all" || id === "about"); $("#app").dataset.tab = id; if (id === "year") deal(); if (narrow.matches && follow && (id === "lines") !== wasLines) requestAnimationFrame(() => { if (follow) followNetwork(); }); if ((id === "lines") !== wasLines) { drawNetwork(); drawLegend(); paint(); layoutCallouts(); } else if (!again && !narrow.matches) layoutCallouts();  if (narrow.matches) { const back = !again && (id === "about" ? aboutAt : id === "all" && picked?.y === year ? picked.from.getBoundingClientRect().top + scrollY - picked.top : 0); scrollTo(0, back || 0); } }   // these two are about all years: phones hide the map and the timeline
for (const k of TABS) $("#tab-" + k).onclick = () => tab(k);
$(".tabs").onkeydown = e => { const o = TABS, i = o.findIndex(k => $("#tab-" + k) === document.activeElement), n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (i < 0 || !n) return; const k = o[(i + n + o.length) % o.length]; tab(k); $("#tab-" + k).focus(); e.stopPropagation(); };
/* Two groups: what the lines are, and what happened to them. */
function drawLegend() {
  const st = segs.map(s => stateAt(s, year)), L = T.legend, co = companies(year, "tram"), rail = companies(year, "suburban"), running = f => st.some(t => t.live && !t.susp && f(t));
  showKind(); const lit = (q, m, rail) => m === "tram" || m === "metro" ? lights(q, m) : m === "horse" || COLOR[m] || rail ? lights(q, rail ? "suburban" : "tram", m) : q;
  const row = (m, text, show, small, rail, m2) => show && lit(el("div", { className: m2 || m === "train" ? "row told" : "row" }, swatch(m, rail), el("span", { textContent: text }, small ? el("small", { textContent: small }) : null), m2 ? el("b", { textContent: km(m2) + " km" }) : ""), m, rail), now = at(year);   // the kilometres are only seen in the card
  const lines = [...["horse", "ks", "kes", "kks"].map(c => row(c, T.company[c][0], co[c], c === "horse" && co.ks ? "" : T.company[c][1], false, co[c])), dressed("tram") ? ownRow("tram") : row("tram", L.tram, running(t => t.mode === "tram" && !t.horse && !t.co), "", false, now.tram), ...(dressed("tram") ? [] : Object.keys(EDGE)).map(c => row(c, T.company[c][0], rail[c], ["kes", "os"].includes(c) ? L.suburban : "", true, rail[c])), dressed("metro") ? ownRow("metro") : row("metro", L.metro, running(t => t.mode === "metro"), "", false, now.metro), row("train", L.train, trains?.any()), row("depot", L.depot, open !== "lines" && segs.some((s, i) => (s.depot && s.depot !== 3 && st[i].live) || st[i].yard)), row("limit", L.limit, true)];
  const changes = [row("new", L.new, st.some(t => t.isNew && t.live || t.conv || t.elec || t.back) || trains?.has("isNew")), row("way", L.way, oneWayNew(year).length), row("stopped", L.stopped, st.some(t => t.stopped) || trains?.has("stopped")), row("gone", L.gone, st.some(t => t.gone) || trains?.has("gone")), row("susp", L.susp, st.some(t => t.susp && !t.yard) || trains?.has("susp")), row("ghost", L.ghost, st.some(t => t.past))];
  $("#legend").replaceChildren(...[lines, open === "lines" ? dressed("metro") ? [] : [changes[4]] : changes].map(g => g.filter(Boolean)).filter(g => g.length).map(g => el("div", { className: "grp" }, ...g)));
}

/* ---------- timeline ---------- */
const range = $("#range"), track = $("#track"), bars = $("#bars"); let THUMB = 16;
const tx = y => THUMB / 2 + (y - Y0) / (Y1 - Y0) * (trackW - THUMB); let trackW = track.clientWidth;
function drawBars() {
  if (!(trackW = track.clientWidth)) return; bars.replaceChildren(); if (narrow.matches) return drawLine(); THUMB = 16; const w = track.clientWidth, h = track.clientHeight, area = h - 23, base = Math.round(area * .64), up = base - 1, bw = Math.max(1.5, (w - THUMB) / (Y1 - Y0) - 1.6);
  const sums = trains ? perYear.map(trains.sum) : perYear, scale = Math.min(up / Math.max(...sums.map(r => r.up)), (area - base - 1) / Math.max(1, ...sums.map(r => r.down)));
  bars.append(sv("rect", { id: "cursor", x: 0, y: 0, width: 2, height: h - 20, rx: 1, style: "fill:var(--ink)" }), sv("path", { d: `M${THUMB / 2} ${base}H${w - THUMB / 2}`, style: "stroke:var(--line);stroke-width:1" }));
  for (const r of sums) { const x = tx(r.y) - bw / 2; if (r.up) { const v = Math.max(1.5, r.up * scale); bars.append(sv("rect", { x, y: base - v - .5, width: bw, height: v, rx: Math.min(2, bw / 2), style: "fill:var(--open)" })); } if (r.down) { const v = Math.max(1.5, r.down * scale); bars.append(sv("rect", { x, y: base + .5, width: bw, height: v, rx: Math.min(2, bw / 2), style: "fill:var(--cut)" })); } }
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
function moveCursor() { const x = tx(year); $("#cursor")?.setAttribute("x", x - 1); const b = $("#bubble"); b.textContent = year; const at0 = Math.max(22, Math.min(trackW - 22, x)); b.style.left = at0 + "px"; for (const [t, l, r] of ticks) t.style.opacity = r > at0 - half - 3 && l < at0 + half + 3 ? 0 : 1; range.setAttribute("aria-valuetext", `${year}: ${(r => T.updown(km(r.up), km(r.down)))(trains ? trains.sum(at(year)) : at(year))}`); }
const peek = $("#peek"), hidePeek = () => peek.hidden = true;
track.onpointermove = e => { const r = track.getBoundingClientRect(), x = e.clientX - r.left, y = Math.round(Y0 + (x - THUMB / 2) / (r.width - THUMB) * (Y1 - Y0)); if (e.buttons || y === year || y < Y0 || y > Y1) return hidePeek();   // the chosen year already has its own marker
  peek.textContent = y; peek.style.left = Math.max(12, Math.min(r.width - 12, x)) + "px"; peek.hidden = false; };
track.onpointerdown = track.onpointerleave = hidePeek;

/* ---------- tooltip on lines ---------- */
const tip = $("#tip"); const hideTip = () => { tip.hidden = true; hint(null); };
function showTip(x, y, lines) { tip.replaceChildren(...lines.filter(Boolean).map((t, i) => el(i ? "span" : "b", { textContent: t, style: i ? "display:block" : "" }))); tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.transform = `translate(${Math.max(6, Math.min(W - w - 6, x + 14))}px,${Math.max(6, y + 16 + h > H ? y - h - 12 : y + 16)}px)`; }
function pick(px, py) {
  const [x, y] = toWorld(px, py), r = 11 / view.s; let best = null, bd = r * r;
  for (const s of segs) { if (x < s.box[0] - r || x > s.box[2] + r || y < s.box[1] - r || y > s.box[3] + r) continue; const t = stateAt(s, year); if (!t.live && (open === "lines" || !t.gone && !t.past) || aside(s, t)) continue; const rank = t.live || t.gone ? 1 : 1.8;
    for (const p of s.parts) for (let i = 1; i < p.length; i++) { const d = segDist2(x, y, p[i - 1], p[i]) * rank; if (d < bd) { bd = d; best = s; } } }
  return best;
}
function hoverLine(e) {
  const m = map.getBoundingClientRect(), px = e.clientX - m.left, py = e.clientY - m.top, s = pick(px, py), pin = pinNear(px, py, 13), on = pin ? [] : linesAt(px, py, 9); map.style.cursor = e.pointerType === "mouse" && (pin || on.length) ? "pointer" : ""; if (on.length) { hint(nextLine(on)); return showTip(px, py, [on.length > 1 && on.every(k => k.n) ? T.lineList(on.map(k => k.n)) : on.map(lineName).join(", "), s?.name]); } hint(null); if (!s) { const q = trains?.tip(toWorld(px, py)); if (q) showTip(px, py, q); else hideTip(); return; }
  const t = stateAt(s, year), op = s.op.findLast(([d]) => yr(d) <= year)?.[1], pause = s.sus.find(([a, b]) => yr(a) <= year && (!b || yr(b) >= year));
  showTip(px, py, [s.name, s.depot === 4 ? T.siding : s.depot === 3 ? T.loop : s.depot || t.yard ? T.depot : `${t.horse ? T.horse : MODE[t.mode]}, ${s.line}`, T.opened(fmtDate(s.open)) + (s.close ? T.closed(fmtDate(s.close)) : ""), t.live && op ? T.runBy(op) + (COLOR[t.co] ? ` (${T.company[t.co][0]})` : "") : null, pause ? T.paused(fmtDate(pause[0]), pause[1] ? fmtDate(pause[1]) : T.ongoing, pause[2]) : null, /low|guess/.test(s.conf) ? T.unsure : null]);
}

const pinNear = (px, py, r) => pinSpots().filter(q => seen(q.p)).map(q => [Math.hypot(q.x - px, q.y - py), q.p.e]).filter(q => q[0] < r).sort((a, b) => a[0] - b[0])[0]?.[1];
/* Phones: a tap on a number tells what happened there. */
function pinTip(e) {
  const m = map.getBoundingClientRect(), px = e.clientX - m.left, py = e.clientY - m.top, v = pinNear(px, py, 22); if (!v) return false;
  if (narrow.matches && !v.rail) { readEvent(v); return true; }   // to its card
  showTip(px, py, [v.title, `${VERB[v.type] || T.event} · ${fmtDate(v.date)}`, v.text]); return true;
}
/* Phones: what happened in the year, as cards over the top of the map: the changes with the numbers they have on the map, then the other facts. To swipe to a card chooses that change, as in the list on wide screens. A tap also opens the text. All cards are one height, and that height is kept free also when there are none, so the map lies still between years. */
const cards = $("#cards"), deck = cards.firstElementChild; let hand = [], dealt = null, dealing = 0, cardAt = 0, reading = null, readTo = 0, cardRow = 0, rowFor = "", swiped = false, touched = false, resting = 0;   // reading: what the open card is about, readTo: how far down it goes
/* How much of the top of the map the cards cover. */
function cardRoom() {
  if (!narrow.matches || open === "lines") return 0;
  if (rowFor !== W + "x" + H) { rowFor = W + "x" + H; cardRow = parseFloat(css("--cards")) || 0; deck.style.setProperty("--most", Math.round(H * .6) + "px"); }
  return sticky && reading === sticky ? readTo : cardRow;
}
function deal(later) {   // later: while the finger is on the timeline the cards are only faded out, and made when the year rests
  if (!narrow.matches || open !== "year") return; clearTimeout(dealing); if (dealt === year) { deck.scrollLeft = cardLeft(cardAt); return; }
  if (later) { deck.classList.add("wait"); dealing = setTimeout(() => deal(), 160); return; }
  const list = pinned(year), facts = N.notes.filter(n => n.from <= year && year <= n.to); dealt = year; reading = null; swiped = false; cardAt = 0; if (deck.scrollLeft) deck.scrollLeft = 0;
  hand = [...list, ...facts].map((q, i) => cardOf(q, i, !list.length)); deck.replaceChildren(...hand.map(c => c.box)); cards.setAttribute("aria-label", (list.length ? T.changed : T.unchanged)(year)); deck.classList.remove("wait"); if (sticky) markCards();
}
function cardOf(q, i, quiet) {
  const when = "from" in q ? quiet ? T.noneKnown : T.also(year) : [VERB[q.type] || T.event, fmtDate(q.date).replace(/ ?\d{4}$/, "")].filter(Boolean).join(" · "), photo = photoButton("from" in q ? q.photo : q.id, q.title);
  const head = el("button", { "aria-expanded": false, "aria-controls": "card" + i, onclick: () => tapCard(c) }, el("span", { className: "pin " + (q.n ? q.kind || "" : "n"), textContent: q.n || "·" }), el("span", {}, el("span", { className: "t", textContent: q.title }), el("span", { className: "d", textContent: when })));
  const more = el("div", { className: "more", id: "card" + i, hidden: true }, q.from < q.to ? el("div", { className: "d", textContent: `${q.from}–${q.to}` }) : null, el("p", { textContent: q.text }), photo, q.src.length ? el("div", { className: "src" }, T.cites, ...q.src.flatMap(([n, u]) => [el("a", { href: u, target: "_blank", rel: "noopener", textContent: word(n) }), " "])) : null);
  const c = { q, head, more, box: el("div", { className: "card " + (q.kind || "") }, head, more) }; return c;
}
/* Shows which card is chosen and which is open. */
function markCards() {
  if (reading && reading !== sticky && (sticky || reading.n)) reading = null;
  for (const c of hand) {
    const on = !!sticky && c.q === sticky, up = c.q === reading, was = !c.more.hidden; c.box.classList.toggle("on", on); if (on) c.head.setAttribute("aria-current", "true"); else c.head.removeAttribute("aria-current");
    if (up === was) continue; const low = c.box.offsetHeight; c.more.hidden = !up; c.head.setAttribute("aria-expanded", up); if (!up) continue;
    c.more.scrollTop = 0; c.more.classList.toggle("long", c.more.scrollHeight > c.more.clientHeight + 1); readTo = c.box.offsetTop + c.box.offsetHeight;
    if (!calm.matches) c.box.animate([{ clipPath: `inset(-20px -20px ${c.box.offsetHeight - low}px)` }, { clipPath: "inset(-20px)" }], { duration: 180, easing: "ease-out" });
  }
  const i = hand.findIndex(c => c.q === (sticky || reading)); if (i >= 0) toCard(i);
}
const cardLeft = i => hand[i] ? Math.min(deck.scrollWidth - deck.clientWidth, hand[i].box.offsetLeft - hand[0].box.offsetLeft) : 0;
const toCard = i => { swiped = false; if (i === cardAt) return; cardAt = i; deck.scrollTo({ left: cardLeft(i), behavior: calm.matches ? "auto" : "smooth" }); };
function chooseCard(c) { if (c.q.n) { if (sticky !== c.q) focusEvent(c.q, rowOf(c.q)); } else if (sticky || line || reading && reading !== c.q) unselect(); }   // no number: no place on the map to fly to
function tapCard(c) {
  const q = c.q; if (reading === q) { unselect(); return; }
  if (!q.n) { if (sticky || line) unselect(); reading = q; markCards(); return; }
  reading = q; if (sticky !== q) return focusEvent(q, rowOf(q)); markCards(); if (before) flyToEvent(q);   // chosen already: the map moves clear of the open card, unless the reader has moved it
}
/* A swipe counts when the finger is lifted and the cards have come to rest. */
const cardsRest = () => { clearTimeout(resting); resting = setTimeout(() => {
  if (touched || !hand.length || !deck.clientWidth) return; const was = cardAt, off = i => Math.abs(cardLeft(i) - deck.scrollLeft); hand.forEach((_, i) => { if (off(i) < off(cardAt)) cardAt = i; });
  if (swiped && cardAt !== was) chooseCard(hand[cardAt]);
}, 90); };
deck.addEventListener("scroll", cardsRest, { passive: true }); deck.addEventListener("wheel", () => swiped = true, { passive: true });
deck.addEventListener("touchstart", () => { swiped = touched = true; }, { passive: true }); for (const k of ["touchend", "touchcancel"]) deck.addEventListener(k, e => { touched = e.touches.length > 0; cardsRest(); }, { passive: true });
deck.addEventListener("click", e => { if (onPin && e.detail) { e.stopPropagation(); e.preventDefault(); } }, true);   // the tap was on a number, and the card has just opened under the finger
deck.addEventListener("click", e => { const box = e.target.closest(".card"); e.stopPropagation(); if (!box) unselect(); else if (!e.target.closest("button,a") && Math.hypot(e.clientX - pressAt[0], e.clientY - pressAt[1]) < 8) tapCard(hand.find(c => c.box === box)); });   // beside the cards it lets go, like a click on the map
deck.addEventListener("keydown", e => {   // the arrow keys go from card to card here, and not from year to year
  const n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0, i = hand.findIndex(c => c.box.contains(e.target)); if (!n || i < 0 || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); e.stopPropagation(); const c = hand[i + n]; if (!c) return; chooseCard(c); toCard(i + n); c.head.focus({ preventScroll: true });
});

/* ---------- year changes ---------- */
function go(y, opt = {}) {
  y = Math.max(Y0, Math.min(Y1, Math.round(y))); if (y === year && !opt.force) return; year = y; range.value = y; $("#prev").disabled = y === Y0; $("#next").disabled = y === Y1; I18N.keepYear(y); if (sticky) { if (before?.follow) setFollow(true); before = null; } sticky = pointed = null; focusIds = null; $("#net").classList.remove("focus"); hideTip();
  const keep = line && lineNow(), inList = document.activeElement?.closest(".lines"); if (line && !keep) { setLine(null); setFollow(!!before?.follow); } if (keep) line = keep; else before = null;
  drawNetwork(); drawPanel(); if (keep) { setLine(keep); if (inList) document.querySelector('.lines [aria-pressed="true"]')?.focus({ preventScroll: true }); } drawLegend(); moveCursor(); $("#bg").textContent = backgroundText(); for (const k of ["year", "cars"]) $("#view-" + k).scrollTop = 0; placed = []; callouts.replaceChildren(); dealt = null; deal(opt.drag);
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
/* A click anywhere else lets go of the chosen change or line, like a second click on it. Buttons, links, the timeline and the change's own text keep it, and so does dragging. The map goes back to how it was before, unless it has been moved since. On #app, as Safari on iPhone sends no clicks from plain areas to the document. */
function unselect() {
  if (reading && !sticky && !line) { reading = null; markCards(); return true; }
  if (line) { pickLine(null); return true; }
  if (!document.querySelector("#changes .ev.on,#rails .ev.on")) return false;
  document.querySelectorAll(".ev.on").forEach(x => x.classList.remove("on")); if (!sticky) return true;
  sticky = null; setFocus(null); hideTip();
  goBack(); return true;
}
let pressAt = [0, 0], onPin = false;
$("#app").addEventListener("pointerdown", e => { if (e.isPrimary) { pressAt = [e.clientX, e.clientY]; onPin = false; } }, true);
$("#app").addEventListener("click", e => { if (onPin || Math.hypot(e.clientX - pressAt[0], e.clientY - pressAt[1]) > 7 || e.target.closest("button,a,input,summary,#time") || e.target.closest("#changes li,#rails li")?.querySelector(".ev.on")) return; unselect(); });
addEventListener("keydown", e => { if (e.key === "Escape" && !e.target.closest?.("dialog") && unselect()) return; if (e.target.closest?.("input,.tabs,dialog") || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === "ArrowRight") go(year + 1); else if (e.key === "ArrowLeft") go(year - 1); });
/* Safari on iPhone zooms on a double tap even with touch-action: manipulation. Stop the second tap, but let it still press what it hits. Two fingers still zoom. */
let tapAt = 0, tapFrom = null;
document.addEventListener("touchstart", e => { tapFrom = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
document.addEventListener("touchend", e => {
  const p = e.changedTouches[0], tap = tapFrom && !e.touches.length && Math.hypot(p.clientX - tapFrom[0], p.clientY - tapFrom[1]) < 12, quick = e.timeStamp - tapAt < 500;
  tapAt = tap ? e.timeStamp : 0; if (!tap || !quick || !e.cancelable) return;   // a swipe is not a tap
  e.preventDefault(); e.target.closest("button,a,summary")?.click();
}, { passive: false });
addEventListener("online", () => setTimeout(repaint, 5100)); addEventListener("hashchange", () => { const y = +location.hash.slice(1); if (y >= Y0 && y <= Y1) go(y); });

/* ---------- pan and zoom ---------- */
let hoverAt = null; const ptr = new Map(); let pinch = 0, settle = 0, moved = false, start = [0, 0], lastTap = 0; let pause = 0; const settled = (ms = 180) => { clearTimeout(pause); pause = setTimeout(wantSharp, 60); clearTimeout(settle); settle = setTimeout(() => { settle = 0; paint(); layoutCallouts(); }, ms); };   // the sharp map is asked for at the first pause, before the picture is drawn anew
function zoomAt(px, py, f) { cancelAnimationFrame(anim); aim = before = null; const [x, y] = toWorld(px, py); view.s = Math.min(1.1, Math.max(minS(), view.s * f)); view.x = x - (px - W / 2) / view.s; view.y = y - (py - H / 2) / view.s; setFollow(false); hideTip(); repaint(true); settled(); }
map.addEventListener("wheel", e => { e.preventDefault(); const m = map.getBoundingClientRect(); zoomAt(e.clientX - m.left, e.clientY - m.top, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0022))); }, { passive: false });
map.addEventListener("pointerdown", e => { if (e.button || e.ctrlKey || e.target.closest("button,a,#legend")) return; map.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); map.classList.add("drag"); map.style.cursor = ""; pinch = 0; if (ptr.size === 1) { moved = false; start = [e.clientX, e.clientY]; } });
map.addEventListener("pointermove", e => {
  const o = ptr.get(e.pointerId); if (!o) { if (e.pointerType === "mouse" && !e.target.closest("button,a,#legend")) { if (!hoverAt) requestAnimationFrame(() => { const q = hoverAt; hoverAt = null; if (q && !ptr.size) hoverLine(q); }); hoverAt = e; } else hideTip(); return; }
  if (!moved && ptr.size === 1 && e.pointerType !== "mouse" && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 7) return;   // a finger is never quite still
  moved = true;
  if (ptr.size === 1) { const dx = e.clientX - o[0], dy = e.clientY - o[1]; if (dx || dy) { cancelAnimationFrame(anim); aim = before = null; view.x -= dx / view.s; view.y -= dy / view.s; if (Math.abs(dx) + Math.abs(dy) > 1) setFollow(false); hideTip(); repaint(true); settled(); } ptr.set(e.pointerId, [e.clientX, e.clientY]); }
  else { ptr.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = map.getBoundingClientRect(); if (pinch) zoomAt((a[0] + b[0]) / 2 - m.left, (a[1] + b[1]) / 2 - m.top, d / pinch); pinch = d; }
});
const wholeNetwork = () => { before = null; hideTip(); if (narrow.matches && sticky) { sticky = null; setFocus(null); } setFollow(true); followNetwork(true); };
const drop = e => { const tap = e.type === "pointerup" && e.pointerType !== "mouse" && ptr.size === 1 && !moved; ptr.delete(e.pointerId); pinch = 0; if (!ptr.size) { map.classList.remove("drag"); if (settle && e.pointerType !== "mouse") settled(40); }   // the fingers are lifted: no need to wait for more
  if (tap) { const twice = e.timeStamp - lastTap < 320; lastTap = twice ? 0 : e.timeStamp; if (twice) wholeNetwork(); else if (pinTip(e)) onPin = true; else { const m = map.getBoundingClientRect(); if (clickLine(e.clientX - m.left, e.clientY - m.top, 16)) onPin = true; else hoverLine(e); } }
  else if (e.type === "pointerup" && e.pointerType === "mouse" && !e.button && !moved && !ptr.size && !e.target.closest("button,a,#legend")) { const m = map.getBoundingClientRect(), v = pinNear(e.clientX - m.left, e.clientY - m.top, 13); if (v) { onPin = true; readEvent(v); } else if (clickLine(e.clientX - m.left, e.clientY - m.top, 9)) onPin = true; }
  else if (moved && !ptr.size && !follow && narrow.matches) { const b = boundsOf(segs.filter(s => { const t = stateAt(s, year); return t.live || t.gone; })), t = fitTarget(b); if (view.s <= t.s * 1.05 && (b[3] - b[1]) * t.s <= H) wholeNetwork(); }   // phones have no buttons: zooming all the way out shows the whole network again
};
map.addEventListener("pointerup", drop); map.addEventListener("pointercancel", drop); map.addEventListener("pointerleave", e => { if (e.pointerType !== "mouse") return; hoverAt = null; hideTip(); });   // a finger leaves as soon as it is lifted: the box it opened stays until the next touch
$("#zin").onclick = () => zoomAt(W / 2, H / 2, 1.5); $("#zout").onclick = () => zoomAt(W / 2, H / 2, 1 / 1.5); $("#fit").onclick = wholeNetwork; $("#notes").onclick = () => showNotes(!notes, true);

/* ---------- start ---------- */
new ResizeObserver(() => { const w = map.clientWidth, h = map.clientHeight; if (!w || !h || w === W && h === H) return; W = w; H = h; if (follow) { cancelAnimationFrame(anim); aim = null; Object.assign(view, overview(segs.filter(s => { const t = stateAt(s, year); return t.live || t.gone; }))); } paint(); layoutCallouts(); }).observe(map);
new ResizeObserver(drawBars).observe(track);
try { fold(localStorage.getItem("folded") === "1"); showNotes(localStorage.getItem("notes") !== "0"); } catch { fold(false); showNotes(true); }
readColors(); W = map.clientWidth; H = map.clientHeight;
const arrange = () => { placeLegend();
  /* On phones "Året" is only the map and the timeline: figures and legend go to "Linjer", the changes of the year to the cards on the map. "Endringer" is the list of all years. */
  $("#tab-year").textContent = narrow.matches ? T.tabMap : T.tabYear;   // on phones this tab is only the map
  if (narrow.matches) { $("#view-lines").before($("#totals")); $("#view-lines").after($("#more"), $("#key")); $("#view-all").before($("#changes-title"), $("#changes"), $("#quiet"), $("#loops")); $("#view-about").before($(".lang")); }
  else $(".top").append($(".lang")), $("#view-year").append(...["totals", "changes-title", "changes", "quiet", "loops", "more", "key"].map(k => $("#" + k)));
};
narrow.addEventListener("change", () => { arrange(); drawBars(); drawPanel(); dealt = null; deal(); if (sticky) rowOf(sticky)?.classList.add("on"); layoutCallouts(); }); arrange();
const h = +location.hash.slice(1); go(h >= Y0 && h <= Y1 ? h : Y0, { force: true }); drawBars();
/* After a reload, or a change of language, the page opens where the reader was: the same tab, as far down, with the same line and the same piece of the map. It is kept for this browser tab only, and only for the same year. */
const PLACE = "place"; let placeFound = false;
const keepPlace = () => { if (!placeFound) return; try { sessionStorage.setItem(PLACE, JSON.stringify({ y: year, tab: open, top: $("#view-" + open).scrollTop, down: scrollY, line: line && [line.y, line.i], was: line && before, view: follow || sticky ? null : { ...(aim || view) } })); } catch { /* storage switched off */ } };
function findPlace() {
  let q; try { q = JSON.parse(sessionStorage.getItem(PLACE)); } catch { /* storage switched off, or unreadable */ } if (!q || q.y !== year || !TABS.includes(q.tab)) return;
  if (q.tab !== "year") tab(q.tab);
  const list = q.line && N.lines.find(l => l.y === q.line[0]), l = list?.l[q.line[1]] && listed(list, q.line[1]); if (l?.r) { setLine(l); before = q.was || null; drawNetwork(); }
  if (q.view && [q.view.x, q.view.y, q.view.s].every(Number.isFinite)) { cancelAnimationFrame(anim); aim = null; setFollow(false); Object.assign(view, { x: q.view.x, y: q.view.y, s: q.view.s }); }
  paint(); placed = []; layoutCallouts();
  const down = () => { if (open !== q.tab) return; $("#view-" + open).scrollTop = q.top; if (narrow.matches) scrollTo(0, q.down); }; down(); requestAnimationFrame(down); if (q.tab === "cars") need("cars").then(() => requestAnimationFrame(down), () => {});   // the pictures of the cars come a little later
}
history.scrollRestoration = "manual"; findPlace(); placeFound = true; let leftAt = 0; addEventListener("pagehide", () => { leftAt = scrollY; keepPlace(); }); addEventListener("pageshow", e => { if (e.persisted) scrollTo(0, leftAt); }); document.addEventListener("visibilitychange", () => { if (document.hidden) keepPlace(); });
loadBackground();
setTimeout(later, 1000, () => { if (!navigator.connection?.saveData && !/2g/.test(navigator.connection?.effectiveType)) for (const f of ["town", "roads", "streets"]) need(f).catch(() => {}); });   // the other periods, once the page is ready
window.OSLO = { go, stateAt, segs, perYear, view };
/* For testing: buttons that switch between light and dark, and that keep the old maps when zoomed out. They only exist when the site runs on this computer, never on the published page. */
if (/^(localhost|127\.0\.0\.1|100\.\d+\.\d+\.\d+)$/.test(location.hostname)) {
  const rules = []; const find = list => { for (const r of list) { if (r.media?.mediaText.includes("prefers-color-scheme")) rules.push(r.media); if (r.cssRules) find(r.cssRules); } }; for (const s of document.styleSheets) find(s.cssRules);
  const b = el("button", { type: "button", style: "position:absolute;z-index:5;top:12px;left:50%;transform:translateX(-50%);padding:7px 13px;border-radius:8px;background:var(--panel);color:var(--ink);font-size:13px;box-shadow:0 1px 5px rgb(10 25 35/.35)" });
  const set = on => { Object.defineProperty(dark, "matches", { value: on, configurable: true }); for (const m of rules) m.mediaText = on ? "all" : "not all"; document.documentElement.style.colorScheme = on ? "dark" : "light"; b.textContent = on ? "☀ Test: light" : "☾ Test: dark"; dark.dispatchEvent(new Event("change")); };
  const kept = sessionStorage.getItem("test-dark"); b.onclick = () => { set(!dark.matches); sessionStorage.setItem("test-dark", dark.matches ? 1 : ""); }; $("#map").append(b);
  if (kept !== null) set(!!kept); else b.textContent = dark.matches ? "☀ Test: light" : "☾ Test: dark";
  const r = b.cloneNode(); let ready = null, wanted = (sessionStorage.getItem("test-trains") ?? (location.hostname === "127.0.0.1" ? "" : "1")) === "1";
  const run = () => { r.textContent = "Trains: " + (wanted ? "on" : "off"); if (wanted && !window.TRAINS) return need("trains").then(run, () => { r.textContent = "Trains: no file"; }); if (!!trains === wanted) return;
    const chosen = sticky?.rail; if (chosen) { sticky = null; setFocus(null); } trains?.off(); trains = wanted ? ready ||= window.TRAINS.make({ sv, el, $, T, H0, shape, world, narrow, swatch, km, fmtDate, showEvent, get scale() { return view.s; }, rows: (...q) => drawPanel.rows(...q), get year() { return year; }, get past() { return past; }, get focusIds() { return focusIds; } }) : null; trains?.on();
    if (picked && !picked.from.isConnected) picked = null; hideTip(); drawNetwork(); drawLegend(); drawBars(); pic = null; repaint(); if (chosen) goBack(); else if (!aim) layoutCallouts(); };
  r.onclick = () => { wanted = !wanted; sessionStorage.setItem("test-trains", wanted ? 1 : 0); run(); }; $("#map").append(el("div", { style: "position:absolute;z-index:2;top:calc(var(--cards,4px) + 8px);left:50%;transform:translateX(-50%);display:flex;gap:6px" }, b, r)); for (const q of [b, r]) q.style.cssText += ";position:static;transform:none;padding:6px 9px;font-size:12px;white-space:nowrap"; run();   // one row, so they cover little of the map
}
})();
