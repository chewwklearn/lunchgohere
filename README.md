# Lunch go here?

Lunchtime, and the whole team says "anything lah"? Tell it where you are and let it pick a place that's open now. Works on phones and computers.

**Use it:** https://chewwklearn.github.io/lunchgohere/

## Finding places near you

Enter your current location (a postal code, address or place, e.g. `238801` or `Tampines Hub`) and press **Enter**, or press **Use my location**. It suggests **locations** to go to, nearest first, not individual shops:

| Type | What a location is | Where the list comes from |
| --- | --- | --- |
| 🏮 Hawker centres | Every open NEA hawker centre, with its number of cooked-food stalls | [NEA via data.gov.sg](https://data.gov.sg/datasets/d_4a086da0a5553be1d89383cd90d07ecd/view) |
| ☕ Coffee shops & food courts | A kopitiam, eating house or food court on its own, e.g. at an HDB block | OpenStreetMap |
| 🛍️ Malls & food hubs | A mall, or a business precinct with lots of food open to the public (e.g. Geneo at Science Park), listing the food courts and restaurants inside | OpenStreetMap. Food hubs are listed by name in `FOOD_HUBS` in [`tools/build-places.mjs`](tools/build-places.mjs) |
| 🎓 Schools (uni, poly, ITE) | A university, polytechnic, ITE or arts school campus with canteens, listing them | OpenStreetMap |

Shops inside a mall or campus (cafés, food courts, stalls) are listed under it rather than suggested on their own. Places that aren't open to the public are left out: primary school, secondary school and junior college canteens, residential colleges and halls (e.g. Cendana College, NTU halls), and anything mapped as private, staff-only or a dining hall.

- **Getting there:** **🚶 Walk** shows places within **1 km**. **🚗 Drive** and **Either** show places within **4 km**. Times in the list are rough estimates.
- **Map and directions:** once a place is picked, a map shows where you are, the place, and the walking or driving route, with turn-by-turn directions and the real travel time. Switch between 🚶 Walk and 🚗 Drive there, or press **Navigate in Google Maps** to be guided on your phone.
- **Must be:** halal, vegetarian, aircon or 24 hours, where OpenStreetMap has that information.

Typed addresses are looked up with [Nominatim](https://nominatim.org/) (OpenStreetMap's address search). To draw directions, your starting point and the place are sent to the [FOSSGIS route server](https://routing.openstreetmap.de/about.html). The map uses [Leaflet](https://leafletjs.com/) and OpenStreetMap tiles. Everything else runs in your browser from the files in [`data/`](data/).

### Keeping the lists fresh

The **Refresh data** workflow ([`.github/workflows/refresh-data.yml`](.github/workflows/refresh-data.yml)) runs every Monday. It downloads the latest hawker centres and closure dates from NEA, and places with their opening hours from OpenStreetMap, rebuilds `data/hawkers.json` and `data/places.json` with [`tools/build-places.mjs`](tools/build-places.mjs), commits them if anything changed, and republishes the site. To run it now: **Actions → Refresh data → Run workflow**. If a source is down, the old file is kept.

OpenStreetMap is edited by volunteers, so a few places may be missing or out of date. You can [add or fix them on openstreetmap.org](https://www.openstreetmap.org/), and they'll appear after the next refresh.

## Using the picker

- **Pick for me** (or **Space**) spins through the places that fit your filters and lands on one. Nearer places, and places known to be open, come up a bit more often.
- **Is it open?** Every pick is checked against the time in Singapore. If it's closed, it says so and rolls again, up to 3 times, after which it picks straight from the places that are open. Hawker centres count as closed on NEA's cleaning or works days (from [Dates of Hawker Centres Closure](https://data.gov.sg/datasets/d_bda4baa634dd1cc7a6c7cad5f19e2d68/view)). Coffee shops, malls and campus canteens use their opening hours on OpenStreetMap; where none are listed, the pick says "hours not listed" so you can check first.
- Once a place is picked, the same button says **Nah, another one** (still **Space**, or **N**): it skips that place for the rest of today and picks again.
- **🚫 Never suggest** (or **H**) hides a place for good, e.g. one that turns out to be private. **Unhide all** (beside the place count) brings them back.
- **Let's go 👍** (or **Enter**) saves it as today's lunch. By default, places you've had in the last 3 days are skipped.

- **🌙 / ☀️** (top right) switches between dark and light mode. Until you press it, the page follows your device's setting.

Your location, filters, history and theme are saved in your own browser only.

## Opening it from your computer

Browsers don't let a page opened straight from your disk read the files beside it, so open the GitHub Pages link instead.
