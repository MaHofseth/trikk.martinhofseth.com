# Oslo on rails / Oslo på skinner

A map of Oslo's tram and metro network for every year from 1875 to 2026: <https://trikk.martinhofseth.com>

Static HTML, CSS and JavaScript, hosted on GitHub Pages. No build step here: open `index.html` or serve the folder (for example `python3 -m http.server 8080`).

- `js/network.js`, `js/basemap.js` (land and water today) and `js/history.js` (the background by year) are generated and hold no text.
- `js/text.en.js` and `js/text.nb.js` are generated and hold the names, events and About page in each language.
- `js/i18n.js` picks the language: the visitor's own choice, otherwise Norwegian. Visitors whose browser prefers English are asked once. `?lang=no` and `?lang=en` force one.
- `sources.html` and `kilder.html` list every source, in English and Norwegian.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License.
