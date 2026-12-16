# Lunch go here?

Can't decide where to eat? Tell it where you are, press **Space**, and let it pick.

**Use it:** https://chewwklearn.github.io/lunchgohere/

## 📍 Near me

Type a postal code, address or place (e.g. `238801` or `Tampines Hub`), or press **Use my location**. It suggests **locations** to go to, nearest first, not individual shops:

| Type | What a location is | Where the list comes from |
| --- | --- | --- |
| 🏮 Hawker centres | Every open NEA hawker centre, with its number of cooked-food stalls | [NEA via data.gov.sg](https://data.gov.sg/datasets/d_4a086da0a5553be1d89383cd90d07ecd/view) |
| ☕ Coffee shops & food courts | A kopitiam, eating house or food court on its own, e.g. at an HDB block | OpenStreetMap |
| 🛍️ Shopping malls | A mall, listing the food courts and places to eat inside | OpenStreetMap |
| 🎓 Schools (uni, poly, ITE) | A university, polytechnic, ITE or arts school campus with canteens, listing them | OpenStreetMap |

Shops inside a mall or campus (cafés, food courts, stalls) are listed under it rather than suggested on their own. Places that aren't open to the public are left out: primary school, secondary school and junior college canteens, residential colleges and halls (e.g. Cendana College, NTU halls), and anything mapped as private, staff-only or a dining hall.

- **Getting there:** **🚶 Walk** shows places within **1 km**. **🚗 Drive** and **Either** show places within **4 km**. Times in the list are rough estimates.
- **Map and directions:** once a place is picked, a map shows where you are, the place, and the walking or driving route, with turn-by-turn directions and the real travel time. Switch between 🚶 Walk and 🚗 Drive there, or press **Navigate in Google Maps** to be guided on your phone.
- **Must be:** halal, vegetarian, aircon or 24 hours, where OpenStreetMap has that information.

Typed addresses are looked up with [Nominatim](https://nominatim.org/) (OpenStreetMap's address search). To draw directions, your starting point and the place are sent to the [FOSSGIS route server](https://routing.openstreetmap.de/about.html). The map uses [Leaflet](https://leafletjs.com/) and OpenStreetMap tiles. Everything else runs in your browser from the files in [`data/`](data/).

### Keeping the lists fresh

The **Refresh data** workflow ([`.github/workflows/refresh-data.yml`](.github/workflows/refresh-data.yml)) runs every Monday. It downloads the latest hawker centres from NEA and places from OpenStreetMap, rebuilds `data/hawkers.json` and `data/places.json` with [`tools/build-places.mjs`](tools/build-places.mjs), commits them if anything changed, and republishes the site. To run it now: **Actions → Refresh data → Run workflow**. If a source is down, the old file is kept.

OpenStreetMap is edited by volunteers, so a few places may be missing or out of date. You can [add or fix them on openstreetmap.org](https://www.openstreetmap.org/), and they'll appear after the next refresh.

## ⭐ My list

Your own favourites live in [`places.csv`](places.csv), next to `index.html`. To change them, edit that file: on GitHub click it, then the ✏️ pencil, then **Commit changes**. You can also open it in Excel.

| Column | What to put | Example |
| --- | --- | --- |
| `name` | The place (required) | `Ah Seng Chicken Rice` |
| `type` | Used for the type filter | `Hawker centre`, `Coffee shop`, `Shopping mall`, `School canteen`, `Café`, `Restaurant` |
| `how` | `walk` (walkable) or `drive` | `walk` |
| `mins` | Minutes to get there, walking or driving | `5` |
| `tags` | Anything, split with `;` | `vegetarian;aircon` |
| `notes` | Shown under the pick | `Closed Mondays` |
| `map` | A map link (optional; blank searches Google Maps by name) | |

Lines starting with `#` are ignored. If a value contains a comma, put it in "double quotes".

## Using the picker

- **Pick for me** (or **Space**) spins through the places that fit your filters and lands on one. Nearer places come up a bit more often.
- **Nah, another one** (or **N**) skips that place for the rest of today and picks again.
- **🚫 Never suggest** (or **H**) hides a place for good, e.g. one that turns out to be private. **Unhide all** (beside the place count) brings them back.
- **Let's go 👍** (or **Enter**) saves it as today's lunch. By default, places you've had in the last 3 days are skipped.
- Click any place in the list to choose it yourself.

Your location, filters and history are saved in your own browser only.

## Opening it from your computer

Browsers don't let a page opened straight from your disk read the files beside it, so open the GitHub Pages link instead. For **My list**, a locally opened page shows a button to pick `places.csv` yourself.
