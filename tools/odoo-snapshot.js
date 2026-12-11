/* Turns Odoo POS read_group dumps into src/odoo-data.js: real duka sales, de-identified.
   Kept: the zone each duka serves (matched by the shop name "DUKA-<zone>") and KES totals per week and per day.
   Dropped: shop names, POS terminal names (they carry staff usernames), customers and anything else.
   Usage: node tools/odoo-snapshot.js <weekly.json> <daily.json> <asOf ISO>
   weekly.json: pos.order read_group by shop_id, date_order:week (tz Africa/Nairobi), 7 Sep to 1 Nov
   daily.json:  pos.order read_group by shop_id, date_order:day  (tz Africa/Nairobi), 2 Nov to today */
require('../src/engine.js');
const fs = require('fs'), WP = globalThis.WP;
const [weeklyF, dailyF, asOf] = process.argv.slice(2);
const norm = s => String(s).toUpperCase().replace(/^DUKA[- ]+/, '').replace(/[^A-Z0-9]/g, '');
const data = WP.generateData(), zones = {};
data.regions.forEach(rg => rg.areas.forEach(a => a.zones.forEach(z => { zones[norm(z.name)] = z.id; })));
const zoneOf = shop => shop && /^DUKA/i.test(shop[1]) ? zones[norm(shop[1])] || null : null;
const MON0 = Date.UTC(2026, 8, 7); // Monday 7 Sep 2026, the first week held
const DAILY0 = 8; // 2 Nov
const dayIdx = s => Math.round((Date.parse(s + ' UTC') - MON0) / 864e5); // '30 Nov 2026' -> days since 7 Sep
const out = {}, unmatched = {};
const cell = z => out[z] = out[z] || { w: [], d: [], h: [] };
// weekly, Odoo weeks run Sunday to Saturday: a week's Sunday is counted in the week before it (Sunday sales are small)
JSON.parse(fs.readFileSync(weeklyF, 'utf8')).forEach(r => {
  const z = zoneOf(r.shop_id); if (!z) { if (r.shop_id) unmatched[r.shop_id[1]] = 1; return; }
  const from = Date.parse(r.__range['date_order:week'].from.replace(' ', 'T') + 'Z') + 3 * 36e5; // Nairobi Sunday 00:00
  const wi = Math.max(0, Math.floor((from + 864e5 - MON0) / 6048e5)); // the Monday-week holding most of it
  if (wi >= DAILY0) return; // the daily dump covers these weeks
  const c = cell(z); c.w[wi] = (c.w[wi] || 0) + r.amount_total;
});
// daily from 2 Nov (week index 8): fold into weeks, keep the last week's days
let maxDay = 0;
const daily = JSON.parse(fs.readFileSync(dailyF, 'utf8'));
daily.forEach(r => { maxDay = Math.max(maxDay, dayIdx(r['date_order:day'])); });
const liveW = Math.floor(maxDay / 7);
daily.forEach(r => {
  const z = zoneOf(r.shop_id); if (!z) { if (r.shop_id) unmatched[r.shop_id[1]] = 1; return; }
  const di = dayIdx(r['date_order:day']), wi = Math.floor(di / 7), wd = di % 7, c = cell(z);
  if (wi < liveW) { c.w[wi] = (c.w[wi] || 0) + r.amount_total; const k = Math.min(wd, 5); c.h[k] = (c.h[k] || 0) + r.amount_total; } // h: by weekday, for the day pattern
  else if (wd < 6) c.d[wd] = (c.d[wd] || 0) + r.amount_total;
  else c.d[5] = (c.d[5] || 0) + r.amount_total; // a Sunday sale counts with Saturday
});
const nW = liveW, Z = {};
Object.keys(zones).forEach(k => { const id = zones[k], c = out[id] || { w: [], d: [], h: [] };
  const w = []; for (let i = 0; i < nW; i++) w.push(Math.round(c.w[i] || 0));
  const d = []; for (let i = 0; i < 6; i++) d.push(Math.round(c.d[i] || 0));
  const h = []; for (let i = 0; i < 6; i++) h.push(Math.round(c.h[i] || 0));
  Z[id] = { w, d, h }; if (!out[id]) Z[id].none = 1; });
const weeksLabel = i => { const t = new Date(MON0 + i * 6048e5); return t.getUTCDate() + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][t.getUTCMonth()]; };
const weeks = []; for (let i = 0; i <= nW; i++) { const t = new Date(MON0 + i * 6048e5); weeks.push(t.getUTCDate() + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][t.getUTCMonth()]); }
const snap = { source: 'Odoo POS orders, Kenya, paid', asOf, weeks, today: maxDay % 7, dailyFrom: weeksLabel(DAILY0), z: Z, unmatched: Object.keys(unmatched).length };
fs.writeFileSync(__dirname + '/../src/odoo-data.js', '/* Real duka sales from Odoo, de-identified by tools/odoo-snapshot.js: zone and KES only, no shop, staff or customer names. */\nwindow.WP_ODOO = ' + JSON.stringify(snap) + ';\n');
console.log('weeks', weeks.join(', '), '| live week', weeks[nW], 'today idx', maxDay % 7, '| zones with sales', Object.values(Z).filter(x => !x.none).length, '| unmatched shops', snap.unmatched);
