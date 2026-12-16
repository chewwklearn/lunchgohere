// Builds data/places.json: places to go for lunch across Singapore (besides NEA hawker centres), as LOCATIONS:
//   coffeeshop  a kopitiam, eating house or food court that stands on its own (e.g. at an HDB block)
//   mall        a shopping mall, listing the food courts, cafés and eateries found inside it
//   campus      a university, polytechnic, ITE or arts school campus that has canteens, listing them
// Shops inside a mall or campus are folded into it; cafés that aren't inside one are left out.
// Made from two OpenStreetMap Overpass downloads. The weekly "Refresh data" workflow runs it:
//   node tools/build-places.mjs food.json areas.json data/hawkers.json data/places.json
// It is plain JavaScript, so build() also runs in a browser.

// food hubs: named business or lifestyle precincts (OpenStreetMap landuse=commercial or retail)
// whose food is open to the public. Everything to eat inside one is suggested as one location, like a mall.
// Add a name here (exactly as on openstreetmap.org) to include another one. Leave out town centres
// that already have an NEA hawker centre, and areas that are mostly a mall: those are suggested already.
export const FOOD_HUBS = [
  // around one-north, Science Park and Holland
  'Geneo', 'Biopolis', 'Fusionopolis 2A', 'Solaris', 'The Metropolis', 'Mapletree Business City',
  'Rochester Commons', 'Gillman Barracks', 'Dempsey Hill', 'DEMPSEY 6ix AND 7even',
];
const hubFilter = `["landuse"~"^(commercial|retail)$"]["name"~"^(${FOOD_HUBS.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\\\$&')).join('|')})$"]`;

export const FOOD_QUERY = `[out:json][timeout:180];
area["ISO3166-1"="SG"][admin_level=2]->.sg;
wr${hubFilter}(area.sg);
map_to_area->.hubs;
(
  nwr["amenity"~"^(cafe|food_court)$"]["name"](area.sg);
  nwr["amenity"~"^(restaurant|fast_food)$"]["name"~"kopitiam|kopi|coffee ?shop|eating house|food house|food court|canteen",i](area.sg);
  nwr["amenity"="marketplace"]["name"~"hawker|food cent|market",i](area.sg);
  nwr["shop"="mall"]["name"](area.sg);
  nwr["amenity"~"^(restaurant|fast_food)$"]["name"](area.hubs);
);
out center tags;`;

// outlines of campuses and malls, to tell which shops are inside them
export const AREAS_QUERY = `[out:json][timeout:180];
area["ISO3166-1"="SG"][admin_level=2]->.sg;
(
  nwr["amenity"~"^(university|college)$"](area.sg);
  nwr["building"="dormitory"](area.sg);
  nwr["shop"="mall"]["name"](area.sg);
  wr${hubFilter}(area.sg);
);
out geom;`;

// public universities, polytechnics, ITE and arts schools (their canteens welcome visitors)
const CAMPUS_OK = /universit|polytechnic|\bITE\b|\bNUS\b|\bNTU\b|\bSMU\b|\bSUTD\b|\bSIT\b|\bSUSS\b|LASALLE|NAFA|nanyang academy|institute of education|school of (accountancy|business|economics|computing|law|social sciences|medicine)|lee kong chian|INSEAD|ESSEC|college of the arts/i;
// residents-only dining halls: shops inside these outlines are left out altogether
const RESIDENTIAL = /residential college|NUS College|Cendana|Elm College|Saga College|Tembusu|Yale-NUS|College of Alice|Ridge View|RC4|\bCAPT\b|\bhall\b|hall of residence|residence|hostel|dormitor|house\b|\bPGP\b|prince george|graduate (residence|housing)/i;
// eateries that are for staff, students or members only
const PRIVATE_EATERY = /dining hall|staff (canteen|cafe|café|lounge)|staff only|members|residents|faculty club|officers' mess|\bmess\b/i;
// junior colleges and schools for children aren't open to the public
const CAMPUS_SKIP = /junior college|millennia institute|(raffles|hwa chong) institution|anglo-chinese school|madrasah|hostel|boarding|secondary|primary|kindergarten|preschool|pre-school|childcare|international school|school of the arts/i;
const KOPI = /kopitiam|kopi|coffee ?shop|eating house|food house|food court|canteen|koufu|food republic|food junction/i;
const HAWKERISH = /hawker|food cent(re|er)|market/i;
const WET_ONLY = /wet market|\(wet/i;   // markets for groceries, not cooked food
// chain names that say nothing about where they are: add the address ("Koufu @ 123 Tampines St 11")
const GENERIC = /^(kopitiam|koufu|food junction|food republic|food court|coffee ?shop|canteen|eating house|kopi|cheers|kopi ?point|food ?hall|hawker|happy hawkers|s-11|kim san leng)( food ?(court|centre|center|house))?$/i;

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
const pos = e => e.lat != null ? [e.lat, e.lon] : e.center ? [e.center.lat, e.center.lon] : null;
const nameOf = t => (t['name:en'] || t.name || '').trim();
const addrOf = t => t['addr:street'] ? [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ') : '';

// an area (campus or mall) with its outline; points without an outline count as a circle around them
function area(e, kind, radius) {
  let rings = [];
  if (e.type === 'way' && e.geometry) rings = [e.geometry.map(p => [p.lat, p.lon])];
  else if (e.type === 'relation' && e.members) rings = joinRings(e.members.filter(m => m.type === 'way' && m.role !== 'inner' && m.geometry).map(m => m.geometry.map(p => [p.lat, p.lon])));
  rings = rings.filter(r => r.length > 3);
  const pts = rings.flat();
  const box = pts.reduce((b, [y, x]) => [Math.min(b[0], y), Math.min(b[1], x), Math.max(b[2], y), Math.max(b[3], x)], [90, 180, -90, -180]);
  const p = pos(e) || (pts.length ? [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] : null);
  if (!p) return null;
  return { kind, name: nameOf(e.tags), tags: e.tags, rings, box, lat: p[0], lon: p[1], radius, inside: [] };
}
function contains(a, lat, lon) {
  if (!a.rings.length) return metres(lat, lon, a.lat, a.lon) < a.radius;
  return lat >= a.box[0] && lat <= a.box[2] && lon >= a.box[1] && lon <= a.box[3] && a.rings.some(r => inRing(r, lat, lon));
}
function listInside(names, max = 6) {
  const u = [...new Set(names)];
  return u.slice(0, max).join(', ') + (u.length > max ? ` +${u.length - max} more` : '');
}

export function build(food, areas, hawkers) {
  const nea = (hawkers && hawkers.hawkers) || [];
  const campuses = [], malls = [], noGo = [];
  for (const e of (areas && areas.elements) || []) {
    const t = e.tags || {};
    if (!t.name) continue;
    if (t.shop === 'mall') { const a = area(e, 'mall', 60); if (a) malls.push(a); }
    else if (t.landuse && FOOD_HUBS.includes(t.name)) { const a = area(e, 'hub', 60); if (a) malls.push(a); }
    else if (t.building === 'dormitory' || RESIDENTIAL.test(t.name + ' ' + (t['name:en'] || ''))) { const a = area(e, 'nogo', 40); if (a) noGo.push(a); }
    else if (CAMPUS_OK.test(t.name + ' ' + (t['name:en'] || '')) && !CAMPUS_SKIP.test(t.name + ' ' + (t['name:en'] || ''))) {
      const a = area(e, 'campus', 150); if (a) campuses.push(a);
    }
  }
  // malls mapped only as a point (no outline) come from the food download
  for (const e of food.elements || []) {
    const t = e.tags || {}, p = pos(e);
    if (t.shop !== 'mall' || !t.name || !p) continue;
    if (malls.some(m => m.name.toLowerCase() === nameOf(t).toLowerCase() && metres(p[0], p[1], m.lat, m.lon) < 400)) continue;
    const a = area({ ...e, lat: p[0], lon: p[1], type: 'node' }, 'mall', 60); if (a) malls.push(a);
  }
  // malls inside a bigger mall outline, or mapped twice: keep the first
  const mallList = malls.filter((m, i) => !malls.slice(0, i).some(o => o.name.toLowerCase() === m.name.toLowerCase() && metres(m.lat, m.lon, o.lat, o.lon) < 400));

  const shops = [];
  for (const e of food.elements || []) {
    const t = e.tags || {}, p = pos(e);
    if (!p || t.shop === 'mall' || !t.name || /^[(\[]/.test(t.name.trim())) continue;   // unnamed or "(chinese)"
    if (/^(private|no|members|permit)$/.test(t.access || '') || PRIVATE_EATERY.test(t.name)) continue;   // not open to the public
    if (noGo.some(a => contains(a, p[0], p[1]))) continue;                       // inside a residential college or hall
    const name = nameOf(t), [lat, lon] = p;
    if (t.amenity === 'marketplace' && (WET_ONLY.test(name) || (/market/i.test(name) && !/food|hawker/i.test(name)))) continue;
    const isCourt = t.amenity === 'food_court' || KOPI.test(name) || (t.amenity === 'marketplace' && HAWKERISH.test(name));
    const mall = mallList.find(m => contains(m, lat, lon));
    if (mall) { mall.inside.push({ name, court: isCourt, t }); continue; }
    const campus = campuses.find(c => contains(c, lat, lon));
    if (campus) { campus.inside.push({ name, court: isCourt, t, lat, lon }); continue; }
    if (!isCourt) continue;                                                      // a café on its own: not a lunch location
    if (nea.some(h => metres(lat, lon, h.lat, h.lon) < 120)) continue;           // a stall inside an NEA hawker centre
    shops.push({ name, t, lat, lon });
  }

  const out = [];
  const tagsOf = (list, base = []) => {
    const g = new Set(base);
    for (const t of list) {
      if (/^(yes|only)$/.test(t['diet:halal'] || '')) g.add('halal');
      if (/^(yes|only)$/.test(t['diet:vegetarian'] || '') || /^(yes|only)$/.test(t['diet:vegan'] || '')) g.add('vegetarian');
      if (t.air_conditioning === 'yes') g.add('aircon');
      if ((t.opening_hours || '').trim() === '24/7') g.add('24 hours');
    }
    return [...g];
  };
  const push = (n, y, lat, lon, s, g, k, h) => {   // h: opening hours (OSM syntax), or a list of them for a campus
    const p = { n, y, lat: +lat.toFixed(6), lon: +lon.toFixed(6) };
    if (s) p.s = s; if (g && g.length) p.g = g; if (k) p.k = k; if (h && h.length) p.h = h;
    out.push(p);
  };

  for (const m of mallList) {
    const inside = m.inside.sort((a, b) => b.court - a.court);
    const courts = inside.filter(x => x.court).map(x => x.name);
    const s = inside.length
      ? [courts.length ? `Food court${courts.length > 1 ? 's' : ''}: ${listInside(courts, 3)}` : '',
         inside.length > courts.length ? `${inside.length} place${inside.length > 1 ? 's' : ''} to eat inside, e.g. ${listInside(inside.filter(x => !x.court).map(x => x.name), 4)}` : ''].filter(Boolean).join(' · ')
      : 'Food court & restaurants inside';
    if (m.kind === 'hub' && !inside.length) continue;   // a food hub with nothing mapped inside yet
    push(m.name, 'mall', m.lat, m.lon, [s, addrOf(m.tags)].filter(Boolean).join(' · '), tagsOf(inside.map(x => x.t), m.kind === 'hub' ? [] : ['aircon']), inside.length, (m.tags.opening_hours || '').trim());
  }
  // a campus can be mapped as several areas with the same name: join them
  const byCampus = new Map();
  for (const c of campuses) if (c.inside.length) {
    const prev = byCampus.get(c.name);
    if (prev && metres(prev.lat, prev.lon, c.lat, c.lon) < 2000) prev.inside.push(...c.inside); else byCampus.set(prev ? c.name + ' ' + byCampus.size : c.name, c);
  }
  for (const c of byCampus.values()) {
    const inside = c.inside.sort((a, b) => b.court - a.court);
    // place the pin where the food is, not in the middle of a big campus
    const lat = inside.reduce((s, x) => s + x.lat, 0) / inside.length, lon = inside.reduce((s, x) => s + x.lon, 0) / inside.length;
    push(c.name, 'campus', lat, lon, `${inside.length} canteen${inside.length > 1 ? 's' : ''} & café${inside.length > 1 ? 's' : ''}: ${listInside(inside.map(x => x.name), 5)}`, tagsOf(inside.map(x => x.t)), inside.length,
      [...new Set(inside.map(x => (x.t.opening_hours || '').trim()).filter(Boolean))].slice(0, 12));   // open if any canteen is
  }
  const seen = [];
  for (const x of shops) {
    if (seen.some(o => o.name.toLowerCase() === x.name.toLowerCase() && metres(x.lat, x.lon, o.lat, o.lon) < 80)) continue;  // mapped twice
    seen.push(x);
    const addr = addrOf(x.t);
    const n = GENERIC.test(x.name) && addr ? `${x.name} @ ${addr}` : x.name;
    const bits = [];
    if (addr && n === x.name) bits.push(addr);
    push(n, 'coffeeshop', x.lat, x.lon, bits.join(' · '), tagsOf([x.t]), 0, (x.t.opening_hours || '').trim());
  }
  out.sort((a, b) => a.y.localeCompare(b.y) || a.n.localeCompare(b.n));
  const generated = (food.osm3s && food.osm3s.timestamp_osm_base) || new Date().toISOString();
  return { generated, source: 'OpenStreetMap contributors (ODbL), via the Overpass API', places: out };
}

// Hawker centres from NEA: the centre list (GeoJSON) plus "Dates of Hawker Centres Closure" (cleaning and
// works), matched by location. c = closed periods as [first day, last day] in YYYY-MM-DD, with an optional reason.
export const HAWKER_DATASET = 'd_4a086da0a5553be1d89383cd90d07ecd';
export const CLOSURE_DATASET = 'd_bda4baa634dd1cc7a6c7cad5f19e2d68';
export function buildHawkers(geojson, closures, now = new Date()) {
  const recs = (closures && closures.result && closures.result.records) || [];
  const day = s => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((s || '').trim()); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
  const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const hawkers = [];
  for (const f of geojson.features || []) {
    const p = f.properties || {};
    if (!/^(Existing|Interim)/.test(p.STATUS || '')) continue;
    const [lon, lat] = f.geometry.coordinates;
    const rec = recs.find(r => norm(r.name) === norm(p.NAME))
      || recs.map(r => [r, metres(lat, lon, +r.latitude_hc, +r.longitude_hc)]).filter(([, d]) => d < 150).sort((a, b) => a[1] - b[1]).map(([r]) => r)[0];
    const c = [];
    if (rec) {
      for (const q of ['q1', 'q2', 'q3', 'q4']) {
        const a = day(rec[`${q}_cleaningstartdate`]), b = day(rec[`${q}_cleaningenddate`]) || a;
        if (a) c.push([a, b, 'cleaning']);
      }
      const a = day(rec.other_works_startdate), b = day(rec.other_works_enddate) || a;
      const why = (rec.remarks_other_works || '').trim();
      if (a) c.push([a, b, /^(nil|na|-)?$/i.test(why) ? 'works' : why.slice(0, 80)]);
    }
    const h = { n: p.NAME, a: p.ADDRESS_MYENV, s: p.NUMBER_OF_COOKED_FOOD_STALLS, lat: +lat.toFixed(6), lon: +lon.toFixed(6) };
    const today = now.toISOString().slice(0, 10), keep = c.filter(([, b]) => b >= today);   // past closures don't matter
    if (keep.length) h.c = keep;
    hawkers.push(h);
  }
  return { generated: now.toISOString().replace(/\.\d+Z$/, 'Z'), source: 'National Environment Agency, Hawker Centres and Dates of Hawker Centres Closure (data.gov.sg)', hawkers };
}

// command line (Node):
//   node tools/build-places.mjs food.json areas.json hawkers.json out.json
//   node tools/build-places.mjs hawkers centres.geojson closures.json out.json
if (typeof process !== 'undefined' && process.argv && /build-places\.mjs$/.test(process.argv[1] || '')) {
  const fs = await import('node:fs');
  const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
  const write = (f, j, key) => fs.writeFileSync(f, JSON.stringify(j).replace(new RegExp(`\\},\\{"n"`, 'g'), '},\n{"n"') + '\n');
  if (process.argv[2] === 'hawkers') {
    const [, geo, closures, outFile] = process.argv.slice(2);
    const result = buildHawkers(read(geo), read(closures));
    const withDates = result.hawkers.filter(h => h.c).length;
    if (result.hawkers.length < 100) { console.error(`Only ${result.hawkers.length} hawker centres`); process.exit(1); }
    write(outFile, result);
    console.log(`Wrote ${result.hawkers.length} hawker centres (${withDates} with closure dates) to ${outFile}`);
  } else {
    const [food, areas, hawkers, outFile] = process.argv.slice(2);
    const result = build(read(food), read(areas), read(hawkers));
    const counts = {}; result.places.forEach(p => { counts[p.y] = (counts[p.y] || 0) + 1; });
    if (result.places.length < 300 || (counts.mall || 0) < 100 || (counts.coffeeshop || 0) < 100 || !counts.campus) {
      console.error('Too few places, so the download was probably incomplete:', counts); process.exit(1);
    }
    write(outFile, result);
    console.log(`Wrote ${result.places.length} places to ${outFile}:`, counts);
  }
}
