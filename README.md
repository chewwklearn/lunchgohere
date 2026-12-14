# Lunch go here?

Can't decide where to eat? Press **Space** and let it pick.

**Use it:** https://chewwklearn.github.io/lunchgohere/

## Your lunch list

All the places live in [`places.csv`](places.csv), next to `index.html`. To change them, edit that file: on GitHub click it, then the ✏️ pencil, then **Commit changes**. You can also open it in Excel. The site picks up changes within a minute or two.

| Column | What to put | Example |
| --- | --- | --- |
| `name` | The place (required) | `Ah Seng Chicken Rice` |
| `cuisine` | Used for the cuisine filter | `Local` |
| `price` | `1` cheap, `2` mid, `3` treat (or `$`, `$$`, `$$$`) | `1` |
| `how` | `walk` (walkable) or `drive` | `walk` |
| `mins` | Minutes to get there, walking or driving | `5` |
| `tags` | Anything, split with `;` | `vegetarian;aircon` |
| `notes` | Shown under the pick | `Closed Mondays` |
| `map` | A map link (optional; blank searches Google Maps by name) | |

Lines starting with `#` are ignored. If a value contains a comma, put it in "double quotes".

## Using the picker

- **Pick for me** (or **Space**) spins through the places that fit your filters and lands on one.
- **Nah, another one** (or **N**) skips that place for the rest of today and picks again.
- **Let's go 👍** (or **Enter**) saves it as today's lunch. By default, places you've had in the last 3 days are skipped.
- **Getting there:** choose **Either**, **🚶 Walk** or **🚗 Drive**. Every place in the list shows whether it's walkable or a drive, and how many minutes it takes.
- **Filters:** cuisine, "must be" tags, budget and travel time. You can also click any place in the list to choose it yourself.

Filters and history are saved in your own browser only.

## Opening it from your computer

Browsers don't let a page opened straight from your disk read `places.csv` beside it. If you open `index.html` locally, it shows a button to pick the file instead. On GitHub Pages it just works.
