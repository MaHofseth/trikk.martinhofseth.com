/* Language and page texts. Loaded in <head>, so the page is never drawn in the wrong language first.
   The visitor's own choice wins. Otherwise the page is in Norwegian, and visitors whose browser prefers English are asked once. */
window.I18N = (() => {
"use strict";
const STR = {
en: {
  locale: "en-GB", sources: "sources.html",
  title: "Oslos spor", pageTitle: "Oslos spor, 1875–2026",
  tabYear: "Year", tabMap: "Map", tabLines: "Lines", tabCars: "Vehicles", tabAll: "Changes", tabAbout: "About",
  details: "Year details", views: "Panel view", map: "Map of Oslo's tram and metro tracks", language: "Language",
  more2: "Show more", nextYear: "Next year", prevYear: "Previous year", zoomIn: "Zoom in", zoomOut: "Zoom out", fit: "Fit the network", fitLong: "Fit the network to the map", notes: "Show or hide numbers and text boxes", notesLong: "Numbers and text boxes on the map",
  timeline: "Timeline", barUp: "Track opened", barDown: "Track closed",
  credit: 'Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. <span id="bg"></span>',
  background: m => m ? `Background from maps of ${m}.` : "Background from satellite data and today’s map.", eighties: "the 1880s",
  months: ["January","February","March","April","May","June","July","August","September","October","November","December"], day: d => `${d} `, decimal: ".",
  million: v => `${v} million`,
  mode: { tram: "Tram", suburban: "Light rail", metro: "Metro" }, horse: "Horse tram", depot: "Depot track", loop: "Turning loop", siding: "Siding",
  company: { horse: ["Horse tram", "Kristiania Sporveisselskab"], ks: ["Green Trams", "Kristiania Sporveisselskab"], kes: ["Blue Trams", "Kristiania Elektriske Sporvei"], kks: ["Red Trams", "Kristiania Kommunale Sporveie"], hkb: ["Holmenkolbanen"], eb: ["Ekebergbanen"], ak: ["Akersbanerne"], bb: ["Bærumsbanen"], os: ["Oslo Sporveier"], all: ["Light rail", ""] },
  verb: { opening: "Opened", closure: "Closed", reroute: "Rerouted", conversion: "Converted", electrification: "Electrified", reopening: "Reopened", suspension: "Service paused", company: "Company", fleet: "New vehicles", accident: "Accident", decision: "Decision" }, event: "Event",
  route: "Total route in service", changed: y => `What changed in ${y}`, unchanged: y => `No recorded changes in ${y}`, noneKnown: "No known changes", also: y => `Also in ${y}`, quiet: "The map shows the network as it stood all year.",
  show: "Show on the map", read: "Read about it", cites: "Sources: ", and: " and ",
  people: "Population", more: "Journeys", key: "Map key", popAt: d => `on ${d}`, fold: "Hide the side panel", unfold: "Show the side panel", byTram: "Tram journeys", byCity: "City transport journeys", bySuburban: "Light rail journeys", byMetro: "Metro journeys", journeys: y => `Journeys in ${y}`,
  tramLines: "Tram and light rail lines", metroLines: "Metro lines", line: n => `Line ${n}`, lineList: l => `Lines ${l.slice(0, -1).join(", ")} and ${l.at(-1)}`, pickLine: "Pick a line to see its route on the map.", lineColours: "The lines have the colours of the official maps. The oldest we have found with a colour for each line are from 1999 for the metro and 2005 for the trams.", clearLine: "Hide the route", noRoute: "The exact route isn’t known, so it can’t be shown.", cutLine: "Part of the route was closed this year and isn’t shown.", movedLine: "Part of the route was closed this year. The map shows the shortest way on track that was open, and the line may have run a little differently.", older: "The network had changed a lot since this list was made.", noEkeberg: "It leaves out the Ekeberg Line.", noLines: "No line list found for this year.",
  carsIn: y => `Vehicle types in ${y}`, carFilter: "Show only", carKinds: ["Horse tram", "Tram", "Light rail", "Metro"], carNone: y => `No vehicles of this kind in ${y}.`, photo: "Photo", photoBy: "Photo: ", photoUnknown: "Unknown photographer", licence: {}, photoAt: s => `Opens at ${s}`, photoFail: "The photo could not be loaded.", closePhoto: "Close the photo", carNew: "New this year", carLast: "Last year", carKnown: y => `Last known in use in ${y}.`, via: "via ",
  allTitle: "All changes", allIntro: "Every year with a recorded change. Lengths are route kilometres measured on this map.",
  updown: (u, d) => `${u} km opened or reopened, ${d} km closed or paused`, inService: (t, s, m) => `In service: tram ${t}, light rail ${s}, metro ${m} km.`,
  today: "today", legend: { horse: "Horse tram", tram: "Tram", suburban: "Light rail", metro: "Metro", train: "Train", depot: "Siding", limit: "City limits", new: "Opened or renewed", stopped: "Paused", gone: "Closed", susp: "Out of service at year end", ghost: "Closed earlier", way: "One-way track, direction" },
  opened: d => `Opened ${d}`, closed: d => `, closed ${d}`, runBy: o => `Run by ${o}`, paused: (a, b, why) => `Paused ${a} – ${b}: ${why}`, ongoing: "ongoing", unsure: "Date or route uncertain",
},
nb: {
  locale: "nb-NO", sources: "kilder.html",
  title: "Oslos spor", pageTitle: "Oslos spor 1875–2026",
  tabYear: "Året", tabMap: "Kart", tabLines: "Linjer", tabCars: "Vogntyper", tabAll: "Endringer", tabAbout: "Om",
  details: "Om året", views: "Visning", map: "Kart over trikke- og T-banespor i Oslo", language: "Språk",
  more2: "Vis mer", nextYear: "Neste år", prevYear: "Forrige år", zoomIn: "Zoom inn", zoomOut: "Zoom ut", fit: "Vis hele nettet", fitLong: "Vis hele nettet på kartet", notes: "Vis eller skjul tall og tekstbokser", notesLong: "Tall og tekstbokser på kartet",
  timeline: "Tidslinje", barUp: "Åpnet spor", barDown: "Stengt spor",
  credit: 'Kartdata © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMaps bidragsytere</a>. <span id="bg"></span>',
  background: m => m ? `Bakgrunn etter kart fra ${m}.` : "Bakgrunn etter satellittdata og dagens kart.", eighties: "1880-årene",
  months: ["januar","februar","mars","april","mai","juni","juli","august","september","oktober","november","desember"], day: d => `${d}. `, decimal: ",",
  million: v => `${v} millioner`,
  mode: { tram: "Trikk", suburban: "Forstadsbane", metro: "T-bane" }, horse: "Hestetrikk", depot: "Spor til vognhall", loop: "Vendesløyfe", siding: "Sidespor",
  company: { horse: ["Hestetrikk", "Kristiania Sporveisselskab"], ks: ["Grønntrikken", "Kristiania Sporveisselskab"], kes: ["Blåtrikken", "Kristiania Elektriske Sporvei"], kks: ["Rødtrikken", "Kristiania Kommunale Sporveie"], hkb: ["Holmenkolbanen"], eb: ["Ekebergbanen"], ak: ["Akersbanerne"], bb: ["Bærumsbanen"], os: ["Oslo Sporveier"], all: ["Forstadsbane", ""] },
  verb: { opening: "Åpnet", closure: "Nedlagt", reroute: "Lagt om", conversion: "Oppgradert", electrification: "Elektrifisert", reopening: "Gjenåpnet", suspension: "Innstilt", company: "Selskap", fleet: "Vognpark", accident: "Ulykke", decision: "Vedtak" }, event: "Hendelse",
  route: "Total strekning i drift", changed: y => `Endringer i ${y}`, unchanged: y => `Ingen registrerte endringer i ${y}`, noneKnown: "Ingen kjente endringer", also: y => `Ellers i ${y}`, quiet: "Kartet viser nettet slik det lå hele året.",
  show: "Vis på kartet", read: "Les om endringen", cites: "Kilder: ", and: " og ",
  people: "Innbyggere", more: "Reiser", key: "Tegnforklaring", popAt: d => `per ${d}.`, fold: "Skjul sidepanelet", unfold: "Vis sidepanelet", byTram: "Reiser med trikk", byCity: "Reiser med Oslo Sporveier", bySuburban: "Reiser med forstadsbane", byMetro: "Reiser med T-bane", journeys: y => `Reiser i ${y}`,
  tramLines: "Trikk og forstadsbane, linjer", metroLines: "T-bane, linjer", line: n => `Linje ${n}`, lineList: l => `Linje ${l.slice(0, -1).join(", ")} og ${l.at(-1)}`, pickLine: "Velg en linje for å se ruta på kartet.", lineColours: "Linjene har fargene fra de offisielle kartene. De eldste vi har funnet med egne farger på linjene, er fra 1999 for T-banen og 2005 for trikken.", clearLine: "Skjul ruta", noRoute: "Vi vet ikke nøyaktig hvor linja gikk, så ruta kan ikke vises.", cutLine: "En del av ruta var stengt dette året og vises ikke.", movedLine: "En del av ruta var stengt dette året. Kartet viser den korteste veien på sporene som var åpne, så linja kan ha kjørt litt annerledes.", older: "Nettet har endret seg mye siden denne oversikten.", noEkeberg: "Ekebergbanen er ikke med.", noLines: "Vi har ikke funnet noen linjeoversikt for dette året.",
  carsIn: y => `Vogntyper i ${y}`, carFilter: "Vis bare", carKinds: ["Hestetrikk", "Trikk", "Forstadsbane", "T-bane"], carNone: y => `Ingen slike vogner i ${y}.`, photo: "Foto", photoBy: "Foto: ", photoUnknown: "Ukjent fotograf", licence: { "Public domain": "Falt i det fri", "Free use with attribution": "Fri bruk med kreditering" }, photoAt: s => `Åpnes hos ${s}`, photoFail: "Fotoet kunne ikke lastes.", closePhoto: "Lukk fotoet", carNew: "Ny i år", carLast: "Siste år", carKnown: y => `Sist kjent i bruk i ${y}.`, via: "via ",
  allTitle: "Alle endringer", allIntro: "Alle år med registrerte endringer. Lengdene er målt i kilometer langs linjene på kartet.",
  updown: (u, d) => `${u} km åpnet eller gjenåpnet, ${d} km nedlagt eller innstilt`, inService: (t, s, m) => `I drift: trikk ${t}, forstadsbane ${s}, T-bane ${m} km.`,
  today: "i dag", legend: { horse: "Hestetrikk", tram: "Trikk", suburban: "Forstadsbane", metro: "T-bane", train: "Tog", depot: "Sidespor", limit: "Bygrense", new: "Åpnet eller fornyet", stopped: "Innstilt", gone: "Nedlagt", susp: "Ute av drift ved årsskiftet", ghost: "Nedlagt tidligere", way: "Kjøreretning på enveisspor" },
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
  box.innerHTML = `<h2 id="ask-title" tabindex="-1" autofocus>Norwegian or English?</h2><p>Your browser is set to English. You can change this later${matchMedia("(max-width:820px)").matches ? " under “Om”" : " at the top of the page"}.</p><div><button value="nb" lang="nb">Norsk</button><button value="en">English</button></div>`;
  const pick = to => { try { localStorage.setItem("lang", to); } catch { /* storage switched off */ } box.remove(); if (to === "en") location.assign("?lang=en" + location.hash); };
  for (const b of box.querySelectorAll("button")) b.onclick = () => pick(b.value);
  box.oncancel = () => pick("nb");
  document.body.append(box); box.showModal();
}
function load() { ask();  for (const src of [text, "js/app.js" + v]) document.body.append(Object.assign(document.createElement("script"), { src, async: false })); }
const keepYear = y => { for (const a of document.querySelectorAll(".lang a")) a.hash = y; };
return { v, lang, t, apply, load, keepYear };
})();
