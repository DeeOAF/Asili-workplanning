/* Turns the Asili Program Calendar (Google Sheet, tabs Calendar A and Calendar B, as Sheets get_values returns them)
   into src/cal-data.js. The Lead column (staff names) is never kept. Usage:
   node tools/cal-snapshot.js <calendarA.json> <calendarB.json> <asOf ISO> <spreadsheet id, for the page's own refresh>   (each file: the "values" array, or the whole reply) */
require('../src/engine.js');
const fs = require('fs'), WP = globalThis.WP;
const [fa, fb, asOf, sheetId] = process.argv.slice(2);
const read = f => { const j = JSON.parse(fs.readFileSync(f, 'utf8')); return Array.isArray(j) ? j : j.values; };
const A = WP.parseCal(read(fa), 'A'), B = WP.parseCal(read(fb), 'B');
const out = { source: 'Asili Program Calendar 2027 (Google Sheet, still being edited)', asOf, sheetId: sheetId || null, A, B };
fs.writeFileSync(__dirname + '/../src/cal-data.js', '/* The Asili Program Calendar, read by tools/cal-snapshot.js. Lead names are not kept. */\nwindow.WP_CAL = ' + JSON.stringify(out) + ';\n');
console.log('Calendar A', A.items.length, 'dated,', A.undated, 'undated · Calendar B', B.items.length, 'dated,', B.undated, 'undated');
