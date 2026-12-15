// Builds data/places.json (coffee shops, food courts, cafés, shopping malls and campus canteens across
// Singapore) from two OpenStreetMap Overpass downloads. The weekly "Refresh data" workflow runs it:
//   node tools/build-places.mjs food.json campus.json data/hawkers.json data/places.json
// It is plain JavaScript, so build() also runs in a browser.

export const FOOD_QUERY = `[out:json][timeout:180];
area["ISO3166-1"="SG"][admin_level=2]->.sg;
(
  nwr["amenity"~"^(cafe|food_court)$"]["name"](area.sg);
  nwr["amenity"~"^(restaurant|fast_food)$"]["name"~"kopitiam|kopi|coffee ?shop|eating house|food house|food court|canteen",i](area.sg);
  nwr["amenity"="marketplace"]["name"~"hawker|food cent|market",i](area.sg);
  nwr["shop"="mall"]["name"](area.sg);
);
out center tags;`;

export const CAMPUS_QUERY = `[out:json][timeout:120];
area["ISO3166-1"="SG"][admin_level=2]->.sg;
nwr["amenity"~"^(university|college)$"](area.sg);
out geom;`;

// junior colleges and schools for children aren't open to the public
const CAMPUS_SKIP = /junior college|millennia institute|(raffles|hwa chong) institution|anglo-chinese school|madrasah|hostel|boarding|secondary|primary|kindergarten|preschool|pre-school|childcare|international school|school of the arts/i;
const KOPI = /kopitiam|kopi|coffee ?shop|eating house|food house|food court|canteen|koufu|food republic/i;
const HAWKERISH = /hawker|food cent(re|er)|market/i;
const WET_ONLY = /wet market|\(wet/i;   // markets for groceries, not cooked food
// public universities, polytechnics, ITE and arts schools (their canteens welcome visitors)
const CAMPUS_OK = /universit|polytechnic|\bITE\b|\bNUS\b|\bNTU\b|\bSMU\b|\bSUTD\b|\bSIT\b|\bSUSS\b|LASALLE|NAFA|nanyang academy|institute of education|school of (accountancy|business|economics|computing|law|social sciences|medicine)|lee kong chian|INSEAD|ESSEC|college of the arts|NUS College|Cendana|Elm College|Saga College|Tembusu|Yale-NUS/i;

function metres(aLat, aLon, bLat, bLon) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (bLat - aLat) * r, dLon = (bLon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function inRing(ring, lat, lon) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i], [yj, xj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function joinRings(segs) { // stitch a boundary's pieces into closed rings
  const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;
  const out = []; segs = segs.slice();
  while (segs.length) {
    let ring = segs.shift();
    for (let guard = 0; guard < 2000; guard++) {
      const end = ring[ring.length - 1];
      if (ring.length > 3 && same(end, ring[0])) break;
      const i = segs.findIndex(s => same(s[0], end) || same(s[s.length - 1], end));
      if (i < 0) break;
      let s = segs.splice(i, 1)[0];
      if (!same(s[0], end)) s = s.slice().reverse();
      ring = ring.concat(s.slice(1));
    }
    out.push(ring);
  }
  return out;
}
function campusesFrom(elements) {
  return elements.filter(e => e.tags && e.tags.name && CAMPUS_OK.test(e.tags.name + ' ' + (e.tags['name:en'] || '')) && !CAMPUS_SKIP.test(e.tags.name) && !CAMPUS_SKIP.test(e.tags['name:en'] || '')).map(e => {
    let rings = [];
    if (e.type === 'way' && e.geometry) rings = [e.geometry.map(p => [p.lat, p.lon])];
    else if (e.type === 'relation' && e.members) rings = joinRings(e.members.filter(m => m.type === 'way' && m.role !== 'inner' && m.geometry).map(m => m.geometry.map(p => [p.lat, p.lon])));
    rings = rings.filter(r => r.length > 3);
    const box = rings.flat().reduce((b, [y, x]) => [Math.min(b[0], y), Math.min(b[1], x), Math.max(b[2], y), Math.max(b[3], x)], [90, 180, -90, -180]);
    return { name: e.tags['name:en'] || e.tags.name, rings, box, lat: e.lat, lon: e.lon };
  });
}
function tagsOf(t) {
  const tags = [];
  if (/^(yes|only)$/.test(t['diet:halal'] || '')) tags.push('halal');
  if (/^(yes|only)$/.test(t['diet:vegetarian'] || '') || /^(yes|only)$/.test(t['diet:vegan'] || '')) tags.push('vegetarian');
  if (t.air_conditioning === 'yes') tags.push('aircon');
  if ((t.opening_hours || '').trim() === '24/7') tags.push('24 hours');
  if (t.outdoor_seating === 'yes') tags.push('outdoor seating');
  return tags;
}

export function build(food, campus, hawkers) {
  const campuses = campusesFrom((campus && campus.elements) || []);
  const nea = (hawkers && hawkers.hawkers) || [];
  const out = [];
  for (const e of food.elements || []) {
    const t = e.tags || {};
    if (!t.name || /^[(\[]/.test(t.name.trim())) continue;   // skip unnamed or placeholder names like "(chinese)"
    const lat = e.lat != null ? e.lat : e.center && e.center.lat, lon = e.lon != null ? e.lon : e.center && e.center.lon;
    if (lat == null) continue;
    const name = (t['name:en'] || t.name).trim();
    const where = t['addr:street'] ? [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ') : '';
    const bits = [];
    let type;
    if (t.shop === 'mall') {
      type = 'mall'; bits.push('Food court & restaurants inside');
    } else {
      const c = campuses.find(c => (c.rings.length
        ? lat >= c.box[0] && lat <= c.box[2] && lon >= c.box[1] && lon <= c.box[3] && c.rings.some(r => inRing(r, lat, lon))
        : c.lat != null && metres(lat, lon, c.lat, c.lon) < 150));
      if (c) { type = 'campus'; bits.push(c.name); }
      else if ((t.amenity === 'marketplace' || t.amenity === 'food_court') && HAWKERISH.test(name)) {
        if (WET_ONLY.test(name) || (/market/i.test(name) && !/food|hawker/i.test(name))) continue;
        if (nea.some(h => metres(lat, lon, h.lat, h.lon) < 250)) continue;   // the NEA list already has it
        type = 'coffeeshop';   // hawker centres come only from the official NEA list; the rest are privately run
      }
      else if (t.amenity === 'food_court' || KOPI.test(name)) type = 'coffeeshop';
      else if (t.amenity === 'cafe') type = 'cafe';
      else continue;
    }
    if (where) bits.push(where);
    if (t.opening_hours && t.opening_hours !== '24/7') bits.push(`Hours: ${t.opening_hours}`);
    if (t.cuisine && type !== 'mall') bits.push(t.cuisine.replace(/_/g, ' ').replace(/;/g, ', '));
    const p = { n: name, y: type, lat: +lat.toFixed(6), lon: +lon.toFixed(6) };
    if (bits.length) p.s = bits.join(' · ');
    const g = tagsOf(t); if (g.length) p.g = g;
    out.push(p);
  }
  // the same place is sometimes mapped twice (a point and a building): keep one
  const seen = new Map();
  const places = out.filter(p => {
    const k = p.y + '|' + p.n.toLowerCase(), prev = seen.get(k) || [];
    if (prev.some(q => metres(p.lat, p.lon, q.lat, q.lon) < 80)) return false;
    prev.push(p); seen.set(k, prev); return true;
  }).sort((a, b) => a.y.localeCompare(b.y) || a.n.localeCompare(b.n));
  const generated = (food.osm3s && food.osm3s.timestamp_osm_base) || new Date().toISOString();
  return { generated, source: 'OpenStreetMap contributors (ODbL), via the Overpass API', places };
}

// command line (Node): node tools/build-places.mjs food.json campus.json hawkers.json out.json
if (typeof process !== 'undefined' && process.argv && /build-places\.mjs$/.test(process.argv[1] || '')) {
  const fs = await import('node:fs');
  const [food, campus, hawkers, outFile] = process.argv.slice(2);
  const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
  const result = build(read(food), read(campus), read(hawkers));
  const counts = {}; result.places.forEach(p => { counts[p.y] = (counts[p.y] || 0) + 1; });
  if (result.places.length < 500 || !counts.mall || !counts.cafe) {
    console.error('Too few places, so the download was probably incomplete:', counts); process.exit(1);
  }
  fs.writeFileSync(outFile, JSON.stringify(result).replace(/\},\{"n"/g, '},\n{"n"') + '\n');
  console.log(`Wrote ${result.places.length} places to ${outFile}:`, counts);
}
