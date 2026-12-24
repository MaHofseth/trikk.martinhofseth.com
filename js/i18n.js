/* Language and page texts. Loaded in <head>, so the page is never drawn in the wrong language first.
   The visitor's own choice wins. Otherwise the page is in Norwegian, and visitors whose browser prefers English are asked once. */
window.I18N = (() => {
"use strict";
const STR = {
en: {
  locale: "en-GB", sources: "sources.html",
  title: "Oslo on rails", pageTitle: "Oslo on rails, 1875–2026",
  tabYear: "This year", tabAll: "All changes", tabAbout: "About",
  details: "Year details", views: "Panel view", map: "Map of Oslo's tram and metro tracks", language: "Language",
  zoomIn: "Zoom in", zoomOut: "Zoom out", fit: "Fit the network", fitLong: "Fit the network to the map",
  timeline: "Timeline", barUp: "Track opened", barDown: "Track closed", year: "Year",
  credit: 'Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. <span id="bg"></span>',
  background: m => m ? `Background from maps of ${m}.` : "Background from satellite data and today’s map.",
  months: ["January","February","March","April","May","June","July","August","September","October","November","December"], day: d => `${d} `, decimal: ".",
  million: v => `${v} million`,
  mode: { tram: "Tram", suburban: "Light rail", metro: "Metro" }, horse: "Horse tram", depot: "Depot track",
  company: { horse: ["Horse tram", "Kristiania Sporveisselskab"], ks: ["Green Trams", "Kristiania Sporveisselskab"], kes: ["Blue Trams", "Kristiania Elektriske Sporvei"], kks: ["Red Trams", "Kristiania Kommunale Sporveie"], eb: ["Ekebergbanen", ""] }, withEkeberg: "Kristiania Sporveisselskab and Ekebergbanen",
  verb: { opening: "Opened", closure: "Closed", reroute: "Rerouted", conversion: "Converted", electrification: "Electrified", reopening: "Reopened", suspension: "Service paused", company: "Company", fleet: "New vehicles", accident: "Accident", decision: "Decision" }, event: "Event",
  route: "Route in service", changed: y => `What changed in ${y}`, unchanged: y => `No recorded changes in ${y}`, quiet: "The map shows the network as it stood all year.",
  show: "Show on the map", cites: "Sources: ",
  people: "people", more: "Journeys and lines", key: "Map key", popAt: d => `on ${d}`, fold: "Hide the side panel", unfold: "Show the side panel", byTram: "Tram journeys", byCity: "City transport journeys", bySuburban: "Light rail journeys", byMetro: "Metro journeys", journeys: y => `Journeys in ${y}`,
  tramLines: "Tram and light rail lines", metroLines: "Metro lines", older: "This is the closest earlier list found, so later changes are missing.", noWest: "It leaves out the western suburban lines.", via: "via ",
  allIntro: "Every year with a recorded change. Lengths are route kilometres measured on this map.",
  updown: (u, d) => `${u} km opened or reopened, ${d} km closed or paused`, inService: (t, s, m) => `In service: tram ${t}, light rail ${s}, metro ${m} km.`,
  today: "today", legend: { horse: "Horse tram", tram: "Electric tram", suburban: "Light rail", metro: "Metro", depot: "Depot track", new: y => `Opened or renewed in ${y}`, stopped: y => `Paused in ${y}`, gone: y => `Closed in ${y}`, susp: "Out of service at year end", ghost: "Closed earlier" },
  opened: d => `Opened ${d}`, closed: d => `, closed ${d}`, runBy: o => `Run by ${o}`, paused: (a, b, why) => `Paused ${a} – ${b}: ${why}`, ongoing: "ongoing", unsure: "Date or route uncertain",
},
nb: {
  locale: "nb-NO", sources: "kilder.html",
  title: "Oslo på skinner", pageTitle: "Oslo på skinner 1875–2026",
  tabYear: "Året", tabAll: "Alle endringer", tabAbout: "Om kartet",
  details: "Om året", views: "Visning", map: "Kart over trikke- og T-banespor i Oslo", language: "Språk",
  zoomIn: "Zoom inn", zoomOut: "Zoom ut", fit: "Vis hele nettet", fitLong: "Vis hele nettet på kartet",
  timeline: "Tidslinje", barUp: "Åpnet spor", barDown: "Stengt spor", year: "År",
  credit: 'Kartdata © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMaps bidragsytere</a>. <span id="bg"></span>',
  background: m => m ? `Bakgrunn etter kart fra ${m}.` : "Bakgrunn etter satellittdata og dagens kart.",
  months: ["januar","februar","mars","april","mai","juni","juli","august","september","oktober","november","desember"], day: d => `${d}. `, decimal: ",",
  million: v => `${v} millioner`,
  mode: { tram: "Trikk", suburban: "Forstadsbane", metro: "T-bane" }, horse: "Hestetrikk", depot: "Spor til vognhall",
  company: { horse: ["Hestetrikk", "Kristiania Sporveisselskab"], ks: ["Grønntrikken", "Kristiania Sporveisselskab"], kes: ["Blåtrikken", "Kristiania Elektriske Sporvei"], kks: ["Rødtrikken", "Kristiania Kommunale Sporveie"], eb: ["Ekebergbanen", ""] }, withEkeberg: "Kristiania Sporveisselskab og Ekebergbanen",
  verb: { opening: "Åpnet", closure: "Nedlagt", reroute: "Lagt om", conversion: "Oppgradert", electrification: "Elektrifisert", reopening: "Gjenåpnet", suspension: "Innstilt", company: "Selskap", fleet: "Vognpark", accident: "Ulykke", decision: "Vedtak" }, event: "Hendelse",
  route: "Strekning i drift", changed: y => `Endringer i ${y}`, unchanged: y => `Ingen registrerte endringer i ${y}`, quiet: "Kartet viser nettet slik det lå hele året.",
  show: "Vis på kartet", cites: "Kilder: ",
  people: "innbyggere", more: "Reiser og linjer", key: "Tegnforklaring", popAt: d => `per ${d}.`, fold: "Skjul sidepanelet", unfold: "Vis sidepanelet", byTram: "Reiser med trikk", byCity: "Reiser med Oslo Sporveier", bySuburban: "Reiser med forstadsbane", byMetro: "Reiser med T-bane", journeys: y => `Reiser i ${y}`,
  tramLines: "Trikk og forstadsbane, linjer", metroLines: "T-bane, linjer", older: "Dette er den nærmeste eldre oversikten vi har funnet, så senere endringer mangler.", noWest: "Forstadsbanene i vest er ikke med.", via: "via ",
  allIntro: "Alle år med registrerte endringer. Lengdene er målt i kilometer langs linjene på kartet.",
  updown: (u, d) => `${u} km åpnet eller gjenåpnet, ${d} km nedlagt eller innstilt`, inService: (t, s, m) => `I drift: trikk ${t}, forstadsbane ${s}, T-bane ${m} km.`,
  today: "i dag", legend: { horse: "Hestetrikk", tram: "Elektrisk trikk", suburban: "Forstadsbane", metro: "T-bane", depot: "Spor til vognhall", new: y => `Åpnet eller fornyet i ${y}`, stopped: y => `Innstilt i ${y}`, gone: y => `Nedlagt i ${y}`, susp: "Ute av drift ved årsskiftet", ghost: "Nedlagt tidligere" },
  opened: d => `Åpnet ${d}`, closed: d => `, nedlagt ${d}`, runBy: o => `Drevet av ${o}`, paused: (a, b, why) => `Innstilt ${a} – ${b}: ${why}`, ongoing: "pågår", unsure: "Usikker dato eller trasé",
} };
const known = v => /^(nb|nn|no)\b/i.test(v || "") ? "nb" : /^en\b/i.test(v || "") ? "en" : null;
const asked = known(new URLSearchParams(location.search).get("lang")); let kept = null;
try { if (asked) localStorage.setItem("lang", asked); kept = known(localStorage.getItem("lang")); } catch { /* storage switched off: the choice lasts for this page */ }
const english = (navigator.languages?.length ? [...navigator.languages] : [navigator.language]).map(known).find(Boolean) === "en", lang = asked || kept || "nb", t = STR[lang], root = document.documentElement;
root.lang = lang; if (lang !== "nb") root.classList.add("wait");   // the page is written in Norwegian; hide it until apply() has run
const v = (document.currentScript.src.match(/\?v=\w+/) || [""])[0], text = `js/text.${lang}.js${v}`;   // same version mark as the page's other files
document.head.append(Object.assign(document.createElement("link"), { rel: "preload", as: "script", href: text }));
function apply() {
  document.title = t.pageTitle;
  for (const e of document.querySelectorAll("[data-t]")) e.textContent = t[e.dataset.t];
  for (const e of document.querySelectorAll("[data-html]")) e.innerHTML = t[e.dataset.html];
  for (const e of document.querySelectorAll("[data-label]")) e.setAttribute("aria-label", t[e.dataset.label]);
  for (const e of document.querySelectorAll("[data-title]")) e.title = t[e.dataset.title];
  for (const a of document.querySelectorAll(".lang a")) if (a.lang === lang) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  if (asked) try { history.replaceState(null, "", location.pathname + location.hash); } catch { /* local file */ }   // a shared link should follow the reader's own language
  root.classList.remove("wait");
}
/* Asked once, on top of the finished Norwegian page. Closing the box with Esc keeps Norwegian. */
function ask() {
  if (asked || kept || !english) return;
  const box = document.createElement("dialog"); box.id = "ask"; box.lang = "en"; box.setAttribute("aria-labelledby", "ask-title");
  box.innerHTML = '<h2 id="ask-title" tabindex="-1" autofocus>Norwegian or English?</h2><p>Your browser is set to English. You can change this later at the top of the page.</p><div><button value="nb" lang="nb">Norsk</button><button value="en">English</button></div>';
  const pick = to => { try { localStorage.setItem("lang", to); } catch { /* storage switched off */ } box.remove(); if (to === "en") location.assign("?lang=en" + location.hash); };
  for (const b of box.querySelectorAll("button")) b.onclick = () => pick(b.value);
  box.oncancel = () => pick("nb");
  document.body.append(box); box.showModal();
}
function load() { ask();  for (const src of [text, "js/app.js" + v]) document.body.append(Object.assign(document.createElement("script"), { src, async: false })); }
const keepYear = y => { for (const a of document.querySelectorAll(".lang a")) a.hash = y; };
return { v, lang, t, apply, load, keepYear };
})();
