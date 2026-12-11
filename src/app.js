(function () {
  'use strict';
  var WP = window.WP, M = WP.METRICS, DAYS = WP.DAYS;
  var DATA = WP.generateData();
  var sum = WP.sum;

  var S = { role: 'rm', sArea: null, sZone: null, sTa: null, sDa: null, at: null, showWk: false, tab: 'home', region: 'mkc', day: 2, prio: null, zone: null, ta: null, open: {}, prios: {}, uid: 10, wk: 1, acc: {}, accRole: 'zs', accArea: null, accEdit: null, accErr: {}, tu: null, tlevel: 'area', rvArea: null, rvZone: null, wkPrios: {}, wkDprios: {}, wkPub: {}, wkPubSnap: {}, wkExc: {}, fixedHrs: {}, moveMin: {}, support: {}, done: {}, acts: {}, closed: {}, musts: {}, wkMusts: {}, mustSt: {}, splits: {}, splitBy: {}, visits: {}, vcfg: {}, calOf: {}, vqEdit: null, vDraft: {}, vGps: {}, vForm: null, sumP: null, sumNote: '', toast: null, plans: {}, edit: false, editTa: null, whatif: null, level: 'region', err: {} };
  S.dprios = {};
  S.goals = WP.defaultGoals();
  DATA.regions.forEach(function (r) { S.prios[r.id] = WP.defaultPriorities(r.id); S.dprios[r.id] = WP.defaultDukaPriorities(r.id); });
  function dprios(regId) { return S.dprios[regId || S.region]; }

  var SHORT = { clients: 'Clients', groups: 'Groups', scoped: 'Scoping', repaid: 'Repay', hvc: 'HVC', training: 'Training', glcalls: 'Calls', duka: 'Duka' };
  var TABS = [['overview', 'Regions'], ['priorities', 'RM priorities'], ['accept', 'Accept priorities'], ['cascade', 'Cascade'], ['review', 'Scorecards'], ['trend', 'Week on week'], ['team', 'Zone team'], ['week', 'TA week'], ['data', 'Data spec']];

  /* ---------- helpers ---------- */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(id) { return document.getElementById(id); }
  function region() { return DATA.byId[S.region]; }
  var ROLES = [['dir', 'Director'], ['rm', 'Regional Manager'], ['ac', 'Area Coordinator'], ['zs', 'Zone Supervisor'], ['ta', 'Tupande Agent'], ['da', 'Duka Assistant']];
  function isDA(p) { return WP.ownedByDA(p.metric); }
  function sArea() { var a = S.sArea && DATA.byId[S.sArea]; return a && a.regionId === S.region && a.zones ? a : region().areas[0]; }
  function sZone() { if (S.role === 'da') return DATA.byId[sDa().zoneId]; var z = S.sZone && DATA.byId[S.sZone]; return z && z.regionId === S.region && z.tas ? z : allZones(region())[0]; }
  function sTa() {
    var t = S.sTa && DATA.byId[S.sTa]; if (t && t.regionId === S.region && !t.role && t.zoneId) return t;
    var d = null; region().areas.forEach(function (a) { a.zones.forEach(function (z) { z.tas.forEach(function (x) { if (x.name === 'Doreen Achieng') d = x; }); }); });
    return d || tasIn(allZones(region()))[0];
  }
  function scopeZones() { return S.role === 'ac' ? sArea().zones : S.role === 'zs' || S.role === 'da' ? [sZone()] : S.role === 'ta' ? [DATA.byId[sTa().zoneId]] : allZones(region()); }
  function copyOf(o) { var c = {}; for (var k in o) c[k] = o[k]; return c; }
  function sreg() {
    var reg = region(); if (S.role === 'rm') return reg;
    var o = copyOf(reg), a = copyOf(S.role === 'ac' ? sArea() : S.role === 'ta' ? DATA.byId[sTa().areaId] : DATA.byId[sZone().areaId]);
    if (S.role === 'zs' || S.role === 'da') a.zones = [sZone()];
    if (S.role === 'ta') { var zc = copyOf(DATA.byId[sTa().zoneId]); zc.tas = [sTa()]; a.zones = [zc]; }
    o.areas = [a]; return o;
  }
  function sres(res) {
    res = res || comp(S.region); if (S.role === 'rm') return res;
    var rows = scopeIds().map(function (id) { return res.byTA[id]; });
    var o = copyOf(res); o.rows = rows; return o;
  }
  function scopeIds() { if (S.role === 'ta') return [sTa().id]; var o = []; scopeZones().forEach(function (z) { z.tas.forEach(function (t) { o.push(t.id); }); }); return o; }
  function scopeUnit() {
    var reg = region();
    if (S.role === 'ac') { var a = sArea(); return { level: 'Area', name: a.name, sub: 'AC ' + a.ac, id: a.id }; }
    if (S.role === 'zs') { var z = sZone(); return { level: 'Zone', name: z.name, sub: 'ZS ' + z.zs, id: z.id }; }
    if (S.role === 'ta') { var t = sTa(); return { level: 'Territory', name: t.territory, sub: 'TA ' + t.name, id: t.id }; }
    return { level: 'Region', name: reg.name, sub: 'RM ' + reg.rm, id: reg.id };
  }
  var ROLE_TABS = { dir: ['home', 'priorities', 'learn', 'data'], rm: ['home', 'priorities', 'team', 'summary', 'visits', 'engine', 'learn', 'overview', 'cascade', 'review', 'trend', 'week', 'data'], ac: ['home', 'priorities', 'team', 'summary', 'visits', 'engine', 'learn', 'cascade', 'review', 'trend', 'week', 'data'], zs: ['home', 'priorities', 'team', 'summary', 'visits', 'engine', 'learn', 'cascade', 'review', 'trend', 'week', 'data'], ta: ['home', 'priorities', 'review', 'trend', 'data'], da: ['home', 'priorities', 'data'] };
  var MAIN_TABS = ['home', 'priorities', 'team'];
  var TAB_GROUPS = [['Plan', ['overview', 'priorities', 'accept']], ['Track', ['summary', 'visits', 'learn', 'cascade', 'review', 'trend']], ['Act', ['team', 'week']], ['Reference', ['data']]];
  function tabLabel(id) {
    return { home: S.role === 'ta' || S.role === 'da' ? 'My week' : 'Home', priorities: S.role === 'dir' ? 'Goals' : 'Priorities', team: S.role === 'zs' ? 'Flags to resolve' : 'Flags',
      engine: 'The engine at work', learn: 'Engine learning', summary: 'Daily summary', visits: 'Visit reports', overview: 'All regions', cascade: 'Detailed table', review: 'Scorecards', trend: 'Week on week', week: S.role === 'ta' ? 'Change my plan' : 'A territory’s full plan', data: 'How it works' }[id] || id;
  }
  var PICON = {
    enrolment: '<circle cx="9" cy="8.5" r="2.6"/><circle cx="15.5" cy="9.5" r="2.1"/><path d="M4.5 18c.6-3 2.4-4.6 4.5-4.6s3.9 1.6 4.5 4.6M13.6 14.2c.6-.4 1.2-.6 1.9-.6 1.8 0 3.2 1.4 3.7 4.4"/>',
    repayment: '<ellipse cx="12" cy="7.5" rx="5.5" ry="2.2"/><path d="M6.5 7.5v4.2c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2V7.5M6.5 11.7v4.3c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2v-4.3"/>',
    hvc: '<path d="M12 19.5V10.5M12 13c-3.8 0-5.6-2.2-5.8-5.4 3.4 0 5.6 1.6 5.8 5.4zM12 11c.2-3.4 2.3-5.3 5.8-5.3-.2 3.3-2.1 5.3-5.8 5.3zM7.5 19.5h9"/>',
    extension: '<path d="M4.5 6.5c2.6-.8 5.1-.5 7.5 1v11c-2.4-1.5-4.9-1.8-7.5-1zM19.5 6.5c-2.6-.8-5.1-.5-7.5 1v11c2.4-1.5 4.9-1.8 7.5-1z"/>',
    trees: '<path d="M8 19.5v-5M8 14.5c-2.6 0-4-1.7-4-4 0-2.6 1.8-4.6 4-4.6s4 2 4 4.6c0 2.3-1.4 4-4 4zM14 15.5c0-2 1.4-3.5 3.2-3.5 1.6 0 2.8 1.2 2.8 2.8 0 2.4-2 4.7-5 4.7h-1zM17.5 12V10.4l1.2-.9M15 19.5l-.5 1.5M18 19.2l.6 1.6"/>',
    aggregation: '<path d="M8 6.5c0-1 1.8-2 4-2s4 1 4 2M8 6.5c-2.4 2-3.5 5-3.5 7.5 0 3.4 3.4 5.5 7.5 5.5s7.5-2.1 7.5-5.5c0-2.5-1.1-5.5-3.5-7.5M8 6.5h8M10 12.5h4"/>',
    compliance: '<path d="M12 4l6.5 2.5v5c0 4-2.8 7-6.5 8.5-3.7-1.5-6.5-4.5-6.5-8.5v-5zM9 12l2.2 2.2L15.2 10"/>',
    duka: '<path d="M4.5 9.5l1.3-4h12.4l1.3 4M4.5 9.5c0 1.3 1 2.2 2.5 2.2s2.5-.9 2.5-2.2c0 1.3 1 2.2 2.5 2.2s2.5-.9 2.5-2.2c0 1.3 1 2.2 2.5 2.2s2.5-.9 2.5-2.2M6 11.6v7.4h12v-7.4M10 19v-4h4v4"/>'
  };
  var MICON = {
    tms: '<rect x="6" y="4.5" width="12" height="15" rx="2"/><path d="M9.5 4.5v1.8h5V4.5M9 12.5l2 2 4-4"/>',
    invvar: '<path d="M12 5v14M7.5 19h9M5 8h14M5 8l-2.2 5c.4 1.2 1.3 1.8 2.2 1.8s1.8-.6 2.2-1.8L5 8zM19 8l-2.2 5c.4 1.2 1.3 1.8 2.2 1.8s1.8-.6 2.2-1.8L19 8z"/>',
    expiry: '<circle cx="12" cy="13" r="6.5"/><path d="M12 9.5V13l2.5 1.6M10 3.5h4"/>',
    dsales: '<path d="M4.5 9.5h15l-1.4 9H5.9zM8.5 9.5l3.5-5 3.5 5M12 12.5v3.5M10.5 14.2h3"/>'
  };
  /* line icons for headers: one weight, round caps, like the brandbook's illustrations */
  var UIC = {
    trophy: '<path d="M8 4.5h8v4.2a4 4 0 0 1-8 0z"/><path d="M8 6.2H5.2a2.6 2.6 0 0 0 3.2 3.6M16 6.2h2.8a2.6 2.6 0 0 1-3.2 3.6M12 12.7v3.3M9 19.5h6M10 16h4v3.5h-4z"/>',
    msg: '<path d="M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H10l-4 3v-3H5A1.5 1.5 0 0 1 3.5 15V8A1.5 1.5 0 0 1 5 6.5z"/><path d="M7.5 10.5h9M7.5 13h6"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6"/>',
    target: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="0.8"/>',
    pin: '<path d="M12 20s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="10" r="2.2"/>',
    shop: '<path d="M4.5 9.5l1.3-4h12.4l1.3 4M4.5 9.5c0 1.3 1 2.2 2.5 2.2s2.5-.9 2.5-2.2c0 1.3 1 2.2 2.5 2.2s2.5-.9 2.5-2.2c0 1.3 1 2.2 2.5 2.2s2.5-.9 2.5-2.2M6 11.6v7.4h12v-7.4M10 19v-4h4v4"/>',
    calendar: '<rect x="4.5" y="6" width="15" height="13.5" rx="2"/><path d="M4.5 10h15M9 4v4M15 4v4M8 13.5h2M14 13.5h2M8 16.5h2"/>',
    check: '<circle cx="12" cy="12" r="7.5"/><path d="M8.6 12.2l2.3 2.3 4.5-4.6"/>',
    chart: '<path d="M5 19.5h14M7.5 16v-4M12 16V8M16.5 16v-6.5"/>',
    trend: '<path d="M4.5 16.5l4.5-4.5 3.5 3 7-7M14.5 8h5v5"/>',
    table: '<rect x="4.5" y="5.5" width="15" height="13" rx="1.5"/><path d="M4.5 9.5h15M4.5 13.5h15M10 9.5v9"/>',
    info: '<circle cx="12" cy="12" r="7.5"/><path d="M12 11v5M12 8h.01"/>',
    globe: '<circle cx="12" cy="12" r="7.5"/><path d="M4.5 12h15M12 4.5c2.2 2.2 3.2 4.7 3.2 7.5s-1 5.3-3.2 7.5c-2.2-2.2-3.2-4.7-3.2-7.5s1-5.3 3.2-7.5z"/>',
    home: '<path d="M4.5 11L12 4.5l7.5 6.5M6.5 9.5v9.5h11V9.5M10 19v-5h4v5"/>',
    week: '<path d="M5 6.5h14M5 12h14M5 17.5h9"/><circle cx="18" cy="17.5" r="1.3"/>',
    leafy: '<path d="M6 19c.4-6.6 4.2-11 12-12.5-.6 7.6-5 11.8-12 12.5zM6 19l7.5-7.5"/>',
    people: '<circle cx="9" cy="8.5" r="2.6"/><circle cx="15.5" cy="9.5" r="2.1"/><path d="M4.5 18c.6-3 2.4-4.6 4.5-4.6s3.9 1.6 4.5 4.6M13.6 14.2c.6-.4 1.2-.6 1.9-.6 1.8 0 3.2 1.4 3.7 4.4"/>'
  };
  /* the Tupande Farm Planner (same repo, Vercel). On that site link relatively; everywhere else, absolute. */
  var FARM_URL = 'https://asili-listen.vercel.app/planner/';
  /* the planner lives on the asili-listen site; link relatively only when Work Planning is served from that same site */
  function farmUrl() { try { if (location.hostname === 'asili-listen.vercel.app') return '/planner/'; } catch (e) { /* no location */ } return FARM_URL; }
  function farmLink(text) { return '<a class="farmlink" href="' + farmUrl() + '" target="_blank" rel="noopener">' + uic('leafy') + '<span>' + esc(text) + '</span><span class="ext" aria-hidden="true">↗</span><span class="sr"> (opens in a new tab)</span></a>'; }
  function farmCard(lead) {
    return '<aside class="farmcard"><span class="fc-ic">' + uic('leafy') + '</span><div class="fc-b"><span class="fc-ey">Enrolment tool</span><h3>Tupande Farm Planner</h3><p>' + esc(lead) + '</p></div>' +
      '<a class="btn solid" href="' + farmUrl() + '" target="_blank" rel="noopener">Open the Farm Planner <span aria-hidden="true">↗</span><span class="sr"> (opens in a new tab)</span></a></aside>';
  }
  function uic(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + UIC[k] + '</svg>'; }
  function secHead(icon, title, sub, count) {
    return '<header class="sh2"><span class="sh-ic">' + uic(icon) + '</span><div class="sh-t"><h2>' + title + (count != null ? ' <span class="sh-n num">' + count + '</span>' : '') + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div></header>';
  }
  function pIcon(x) { var metric = typeof x === 'object' ? x.metric : x, k = typeof x === 'object' ? WP.pillarOfP(x) : WP.pillarOf(x), svg = (k === WP.pillarOf(metric) && MICON[metric]) || PICON[k]; return '<span class="pico pi-' + k + '" title="' + esc(WP.PILLARS[k].label) + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + svg + '</svg></span>'; }
  function pTag(x) { var k = typeof x === 'object' ? WP.pillarOfP(x) : WP.pillarOf(x); return '<span class="ptag pt-' + k + '">' + esc(WP.PILLARS[k].short) + '</span>'; }
  function trendUnit() {
    var u = S.tu && DATA.byId[S.tu] && DATA.byId[S.tu].regionId === S.region ? DATA.byId[S.tu] : null;
    if (u && S.role === 'ac') { if ((u.zones ? u.id : u.areaId) !== sArea().id) u = null; }
    if (S.role === 'ta') return sTa();
    if (u && S.role === 'zs') { if ((u.tas ? u.id : (u.zones ? null : u.zoneId)) !== sZone().id) u = null; }
    if (!u && S.role === 'ac') u = sArea();
    if (!u && S.role === 'zs') u = sZone();
    return u;
  }
  /* the week calendar: 0 closed (no data held), 1 last week with results (the live data), 2 this week, 3+ upcoming */
  /* the planning calendar: every week from 2 Nov 2026 to the end of 2027, Monday to Saturday: [from, to, label, Monday ISO, ISO week, year] */
  var WEEKS = (function () {
    var o = [], m0 = Date.UTC(2026, 10, 2), MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    function dm(t) { var d = new Date(t); return d.getUTCDate() + ' ' + MS[d.getUTCMonth()]; }
    function isoWk(t) { var d = new Date(t + 3 * 864e5), y = d.getUTCFullYear(), j4 = Date.UTC(y, 0, 4), w1 = j4 - ((new Date(j4).getUTCDay() + 6) % 7) * 864e5; return [1 + Math.round((t - w1) / 6048e5), y]; }
    for (var i = 0; m0 + i * 6048e5 <= Date.UTC(2027, 11, 27); i++) {
      var t = m0 + i * 6048e5, iw = isoWk(t);
      o.push([dm(t), dm(t + 5 * 864e5), i === 0 ? 'week before last' : i === 1 ? 'last week' : i === 2 ? 'this week' : i === 3 ? 'next week' : 'in ' + (i - 2) + ' weeks', new Date(t).toISOString().slice(0, 10), iw[0], iw[1]]);
    }
    return o;
  })();
  function wkKey(i) { return S.region + '|' + (i == null ? S.wk : i); }
  function planWeek(i) { return (i == null ? S.wk : i) >= 2; }
  function wkStarted(i) { return !!S.wkPrios[wkKey(i)]; }
  function wkStatus(i) {
    if (i === 0) return 'Closed'; if (i === 1) return 'Results';
    return S.wkPub[wkKey(i)] ? 'Published' : wkStarted(i) ? 'Draft' : 'Not started';
  }
  function wkLabel(i) { return WEEKS[i][0] + ' – ' + WEEKS[i][1]; }
  /* the set a planning week starts from: the latest earlier week that has one, else last week's live set */
  function prevSets(i) {
    for (var j = i - 1; j >= 2; j--) if (S.wkPrios[wkKey(j)]) return [S.wkPrios[wkKey(j)], S.wkDprios[wkKey(j)], WEEKS[j][0]];
    return [S.prios[S.region], S.dprios[S.region], WEEKS[1][0]];
  }
  function dpriosWk() {
    if (S.wk === 1) return S.dprios[S.region];
    if (S.wk === 0) return WP.defaultDukaPriorities(S.region);
    return S.wkDprios[wkKey()] || prevSets(S.wk)[1];
  }
  function prios() {
    if (S.wk === 1) return S.prios[S.region];
    var k = wkKey();
    if (S.wk === 0) return S.wkPrios[k] || (S.wkPrios[k] = WP.defaultPriorities(S.region));
    return S.wkPrios[k] || prevSets(S.wk)[0];
  }
  function pById(id, list) { id = String(id).replace(/:stretch$/, ''); var l = list || prios(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return l[0]; }
  function pIndex(id) { var l = prios(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return i; return 0; }

  var cache = {};
  /* S04: hours per TA this week already taken by fixed duties (training, meetings, travel) */
  function fixedH(regId) { return +(S.fixedHrs[regId || S.region] || 0); }
  /* admin setting: minutes of movement counted for each place a TA visits in a day */
  function moveMin(regId) { var v = S.moveMin[regId || S.region]; return v == null ? 30 : +v; }
  /* how a target set above the TA is split down: S.splits[region][pid][unitId] = {childId: amount}, set by the RM, AC or ZS */
  function splits(regId) { return S.splits[regId || S.region] || {}; }
  function comp(regId) {
    var zw = zoneWeights(regId), dzw = zoneWeights(regId, 'duka'), key = regId + '|' + S.day + '|' + JSON.stringify(S.prios[regId]) + '|' + JSON.stringify(S.dprios[regId]) + '|' + JSON.stringify(zw) + '|' + JSON.stringify(dzw) + '|' + fixedH(regId) + '|' + moveMin(regId) + '|' + mustSig(regId) + '|' + JSON.stringify(splits(regId));
    if (!cache[key]) { var k = Object.keys(cache); if (k.length > 40) cache = {}; cache[key] = WP.computeRegion(DATA.byId[regId], S.prios[regId], S.day, { zoneWeights: zw, duka: S.dprios[regId], dukaZoneWeights: dzw, fixedHours: fixedH(regId), travelH: moveMin(regId) / 60, busy: busyMap(regId), splits: splits(regId) }); }
    return cache[key];
  }

  function num(metric, x, signed) {
    var m = M[metric], a = Math.abs(x), s;
    if (m.unit === 'KES') s = a >= 1e9 ? (a / 1e9).toFixed(2) + 'bn' : a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : Math.round(a / 1000) + 'k';
    else if (metric === 'groups') s = a.toFixed(1);
    else s = String(Math.round(a));
    var zero = (m.unit === 'KES' ? (a < 500) : metric === 'groups' ? (a < 0.05) : (a < 0.5));
    if (zero) return signed ? '0' : s;
    var pre = x < 0 ? '−' : (signed ? '+' : '');
    return pre + s;
  }
  function unitOf(metric) { return M[metric].unit === 'KES' ? 'KES' : M[metric].unit; }
  function withUnit(metric, x, signed) { return M[metric].unit === 'KES' ? (x < 0 ? '−' : (signed ? '+' : '')) + 'KES ' + num(metric, Math.abs(x)) : num(metric, x, signed) + ' ' + M[metric].unit; }
  function dl(p) { return DAYS[p.deadline] + (p.metric === 'glcalls' && p.deadline === 2 ? ' 11am' : ''); }
  function numEach(metric, n) { return M[metric].unit === 'KES' ? 'KES ' + Number(n).toLocaleString('en-GB') : n + ' ' + M[metric].unit; }
  function wholeUnit(p) { return M[p.metric].unit !== 'KES' && !WP.ownedByDA(p.metric); }
  function minText(p) { return p.norm && wholeUnit(p) ? ', at least ' + p.norm + ' a day' : ''; }
  var LV_WORD = { ta: 'TA', zone: 'zone', area: 'area', region: 'region' };
  function lvOf(p) { return WP.levelOf(p); }
  /* "by Saturday of week 2 (this is week 1 of 2)" for a priority over more than a week */
  function byText(p) { var W = WP.weeksOf(p); return 'by ' + dl(p) + (W > 1 ? ' of week ' + W + ' (a ' + W + '-week priority; this is week ' + WP.wkNoOf(p) + ')' : ''); }
  function targetText(p) {
    var k = WP.kindOf(p), md = WP.modeOf(p), m = M[p.metric], lv = lvOf(p);
    if (k === 'rule') return (md === 'pct' ? (p.target >= 100 ? 'every' : p.target + '% of each') : p.target + ' each,') + ' group not contacted for ' + (p.days || 30) + ' days or more, by ' + dl(p) + minText(p);
    var who = lv === 'ta' || lv === 'zone' && md === 'pct' && k === 'season' && !p.level ? '' : lv === 'region' ? ' for the region in total' : ' for each ' + LV_WORD[lv];
    if (k === 'rate') return p.target + '% of the amount due repaid' + who + ' ' + byText(p);
    if (k === 'season' || k === 'share') return p.target + '% ' + WP.BASES[m.of].label + who + ' ' + byText(p) + minText(p);
    return numEach(p.metric, p.target) + (who || ' each') + ' ' + byText(p) + minText(p);
  }
  /* what a percentage comes to for an average person, so the RM sees the number behind it */
  function avgNeed(p) {
    var ppl = [], r = region();
    r.areas.forEach(function (a) { a.zones.forEach(function (z) { (WP.ownedByDA(p.metric) ? z.das : z.tas).forEach(function (t) { ppl.push(t); }); }); });
    return ppl.length ? sum(ppl, function (t) { return WP.calcTA(t, p, -1).need; }) / ppl.length : 0;
  }
  function amtRound(metric, a) { return M[metric].unit === 'KES' ? 'KES ' + (Math.round(a / 1000) * 1000).toLocaleString('en-GB') : (a < 10 ? a.toFixed(1) : Math.round(a)) + ' ' + M[metric].unit; }
  function plainRead(p) {
    var da = WP.ownedByDA(p.metric), lv = lvOf(p), W = WP.weeksOf(p);
    var s0 = (lv === 'ta' || (lv === 'zone' && !p.level) ? (da ? 'Each Duka Assistant' : 'Each TA') : lv === 'region' ? 'The region' : 'Each ' + LV_WORD[lv]) + ': ' + (WP.kindOf(p) === 'rule' ? 'reach ' : '') + targetText(p).replace(/ each( by|,)/, '$1').replace(/ for (each (zone|area)|the region in total)/, '') + '.';
    if (lv !== 'ta' && p.level) {
      var reg = region(), sp = WP.splitOf(reg, p, splits()), n = 0, tot = 0; reg.areas.forEach(function (a) { a.zones.forEach(function (z) { z.tas.forEach(function (t) { n++; tot += sp.ta[t.id] || 0; }); }); });
      var of = M[p.metric].of;
      s0 += ' The engine splits it to ' + (lv === 'region' ? 'areas, zones' : lv === 'area' ? 'zones' : '') + (lv === 'zone' ? 'TAs' : ' and TAs') + ' by ' + (of ? 'each one’s share of ' + WP.BASES[of].short : 'equal parts, since this measure has no data set behind it') + '; ' + (lv === 'region' ? 'the RM, ACs and ZSs' : lv === 'area' ? 'ACs and ZSs' : 'ZSs') + ' can change the split for their team. An average TA’s part is about ' + amtRound(p.metric, Math.max(0, tot / Math.max(1, n) - (WP.kindOf(p) === 'season' ? avgA0(p) : 0))) + '.';
      s0 += ' Surplus counts: a TA ahead of their part lowers what the others in the ' + LV_WORD[lv] + ' are asked.';
    } else if (WP.modeOf(p) === 'pct') { var a = avgNeed(p); s0 += ' For an average ' + (da ? 'Duka Assistant' : 'TA') + ' that is about ' + amtRound(p.metric, a) + ' to do' + (W > 1 ? ' over the ' + W + ' weeks' : ' this week') + '.'; }
    if (W > 1) s0 += ' Each week’s job is to reach the pace line by Saturday.';
    s0 += WP.typeOf(p) === 'floor' ? ' A floor: more is welcome, so spare time can go to it once the target is planned.' : ' A finish: once met, its time goes to other work.';
    return s0;
  }
  function avgA0(p) { var n = 0, t = 0; region().areas.forEach(function (a) { a.zones.forEach(function (z) { z.tas.forEach(function (x) { n++; t += x.A0[p.metric] || 0; }); }); }); return n ? t / n : 0; }
  /* The note is free text; warn when it names a % or a day the fields do not use. */
  var DAY_WORDS = [['monday', 'mon'], ['tuesday', 'tue', 'tues'], ['wednesday', 'wed'], ['thursday', 'thu', 'thur', 'thurs'], ['friday', 'fri'], ['saturday', 'sat']];
  function noteCheck(p) {
    var t = String(p.text || '').toLowerCase(), out = [];
    if (WP.modeOf(p) === 'pct') {
      var pc = (t.match(/\d+(?:\.\d+)?\s*%/g) || []).map(function (x) { return parseFloat(x); });
      if (pc.length && pc.indexOf(Number(p.target)) < 0) out.push('Your note says ' + pc[0] + '%, the target is ' + p.target + '%.');
    }
    var re = /\b(?:by|before|until|till|on)\s+(?:end of\s+|the end of\s+)?([a-z]+)/g, mm, days = [];
    while ((mm = re.exec(t))) DAY_WORDS.forEach(function (w, d) { if (w.indexOf(mm[1]) >= 0 && days.indexOf(d) < 0) days.push(d); });
    if (days.length && days.indexOf(p.deadline) < 0) out.push('Your note says ' + DAYS_LONG[days[0]] + ', the deadline is ' + DAYS_LONG[p.deadline] + '.');
    return out;
  }
  function noteWarnHTML(p) { var w = noteCheck(p); return w.length ? '<b>Check your note.</b> ' + esc(w.join(' ')) + ' Staff will read the note, the plan follows the fields.' : ''; }
  function readAs(p) { return WP.PILLARS[WP.pillarOfP(p)].label + ' pillar · ' + M[p.metric].label + ' · ' + targetText(p); }
  var ST = { done: ['Target met', 'c-done'], ahead: ['Ahead', 'c-ahead'], on: ['On track', 'c-on'], slip: ['Slipping', 'c-slip'], behind: ['Behind', 'c-behind'], critical: ['Well behind', 'c-crit'] };
  function chip(st) { return '<span class="chip ' + ST[st][1] + '">' + ST[st][0] + '</span>'; }
  function fcls(st) { return st === 'critical' ? 'f-crit' : 'f-' + st; }
  function dist(distance, need, status) {
    var r = need > 0 ? Math.max(-1, Math.min(1, distance / need)) : 0;
    var cls = r < 0 ? 's-' + (status === 'critical' ? 'crit' : status) : '';
    return '<span class="dist" aria-hidden="true"><span class="neg ' + cls + '" style="width:' + (r < 0 ? -r * 100 : 0) + '%"></span><span class="pos" style="width:' + (r > 0 ? r * 100 : 0) + '%"></span></span>';
  }
  function statusBar(counts, n) {
    var order = ['done', 'ahead', 'on', 'slip', 'behind', 'critical'], h = '<div class="stack" role="img" aria-label="Status of ' + n + ' TAs">';
    order.forEach(function (k) { if (counts[k]) h += '<i class="' + fcls(k) + '" style="flex:' + counts[k] + '"></i>'; });
    return h + '</div>';
  }
  function zoneRows(res, zone) { return zone.tas.map(function (t) { return res.byTA[t.id]; }); }
  function avgScore(rows) { return sum(rows, function (r) { return r.score; }) / rows.length; }
  function allZones(reg) { var z = []; reg.areas.forEach(function (a) { a.zones.forEach(function (x) { z.push(x); }); }); return z; }
  function statusFromScore(s) { return s >= 95 ? 'on' : s >= 82 ? 'slip' : s >= 60 ? 'behind' : 'critical'; }
  function countStatus(rows) { var c = { done: 0, ahead: 0, on: 0, slip: 0, behind: 0, critical: 0 }; rows.forEach(function (r) { c[r.status]++; }); return c; }
  function lowestZone(res, reg) { var best = null, bs = 1e9; allZones(reg).forEach(function (z) { var s = avgScore(zoneRows(res, z)); if (s < bs) { bs = s; best = z; } }); return best; }

  function prios0(id) { return S.prios[id]; }
  function ensure() {
    var reg = region(), l = prios(), res = comp(S.region);
    if (!S.prio || !l.some(function (p) { return p.id === S.prio; })) S.prio = l[0].id;
    S.sArea = sArea().id; S.sZone = sZone().id; S.sTa = sTa().id;
    var zs = scopeZones();
    if (!S.zone || !zs.some(function (z) { return z.id === S.zone; })) {
      var best = null, bs = 1e9; zs.forEach(function (z) { var sc = avgScore(zoneRows(res, z)); if (sc < bs) { bs = sc; best = z; } }); S.zone = best.id;
    }
    var ids = scopeIds();
    if (S.role === 'ta') S.ta = S.sTa;
    if (!S.ta || ids.indexOf(S.ta) < 0 || DATA.byId[S.ta].zoneId !== S.zone && S.role !== 'rm' && S.role !== 'ac') {
      var d = null;
      DATA.tas.forEach(function (t) { if (t.name === 'Doreen Achieng' && ids.indexOf(t.id) >= 0) d = t; });
      if (d) S.ta = d.id;
      else { var rows = zoneRows(res, DATA.byId[S.zone]).slice().sort(function (a, b) { return a.score - b.score; }); S.ta = rows[0].ta.id; }
    }
    S.accRole = S.role; S.accArea = sArea().id;
    if (ROLE_TABS[S.role].indexOf(S.tab) < 0) S.tab = 'home';
    S.sDa = sDa().id;
  }

  /* ---------- plan approval workflow ---------- */
  var PLAN_LABEL = { proposed: ['Recommended', 'c-on'], active: ['Active', 'c-done'], pending: ['Waiting for ZS', 'c-slip'], returned: ['Returned', 'c-behind'] };
  function fmtH(h) { return (Math.round(h * 100) / 100).toFixed(2).replace(/\.?0+$/, ''); }
  function rowOf(taId) { var c = comp(DATA.byId[taId].regionId); return c.byTA[taId] || c.byDA[taId]; }
  function setOf(id) { return DATA.byId[id].role === 'DA' ? dprios(DATA.byId[id].regionId) : S.prios[DATA.byId[id].regionId]; }
  function planKey(taId) {
    var l = setOf(taId);
    return taId + '|' + S.day + '|' + JSON.stringify(l.map(function (p) { return [p.id, p.metric, p.target, p.deadline, p.weight, p.norm, WP.modeOf(p), p.days]; })) + '|' + JSON.stringify(zoneWeights(DATA.byId[taId].regionId, DATA.byId[taId].role === 'DA' ? 'duka' : null)[DATA.byId[taId].zoneId] || null);
  }
  function peekPlan(taId) { return S.plans[planKey(taId)] || null; }
  function getPlan(taId) {
    var k = planKey(taId);
    if (!S.plans[k]) S.plans[k] = { key: k, taId: taId, status: 'proposed', days: null, prev: null, reason: '', comment: '', log: [] };
    return S.plans[k];
  }
  function cloneDays(days) {
    return days.map(function (d) {
      return { i: d.i, label: d.label, date: d.date, cap: d.cap, blocks: d.blocks.map(function (b) { S.uid++; var c = {}; Object.keys(b).forEach(function (k) { c[k] = b[k]; }); c.bid = 'b' + S.uid; c.rec = b.hours; c.edited = false; return c; }) };
    });
  }
  function dayHours(d) { return sum(d.blocks, function (b) { return b.hours; }); }
  function hoursOf(days, pid) { return sum(days, function (d) { return sum(d.blocks.filter(function (b) { return b.pid === pid; }), function (b) { return b.hours; }); }); }
  function daysSig(days) { return days.map(function (d) { return d.blocks.map(function (b) { return b.pid + ':' + b.hours; }).sort().join(','); }).join('|'); }
  function effDays(plan, row) { return plan.days || row.plan.days; }
  function findBlock(plan, bid) { for (var i = 0; i < plan.days.length; i++) for (var j = 0; j < plan.days[i].blocks.length; j++) if (plan.days[i].blocks[j].bid === bid) return { day: plan.days[i], block: plan.days[i].blocks[j], j: j }; return null; }
  function unitsOf(days, pid) { return sum(days, function (d) { return sum(d.blocks.filter(function (b) { return b.pid === pid; }), function (b) { return b.units || 0; }); }); }
  function impactOf(row, days) {
    var l = S.prios[row.ta.regionId], rows = [], flags = [], cov = 0, recCov = 0;
    row.plan.items.forEach(function (it) {
      var rec = unitsOf(row.plan.days, it.pid), now = unitsOf(days, it.pid), need = it.met ? 0 : it.needUnits, nowH = hoursOf(days, it.pid);
      var c = need > 1e-9 ? Math.min(1, now / need) : 1, rc = need > 1e-9 ? Math.min(1, rec / need) : 1;
      cov += it.weight * c; recCov += it.weight * rc;
      rows.push({ it: it, rec: rec, now: now, need: need, cover: c, recCover: rc });
      var lack = Math.max(0, need - now), tiny = M[it.p.metric].unit === 'KES' ? 1000 : 0.5;
      if (need > 1e-9 && lack >= tiny) flags.push({ level: 'warn', text: it.p.title + ': ' + amt(it.p.metric, now) + ' planned against ' + amt(it.p.metric, need) + ' still owed (' + Math.round(Math.min(1, now / need) * 100) + '% covered, ' + fmtH(nowH) + ' h). About ' + amt(it.p.metric, lack) + ' would not get done' + (it.overdue ? ', and its deadline has already passed' : '') + '.' });
    });
    var used = sum(days, dayHours), cap = sum(days, function (d) { return d.cap; });
    var ag = sum(days, function (d) { return sum(d.blocks.filter(function (b) { return b.pid === 'ageing'; }), function (b) { return b.hours; }); });
    if (cap - used > 1.0) flags.push({ level: 'info', text: fmtH(cap - used) + ' h of the week are not planned.' });
    return { rows: rows, flags: flags, cov: cov, recCov: recCov, used: used, cap: cap };
  }
  function impactHTML(row, days, compact) {
    var im = impactOf(row, days), h = '';
    h += '<table><thead><tr><th>Priority</th><th class="r">Recommended</th><th class="r">Your plan</th><th class="r">Needs</th><th>Covers the need</th></tr></thead><tbody>';
    im.rows.forEach(function (x) {
      var st = x.need <= 0.05 ? 'done' : x.cover >= 0.99 ? 'ahead' : x.cover >= 0.8 ? 'slip' : 'behind';
      h += '<tr><td>' + esc(x.it.p.title) + '</td><td class="r n">' + fmtH(x.rec) + ' h</td><td class="r n"><b>' + fmtH(x.now) + ' h</b></td><td class="r n">' + fmtH(x.need) + ' h</td><td><span class="chip ' + ST[st][1] + '">' + (x.need <= 0.05 ? 'Nothing needed' : Math.round(x.cover * 100) + '%') + '</span></td></tr>';
    });
    h += '</tbody></table><p class="sub" style="margin-top:8px">Weighted coverage of the RM’s targets: recommended <b>' + Math.round(im.recCov) + '</b>, your plan <b>' + Math.round(im.cov) + '</b> out of 100.</p>';
    if (im.flags.length) h += '<ul class="flags">' + im.flags.map(function (f) { return '<li class="' + f.level + '">' + esc(f.text) + '</li>'; }).join('') + '</ul>';
    else h += '<p class="sub" style="margin-top:6px">No flags. The plan covers what the targets need.</p>';
    return h;
  }
  function pendingIn(reg, zoneId) {
    var out = [];
    Object.keys(S.plans).forEach(function (k) {
      var p = S.plans[k]; if (p.status !== 'pending') return;
      var t = DATA.byId[p.taId]; if (!t || t.regionId !== reg || planKey(p.taId) !== p.key) return;
      if (zoneId && t.zoneId !== zoneId) return;
      out.push(p);
    });
    return out;
  }

  /* ---------- views ---------- */
  function viewOverview() {
    var h = '<p class="sub" style="margin-bottom:14px">Each region’s RM sets about three weighted priorities. The cards show what was set, and how far the region’s TAs are from it as of the end of <b>' + DAYS[S.day] + '</b>.</p><div class="rcards">';
    var allRows = [], zoneList = [];
    DATA.regions.forEach(function (reg) {
      var res = comp(reg.id), l = S.prios[reg.id], rows = res.rows;
      rows.forEach(function (r) { allRows.push({ r: r, reg: reg }); });
      var avg = avgScore(rows), counts = countStatus(rows), wz = lowestZone(res, reg), wzs = avgScore(zoneRows(res, wz));
      allZones(reg).forEach(function (z) { zoneList.push({ z: z, reg: reg, s: avgScore(zoneRows(res, z)) }); });
      h += '<article class="panel rcard"><header><div><h3>' + esc(reg.name) + '</h3><p class="sub">Regional Manager: ' + esc(reg.rm) + '</p></div>' +
        '<div class="score">' + Math.round(avg) + '<small>Score vs pace</small></div></header><ul class="plist">';
      l.forEach(function (p) {
        h += '<li><span class="t">' + esc(p.title) + '</span><span class="w">' + p.weight + '%</span><span class="q">' + esc(targetText(p)) + '</span><span class="wbar"><i style="width:' + p.weight + '%"></i></span></li>';
      });
      h += '</ul><div>' + statusBar(counts, rows.length) + '<div class="legend" style="margin-top:6px">';
      ['ahead', 'on', 'slip', 'behind', 'critical'].forEach(function (k) { if (counts[k] || k === 'ahead') h += '<span>' + counts[k] + ' ' + ST[k][0].toLowerCase() + '</span>'; });
      h += '</div></div><p class="sub">Needs support first: <b>' + esc(wz.name) + '</b> (score ' + Math.round(wzs) + ')</p>' +
        '<p class="muted" style="font-size:12.5px">' + esc(reg.basis) + '</p>' +
        '<div><button class="btn solid small" data-act="goRegion" data-id="' + reg.id + '">Open cascade</button> <button class="btn small" data-act="goPrios" data-id="' + reg.id + '">Edit priorities</button></div></article>';
    });
    h += '</div>';
    zoneList.sort(function (a, b) { return a.s - b.s; });
    var stars = DATA.regions.map(function (reg) {
      var best = allRows.filter(function (x) { return x.reg.id === reg.id; }).sort(function (a, b) {
        var pa = prios0(reg.id), sa = sum(pa, function (p) { return a.r.calcs[p.id].need > 0 ? a.r.calcs[p.id].distance / a.r.calcs[p.id].need : 0; });
        var sb = sum(pa, function (p) { return b.r.calcs[p.id].need > 0 ? b.r.calcs[p.id].distance / b.r.calcs[p.id].need : 0; });
        return (b.r.score - a.r.score) || (sb - sa);
      })[0];
      return best;
    });
    h += '<div class="grid2 sec"><div class="panel"><h3>Celebrate this week</h3><p class="sub">The strongest TA in each region: highest score against pace, then furthest ahead of it.</p><table><tbody>';
    stars.forEach(function (x) {
      h += '<tr><td><button class="btn small" data-act="plan" data-id="' + x.r.ta.id + '">' + esc(x.r.ta.name) + '</button></td><td class="sub">' + esc(x.reg.name) + '</td><td class="r n"><b>' + Math.round(x.r.score) + '</b></td></tr>';
    });
    h += '</tbody></table></div><div class="panel"><h3>Zones to support first</h3><p class="sub">Lowest average score against pace.</p><table><tbody>';
    zoneList.slice(0, 5).forEach(function (x) {
      h += '<tr><td>' + esc(x.z.name) + '</td><td class="sub">' + esc(x.reg.name) + '</td><td class="r n"><b>' + Math.round(x.s) + '</b></td></tr>';
    });
    h += '</tbody></table></div></div>';
    h += '<p class="footer">Score vs pace is each TA\u2019s weighted progress against where the RM expects them to be today. 100 means on or ahead of the pace line on every priority. A TA is on pace from 95, slipping from 82, behind from 60 and critical below that. On each priority, distance from the pace line is compared with the week\u2019s requirement: 8% above is ahead, within 8% is on pace, then 25% and 50% below mark slipping, behind and critical.</p>';
    return h;
  }

  /* RM priorities editor */
  function pillarOpts(p) { var cur = WP.pillarOfP(p); return Object.keys(WP.PILLARS).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(WP.PILLARS[k].label) + '</option>'; }).join(''); }
  // measure options for the TA set: the chosen pillar's own measures first, then the rest
  function measureOpts(pil, cur) {
    var ks = Object.keys(M).filter(function (k) { return !WP.ownedByDA(k); });
    var own = ks.filter(function (k) { return WP.pillarOf(k) === pil; }), rest = ks.filter(function (k) { return WP.pillarOf(k) !== pil; });
    function o(k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(M[k].label) + '</option>'; }
    return (own.length ? '<optgroup label="' + esc(WP.PILLARS[pil].label) + ' measures">' + own.map(o).join('') + '</optgroup>' : '') +
      '<optgroup label="' + (own.length ? 'Other measures' : 'Measures') + '">' + rest.map(o).join('') + '</optgroup>';
  }
  function unitOpts(p, i) {
    var m = M[p.metric], md = WP.modeOf(p), num = m.kind === 'rule' ? 'groups each' : m.unit === 'KES' ? 'KES each' : m.unit + ' each';
    if (!m.of) return '<span class="pe-u">' + esc(num) + '</span>';
    return '<select id="md' + i + '" data-f="mode" data-i="' + i + '" aria-label="Count as a percentage or a number">' +
      '<option value="pct"' + (md === 'pct' ? ' selected' : '') + '>% ' + esc(WP.BASES[m.of].label) + '</option>' +
      '<option value="num"' + (md === 'num' ? ' selected' : '') + '>' + esc(num) + '</option></select>';
  }
  function addPil() { return S.addPillar || 'enrolment'; }
  function editorCard(p, i, n) {
    var m = M[p.metric], rule = m.kind === 'rule';
    var h = '<article class="panel edit pe" data-card="' + i + '">' +
      '<div class="pe-head">' + pIcon(p) + '<input class="pe-title" type="text" id="t' + i + '" data-f="title" data-i="' + i + '" value="' + esc(p.title) + '" aria-label="Priority name">' +
      '<div class="wt pe-w"><input type="range" id="r' + i + '" min="0" max="100" step="5" data-f="weight" data-i="' + i + '" value="' + p.weight + '" aria-label="Weight"><b class="num" id="wv' + i + '">' + p.weight + '%</b></div></div>';
    // the pillar comes first: it groups the measures offered below
    h += '<div class="pe-line"><span class="pe-k">Pillar</span><div class="pe-s"><select id="pl' + i + '" data-f="pillar" data-i="' + i + '" aria-label="Pillar" required>' + pillarOpts(p) + '</select>' +
      (WP.pillarOfP(p) !== WP.pillarOf(p.metric) ? '<span class="pe-hint">' + esc(M[p.metric].label) + ' usually sits under ' + esc(WP.PILLARS[WP.pillarOf(p.metric)].label) + '.</span>' : '') + '</div></div>';
    // the target as one sentence: what to count, how much (a percentage of a data set or a number each), by when
    h += '<div class="pe-line"><span class="pe-k">Target</span><div class="pe-s"><select id="m' + i + '" data-f="metric" data-i="' + i + '" aria-label="What to count">' + measureOpts(WP.pillarOfP(p), p.metric);
    h += '</select>' + (rule ? '<span>for</span><input type="number" class="pe-n" id="dy' + i + '" min="1" step="1" data-f="days" data-i="' + i + '" value="' + (p.days || 30) + '" aria-label="Days without contact"><span>days or more. Reach</span>' : '') +
      '<input type="number" class="pe-n' + (m.unit === 'KES' && WP.modeOf(p) === 'num' ? ' pe-kes' : '') + '" id="g' + i + '" min="0" step="1" data-f="target" data-i="' + i + '" value="' + p.target + '" aria-label="Target">' + unitOpts(p, i) +
      '<span>by</span><select id="d' + i + '" data-f="deadline" data-i="' + i + '" aria-label="Deadline">';
    [0, 1, 2, 3, 4, 5].forEach(function (d) { h += '<option value="' + d + '"' + (d === p.deadline ? ' selected' : '') + '>' + DAYS_LONG[d] + '</option>'; });
    h += '</select></div></div>';
    // who the target is set for, how long it runs, and whether more is welcome once it is met
    if (!rule) {
      var lv = WP.levelOf(p), W = WP.weeksOf(p), tp = WP.typeOf(p);
      h += '<div class="pe-line"><span class="pe-k">Set for</span><div class="pe-s"><select id="lv' + i + '" data-f="level" data-i="' + i + '" aria-label="Who the target is set for">' +
        [['ta', 'Each TA'], ['zone', 'Each zone'], ['area', 'Each area'], ['region', 'The whole region']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === lv ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
        '<span>over</span><select id="wk' + i + '" data-f="weeks" data-i="' + i + '" aria-label="How many weeks it runs">' + [1, 2, 3, 4].map(function (n) { return '<option value="' + n + '"' + (n === W ? ' selected' : '') + '>' + n + (n === 1 ? ' week' : ' weeks') + '</option>'; }).join('') + '</select>' +
        (W > 1 ? '<span>this is</span><select id="wn' + i + '" data-f="wkNo" data-i="' + i + '" aria-label="Which week of the period this is">' + Array.apply(null, Array(W)).map(function (x, n) { return '<option value="' + (n + 1) + '"' + (n + 1 === WP.wkNoOf(p) ? ' selected' : '') + '>week ' + (n + 1) + '</option>'; }).join('') + '</select>' : '') +
        '<select id="ty' + i + '" data-f="type" data-i="' + i + '" aria-label="Finish or floor">' +
        '<option value="finish"' + (tp === 'finish' ? ' selected' : '') + '>Finish: the target is the whole job</option><option value="floor"' + (tp === 'floor' ? ' selected' : '') + '>Floor: at least this, more is welcome</option></select>' +
        (lv !== 'ta' && p.level ? '<span class="pe-hint">Split down by the data. ' + (lv === 'region' ? 'You, the ACs and the ZSs' : lv === 'area' ? 'ACs and ZSs' : 'ZSs') + ' can change the split for their team on their Priorities page.</span>' : '') + '</div></div>';
    }
    if (p.metric === 'training') h += '<p class="note" style="margin:0">Is this a session the TAs attend? Then it has a date rather than a weight: <button class="btn small" data-act="toMust" data-i="' + i + '">Make it a must-do</button></p>';
    if (wholeUnit(p)) {
      var one = rule ? 'group' : m.unit.replace(/s$/, ''), many = rule ? 'groups' : m.unit;
      h += '<div class="pe-line"><span class="pe-k">Daily minimum</span><div class="pe-s"><select id="n' + i + '" data-f="norm" data-i="' + i + '" aria-label="Daily minimum">';
      [0, 1, 2, 3, 4, 5, 6, 8, 10].forEach(function (v) { h += '<option value="' + v + '"' + (v === (p.norm || 0) ? ' selected' : '') + '>' + (v ? 'At least ' + v + ' ' + (v === 1 ? one : many) + ' a day' : 'None') + '</option>'; });
      h += '</select>' + (p.norm ? '<span class="pe-hint">Each TA’s plan puts at least this many on every day until the target is met.</span>' : '') + '</div></div>';
    }
    if (VISIT_Q[p.metric]) {
      var rc = vcfg()[p.metric].mode;
      h += '<div class="pe-line"><span class="pe-k">Visit report</span><div class="pe-s"><select id="vr' + i + '" data-f="visit" data-i="' + i + '" aria-label="Visit report">' +
        [['', 'Region setting: ' + MODE_WORD[rc].toLowerCase()], ['required', 'Required here'], ['optional', 'Optional here'], ['off', 'Not needed here']].map(function (o) { return '<option value="' + o[0] + '"' + ((p.visit || '') === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div></div>';
    }
    h += '<div class="readas" id="ra' + i + '">' + esc(plainRead(p)) + '</div>' +
      '<details class="pe-more"' + (S.openMore === 'data-how|' + i ? ' open' : '') + '><summary>Note to staff, how-to lines' + (n > 1 ? ', remove' : '') + '</summary>' +
      '<label class="field"><span>Note to staff</span><textarea rows="2" id="x' + i + '" data-f="text" data-i="' + i + '" aria-describedby="xh' + i + '">' + esc(p.text) + '</textarea><small class="hint" id="xh' + i + '">Staff read this word for word. The engine doesn’t read it.</small></label>' +
      howEditHTML(p.how, 'data-how', i) + '<div class="pe-row2">' +
      (n > 1 ? '<button class="btn small" data-act="remove" data-i="' + i + '">Remove priority</button>' : '') + '</div></details>' +
      '<div class="notewarn" id="nw' + i + '" role="status">' + noteWarnHTML(p) + '</div></article>';
    return h;
  }

  function panelHTML() {
    var reg = region(), l = prios(), wc = WP.weekCheck(reg, l, fixedH(), moveMin() / 60, splits()), nc = WP.normCheck(reg, l, splits());
    var total = sum(l, function (p) { return p.weight; });
    var h = '<div class="wc">';
    wc.items.forEach(function (it, i) {
      var p = l[i], st, fit, det, typ = M[p.metric].hrs, u = it.needUnits;
      if (it.owner === 'DA') { h += '<div class="wcrow"><div class="wchead"><b>' + esc(p.title) + '</b><span class="num">' + p.weight + '%</span></div><div><span class="chip c-on">Carried by Duka Assistants</span> <span class="sub">no TA hours are budgeted for it</span></div></div>'; return; }
      if (it.short > 0.05) { st = 'behind'; fit = 'Cut'; det = 'the week is too short: the weights leave about ' + fmtH(Math.round(it.short * 4) / 4) + ' h of it undone'; }
      else if (it.needH < 0.05) { st = 'ahead'; fit = 'Nothing owed'; det = 'met already, so its time goes to other work'; }
      else { st = 'on'; fit = 'Fits'; det = 'gets the hours its work needs'; }
      var tper = M[p.metric].unit === 'KES' ? fmtH(typ * 10000) + ' h per KES 10,000' : fmtH(typ) + ' h';
      h += '<div class="wcrow"><div class="wchead"><b>' + esc(p.title) + '</b><span class="num">' + p.weight + '%</span></div>' +
        '<div class="wcnums"><span>Owed <b class="num">' + esc(amt(p.metric, u)) + '</b></span><span>Needs <b class="num">' + fmtH(Math.round(it.needH * 4) / 4) + ' h</b></span><span>Planned <b class="num">' + fmtH(Math.round(it.alloc * 4) / 4) + ' h</b></span></div>' +
        '<div><span class="chip ' + ST[st][1] + '">' + fit + '</span> <span class="sub">' + esc(det) + ' (typical pace ' + tper + ')</span></div></div>';
    });
    h += '</div><p class="sub" style="margin-top:8px">Average TA: ' + fmtH(wc.hours) + ' working hours for the priorities this week, after ' + (fixedH() ? fixedH() + ' h of fixed duties and ' : '') + 'about ' + fmtH(wc.travel) + ' h of travel. At a typical pace the priorities need <b>' + wc.totalNeed.toFixed(1) + ' h</b> in total' +
      (wc.totalNeed > wc.hours + 0.05 ? ', which is <b>' + (wc.totalNeed - wc.hours).toFixed(1) + ' h more than a week holds</b>. The weights decide what is cut. Lower a target, or spread it over more weeks.' : ', leaving about <b>' + (wc.hours - wc.totalNeed).toFixed(1) + ' h</b> free.' + (wc.hours - wc.totalNeed >= 2 ? ' There is room for another priority.' : '')) + '</p>';
    nc.forEach(function (n) {
      var p = pById(n.pid), bad = n.ratio > 1.5 || n.ratio < 0.67;
      h += '<p class="note ' + (bad ? 'warn' : '') + '" style="margin-top:8px">Daily minimum for “' + esc(p.title) + '”: ' + n.norm + ' a day up to ' + DAYS_LONG[p.deadline] + ' comes to ' + n.implied + ' ' + unitOf(p.metric) + ', and the target needs about ' + n.needUnits.toFixed(1) + ' per TA. ' +
        (bad ? (n.ratio >= 1 ? 'The minimum asks for ' + n.ratio.toFixed(1) + ' times what the target needs' : 'The minimum is well under what the target needs') + '. Change one of them before publishing.' : 'The minimum and the target agree.') + '</p>';
    });
    h += '<input type="hidden" id="wtTot" value="' + total + '">';
    return h;
  }

  function totalHTML() {
    var t = sum(prios(), function (p) { return p.weight; });
    return '<span class="total ' + (t === 100 ? 'good' : 'bad') + '">Weights total ' + t + '%' + (t === 100 ? '' : ' (must be 100)') + '</span>';
  }

  /* S01/S04: what stops a week being published. Blockers can never be published; overload and contradictory
     norms can, but only with a recorded exception that says how the gap will be closed. */
  function setsSig() { return JSON.stringify([prios(), dpriosWk(), fixedH()]); }
  function publishCheck() {
    var l = prios(), dl = dpriosWk(), block = [], needExc = [];
    var ttot = sum(l, function (p) { return p.weight; }), dtot = sum(dl, function (p) { return p.weight; });
    if (ttot !== 100) block.push('TA weights total ' + ttot + '%. They must total 100.');
    if (dl.length && dtot !== 100) block.push('Duka weights total ' + dtot + '%. They must total 100.');
    var nopil = l.concat(dl).filter(function (p) { return !p.pillar || !WP.PILLARS[p.pillar]; }).length;
    if (nopil) block.push(nopil + ' priorit' + (nopil === 1 ? 'y has' : 'ies have') + ' no pillar.');
    var wc = WP.weekCheck(region(), l, fixedH(), moveMin() / 60, splits());
    if (wc.totalNeed > wc.hours + 0.05) needExc.push('The TA priorities need ' + wc.totalNeed.toFixed(1) + ' h against ' + fmtH(wc.hours) + ' h available: ' + (wc.totalNeed - wc.hours).toFixed(1) + ' h short. Reweighting cannot create that time.');
    WP.normCheck(region(), l, splits()).forEach(function (n) { if (n.ratio > 1.5 || n.ratio < 0.67) needExc.push('The daily minimum for “' + pById(n.pid).title + '” (' + n.implied + ' by the deadline) does not match the target (about ' + n.needUnits.toFixed(1) + ' per TA).'); });
    return { block: block, needExc: needExc };
  }
  function pubBannerHTML() {
    var k = wkKey(), pub = !!S.wkPub[k], snap = S.wkPubSnap[k], chk = publishCheck(), exc = S.wkExc[k] || '';
    var changed = pub && snap && snap.sig !== setsSig();
    var ver = snap ? snap.v : 0;
    var chipT = !pub ? 'Draft' : changed ? 'Changed since publishing' : 'Published' + (ver > 1 ? ' · version ' + ver : '');
    var msg = !pub ? 'Not visible to the team yet.' : changed ? 'The team still sees version ' + ver + '. Republish to send your changes; staff then accept their plans again.' : 'Sent to ACs, ZSs, TAs and Duka Assistants for the week of ' + wkLabel(S.wk) + '.';
    var h = '<div class="banner ' + (pub && !changed ? 'active' : 'pending') + '" style="margin-top:12px"><div class="bhead"><span class="chip ' + (pub && !changed ? 'c-done' : 'c-slip') + '">' + chipT + '</span><span class="sub">' + esc(msg) + '</span></div><div class="bact">' +
      (pub && !changed ? '<button class="btn small" data-act="unpublish">Unpublish</button>' : '<button class="btn solid small" data-act="publish"' + (chk.block.length || (chk.needExc.length && !exc.trim()) ? ' disabled' : '') + '>' + (pub ? 'Republish' : 'Publish to the team') + '</button>') + '</div></div>';
    if (chk.block.length) h += '<ul class="flags">' + chk.block.map(function (t) { return '<li>' + esc(t) + ' Publishing is blocked until this is fixed.</li>'; }).join('') + '</ul>';
    if (chk.needExc.length) {
      h += '<div class="panel" style="margin-top:10px;border-left:4px solid var(--s-behind)"><h3>This week does not fit</h3><ul class="flags">' + chk.needExc.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
        '<p class="sub" style="margin:8px 0 6px">Fix the targets or norms, or record why you are publishing anyway and how the gap will be closed (extra staff, a later deadline, a lower target next week). The team sees this note.</p>' +
        '<label class="sr" for="excNote">Exception</label><textarea id="excNote" rows="2" placeholder="For example: 2 relief TAs join Coast on Wednesday; the rest of the enrolment gap moves to next week.">' + esc(exc) + '</textarea></div>';
    }
    if (snap && snap.log && snap.log.length) h += '<p class="sub" style="margin-top:6px"><b>Versions:</b> ' + snap.log.map(esc).join(' · ') + '</p>';
    return h;
  }
  function viewPriorities() {
    var reg = region(), l = prios();
    var ro = S.wk === 0 || S.role !== 'rm', pub = !!S.wkPub[wkKey()];
    var banner = S.wk === 1 ? '' : S.wk === 0 ? '<div class="banner active" style="margin-top:12px"><div class="bhead"><span class="chip c-done">Closed</span><span class="sub">Published and closed. Read only.</span></div></div>' :
      '<div id="pubBanner">' + pubBannerHTML() + '</div>';
    if (S.role !== 'rm') banner = '<div class="banner active" style="margin-top:12px"><div class="bhead"><span class="chip c-on">Set by the RM</span><span class="sub">' + (S.role === 'ta' ? 'Read only for you. Your plan is on My week: mark each task done, or flag it if it cannot be done.' : S.role === 'da' ? 'Read only for you. Your duka plan is on My week.' : 'Read only for you. Accept them or change the time split for your ' + (S.role === 'ac' ? 'area' : 'zone') + ' above.') + '</span></div>' + (S.role === 'ta' || S.role === 'da' ? '<div class="bact"><button class="btn small solid" data-tab="home">My week</button></div>' : '') + '</div>';
    var h = '<div class="top-row"><h2 style="font-size:20px">Priorities set by ' + esc(reg.rm) + ' for the week of ' + WEEKS[S.wk][0] + ' ' + WEEKS[S.wk][5] + '</h2>' + banner + fixedHrsHTML() + visitCfgHTML() +
      '<p class="sub" style="margin-top:4px">' + (S.role === 'rm' ? 'Each priority is one sentence: what to count, how much, and by when. Its weight sets its share of the score and of each TA\u2019s hours.' : 'These are the priorities your RM published. Each has a pillar, a target, a deadline and a weight. The right-hand column says what is asked of each level.') + '</p></div>' +
      '<fieldset' + (ro ? ' disabled' : '') + ' style="border:0;padding:0;margin:0;min-width:0"><div class="split sec"><div style="display:flex;flex-direction:column;gap:14px" id="editors">';
    l.forEach(function (p, i) { h += editorCard(p, i, l.length); });
    h += '<div class="panel" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center"><span id="totalBox">' + totalHTML() + '</span>' +
      '<button class="btn small" data-act="balance">Balance to 100</button>' +
      '<span style="flex:1"></span><button class="btn small" data-act="reset">Reset region</button><div class="pe-add"><span>Add a priority under</span><label class="field" style="flex-direction:row;align-items:center;gap:8px"><span class="sr-only">Pillar</span><select id="addPillar" aria-label="Pillar for the new priority">' +
      Object.keys(WP.PILLARS).filter(function (k) { return k !== 'duka'; }).map(function (k) { return '<option value="' + k + '"' + (k === addPil() ? ' selected' : '') + '>' + esc(WP.PILLARS[k].label) + '</option>'; }).join('') +
      '</select></label><label class="field" style="flex-direction:row;align-items:center;gap:8px"><span>measuring</span><select id="addMetric" aria-label="Measure for the new priority">' + measureOpts(addPil(), '');
    h += '</select></label><button class="btn small" data-act="add"' + (l.length >= 5 ? ' disabled' : '') + '>Add</button>' + (l.length >= 5 ? '<span class="pe-hint">Five priorities at most.</span>' : '') + '</div></div></div>';
    h += '<div style="display:flex;flex-direction:column;gap:14px">' + (S.role === 'rm' || S.role === 'ta' ? forYouHTML(reg, l) : '<div class="panel"><h3>Will it fit in a TA’s week?</h3>' + fitHTML() + '</div>') + '</div></div></fieldset>';
    return h;
  }

  /* the right-hand column of Priorities, written for whoever is viewing: the RM sees whether the week fits a TA's
     hours and what each level is asked; everyone else sees their own part, their own numbers and their own time. */
  function fitHTML() { return '<p class="sub" style="margin-bottom:10px">Each priority gets the hours its work still needs at a TA’s usual pace, after travel. Only when the week is too short do the weights decide what is cut. Weights always set the score.</p><div id="wcPanel">' + panelHTML() + '</div>'; }
  function forYouHTML(reg, l) {
    var role = S.role, K = role.toUpperCase(), live = S.wk === 1;
    var fit = fitHTML();
    if (role === 'rm') {
      var h = '<div class="panel"><h3>Will it fit in your TAs’ week?</h3>' + fit + '</div><div class="panel"><h3>What you are asking each level to do</h3><div style="margin-top:10px;display:flex;flex-direction:column;gap:12px">';
      l.forEach(function (p) {
        h += '<div><b>' + esc(p.title) + '</b><ul class="brief" style="margin-top:4px"><li><b>AC</b><span>' + esc(p.aud.AC || 'Monitor progress.') + '</span></li><li><b>ZS</b><span>' + esc(p.aud.ZS || 'Support your TAs.') + '</span></li>' + (isDA(p) ? '<li><b>DA</b><span>' + esc(p.aud.DA || 'Check your dukas.') + '</span></li>' : '<li><b>TA</b><span>' + esc(p.aud.TA || 'Deliver your share.') + '</span></li>') + '</ul></div>';
      });
      var al = reg.also;
      return h + '</div>' + ((al.AC && al.AC.length) || (al.ZS && al.ZS.length) ? '<p class="sub" style="margin-top:12px"><b>Also this week.</b> AC: ' + esc((al.AC || []).join(' ')) + ' ZS: ' + esc((al.ZS || []).join(' ')) + '</p>' : '') + '</div>';
    }
    if (role === 'ta' || role === 'da') {
      var me = role === 'ta' ? sTa() : sDa(), r = role === 'ta' ? comp(S.region).byTA[me.id] : comp(S.region).byDA[me.id], set = role === 'ta' ? l : dprios();
      var t = '<div class="panel"><h3>What this means for your week</h3><p class="sub" style="margin-bottom:10px">' + esc(unitName(me)) + (role === 'ta' ? ', ' + esc(me.name) : '') + '. What you do, how much is still yours to do, and the time your plan gives it.</p><div class="wc">';
      set.forEach(function (p) {
        if (role === 'ta' && isDA(p)) return;
        var it = (r.plan.items || []).filter(function (x) { return x.pid === p.id; })[0], v = live ? prioScore(me, p) : null, left = owedOf(me, p);
        t += '<div class="wcrow"><div class="wchead"><b>' + esc(p.title) + '</b><span class="num">' + p.weight + '%</span></div>' +
          '<p class="sub"><b>You:</b> ' + esc(p.aud[K] || 'Deliver your share.') + '</p>' +
          '<div class="wcnums"><span>' + (left > 0.5 ? 'Still to do <b class="num">' + esc(amt(p.metric, left)) + '</b> by ' + DAYS[p.deadline] : '<b>Nothing left to do</b>') + '</span><span>Your plan gives it <b class="num">' + fmtH(it ? it.alloc : 0) + ' h</b></span></div>' +
          (v != null ? '<div>' + stateLine(v) + ' <span class="sub">score ' + Math.round(v) + '</span></div>' : '') + '</div>';
      });
      var used = sum(r.plan.items || [], function (x) { return x.alloc || 0; });
      return t + '</div><p class="sub" style="margin-top:8px">Your recommended plan uses <b>' + fmtH(used) + ' h</b> on these priorities. The day-by-day plan is on My week.</p><div class="bact" style="margin-top:10px"><button class="btn small solid" data-tab="home">Open My week</button></div></div>';
    }
    var unit = role === 'ac' ? sArea() : sZone(), below = role === 'ac' ? unit.zones : unit.tas, word = role === 'ac' ? 'zone' : 'territory';
    var m = '<div class="panel"><h3>What this means for you</h3><p class="sub" style="margin-bottom:10px">Your part in ' + esc(unit.name) + ' on each priority, where the ' + (role === 'ac' ? 'area' : 'zone') + ' stands and which ' + word + ' needs you most.</p><div class="wc">';
    l.concat(dprios()).forEach(function (p) {
      var v = live ? prioScore(unit, p) : null, owed = live ? owedOf(unit, p) : 0, rows = isDA(p) && role === 'zs' ? unit.das : below, low = null, lv = 1e9;
      if (live) rows.forEach(function (c) { var x = prioScore(c, p); if (x != null && x < lv) { lv = x; low = c; } });
      m += '<div class="wcrow"><div class="wchead"><b>' + esc(p.title) + '</b><span class="num">' + (isDA(p) ? 'Duka · ' : '') + p.weight + '%</span></div>' +
        '<p class="sub"><b>You:</b> ' + esc(p.aud[K] || 'Monitor progress.') + '</p>' +
        (v != null ? '<div>' + stateLine(v) + ' <span class="sub">score ' + Math.round(v) + (owed > 0.5 ? ', ' + esc(amt(p.metric, owed)) + ' still owed by ' + DAYS[p.deadline] : '') + '</span></div>' : '') +
        (low && lv < 95 ? '<p class="sub">Most behind: <b>' + esc(unitName(low)) + '</b> (' + esc(personOf(low)) + ') at ' + Math.round(lv) + '.</p>' : '') + '</div>';
    });
    return m + '</div><p class="sub" style="margin-top:8px">Whether the week fits a TA’s hours is under “Each priority in full”.</p></div>';
  }

  function refreshLive() {
    var p = $('wcPanel'); if (p) p.innerHTML = panelHTML();
    var t = $('totalBox'); if (t) t.innerHTML = totalHTML();
    var pb = $('pubBanner'); if (pb && document.activeElement && document.activeElement.id !== 'excNote') pb.innerHTML = pubBannerHTML();
    prios().forEach(function (pr, i) { var ra = $('ra' + i); if (ra) ra.textContent = plainRead(pr); var nw = $('nw' + i); if (nw) nw.innerHTML = noteWarnHTML(pr); var w = $('wv' + i); if (w) w.textContent = pr.weight + '%'; });
  }

  /* cascade */
  function briefLines(reg, res, p) {
    var zs = allZones(reg).map(function (z) { var a = WP.aggregate(zoneRows(res, z), p); return { z: z, a: a, r: a.need > 0 ? a.distance / a.need : 0 }; });
    zs.sort(function (x, y) { return x.r - y.r; });
    var worst = zs.slice(0, 2).filter(function (x) { return x.r < -0.05; });
    var ag = WP.aggregate(res.rows, p), m = M[p.metric];
    var out = [];
    if (worst.length) out.push(['AC', 'Support ' + worst.map(function (x) { return esc(x.z.name) + ' (' + withUnit(p.metric, x.a.distance, true) + ' against pace)'; }).join(' and ') + ' first. ' + esc(p.aud.AC || '')]);
    else out.push(['AC', 'Every zone is at or near pace on this priority. ' + esc(p.aud.AC || '')]);
    var wz = zs[0].z, zrows = (isDA(p) ? (res.dRows || []).filter(function (r) { return r.zone.id === wz.id; }) : zoneRows(res, wz)).filter(function (r) { return r.calcs[p.id].ask > 0; }).sort(function (a, b) { return b.calcs[p.id].ask - a.calcs[p.id].ask; });
    var tot = sum(zrows, function (r) { return r.calcs[p.id].ask; });
    if (zrows.length && tot > 0) {
      var top = zrows.slice(0, 3), share = sum(top, function (r) { return r.calcs[p.id].ask; }) / tot * 100;
      out.push(['ZS', 'In ' + esc(wz.name) + ', ' + top.length + (isDA(p) ? ' Duka Assistants carry ' : ' TAs carry ') + Math.round(share) + '% of the ' + withUnit(p.metric, tot) + ' still to deliver: ' + top.map(function (r) { return esc(r.ta.name) + ' (' + num(p.metric, r.calcs[p.id].ask) + ')'; }).join(', ') + '. ' + esc(p.aud.ZS || '')]);
    } else out.push(['ZS', 'Nothing extra is assigned in ' + esc(wz.name) + '. ' + esc(p.aud.ZS || '')]);
    if (isDA(p)) out.push(['DA', 'Duka Assistants carry this priority, not TAs. It is not part of a TA’s score or time plan.']);
    else out.push(['TA', esc(p.aud.TA || 'Deliver your share.') + ' Each TA’s number and plan are on the TA week tab.']);
    return out;
  }

  function valsFromCalc(c) {
    return { need: c.need, expected: c.expected, gain: c.gain, distance: c.distance, ask: c.ask, status: c.status, curPct: c.S ? (c.A0 + c.gain) / c.S * 100 : null };
  }
  function line(kind, id, label, v, p, extra) {
    var open = extra && extra.open, tog = extra && extra.toggle;
    var ind = kind === 'lv-reg' ? '' : kind === 'lv-area' ? 'ind1' : kind === 'lv-zone' ? 'ind2' : 'ind3';
    var c1 = tog ? '<button class="tog" data-act="toggle" data-id="' + id + '" aria-expanded="' + !!open + '" aria-label="' + (open ? 'Collapse ' : 'Expand ') + esc(label) + '">' + (open ? '▾' : '▸') + '</button>' : '<span style="display:inline-block;width:22px"></span>';
    var sub = v.curPct != null ? '<small>standing ' + v.curPct.toFixed(1) + '%</small>' : '';
    var act = extra && extra.plan ? ' <button class="btn small" data-act="plan" data-id="' + extra.plan + '">Plan</button>' : '';
    var showAsk = M[p.metric].kind === 'season' || true;
    return '<tr class="' + kind + '"><td class="' + ind + '"><span class="lbl">' + c1 + esc(label) + '</span>' + act + '</td>' +
      '<td class="r n">' + num(p.metric, v.need) + '</td><td class="r n">' + num(p.metric, v.expected) + '</td><td class="r n twolines">' + num(p.metric, v.gain) + sub + '</td>' +
      '<td class="n"><span class="dist-wrap">' + dist(v.distance, v.need, v.status) + '<span>' + num(p.metric, v.distance, true) + '</span></span></td>' +
      '<td class="r n">' + (showAsk ? num(p.metric, v.ask) : '') + '</td><td>' + chip(v.status) + '</td><td>' + (extra && extra.fo ? tbarHTML(extra.fo) + '<div class="muted tsn">' + esc(shiftText(extra.fo)) + '</div>' : '') + '</td></tr>';
  }
  function isOpen(id, def) { return S.open[id] === undefined ? def : S.open[id]; }

  function viewCascade() {
    var reg = sreg(), res = sres(), l = prios(), p = pById(S.prio), m = M[p.metric], su = scopeUnit();
    var ag = WP.aggregate(res.rows, p);
    var h = '<div class="pills" role="group" aria-label="Priority">';
    l.forEach(function (q) { h += '<button class="pill" data-act="prio" data-id="' + q.id + '" aria-pressed="' + (q.id === p.id) + '">' + esc(q.title) + '<small>' + q.weight + '%</small></button>'; });
    h += '</div><div class="panel" style="margin-top:14px"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><span class="sub">' + esc(readAs(p)) + '</span></div><p class="quote">“' + esc(p.text) + '” <span class="sub">— ' + esc(reg.rm) + '</span></p>' +
      '<ul class="brief">';
    briefLines(reg, res, p).forEach(function (b) { h += '<li><b>' + b[0] + '</b><span>' + b[1] + '</span></li>'; });
    h += '</ul></div><div class="tiles">';
    var standing = ag.curPct != null ? ag.curPct.toFixed(1) + '%' : (num(p.metric, ag.gain / ag.n) + ' per TA');
    var tsub = ag.curPct != null ? 'target ' + p.target + '% · pace line ' + ag.expPct.toFixed(1) + '%' : 'target ' + p.target + ' each · expected ' + num(p.metric, ag.expected / ag.n);
    var weekTarget = ag.curPct != null ? '' : '';
    h += '<div class="tile"><div class="k">' + su.level + ' standing today</div><div class="v">' + (ag.curPct != null ? ag.curPct.toFixed(1) + '%' : num(p.metric, (ag.gain) / ag.n)) + '</div><div class="s">' + esc(tsub) + '</div></div>' +
      '<div class="tile"><div class="k">Distance from pace</div><div class="v">' + withUnit(p.metric, ag.distance, true) + '</div><div class="s">' + chip(ag.status) + '</div></div>' +
      '<div class="tile"><div class="k">Still to deliver by ' + esc(dl(p)) + '</div><div class="v">' + withUnit(p.metric, ag.ask) + '</div><div class="s">assigned to ' + (isDA(p) ? 'Duka Assistants who are behind' : 'TAs who are behind') + '</div></div>' +
      '<div class="tile"><div class="k">' + (isDA(p) ? 'Duka Assistants' : 'TAs') + ' behind or critical</div><div class="v">' + (ag.counts.behind + ag.counts.critical) + ' of ' + ag.n + '</div><div class="s">' + ag.counts.slip + ' more slipping</div></div></div>';
    var wl = l.filter(function (q) { return !isDA(q); });
    h += '<div class="panel" style="margin-bottom:14px"><div class="legend" style="margin-bottom:8px"><b>RM weights for TA time</b>' + wl.map(function (q) { var i = l.indexOf(q); return '<span><span class="sw pc' + Math.min(i, 4) + '"></span>' + esc(q.title) + ' ' + q.weight + '%</span>'; }).join('') + '</div><div class="tbar" role="img" aria-label="RM weights">' + wl.map(function (q) { return '<i class="pc' + Math.min(l.indexOf(q), 4) + '" style="flex:' + Math.max(q.weight, 0.01) + '"></i>'; }).join('') + '</div><p class="sub" style="margin-top:8px">The last column of the table below sets each unit’s planned time against these weights. Where a unit is ahead on one priority, its plan moves hours to the others, so the bar can differ from the RM’s split.' + (l.some(isDA) ? ' Duka is carried by Duka Assistants and takes no TA time.' : '') + '</p></div>';
    h += '<div class="panel"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:baseline"><h3>From ' + su.level.toLowerCase() + ' to TA</h3><span><button class="btn small" data-act="expandAll">Show every TA</button> <button class="btn small" data-act="collapseAll">Collapse to zones</button></span></div>' +
      '<p class="sub" style="margin-bottom:8px">Units: ' + esc(m.unit) + '. “RM expects” is the week’s requirement; “Still to deliver” is what each unit must add before the deadline.' +
      (WP.kindOf(p) === 'season' ? ' A zone’s gap is shared between the TAs who are behind, in proportion to the farmers and groups each can still reach. A zone that is ahead does not cover for one that is behind, so the totals above can exceed the region\u2019s net gap.' : WP.kindOf(p) === 'rate' ? ' Every unit carries the same rate, converted to KES to collect.' : ' Every person owes the same number.') + '</p><div class="scroll"><table><thead><tr><th>Unit</th><th class="r">RM expects</th><th class="r">Expected by now</th><th class="r">Done</th><th>Distance</th><th class="r">Still to deliver</th><th>Status</th><th style="min-width:170px">Where the time goes <span class="muted" style="text-transform:none;letter-spacing:0">(planned, rest of week)</span></th></tr></thead><tbody>';
    function zoneLine(z) {
      var zr = zoneRows(res, z), od = isOpen(z.id, S.role === 'zs');
      h += line('lv-zone', z.id, z.name + ' · ZS ' + z.zs, valsFromAgg(WP.aggregate(zr, p)), p, { toggle: true, open: od, fo: WP.focusOf(zr, l) });
      var kids = isDA(p) ? (res.dRows || []).filter(function (r) { return r.zone.id === z.id; }) : zr;
      if (od) kids.slice().sort(function (x, y) { return x.calcs[p.id].distance / (x.calcs[p.id].need || 1) - y.calcs[p.id].distance / (y.calcs[p.id].need || 1); }).forEach(function (r) {
        h += line('lv-ta', r.ta.id, r.ta.name + (r.isDA ? ' · Duka Assistant' : ''), valsFromCalc(r.calcs[p.id]), p, r.isDA ? {} : { plan: r.ta.id, fo: WP.focusOf([r], l) });
      });
    }
    function areaLine(a) {
      var arows = []; a.zones.forEach(function (z) { zoneRows(res, z).forEach(function (r) { arows.push(r); }); });
      h += line('lv-area', a.id, a.name + ' · AC ' + a.ac, valsFromAgg(WP.aggregate(arows, p)), p, { toggle: true, open: isOpen(a.id, true), fo: WP.focusOf(arows, l) });
      if (isOpen(a.id, true)) a.zones.forEach(zoneLine);
    }
    if (S.role === 'rm') {
      h += line('lv-reg', reg.id, reg.name, valsFromAgg(ag), p, { toggle: true, open: isOpen(reg.id, true), fo: WP.focusOf(res.rows, l) });
      if (isOpen(reg.id, true)) reg.areas.forEach(areaLine);
    } else if (S.role === 'ac') areaLine(reg.areas[0]);
    else zoneLine(reg.areas[0].zones[0]);
    h += '</tbody></table></div></div>';
    return h;
  }
  function valsFromAgg(a) { return { need: a.need, expected: a.expected, gain: a.gain, distance: a.distance, ask: a.ask, status: a.status, curPct: a.curPct != null ? a.curPct : null }; }

  /* zone team */
  function planChip(taId) {
    var p = peekPlan(taId);
    if (!p) return '<span class="muted">Not accepted yet</span>';
    if (p.status === 'proposed') return p.days ? '<span class="chip c-slip">Draft</span>' : '<span class="muted">Not accepted yet</span>';
    return '<span class="chip ' + PLAN_LABEL[p.status][1] + '">' + PLAN_LABEL[p.status][0] + '</span>';
  }
  function zoneButtons(all, except) {
    var seen = {}, out = [];
    all.forEach(function (p) { var zid = DATA.byId[p.taId].zoneId; if (zid === except || seen[zid]) return; seen[zid] = 1; out.push('<button class="btn small" data-act="zone" data-id="' + zid + '">' + esc(DATA.byId[zid].name) + '</button>'); });
    return out.join(' ');
  }
  function approvalsHTML(reg, z, res) {
    var list = pendingIn(reg.id, z.id), all = pendingIn(reg.id), others = all.length - list.length;
    var h = '<div class="panel sec"><h3>Plans waiting for your approval</h3><p class="sub" style="margin-bottom:8px">A TA or Duka Assistant who changes the recommended plan sends it to the ZS. It stays inactive until you approve it. You are seeing this as ' + esc(z.zs) + '.</p>';
    if (!list.length) h += '<p class="empty">Nothing is waiting in this zone.' + (others > 0 ? ' ' + others + ' plan' + (others > 1 ? 's are' : ' is') + ' waiting in other zones of this region: ' + zoneButtons(all, z.id) : ' When a TA edits a plan and sends it, it appears here.') + '</p>';
    list.forEach(function (p) {
      var row = rowOf(p.taId), im = impactOf(row, p.days), cut = im.rows.filter(function (x) { return x.now < x.rec - 0.05; }), more = im.rows.filter(function (x) { return x.now > x.rec + 0.05; });
      h += '<div class="appr"><div class="ahead"><b>' + esc(row.ta.name) + '</b><span class="muted">' + esc(row.isDA ? 'Duka Assistant' : 'Territory ' + row.ta.territory) + '</span>' + chip(row.status) + '</div>' +
        '<p><b>Reason:</b> ' + esc(p.reason) + '</p>' +
        '<p class="sub">' + (cut.length ? 'Less time on ' + cut.map(function (x) { return esc(x.it.p.title) + ' (' + fmtH(x.rec) + ' → ' + fmtH(x.now) + ' h)'; }).join(', ') + '. ' : '') + (more.length ? 'More time on ' + more.map(function (x) { return esc(x.it.p.title) + ' (' + fmtH(x.rec) + ' → ' + fmtH(x.now) + ' h)'; }).join(', ') + '. ' : '') + 'Coverage of the RM’s targets goes from ' + Math.round(im.recCov) + ' to ' + Math.round(im.cov) + '.</p>';
      if (im.flags.length) h += '<ul class="flags">' + im.flags.map(function (f) { return '<li class="' + f.level + '">' + esc(f.text) + '</li>'; }).join('') + '</ul>';
      h += '<div class="arow"><button class="btn solid small" data-act="approve" data-id="' + p.taId + '">Approve</button><label class="sr" for="cm' + p.taId + '">Comment</label><input type="text" id="cm' + p.taId + '" placeholder="Comment (needed to return it; shown to them either way)" data-cm="' + p.taId + '" value="' + esc(p.draftComment || '') + '"><button class="btn small" data-act="return" data-id="' + p.taId + '">Return</button><button class="btn small" data-act="plan" data-id="' + p.taId + '">Open plan</button></div>';
      if (S.err[p.taId]) h += '<p class="note warn" role="alert" style="margin-top:6px">' + esc(S.err[p.taId]) + '</p>';
      h += '</div>';
    });
    return h + '</div>';
  }

  function viewTeam() {
    var reg = sreg(), res = comp(S.region), l = prios(), z = DATA.byId[S.zone], area = DATA.byId[z.areaId], rows = zoneRows(res, z).slice().sort(function (a, b) { return a.score - b.score; });
    var h = '<div class="ctl" style="margin-bottom:14px"><label for="zoneSel" class="lab">Zone</label><select id="zoneSel">';
    reg.areas.forEach(function (a) {
      h += '<optgroup label="' + esc(a.name) + '">';
      a.zones.forEach(function (x) { h += '<option value="' + x.id + '"' + (x.id === z.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; });
      h += '</optgroup>';
    });
    h += '</select><span class="sub">ZS ' + esc(z.zs) + ' · AC ' + esc(area.ac) + '</span></div>';
    var zs = unitScore(rows.map(function (r) { return r.ta.id; }), S.day);
    h += '<div class="tiles"><div class="tile"><div class="k">Zone score vs pace</div><div class="v">' + Math.round(zs) + '</div><div class="s">' + chip(statusFromScore(zs)) + '</div></div>';
    l.slice(0, 3).forEach(function (p) {
      var a = WP.aggregate(rows, p);
      h += '<div class="tile"><div class="k">' + esc(p.title) + '</div><div class="v">' + withUnit(p.metric, a.distance, true) + '</div><div class="s">against pace · ' + withUnit(p.metric, a.ask) + ' still to deliver</div></div>';
    });
    h += '</div><div class="panel"><h3>Where the ZS spends the week</h3><ul class="brief" style="margin-top:8px">';
    var help = rows.filter(function (r) { return r.status === 'behind' || r.status === 'critical'; });
    h += '<li><b>Help</b><span>' + (help.length ? help.slice(0, 3).map(function (r) { return esc(r.ta.name); }).join(', ') + ' ' + (help.length > 1 ? 'are' : 'is') + ' furthest behind. Start with ' + esc(help[0].ta.name) + ', who is behind on ' + l.filter(function (p) { var s = help[0].calcs[p.id].status; return s === 'behind' || s === 'critical' || s === 'slip'; }).map(function (p) { return esc(p.title); }).join(', ') + '.' : 'Nobody is behind or critical. Check the slipping TAs on the next call.') + '</span></li>';
    l.forEach(function (p) {
      var src = isDA(p) ? (res.dRows || []).filter(function (r) { return r.zone.id === z.id; }) : rows;
      var asks = src.filter(function (r) { return r.calcs[p.id].ask > 0; }).sort(function (a, b) { return b.calcs[p.id].ask - a.calcs[p.id].ask; });
      var tot = sum(asks, function (r) { return r.calcs[p.id].ask; });
      h += '<li><b>' + esc(SHORT[p.metric]) + '</b><span>' + (tot > 0 ? withUnit(p.metric, tot) + ' still to deliver, carried by ' + asks.length + (isDA(p) ? ' Duka Assistants: ' : ' TAs: ') + asks.slice(0, 3).map(function (r) { return esc(r.ta.name) + ' (' + num(p.metric, r.calcs[p.id].ask) + ')'; }).join(', ') + '.' : 'Nothing left to assign. The zone has met its share.') + '</span></li>';
    });
    var star = rows.filter(function (r) { return r.status === 'ahead' || r.status === 'done'; });
    if (star.length) h += '<li><b>Thank</b><span>' + star.map(function (r) { return esc(r.ta.name); }).join(', ') + ' ' + (star.length > 1 ? 'are' : 'is') + ' ahead of pace on every priority. Say so on the next call.</span></li>';
    h += '</ul></div>';
    h += approvalsHTML(reg, z, res);
    h += '<div class="panel sec"><h3>TAs in this zone, furthest behind first</h3><div class="scroll"><table><thead><tr><th>TA</th>';
    l.forEach(function (p) { h += '<th>' + esc(p.title) + ' <span class="muted">' + p.weight + '%</span></th>'; });
    h += '<th class="r">Score</th><th>Status</th><th>Plan</th><th></th></tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr><td>' + esc(r.ta.name) + '<div class="muted" style="font-size:12px">' + esc(r.ta.territory) + '</div></td>';
      l.forEach(function (p) {
        var c = r.calcs[p.id];
        if (c.na) { h += '<td class="muted">Duka Assistants</td>'; return; }
        h += '<td class="n"><span class="dist-wrap">' + dist(c.distance, c.need, c.status) + '<span>' + num(p.metric, c.distance, true) + '</span></span></td>';
      });
      h += '<td class="r n"><b>' + Math.round(r.score) + '</b></td><td>' + chip(r.status) + '</td><td>' + planChip(r.ta.id) + '</td><td><button class="btn small" data-act="plan" data-id="' + r.ta.id + '">Plan</button></td></tr>';
    });
    h += '</tbody></table></div><p class="sub" style="margin-top:8px">Each bar shows the distance from the pace line in the priority’s own unit. Bars to the left are behind.</p></div>';
    return h;
  }

  /* TA week */
  function explain(r, p) {
    var c = r.calcs[p.id], m = M[p.metric], ta = r.ta, zone = r.zone, h = [];
    var ek = WP.kindOf(p);
    if (ek === 'share') {
      h.push('The RM wants ' + p.target + '% ' + WP.BASES[m.of].label + ' by ' + dl(p) + '. You have ' + c.S + ', so that is ' + c.need + ' ' + m.unit + ' this week.');
    } else if (ek === 'rule') {
      h.push('The rule flags ' + c.S + ' of your groups with no contact for ' + (p.days || 30) + ' days or more. The RM asks you to reach ' + c.need + ' of them by ' + dl(p) + '.');
    } else if (ek === 'season') {
      h.push('The RM wants ' + p.target + '% of the season target by ' + dl(p) + '. Your season target is ' + c.S + ' ' + m.unit + ', so that is ' + c.base.toFixed(1) + '.');
      h.push('You began the week on ' + c.A0 + ' (' + (c.A0 / c.S * 100).toFixed(1) + '%), so this week’s requirement is ' + c.need.toFixed(1) + '.');
    } else if (ek === 'rate') {
      h.push('The RM wants ' + p.target + '% repaid by ' + dl(p) + '. Your portfolio is KES ' + c.S.toLocaleString('en-US') + ' due, so that is KES ' + Math.round(c.base).toLocaleString('en-US') + ' repaid in total.');
      h.push('You began the week on KES ' + c.A0.toLocaleString('en-US') + ' (' + (c.A0 / c.S * 100).toFixed(1) + '%), so you need KES ' + Math.round(c.need).toLocaleString('en-US') + ' more this week.');
    } else {
      h.push('The RM wants ' + numEach(p.metric, p.target) + ' from every TA by ' + dl(p) + ', counted from the start of this week.');
    }
    h.push('The pace line expects ' + withUnit(p.metric, c.expected) + ' by the end of ' + DAYS[S.day] + '. You have done ' + withUnit(p.metric, c.gain) + '.');
    if (ek === 'season') {
      var za = comp(S.region).zoneAlloc[zone.id][p.id];
      if (c.ask > 0) h.push('Your zone still needs ' + withUnit(p.metric, za.gap) + ' to reach its combined target. That gap is shared between the TAs who are behind, in proportion to the ' + (p.metric === 'groups' ? 'groups' : p.metric === 'scoped' ? 'GLs' : 'farmers') + ' each can still reach. Your share is ' + (c.share * 100).toFixed(0) + '%, which is ' + withUnit(p.metric, c.ask) + '.');
      else if (c.remaining > 0) h.push('You are behind your own share, but the zone’s combined gap is already covered by the others, so nothing extra is assigned to you. Keep your daily pace.');
      else h.push('Your share is met. You are not asked for more.');
    } else {
      h.push(c.ask > 0 ? 'What is left is yours: ' + withUnit(p.metric, c.ask) + '. It is not shared because every ' + (ek === 'rate' ? 'portfolio carries the same rate' : 'TA owes the same number') + '.' : 'Your share is met.');
    }
    return h;
  }

  function viewWeek() {
    var reg = sreg(), res = comp(S.region), l = prios(), r = res.byTA[S.ta], ta = r.ta, z = r.zone, a = r.area, d = S.day;
    var h = '<div class="ctl"' + (S.role === 'ta' ? ' hidden' : '') + ' style="margin-bottom:14px"><label for="taSel" class="lab">TA</label><select id="taSel">';
    reg.areas.forEach(function (ar) { ar.zones.forEach(function (zn) {
      h += '<optgroup label="' + esc(zn.name) + '">';
      zn.tas.forEach(function (t) { h += '<option value="' + t.id + '"' + (t.id === ta.id ? ' selected' : '') + '>' + esc(t.name) + '</option>'; });
      h += '</optgroup>';
    }); });
    h += '</select></div><div class="panel" style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:center"><div><h2 style="font-size:22px">' + esc(ta.name) + '</h2><p class="sub">Tupande Agent · territory ' + esc(ta.territory) + ' · ' + esc(z.name) + ' · ZS ' + esc(z.zs) + ' · AC ' + esc(a.ac) + ' · RM ' + esc(reg.rm) + '</p></div>' +
      '<div style="text-align:right"><div class="score">' + Math.round(r.score) + '<small>Score vs pace as of ' + DAYS[d] + '</small></div><div style="margin-top:6px">' + chip(r.status) + '</div></div></div>';

    h += '<div class="sec"><h2>Where you stand against the RM’s expectation</h2><div class="grid3" style="margin-top:10px">';
    l.forEach(function (p) {
      if (isDA(p)) return;
      var c = r.calcs[p.id], m = M[p.metric];
      var pct = c.need > 0 ? c.progress * 100 : 100, tick = c.need > 0 ? c.pace * 100 : 100;
      h += '<article class="panel pcard"><div class="head"><b>' + esc(p.title) + '</b><span class="muted">' + (r.plan.items[pIndex(p.id)] ? r.plan.items[pIndex(p.id)].weight : p.weight) + '% of your time</span></div><div class="sub">' + esc(targetText(p)) + '</div>' +
        '<div class="prog"><div class="fill ' + fcls(c.status) + '" style="width:' + pct + '%"></div><div class="tick' + (tick > 88 ? ' end' : '') + '" style="left:' + Math.min(99, tick) + '%"></div></div>' +
        '<div class="head"><span class="big">' + num(p.metric, c.gain) + ' <span class="muted" style="font-size:14px;font-weight:400">of ' + num(p.metric, c.need) + ' ' + (m.unit === 'KES' ? 'KES' : m.unit) + '</span></span>' + chip(c.status) + '</div>' +
        '<div class="lines"><div>Expected by now<b>' + num(p.metric, c.expected) + '</b></div><div>Distance<b>' + num(p.metric, c.distance, true) + '</b></div><div>Assigned to finish<b>' + num(p.metric, c.ask) + '</b></div></div>' +
        '<details><summary>Why this number</summary>' + explain(r, p).map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</details></article>';
    });
    h += '</div>' + (l.some(isDA) ? '<p class="note" style="margin-top:10px"><b>Duka compliance</b> (' + l.filter(isDA).map(function (p) { return p.weight + '%'; }).join(', ') + ' of the RM’s weighting) is carried by the Duka Assistants in your zone: ' + z.das.map(function (o) { return esc(o.name); }).join(' and ') + '. It is not part of your score or your time plan.</p>' : '') + '</div>';

    h += '<div class="split sec"><div class="panel"><h3>Your time for the rest of the week</h3><p class="sub" style="margin-bottom:10px">' +
      (r.plan.Hrem > 0 ? r.plan.Hrem + ' productive hours remain. Each priority gets the hours its work still needs at your usual pace. When a day is too short, the weights decide the split, leaning to the nearest deadline. Spare time goes first to more sales or enrolment above target (floor priorities), then to groups nobody has contacted for six weeks.' : 'The week is over, so there is nothing left to plan.') + '</p>' +
      (r.localWeights ? '<p class="note" style="margin-bottom:10px">Your ' + (peekAcc(z.id) && peekAcc(z.id).status === 'active' && peekAcc(z.id).weights ? 'ZS' : 'AC') + ' changed the time split to <b>' + r.localWeights.join(' / ') + '</b> (the RM set ' + l.map(function (q) { return q.weight; }).join(' / ') + '), and it was approved. Your score is still measured against the RM’s weights.</p>' : '');
    if (r.plan.Hrem > 0) {
      h += '<div class="scroll"><table><thead><tr><th>Priority</th><th class="r">Weight</th><th class="r">Needs</th><th class="r">Planned</th><th class="r">Above target</th><th>Note</th></tr></thead><tbody>';
      r.plan.items.forEach(function (it) {
        if (it.daOwned) return;
        var note = it.met ? '<span class="chip c-done">Met</span>' :
          it.short > 0.05 ? '<span class="chip c-behind">About ' + num(it.p.metric, it.shortUnits) + ' ' + esc(unitOf(it.p.metric)) + ' will not fit</span>' : '<span class="chip c-ahead">Fits</span>';
        h += '<tr><td>' + esc(it.p.title) + ' <span class="muted">' + (it.type === 'floor' ? 'floor' : 'finish') + '</span></td><td class="r n">' + it.weight + '%</td><td class="r n">' + it.needH.toFixed(1) + ' h</td><td class="r n">' + it.alloc.toFixed(1) + ' h</td><td class="r n">' + (it.stretchH > 0 ? '+' + it.stretchH.toFixed(1) + ' h' : '–') + '</td><td>' + note + '</td></tr>';
      });
      h += '</tbody></table></div>' + (r.plan.ageHours > 0 ? '<p class="sub" style="margin-top:8px">' + r.plan.ageHours.toFixed(2).replace(/\.?0+$/, '') + ' h that no priority needs go to check-ins with groups left alone for six weeks or more.</p>' : '') +
        (r.plan.free > 0.2 ? '<p class="sub" style="margin-top:8px">' + r.plan.free.toFixed(1) + ' h are left free. The engine does not fill them with extra visits.</p>' : '');
    }
    h += '</div><div class="panel"><h3>The week so far</h3><p class="sub" style="margin-bottom:10px">Done each day. Empty days have not happened yet.</p>';
    l.forEach(function (p) {
      if (isDA(p)) return;
      var arr = ta.daily[p.metric];
      h += '<div style="margin-bottom:10px"><div style="font-weight:600;margin-bottom:4px">' + esc(p.title) + '</div><div class="mini"><span></span>' + DAYS.map(function (x) { return '<span class="h">' + x + '</span>'; }).join('') + '<span class="muted">Done</span>' +
        arr.map(function (v, i) { return i <= d ? '<span class="c">' + num(p.metric, v) + '</span>' : '<span class="c fut">·</span>'; }).join('') + '</div></div>';
    });
    h += '</div></div>';
    h += whatIfHTML(r, l);
    h += planSection(r, l);
    return h;
  }

  function rowsUnderPressure(regId) {
    return comp(regId).rows.filter(function (r) { return r.plan.items.some(function (i) { return i.short > 0.05; }); }).sort(function (a, b) {
      return sum(b.plan.items, function (i) { return i.short; }) - sum(a.plan.items, function (i) { return i.short; });
    });
  }
  /* what changes when a priority is met */
  function whatIfHTML(r, l) {
    if (!(r.plan.Hrem > 0)) return '';
    var ln = l.filter(function (q) { return !isDA(q); });
    var pid = S.whatif && ln.some(function (p) { return p.id === S.whatif; }) ? S.whatif : ln[0].id;
    var idx = pIndex(pid), p = l[idx], base = r.plan, bi = base.items[idx];
    var h = '<div class="panel sec"><h3>What changes when you hit a priority</h3><p class="sub" style="margin-bottom:10px">Pick a priority and see the week as if it were already met. Its hours go to the priorities still short of time, then to stretch work and check-ins.</p><div class="pills" role="group" aria-label="Priority to meet">';
    ln.forEach(function (q, i) { h += '<button class="pill" data-act="whatif" data-id="' + q.id + '" aria-pressed="' + (q.id === pid) + '">' + (i + 1) + ' · ' + esc(q.title) + '<small>' + q.weight + '%</small></button>'; });
    h += '</div>';
    if (bi.met) {
      h += '<p class="note" style="margin-top:12px"><b>' + esc(p.title) + '</b> is already met. Its time already goes to the other work, so the plan above is the “after” picture.</p></div>';
      return h;
    }
    var lEff = r.localWeights ? l.map(function (q, i) { var c = copyOf(q); c.weight = r.localWeights[i]; return c; }) : l;
    var w = WP.planTA(r, lEff, S.day, { met: pid, fixedHours: fixedH() }), wi = w.items;
    var others = [];
    wi.forEach(function (it, i) { if (i !== idx && !it.met) { var dh = it.alloc - base.items[i].alloc; others.push({ it: it, dh: dh, bud: it.budget - base.items[i].budget }); } });
    var moved = bi.alloc;
    h += '<p style="margin-top:12px">Meeting <b>' + esc(p.title) + '</b> frees <b>' + fmtH(moved) + ' h</b> that were planned for it. ';
    if (others.length) {
      var wts = others.map(function (o) { return o.it.weight; }).join(' : ');
      h += 'They go to ' + others.map(function (o) { return '<b>' + esc(o.it.p.title) + '</b> (' + (o.dh >= 0.05 ? '+' + fmtH(o.dh) + ' h' : 'no change, it already has the time it needs') + ')'; }).join(' and ') + '. Only a priority still short of time gains hours.'; void wts;
    }
    var ageDiff = w.ageHours - base.ageHours;
    var noShift = others.every(function (o) { return o.dh < 0.05; });
    if (ageDiff > 0.05) h += ' Time that nobody needs, ' + fmtH(ageDiff) + ' h, goes to ageing check-ins.';
    h += '</p>';
    if (noShift) {
      var tight = rowsUnderPressure(S.region)[0];
      h += '<p class="note" style="margin-top:8px">Nothing shifts for ' + esc(r.ta.name) + ' because the other priorities already had all the time their work needs. The change shows up for a TA who is short of time' + (tight ? ', for example <button class="btn small" data-act="plan" data-id="' + tight.ta.id + '">' + esc(tight.ta.name) + '</button>.' : '.') + '</p>';
    }
    h += '<div class="scroll" style="margin-top:10px"><table><thead><tr><th>Priority</th><th class="r">Needs now</th><th class="r">Needs if met</th><th class="r">Planned now</th><th class="r">Planned if met</th><th class="r">Change</th></tr></thead><tbody>';
    wi.forEach(function (it, i) {
      if (it.daOwned) return;
      var b = base.items[i], dh = it.alloc - b.alloc;
      h += '<tr' + (i === idx ? ' class="lv-reg"' : '') + '><td>' + esc(it.p.title) + (i === idx ? ' <span class="chip c-done">Met</span>' : '') + '</td><td class="r n">' + b.needH.toFixed(1) + ' h</td><td class="r n">' + it.needH.toFixed(1) + ' h</td><td class="r n">' + b.alloc.toFixed(1) + ' h</td><td class="r n">' + it.alloc.toFixed(1) + ' h</td><td class="r n"><b>' + (Math.abs(dh) < 0.05 ? '0' : (dh > 0 ? '+' : '−') + fmtH(Math.abs(dh))) + ' h</b></td></tr>';
    });
    h += '<tr><td>Ageing check-ins</td><td class="r n">–</td><td class="r n">–</td><td class="r n">' + base.ageHours.toFixed(1) + ' h</td><td class="r n">' + w.ageHours.toFixed(1) + ' h</td><td class="r n"><b>' + (Math.abs(ageDiff) < 0.05 ? '0' : (ageDiff > 0 ? '+' : '−') + fmtH(Math.abs(ageDiff))) + ' h</b></td></tr></tbody></table></div>';
    h += '<p class="sub" style="margin:10px 0 6px">Day by day, what the plan would look like</p><div class="whatif-days">';
    w.days.forEach(function (day, di) {
      var bd = base.days[di], parts = [];
      var ids = ln.map(function (q) { return q.id; }).concat(['ageing', 'travel']);
      ids.forEach(function (id) {
        var a = sum(bd.blocks.filter(function (b) { return b.pid === id; }), function (b) { return b.hours; }), c = sum(day.blocks.filter(function (b) { return b.pid === id; }), function (b) { return b.hours; });
        if (Math.abs(a - c) < 0.01) return;
        var title = id === 'ageing' ? 'Ageing check-ins' : id === 'travel' ? 'Travel' : pById(id, l).title;
        parts.push('<li>' + esc(title) + ' <b class="num">' + fmtH(a) + ' → ' + fmtH(c) + ' h</b></li>');
      });
      h += '<div class="wd"><b>' + day.label + ' ' + day.date + '</b>' + (parts.length ? '<ul>' + parts.join('') + '</ul>' : '<p class="muted">No change</p>') + '</div>';
    });
    h += '</div></div>';
    return h;
  }

  /* the plan, its status and the edit controls */
  function planSection(r, l) {
    var plan = getPlan(r.ta.id), editing = S.edit && S.editTa === r.ta.id && S.editKey === plan.key && !!plan.days, days = effDays(plan, r), zs = r.zone.zs;
    var h = '<div class="sec">' + secHead('calendar', 'Your plan for the rest of the week', '') ;
    if (!r.plan.days.length) return h + '<p class="empty">Nothing left to plan. Move the “as of” day earlier to see a plan.</p></div>';
    var draft = plan.status === 'proposed' && plan.days && !editing;
    var st = editing ? 'Editing' : draft ? 'Draft' : PLAN_LABEL[plan.status][0];
    var cls = editing || draft ? 'c-slip' : PLAN_LABEL[plan.status][1];
    var msg, btns = '';
    if (editing) {
      msg = 'Change the hours, move blocks to another day, remove them or add your own. Then say why, and send it to ' + zs + ' for approval. The plan only becomes active once ' + zs + ' approves.';
      btns = '<button class="btn small" data-act="editCancel">Cancel</button> <button class="btn small" data-act="useRec">Use recommended plan</button>';
    } else if (plan.status === 'proposed' && !draft) {
      msg = 'The engine’s recommended plan. It is not active yet. Accept it as it is, or change it and send it to ' + zs + ' for approval.';
      btns = '<button class="btn solid" data-act="accept">Accept plan</button> <button class="btn" data-act="editStart">Edit plan</button>';
    } else if (draft) {
      msg = 'You have changes that have not been sent. The plan is not active.';
      btns = '<button class="btn solid" data-act="editStart">Continue editing</button> <button class="btn" data-act="useRec">Discard changes</button>';
    } else if (plan.status === 'active') {
      msg = (plan.approvedBy ? 'Approved by ' + plan.approvedBy + (plan.approveComment ? ', who wrote: “' + plan.approveComment + '”' : '') + '. ' : 'You accepted the recommended plan. ') + 'This is the plan you work to. Changing it needs ' + zs + '’s approval again.';
      btns = '<button class="btn" data-act="editStart">Edit plan</button>';
    } else if (plan.status === 'pending') {
      msg = 'Sent to ' + zs + '. It is not active until approved.';
      btns = '<button class="btn" data-act="withdraw">Withdraw and edit</button>';
    } else {
      msg = zs + ' returned the plan' + (plan.comment ? ': “' + plan.comment + '”' : '.') + ' Change it and send it again, or accept the recommended plan.';
      btns = '<button class="btn solid" data-act="editStart">Edit again</button> <button class="btn" data-act="useRecAccept">Accept recommended plan</button>';
    }
    h += '<div class="banner ' + (editing ? 'pending' : draft ? 'pending' : plan.status) + '"><div class="bhead"><span class="chip ' + cls + '">' + st + '</span><span class="sub">' + esc(msg) + '</span></div>' + (btns ? '<div class="bact">' + btns + '</div>' : '') + '</div>';
    if (S.err[r.ta.id]) h += '<p class="note warn" role="alert" style="margin-top:10px">' + esc(S.err[r.ta.id]) + '</p>';
    h += '<p class="sub" style="margin-top:10px">Blocks, not a clock. The order follows the rules: deadlines that have passed, then weight. ' + (r.isDA ? 'Dukas are taken in turn from your list.' : 'Group choices come from the ranking and the six-week ageing rule.') + '</p><div class="days" style="margin-top:10px">';
    days.forEach(function (day) {
      var used = dayHours(day);
      h += '<article class="panel day"><h4><span>' + day.label + ' ' + day.date + '</span><span class="muted num">' + fmtH(used) + ' of ' + day.cap + ' h</span></h4>';
      if (!day.blocks.length) h += '<p class="empty">Nothing planned.</p>';
      day.blocks.forEach(function (b) {
        var title = b.pid === 'ageing' ? 'Ageing check-ins' : b.pid === 'travel' ? 'Travel' : b.pid === 'must' ? 'Must-do' : (b.title || pById(b.pid).title);
        h += '<div class="block' + (b.edited || b.added ? ' edited' : '') + '"><div class="meta"><span><b>' + esc(title) + '</b> · ' + b.part + (b.overdue ? ' · <span class="todo">deadline passed</span>' : '') + (b.added ? ' · added by you' : b.edited ? ' · edited' : '') + '</span><span class="num">' + fmtH(b.hours) + ' h</span></div><div class="act">' + esc(b.text) + '</div>' + (b.metric === 'clients' || b.metric === 'groups' ? farmLink('Farm Planner for these visits') : '');
        var why = b.reasons.join(' · ');
        if ((b.edited || b.added) && b.metric) why = 'Changed from the recommended ' + fmtH(b.rec || 0) + ' h to ' + fmtH(b.hours) + ' h; the sentence above is for the new time, at the same pace as the recommended plan.' + (b.edited && !b.units ? ' At that pace this is too little time for one ' + M[b.metric].unit.replace(/s$/, '') + '.' : '');
        h += '<div class="why">' + esc(why) + '</div>';
        if (editing) {
          h += '<div class="bctl"><button class="btn small" data-act="bminus" data-b="' + b.bid + '" aria-label="Less time"' + (b.hours <= 0.25 ? ' disabled' : '') + '>−15 min</button><button class="btn small" data-act="bplus" data-b="' + b.bid + '" aria-label="More time"' + (used + 0.25 > day.cap + 1e-9 ? ' disabled' : '') + '>+15 min</button><label class="sr" for="mv' + b.bid + '">Move to day</label><select id="mv' + b.bid + '" data-move="' + b.bid + '">';
          h += '<option value="">Move to…</option>';
          days.forEach(function (dd) { if (dd.i !== day.i) h += '<option value="' + dd.i + '">' + dd.label + '</option>'; });
          h += '</select><button class="btn small" data-act="bremove" data-b="' + b.bid + '">Remove</button></div>';
        }
        h += '</div>';
      });
      h += '</article>';
    });
    h += '</div>';
    if (editing) {
      h += '<div class="panel" style="margin-top:14px"><h3>Add a block</h3><div class="row" style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;margin-top:8px"><label class="field"><span>Priority</span><select id="addPid">';
      l.forEach(function (p) { h += '<option value="' + p.id + '">' + esc(p.title) + '</option>'; });
      h += '</select></label><label class="field"><span>Day</span><select id="addDay">';
      days.forEach(function (dd) { h += '<option value="' + dd.i + '">' + dd.label + '</option>'; });
      h += '</select></label><button class="btn" data-act="addBlock">Add 30 minutes</button></div></div>';
    }
    if (editing || plan.status === 'pending' || draft || plan.status === 'returned' || (plan.days && plan.status === 'active')) {
      h += '<div class="panel" style="margin-top:14px"><h3>What your changes do to the targets</h3><p class="sub" style="margin-bottom:8px">Compared with the recommended plan. This is what ' + esc(zs) + ' sees when deciding.</p>' + impactHTML(r, days) + '</div>';
    }
    if (editing) {
      h += '<div class="panel" style="margin-top:14px"><h3>Send to ' + esc(zs) + '</h3><label class="field" style="margin-top:8px"><span>Why are you changing it?</span><textarea id="planReason" rows="3" placeholder="For example: market day in Kapwera on Friday, so enrolment moves to Saturday.">' + esc(plan.reason) + '</textarea></label>' +
        '<div style="margin-top:10px"><button class="btn solid" data-act="send">Send for approval</button></div></div>';
    } else if (plan.reason && plan.status !== 'proposed') {
      h += '<p class="sub" style="margin-top:12px"><b>Your reason:</b> ' + esc(plan.reason) + '</p>';
    }
    if (plan.log.length) h += '<p class="sub" style="margin-top:10px"><b>History:</b> ' + plan.log.map(esc).join(' · ') + '</p>';
    h += '</div>';
    return h;
  }

  /* focus by level: where time goes, from actual performance, against the RM's weights */
  function tbarHTML(fo) {
    if (fo.over) return '<div class="tbar" aria-hidden="true"></div>';
    var h = '<div class="tbar" role="img" aria-label="Share of time by priority">';
    fo.items.forEach(function (it, i) { if (it.share > 0) h += '<i class="pc' + Math.min(i, 4) + '" style="flex:' + it.share + '"></i>'; });
    return h + '</div>';
  }
  function shiftText(fo) {
    if (fo.over) return 'Nothing is left to plan: every priority is met, or the week is over.';
    var s = fo.items.filter(function (i) { return i.delta != null; }).sort(function (a, b) { return b.delta - a.delta; }), up = s[0], dn = s[s.length - 1];
    if (!s.length) return 'No time shift to show.';
    if (up.delta < 5 && dn.delta > -5) return 'Close to the RM’s weights.';
    var t = [];
    if (up.delta >= 5) t.push('More on ' + up.p.title + ' (' + Math.round(up.share) + '% against ' + Math.round(up.weightEff) + '%)');
    if (dn.delta <= -5) t.push('less on ' + dn.p.title + ' (' + Math.round(dn.share) + '% against ' + Math.round(dn.weightEff) + '%)');
    return t.join(', ') + '.';
  }
  function gapText(rows, l) {
    var worst = null, wr = 0;
    l.forEach(function (p) { var a = WP.aggregate(rows, p), r = a.need > 0 ? a.distance / a.need : 0; if (r < wr) { wr = r; worst = { p: p, a: a }; } });
    return worst && wr < -0.05 ? esc(worst.p.title) + ' <span class="muted">(' + withUnit(worst.p.metric, worst.a.distance, true) + ' against pace)</span>' : '<span class="muted">None behind pace</span>';
  }
  function rankHTML(fo) {
    if (fo.over) return '<span class="muted">All met</span>';
    var order = fo.items.map(function (it, i) { return { it: it, i: i }; }).filter(function (x) { return x.it.share > 0.5; }).sort(function (a, b) { return b.it.share - a.it.share; });
    return '<ol class="rank">' + order.map(function (x) { return '<li><span class="sw pc' + Math.min(x.i, 4) + '"></span>' + esc(x.it.p.title) + ' <b class="num">' + Math.round(x.it.share) + '%</b></li>'; }).join('') + '</ol>';
  }
  function viewFocus() {
    var reg = sreg(), res = sres(), l = prios(), rows = res.rows, tot = focusTotal(res, l), su = scopeUnit();
    var levels = S.role === 'rm' ? [['region', 'Region'], ['area', 'Areas'], ['zone', 'Zones'], ['ta', 'Territories']] : S.role === 'ac' ? [['region', 'My area'], ['zone', 'Zones'], ['ta', 'Territories']] : [['region', 'My zone'], ['ta', 'Territories']];
    if (!levels.some(function (x) { return x[0] === S.level; })) S.level = 'region';
    var h = '<p class="sub" style="margin-bottom:12px">The RM’s weights say how time <i>should</i> be split. This view shows how the remaining work is actually distributed once each unit’s own numbers are in. A unit that is ahead on one priority needs less time there and more elsewhere.</p>';
    h += '<div class="pills" role="group" aria-label="Level" style="margin-bottom:14px">';
    levels.forEach(function (x) { h += '<button class="pill" data-act="level" data-id="' + x[0] + '" aria-pressed="' + (S.level === x[0]) + '">' + x[1] + '</button>'; });
    h += '</div><div class="panel"><div class="legend" style="margin-bottom:8px"><b>RM weights</b>';
    l.forEach(function (p, i) { h += '<span><span class="sw pc' + Math.min(i, 4) + '"></span>' + esc(p.title) + ' ' + p.weight + '%</span>'; });
    h += '</div><div class="tbar" role="img" aria-label="RM weights">' + l.map(function (p, i) { return '<i class="pc' + Math.min(i, 4) + '" style="flex:' + Math.max(p.weight, 0.01) + '"></i>'; }).join('') + '</div></div>';

    if (S.level === 'region') {
      var fo = tot;
      h += '<div class="panel sec"><h3>' + esc(su.name) + ' · ' + esc(su.sub) + '</h3><p style="margin:6px 0 10px">' + (fo.over ? esc(shiftText(fo)) : 'Across ' + fo.n + ' TAs, the work still to do calls for this split of time. ' + esc(shiftText(fo)) + (fo.ageH > 0.5 ? ' A further ' + Math.round(fo.ageH) + ' h that no priority needs go to ageing check-ins.' : '')) + '</p>' + tbarHTML(fo) +
        '<div class="scroll" style="margin-top:12px"><table><thead><tr><th>Priority</th><th class="r">RM weight</th><th class="r">Time the data calls for</th><th class="r">Shift</th><th class="r">Work left</th><th class="r">TAs who have met it</th><th>Region against pace</th></tr></thead><tbody>';
      fo.items.forEach(function (it, i) {
        var a = it.agg;
        h += '<tr><td><span class="sw pc' + Math.min(i, 4) + '"></span>' + esc(it.p.title) + '</td><td class="r n">' + it.weight + '%</td><td class="r n">' + (it.share == null ? '–' : Math.round(it.share) + '%') + '</td><td class="r n"><b>' + (it.delta == null ? '–' : (it.delta > 0.5 ? '+' : it.delta < -0.5 ? '−' : '') + Math.abs(Math.round(it.delta)) + ' pts') + '</b></td><td class="r n">' + (it.daOwned ? '–' : fmtH(it.needH) + ' h') + '</td><td class="r n">' + (it.daOwned ? 'Duka Assistants' : it.metCount + ' of ' + fo.n) + '</td><td>' + chip(a.status) + ' <span class="sub">' + withUnit(it.p.metric, a.distance, true) + '</span></td></tr>';
      });
      h += '</tbody></table></div><p class="sub" style="margin-top:8px">“Time the data calls for” is each TA’s planned hours for the rest of the week, added up and shown as a share. It is the weights, adjusted for who is ahead, who is behind and what is already met.' + (l.some(isDA) ? ' Duka work belongs to the Duka Assistants’ own set, so it takes no TA time.' : '') + '</p></div>';
      return h;
    }

    var units = [], title;
    if (S.level === 'area') { title = 'Areas'; reg.areas.forEach(function (a) { var rr = []; a.zones.forEach(function (z) { zoneRows(res, z).forEach(function (x) { rr.push(x); }); }); units.push({ name: a.name, sub: 'AC ' + a.ac, rows: rr }); }); }
    else if (S.level === 'zone') { title = 'Zones'; allZones(reg).forEach(function (z) { units.push({ name: z.name, sub: 'ZS ' + z.zs, rows: zoneRows(res, z) }); }); }
    else {
      title = 'Territories';
      var z = DATA.byId[S.zone];
      h += '<div class="ctl" style="margin:14px 0 0"><label for="zoneSel" class="lab">Zone</label><select id="zoneSel">';
      reg.areas.forEach(function (a) { h += '<optgroup label="' + esc(a.name) + '">'; a.zones.forEach(function (x) { h += '<option value="' + x.id + '"' + (x.id === z.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }); h += '</optgroup>'; });
      h += '</select></div>';
      zoneRows(res, z).forEach(function (r) { units.push({ name: r.ta.name, sub: r.ta.territory, rows: [r], ta: r.ta.id }); });
    }
    h += '<div class="panel sec"><h3>' + title + '</h3><div class="scroll" style="margin-top:8px"><table><thead><tr><th>Unit</th><th style="min-width:180px">Where the time goes</th><th>Priority order</th><th>Furthest behind pace</th><th>Shift from RM weights</th>' + (S.level === 'ta' ? '<th></th>' : '') + '</tr></thead><tbody>';
    units.forEach(function (u) {
      var fo = WP.focusOf(u.rows, l);
      h += '<tr><td>' + esc(u.name) + '<div class="muted" style="font-size:12px">' + esc(u.sub) + '</div></td><td>' + tbarHTML(fo) + '</td><td>' + rankHTML(fo) + '</td><td>' + gapText(u.rows, l) + '</td><td>' + esc(shiftText(fo)) + '</td>' + (S.level === 'ta' ? '<td><button class="btn small" data-act="plan" data-id="' + u.ta + '">Plan</button></td>' : '') + '</tr>';
    });
    h += '</tbody></table></div><p class="sub" style="margin-top:8px">Each row uses that unit’s own TAs’ remaining work and plans. The first priority in the order is where the most time will go.</p></div>';
    return h;
  }
  function focusTotal(res, l) { return WP.focusOf(res.rows, l); }


  /* scorecards: one card per priority at every level, with the score building through the week */
  var rvDay = {};
  function resDay(d) {
    var key = S.region + '|' + d + '|' + JSON.stringify(S.prios[S.region]) + '|' + JSON.stringify(dprios()) + '|' + fixedH() + '|' + JSON.stringify(splits());
    if (!rvDay[key]) { var k = Object.keys(rvDay); if (k.length > 40) rvDay = {}; rvDay[key] = WP.computeRegion(region(), S.prios[S.region], d, { duka: dprios(), fixedHours: fixedH(), splits: splits() }); }
    return rvDay[key];
  }
  var SC_LABEL = { on: 'On track', slip: 'Slipping', behind: 'Behind', critical: 'Well behind' };
  function scoreAt(ids, p, d) {
    var r = resDay(d);
    if (isDA(p)) {
      if (ids.length === 1) return null;
      var seen = {}, vals = [];
      ids.forEach(function (id) { var row = r.byTA[id]; if (!seen[row.zone.id]) { seen[row.zone.id] = 1; row.das.forEach(function (o) { vals.push(o.calcs[p.id].paceProg); }); } });
      return vals.length ? sum(vals) / vals.length * 100 : null;
    }
    // a target set for a zone, area or the region is judged on the unit's total: surplus covers a shortfall
    if (pooled(p) && ids.length > 1) {
      var g = 0, e = 0, n = 0; ids.forEach(function (id) { var c = r.byTA[id].calcs[p.id]; g += c.gain; e += c.expected; n += c.need; });
      return n <= 0 ? 100 : Math.min(1, g / Math.max(1e-9, e)) * 100;
    }
    // a unit's score is its people's pace: vacant territories are left out (their work still counts in the unit's totals)
    var st = ids.length > 1 ? ids.filter(function (id) { return !DATA.byId[id].vacant; }) : ids;
    if (!st.length) return null;
    return sum(st, function (id) { return r.byTA[id].calcs[p.id].paceProg; }) / st.length * 100;
  }
  function pooled(p) { return !!p.level && WP.levelOf(p) !== 'ta'; }
  /* a unit's overall score: the RM's weights over every priority it is accountable for (a single TA is not accountable for duka) */
  function unitScore(ids, d) {
    var acc = 0, ws = 0;
    S.prios[S.region].forEach(function (p) { var v = scoreAt(ids, p, d); if (v == null) return; acc += p.weight * v; ws += p.weight; });
    return ws ? acc / ws : 0;
  }
  function scoreCard(p, ids, selected) {
    var r5 = resDay(S.day), rows = ids.map(function (id) { return r5.byTA[id]; }), a = WP.aggregate(rows, p), m = M[p.metric];
    var score = scoreAt(ids, p, S.day);
    if (score == null) return '<div class="sc na"><span class="sct"><b>' + pTag(p) + esc(p.title) + '</b><span class="muted">' + p.weight + '%</span></span><span class="scl">Carried by the Duka Assistants in the zone. <span class="muted">It is not part of a TA’s score.</span></span></div>';
    var st = statusFromScore(score), days = [];
    for (var d = 0; d <= 5; d++) days.push(d <= S.day ? scoreAt(ids, p, d) : null);
    var head = a.curPct != null ? 'at ' + a.curPct.toFixed(a.curPct < 10 ? 1 : 0) + '%' : num(p.metric, a.gain / a.n) + ' ' + m.unit + (isDA(p) ? ' per assistant' : ' per TA');
    var sub = a.curPct != null ? (S.day < 5 && S.day < p.deadline ? 'pace line ' + a.expPct.toFixed(a.expPct < 10 ? 1 : 0) + '%, ' : '') + 'target ' + p.target + '% by ' + DAYS[p.deadline] : 'asked ' + num(p.metric, a.need / a.n) + (isDA(p) ? ' each' : '') + ' by ' + DAYS[p.deadline];
    var spark = '<span class="spark" role="img" aria-label="Score by day: ' + days.filter(function (x) { return x != null; }).map(function (x) { return Math.round(x); }).join(', ') + '">' +
      days.map(function (x, i) { return x == null ? '<i class="fut" style="height:8%" title="' + DAYS[i] + ' not yet"></i>' : '<i class="' + fcls(statusFromScore(x)) + '" style="height:' + Math.max(8, x) + '%" title="' + DAYS[i] + ' ' + Math.round(x) + '"></i>'; }).join('') + '</span>';
    return '<button class="sc" data-act="rprio" data-id="' + p.id + '" aria-pressed="' + selected + '"><span class="sct"><b>' + pTag(p) + esc(p.title) + '</b><span class="muted">' + p.weight + '%</span></span>' +
      '<span class="scl">' + esc(head) + ' <span class="muted">' + esc(sub) + '</span></span>' +
      '<span class="scr"><span class="chip ' + ST[st][1] + '">' + SC_LABEL[st] + '</span><span class="scn num">' + Math.round(score) + '</span></span>' + spark + '</button>';
  }
  function unitBlock(label, name, sub, ids, l, selId, opts) {
    var ov = unitScore(ids, S.day), st = statusFromScore(ov);
    var h = '<section class="ublock"><header><div><span class="muted ulv">' + esc(label) + '</span><h4>' + esc(name) + '</h4><div class="sub">' + esc(sub) + '</div></div><div class="ovr"><span class="chip ' + ST[st][1] + '">' + SC_LABEL[st] + '</span><span class="scn num">' + Math.round(ov) + '</span><small>overall</small>' + (opts && opts.btn ? opts.btn : '') + '</div></header><div class="cards">';
    l.forEach(function (p) { h += scoreCard(p, ids, p.id === selId); });
    return h + '</div></section>';
  }
  function idsOf(zones) { var o = []; zones.forEach(function (z) { z.tas.forEach(function (t) { o.push(t.id); }); }); return o; }
  function scorecardsHTML(reg, l, selId) {
    if (S.role === 'ta') { var tt = sTa(); return '<div class="sec"><h2>Scorecards</h2><p class="sub" style="margin:4px 0 12px">One card per priority for your territory. The score is how much of the pace line you delivered; the bars show it at the end of each day so far. Duka work belongs to the Duka Assistants’ own set and is not part of your score.</p>' + unitBlock('Territory', tt.territory, 'TA ' + tt.name, [tt.id], l, selId) + '</div>'; }
    var area = S.rvArea && DATA.byId[S.rvArea] && DATA.byId[S.rvArea].regionId === reg.id ? DATA.byId[S.rvArea] : null;
    var zone = area && S.rvZone && DATA.byId[S.rvZone] && DATA.byId[S.rvZone].areaId === area.id ? DATA.byId[S.rvZone] : null;
    if (S.role === 'ac') { area = reg.areas[0]; if (zone && zone.areaId !== area.id) zone = null; }
    if (S.role === 'zs') { zone = reg.areas[0].zones[0]; area = DATA.byId[zone.areaId]; }
    var r5 = resDay(S.day), cr = [];
    if (S.role === 'rm') cr.push('<button class="btn small" data-act="rvup" data-to="region"' + (!area ? ' aria-current="true"' : '') + '>' + esc(reg.name) + '</button>');
    if (area && S.role !== 'zs') cr.push('<button class="btn small" data-act="rvup" data-to="area"' + (!zone ? ' aria-current="true"' : '') + '>' + esc(area.name) + '</button>');
    if (zone) cr.push('<span class="btn small" aria-current="true">' + esc(zone.name) + '</span>');
    var crumbs = '<nav class="crumbs" aria-label="Level">' + cr.join(' › ') + '</nav>';
    var h = '<div class="sec"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:baseline"><h2>Scorecards</h2>' + crumbs + '</div>' +
      '<p class="sub" style="margin:4px 0 12px">One card per priority. The score is how much of the pace line each TA delivered, averaged over the unit’s TAs, with each TA capped at 100 so a strong TA cannot cover for a weak one. The bars show the score at the end of each day so far; days still to come are empty. Open a unit to see the level below. Click a card for the detail further down.</p>';
    var cur, curIds, label, children, childLabel;
    if (!area) { cur = reg; curIds = idsOf(allZones(reg)); label = 'Regional level'; childLabel = 'Area level'; }
    else if (!zone) { cur = area; curIds = idsOf(area.zones); label = 'Area level'; childLabel = 'Zone level'; }
    else { cur = zone; curIds = zone.tas.map(function (t) { return t.id; }); label = 'Zone level'; childLabel = 'Territory level'; }
    h += unitBlock(label, cur.name, !area ? 'RM ' + reg.rm : !zone ? 'AC ' + area.ac : 'ZS ' + zone.zs, curIds, l, selId);
    var kids = [];
    if (!area) reg.areas.forEach(function (a) { kids.push({ ids: idsOf(a.zones), name: a.name, sub: 'AC ' + a.ac, lv: 'area', id: a.id }); });
    else if (!zone) area.zones.forEach(function (z) { kids.push({ ids: z.tas.map(function (t) { return t.id; }), name: z.name, sub: 'ZS ' + z.zs, lv: 'zone', id: z.id }); });
    else zone.tas.forEach(function (t) { kids.push({ ids: [t.id], name: t.territory, sub: 'TA ' + t.name, lv: 'ta', id: t.id }); });
    kids.forEach(function (k) { k.ov = unitScore(k.ids, S.day); });
    kids.sort(function (a, b) { return a.ov - b.ov; });
    h += '<h3 style="margin:18px 0 8px">' + childLabel + ' <span class="muted" style="font-weight:400;font-size:13px">· lowest score first</span></h3><div class="ublocks">';
    kids.forEach(function (k) {
      var btn = k.lv === 'ta' ? '<button class="btn small" data-act="plan" data-id="' + k.id + '">TA week</button>' : '<button class="btn small solid" data-act="rvopen" data-lv="' + k.lv + '" data-id="' + k.id + '">Open</button>';
      h += unitBlock(childLabel.replace(' level', ''), k.name, k.sub, k.ids, l, selId, { btn: btn });
    });
    return h + '</div></div>';
  }

  /* closed-week review: result against the priority, and against each unit's own recent average */
  var RV2 = { 'met-up': 'On pace · improving', 'met-flat': 'On pace · no clear gain', 'short-up': 'Behind pace · improving', 'short-flat': 'Behind pace · not moving' };
  var RV = { 'met-up': ['Met · improved', 'c-done'], 'met-flat': ['Met · no clear gain', 'c-on'], 'short-up': ['Short · improving', 'c-slip'], 'short-flat': ['Short · not moving', 'c-behind'] };
  var rvCache = {};
  function res5() {
    var key = S.region + '|' + JSON.stringify(S.prios[S.region]);
    if (!rvCache[key]) rvCache[key] = WP.computeRegion(region(), S.prios[S.region], 5);
    return rvCache[key];
  }
  function pctTxt(x) { if (x == null) return '–'; var r = Math.round(x * 100); return r === 0 ? '0%' : (r > 0 ? '+' : '−') + Math.abs(r) + '%'; }
  function rvChip(v) { return '<span class="chip ' + RV[v][1] + '">' + (S.day >= 5 ? RV[v][0] : RV2[v]) + '</span>'; }
  function nameBtn(r) { return r.isDA ? esc(r.ta.name) + ' <span class="muted">· DA</span>' : '<button class="btn small" data-act="plan" data-id="' + r.ta.id + '">' + esc(r.ta.name) + '</button>'; }
  function viewReview() {
    var reg = sreg(), su = scopeUnit(), l = S.prios[S.region], res = sres(resDay(S.day)), p = pById(S.rprio && l.some(function (q) { return q.id === S.rprio; }) ? S.rprio : l[0].id, l), pi = pIndex(p.id);
    var all = WP.reviewUnit(res.rows, l, S.day), it = all.items[l.indexOf(p)], m = M[p.metric];
    var h = '<p class="sub" style="margin-bottom:12px">' + (S.day >= 5 ? 'Results for the week of 9 Nov, closed on Saturday 14 Nov. ' : 'The week of 9 Nov is still open. Scores are as of the end of <b>' + DAYS[S.day] + '</b>; move the day selector to watch them build, or pick Sat for the closed week. ') + 'Start with the scorecards, open a level to go deeper, then use the detail below. Results are also set against each unit’s own average for the four weeks before. <b>That history is generated for the prototype</b>; the real tool reads it from weekly snapshots.</p>';
    h += scorecardsHTML(reg, l, p.id);
    h += '<div class="sec"><h2>Detail for one priority</h2></div><div class="pills" role="group" aria-label="Priority" style="margin-top:8px">';
    l.forEach(function (q) { h += '<button class="pill" data-act="rprio" data-id="' + q.id + '" aria-pressed="' + (q.id === p.id) + '">' + esc(q.title) + '<small>' + q.weight + '%</small></button>'; });
    h += '</div>' + (it.na ? '<div class="panel" style="margin-top:14px"><b>' + esc(p.title) + '</b> is carried by Duka Assistants, so there is no TA result to review here. Open a zone, area or region to see it.</div>' : '') + '<div class="tiles" style="margin-top:14px' + (it.na ? ';display:none' : '') + '">' +
      '<div class="tile"><div class="k">' + (S.day >= 5 ? 'Delivered against the ask' : 'Delivered so far') + '</div><div class="v">' + Math.round(it.achieved * 100) + '%</div><div class="s">' + withUnit(p.metric, it.gain) + ' of ' + withUnit(p.metric, it.need) + ' needed' + (it.achieved >= 0.98 && it.met / it.n < 0.8 ? '. The total covers the ask, but not every TA met their own.' : '') + '</div></div>' +
      '<div class="tile"><div class="k">' + (S.day >= 5 ? 'TAs who met it' : 'TAs who have met it so far') + '</div><div class="v">' + it.met + ' of ' + it.n + '</div><div class="s">' + (it.n - it.met) + ' fell short</div></div>' +
      '<div class="tile"><div class="k">' + (S.day >= 5 ? 'Against the four weeks before' : 'Against the usual week to this point') + '</div><div class="v">' + pctTxt(it.change) + '</div><div class="s">' + withUnit(p.metric, it.prior) + ' a week on average</div></div>' +
      '<div class="tile"><div class="k">Verdict</div><div class="v" style="font-size:16px;padding-top:6px">' + rvChip(it.verdict) + '</div><div class="s">' + esc(su.name) + '</div></div></div>';

    /* did the priorities move the needle */
    h += '<div class="panel sec"><h3>Did the priorities move the needle?</h3><p class="sub" style="margin-bottom:8px">Change in weekly output against the four weeks before, for the priorities and for the measures that were not priorities.</p><div class="scroll"><table><thead><tr><th>Measure</th><th class="r">RM weight</th><th class="r">Delivered vs ask</th><th class="r">TAs who met it</th><th class="r">Change vs before</th><th>Verdict</th></tr></thead><tbody>';
    all.items.forEach(function (x) {
      if (x.na) return;
      h += '<tr><td><b>' + esc(x.p.title) + '</b></td><td class="r n">' + x.weight + '%</td><td class="r n">' + Math.round(x.achieved * 100) + '%</td><td class="r n">' + x.met + ' of ' + x.n + '</td><td class="r n"><b>' + pctTxt(x.change) + '</b></td><td>' + rvChip(x.verdict) + '</td></tr>';
    });
    all.others.forEach(function (x) {
      h += '<tr class="muted"><td>' + esc(M[x.metric].label) + ' <span class="muted">(not a priority)</span></td><td class="r n">–</td><td class="r n">–</td><td class="r n">–</td><td class="r n">' + pctTxt(x.change) + '</td><td></td></tr>';
    });
    var gap = all.prioChange != null && all.otherChange != null ? (all.prioChange - all.otherChange) * 100 : null;
    h += '</tbody></table></div><p style="margin-top:10px">' + (gap == null ? '' : 'Priority measures changed <b>' + pctTxt(all.prioChange) + '</b> on average, against <b>' + pctTxt(all.otherChange) + '</b> for measures that were not priorities, a gap of <b>' + Math.round(Math.abs(gap)) + ' points</b> ' + (gap > 3 ? 'in favour of the priorities.' : gap < -3 ? 'against the priorities.' : 'that is too small to call.')) + '</p>' +
      '<p class="note warn" style="margin-top:8px">This is a guide, not proof. It is one week, there is no control group, and the weeks before may differ in season, weather or market days. The real tool would track this over several weeks and flag the priorities whose gap holds up.</p></div>';

    if (S.role === 'ta') return h;
    /* recognise and follow up */
    var zset = {}; scopeZones().forEach(function (z) { zset[z.id] = 1; });
    var rows = (isDA(p) ? (res.dRows || []).filter(function (r) { return zset[r.zone.id]; }) : res.rows).map(function (r) { var c = r.calcs[p.id], pr = WP.reviewUnit([r], [p], S.day).items[0]; return { r: r, c: c, v: pr }; });
    var best = rows.filter(function (x) { return x.v.met === 1 && x.v.change != null; }).sort(function (a, b) { return b.v.change - a.v.change; }).slice(0, 3);
    var follow = rows.filter(function (x) { return x.v.verdict === 'short-flat'; }).sort(function (a, b) { return a.v.achieved - b.v.achieved; }).slice(0, 3);
    h += '<div class="grid2 sec"><div class="panel"><h3>Celebrate</h3><p class="sub">Met the target and improved most on their own recent average.</p><table><tbody>' +
      (best.length ? best.map(function (x) { return '<tr><td><button class="btn small" data-act="plan" data-id="' + x.r.ta.id + '">' + esc(x.r.ta.name) + '</button></td><td class="sub">' + esc(x.r.zone.name) + '</td><td class="r n"><b>' + pctTxt(x.v.change) + '</b></td></tr>'; }).join('') : '<tr><td class="empty">Nobody met the target and improved.</td></tr>') +
      '</tbody></table></div><div class="panel"><h3>Follow up</h3><p class="sub">Short of the target and not moving against their own average.</p><table><tbody>' +
      (follow.length ? follow.map(function (x) { return '<tr><td><button class="btn small" data-act="plan" data-id="' + x.r.ta.id + '">' + esc(x.r.ta.name) + '</button></td><td class="sub">' + esc(x.r.zone.name) + ' · ' + Math.round(x.v.achieved * 100) + '% of ask</td><td class="r n"><b>' + pctTxt(x.v.change) + '</b></td></tr>'; }).join('') : '<tr><td class="empty">Nobody is short and flat.</td></tr>') +
      '</tbody></table></div></div>';

    /* by level */
    var levels = S.role === 'rm' ? [['area', 'Areas'], ['zone', 'Zones'], ['ta', 'Territories']] : S.role === 'ac' ? [['zone', 'Zones'], ['ta', 'Territories']] : [['ta', 'Territories']], lv = S.rlevel || 'zone', units = [];
    if (!levels.some(function (x) { return x[0] === lv; })) lv = levels[0][0];
    if (lv === 'area') reg.areas.forEach(function (a) { var rr = []; a.zones.forEach(function (z) { z.tas.forEach(function (t) { rr.push(res.byTA[t.id]); }); }); units.push({ name: a.name, sub: 'AC ' + a.ac, rows: rr }); });
    else if (lv === 'zone') allZones(reg).forEach(function (z) { units.push({ name: z.name, sub: 'ZS ' + z.zs, rows: z.tas.map(function (t) { return res.byTA[t.id]; }) }); });
    else if (isDA(p)) { DATA.byId[S.zone].das.forEach(function (o) { units.push({ name: o.name, sub: 'Duka Assistant · ' + o.territory, rows: [res.byDA[o.id]] }); }); }
    else { var zz = DATA.byId[S.zone]; zz.tas.forEach(function (t) { var r = res.byTA[t.id]; units.push({ name: t.name, sub: t.territory, rows: [r], ta: t.id }); }); }
    h += '<div class="panel sec"><div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center"><h3>' + esc(p.title) + ' by level</h3><div class="pills" role="group" aria-label="Level">';
    levels.forEach(function (x) { h += '<button class="pill" data-act="rlevel" data-id="' + x[0] + '" aria-pressed="' + (lv === x[0]) + '">' + x[1] + '</button>'; });
    h += '</div></div>';
    if (lv === 'ta') {
      h += '<div class="ctl" style="margin:10px 0 0"><label for="zoneSel" class="lab">Zone</label><select id="zoneSel">';
      reg.areas.forEach(function (a) { h += '<optgroup label="' + esc(a.name) + '">'; a.zones.forEach(function (x) { h += '<option value="' + x.id + '"' + (x.id === S.zone ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }); h += '</optgroup>'; });
      h += '</select></div>';
    }
    h += '<div class="scroll" style="margin-top:10px"><table><thead><tr><th>Unit</th><th class="r">Asked</th><th class="r">Delivered</th><th style="min-width:130px">Against the ask</th><th class="r">Met</th><th class="r">Four weeks before</th><th class="r">Change</th><th>Verdict</th>' + (lv === 'ta' ? '<th></th>' : '') + '</tr></thead><tbody>';
    units.slice().sort(function (a, b) { return WP.reviewUnit(a.rows, [p], S.day).items[0].achieved - WP.reviewUnit(b.rows, [p], S.day).items[0].achieved; }).forEach(function (u) {
      var x = WP.reviewUnit(u.rows, [p], S.day).items[0], pct = Math.min(100, x.achieved * 100);
      h += '<tr><td>' + esc(u.name) + '<div class="muted" style="font-size:12px">' + esc(u.sub) + '</div></td><td class="r n">' + num(p.metric, x.need) + '</td><td class="r n">' + num(p.metric, x.gain) + '</td><td><div class="prog" style="margin:0"><div class="fill ' + (x.achieved >= 0.98 ? 'f-done' : x.achieved >= 0.8 ? 'f-slip' : 'f-behind') + '" style="width:' + pct + '%"></div></div><span class="sub">' + Math.round(x.achieved * 100) + '%</span></td><td class="r n">' + x.met + ' of ' + x.n + '</td><td class="r n">' + num(p.metric, x.prior) + '</td><td class="r n"><b>' + pctTxt(x.change) + '</b></td><td>' + rvChip(x.verdict) + '</td>' + (lv === 'ta' ? '<td><button class="btn small" data-act="plan" data-id="' + u.ta + '">Plan</button></td>' : '') + '</tr>';
    });
    h += '</tbody></table></div><p class="sub" style="margin-top:8px">“Asked” is the week’s requirement in ' + esc(m.unit) + '. “Met” counts TAs who delivered their full requirement. A unit is met when it delivered the ask and at least 80% of its TAs met it. “Improved” means more than 5% above the unit’s average for the four weeks before.</p></div>';
    return h;
  }

  /* week on week: how the priorities have gone over eight weeks, from the RM down to a TA */
  var hCache = {};
  function histFor() {
    var key = S.region + '|' + S.day + '|' + JSON.stringify(S.prios[S.region]);
    if (!hCache[key]) { var k = Object.keys(hCache); if (k.length > 12) hCache = {}; hCache[key] = WP.history(region(), S.prios[S.region], resDay(S.day), S.day); }
    return hCache[key];
  }
  function sparkWeeks(U) {
    return '<span class="spark wk" role="img" aria-label="Score by week: ' + U.weeks.map(function (w) { return Math.round(w.score); }).join(', ') + '">' +
      U.weeks.map(function (w) { return '<i class="' + fcls(statusFromScore(w.score)) + '" style="height:' + Math.max(8, (w.score - 50) * 2) + '%" title="' + w.label + ' ' + Math.round(w.score) + '"></i>'; }).join('') + '</span>';
  }
  function ptsTxt(x) { if (x == null) return '–'; var r = Math.round(x * 10) / 10; return r === 0 ? '0' : (r > 0 ? '+' : '−') + Math.abs(r).toFixed(1); }
  function lvCell(x) { return '<td class="r n">' + (x.n ? '<b>' + x.met + '</b> of ' + x.n : '<span class="muted">–</span>') + '</td>'; }
  function liftVerdict(x) {
    if (x.owner === 'DA' && x.prioIdx == null) return '<span class="chip c-on">Duka Assistants</span>';
    if (x.lift == null || x.weeksPrio < 2) return '<span class="chip c-on">Not enough weeks</span>';
    return x.lift >= 0.08 ? '<span class="chip c-done">Clear lift</span>' : x.lift >= 0.03 ? '<span class="chip c-ahead">Small lift</span>' : '<span class="chip c-slip">No clear effect</span>';
  }
  function viewTrend() {
    var reg = sreg(), l = prios(), H = histFor(), ids, name, sub, u = trendUnit(), crumbs;
    var area = null, zone = null;
    if (u && u.zones) area = u; else if (u && u.tas) { zone = u; area = DATA.byId[u.areaId]; } else if (u) { zone = DATA.byId[u.zoneId]; area = DATA.byId[u.areaId]; }
    if (!u) { ids = idsOf(allZones(reg)); name = reg.name; sub = 'RM ' + reg.rm; }
    else if (u.zones) { ids = idsOf(u.zones); name = u.name; sub = 'AC ' + u.ac; }
    else if (u.tas) { ids = u.tas.map(function (t) { return t.id; }); name = u.name; sub = 'ZS ' + u.zs; }
    else { ids = [u.id]; name = u.name + ' · ' + u.territory; sub = 'Territory ' + u.territory; }
    var cb = [];
    if (S.role === 'rm') cb.push('<button class="btn small" data-act="tuset" data-id=""' + (!u ? ' aria-current="true"' : '') + '>' + esc(reg.name) + '</button>');
    if (area && S.role !== 'zs' && S.role !== 'ta') cb.push('<button class="btn small" data-act="tuset" data-id="' + area.id + '"' + (u === area ? ' aria-current="true"' : '') + '>' + esc(area.name) + '</button>');
    if (zone && S.role !== 'ta') cb.push('<button class="btn small" data-act="tuset" data-id="' + zone.id + '"' + (u === zone ? ' aria-current="true"' : '') + '>' + esc(zone.name) + '</button>');
    if (u && !u.zones && !u.tas) cb.push('<span class="btn small" aria-current="true">' + esc(u.name) + '</span>');
    crumbs = '<nav class="crumbs" aria-label="Unit">' + cb.join(' › ') + '</nav>';
    var U = WP.histUnit(H, ids);
    var h = '<p class="sub" style="margin-bottom:12px">How each week’s priorities went, over eight weeks. The latest week is the live data' + (S.day < 5 ? ' as of ' + DAYS[S.day] : '') + '; <b>the seven weeks before it are generated for the prototype</b>. The real tool reads them from the weekly snapshots and the priorities each RM published.</p>';
    h += '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:baseline"><div><h2 style="font-size:20px">' + esc(name) + '</h2><p class="sub">' + esc(sub) + ' · ' + ids.length + ' TA' + (ids.length > 1 ? 's' : '') + '</p></div>' + crumbs + '</div>';
    h += '<div class="tiles" style="margin-top:12px"><div class="tile"><div class="k">Average score, 8 weeks</div><div class="v">' + Math.round(U.avg) + '</div><div class="s">against the priorities set each week</div></div>' +
      '<div class="tile"><div class="k">Direction</div><div class="v">' + ptsTxt(U.trend) + ' pts</div><div class="s">last four weeks against the first four</div></div>' +
      '<div class="tile"><div class="k">Priorities delivered</div><div class="v">' + Math.round(U.hitRate * 100) + '%</div><div class="s">of weekly priorities where the unit reached 95% of the pace line</div></div>' +
      '<div class="tile"><div class="k">Lift when a priority</div><div class="v">' + (U.lift == null ? '–' : pctTxt(U.lift)) + '</div><div class="s">output in weeks a measure was a priority against weeks it was not</div></div></div>';
    h += '<div class="panel sec"><h3>Week by week</h3><div class="scroll" style="margin-top:8px"><table><thead><tr><th>Week of</th><th>Priorities set</th><th style="min-width:150px">Score</th><th class="r">Areas met</th><th class="r">Zones met</th><th class="r">Territories met</th><th class="r">Priorities delivered</th><th class="r">Against week before</th></tr></thead><tbody>';
    for (var i = U.weeks.length - 1; i >= 0; i--) {
      var w = U.weeks[i], prev = i > 0 ? U.weeks[i - 1].score : null;
      h += '<tr><td>' + w.label + (w.live ? ' <span class="chip c-on">' + (S.day < 5 ? 'in progress' : 'latest') + '</span>' : '') + '</td><td>' + w.prios.map(function (p) { return '<span class="wchip">' + pTag(p) + esc(p.title) + ' ' + p.weight + '%</span>'; }).join(' ') + '</td>' +
        '<td><div class="prog" style="margin:0"><div class="fill ' + fcls(statusFromScore(w.score)) + '" style="width:' + w.score + '%"></div></div><span class="sub"><b>' + Math.round(w.score) + '</b></span></td>' + lvCell(w.lv.areas) + lvCell(w.lv.zones) + lvCell(w.lv.tas) + '<td class="r n">' + w.hits + ' of ' + w.n + '</td><td class="r n"><b>' + (prev == null ? '–' : ptsTxt(w.score - prev)) + '</b></td></tr>';
    }
    h += '</tbody></table></div><p class="sub" style="margin-top:8px"><b>Met</b> means the unit reached 95% of the pace line on every priority it is accountable for that week. A territory is not accountable for duka work, which has its own set for the Duka Assistants. A dash means that level is not part of this view.</p></div>';
    h += '<div class="panel sec"><h3>Pillars each week’s priorities targeted</h3><p class="sub" style="margin-bottom:8px">Each priority belongs to a pillar. A cell shows the unit’s score on the priorities that targeted that pillar in that week (weight-averaged if there were two). An empty cell means the pillar was not a priority that week. Output lift compares the pillar’s output in the weeks it was targeted against the weeks it was not.</p><div class="scroll"><table class="pgrid"><thead><tr><th>Pillar</th>' + U.weeks.map(function (w) { return '<th class="c">' + esc(w.label) + (w.live ? '<span class="live">now</span>' : '') + '</th>'; }).join('') + '<th class="r">Weeks targeted</th><th class="r">Avg score</th><th class="r">Output lift</th></tr></thead><tbody>';
    U.pillars.forEach(function (pl) {
      h += '<tr' + (pl.weeksPrio === 0 ? ' class="muted"' : '') + '><td><span class="ptag pt-' + pl.key + '">' + esc(WP.PILLARS[pl.key].label) + '</span>' + (pl.owner === 'DA' ? ' <span class="muted" style="font-size:12px">Duka Assistants</span>' : '') + '</td>';
      U.weeks.forEach(function (w) {
        var c = w.pil && w.pil[pl.key];
        h += c ? '<td class="c"><span class="pcell ' + fcls(statusFromScore(c.score)) + '" title="' + esc(c.titles.join(', ')) + ' · ' + c.weight + '%">' + Math.round(c.score) + '</span></td>' : '<td class="c"><span class="pnone">·</span></td>';
      });
      h += '<td class="r n">' + pl.weeksPrio + ' of 8</td><td class="r n">' + (pl.avgScore == null ? '–' : Math.round(pl.avgScore)) + '</td><td class="r n"><b>' + (pl.lift == null || pl.weeksPrio < 2 ? '–' : pctTxt(pl.lift)) + '</b></td></tr>';
    });
    h += '</tbody></table></div><div class="legend" style="margin-top:8px"><span><span class="sw" style="background:var(--s-on)"></span>On track 95+</span><span><span class="sw" style="background:var(--s-slip)"></span>Slipping 82+</span><span><span class="sw" style="background:var(--s-behind)"></span>Behind 60+</span><span><span class="sw" style="background:var(--s-crit)"></span>Critical</span></div></div>';
    var ls = U.lifts.slice().sort(function (a, b) { return b.weeksPrio - a.weeksPrio; }), good = ls.filter(function (x) { return x.lift != null && x.weeksPrio >= 2; });
    h += '<div class="panel sec"><h3>How effective has setting priorities been?</h3><p class="sub" style="margin-bottom:8px">For each measure, the unit’s output in the weeks it was a priority against the weeks it was not, as a share of that TA’s usual week.</p><div class="scroll"><table><thead><tr><th>Measure</th><th>Pillar</th><th class="r">Weeks as a priority</th><th class="r">Output when a priority</th><th class="r">Output when not</th><th class="r">Lift</th><th>Verdict</th></tr></thead><tbody>';
    ls.forEach(function (x) {
      h += '<tr' + (x.weeksPrio === 0 ? ' class="muted"' : '') + '><td>' + esc(x.title) + '</td><td>' + pTag(x.metric) + '</td><td class="r n">' + x.weeksPrio + ' of 8</td><td class="r n">' + (x.prioIdx == null ? '–' : Math.round(x.prioIdx * 100)) + '</td><td class="r n">' + (x.nonIdx == null ? '–' : Math.round(x.nonIdx * 100)) + '</td><td class="r n"><b>' + (x.lift == null ? '–' : pctTxt(x.lift)) + '</b></td><td>' + liftVerdict(x) + '</td></tr>';
    });
    h += '</tbody></table></div>';
    if (good.length) h += '<p style="margin-top:10px">Across the ' + good.length + ' measures that were priorities for at least two weeks, output ran <b>' + pctTxt(U.lift) + '</b> higher in the weeks they were priorities.</p>';
    h += '<p class="note warn" style="margin-top:8px">A lift is not proof that the priority caused it. Season, weather and market days move output too, and the RM chooses what to prioritise. The real tool would flag the measures whose lift holds across many weeks, and the ones where it does not.</p></div>';

    if (S.role === 'ta') return h;
    var levels = S.role === 'rm' ? [['area', 'Areas'], ['zone', 'Zones'], ['ta', 'Territories']] : S.role === 'ac' ? [['zone', 'Zones'], ['ta', 'Territories']] : [['ta', 'Territories']], lv = S.tlevel || 'area', units = [];
    if (!levels.some(function (x) { return x[0] === lv; })) lv = levels[0][0];
    if (lv === 'area') reg.areas.forEach(function (a) { units.push({ n: a.name, s: 'AC ' + a.ac, ids: idsOf(a.zones), id: a.id }); });
    else if (lv === 'zone') allZones(reg).forEach(function (z) { units.push({ n: z.name, s: 'ZS ' + z.zs, ids: z.tas.map(function (t) { return t.id; }), id: z.id }); });
    else DATA.byId[S.zone].tas.forEach(function (t) { units.push({ n: t.territory, s: 'TA ' + t.name, ids: [t.id], id: t.id }); });
    h += '<div class="panel sec"><div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center"><h3>Every level, eight weeks</h3><div class="pills" role="group" aria-label="Level">';
    levels.forEach(function (x) { h += '<button class="pill" data-act="tlevel" data-id="' + x[0] + '" aria-pressed="' + (lv === x[0]) + '">' + x[1] + '</button>'; });
    h += '</div></div>';
    if (lv === 'ta') {
      h += '<div class="ctl" style="margin:10px 0 0"><label for="zoneSel" class="lab">Zone</label><select id="zoneSel">';
      reg.areas.forEach(function (a) { h += '<optgroup label="' + esc(a.name) + '">'; a.zones.forEach(function (x) { h += '<option value="' + x.id + '"' + (x.id === S.zone ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }); h += '</optgroup>'; });
      h += '</select></div>';
    }
    h += '<div class="scroll" style="margin-top:10px"><table><thead><tr><th>Unit</th><th>Score by week, oldest to latest</th><th class="r">Average</th><th class="r">Direction</th><th class="r">Priorities delivered</th><th class="r">Lift</th><th></th></tr></thead><tbody>';
    units.forEach(function (x) { x.U = WP.histUnit(H, x.ids); });
    units.sort(function (a, b) { return a.U.avg - b.U.avg; });
    units.forEach(function (x) {
      h += '<tr><td>' + esc(x.n) + '<div class="muted" style="font-size:12px">' + esc(x.s) + '</div></td><td>' + sparkWeeks(x.U) + '</td><td class="r n"><b>' + Math.round(x.U.avg) + '</b></td><td class="r n">' + ptsTxt(x.U.trend) + '</td><td class="r n">' + Math.round(x.U.hitRate * 100) + '%</td><td class="r n">' + (x.U.lift == null ? '–' : pctTxt(x.U.lift)) + '</td><td><button class="btn small" data-act="tuset" data-id="' + x.id + '">View</button></td></tr>';
    });
    h += '</tbody></table></div><p class="sub" style="margin-top:8px">Lowest average first. “View” shows that unit’s weeks and measures above.</p></div>';
    return h;
  }

  /* accepting or modifying the RM's priorities at area and zone level */
  /* weight acceptance runs per set: 'ta' for the TA set, 'duka' for the Duka Assistants' set */
  var ACC_SET = 'ta';
  function withSet(set, f) { var o = ACC_SET; ACC_SET = set; try { return f(); } finally { ACC_SET = o; } }
  function accList(regId) { return ACC_SET === 'duka' ? S.dprios[regId || S.region] : S.prios[regId || S.region]; }
  function eKey(unitId) { return unitId + '|' + ACC_SET; }
  function accKey(unitId) { return ACC_SET + '|' + unitId + '|' + JSON.stringify(accList(DATA.byId[unitId].regionId).map(function (p) { return [p.id, p.metric, p.target, p.deadline, p.weight]; })); }
  function peekAcc(unitId) { return S.acc[accKey(unitId)] || null; }
  function getAcc(unitId) {
    var k = accKey(unitId);
    if (!S.acc[k]) S.acc[k] = { key: k, set: ACC_SET, unit: unitId, status: 'proposed', weights: null, proposed: null, draft: null, reason: '', comment: '', log: [] };
    return S.acc[k];
  }
  function zoneWeights(regId, set) {
    if (set !== 'duka' && ACC_SET !== 'ta') return withSet('ta', function () { return zoneWeights(regId); });
    if (set === 'duka' && ACC_SET !== 'duka') return withSet('duka', function () { return zoneWeights(regId, 'duka'); });
    var out = {}, reg = DATA.byId[regId];
    reg.areas.forEach(function (a) {
      var aa = peekAcc(a.id), aw = aa && aa.status === 'active' && aa.weights ? aa.weights : null;
      a.zones.forEach(function (z) { var za = peekAcc(z.id), zw = za && za.status === 'active' && za.weights ? za.weights : null; var w = zw || aw; if (w) out[z.id] = w; });
    });
    return out;
  }
  function pendingAcc(regId) {
    var out = [];
    Object.keys(S.acc).forEach(function (k) {
      var a = S.acc[k]; if (a.status !== 'pending') return;
      var u = DATA.byId[a.unit]; if (!u || u.regionId !== regId || a.set !== ACC_SET || accKey(a.unit) !== a.key) return;
      out.push(a);
    });
    return out;
  }
  function approverOf(unit) { var reg = DATA.byId[unit.regionId]; return unit.zones ? { who: 'RM ' + reg.rm, role: 'rm' } : { who: 'AC ' + DATA.byId[unit.areaId].ac, role: 'ac' }; }
  function ownerOf(unit) { return unit.zones ? 'AC ' + unit.ac : 'ZS ' + unit.zs; }
  function accStatusChip(unitId) {
    var a = peekAcc(unitId);
    if (!a || a.status === 'proposed') return '<span class="muted">Not accepted yet</span>';
    if (a.status === 'active') return '<span class="chip c-done">' + (a.weights ? 'Modified' : 'Accepted') + '</span>';
    return '<span class="chip ' + PLAN_LABEL[a.status][1] + '">' + (a.status === 'pending' ? 'Waiting for ' + (approverOf(DATA.byId[unitId]).role === 'rm' ? 'RM' : 'AC') : PLAN_LABEL[a.status][0]) + '</span>';
  }
  function accFlags(l, ids, w) {
    var out = [];
    if (sum(w, function (x) { return x; }) !== 100) out.push({ level: 'warn', text: 'The weights total ' + sum(w, function (x) { return x; }) + '%. They must total 100.' });
    l.forEach(function (p, i) {
      var d = w[i] - p.weight, sc = scoreAt(ids, p, S.day);
      if (Math.abs(d) > 20) out.push({ level: 'warn', text: p.title + ': a change of ' + Math.abs(d) + ' points is more than the 20 allowed.' });
      else if (d <= -5 && sc < 82) out.push({ level: 'warn', text: p.title + ': weight goes from ' + p.weight + '% to ' + w[i] + '%, while the unit scores ' + Math.round(sc) + ' on it.' });
      else if (d >= 5 && sc >= 95) out.push({ level: 'info', text: p.title + ': weight goes up to ' + w[i] + '%, but the unit is already on track (score ' + Math.round(sc) + ').' });
    });
    return out;
  }
  function unitAcceptHTML(unit) {
    var reg = region(), dk = ACC_SET === 'duka', l = accList(), isArea = !!unit.zones, ids = isArea ? idsOf(unit.zones) : unit.tas.map(function (t) { return t.id; });
    var acc = getAcc(unit.id), ap = approverOf(unit), editing = S.accEdit === eKey(unit.id) && !!acc.draft, sa = ' data-set="' + ACC_SET + '"';
    var res = comp(S.region), rows = dk ? dasUnder(unit).map(function (o) { return res.byDA[o.id]; }) : ids.map(function (id) { return res.byTA[id]; }), fo = WP.focusOf(rows, l);
    // S02: the weights the plans actually use, and where they come from: the unit's own approved split,
    // else (for a zone) its area's approved split, else the RM's
    var aAcc = !isArea ? peekAcc(unit.areaId) : null, inh = aAcc && aAcc.status === 'active' && aAcc.weights ? aAcc.weights : null;
    var own = acc.status === 'active' && acc.weights ? acc.weights : null;
    var cur = own || inh || l.map(function (p) { return p.weight; });
    var curSrc = own ? 'this ' + (isArea ? 'area' : 'zone') + '’s approved split' : inh ? 'the area’s approved split' : 'the RM’s weights';
    var show = editing ? acc.draft : (acc.status === 'pending' || acc.status === 'returned') ? acc.proposed : cur;
    var st = editing ? 'Editing' : acc.status === 'proposed' ? 'Not accepted' : acc.status === 'active' ? (acc.weights ? 'Modified' : 'Accepted') : acc.status === 'pending' ? 'Waiting for ' + (ap.role === 'rm' ? 'RM' : 'AC') : PLAN_LABEL[acc.status][0];
    var cls = editing ? 'c-slip' : acc.status === 'proposed' ? 'c-on' : PLAN_LABEL[acc.status][1];
    var msg, btns = '';
    if (editing) { msg = 'Shift the weights, say why, and send them to ' + ap.who + '. They only apply once approved.'; btns = '<button class="btn small" data-act="accCancel"' + sa + '>Cancel</button> <button class="btn small" data-act="accReset"' + sa + '>Reset to the RM’s weights</button>'; }
    else if (acc.status === 'proposed') { msg = 'The RM’s priorities apply as set until you accept them or change the time split.'; btns = '<button class="btn solid" data-act="accAccept"' + sa + '>Accept as set</button> <button class="btn" data-act="accEdit"' + sa + '>Adjust the weights</button>'; }
    else if (acc.status === 'active') { msg = acc.weights ? 'Approved by ' + (acc.approvedBy || ap.who) + '. The ' + (dk ? 'Duka Assistants’' : 'TAs’') + ' plans now use these weights.' : 'You accepted the priorities as the RM set them.'; btns = '<button class="btn" data-act="accEdit"' + sa + '>Adjust the weights</button>'; }
    else if (acc.status === 'pending') { msg = 'Sent to ' + ap.who + '. The RM’s weights still apply until it is approved.'; btns = '<button class="btn" data-act="accWithdraw"' + sa + '>Withdraw and edit</button>'; }
    else { msg = ap.who + ' returned it' + (acc.comment ? ': “' + acc.comment + '”' : '.') + ' Change it and send it again, or accept the RM’s weights.'; btns = '<button class="btn solid" data-act="accEdit"' + sa + '>Edit again</button> <button class="btn" data-act="accAccept"' + sa + '>Accept as set</button>'; }
    var h = '<div class="panel' + (dk ? ' sec' : '') + '"><h3>' + (dk ? 'Duka priorities for ' : 'TA priorities for ') + esc(unit.name) + ' · ' + esc(ownerOf(unit)) + '</h3><p class="sub" style="margin-bottom:10px">' + (dk ? rows.length + ' Duka Assistants. Weights decide how a Duka Assistant’s time is split between the duka priorities.' : ids.length + ' TAs. Weights decide how a TA’s time is split between the priorities.') + ' You can move each weight by up to 20 points. Targets and deadlines stay the RM’s, and scores are still measured against the RM’s weights.</p>';
    h += '<div class="banner ' + (editing ? 'pending' : acc.status) + '"><div class="bhead"><span class="chip ' + cls + '">' + st + '</span><span class="sub">' + esc(msg) + '</span></div><div class="bact">' + btns + '</div></div>';
    if (S.accErr[eKey(unit.id)]) h += '<p class="note warn" role="alert" style="margin-top:10px">' + esc(S.accErr[eKey(unit.id)]) + '</p>';
    h += '<div class="scroll" style="margin-top:12px"><table><thead><tr><th>Priority</th><th class="r">RM’s weight</th><th>Where the unit stands</th><th class="r">Time the data calls for</th><th class="r">' + (editing ? 'Your weight' : (acc.status === 'pending' || acc.status === 'returned') ? 'Proposed' : 'Weight in use<br><span class="muted" style="text-transform:none;letter-spacing:0;font-weight:400">from ' + curSrc + '</span>') + '</th></tr></thead><tbody>';
    l.forEach(function (p, i) {
      var sc = scoreAt(ids, p, S.day), sst = statusFromScore(sc), it = fo.items[i];
      h += '<tr><td>' + esc(p.title) + '<div class="muted" style="font-size:12px">' + esc(targetText(p)) + '</div></td><td class="r n">' + p.weight + '%</td><td><span class="chip ' + ST[sst][1] + '">' + SC_LABEL[sst] + '</span> <span class="num">' + Math.round(sc) + '</span></td><td class="r n">' + (it.share == null ? '–' : Math.round(it.share) + '%') + '</td><td class="r n">' +
        (editing ? '<input type="number" min="0" max="100" step="5" class="awin" data-set="' + ACC_SET + '" data-aw="' + i + '" value="' + acc.draft[i] + '" aria-label="Weight for ' + esc(p.title) + '">' : '<b>' + show[i] + '%</b>' + (show[i] !== p.weight ? ' <span class="muted">(' + (show[i] > p.weight ? '+' : '−') + Math.abs(show[i] - p.weight) + ')</span>' : '')) + '</td></tr>';
    });
    var tot = sum(show, function (x) { return x; });
    h += '<tr><td><b>Total</b></td><td class="r n">100%</td><td></td><td></td><td class="r n"><b class="' + (tot === 100 ? '' : 'bad') + '">' + tot + '%</b></td></tr></tbody></table></div>';
    if (editing || acc.status === 'pending' || acc.status === 'returned') {
      var fl = accFlags(l, ids, show);
      h += fl.length ? '<ul class="flags">' + fl.map(function (f) { return '<li class="' + f.level + '">' + esc(f.text) + '</li>'; }).join('') + '</ul>' : '<p class="sub" style="margin-top:8px">No flags. The change fits where the unit stands.</p>';
    }
    if (editing) h += '<label class="field" style="margin-top:12px"><span>Why are you changing it?</span><textarea id="accReason" data-set="' + ACC_SET + '" rows="3" placeholder="For example: most farmers here are already enrolled, so repayment needs the time.">' + esc(acc.reason) + '</textarea></label><div style="margin-top:10px"><button class="btn solid" data-act="accSend"' + sa + '>Send to ' + esc(ap.who) + '</button></div>';
    else if (acc.reason && acc.status !== 'proposed') h += '<p class="sub" style="margin-top:10px"><b>Reason:</b> ' + esc(acc.reason) + '</p>';
    if (acc.log.length) h += '<p class="sub" style="margin-top:10px"><b>History:</b> ' + acc.log.map(esc).join(' · ') + '</p>';
    return h + '</div>';
  }
  function proposalsHTML(list, title, lead) {
    var l = accList(), sa = ' data-set="' + ACC_SET + '"', h = '<div class="panel sec"><h3>' + esc(title) + (ACC_SET === 'duka' ? ' (duka priorities)' : '') + '</h3><p class="sub" style="margin-bottom:8px">' + esc(lead) + '</p>';
    if (!list.length) return h + '<p class="empty">Nothing is waiting.</p></div>';
    list.forEach(function (a) {
      var u = DATA.byId[a.unit], ids = u.zones ? idsOf(u.zones) : u.tas.map(function (t) { return t.id; }), fl = accFlags(l, ids, a.proposed);
      h += '<div class="appr"><div class="ahead"><b>' + esc(u.name) + '</b><span class="muted">' + esc(ownerOf(u)) + '</span><span class="chip c-slip">Waiting</span></div><p><b>Reason:</b> ' + esc(a.reason) + '</p>' +
        '<p class="sub">' + l.map(function (p, i) { return esc(p.title) + ' ' + p.weight + '% → <b>' + a.proposed[i] + '%</b>'; }).join(' · ') + '</p>' +
        (fl.length ? '<ul class="flags">' + fl.map(function (f) { return '<li class="' + f.level + '">' + esc(f.text) + '</li>'; }).join('') + '</ul>' : '') +
        '<div class="arow"><button class="btn solid small" data-act="accApprove"' + sa + ' data-id="' + a.unit + '">Approve</button><label class="sr" for="acm' + eKey(a.unit) + '">Comment</label><input type="text" id="acm' + eKey(a.unit) + '" placeholder="Comment (needed to return it)" data-set="' + ACC_SET + '" data-acm="' + a.unit + '" value="' + esc(a.draftComment || '') + '"><button class="btn small" data-act="accReturn"' + sa + ' data-id="' + a.unit + '">Return</button></div>' +
        (S.accErr[eKey(a.unit)] ? '<p class="note warn" role="alert" style="margin-top:6px">' + esc(S.accErr[eKey(a.unit)]) + '</p>' : '') + '</div>';
    });
    return h + '</div>';
  }
  function statusTable(reg, onlyArea) {
    var h = '<div class="panel sec"><h3>' + (ACC_SET === 'duka' ? 'Duka priorities: acceptance' : 'TA priorities: acceptance') + ' across ' + (onlyArea ? esc(onlyArea.name) : 'the region') + '</h3><div class="scroll" style="margin-top:8px"><table><thead><tr><th>Unit</th><th>Owner</th><th>Status</th><th>Weights in use</th></tr></thead><tbody>';
    var l = accList();
    function row(u, ind) {
      var a = peekAcc(u.id), w = a && a.status === 'active' && a.weights ? a.weights : null;
      return '<tr><td class="' + ind + '">' + esc(u.name) + '</td><td>' + esc(ownerOf(u)) + '</td><td>' + accStatusChip(u.id) + '</td><td class="n">' + (w ? w.map(function (x) { return x + '%'; }).join(' / ') : '<span class="muted">' + l.map(function (p) { return p.weight + '%'; }).join(' / ') + ' (RM)</span>') + '</td></tr>';
    }
    reg.areas.forEach(function (a) { if (onlyArea && onlyArea.id !== a.id) return; if (!onlyArea) h += row(a, ''); a.zones.forEach(function (z) { h += row(z, onlyArea ? '' : 'ind1'); }); });
    return h + '</tbody></table></div><p class="sub" style="margin-top:8px">A zone’s own weights win over its area’s. Where neither changed anything, the RM’s weights apply.</p></div>';
  }
  function viewAccept() {
    var reg = region(), l = prios(), role = S.role;
    var area = sArea(), zone = sZone();
    var h = '<p class="sub" style="margin-bottom:12px">The RM publishes the week’s priorities. Each AC and ZS can accept them as set, or shift the weights for their own area or zone when local facts call for it. A change goes up one level for approval and only then reaches the TAs’ plans.</p>';
    h += '<div class="panel"><h3>Priorities for the week, set by ' + esc(reg.rm) + '</h3><div class="scroll" style="margin-top:8px"><table><thead><tr><th>Priority</th><th class="r">Weight</th><th>Target</th></tr></thead><tbody>';
    l.forEach(function (p) { h += '<tr><td>' + esc(p.title) + '</td><td class="r n">' + p.weight + '%</td><td>' + esc(targetText(p)) + '</td></tr>'; });
    h += '</tbody></table></div></div>';
    h += '<p class="note" style="margin-top:14px"><b>' + (role === 'rm' ? 'Regional Manager view.' : role === 'ac' ? 'Area Coordinator view.' : 'Zone Supervisor view.') + '</b> ' + (role === 'rm' ? 'You approve the time splits your ACs propose.' : role === 'ac' ? 'You accept or change the split for your area, and approve proposals from your ZSs.' : 'You accept or change the split for your zone. Your AC approves a change.') + ' Use “Viewing as” at the top to try another role.</p>';
    if (role === 'rm') {
      h += proposalsHTML(pendingAcc(S.region).filter(function (a) { return !!DATA.byId[a.unit].zones; }), 'Area proposals waiting for you', 'Each AC has asked to change the time split for their area.');
      h += statusTable(reg, null);
    } else if (role === 'ac') {
      h += unitAcceptHTML(area);
      h += proposalsHTML(pendingAcc(S.region).filter(function (a) { var u = DATA.byId[a.unit]; return !u.zones && u.areaId === area.id; }), 'Zone proposals waiting for you', 'Each ZS in ' + area.name + ' has asked to change the time split for their zone.');
      h += statusTable(reg, area);
    } else {
      h += unitAcceptHTML(zone);
    }
    return h;
  }

  /* data spec */
  function compactJSON(o) {
    return JSON.stringify(o, null, 1).replace(/\[\s*(-?\d[\d,\s]*?)\s*\]/g, function (m, a) { return '[' + a.replace(/\s+/g, ' ') + ']'; });
  }
  function resetHTML() {
    if (!SAVE.db || SAVE.status === 'readonly') return '';
    return '<div class="panel sec"><h3>Start again from the sample data</h3><p class="sub" style="margin:6px 0 10px">Clears every saved priority, planned week, weight change and plan for everyone who uses this page.</p>' +
      (S.confirmReset ? '<div class="planhd"><b>Clear everything for everyone?</b><button class="btn solid" data-act="resetYes">Yes, clear it</button><button class="btn" data-act="resetNo">Keep my changes</button></div>' : '<button class="btn" data-act="resetAsk">Clear saved changes</button>') + '</div>';
  }
  function viewData() {
    var tas = DATA.tas, ta = DATA.byId[S.ta] || tas[0], ng = sum(tas, function (t) { return t.groups.length; });
    var areas = sum(DATA.regions, function (r) { return r.areas.length; }), zones = sum(DATA.regions, function (r) { return sum(r.areas, function (a) { return a.zones.length; }); });
    var rows = [
      ['Org unit and person', 'region, area, zone, territory ids and names; person id, role, manager, language', 'Asili Regional Staff Placement sheet, Regional Architecture tab (kept by HR and Operations)', DATA.regions.length + ' regions, ' + areas + ' areas, ' + zones + ' zones, ' + tas.length + ' territories (' + tas.filter(function (t) { return t.vacant; }).length + ' vacant), one Duka Assistant per zone. Structure from the sheet; people made up'],
      ['Zone settings', 'minimum territory credit, minimum repaid %, duka open day, Rahisi calendar variant', 'Regional Architecture tab', 'Minimum territory credit is each territory’s season credit sales target (KES 1,000,000 to 2,000,000)'],
      ['Season targets', 'per TA: clients, groups, GLs to scope; KES due on the credit portfolio', 'Season plan and the Healthy Path sheet', 'e.g. ' + ta.name + ': ' + ta.season.clients + ' clients, ' + ta.season.groups + ' groups, ' + ta.season.scoped + ' GLs, KES ' + ta.due.toLocaleString('en-US') + ' due'],
      ['Standing at the start of the week', 'per TA and measure: units achieved so far this season', 'Enrolment and repayment trackers', 'e.g. ' + ta.name + ': ' + ta.A0.clients + ' clients, ' + ta.A0.groups + ' groups, KES ' + ta.A0.repaid.toLocaleString('en-US') + ' repaid'],
      ['Daily activity', 'date, TA, measure, units done', 'Activity forms in FieldPro, later FieldSmart', 'Mon to Sat for every TA and measure, ' + (tas.length * 6 * Object.keys(M).length).toLocaleString('en-US') + ' daily values'],
      ['Headroom', 'per TA: clients and groups still available to enrol; GLs still to scope', 'Farmer and group registry', 'e.g. ' + ta.name + ': ' + ta.pool.clients + ' clients, ' + ta.pool.groups + ' groups'],
      ['Groups in the portfolio', 'name, village, members, not yet enrolled, arrears KES, days since last contact', 'Group registry and repayment tracker', ng.toLocaleString('en-US') + ' groups, ' + ta.groups.length + ' per TA'],
      ['Pace line', 'share of the week’s requirement expected by each day, up to the deadline', 'Healthy Path sheet for percentage targets; a straight line to the deadline here', 'Mon 20%, Tue 40%, Wed 60%, Thu 80%, Fri 100% for a Friday deadline'],
      ['Priority (set by the RM)', 'measure, target, deadline, weight, optional daily norm, the RM’s sentence, lines for AC, ZS and TA', 'Entered by the RM', DATA.regions.length + ' regions, 3 or 4 priorities each'],
      ['Plan approval record', 'TA, day, status (recommended, active, waiting, returned), edited blocks, TA’s reason, ZS comment, who decided and when', 'Written by the tool, read by the ZS', 'Kept in the browser here; one record per TA per day and set of priorities'],
      ['Weekly history and results', 'per TA and measure: closed weekly totals for at least four weeks before, the week’s final result; which priorities were published each week, with dates', 'Weekly snapshot taken at Saturday close', 'Generated here: eight weeks, the latest is the live activity and the seven before it are made up'],
      ['Priority acceptance record', 'unit (area or zone), week, status (not accepted, accepted, modified, waiting, returned), proposed weights, reason, approver’s comment, who decided and when', 'Written by the tool, read by the next level up', 'Kept in the browser here; one record per area or zone per week'],
      ['Allocation (engine output)', 'unit, priority, requirement, expected by now, done, distance, assigned to finish, status, rule applied', 'Calculated', 'Every number on the cascade and TA week tabs']
    ];
    var h = '<p class="sub" style="margin-bottom:12px">The prototype runs on generated data with a fixed seed, so every number is repeatable. Each row says what the real tool would read and from where.</p><div class="panel"><div class="scroll"><table><thead><tr><th>Entity</th><th>Fields</th><th>Likely source</th><th>In this prototype</th></tr></thead><tbody>';
    rows.forEach(function (x) { h += '<tr><td><b>' + esc(x[0]) + '</b></td><td>' + esc(x[1]) + '</td><td>' + esc(x[2]) + '</td><td>' + esc(x[3]) + '</td></tr>'; });
    h += '</tbody></table></div></div><div class="grid2 sec"><div class="panel"><h3>How the numbers are made</h3><ul class="brief" style="margin-top:8px">' +
      '<li><b>Need</b><span>Target minus where the TA started the week. A % target is applied to that TA’s season target (or KES due for repayment).</span></li>' +
      '<li><b>Pace</b><span>Need times the pace line for today. Distance is done minus pace.</span></li>' +
      '<li><b>Status</b><span>Distance as a share of need: 8% or more above is ahead, within 8% on pace, to 25% below slipping, to 50% behind, beyond that critical.</span></li>' +
      '<li><b>Assigned</b><span>For trajectory priorities, the zone’s remaining gap is shared between TAs who are behind in proportion to headroom, capped by each TA’s own shortfall. Rate and per-person priorities are not shared.</span></li>' +
      '<li><b>Score</b><span>Sum of weight times progress against pace, capped at 100% per priority.</span></li>' +
      '<li><b>Time</b><span>38 productive hours a week (7 a day, 3 on Saturday). Budget is hours times weight. Hours per unit: client 0.6, group 4.5, GL scoped 1.1, KES 20,000 collected 1, HVC visit 0.5, module 1.5, call 0.25. Duka work takes no TA time. Duka Assistants (one per zone, at its duka, a separate branch under the ZS) sell for cash and look after duka stock. They have their own priority set with its own weights: cash sales (KES 25,000 an hour), TMS validations (0.4 h each), inventory variances (1.25 h each), seed expiry risks (0.75 h each) and compliance visits (1 h each). Their plans go to the ZS for approval like a TA’s.</span></li></ul></div>' +
      '<div class="panel"><h3>Sample record: ' + esc(ta.name) + '</h3><p class="sub">One TA as the engine reads it.</p><pre><code>' + esc(compactJSON({ id: ta.id, name: ta.name, zone: ta.zoneId, territory: ta.territory, season: ta.season, due: ta.due, startOfWeek: ta.A0, headroom: ta.pool, dailyClients: ta.daily.clients, dailyRepaid: ta.daily.repaid, groups: ta.groups.slice(0, 2) })) + '</code></pre></div></div>' +
      '<p class="footer">Regions, areas, zones, territories, minimum territory credit and minimum repaid % follow the Asili regional architecture (Regional Staff Placement sheet, 10 March 2026). Every person, every name and every other figure is made up for the prototype. Regional priorities for Mount Kenya and Lower Western follow the style of the weekly notes; the other regions are illustrative.</p>';
    return h;
  }

  /* ---------- simple views: one home per role, walked down Region > Area > Zone > Territory ---------- */
  function sDa() { var d = S.sDa && DATA.byId[S.sDa]; return d && d.role === 'DA' && d.regionId === S.region ? d : allZones(region())[0].das[0]; }
  function levelOf(u) { return u.areas ? 'Region' : u.zones ? 'Area' : u.tas ? 'Zone' : u.role === 'DA' ? 'Duka Assistant' : 'Territory'; }
  function unitName(u) { return u.areas || u.zones || u.tas ? u.name : u.role === 'DA' ? u.name : u.territory; }
  function personOf(u) { return u.areas ? 'RM ' + u.rm : u.zones ? 'AC ' + u.ac : u.tas ? 'ZS ' + u.zs : u.role === 'DA' ? 'Duka Assistant, ' + DATA.byId[u.zoneId].name : u.vacant ? 'Vacant: no TA' : (u.staff === 'IC' ? 'IC ' : 'TA ') + u.name; }
  function homeUnit() { return S.role === 'ac' ? sArea() : S.role === 'zs' ? sZone() : S.role === 'ta' ? sTa() : S.role === 'da' ? sDa() : region(); }
  function pathOf(u) {
    if (u.areas) return [u];
    if (u.zones) return [DATA.byId[u.regionId], u];
    if (u.tas) return [DATA.byId[u.regionId], DATA.byId[u.areaId], u];
    return [DATA.byId[u.regionId], DATA.byId[u.areaId], DATA.byId[u.zoneId], u];
  }
  function curUnit() {
    var h = homeUnit(), u = S.at && DATA.byId[S.at];
    if (u && u.regionId !== undefined || u && u.areas) { if (pathOf(u).some(function (x) { return x.id === h.id; })) return u; }
    return h;
  }
  function idsUnder(u) {
    if (u.role === 'DA') return [];
    if (u.areas) return idsOf(allZones(u));
    if (u.zones) return idsOf(u.zones);
    if (u.tas) return idsOf([u]);
    return [u.id];
  }
  /* two workforces, two scores: TAs (credit sales and extension) on the TA set, Duka Assistants (cash sales) on the duka set */
  function scoreOf(u) {
    if (u.role === 'DA') return comp(S.region).byDA[u.id].score;
    return unitScore(idsUnder(u), S.day);
  }
  function dasUnder(u) { var z = u.areas ? allZones(u) : u.zones ? u.zones : u.tas ? [u] : []; var o = []; z.forEach(function (x) { x.das.forEach(function (d) { o.push(d); }); }); return o; }
  function dukaScoreOf(u) {
    if (u.role === 'DA') return comp(S.region).byDA[u.id].score;
    var d = dasUnder(u), c = comp(S.region); if (!d.length || !dprios().length) return null;
    return sum(d, function (x) { return c.byDA[x.id].score; }) / d.length;
  }
  function prioScore(u, p) {
    if (u.role === 'DA') return isDA(p) ? comp(S.region).byDA[u.id].calcs[p.id].paceProg * 100 : null;
    if (isDA(p)) { var d = dasUnder(u), c = comp(S.region); return d.length ? sum(d, function (x) { return c.byDA[x.id].calcs[p.id].paceProg; }) / d.length * 100 : null; }
    return scoreAt(idsUnder(u), p, S.day);
  }
  function childrenOf(u) {
    if (u.areas) return u.areas;
    if (u.zones) return u.zones;
    if (u.tas) return u.tas.concat(dprios().length ? u.das : []);
    return [];
  }
  function weakest(u, set) {
    var w = null, ws = 1e9;
    (set || (u.role === 'DA' ? dprios() : prios())).forEach(function (p) { var v = prioScore(u, p); if (v != null && v < ws) { ws = v; w = p; } });
    return w ? { p: w, v: ws } : null;
  }
  function amt(metric, x) { return M[metric].unit === 'KES' ? withUnit(metric, x) : Math.round(x).toLocaleString('en-GB') + ' ' + (Math.round(x) === 1 ? M[metric].unit.replace(/s$/, '') : M[metric].unit); }
  function stateLine(v) { var st = statusFromScore(v); return '<span class="chip ' + ST[st][1] + '">' + SC_LABEL[st] + '</span>'; }
  function upTo() { return 'up to ' + DAYS_LONG[S.day]; }
  var DAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function sayOf(v) { var st = statusFromScore(v); return st === 'on' ? 'on track' : st === 'slip' ? 'a little behind' : st === 'behind' ? 'behind' : 'well behind'; }
  function scoreBox(label, v) { return '<div class="badge-score"><span class="bs-ring"><b class="num">' + Math.round(v) + '</b></span><span class="bs-t"><small>' + label + '</small>' + stateLine(v) + '</span></div>'; }
  function arc(t) { return '<span class="arc">' + t + '<svg viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true"><path d="M3 10 Q50 1 97 10"/></svg></span>'; }
  var LEAF = '<svg class="leaf" viewBox="0 0 120 120" aria-hidden="true"><path d="M20 104C24 52 54 22 106 16c-4 52-34 84-86 88z"/><path d="M20 104C46 78 68 56 92 30"/><path d="M44 80l-2-20M60 64l-1-18M74 50l-1-14M44 80l18 0M60 64l16 1"/></svg>';
  function unitCard(u) {
    var unitLv = !!(u.areas || u.zones || u.tas), v = scoreOf(u), dv = unitLv ? dukaScoreOf(u) : null, w = weakest(u), dw = unitLv && dv != null ? weakest(u, dprios()) : null;
    var who = u.role === 'DA' ? 'Duka work is ' : unitLv ? 'TA work is ' : 'This territory is ';
    var say = who + arc(sayOf(v)) + ', ' + upTo() + '.' + (w && w.v < 95 ? ' Most help needed on <b>' + esc(w.p.title) + '</b>.' : '');
    if (dv != null) say += '<br>Duka work is ' + sayOf(dv) + '.' + (dw && dw.v < 95 ? ' Most help needed on <b>' + esc(dw.p.title) + '</b>.' : '');
    return '<section class="poster" aria-label="' + esc(levelOf(u)) + '">' + LEAF + '<div class="po-main"><div class="po-id"><span class="po-lv">' + esc(levelOf(u)) + '</span><h1>' + esc(unitName(u)) + '</h1><span class="po-who">' + esc(personOf(u)) + '</span></div>' +
      '<div class="po-scores">' + scoreBox(u.role === 'DA' ? 'Duka' : unitLv ? 'TAs' : 'Score', v) + (dv != null ? scoreBox('Duka', dv) : '') + '</div></div>' +
      '<p class="po-say">' + say + '</p>' + rankLine(u) + archLine(u) + '<p class="po-fresh">Data as of ' + DAYS_LONG[Math.min(S.day, 5)] + ' 6pm · made-up data</p></section>';
  }
  /* what the regional architecture says about a zone or territory: minimum territory credit, minimum repaid, duka day, vacancies */
  function archLine(u) {
    var z = u.tas ? u : u.zoneId && !u.role ? DATA.byId[u.zoneId] : null;
    if (u.zones) { var vz = sum(u.zones, function (x) { return x.nVac || 0; }), nt = sum(u.zones, function (x) { return x.tas.length; });
      return '<p class="po-fresh">' + u.zones.length + ' zones · ' + nt + ' territories' + (vz ? ' · ' + vz + ' vacant' : '') + '</p>'; }
    if (u.areas) { var zs = allZones(u), v = sum(zs, function (x) { return x.nVac || 0; });
      return '<p class="po-fresh">' + u.areas.length + ' areas · ' + zs.length + ' zones · ' + sum(zs, function (x) { return x.tas.length; }) + ' territories' + (v ? ' · ' + v + ' vacant' : '') + '</p>'; }
    if (!z) return '';
    var bits = ['Minimum territory credit KES ' + (z.mtc || 0).toLocaleString('en-US'), 'minimum repaid ' + z.minRepaid + '%'];
    if (u.tas) { bits.push(u.tas.length + (u.tas.length === 1 ? ' territory' : ' territories') + (z.nVac ? ', ' + z.nVac + ' vacant' : '')); bits.push('duka open weekdays and ' + z.dukaDay); if (z.variant !== 'Standard') bits.push('Rahisi ' + z.variant); }
    else if (u.vacant) bits.unshift('Vacant: no TA this week');
    else if (u.staff === 'IC') bits.unshift('Independent contractor');
    return '<p class="po-fresh">' + esc(bits.join(' · ')) + '</p>';
  }
  function prioLine(u, p) {
    var v = prioScore(u, p), m = M[p.metric];
    if (v == null) {
      var z = DATA.byId[u.zoneId] || u;
      return '<li class="pl na">' + pIcon(p) + '<div class="pl-b"><div class="pl-t"><b>' + esc(p.title) + '</b></div><p class="pl-s">Done by the Duka Assistants in ' + esc(z.name) + ': ' + z.das.map(function (o) { return esc(o.name); }).join(' and ') + '. Not part of this territory’s score.</p></div></li>';
    }
    var rows = u.role === 'DA' ? [comp(S.region).byDA[u.id]] : idsUnder(u).map(function (id) { return comp(S.region).byTA[id]; });
    var a = WP.aggregate(rows, p), st = statusFromScore(v);
    var who = '';
    var left = rows.length === 1 ? Math.max(0, a.need - a.gain) : a.ask, by = ' by ' + DAYS_LONG[p.deadline];
    var sofar = (a.gain > a.need ? 'Done so far: ' + amt(p.metric, a.gain) + ', more than the ' + amt(p.metric, a.need) + ' needed in total.' : 'Done so far: ' + amt(p.metric, a.gain) + ' of ' + amt(p.metric, a.need) + '.') +
      (left <= 0.5 ? ' Nothing more is needed.' : rows.length === 1 ? ' Still to do' + by + ': ' + amt(p.metric, left) + '.' : ' Still owed' + by + ' by those behind: ' + amt(p.metric, left) + '.');
    var ul = unitLevelHTML(u, p, rows);
    return '<li class="pl">' + pIcon(p) + '<div class="pl-b"><span class="pl-p">' + esc(WP.PILLARS[WP.pillarOfP(p)].label) + '</span><div class="pl-t"><b>' + esc(p.title) + '</b><span class="pl-w">' + p.weight + '%</span></div>' +
      '<p class="pl-s">' + sofar + who + '</p>' + ul + (WP.kindOf(p) === 'rule' ? ruleDetail(u, p, rows) : '') + (S.role !== 'rm' && p.aud[S.role.toUpperCase()] ? '<p class="pl-s pl-you"><b>Your part:</b> ' + esc(p.aud[S.role.toUpperCase()]) + '</p>' : '') + howHTML(p.how) +
      '<div class="pl-bar"><i class="' + fcls(st) + '" style="width:' + Math.min(100, v) + '%"></i></div>' +
      '<details><summary>How is this worked out?</summary><p>' + esc(p.text) + '</p><p>Target: ' + esc(targetText(p)) + '. Weight ' + p.weight + '% of the ' + (isDA(p) ? 'duka' : 'TA') + ' set.</p>' +
      '<p>By ' + DAYS_LONG[S.day] + ' about ' + amt(p.metric, a.expected) + ' should be done to keep pace for the deadline. ' + (rows.length > 1 && pooled(p) ? 'This target is set for each ' + LV_WORD[WP.levelOf(p)] + ', so the number (' + Math.round(v) + ') is the unit’s total done against its total pace line, at most 100: a TA ahead of their part covers for one behind.' : rows.length > 1 ? 'The number (' + Math.round(v) + ') is the average of each person’s score, where each person counts at most 100: someone far ahead cannot cover for someone behind. That is why the totals can look met while the score is below 100.' : 'The number (' + Math.round(v) + ') is how much of that is done, out of 100.') + '</p><p><b>Behind</b> means below today’s pace line for the deadline, not below the final target.</p></details>' + (WP.pillarOfP(p) === 'enrolment' ? farmLink('Plan with farmers in the Farm Planner') : '') + '</div><div class="pl-r"><span class="pl-n num">' + Math.round(v) + '</span>' + stateLine(v) + '</div></li>';
  }
  /* a target set above the TA: is it met at that level, who is still behind their part, and how the split was set */
  function unitLevelHTML(u, p, rows) {
    if (!pooled(p) || isDA(p)) return '';
    var res = comp(S.region), lv = WP.levelOf(p), ua = res.unitAlloc[u.id] && res.unitAlloc[u.id][p.id], h = '';
    if (ua) {
      h += '<p class="pl-s ul-met' + (ua.met ? ' ok' : '') + '">' + (ua.met ? '<b>Met for the ' + LV_WORD[lv] + '</b>: ' + amt(p.metric, ua.gain) + ' of ' + amt(p.metric, ua.need) + '.' + (ua.behind ? ' ' + ua.behind + ' of ' + ua.n + ' TAs are still behind their own part; nothing more is asked of them this week.' : '') + (WP.typeOf(p) === 'floor' ? ' More is welcome: spare time goes to it.' : '')
        : 'The ' + LV_WORD[lv] + ' still owes <b>' + amt(p.metric, ua.gap) + '</b> this week, shared among its ' + ua.behind + ' TAs who are behind their part.' + (ua.unabsorbed > 0.5 ? ' ' + amt(p.metric, ua.unabsorbed) + ' cannot be assigned.' : '')) + '</p>';
    } else if (rows.length > 1 || u.tas || u.zones) {
      var sp = res.splits[p.id], part = sp && sp.units[u.id];
      if (part) h += '<p class="pl-s">Part of the ' + LV_WORD[lv] + ' target: <b>' + amt(p.metric, part.amount - (WP.kindOf(p) === 'season' ? sum(rows, function (r) { return r.calcs[p.id].A0; }) : 0)) + '</b> for ' + esc(unitName(u)) + ', ' + (part.set ? 'as set by ' + esc(splitWho(u)) : 'from the data') + '.</p>';
    }
    if (rows.length === 1) { var c = rows[0].calcs[p.id]; h += '<p class="pl-s">Your part of the ' + LV_WORD[lv] + ' target: <b>' + amt(p.metric, c.need) + '</b>.</p>'; }
    return h;
  }
  /* who set the split for the units under u's parent */
  function splitWho(u) { var par = u.zoneId && u.tas == null ? DATA.byId[u.zoneId] : u.areaId ? DATA.byId[u.areaId] : u.regionId ? DATA.byId[u.regionId] : null; return par ? personOf(par) : 'the RM'; }
  /* the split screen: the RM splits a region target among areas, the AC an area's part among zones, the ZS a zone's among TAs */
  var LV_RANK = { ta: 0, zone: 1, area: 2, region: 3 };
  function splitHTML(u) {
    var rank = u.areas ? 3 : u.zones ? 2 : u.tas ? 1 : 0;
    var list = prios().filter(function (p) { return pooled(p) && LV_RANK[WP.levelOf(p)] >= rank; });
    if (!list.length || !rank || S.wk !== 1) return '';
    var res = comp(S.region), kids = WP.kidsOf(u), mine = S.role === (rank === 3 ? 'rm' : rank === 2 ? 'ac' : 'zs');
    var h = '<section class="sec">' + secHead('pin', 'What your team needs', 'Targets set for ' + (rank === 1 ? 'the zone' : rank === 2 ? 'the area' : 'the region') + ' or above, split to ' + (rank === 1 ? 'your TAs' : rank === 2 ? 'your zones' : 'the areas') + '. The engine proposes a split from the data; ' + (mine ? 'you can change it for your team.' : 'the ' + (rank === 3 ? 'RM' : rank === 2 ? 'AC' : 'ZS') + ' can change it.'), list.length);
    list.forEach(function (p) {
      var sp = res.splits[p.id], tot = sp.units[u.id] ? sp.units[u.id].amount : 0, ov = splits()[p.id] && splits()[p.id][u.id], key = S.region + '|' + p.id + '|' + u.id, by = S.splitBy[key];
      var season = WP.kindOf(p) === 'season', wOf = function (k) { return sum(WP.tasOf(k), function (t) { var x = WP.dataOf(t, p); return x == null ? 1 : x; }); }, W = sum(kids, wOf);
      var rowsOf = function (k) { return WP.tasOf(k).map(function (t) { return res.byTA[t.id]; }); };
      h += '<article class="panel usplit"><div class="sp-h"><b>' + esc(p.title) + '</b> <span class="muted">' + esc(targetText(p)) + '</span></div>' +
        '<p class="sub">' + esc(unitName(u)) + (season ? ' has to reach ' : ' needs ') + '<b>' + esc(amt(p.metric, tot)) + '</b>' + (season ? ' in total (the season so far counts)' : '') + '. ' + (ov ? 'Split set by ' + esc(by ? by.by : 'you') + '.' : 'Split by ' + (M[p.metric].of ? 'each one’s share of ' + esc(WP.BASES[M[p.metric].of].short) : 'equal parts') + ', from the data.') + '</p>' +
        '<div class="scroll"><table class="sp-t"><thead><tr><th>' + (rank === 1 ? 'Territory · TA' : rank === 2 ? 'Zone' : 'Area') + '</th><th class="r">From the data</th><th class="r">Part</th><th class="r">Done so far</th><th class="r">Still owed</th></tr></thead><tbody>';
      kids.forEach(function (k) {
        var dataPart = W > 0 ? tot * wOf(k) / W : tot / kids.length, cur = sp.units[k.id] ? sp.units[k.id].amount : dataPart, rr = rowsOf(k);
        var done = sum(rr, function (r) { return r.calcs[p.id].gain + (season ? r.calcs[p.id].A0 : 0); }), owed = Math.max(0, cur - done);
        var shown = M[p.metric].unit === 'KES' ? Math.round(cur / 1000) * 1000 : Math.round(cur);
        h += '<tr><td><b>' + esc(k.territory ? k.territory : unitName(k)) + '</b><div class="muted">' + esc(k.territory ? k.name : personOf(k)) + '</div></td><td class="r n">' + esc(amt(p.metric, dataPart)) + '</td><td class="r">' +
          (mine ? '<input type="number" min="0" class="sp-in" data-split="' + p.id + '|' + u.id + '|' + k.id + '" value="' + shown + '" aria-label="Part for ' + esc(k.territory || unitName(k)) + '">' : '<b class="num">' + esc(amt(p.metric, cur)) + '</b>') + '</td><td class="r n">' + esc(amt(p.metric, done)) + '</td><td class="r n">' + (owed > 0.5 ? esc(amt(p.metric, owed)) : '<span class="chip c-done">Met</span>') + '</td></tr>';
      });
      var sumNow = ov ? sum(kids, function (k) { return Math.max(0, +ov[k.id] || 0); }) : tot;
      h += '</tbody></table></div>' + (ov && Math.abs(sumNow - tot) > (M[p.metric].unit === 'KES' ? 999 : 0.5) ? '<p class="note warn">The parts add up to ' + esc(amt(p.metric, sumNow)) + ', not ' + esc(amt(p.metric, tot)) + '. The engine scales them to fit. <button class="btn small" data-act="splitFit" data-k="' + p.id + '|' + u.id + '">Make them add up</button></p>' : '') +
        (mine && ov ? '<div class="planhd"><button class="btn small" data-act="splitReset" data-k="' + p.id + '|' + u.id + '">Use the split from the data</button></div>' : '') + '</article>';
    });
    return h + '</section>';
  }
  /* a rule priority shows the records it flagged: the groups themselves for a territory, where they are for a unit */
  function ruleDetail(u, p, rows) {
    var d = S.day;
    if (rows.length === 1) {
      var c = rows[0].calcs[p.id], fl = c.flagged || [];
      if (!fl.length) return '<p class="pl-s">No group matches the rule: every group was contacted in the last ' + c.days + ' days.</p>';
      return '<details class="rulelist"><summary>' + fl.length + ' groups flagged: no contact for ' + c.days + ' days or more</summary><ul>' + fl.map(function (g) {
        var hit = g.contactDay >= 0 && g.contactDay <= d;
        return '<li class="' + (hit ? 'hit' : '') + '"><b>' + esc(g.name) + '</b> <span class="muted">' + esc(g.village) + ' · ' + g.members + ' members · ' + g.lastContact + ' days</span> <span class="chip ' + (hit ? 'c-done' : 'c-none') + '">' + (hit ? 'Reached ' + DAYS[g.contactDay] : 'To reach') + '</span></li>';
      }).join('') + '</ul></details>';
    }
    var left = rows.map(function (r) { var c = r.calcs[p.id]; return { r: r, n: Math.max(0, c.need - c.gain), f: (c.flagged || []).length }; }).sort(function (a, b) { return b.n - a.n; });
    var tot = sum(left, function (x) { return x.f; }), open = sum(left, function (x) { return x.n; });
    return '<p class="pl-s">' + tot + ' groups flagged across ' + rows.length + ' territories; ' + Math.round(open) + ' still to reach. Longest lists: ' + left.slice(0, 3).map(function (x) { return esc(x.r.ta.territory) + ' (' + esc(x.r.ta.name) + ', ' + Math.round(x.n) + ')'; }).join(', ') + '.</p>';
  }
  function prioList(u) {
    var set0 = u.role === 'DA' ? dprios() : prios();
    var ta = '<section class="sec">' + secHead(u.role === 'DA' ? 'shop' : 'target', u.role === 'DA' ? 'Duka priorities' : 'TA priorities', u.role === 'DA' ? 'Cash sales and stock at the dukas. Weights total 100.' : 'Credit sales and extension. Weights total 100.', set0.length) + '<ul class="plist2 sheet">' +
      (u.role === 'DA' ? dprios() : prios()).map(function (p) { return prioLine(u, p); }).join('') + '</ul></section>';
    if (u.role === 'DA' || !(u.areas || u.zones || u.tas) || !dprios().length) return ta;
    return ta + '<section class="sec">' + secHead('shop', 'Duka priorities', 'Done by the Duka Assistants: cash sales and stock at the dukas. A separate set with its own weights.', dprios().length) + '<ul class="plist2 sheet">' + dprios().map(function (p) { return prioLine(u, p); }).join('') + '</ul></section>';
  }
  /* where each unit below stands on each priority, with the next step for its weakest one. Rows are lowest first;
     the next step is the action of the person who leads that unit (AC for an area, ZS for a zone, TA, DA). */
  function owedOf(u, p) {
    var c = comp(S.region);
    if (isDA(p)) { var d = u.role === 'DA' ? [u] : dasUnder(u); return sum(d, function (x) { var k = c.byDA[x.id].calcs[p.id]; return k ? Math.max(0, k.need - k.gain) : 0; }); }
    var rows = idsUnder(u).map(function (id) { return c.byTA[id]; }), a = WP.aggregate(rows, p);
    return rows.length === 1 ? Math.max(0, a.need - a.gain) : a.ask;
  }
  function leadKey(u) { return u.zones ? 'AC' : u.tas ? 'ZS' : u.role === 'DA' ? 'DA' : 'TA'; }
  function nextStep(c, set) {
    if (c.vacant) return '<b>Vacant territory.</b> <span class="muted">ZS ' + esc(DATA.byId[c.zoneId].zs) + ':</span> cover its groups with the zone’s TAs until the post is filled.';
    var w = weakest(c, set);
    if (!w || w.v >= 95) return '<span class="muted">On track on every priority. Keep the pace.</span>';
    var owed = owedOf(c, w.p), k = leadKey(c), who = k === 'TA' || k === 'DA' ? c.name : k === 'ZS' ? 'ZS ' + c.zs : 'AC ' + c.ac;
    return '<b>' + esc(w.p.title) + '</b>' + (owed > 0.5 ? ': ' + esc(amt(w.p.metric, owed)) + ' still owed by ' + DAYS_LONG[w.p.deadline] + '.' : '.') + ' <span class="muted">' + esc(who) + ':</span> ' + esc(w.p.aud[k] || 'Agree what moves today.');
  }
  function scoreCell(v) {
    if (v == null) return '<td class="r"><span class="muted">–</span></td>';
    return '<td class="r"><span class="bd-s ' + ST[statusFromScore(v)][1] + ' num">' + Math.round(v) + '</span></td>';
  }
  function boardTable(rows, set, overall) {
    var h = '<div class="panel bd"><div class="scroll"><table class="board"><thead><tr><th scope="col">Unit</th><th scope="col" class="r">Score</th>' +
      set.map(function (p) { return '<th scope="col" class="r" title="' + esc(p.title) + '">' + esc(p.title) + '<small>' + p.weight + '%</small></th>'; }).join('') + '<th scope="col">Next step</th></tr></thead><tbody>';
    rows.slice().sort(function (a, b) { return overall(a) - overall(b); }).forEach(function (c) {
      h += '<tr><th scope="row"><button class="bd-go" data-act="goto" data-id="' + c.id + '"><b>' + esc(unitName(c)) + '</b><small>' + esc(personOf(c)) + '</small></button><span class="bd-mn">' + nextStep(c, set) + '</span></th>' + scoreCell(overall(c)) +
        set.map(function (p) { return scoreCell(prioScore(c, p)); }).join('') + '<td class="bd-n">' + nextStep(c, set) + '</td></tr>';
    });
    return h + '</tbody></table></div></div>';
  }
  function boardHTML(u) {
    var kids = childrenOf(u); if (!kids.length) return '';
    var terr = kids.filter(function (c) { return c.role !== 'DA'; }), das = kids.filter(function (c) { return c.role === 'DA'; });
    var lv = u.areas ? 'Areas' : u.zones ? 'Zones' : 'Territories', live = S.wk === 1;
    var h = '<section class="sec">' + secHead('pin', lv + ' in ' + esc(u.name) + ', priority by priority', 'Lowest first. The next step is for each one’s weakest priority. Tap a name to open it.', terr.length);
    h += boardTable(terr, prios(), scoreOf);
    if (dprios().length) {
      var drows = das.length ? das : terr;
      h += '<div class="sec">' + secHead('shop', (das.length ? 'Duka Assistants in ' + esc(u.name) : 'Duka work by ' + lv.toLowerCase().replace(/s$/, '') + ' in ' + esc(u.name)), 'Cash sales and stock at the dukas, on the duka set.', drows.length) + '</div>' + boardTable(drows, dprios(), dukaScoreOf);
    }
    return live ? h + '</section>' : '';
  }
  function flagZones() { return S.role === 'zs' ? [sZone()] : S.role === 'ac' ? sArea().zones : allZones(region()); }
  function openFlags() { var ids = flagZones().map(function (z) { return z.id; }); return Object.keys(S.support).map(function (k) { return S.support[k]; }).filter(function (x) { return x.status === 'open' && x.region === S.region && ids.indexOf(x.zoneId) >= 0; }); }
  /* flags replace plan approval: TAs and DAs mark actions done or flag them with a reason; the ZS resolves them */
  function viewFlags() {
    var zs = flagZones(), open = openFlags();
    var h = '<p class="sub sec">' + (open.length ? open.length + ' open flag' + (open.length === 1 ? '' : 's') + '. ' : 'No open flags. ') + 'TAs and Duka Assistants flag an action they cannot do as planned, with the reason. A flag stays open until ' + (S.role === 'zs' ? 'you resolve it' : 'the ZS resolves it') + ' with a note.</p>';
    if (zs.length > 1 && open.length) {
      var by = zs.map(function (z) { return { z: z, n: open.filter(function (x) { return x.zoneId === z.id; }).length }; }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.n - a.n; });
      h += '<p class="sub">Most open flags: ' + by.slice(0, 5).map(function (x) { return esc(x.z.name) + ' (' + x.n + ')'; }).join(', ') + '.</p>';
    }
    return h + (supportHTML(zs, 'Flags') || '<p class="empty sec">Nothing has been flagged yet.</p>');
  }
  function waitingHTML() {
    if (S.role === 'ta' || S.role === 'da') return '';
    var np = openFlags().length, na = waitingAcc().length, out = [];
    if (np) out.push('<button class="btn solid" data-tab="team">' + np + (np === 1 ? ' open flag' : ' open flags') + '</button>');
    if (na) out.push('<button class="btn solid" data-tab="priorities">' + na + (na === 1 ? ' weight change' : ' weight changes') + ' to approve</button>');
    return out.length ? '<div class="waiting"><b>Waiting for you</b>' + out.join('') + '</div>' : '';
  }
  function waitingAcc(set) {
    if (!set) return waitingAcc('ta').concat(waitingAcc('duka'));
    return withSet(set, function () { return pendingAcc(S.region); }).filter(function (a) { var u = DATA.byId[a.unit]; return S.role === 'rm' ? !!u.zones : S.role === 'ac' ? !u.zones && u.areaId === sArea().id : false; });
  }
  function dayBlocks(days) {
    if (!days.length) return '<p class="empty">The week is over, so there is nothing left to plan.</p>';
    return days.map(function (dd, i) {
      var inner = dd.blocks.length ? dd.blocks.map(function (b) { return '<li><span class="bh num">' + fmtH(b.hours) + ' h</span><span>' + esc(b.text) + (b.metric === 'clients' || b.metric === 'groups' ? '<br>' + farmLink('Farm Planner for these visits') : '') + '</span></li>'; }).join('') : '<li class="muted">Nothing planned.</li>';
      return '<details class="dayd"' + (i === 0 ? ' open' : '') + '><summary><b>' + DAYS_LONG[dd.i] + '</b> <span class="muted">' + dd.date + ' · ' + fmtH(dayHours(dd)) + ' of ' + fmtH(dd.cap) + ' h</span></summary><ul class="blocks">' + inner + '</ul></details>';
    }).join('');
  }
  /* ---------- frontline Today view (review S06, S14) ----------
     Today's tasks first, in order, each with who, where, purpose, due time, output and status. Weekly totals and
     the calculation detail stay below. Workflow links appear only once their addresses are confirmed. */
  var WORKFLOWS = { transport: '', tms: '', stock: '' }; // to be filled with verified destinations
  var VISIT_METRICS = ['clients', 'groups', 'scoped', 'repaid', 'hvc', 'trees', 'aggr'];
  function taskKey(personId, di, b, n) { return personId + '|' + S.region + '|' + S.wk + '|' + di + '|' + b.pid + '|' + (b.k != null ? b.k : n); }
  function outputText(b) { if (b.pid === 'travel') return 'Getting to each place'; if (b.pid === 'must') return b.output || 'Held'; if (!b.metric) return '1 check-in'; return amt(b.metric, b.units); }
  function dueText(b, di) {
    if (b.pid === 'ageing') return 'This week';
    if (b.pid === 'travel') return 'Through the day';
    if (b.pid === 'must') return b.dueDay === di ? 'Today (the deadline)' : 'Today, set by the lead';
    var p = pById(b.pid, setOf(S.ta)); if (!p) return '';
    if (b.overdue) return 'Overdue since ' + DAYS_LONG[p.deadline];
    if (p.deadline === di) return 'Today' + (p.metric === 'glcalls' && p.deadline === 2 ? ', 11am' : '');
    return DAYS_LONG[p.deadline];
  }
  function openSupportFor(key) { var o = null; Object.keys(S.support).forEach(function (id) { var x = S.support[id]; if (x.task === key) o = x; }); return o; }
  function taskCard(person, di, b, n, mine) {
    var key = taskKey(person.id, di, b, n), done = !!S.done[key], sup = openSupportFor(key), formOpen = S.supForm === key, vm = visitMode(person, b), vk = vm.mode !== 'off', rep = S.visits[key];
    var st = done ? ['Done', 'c-done'] : sup && sup.status === 'open' ? ['Flagged', 'c-behind'] : sup ? ['Flag resolved', 'c-on'] : ['To do', 'c-none'];
    var p = b.pid !== 'ageing' && b.pid !== 'travel' && b.pid !== 'must' ? pById(b.pid, setOf(person.id)) : null;
    var mm = b.pid === 'must' ? musts().filter(function (x) { return x.id === b.mid; })[0] : null, leadMarks = mm && mm.lead !== 'TA';
    if (mm) { var mu = mm.per === 'territory' ? person : mm.per === 'zone' ? DATA.byId[person.zoneId] : DATA.byId[person.areaId]; if (mustState(mm, mu).done) { done = true; st = ['Done', 'c-done']; } }
    var h = '<li class="task' + (done ? ' is-done' : '') + '"><span class="task-n num">' + (n + 1) + '</span><div class="task-b">' +
      '<div class="task-h">' + (p ? pIcon(p) : '') + '<div><span class="pl-p">' + esc(b.title) + ' · ' + b.part + '</span><b class="task-t">' + esc(b.text) + '</b></div><span class="chip ' + st[1] + '">' + st[0] + '</span></div>' +
      '<dl class="task-m"><div><dt>Who</dt><dd>' + esc((b.who || []).join(', ') || '–') + '</dd></div><div><dt>Where</dt><dd>' + esc(b.where || '–') + '</dd></div>' +
      '<div><dt>Due</dt><dd' + (b.overdue ? ' class="bad"' : '') + '>' + esc(dueText(b, di)) + '</dd></div><div><dt>Output</dt><dd>' + esc(outputText(b)) + '</dd></div><div><dt>Time</dt><dd class="num">' + fmtH(b.hours) + ' h</dd></div></dl>';
    if (sup) h += '<p class="note' + (sup.status === 'open' ? ' warn' : '') + '" style="margin-top:8px"><b>' + (sup.status === 'open' ? 'Support requested' : 'Resolved') + ':</b> ' + esc(sup.reason) + (sup.note ? ', “' + esc(sup.note) + '”' : '') + '. Owner ' + esc(sup.owner) + (sup.status === 'open' ? ', next review ' + esc(sup.review) : '') + '.' +
      (sup.updates.length ? ' Latest: ' + esc(sup.updates[sup.updates.length - 1]) : '') + (sup.resolution ? ' Resolution: ' + esc(sup.resolution) : '') + '</p>';
    if (rep) h += '<p class="note vdone" style="margin-top:8px"><b>Visit reported ' + rep.hour + ':' + (rep.min < 10 ? '0' : '') + rep.min + '.</b> ' + esc(gpsText(rep.gps)) + (ansText(rep.kind, rep.ans) ? ' · ' + esc(ansText(rep.kind, rep.ans)) : '') + '</p>';
    if (mine) {
      h += (mm ? '<p class="sub" style="margin-top:6px">' + (leadMarks ? 'Led by ' + esc(b.lead) + ', who marks it done. Flag it if it did not happen.' : 'You lead this one.') + '</p>' : '') + (p ? howHTML(p.how) : mm ? howHTML(mm.how) : '') +
        '<div class="task-a">' + (leadMarks ? '' : mm && !(vk && vm.mode === 'required') ? (done ? '' : '<button class="btn solid small" data-act="mustDone" data-mk="' + esc(mustKey(mm, mu)) + '">Mark done</button>' + (vk && S.vForm !== key ? '<button class="btn small vbtn" data-act="vOpen" data-k="' + esc(key) + '">' + uic('pin') + 'Add visit report</button>' : '')) : mm && done ? '' : done ? '<button class="btn small" data-act="taskUndo" data-k="' + esc(key) + '">Undo done</button>' : vk && vm.mode === 'required' ? (S.vForm === key ? '' : '<button class="btn solid small vbtn" data-act="vOpen" data-k="' + esc(key) + '">' + uic('pin') + 'Report visit</button>') : '<button class="btn solid small" data-act="taskDone" data-k="' + esc(key) + '">Mark done</button>' + (vk && S.vForm !== key ? '<button class="btn small vbtn" data-act="vOpen" data-k="' + esc(key) + '">' + uic('pin') + 'Add visit report</button>' : '')) +
        (!sup || sup.status !== 'open' ? '<button class="btn small" data-act="supOpen" data-k="' + esc(key) + '">Flag it</button>' : '') +
        (p && WP.pillarOfP(p) === 'enrolment' ? farmLinkCtx('Farm Planner for this visit', person, b) : '') +
        (VISIT_METRICS.indexOf(b.metric) >= 0 || b.pid === 'ageing' ? (WORKFLOWS.transport ? '<a class="btn small" target="_blank" rel="noopener" href="' + WORKFLOWS.transport + '">Transport</a>' : '') : '') + '</div>';
      if (S.vForm === key && !done) h += visitFormHTML(person, b, key);
      if (formOpen) h += '<div class="supform"><label class="field"><span>Why can it not be done as planned?</span><select id="supReason"><option>Farmer or group not available</option><option>Group dissolved or merged</option><option>Already done</option><option>Transport</option><option>Stockout</option><option>Weather or road</option><option>Wrong data</option><option>Other</option></select></label>' +
        '<label class="field grow"><span>Note for ' + esc(DATA.byId[person.zoneId].zs) + '</span><input type="text" id="supNote" placeholder="For example: no NPK at the duka until Friday"></label><div class="task-a"><button class="btn solid small" data-act="supSend" data-k="' + esc(key) + '">Send to your ZS</button><button class="btn small" data-act="supCancel">Cancel</button></div></div>';
    }
    return h + '</div></li>';
  }
  function farmLinkCtx(text, person, b) {
    var u = farmUrl() + '?territory=' + encodeURIComponent(person.territory || '') + '&group=' + encodeURIComponent((b.who || [])[0] || '') + '&ta=' + encodeURIComponent(person.name);
    return '<a class="btn small farmbtn" href="' + u + '" target="_blank" rel="noopener">' + uic('leafy') + esc(text) + ' <span aria-hidden="true">↗</span><span class="sr"> (opens in a new tab)</span></a>';
  }
  function todayHTML(person, days, mine, plan) {
    if (!days.length) return '<section class="sec">' + secHead('calendar', 'Today', 'The week is over, so there is nothing left to plan.') + '</section>';
    var dd = days[0], blocks = dd.blocks, doneN = blocks.filter(function (b, n) { return S.done[taskKey(person.id, dd.i, b, n)]; }).length;
    var h = '<section class="sec today">' + secHead('calendar', (mine ? 'Today' : 'Their day') + ', ' + DAYS_LONG[dd.i] + ' ' + dd.date, blocks.length + ' tasks · ' + fmtH(dayHours(dd)) + ' of ' + fmtH(dd.cap) + ' h · ' + doneN + ' done', blocks.length) +
      (plan && plan.status === 'active' && plan.approvedBy ? '<p class="note" style="margin-bottom:10px"><b>' + esc(plan.approvedBy) + ' approved your changed plan' + (plan.approveComment ? ':</b> “' + esc(plan.approveComment) + '”' : '.</b>') + '</p>' : '') +
      (plan && plan.status === 'returned' ? '<p class="note warn" style="margin-bottom:10px"><b>Returned by your ZS:</b> “' + esc(plan.comment || '') + '”. Change it and send it again, or accept the recommended plan.</p>' : '') +
      (plan && plan.status !== 'active' && plan.status !== 'returned' ? '<p class="note" style="margin-bottom:10px">' + (plan.status === 'pending' ? 'Your changed plan is waiting for your ZS. Until it is approved, work to the tasks below.' : 'This plan is not accepted yet. Accept it below, or change it for your ZS to approve.') + '</p>' : '') +
      '<ol class="tasks">' + blocks.map(function (b, n) { return taskCard(person, dd.i, b, n, mine); }).join('') + '</ol>';
    var un = (comp(S.region).byTA[person.id] || comp(S.region).byDA[person.id]).plan.unscheduled || [];
    if (un.length) h += '<div class="note warn" style="margin-top:10px"><b>Does not fit before its deadline:</b> ' + un.map(function (it) { return amt(it.p.metric, it.unscheduled) + ' of ' + esc(it.p.title) + ' (due ' + DAYS_LONG[it.p.deadline] + ')'; }).join('; ') + '. ' + (mine ? 'Raise it with your ZS today.' : 'Their ZS should decide how to recover it.') + '</div>';
    if (mine && blocks.some(function (b) { return visitMode(person, b).mode === 'required'; })) h += '<p class="sub" style="margin-top:8px">Tasks with Report visit are closed with a visit report: capture GPS at the place and answer a few questions. The others keep Mark done.' + (WORKFLOWS.transport ? '' : ' A transport button appears once its address is confirmed.') + '</p>';
    return h + '</section>';
  }
  /* ---------- Field visit reports ----------
     A field task is done by filing its visit report: a GPS point and a few questions that fit the visit. Desk
     tasks (calls, training, TMS) and travel keep a plain Mark done. The first question is the visit's output.
     Where the device gives no location (or the page may not ask for it) the report saves as "No GPS" with the reason,
     never with a made-up point. Sample reports for the days before today are made up from hashes. */
  var VISIT_Q = {
    clients: [['n', 'Clients enrolled at this visit', 'num'], ['gl', 'Did the group leader attend?', 'yn'], ['why', 'Main reason farmers held back', ['None held back', 'Price', 'Want to see results first', 'With another provider', 'No money now']]],
    groups: [['n', 'Groups enrolled', 'num'], ['mem', 'Members present', 'num'], ['lead', 'Group has elected leaders?', 'yn']],
    scoped: [['n', 'GLs scoped', 'num'], ['farm', 'Farm sizes recorded?', 'yn']],
    repaid: [['n', 'Amount collected (KES)', 'num'], ['payers', 'Clients who paid', 'num'], ['why', 'Main reason for non-payment', ['All paid', 'Harvest not sold', 'School fees or sickness', 'Disputes the balance', 'Client not met']]],
    sales: [['n', 'Credit sales booked (KES)', 'num'], ['ask', 'Product most asked for', 'text']],
    hvc: [['n', 'Clients visited', 'num'], ['stage', 'Crop stage', ['Planting', 'Growing', 'Flowering', 'Harvest']], ['pest', 'Pest or disease seen?', 'yn']],
    trees: [['n', 'Orders taken', 'num'], ['pt', 'Delivery point confirmed?', 'yn']],
    aggr: [['n', 'Bags aggregated', 'num'], ['moist', 'Moisture checked?', 'yn']],
    contact: [['mem', 'Members present', 'num'], ['gl', 'Met the group leader?', 'yn'], ['next', 'Next meeting date agreed?', 'yn']],
    ageing: [['mem', 'Members present', 'num'], ['gl', 'Met the group leader?', 'yn'], ['issue', 'Issue raised by the group', 'text']],
    duka: [['n', 'Dukas visited', 'num'], ['price', 'Prices displayed?', 'yn'], ['stock', 'Stock matches the records?', 'yn']]
  };
  VISIT_Q.must = [['n', 'People present', 'num'], ['held', 'Held as planned?', 'yn'], ['out', 'Outcome', 'text']];
  /* configuration: per region and visit kind, whether a report is required, optional or off, whether GPS is
     required, optional or not asked, and the questions (label, type, required). A priority or a must-do can
     override the region's report setting. */
  var VKIND_LABEL = { ageing: 'Check-ins (groups not visited lately)', must: 'Must-dos led by a TA' };
  var VKINDS = ['clients', 'groups', 'scoped', 'sales', 'repaid', 'hvc', 'trees', 'aggr', 'contact', 'ageing', 'duka', 'must'];
  function vkLabel(k) { return VKIND_LABEL[k] || M[k].label; }
  function defaultVcfg() {
    var o = {}; VKINDS.forEach(function (k) { o[k] = { mode: k === 'must' ? 'off' : 'required', gps: 'required', qs: VISIT_Q[k].map(function (q, i) { return [q[0], q[1], q[2], i === 0 && q[2] === 'num']; }) }; }); return o;
  }
  function vcfg(regId) { regId = regId || S.region; var c = S.vcfg[regId] || (S.vcfg[regId] = defaultVcfg()); VKINDS.forEach(function (k) { if (!c[k]) c[k] = defaultVcfg()[k]; }); return c; }
  function vqs(kind) { return vcfg()[kind].qs; }
  var MODE_WORD = { required: 'Required', optional: 'Optional', off: 'Not needed' }, GPS_WORD = { required: 'Required', optional: 'Optional', off: 'Not asked' };
  /* report setting for one task: the priority's or must-do's own setting, else the region's for that kind */
  function visitMode(person, b) {
    var kind = b.pid === 'must' ? 'must' : visitKind(b); if (!kind) return { mode: 'off' };
    var own = null;
    if (b.pid === 'must') { var mm = musts().filter(function (x) { return x.id === b.mid; })[0]; if (!mm || mm.lead !== 'TA') return { mode: 'off' }; own = mm.visit || null; }
    else if (b.pid !== 'ageing') { var pp = pById(b.pid, setOf(person.id)); own = pp && pp.visit || null; }
    var c = vcfg(person.regionId)[kind]; return { kind: kind, mode: own || c.mode, gps: c.gps, own: !!own };
  }
  var NOGPS = ['Phone has no GPS', 'Location refused or not offered on this page', 'No signal', 'Not at the place'];
  function visitKind(b) { if (b.pid === 'ageing') return 'ageing'; return VISIT_Q[b.metric] ? b.metric : null; }
  function gpsText(g) { if (!g) return 'GPS not asked'; return g.lat != null ? 'GPS ' + g.lat.toFixed(5) + ', ' + g.lon.toFixed(5) + ' · ±' + Math.round(g.acc) + ' m' : 'No GPS' + (g && g.why ? ': ' + g.why : ''); }
  function ansText(kind, ans) {
    return (vcfg()[kind] ? vqs(kind) : []).filter(function (q) { return ans[q[0]] != null && ans[q[0]] !== ''; }).map(function (q) { return q[1].replace(/\?$/, '') + ': ' + (q[2] === 'num' && /KES/.test(q[1]) ? 'KES ' + Number(ans[q[0]]).toLocaleString('en-GB') : ans[q[0]]); }).join(' · ');
  }
  function visitFormHTML(person, b, key) {
    var vm = visitMode(person, b), kind = vm.kind, d = S.vDraft[key] || {}, g = S.vGps[key];
    var h = '<div class="vform"><p class="vf-h"><b>Visit report</b> · ' + esc(b.where || '') + (vm.mode === 'optional' ? ' <span class="muted">(optional)</span>' : '') + '</p>' + (vm.gps === 'off' ? '' :
      '<div class="vf-gps"><button class="btn small vbtn" data-act="vGps" data-k="' + esc(key) + '">' + uic('pin') + (g && g.lat != null ? 'Capture again' : 'Capture GPS') + '</button><span id="vGpsOut" class="' + (g && g.lat != null ? 'good' : 'muted') + '">' + (g ? esc(g.lat != null ? gpsText(g) : 'Location not available: ' + g.err) : vm.gps === 'optional' ? 'Optional for this visit.' : 'Capture it at the place of the visit.') + '</span></div>');
    if (g && g.lat == null && vm.gps === 'required') h += '<label class="field"><span>Why no GPS?</span><select data-vq="' + esc(key) + '|_nogps">' + NOGPS.map(function (o) { return '<option' + (d._nogps === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>';
    vqs(kind).forEach(function (q) {
      var v = d[q[0]] != null ? d[q[0]] : '', nm = esc(key) + '|' + q[0];
      h += '<label class="field' + (q[2] === 'text' ? ' grow' : '') + '"><span>' + esc(q[1]) + (q[3] ? ' *' : '') + '</span>' +
        (q[2] === 'num' ? '<input type="number" min="0" inputmode="numeric" data-vq="' + nm + '" value="' + esc(v) + '">' :
         q[2] === 'text' ? '<input type="text" data-vq="' + nm + '" value="' + esc(v) + '">' :
         '<select data-vq="' + nm + '"><option value="">Choose</option>' + (q[2] === 'yn' ? ['Yes', 'No'] : q[2]).map(function (o) { return '<option' + (v === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>') + '</label>';
    });
    h += '<label class="field grow"><span>Anything else for ' + esc(DATA.byId[person.zoneId].zs) + '</span><input type="text" data-vq="' + esc(key) + '|_note" value="' + esc(d._note || '') + '"></label>' +
      (vm.gps === 'off' ? '' : '<p class="sub vf-priv">Your location is saved with the report, and your ZS, AC and RM can see it.</p>') +
      '<div class="task-a"><button class="btn solid small" data-act="vSend" data-k="' + esc(key) + '">Save report and mark done</button><button class="btn small" data-act="vCancel">Cancel</button></div></div>';
    return h;
  }
  /* made up: reports for the days before today, a few per staffed TA a day, from the TA's own visit priorities */
  var REG_LL = { coast: [-3.6, 39.6], lw: [0.3, 34.6], mkc: [-0.4, 37.3], nyz: [-0.6, 34.6], rift: [0.2, 35.6], uw: [0.8, 34.9] };
  function sampleVisits(ta, today) {
    if (ta.vacant || ta.role === 'DA') return [];
    var cf = vcfg(ta.regionId), kinds = (S.prios[ta.regionId] || []).filter(function (p) { return VISIT_Q[p.metric] && (p.visit || cf[p.metric].mode) !== 'off'; }).map(function (p) { return p.metric; }), out = [];
    if (!kinds.length && cf.ageing.mode !== 'off') kinds = ['ageing'];
    if (!kinds.length) return out;
    var zr = WP.hashRng('vz|' + ta.zoneId), c = REG_LL[ta.regionId] || [0, 37], zc = [c[0] + (zr() - 0.5) * 0.8, c[1] + (zr() - 0.5) * 0.8];
    for (var di = 0; di < today; di++) {
      var r = WP.hashRng('visit|' + ta.id + '|' + S.wk + '|' + di), n = 1 + Math.floor(r() * 3 * Math.min(1.3, ta.f));
      for (var j = 0; j < n; j++) {
        var kind = kinds[Math.floor(r() * kinds.length)], g = ta.groups[Math.floor(r() * ta.groups.length)] || { name: ta.village }, gm = cf[kind].gps, hasG = r() < (gm === 'optional' ? 0.62 : 0.86), ans = {};
        if (cf[kind].mode === 'optional' && r() < 0.45) continue; // optional: not every visit gets a report
        cf[kind].qs.forEach(function (q) { ans[q[0]] = q[2] === 'num' ? (/KES/.test(q[1]) ? Math.round((4000 + r() * 30000) / 500) * 500 : q[0] === 'mem' ? Math.floor(8 + r() * 18) : q[0] === 'n' && kind === 'groups' ? 1 : Math.floor(1 + r() * 7)) : q[2] === 'yn' ? (r() < 0.75 ? 'Yes' : 'No') : q[2] === 'text' ? '' : q[2][Math.floor(r() * q[2].length)]; });
        out.push({ made: true, personId: ta.id, zoneId: ta.zoneId, day: di, hour: 8 + Math.floor(r() * 8), min: Math.floor(r() * 60), kind: kind, title: kind === 'ageing' ? 'Check-in' : M[kind].label, where: g.name, ans: ans,
          gps: gm === 'off' ? null : hasG ? { lat: zc[0] + (r() - 0.5) * 0.08, lon: zc[1] + (r() - 0.5) * 0.08, acc: 5 + r() * 30 } : { why: gm === 'optional' ? 'Optional, not taken' : NOGPS[Math.floor(r() * 3)] } });
      }
    }
    return out;
  }
  function visitsFor(tas) {
    var today = comp(S.region).byTA[tas[0] ? tas[0].id : ''] ? (comp(S.region).byTA[tas[0].id].plan.days[0] || { i: 6 }).i : S.day, ids = {}, out = [];
    tas.forEach(function (t) { ids[t.id] = 1; if (S.wk === 1) out = out.concat(sampleVisits(t, today)); });
    Object.keys(S.visits).forEach(function (k) { var v = S.visits[k]; if (ids[v.personId] && v.region === S.region && v.wk === S.wk) out.push(v); });
    return out;
  }
  function viewVisits() {
    var zs = flagZones(), tas = tasIn(zs), vs = visitsFor(tas), asked = vs.filter(function (v) { return v.gps; }), withG = asked.filter(function (v) { return v.gps.lat != null; }).length, cf = vcfg();
    var h = '<p class="sub sec">Field tasks the RM has set to need a report are closed with one: a GPS point where asked and a few questions that fit the visit. ' + vs.length.toLocaleString('en-GB') + ' reports this week from ' + tas.length + (tas.length === 1 ? ' TA · ' : ' TAs · ') + (asked.length ? Math.round(100 * withG / asked.length) : 0) + '% with GPS where it was asked. Reports before today are made up; reports filed in this page are real entries.</p>' +
      '<p class="sub">Required for: ' + esc(VKINDS.filter(function (k) { return cf[k].mode === 'required'; }).map(vkLabel).join(', ') || 'nothing') + '. Optional for: ' + esc(VKINDS.filter(function (k) { return cf[k].mode === 'optional'; }).map(vkLabel).join(', ') || 'nothing') + '. ' + (S.role === 'rm' ? 'Change it on Priorities, under Field visit reports.' : 'The RM sets this.') + '</p>';
    var lv = S.role === 'zs' ? 'territory' : S.role === 'ac' ? 'zone' : 'area', units = S.role === 'zs' ? sZone().tas.filter(function (t) { return !t.vacant; }) : S.role === 'ac' ? sArea().zones : region().areas;
    var rows = units.map(function (u) { var ts = u.role === 'TA' || u.territory ? [u] : tasIn(u.zones || [u]), uv = vs.filter(function (v) { return ts.some(function (t) { return t.id === v.personId; }); }), ua = uv.filter(function (v) { return v.gps; }), ug = ua.filter(function (v) { return v.gps.lat != null; }).length; return { u: u, n: uv.length, per: ts.length ? uv.length / ts.length : 0, g: ua.length ? ug / ua.length : 1 }; })
      .sort(function (a, b) { return a.per - b.per || a.g - b.g; });
    h += '<section class="sec">' + secHead('pin', 'Reports by ' + lv + ', fewest first', 'Reports per TA this week and the share with a GPS point.', rows.length) + '<div class="tblwrap"><table class="tbl"><thead><tr><th>' + lv.charAt(0).toUpperCase() + lv.slice(1) + '</th><th class="num">Reports</th><th class="num">Per TA</th><th class="num">With GPS</th></tr></thead><tbody>' +
      rows.map(function (x) { return '<tr><td>' + esc(x.u.territory ? x.u.territory + ' · ' + x.u.name : x.u.name) + '</td><td class="num">' + x.n + '</td><td class="num">' + x.per.toFixed(1) + '</td><td class="num' + (x.g < 0.8 ? ' bad' : '') + '">' + Math.round(100 * x.g) + '%</td></tr>'; }).join('') + '</tbody></table></div></section>';
    var latest = vs.slice().sort(function (a, b) { return (a.made ? 1 : 0) - (b.made ? 1 : 0) || (b.day - a.day) || ((b.hour * 60 + b.min) - (a.hour * 60 + a.min)); }).slice(0, 25);
    h += '<section class="sec">' + secHead('check', 'Latest reports', 'Newest first.', latest.length) + '<ul class="clist">' + latest.map(function (v) {
      var t = DATA.byId[v.personId];
      return '<li class="crow static vrow"><span class="cr-n"><b>' + esc(t.territory + ' · ' + t.name) + '</b><small>' + DAYS_LONG[v.day] + ' ' + (v.hour < 10 ? '0' : '') + v.hour + ':' + (v.min < 10 ? '0' : '') + v.min + ' · ' + esc(v.title) + ' · ' + esc(v.where) + (v.made ? ' · made up' : '') + '</small><small>' + esc(ansText(v.kind, v.ans)) + (v.note ? ' · “' + esc(v.note) + '”' : '') + '</small></span><span class="chip ' + (!v.gps ? 'c-none' : v.gps.lat != null ? 'c-on' : 'c-behind') + '">' + esc(!v.gps ? 'GPS not asked' : v.gps.lat != null ? '±' + Math.round(v.gps.acc) + ' m' : 'No GPS') + '</span></li>';
    }).join('') + '</ul></section>';
    return h;
  }
  /* support requests stay open with the ZS until resolved, whatever happens to the plan */
  function supportHTML(zones, title) {
    var ids = zones.map(function (z) { return z.id; }), items = Object.keys(S.support).map(function (k) { return S.support[k]; }).filter(function (x) { return ids.indexOf(x.zoneId) >= 0 && x.region === S.region; });
    var open = items.filter(function (x) { return x.status === 'open'; });
    if (!items.length) return '';
    var h = '<section class="sec">' + secHead('check', title || 'Flags', open.length + ' open. A flag stays open until the ZS resolves it with a note.', open.length) + '<ul class="clist">';
    items.sort(function (a, b) { return (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1); }).forEach(function (x) {
      var who = DATA.byId[x.personId];
      h += '<li class="crow static supitem"><div class="cr-n" style="width:100%"><b>' + esc(who.name) + ' · ' + esc(x.title) + '</b><small>' + esc(x.taskText) + '</small>' +
        '<p style="margin-top:6px"><span class="chip ' + (x.status === 'open' ? 'c-behind' : 'c-done') + '">' + (x.status === 'open' ? 'Open' : 'Resolved') + '</span> <b>' + esc(x.reason) + '</b>' + (x.note ? ': “' + esc(x.note) + '”' : '') + ' · Owner ' + esc(x.owner) + (x.status === 'open' ? ' · next review ' + esc(x.review) : '') + '</p>' +
        (x.updates.length ? '<p class="sub">' + x.updates.map(esc).join(' · ') + '</p>' : '') + (x.resolution ? '<p class="sub"><b>Resolution:</b> ' + esc(x.resolution) + '</p>' : '') +
        (x.status === 'open' && (S.role === 'zs' || S.role === 'ac' || S.role === 'rm') ? '<div class="task-a"><input type="text" id="supUpd' + x.id + '" placeholder="Update or resolution (what was done, evidence)" style="flex:1 1 260px"><button class="btn small" data-act="supUpdate" data-id="' + x.id + '">Add update</button><button class="btn solid small" data-act="supResolve" data-id="' + x.id + '">Resolve</button></div>' : '') +
        '</div></li>';
    });
    return h + '</ul></section>';
  }
  /* S11: when priorities change after someone accepted their plan, say exactly what changed */
  function prioSig(l) { return l.map(function (p) { return { id: p.id, title: p.title, metric: p.metric, weight: p.weight, target: p.target, deadline: p.deadline, mode: WP.modeOf(p), norm: p.norm || 0 }; }); }
  function changeSummaryHTML(id) {
    var cur = prioSig(setOf(id)), curJ = JSON.stringify(cur), last = null;
    Object.keys(S.plans).forEach(function (k) { var pl = S.plans[k]; if (pl.taId === id && pl.prioSig && (pl.status === 'active' || pl.status === 'pending')) last = pl; });
    if (!last || JSON.stringify(last.prioSig) === curJ) return '';
    var old = last.prioSig, byId = function (l, i) { return l.filter(function (p) { return p.id === i; })[0]; }, lines = [];
    cur.forEach(function (p) {
      var o = byId(old, p.id);
      if (!o) { lines.push('Added: <b>' + esc(p.title) + '</b> (' + p.weight + '%, due ' + DAYS_LONG[p.deadline] + ')'); return; }
      if (o.metric !== p.metric || o.title !== p.title) lines.push('Replaced: <b>' + esc(o.title) + '</b> (' + esc(M[o.metric].label) + ') with <b>' + esc(p.title) + '</b> (' + esc(M[p.metric].label) + ', ' + esc(targetText(p)) + ', ' + p.weight + '%)');
      else {
        if (o.weight !== p.weight) lines.push(esc(p.title) + ': weight ' + o.weight + '% → <b>' + p.weight + '%</b>');
        if (o.target !== p.target) lines.push(esc(p.title) + ': target ' + o.target + ' → <b>' + p.target + '</b>');
        if (o.deadline !== p.deadline) lines.push(esc(p.title) + ': deadline ' + DAYS_LONG[o.deadline] + ' → <b>' + DAYS_LONG[p.deadline] + '</b>');
      }
    });
    old.forEach(function (o) { if (!byId(cur, o.id)) lines.push('Removed: <b>' + esc(o.title) + '</b>'); });
    return '<section class="sec changebox"><div class="note warn"><b>Your RM changed this week’s priorities after the plan was ' + (last.status === 'active' ? 'accepted' : 'sent for approval') + '.</b><ul>' + lines.map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ul>' +
      'The plan below is rebuilt from the new priorities and is not accepted yet. ' + (S.role === 'ta' || S.role === 'da' ? 'Check today’s tasks, then accept it again or change it.' : 'They need to accept it again.') + '</div></section>';
  }
  /* ---------- S13: up to three targeted interventions for an AC today ---------- */
  function acActionsHTML(area) {
    var res = comp(S.region), cands = [];
    area.zones.forEach(function (z) {
      prios().concat(dprios()).forEach(function (p) {
        var v = prioScore(z, p); if (v == null || v >= 95) return;
        var duka = isDA(p), rows = duka ? z.das.map(function (o) { return res.byDA[o.id]; }) : z.tas.map(function (t) { return res.byTA[t.id]; });
        var owed = sum(rows, function (r) { return r.calcs[p.id] ? (duka ? Math.max(0, r.calcs[p.id].need - r.calcs[p.id].gain) : r.calcs[p.id].ask) : 0; });
        if (owed <= (M[p.metric].unit === 'KES' ? 500 : 0.5)) return;
        var unsched = sum(rows, function (r) { var it = (r.plan.unscheduled || []).filter(function (x) { return x.pid === p.id; })[0]; return it ? it.unscheduled : 0; });
        var carriers = rows.filter(function (r) { return r.calcs[p.id] && (duka ? r.calcs[p.id].need - r.calcs[p.id].gain : r.calcs[p.id].ask) > 0.01; })
          .sort(function (a, b) { return (duka ? (b.calcs[p.id].need - b.calcs[p.id].gain) - (a.calcs[p.id].need - a.calcs[p.id].gain) : b.calcs[p.id].ask - a.calcs[p.id].ask); }).slice(0, 2);
        var daysLeft = p.deadline - S.day, urgency = daysLeft <= 0 ? 2 : daysLeft === 1 ? 1.5 : 1;
        var recover = Math.max(0, owed - unsched);
        cands.push({ z: z, p: p, v: v, owed: owed, unsched: unsched, carriers: carriers, daysLeft: daysLeft, recover: recover,
          rank: (100 - v) * (0.5 + p.weight / 100) * urgency * (recover > 0 ? 1 : 0.6) });
      });
    });
    cands.sort(function (a, b) { return b.rank - a.rank; });
    var pickd = [], seen = {};
    cands.forEach(function (c) { if (pickd.length < 3 && !seen[c.z.id]) { pickd.push(c); seen[c.z.id] = 1; } });
    cands.forEach(function (c) { if (pickd.length < 3 && pickd.indexOf(c) < 0) pickd.push(c); });
    var h = '<section class="sec">' + secHead('target', 'Today’s interventions', pickd.length ? 'Ranked by deadline risk and the gap you can still recover. Up to three; fewer when fewer need you.' : '', pickd.length || null);
    if (!pickd.length) return h + '<p class="empty">No zone in ' + esc(area.name) + ' needs an intervention today. Nothing is added just to fill the list.</p></section>';
    h += '<ol class="acts">';
    pickd.forEach(function (c, n) {
      var names = c.carriers.map(function (r) { var o = isDA(c.p) ? r.calcs[c.p.id].need - r.calcs[c.p.id].gain : r.calcs[c.p.id].ask; return r.ta.name + ' (' + amt(c.p.metric, o) + ')'; }).join(' and ');
      var m = c.p.metric, zs = 'ZS ' + c.z.zs, action;
      if (isDA(c.p)) action = 'Call ' + zs + ' and Duka Assistant ' + (c.carriers[0] ? c.carriers[0].ta.name : '') + ' about ' + c.p.title.toLowerCase() + ': agree what moves today and what support they need.';
      else if (m === 'groups' || m === 'clients') action = 'Join ' + zs + ' on enrolment visits with ' + names + ', who carry most of the gap.';
      else if (m === 'repaid') action = 'Go through the largest arrears with ' + zs + ' and agree joint visits for ' + names + '.';
      else if (m === 'glcalls') action = c.daysLeft <= 0 ? 'The calls were due ' + DAYS_LONG[c.p.deadline] + ' 11am. Ask ' + zs + ' to get the rest made this morning, starting with ' + names + ', and reassign any that cannot.' : 'Ask ' + zs + ' to confirm the calls are made by ' + DAYS_LONG[c.p.deadline] + ' 11am; reassign any TA who cannot, starting with ' + names + '.';
      else if (m === 'training') action = 'Ask ' + zs + ' to block training time today for ' + names + '.';
      else action = 'Agree with ' + zs + ' which of ' + names + '’s visits move to today.';
      if (c.unsched > 0.01) action += ' Escalate the ' + amt(m, c.unsched) + ' that will not fit to the RM.';
      var due = c.daysLeft <= 0 ? 'Today, first thing (overdue since ' + DAYS_LONG[c.p.deadline] + ')' : c.daysLeft === 1 ? 'Today, before tomorrow’s deadline' : 'Today';
      var key = area.id + '|' + S.wk + '|' + S.day + '|' + c.z.id + '|' + c.p.id, st = S.acts[key];
      h += '<li class="act"><span class="task-n num">' + (n + 1) + '</span><div class="task-b"><div class="task-h" style="grid-template-columns:minmax(0,1fr) auto"><div><span class="pl-p">' + esc(c.z.name) + ' · ' + esc(zs) + '</span><b class="task-t">' + esc(action) + '</b></div>' +
        (st ? '<span class="chip ' + (st.status === 'done' ? 'c-done' : 'c-behind') + '">' + (st.status === 'done' ? 'Done' : 'Not done') + '</span>' : '<span class="chip c-none">To do</span>') + '</div>' +
        '<dl class="task-m"><div><dt>Why</dt><dd>' + esc(c.p.title) + ' at ' + Math.round(c.v) + ': ' + esc(amt(m, c.owed)) + ' still owed by ' + DAYS_LONG[c.p.deadline] + '</dd></div><div><dt>Due</dt><dd>' + esc(due) + '</dd></div>' +
        '<div><dt>Expected result</dt><dd>' + (c.recover > 0.01 ? 'Recovers about ' + esc(amt(m, c.recover)) + ' by ' + DAYS_LONG[c.p.deadline] : 'Nothing more fits; the gap needs an RM decision') + '</dd></div></dl>' +
        (st && st.note ? '<p class="sub">Follow-up: ' + esc(st.note) + '</p>' : '') +
        '<div class="task-a"><input type="text" id="actNote' + n + '" placeholder="Follow-up note (what happened)" style="flex:1 1 220px"><button class="btn solid small" data-act="actDone" data-k="' + esc(key) + '" data-n="' + n + '">Done</button><button class="btn small" data-act="actNot" data-k="' + esc(key) + '" data-n="' + n + '">Not done</button></div></div></li>';
    });
    return h + '</ol></section>';
  }
  /* ---------- S05: the gap, what was assigned, and what cannot be assigned ---------- */
  function gapHTML(u) {
    if (!(u.tas || u.zones || u.areas)) return '';
    var res = comp(S.region), zs = u.tas ? [u] : u.zones ? u.zones : allZones(u), out = [];
    prios().forEach(function (p) {
      if (WP.kindOf(p) !== 'season') return;
      var gap = 0, assigned = 0, un = 0, unsched = 0;
      zs.forEach(function (z) { var za = res.zoneAlloc[z.id] && res.zoneAlloc[z.id][p.id]; if (!za) return; gap += za.gap; un += za.unabsorbed;
        z.tas.forEach(function (t) { var r = res.byTA[t.id]; assigned += r.calcs[p.id].ask; var it = (r.plan.unscheduled || []).filter(function (x) { return x.pid === p.id; })[0]; if (it) unsched += it.unscheduled; }); });
      if (un > 0.5 || unsched > 0.5) out.push({ p: p, gap: gap, assigned: assigned, un: un, unsched: unsched });
    });
    if (!out.length) return '';
    return '<section class="sec"><div class="panel" style="border-left:4px solid var(--s-behind)"><h3>Not all of the gap can be delivered</h3><ul class="flags">' + out.map(function (o) {
      return '<li><b>' + esc(o.p.title) + '</b>: short of the ' + DAYS_LONG[o.p.deadline] + ' target by <b>' + esc(amt(o.p.metric, o.gap)) + '</b>. Assigned to TAs who are behind: ' + esc(amt(o.p.metric, o.assigned)) + '.' +
        (o.un > 0.5 ? ' Cannot be assigned, because the TAs have no more ' + esc(M[o.p.metric].unit) + ' left to work with: <b>' + esc(amt(o.p.metric, o.un)) + '</b>.' : '') +
        (o.unsched > 0.5 ? ' Assigned but no room in TA hours before the deadline: <b>' + esc(amt(o.p.metric, o.unsched)) + '</b>.' : '') + '</li>';
    }).join('') + '</ul><p class="sub" style="margin-top:6px">Escalate this to the RM: move the deadline, add people, or lower the target. Reweighting alone cannot close it.</p></div></section>';
  }
  /* ---------- S11: trees and chicks by Stawi Station, for the ZS ---------- */
  function stawiHTML(u) {
    if (!u.tas || !prios().some(function (p) { return p.metric === 'trees' || WP.pillarOfP(p) === 'trees'; })) return '';
    var res = comp(S.region), byS = {};
    u.stawi.forEach(function (st) { byS[st] = { tO: 0, tC: 0, tD: 0, cO: 0, cC: 0, cD: 0, quiet: [] }; });
    u.tas.forEach(function (t) {
      var ordered = 0; for (var i = 0; i <= S.day; i++) ordered += t.daily.trees[i];
      var chicks = Math.round(ordered * t.chickShare), trees = ordered - chicks, x = byS[t.stawi];
      var tc = Math.floor(trees * t.collectF), cc = Math.floor(chicks * t.collectF);
      x.tO += trees; x.cO += chicks; x.tC += tc; x.cC += cc; x.tD += Math.floor(tc * t.distF); x.cD += Math.floor(cc * t.distF);
      if (ordered === 0) x.quiet.push(t.name);
    });
    var h = '<section class="sec">' + secHead('people', 'Trees and chicks by Stawi Station', 'Orders, collection and distribution, counted separately. Up to ' + DAYS_LONG[S.day] + '.') +
      '<div class="panel"><div class="scroll"><table><thead><tr><th>Station</th><th class="r">Trees ordered</th><th class="r">collected</th><th class="r">distributed</th><th class="r">Chicks ordered</th><th class="r">collected</th><th class="r">distributed</th><th>Follow up</th></tr></thead><tbody>';
    u.stawi.forEach(function (st) {
      var x = byS[st], fl = [];
      if (x.tO && x.tD / x.tO < 0.5) fl.push('tree distribution behind');
      if (x.cO && x.cD / x.cO < 0.5) fl.push('chick distribution behind');
      if (x.quiet.length) fl.push('no orders yet: ' + x.quiet.join(', '));
      h += '<tr><td><b>' + esc(st) + '</b></td><td class="r n">' + x.tO + '</td><td class="r n">' + x.tC + '</td><td class="r n">' + x.tD + '</td><td class="r n">' + x.cO + '</td><td class="r n">' + x.cC + '</td><td class="r n">' + x.cD + '</td><td>' + (fl.length ? '<span class="chip c-slip">Follow up</span> ' + esc(fl.join('; ')) : '<span class="muted">–</span>') + '</td></tr>';
    });
    return h + '</tbody></table></div><p class="sub" style="margin-top:8px">Illustrative: the stages and where each count comes from still need agreeing between Product and Operations.</p></div></section>';
  }
  /* ---------- S15: close the week deliberately and decide what carries forward ---------- */
  function closeOutHTML() {
    if (S.role !== 'rm' || S.wk !== 1) return '';
    var k = S.region + '|1', done = S.closed[k];
    if (done) return '<section class="sec">' + secHead('check', 'Week of ' + wkLabel(1) + ' closed', 'Closed ' + esc(done.at) + '. These decisions show when you plan the next week.') + '<div class="panel"><ul class="flags">' +
      done.items.map(function (it) { return '<li class="info"><b>' + esc(it.title) + '</b>: ' + esc(it.gapText) + ' · ' + esc(it.decision) + '</li>'; }).join('') + '</ul></div></section>';
    if (S.day < 5) return '<section class="sec"><p class="sub">Closing the week opens when the week is over: set “Up to” to Saturday.</p></section>';
    var res = comp(S.region), items = [];
    prios().concat(dprios()).forEach(function (p) {
      var rows = isDA(p) ? res.dRows : res.rows, missed = rows.filter(function (r) { return r.calcs[p.id] && r.calcs[p.id].remaining > (M[p.metric].unit === 'KES' ? 500 : 0.5); });
      var gap = sum(missed, function (r) { return r.calcs[p.id].remaining; });
      items.push({ p: p, missed: missed.length, n: rows.length, gap: gap });
    });
    var h = '<section class="sec">' + secHead('check', 'Close the week of ' + wkLabel(1), 'What was missed, and what carries into next week. Results stay as they are; corrections can still come in.') + '<div class="panel"><div class="scroll"><table><thead><tr><th>Priority</th><th class="r">Staff short</th><th class="r">Still owed</th><th>Decision</th></tr></thead><tbody>';
    items.forEach(function (it, i) {
      h += '<tr><td><b>' + esc(it.p.title) + '</b> <span class="muted">' + (isDA(it.p) ? 'Duka' : 'TA') + '</span></td><td class="r n">' + it.missed + ' of ' + it.n + '</td><td class="r n">' + (it.gap > 0 ? esc(amt(it.p.metric, it.gap)) : '–') + '</td><td>' +
        (it.gap > 0 ? '<select id="carry' + i + '"><option>Carry the gap into next week</option><option>Covered by next week’s targets</option><option>Drop it</option></select>' : '<span class="chip c-done">Met</span>') + '</td></tr>';
    });
    return h + '</tbody></table></div><div class="planhd" style="margin-top:10px"><button class="btn solid" data-act="closeWeek">Close the week</button></div></div></section>';
  }
  function territoryHome(t) {
    S.ta = t.id; S.zone = t.zoneId;
    var r = comp(S.region).byTA[t.id], pl = peekPlan(t.id), days = pl ? effDays(pl, r) : r.plan.days, mine = S.role === 'ta';
    var h = unitCard(t) + changeSummaryHTML(t.id) + todayHTML(t, days, mine, pl) + prioList(t) + leadersHTML(t) + (musts().some(function (m) { return mustTAs(m, t).length || m.lead === 'TA'; }) ? mustHTML(t) : '') + (prios().some(function (p) { return WP.pillarOfP(p) === 'enrolment'; }) ? farmCard(mine ? 'Use it on enrolment visits: map the farmer’s field, protect household maize first, then show what the rest of the land could earn. It works on a phone, in the field.' : 'TAs use it on enrolment visits to map a farmer’s field, protect household maize and show what the rest of the land could earn.') : '');
    h += '<section class="sec">' + secHead('calendar', (mine ? 'Your plan' : 'The plan') + ' for the rest of the week', mine ? 'Worked out from the priorities and your groups’ data. Mark each task done on the day, or flag it if it cannot be done.' : '') + dayBlocks(days) + '</section>';
    return h;
  }
  function daHome(o) {
    S.ta = o.id; S.zone = o.zoneId;
    var r = comp(S.region).byDA[o.id], dpl = peekPlan(o.id), h = unitCard(o) + changeSummaryHTML(o.id) + todayHTML(o, dpl ? effDays(dpl, r) : r.plan.days, S.role === 'da', dpl) + prioList(o) + leadersHTML(o);
    h += '<section class="sec">' + secHead('calendar', (S.role === 'da' ? 'Your plan' : 'The plan') + ' for the rest of the week', '') + dayBlocks(effDays(peekPlan(o.id) || {}, r)) + '</section>';
    h += '<section class="sec">' + secHead('shop', S.role === 'da' ? 'Your dukas' : 'Dukas', '', o.dukas.length) + '<ul class="clist">' + o.dukas.map(function (d) { return '<li class="crow static"><span class="cr-n"><b>' + esc(d.name) + '</b><small>' + esc(d.village) + '</small></span></li>'; }).join('') + '</ul></section>';
    return h;
  }
  /* ---------- Must-dos: one-off tasks with a lead, people who join, one per unit and a deadline ----------
     They carry no weight and no score. The lead picks a day for each one; that day then takes its hours in each
     joining TA's plan. Above the lead they are counted as done, scheduled and not scheduled. */
  var LEVEL_OF = { AC: 'area', ZS: 'zone', TA: 'territory' }, PER_OK = { AC: ['area', 'zone', 'territory'], ZS: ['zone', 'territory'], TA: ['territory'] };
  var PER_WORD = { area: 'area', zone: 'zone', territory: 'territory' }, ROLE_LONG = { AC: 'AC', ZS: 'ZS', TA: 'TA' };
  function musts(regId) { regId = regId || S.region; return S.musts[regId] || (S.musts[regId] = WP.defaultMusts()); }
  function prevMusts(i) { for (var j = i - 1; j >= 2; j--) if (S.wkMusts[wkKey(j)]) return S.wkMusts[wkKey(j)]; return musts(); }
  function mustsWk() { if (S.wk === 1) return musts(); if (S.wk === 0) return []; return S.wkMusts[wkKey()] || prevMusts(S.wk); }
  function strHash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  function mustUnits(m, under) {
    var out = [], reg = DATA.byId[S.region];
    reg.areas.forEach(function (a) {
      if (m.per === 'area') { out.push(a); return; }
      a.zones.forEach(function (z) { if (m.per === 'zone') out.push(z); else z.tas.forEach(function (t) { out.push(t); }); });
    });
    if (!under || under.areas) return out;
    // under an area: its zones and territories; under a zone: its territories, and the zone's area for an area-wide one
    return out.filter(function (u) {
      if (u.id === under.id) return true;
      if (under.zones) return u.areaId === under.id;
      if (under.tas) return u.zoneId === under.id || u.id === under.areaId;
      return u.id === under.zoneId || u.id === under.areaId;
    });
  }
  function muName(u) { return u.territory ? u.territory + ' · ' + u.name : u.name; }
  function muArea(u) { return u.zones ? u : DATA.byId[u.areaId]; }
  function muZone(u) { return u.tas ? u : u.zoneId ? DATA.byId[u.zoneId] : null; }
  function leadOf(m, u) {
    if (m.lead === 'AC') { var a = muArea(u); return { role: 'AC', name: a.ac, unit: a }; }
    if (m.lead === 'ZS') { var z = muZone(u); return { role: 'ZS', name: z.zs, unit: z }; }
    return { role: 'TA', name: u.name, unit: u };
  }
  function mustKey(m, u) { return S.region + '|' + m.id + '|' + u.id; }
  /* saved state, else a made-up starting point for the sample must-do so the counts have something to show */
  function mustState(m, u) {
    var k = mustKey(m, u); if (S.mustSt[k]) return S.mustSt[k];
    if (m.id !== 'm1' || m.seed === false) return { day: null, done: false };
    var r = strHash('must|' + k), r2 = strHash('mustd|' + k);
    if (r > 0.55) return { day: null, done: false, seed: true };
    var day = Math.min(m.deadline, Math.floor(r2 * (m.deadline + 1)));
    return { day: day, done: day <= S.day && strHash('mdone|' + k) < 0.8, seed: true };
  }
  function mustStatus(m, u) {
    var st = mustState(m, u);
    if (st.done) return 'done';
    if (st.day != null) return st.day <= S.day ? 'late' : 'scheduled';
    return m.deadline <= S.day ? 'missed' : 'open';
  }
  var MUST_CHIP = { done: ['Done', 'c-done'], scheduled: ['Scheduled', 'c-on'], late: ['Not marked done', 'c-slip'], open: ['Not scheduled', 'c-none'], missed: ['Missed', 'c-crit'] };
  function mustCounts(m, units) {
    var c = { done: 0, scheduled: 0, late: 0, open: 0, missed: 0, n: units.length };
    units.forEach(function (u) { c[mustStatus(m, u)]++; });
    return c;
  }
  function withText(m) { return (m.with || []).length ? ', with the ' + m.with.join(' and the ') : ''; }
  function mustRule(m) { return 'Led by the ' + m.lead + withText(m) + ' · one per ' + PER_WORD[m.per] + ' · by ' + DAYS_LONG[m.deadline] + ' · about ' + fmtH(m.hours) + ' h each'; }
  /* which TAs give their time on the day: the TA of a territory, or every TA of a zone or area */
  function mustTAs(m, u) {
    if (m.lead !== 'TA' && (m.with || []).indexOf('TA') < 0) return [];
    if (u.territory) return [u];
    if (u.tas) return u.tas;
    var o = []; u.zones.forEach(function (z) { z.tas.forEach(function (t) { o.push(t); }); }); return o;
  }
  function busyMap(regId) {
    var out = {}, keep = S.region; S.region = regId;
    musts(regId).forEach(function (m) {
      mustUnits(m).forEach(function (u) {
        var st = mustState(m, u); if (st.day == null || st.day <= S.day || st.done) return;
        var ld = leadOf(m, u), z = muZone(u), who = [ROLE_LONG[ld.role] + ' ' + ld.name];
        (m.with || []).forEach(function (w) { if (w === 'ZS' && z && ld.role !== 'ZS') who.push('ZS ' + z.zs); if (w === 'AC' && ld.role !== 'AC') who.push('AC ' + muArea(u).ac); });
        mustTAs(m, u).forEach(function (t) {
          var b = (out[t.id] = out[t.id] || {}); (b[st.day] = b[st.day] || []).push({ mid: m.id, hours: m.hours, lead: ROLE_LONG[ld.role] + ' ' + ld.name, due: m.deadline, who: who.concat(ld.role === 'TA' ? [] : ['You']),
            where: u.territory || u.name, text: m.title + ' for ' + (u.territory ? u.territory : u.name) + ', led by ' + ROLE_LONG[ld.role] + ' ' + ld.name, output: m.title + ' held' });
        });
      });
    });
    S.region = keep; return out;
  }
  function mustSig(regId) { return JSON.stringify(musts(regId)) + JSON.stringify(Object.keys(S.mustSt).filter(function (k) { return k.indexOf(regId + '|') === 0; }).map(function (k) { return [k, S.mustSt[k]]; })); }
  /* does the lead's share fit? one AC leading a meeting in each of 15 territories needs 45 hours */
  function mustLoad(m) {
    var leads = {}; mustUnits(m).forEach(function (u) { var l = leadOf(m, u); leads[l.unit.id] = (leads[l.unit.id] || 0) + 1; });
    var counts = Object.keys(leads).map(function (k) { return leads[k]; }), most = Math.max.apply(null, counts.concat([0]));
    var avail = sum(WP.DAY_CAP.slice(0, m.deadline + 1), function (x) { return x; }), need = most * m.hours;
    return { per: most, need: need, avail: avail, fits: need <= avail * 0.6 };
  }
  function safeUrl(u) { u = String(u || '').trim(); return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : ''; }
  function howHTML(list, label) {
    list = (list || []).filter(function (x) { return x && String(x.text || '').trim(); }); if (!list.length) return '';
    return '<div class="howto"><b>' + esc(label || 'How to') + '</b><ul>' + list.map(function (x) { var u = safeUrl(x.url); return '<li>' + esc(x.text) + (u ? ' <a href="' + esc(u) + '" target="_blank" rel="noopener">Open the guide<span class="sr"> (opens in a new tab)</span> ↗</a>' : '') + '</li>'; }).join('') + '</ul></div>';
  }
  function howEditHTML(list, attr, i) {
    var h = '<div class="howedit"><span class="pe-k">How to <small>(shown on task cards; no hours, no score)</small></span><ul>';
    (list || []).forEach(function (x, j) {
      h += '<li><input type="text" ' + attr + '="' + i + '|' + j + '" data-hf="text" value="' + esc(x.text) + '" aria-label="How-to line" placeholder="For example: use the standard product pitch">' +
        '<input type="url" ' + attr + '="' + i + '|' + j + '" data-hf="url" value="' + esc(x.url || '') + '" aria-label="Link to a guide (optional)" placeholder="Link to a guide (optional)">' +
        '<button class="btn small" data-act="howRemove" data-how="' + attr + '|' + i + '|' + j + '" aria-label="Remove this line">Remove</button></li>';
    });
    return h + '</ul><button class="btn small" data-act="howAdd" data-how="' + attr + '|' + i + '">Add a how-to line</button></div>';
  }

  /* the RM's must-do list, below the priorities */
  function mustSetHTML() {
    var l = mustsWk(), ro = S.role !== 'rm' || S.wk === 0;
    var h = '<section class="panel sec mset"><h2>Must-dos</h2><p class="sub" style="margin:4px 0 12px">One-off tasks with a lead and a deadline, like a meeting in every territory. No weight and no score: each one is counted as done, scheduled or not scheduled. The lead picks the day, and that day then takes its hours in each TA’s plan.</p>';
    if (!l.length) h += '<p class="sub">No must-dos this week.</p>';
    l.forEach(function (m, i) {
      if (ro) { h += '<div class="mcard"><b>' + esc(m.title) + '</b><p class="sub">' + esc(mustRule(m)) + '</p><p>' + esc(m.text || '') + '</p>' + howHTML(m.how) + '</div>'; return; }
      var ld = mustLoad(m);
      h += '<article class="mcard pe"><div class="pe-head"><input class="pe-title" type="text" data-mf="title" data-mi="' + i + '" value="' + esc(m.title) + '" aria-label="Must-do name"></div>' +
        '<div class="pe-line"><span class="pe-k">Who</span><div class="pe-s"><span>Led by the</span><select data-mf="lead" data-mi="' + i + '" aria-label="Who leads it">' + ['AC', 'ZS', 'TA'].map(function (r) { return '<option' + (r === m.lead ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select><span>with the</span>' +
        ['AC', 'ZS', 'TA'].filter(function (r) { return r !== m.lead; }).map(function (r) { return '<label class="pe-chk"><input type="checkbox" data-mf="with" data-mr="' + r + '" data-mi="' + i + '"' + ((m.with || []).indexOf(r) >= 0 ? ' checked' : '') + '> ' + r + '</label>'; }).join('') + '</div></div>' +
        '<div class="pe-line"><span class="pe-k">How many</span><div class="pe-s"><span>One per</span><select data-mf="per" data-mi="' + i + '" aria-label="One per">' + PER_OK[m.lead].map(function (p) { return '<option value="' + p + '"' + (p === m.per ? ' selected' : '') + '>' + PER_WORD[p] + '</option>'; }).join('') + '</select>' +
        '<span>by</span><select data-mf="deadline" data-mi="' + i + '" aria-label="Deadline">' + DAYS_LONG.map(function (d, j) { return '<option value="' + j + '"' + (j === m.deadline ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select>' +
        '<span>about</span><input type="number" class="pe-n" min="0.5" max="8" step="0.5" data-mf="hours" data-mi="' + i + '" value="' + m.hours + '" aria-label="Hours each"><span>h each</span></div></div>' +
        '<div class="readas' + (ld.fits ? '' : ' warnbg') + '">' + (ld.fits ? 'Each ' + m.lead + ' leads up to ' + ld.per + ': about ' + fmtH(ld.need) + ' h of the ' + fmtH(ld.avail) + ' h up to ' + DAYS_LONG[m.deadline] + '.' :
          '<b>This does not fit.</b> Each ' + m.lead + ' leads up to ' + ld.per + ': ' + ld.per + ' × ' + fmtH(m.hours) + ' h = ' + fmtH(ld.need) + ' h, against ' + fmtH(ld.avail) + ' h up to ' + DAYS_LONG[m.deadline] + ', with their own work as well. Give it a later deadline, spread it over more than one week, or let ' + (m.lead === 'AC' ? 'the ZS' : 'the TA') + ' lead.') + '</div>' +
        (m.lead === 'TA' ? '<div class="pe-line"><span class="pe-k">Visit report</span><div class="pe-s"><select data-mf="visit" data-mi="' + i + '" aria-label="Visit report">' + [['', 'Region setting: ' + MODE_WORD[vcfg().must.mode].toLowerCase()], ['required', 'Required'], ['optional', 'Optional'], ['off', 'Not needed']].map(function (o) { return '<option value="' + o[0] + '"' + ((m.visit || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></div>' : '') +
        '<details class="pe-more"' + (S.openMore === 'data-mhow|' + i ? ' open' : '') + '><summary>Note, how-to lines, remove</summary><label class="field"><span>Note to staff</span><textarea rows="2" data-mf="text" data-mi="' + i + '">' + esc(m.text || '') + '</textarea></label>' + howEditHTML(m.how, 'data-mhow', i) +
        '<div class="pe-row2"><span></span><button class="btn small" data-act="mustRemove" data-mi="' + i + '">Remove must-do</button></div></details></article>';
    });
    if (!ro) h += '<div class="planhd" style="margin-top:10px"><button class="btn small" data-act="mustAdd">Add a must-do</button></div>';
    return h + '</section>';
  }

  /* on a home: the lead schedules and marks done; above the lead, counts by the unit below; others see the dates */
  function mustHTML(u) {
    var l = musts(); if (!l.length || S.wk !== 1) return '';
    var lvl = u.areas ? 'region' : u.zones ? 'area' : u.tas ? 'zone' : 'territory';
    var h = '';
    l.forEach(function (m) {
      var units = mustUnits(m, u.areas ? null : u); if (!units.length) return;
      var c = mustCounts(m, units), myRole = S.role.toUpperCase(), lead = myRole === m.lead;
      var leadLvl = LEVEL_OF[m.lead], order = ['region', 'area', 'zone', 'territory'], above = order.indexOf(lvl) < order.indexOf(leadLvl);
      h += '<div class="mhome"><div class="pl-t"><b>' + esc(m.title) + '</b><span class="chip c-none">Must-do</span></div><p class="sub">' + esc(mustRule(m)) + '</p>' +
        '<p class="mcount"><b>' + c.done + ' of ' + c.n + ' done</b> · ' + c.scheduled + ' scheduled' + (c.late ? ' · ' + c.late + ' not marked done' : '') + ' · ' + c.open + ' not scheduled' + (c.missed ? ' · <span class="bad">' + c.missed + ' missed</span>' : '') + '</p>' +
        '<div class="mbar" aria-hidden="true"><i class="f-done" style="width:' + (c.done / c.n * 100) + '%"></i><i class="f-on" style="width:' + ((c.scheduled + c.late) / c.n * 100) + '%"></i></div>';
      if (above && !lead) {
        // counts by the unit below this one, least scheduled first, with the person who leads them
        var kids = u.areas ? u.areas : u.zones ? u.zones : [];
        var rowsK = kids.map(function (k) { var us = mustUnits(m, k), ck = mustCounts(m, us); return { k: k, c: ck, todo: ck.open + ck.missed + ck.late }; }).filter(function (x) { return x.c.n; }).sort(function (a, b) { return b.todo - a.todo; });
        h += '<div class="scroll"><table class="mtab"><thead><tr><th>' + (u.areas ? 'Area' : 'Zone') + '</th><th>Lead</th><th class="r">Done</th><th class="r">Scheduled</th><th class="r">Not scheduled</th></tr></thead><tbody>' + rowsK.map(function (x) {
          var ld = m.lead === 'AC' ? 'AC ' + muArea(x.k).ac : m.lead === 'ZS' ? (x.k.tas ? 'ZS ' + x.k.zs : 'Their ZSs') : 'Their TAs';
          return '<tr><td>' + esc(x.k.name) + '</td><td>' + esc(ld) + '</td><td class="r n">' + x.c.done + '</td><td class="r n">' + (x.c.scheduled + x.c.late) + '</td><td class="r n' + (x.c.open + x.c.missed ? ' bad' : '') + '">' + (x.c.open + x.c.missed) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
        if (c.open + c.missed) h += '<p class="sub">Next step: ask ' + (m.lead === 'AC' ? 'the AC' : m.lead === 'ZS' ? 'the ZSs' : 'the TAs') + ' of the ' + (u.areas ? 'area' : 'zone') + ' at the top to pick a day for each one before ' + DAYS_LONG[m.deadline] + '.</p>';
      } else {
        var ld0 = leadOf(m, units[0]);
        h += '<ul class="mlist">' + units.map(function (x) {
          var st = mustState(m, x), s0 = mustStatus(m, x), chip = MUST_CHIP[s0], k = mustKey(m, x), canSet = lead && leadOf(m, x).unit.id === (S.role === 'ac' ? sArea().id : S.role === 'zs' ? sZone().id : sTa().id);
          var day = canSet ? '<select data-mday="' + esc(k) + '" aria-label="Day for ' + esc(muName(x)) + '"><option value="">Pick a day</option>' + DAYS_LONG.slice(0, m.deadline + 1).map(function (d, j) { return '<option value="' + j + '"' + (st.day === j ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select>'
            : '<span>' + (st.day != null ? DAYS_LONG[st.day] : 'No day yet') + '</span>';
          return '<li><span class="ml-n">' + esc(muName(x)) + '</span>' + day + '<span class="chip ' + chip[1] + '">' + chip[0] + '</span>' +
            (canSet && st.day != null && !st.done ? '<button class="btn small" data-act="mustDone" data-mk="' + esc(k) + '">Mark done</button>' : '') + (canSet && st.done ? '<button class="btn small" data-act="mustUndo" data-mk="' + esc(k) + '">Undo</button>' : '') + '</li>';
        }).join('') + '</ul>';
        h += '<p class="sub">' + (lead ? 'You lead these. Pick a day for each one: it then goes into the TA’s plan for that day. Mark each one done once it has happened; the TA can flag it if it did not.' : 'Led by ' + ROLE_LONG[ld0.role] + ' ' + esc(ld0.name) + '. They pick the day and mark it done; the day shows in each TA’s plan.') + '</p>';
      }
      h += howHTML(m.how) + '</div>';
    });
    return h ? '<section class="sec">' + secHead('check', 'Must-dos', 'One-off tasks with a lead and a deadline. Counted, not scored.') + '<div class="panel">' + h + '</div></section>' : '';
  }

  /* ---------- Daily summary: what the RM posts each morning, drafted from the data ---------- */
  function viewSummary() {
    var l = S.prios[S.region].filter(function (p) { return !isDA(p); });
    var p = l.filter(function (q) { return q.id === S.sumP; })[0] || l.filter(function (q) { return WP.kindOf(q) === 'season'; })[0] || l[0], d = S.day, m = M[p.metric];
    var res = sres(), rows = res.rows, u = curUnit();
    var dayVal = function (r) { var g = r.calcs[p.id].gain; return g - (d > 0 ? WP.calcTA(r.ta, p, d - 1).gain : 0); };
    var vals = rows.map(function (r) { return { r: r, v: dayVal(r) }; }), avg = vals.length ? sum(vals, function (x) { return x.v; }) / vals.length : 0;
    var top = vals.slice().sort(function (a, b) { return b.v - a.v; }).slice(0, 5);
    var zs = {}; rows.forEach(function (r) { (zs[r.zone.id] = zs[r.zone.id] || []).push(r); });
    var cum = function (r) { var c = r.calcs[p.id]; return WP.kindOf(p) === 'season' ? c.A0 + c.gain : c.gain; };
    var ztop = Object.keys(zs).map(function (k) { var rr = zs[k]; return { z: DATA.byId[k], v: sum(rr, cum) / rr.length }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 5);
    var onPace = rows.filter(function (r) { var s = r.calcs[p.id].status; return s === 'done' || s === 'ahead' || s === 'on'; }).length;
    var n1 = function (x) { return m.unit === 'KES' ? 'KES ' + (Math.round(x / 1000) * 1000).toLocaleString('en-GB') : (x < 10 && Math.round(x) !== x ? x.toFixed(1) : String(Math.round(x))) + ' ' + m.unit; };
    var dayN = DAYS_LONG[d] + ' ' + WP.DAY_DATES[d];
    var t = [];
    t.push('📊 *Daily summary, ' + unitName(u) + '*');
    t.push('On ' + dayN + ' we averaged ' + n1(avg) + ' per TA for ' + p.title.toLowerCase() + '.');
    t.push(''); t.push('🥇 *Top ' + top.length + ' TAs on ' + DAYS_LONG[d] + '*');
    top.forEach(function (x, i) { t.push((i + 1) + '. ' + x.r.ta.territory + ' / ' + x.r.ta.name + ': ' + n1(x.v)); });
    if (ztop.length > 1) { t.push(''); t.push('🌐 *Top ' + ztop.length + ' zones (' + m.unit + ' per TA, ' + (WP.kindOf(p) === 'season' ? 'season to date' : 'this week') + ')*'); ztop.forEach(function (x, i) { t.push((i + 1) + '. ' + x.z.name + ' / ' + x.z.zs + ': ' + n1(x.v) + ' per TA'); }); }
    t.push(''); t.push('⚡ ' + onPace + ' of ' + rows.length + ' TAs are on pace for ' + p.title.toLowerCase() + '.');
    t.push('🎯 *Target:* ' + targetText(p) + '.');
    var hw = (p.how || []).filter(function (x) { return String(x.text || '').trim(); });
    if (hw.length) { t.push(''); t.push('🛠️ *How to*'); hw.forEach(function (x, i) { t.push((i + 1) + '. ' + x.text + (safeUrl(x.url) ? ' ' + safeUrl(x.url) : '')); }); }
    var ml = musts(); if (ml.length) { t.push(''); t.push('📌 *Must-dos*'); ml.forEach(function (mm) { var c = mustCounts(mm, mustUnits(mm, u.areas ? null : u)); t.push(mm.title + ': ' + c.done + ' of ' + c.n + ' done, ' + (c.scheduled + c.late) + ' scheduled, ' + (c.open + c.missed) + ' not scheduled.'); }); }
    if (String(S.sumNote || '').trim()) { t.push(''); t.push(S.sumNote.trim()); }
    t.push(''); t.push('_Prototype: made-up data._');
    var txt = t.join('\n');
    var h = '<section class="sec">' + secHead('chart', 'Ready to post', 'Drafted from the data up to ' + DAYS_LONG[d] + '. Pick the priority, add your own line, copy it into WhatsApp.') +
      '<div class="panel"><div class="pe-s" style="margin-bottom:10px"><label class="field" style="flex-direction:row;align-items:center;gap:8px"><span>Priority</span><select id="sumP">' + l.map(function (q) { return '<option value="' + q.id + '"' + (q.id === p.id ? ' selected' : '') + '>' + esc(q.title) + '</option>'; }).join('') + '</select></label></div>' +
      '<label class="field"><span>Your own line</span><textarea id="sumNote" rows="2" placeholder="For example: Let’s keep pushing and make this a record season. Yes we can!">' + esc(S.sumNote || '') + '</textarea></label>' +
      '<pre class="sumtxt" id="sumTxt">' + esc(txt) + '</pre><div class="planhd"><button class="btn solid small" data-act="sumCopy">Copy the text</button></div>' +
      '<p class="sub" style="margin-top:8px">The numbers, the ranking and the pace count come from the same data as the scoreboards. You only write the encouragement.</p></div></section>';
    return h;
  }

  /* ---------- the Director's goals for the half or the year, and the leagues ----------
     The Director sets a few goals for the period. Each region's share comes from its own data: a % reads its own
     data set, a number is split by its share of that data set, and a measure with no data set behind it gives every
     region the same share. Regions are ranked on the Director's goals; areas, zones, TAs and Duka Assistants on the
     RM's priorities for the week. People see the top five and their own place, never the full list of people. */
  function gPer() { return WP.PERIODS[S.goals.period] || WP.PERIODS.H2; }
  function countryUnit() { var a = []; DATA.regions.forEach(function (r) { a = a.concat(r.areas); }); return { id: 'country', name: 'All regions', country: true, areas: a }; }
  var gCache = {};
  function goalCalc(u, d) {
    d = d == null ? S.day : d;
    var key = u.id + '|' + d + '|' + JSON.stringify(S.goals);
    if (!gCache[key]) { if (Object.keys(gCache).length > 60) gCache = {}; gCache[key] = WP.goalScore(S.goals, u, DATA.regions, d); }
    return gCache[key];
  }
  function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function moveTxt(now, before) { if (before == null || before === now) return 'the same place as last week'; var k = Math.abs(before - now); return (before > now ? 'up ' : 'down ') + k + (k === 1 ? ' place' : ' places') + ' since last week'; }
  function moveChip(now, before) {
    if (before == null) return '';
    if (before === now) return '<span class="mv same" title="Same place as last week"><span class="sr">same place as last week</span>–</span>';
    var up = before > now, k = Math.abs(before - now);
    return '<span class="mv ' + (up ? 'up' : 'down') + '"><span aria-hidden="true">' + (up ? '▲' : '▼') + k + '</span><span class="sr">' + (up ? 'up ' : 'down ') + k + ' since last week</span></span>';
  }
  /* best first; ties go by name so the order never jumps about */
  function ranked(list) {
    var a = list.slice().sort(function (x, y) { return (y.v - x.v) || String(x.name).localeCompare(String(y.name)); });
    a.forEach(function (x, i) { x.rank = i + 1; });
    if (list.length && list[0].prev != null) list.slice().sort(function (x, y) { return (y.prev - x.prev) || String(x.name).localeCompare(String(y.name)); }).forEach(function (x, i) { x.prevRank = i + 1; });
    return a;
  }
  function regionLeague() {
    return ranked(DATA.regions.map(function (r) { var c = goalCalc(r), p = goalCalc(r, -1); return { id: r.id, name: r.name, sub: 'RM ' + r.rm, v: c.score, prev: p.score, calc: c, u: r }; }));
  }
  function goalTargetText(g) {
    var m = M[g.metric], per = gPer();
    if (WP.goalMode(g) === 'pct') return g.target + '% ' + WP.BASES[m.of].label + ' by ' + per.end;
    return amt(g.metric, g.target) + ' across the country by ' + per.end;
  }
  function splitText(g) {
    var m = M[g.metric];
    if (WP.goalMode(g) === 'pct') return 'Each region: ' + g.target + '% of its own ' + WP.BASES[m.of].short + '.';
    if (m.of && WP.GOAL_OF[m.of]) return 'Shared out by each region’s ' + WP.BASES[m.of].short + ', so a region with more of it carries more.';
    return 'No data set sits behind this measure, so every region gets the same share: ' + amt(g.metric, g.target / DATA.regions.length) + '.';
  }
  function shareWord(g, it) { var m = M[g.metric]; return it.how === 'pct' ? g.target + '% of your ' + WP.BASES[m.of].short : it.how === 'share' ? 'shared by your ' + WP.BASES[m.of].short : 'the same for every region'; }
  function goalLine(g, it, u, extra) {
    var v = it.prog * 100, st = statusFromScore(v), per = gPer(), p0 = { metric: g.metric, pillar: g.pillar };
    var shareTxt = u.country ? esc(goalTargetText(g)) + '.' : (S.role === 'rm' ? 'Your share: ' : 'Share: ') + amt(g.metric, it.target) + ' by ' + per.end + ' (' + shareWord(g, it) + ').';
    var s = 'Done so far: ' + amt(g.metric, it.done) + '. By now about ' + amt(g.metric, it.expected) + ' should be done.' + (it.done < it.target && it.weeksLeft >= 1 ? ' To finish: about ' + amt(g.metric, it.perWeek) + ' a week for the ' + Math.round(it.weeksLeft) + ' weeks left.' : it.done >= it.target ? ' The share is already done.' : '');
    return '<li class="pl">' + pIcon(p0) + '<div class="pl-b"><span class="pl-p">' + esc(WP.PILLARS[WP.pillarOfP(p0)].label) + '</span><div class="pl-t"><b>' + esc(g.title) + '</b><span class="pl-w">' + g.weight + '%</span></div>' +
      '<p class="pl-s">' + shareTxt + '</p><p class="pl-s">' + s + '</p>' + (extra || '') +
      '<div class="pl-bar"><i class="' + fcls(st) + '" style="width:' + Math.min(100, v) + '%"></i></div>' +
      '<details><summary>How is this worked out?</summary><p>' + esc(splitText(g)) + '</p><p>The pace line runs straight from the start of ' + esc(per.label) + ' to ' + esc(per.end) + '. We are ' + Math.round(it.elapsed * 100) + '% of the way. ' + (WP.goalMode(g) === 'pct' ? 'A percentage counts everything done on that data set so far.' : 'A number counts what was done in the period.') + ' The number (' + Math.round(v) + ') is how much of the pace line is done, out of 100. A goal ahead of its pace counts as 100, so one goal cannot cover for another.</p><p>Prototype: the weeks before the week of 9 November are made up from each person’s usual pace.</p></details>' +
      '</div><div class="pl-r"><span class="pl-n num">' + Math.round(v) + '</span>' + stateLine(v) + '</div></li>';
  }
  function shortGoal(g) { return { dsales: 'Duka sales', hvc: 'HVC', repaid: 'Repay', clients: 'Clients', groups: 'Groups' }[g.metric] || M[g.metric].label.split(' ')[0]; }
  function regionTable(lg, meId) {
    var G = S.goals.list;
    return '<div class="scroll"><table class="lgt"><thead><tr><th>Place</th><th>Region</th><th class="r">Score</th>' + G.map(function (g) { return '<th class="r" title="' + esc(g.title) + '">' + esc(shortGoal(g)) + '</th>'; }).join('') + (S.role === 'dir' ? '<th></th>' : '') + '</tr></thead><tbody>' +
      lg.map(function (x) {
        return '<tr' + (x.id === meId ? ' class="me"' : '') + '><td class="n"><b>' + ord(x.rank) + '</b> ' + moveChip(x.rank, x.prevRank) + '</td><td><b>' + esc(x.name) + '</b><div class="muted" style="font-size:13px">' + esc(x.sub) + '</div></td><td class="r n"><b>' + Math.round(x.v) + '</b></td>' +
          x.calc.items.map(function (it) { var v = it.prog * 100; return '<td class="r n"><span class="dot ' + fcls(statusFromScore(v)) + '" aria-hidden="true"></span>' + Math.round(v) + '</td>'; }).join('') +
          (S.role === 'dir' ? '<td><button class="btn small" data-act="openRM" data-id="' + x.id + '">Open as the RM</button></td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function dirHome() {
    var per = gPer(), cu = countryUnit(), cs = goalCalc(cu), lg = regionLeague(), G = S.goals.list, ws = sum(G, function (g) { return g.weight; });
    var wi = -1, wv = 1e9; cs.items.forEach(function (it, i) { if (it.prog * 100 < wv) { wv = it.prog * 100; wi = i; } });
    var el = cs.items.length ? Math.round(cs.items[0].elapsed * 100) : 0, lead = lg[0];
    var h = '<section class="poster" aria-label="Country">' + LEAF + '<div class="po-main"><div class="po-id"><span class="po-lv">Country</span><h1>All regions</h1><span class="po-who">Director · goals for ' + esc(per.label) + '</span></div><div class="po-scores">' + scoreBox('Goals', cs.score) + '</div></div>' +
      '<p class="po-say">The regions are ' + arc(sayOf(cs.score)) + ' on your goals for ' + esc(per.label) + ', ' + el + '% of the way through ' + (S.goals.period === 'Y' ? 'the year' : 'the half') + '.' + (wi >= 0 && wv < 95 ? ' Most help needed on <b>' + esc(G[wi].title) + '</b>.' : '') + '</p>' +
      (lead ? '<p class="po-rank">' + uic('trophy') + '<span><b>' + esc(lead.name) + ' leads the country</b>' + (lead.prevRank && lead.prevRank !== 1 ? ', up from ' + ord(lead.prevRank) + ' last week' : '') + '. ' + lg.slice(1, 3).map(function (x) { return esc(x.name) + ' is ' + ord(x.rank); }).join(', ') + '.</span></p>' : '') + '</section>';
    if (ws !== 100) h += '<p class="note warn sec">The goal weights total ' + ws + '%. Set them to 100 under Goals.</p>';
    h += '<section class="sec">' + secHead('target', 'Your goals for ' + esc(per.label), esc(per.long) + '. The whole country against each goal.', G.length) + '<ul class="plist2 sheet">' + G.map(function (g, i) { return goalLine(g, cs.items[i], cu); }).join('') + '</ul></section>';
    h += '<section class="sec">' + secHead('trophy', 'Regions on your goals', 'Best first. Each region is scored against its own share, so the biggest region does not win by size. ▲▼ is the change since last week.', lg.length) + regionTable(lg, null) + '</section>';
    return h;
  }
  /* the RM's region against the Director's goals: its place among the regions and what each goal still needs */
  function goalStripHTML(u) {
    if (!u.areas || !S.goals.list.length) return '';
    var per = gPer(), c = goalCalc(u), lg = regionLeague(), me = lg.filter(function (x) { return x.id === u.id; })[0], G = S.goals.list;
    var all = prios().concat(dprios()), served = G.map(function (g) { var ex = all.filter(function (p) { return p.metric === g.metric; }); return ex.length ? ex : all.filter(function (p) { return WP.pillarOfP(p) === g.pillar; }); });
    var n = served.filter(function (l) { return l.length; }).length, mine = S.role === 'rm';
    var h = '<section class="sec">' + secHead('trophy', 'The Director’s goals for ' + esc(per.label), esc(per.long) + '. ' + (mine ? 'Your' : 'The') + ' region’s share of each goal comes from its own data.', G.length);
    h += '<div class="lgband"><p><b>' + esc(u.name) + (me.rank === 1 ? ' leads the country' : ' is ' + ord(me.rank) + ' of ' + lg.length + ' regions') + '</b> on the Director’s goals, ' + moveTxt(me.rank, me.prevRank) + '.</p><ol class="lgmini">' +
      lg.map(function (x) { return '<li' + (x.id === u.id ? ' class="me"' : '') + '><span class="lg-r">' + ord(x.rank) + '</span><span class="lg-n">' + esc(x.name) + '</span><b class="num">' + Math.round(x.v) + '</b></li>'; }).join('') + '</ol></div>';
    h += '<p class="sub" style="margin:12px 0 10px">' + (mine ? 'Your' : 'The RM’s') + ' priorities this week serve <b>' + n + ' of the ' + G.length + '</b> goals.' + (n < G.length ? ' A goal with no priority this week can still move, but nobody is planned to push it.' : '') + '</p>';
    h += '<ul class="plist2 sheet">' + G.map(function (g, i) { var l = served[i]; return goalLine(g, c.items[i], u, '<p class="pl-s pl-you"><b>This week:</b> ' + (l.length ? l.map(function (p) { return esc(p.title); }).join(', ') + (l.length === 1 ? ' serves' : ' serve') + ' this goal.' : 'none of the priorities serves this goal.') + '</p>'); }).join('') + '</ul></section>';
    return h;
  }

  /* weekly leagues on the RM's priorities: this week, most improved since last week, best average over eight weeks */
  function meanOf(ids, sc) { return ids.length ? sum(ids, function (id) { return sc[id]; }) / ids.length : 0; }
  function lgVals(u) {
    if (u.role === 'DA') return { v: comp(S.region).byDA[u.id].score, prev: null, avg: null };
    var ids = idsUnder(u), h = histFor(), n = h.weeks.length;
    return { v: meanOf(ids, h.weeks[n - 1].score), prev: meanOf(ids, h.weeks[n - 2].score), avg: sum(h.weeks, function (w) { return meanOf(ids, w.score); }) / n };
  }
  function tasIn(zs) { var o = []; zs.forEach(function (z) { z.tas.forEach(function (t) { if (!t.vacant) o.push(t); }); }); return o; } // leagues rank people: vacant territories are left out
  function dasIn(zs) { var o = []; zs.forEach(function (z) { (z.das || []).forEach(function (t) { o.push(t); }); }); return o; }
  function lgEntry(x, cat) {
    var L = lgVals(x), isP = !(x.areas || x.zones || x.tas);
    return { id: x.id, u: x, name: unitName(x), sub: x.zones ? 'AC ' + x.ac : x.tas ? 'ZS ' + x.zs : x.role === 'DA' ? DATA.byId[x.zoneId].name : 'TA ' + x.name, person: isP,
      v: cat === 'up' ? L.v - L.prev : cat === 'avg' ? L.avg : L.v, prev: cat === 'week' && L.prev != null ? L.prev : null };
  }
  function lgRank(list, u, cat) { var r = ranked(list.map(function (x) { return lgEntry(x, cat || 'week'); })); return { list: r, me: r.filter(function (x) { return x.id === u.id; })[0] }; }
  /* one line on the poster: where this unit stands among its peers */
  function rankLine(u) {
    if (S.wk !== 1) return '';
    var mine = u.id === homeUnit().id, txt = '';
    if (u.areas) {
      if (!S.goals.list.length) return '';
      var lg = regionLeague(), me = lg.filter(function (x) { return x.id === u.id; })[0], nm = mine ? 'Your region' : esc(u.name);
      txt = '<b>' + nm + (me.rank === 1 ? ' leads the country' : ' is ' + ord(me.rank) + ' of ' + lg.length + ' regions') + '</b> on the Director’s goals for ' + esc(gPer().label) + ', ' + moveTxt(me.rank, me.prevRank) + '.';
    } else if (u.zones) {
      var reg = DATA.byId[u.regionId], a = lgRank(reg.areas, u), an = mine ? 'Your area' : esc(u.name);
      txt = '<b>' + an + (a.me.rank === 1 ? ' leads the ' + a.list.length + ' areas' : ' is ' + ord(a.me.rank) + ' of ' + a.list.length + ' areas') + '</b> in ' + esc(reg.name) + ' this week, ' + moveTxt(a.me.rank, a.me.prevRank) + '.';
    } else if (u.tas) {
      var ar = DATA.byId[u.areaId], z1 = lgRank(ar.zones, u), z2 = lgRank(allZones(DATA.byId[u.regionId]), u), zn = mine ? 'Your zone' : esc(u.name);
      txt = '<b>' + zn + (z1.me.rank === 1 ? ' leads the ' + z1.list.length + ' zones in ' + esc(ar.name) : ' is ' + ord(z1.me.rank) + ' of ' + z1.list.length + ' zones in ' + esc(ar.name)) + '</b> this week, ' + moveTxt(z1.me.rank, z1.me.prevRank) + '. In ' + esc(DATA.byId[u.regionId].name) + ' it is ' + ord(z2.me.rank) + ' of ' + z2.list.length + '.';
    } else {
      var ar2 = DATA.byId[u.areaId], isD = u.role === 'DA', l = lgRank(isD ? dasIn(ar2.zones) : tasIn(ar2.zones), u), who = mine ? 'You are' : esc(u.name) + ' is', lead = mine ? 'You lead' : esc(u.name) + ' leads';
      txt = '<b>' + (l.me.rank === 1 ? lead + ' the ' + l.list.length + (isD ? ' Duka Assistants' : ' TAs') : who + ' ' + ord(l.me.rank) + ' of ' + l.list.length + (isD ? ' Duka Assistants' : ' TAs')) + '</b> in ' + esc(ar2.name) + ' this week' + (isD ? '' : ', ' + moveTxt(l.me.rank, l.me.prevRank)) + '.';
    }
    return '<p class="po-rank">' + uic('trophy') + '<span>' + txt + '</span></p>';
  }
  var LG_CATS = [['week', 'This week'], ['up', 'Most improved'], ['avg', 'Best over 8 weeks']];
  function leadersHTML(u) {
    if (S.wk !== 1) return '';
    var opts, person = !(u.areas || u.zones || u.tas), ar = person ? DATA.byId[u.areaId] : null;
    if (u.areas) opts = [['area', 'Areas', u.areas], ['zone', 'Zones', allZones(u)], ['ta', 'TAs', tasIn(allZones(u))]];
    else if (u.zones) opts = [['zone', 'Zones', u.zones], ['ta', 'TAs', tasIn(u.zones)]];
    else if (u.tas) opts = [['ta', 'TAs', u.tas], ['da', 'Duka Assistants', u.das || []]];
    else if (u.role === 'DA') opts = [['da', 'Duka Assistants', dasIn(ar.zones)]];
    else opts = [['ta', 'TAs', tasIn(ar.zones)]];
    var lv = opts.filter(function (o) { return o[0] === S.lgLv; })[0] || opts[0], cats = lv[0] === 'da' ? LG_CATS.slice(0, 1) : LG_CATS, cat = cats.filter(function (c) { return c[0] === S.lgCat; })[0] || cats[0];
    var r = ranked(lv[2].map(function (x) { return lgEntry(x, cat[0]); })), top = r.slice(0, 5), selfId = S.role === 'ta' ? sTa().id : S.role === 'da' ? sDa().id : null;
    var me = selfId && r.filter(function (x) { return x.id === selfId; })[0];
    var where = person ? ar.name : u.name, many = lv[0] === 'ta' || lv[0] === 'da';
    var title = person ? 'Top 5 ' + (lv[0] === 'da' ? 'Duka Assistants' : 'TAs') + ' in ' + esc(where) : 'Leaders in ' + esc(where);
    var sub = (lv[0] === 'da' ? 'On the duka priorities.' : 'On the RM’s priorities.') + ' Each is scored against its own pace, so size does not decide. ' + (many ? 'Only the top five are shown' + (person ? ', with your own place.' : '. The full list is on the board below.') : '');
    var h = '<section class="sec lead5">' + secHead('trophy', title, sub) + '<div class="lgctl">';
    if (opts.length > 1) h += '<div class="seg" role="group" aria-label="Who">' + opts.map(function (o) { return '<button data-act="lgLv" data-v="' + o[0] + '" aria-pressed="' + (o === lv) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>';
    if (cats.length > 1) h += '<div class="seg" role="group" aria-label="Ranked by">' + cats.map(function (c) { return '<button data-act="lgCat" data-v="' + c[0] + '" aria-pressed="' + (c === cat) + '">' + esc(c[1]) + '</button>'; }).join('') + '</div>';
    h += '</div><ol class="lb">';
    function row(x) {
      var val = cat[0] === 'up' ? (x.v >= 0 ? '+' : '−') + Math.abs(x.v).toFixed(1) : String(Math.round(x.v));
      return '<li class="' + (x.id === selfId ? 'me' : '') + (x.rank === 1 ? ' first' : '') + '"><span class="lb-r">' + ord(x.rank) + '</span><span class="lb-n"><b>' + esc(x.name) + (x.id === selfId ? ' (you)' : '') + '</b><small>' + esc(x.sub) + '</small></span><span class="lb-v num">' + val + (cat[0] === 'up' ? '<small>points</small>' : '') + '</span>' + moveChip(x.rank, x.prevRank) + '</li>';
    }
    h += top.map(row).join('');
    if (me && me.rank > 5) h += '<li class="gap" aria-hidden="true">⋯</li>' + row(me);
    h += '</ol>' + (cat[0] === 'up' ? '<p class="sub" style="margin-top:8px">Most improved: score this week minus last week, in points.</p>' : cat[0] === 'avg' ? '<p class="sub" style="margin-top:8px">The average score over the last eight weeks: who keeps it up, not just this week.</p>' : '') + '</section>';
    return h;
  }

  /* the Director's Goals tab: a few goals, a period, and each region's share worked out from the data */
  function goalDefault(metric) {
    var g = { id: 'tmp', metric: metric, mode: 'num', target: 1, weight: 1 }, it = WP.goalScore({ period: S.goals.period, list: [g] }, countryUnit(), DATA.regions, S.day).items[0];
    var full = it.elapsed > 0 ? it.done / it.elapsed : 0, p10 = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, full))) - 1));
    return Math.max(1, Math.round(full / p10) * p10);
  }
  function goalsEditor() {
    var G = S.goals.list, per = gPer(), ro = S.role !== 'dir', tot = sum(G, function (g) { return g.weight; });
    var h = '<div class="top-row"><h2 style="font-size:20px">' + (ro ? 'The Director’s goals for ' : 'Your goals for ') + esc(per.label) + '</h2><p class="sub" style="margin-top:4px">A few goals for the half or the year. Each region’s share comes from its own data: a percentage reads each region’s own data set, a number is shared out by each region’s part of that data set, and a measure with no data set behind it gives every region the same share. RMs see their share and their place on their home.</p></div>';
    h += '<div class="panel sec"><label class="field" style="flex-direction:row;align-items:center;gap:10px;flex-wrap:wrap"><span style="text-transform:none;letter-spacing:0;font-size:15px;color:var(--ink)"><b>Period</b></span><select id="goalPer"' + (ro ? ' disabled' : '') + '>' + Object.keys(WP.PERIODS).map(function (k) { return '<option value="' + k + '"' + (k === S.goals.period ? ' selected' : '') + '>' + esc(WP.PERIODS[k].label + ' · ' + WP.PERIODS[k].long) + '</option>'; }).join('') + '</select></label></div>';
    h += '<div class="scroll sec"><table class="gtab"><thead><tr><th>Goal</th><th>Pillar</th><th>Measure</th><th class="r">Target</th><th class="r">Weight</th>' + (ro ? '' : '<th></th>') + '</tr></thead><tbody>';
    G.forEach(function (g, i) {
      var m = M[g.metric], canPct = m.of === 'season' || m.of === 'due';
      if (ro) { h += '<tr><td><b>' + esc(g.title) + '</b></td><td>' + pTag(g) + esc(WP.PILLARS[WP.pillarOfP(g)].label) + '</td><td>' + esc(m.label) + '</td><td class="r">' + esc(goalTargetText(g)) + '</td><td class="r n">' + g.weight + '%</td></tr>'; return; }
      h += '<tr><td><input type="text" data-gf="title" data-gi="' + i + '" value="' + esc(g.title) + '" aria-label="Goal name"></td>' +
        '<td><select data-gf="pillar" data-gi="' + i + '" aria-label="Pillar">' + Object.keys(WP.PILLARS).map(function (k) { return '<option value="' + k + '"' + (k === WP.pillarOfP(g) ? ' selected' : '') + '>' + esc(WP.PILLARS[k].label) + '</option>'; }).join('') + '</select></td>' +
        '<td><select data-gf="metric" data-gi="' + i + '" aria-label="Measure">' + Object.keys(M).filter(function (k) { return M[k].kind !== 'rule'; }).map(function (k) { return '<option value="' + k + '"' + (k === g.metric ? ' selected' : '') + '>' + esc(M[k].label) + (M[k].owner === 'DA' ? ' (duka)' : '') + '</option>'; }).join('') + '</select></td>' +
        '<td class="r"><div class="pe-s" style="justify-content:flex-end"><input type="number" min="0" data-gf="target" data-gi="' + i + '" value="' + g.target + '" aria-label="Target" style="width:140px">' +
        (canPct ? '<select data-gf="mode" data-gi="' + i + '" aria-label="A percentage or a number"><option value="pct"' + (WP.goalMode(g) === 'pct' ? ' selected' : '') + '>% ' + esc(WP.BASES[m.of].label) + '</option><option value="num"' + (WP.goalMode(g) === 'num' ? ' selected' : '') + '>' + esc(m.unit) + ' in all</option></select>' : '<span class="pe-u">' + esc(m.unit) + ' in all</span>') + '</div></td>' +
        '<td class="r"><input type="number" min="0" max="100" data-gf="weight" data-gi="' + i + '" value="' + g.weight + '" aria-label="Weight" style="width:70px"></td><td><button class="btn small" data-act="gRemove" data-i="' + i + '"' + (G.length <= 1 ? ' disabled' : '') + '>Remove</button></td></tr>';
    });
    h += '</tbody><tfoot><tr><td colspan="4"><b>Total</b></td><td class="r n"><span class="total ' + (tot === 100 ? 'good' : 'bad') + '">' + tot + '%</span></td>' + (ro ? '' : '<td></td>') + '</tr></tfoot></table></div>';
    if (!ro) h += '<div class="planhd" style="margin-top:10px">' + (tot !== 100 ? '<span class="note warn">The weights total ' + tot + '%. They must total 100.</span>' : '') + '<button class="btn small" data-act="gBalance">Balance to 100</button><button class="btn small" data-act="gAdd"' + (G.length >= 5 ? ' disabled' : '') + '>Add a goal</button><button class="btn small" data-act="gReset">Reset</button></div>';
    // each region's share, worked out from the data
    h += '<section class="sec">' + secHead('globe', 'Each region’s share', 'Worked out from each region’s own data. With no data set behind a measure, every region gets the same share.') + '<div class="scroll"><table class="gtab"><thead><tr><th>Region</th>' + G.map(function (g) { return '<th class="r">' + esc(g.title) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      DATA.regions.map(function (r) { var c = goalCalc(r); return '<tr><td><b>' + esc(r.name) + '</b></td>' + c.items.map(function (it, i) { return '<td class="r n">' + esc(amt(G[i].metric, it.target)) + '<div class="muted" style="font-size:12px">' + esc(it.how === 'pct' ? G[i].target + '% of its own' : it.how === 'share' ? 'by its ' + WP.BASES[M[G[i].metric].of].short : 'same for all') + '</div></td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div><ul class="sub" style="margin:10px 0 0 18px">' + G.map(function (g) { return '<li><b>' + esc(g.title) + ':</b> ' + esc(splitText(g)) + '</li>'; }).join('') + '</ul></section>';
    return h;
  }
  function viewHome() {
    if (S.role === 'dir') return dirHome();
    if (S.wk !== 1) return offWeek();
    var u = curUnit();
    var back = '';
    if (u.id !== homeUnit().id) { var pp = pathOf(u), up = pp[pp.length - 2]; back = '<button class="backlink" data-act="goto" data-id="' + up.id + '"><span aria-hidden="true">‹</span> Back to ' + esc(unitName(up)) + '</button>'; }
    if (u.role === 'DA') return back + daHome(u);
    if (!u.areas && !u.zones && !u.tas) return back + territoryHome(u);
    var zs0 = u.tas ? [u] : u.zones ? u.zones : allZones(u);
    return back + unitCard(u) + goalStripHTML(u) + waitingHTML() + (u.zones && S.role === 'ac' ? acActionsHTML(u) : '') + supportHTML(zs0) + gapHTML(u) + prioList(u) + mustHTML(u) + leadersHTML(u) + stawiHTML(u) + boardHTML(u) + (u.areas ? closeOutHTML() : '');
  }
  function dukaSetHTML() {
    var l = dpriosWk(), ro = S.role !== 'rm' || S.wk === 0, tot = sum(l, function (p) { return p.weight; });
    var h = '<section class="panel sec dset"><h2>Duka priorities</h2><p class="sub" style="margin:4px 0 12px">For the Duka Assistants, a separate workforce that sells for cash at the dukas. Its weights total 100 on their own and split a Duka Assistant’s time. ' + (ro ? 'Set by the RM.' : 'Change a measure, target, deadline or weight.') + '</p>';
    h += '<div class="scroll"><table><thead><tr><th>Priority</th><th>Pillar</th><th>Measure</th><th class="r">Target</th><th>By</th><th class="r">Weight</th>' + (ro ? '' : '<th></th>') + '</tr></thead><tbody>';
    l.forEach(function (p, i) {
      if (ro) { h += '<tr><td>' + esc(p.title) + '<div class="muted" style="font-size:13px">' + esc(p.text) + '</div></td><td>' + pTag(p) + esc(WP.PILLARS[WP.pillarOfP(p)].label) + '</td><td>' + esc(M[p.metric].label) + '</td><td class="r n">' + esc(targetText(p).replace(/ by [A-Z][a-z]+( 11am)?$/, '')) + '</td><td>' + DAYS[p.deadline] + '</td><td class="r n">' + p.weight + '%</td></tr>'; return; }
      h += '<tr><td><input type="text" data-df="title" data-di="' + i + '" value="' + esc(p.title) + '" aria-label="Priority name"></td><td><select data-df="pillar" data-di="' + i + '" aria-label="Pillar" required>' + pillarOpts(p) + '</select></td><td><select data-df="metric" data-di="' + i + '" aria-label="Measure">' +
        Object.keys(M).filter(function (k) { return M[k].owner === 'DA'; }).map(function (k) { return '<option value="' + k + '"' + (k === p.metric ? ' selected' : '') + '>' + esc(M[k].label) + '</option>'; }).join('') + '</select></td>' +
        '<td class="r"><div class="pe-s" style="justify-content:flex-end"><input type="number" min="0" data-df="target" data-di="' + i + '" value="' + p.target + '" aria-label="Target" style="width:110px">' + (M[p.metric].of ? '<select data-df="mode" data-di="' + i + '" aria-label="Count as a percentage or a number"><option value="pct"' + (WP.modeOf(p) === 'pct' ? ' selected' : '') + '>% ' + esc(WP.BASES[M[p.metric].of].label) + '</option><option value="num"' + (WP.modeOf(p) === 'num' ? ' selected' : '') + '>' + esc(M[p.metric].unit) + ' each</option></select>' : '<span class="pe-u">' + esc(M[p.metric].unit === 'KES' ? 'KES each' : M[p.metric].unit + ' each') + '</span>') + '</div></td>' +
        '<td><select data-df="deadline" data-di="' + i + '" aria-label="Deadline">' + DAYS.map(function (d, j) { return '<option value="' + j + '"' + (j === p.deadline ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select></td>' +
        '<td class="r"><input type="number" min="0" max="100" data-df="weight" data-di="' + i + '" value="' + p.weight + '" aria-label="Weight" style="width:70px"></td><td><button class="btn small" data-act="dremove" data-i="' + i + '"' + (l.length <= 1 ? ' disabled' : '') + '>Remove</button></td></tr>';
    });
    h += '</tbody><tfoot><tr><td colspan="5"><b>Total</b></td><td class="r n"><span class="total ' + (tot === 100 ? 'good' : 'bad') + '">' + tot + '%</span></td>' + (ro ? '' : '<td></td>') + '</tr></tfoot></table></div>';
    if (!ro) h += '<div class="planhd" style="margin-top:10px">' + (tot !== 100 ? '<span class="note warn">The duka weights total ' + tot + '%. They must total 100.</span>' : '') + '<button class="btn small" data-act="dbalance">Balance to 100</button><button class="btn small" data-act="dadd"' + (l.length >= 5 ? ' disabled' : '') + '>Add a duka priority</button><button class="btn small" data-act="dreset">Reset</button></div>';
    return h + '</section>';
  }
  /* ---------- the Asili Program Calendar on the planning weeks (src/cal-data.js, tools/cal-snapshot.js) ---------- */
  var CAL = window.WP_CAL || null, calMcp = null, CALLIVE = null;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function isoD(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function shortD(iso) { var d = new Date(iso + 'T00:00:00Z'); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()].slice(0, 3); }
  function wkMon(i) { return WEEKS[i][3]; }
  function wkNo(i) { return WEEKS[i][4]; }
  function wkYear(i) { return WEEKS[i][5]; }
  /* which calendar a region follows: A for all; Mount Kenya has an A and a B part (the RM can say which, default both) */
  function calsOf(regId) { regId = regId || S.region; if (regId !== 'mkc') return ['A']; var v = S.calOf[regId] || 'AB'; return v === 'AB' ? ['A', 'B'] : [v]; }
  function calItems(regId) { if (!CAL) return []; var o = []; calsOf(regId).forEach(function (c) { if (CAL[c]) o = o.concat(CAL[c].items); }); return o; }
  function calWeekItems(i, regId) { return WP.calWeek(calItems(regId), wkMon(i)); }
  function isMark(it) { return it.type === 'Milestone' || it.type === 'Checkpoint'; }
  function calRange(it) { return it.start === it.end ? shortD(it.start) : shortD(it.start) + ' – ' + shortD(it.end); }
  var CAL_ICON = { enrolment: 'enrolment', duka: 'shop', trees: 'leafy', repayment: 'repayment', extension: 'extension', aggregation: 'aggregation' };
  function calTag(it) { return it.cal && calsOf().length > 1 ? ' <span class="cal-ab">Mt Kenya ' + it.cal + '</span>' : ''; }
  /* the year: every week from the prototype's first week to the end of the 2027 calendar, by month */
  function calendarHTML() {
    var months = [], cur = null;
    WEEKS.forEach(function (w, i) {
      var d = new Date(w[3] + 'T00:00:00Z'), key = d.getUTCFullYear() + '-' + d.getUTCMonth();
      if (!cur || cur.key !== key) { cur = { key: key, label: MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(), wks: [] }; months.push(cur); }
      cur.wks.push(i);
    });
    var sel = S.wk, h = '<section class="cal" aria-label="Weeks of the year">' + secHead('week', 'The year, week by week', (S.role === 'rm' ? 'Pick a week to see its results or set its priorities ahead of time.' : 'Pick a week to see its priorities.') + (CAL ? ' ◆ marks a deadline or milestone on the Asili Program Calendar; the number is how many calendar activities run that week.' : '')) +
      '<div class="yr-legend"><span><i class="yd c-done"></i>Closed or published</span><span><i class="yd c-on"></i>Results</span><span><i class="yd c-slip"></i>Draft</span><span><i class="yd c-none"></i>Not started</span></div><div class="yr" id="yrGrid">';
    months.forEach(function (m) {
      h += '<div class="yr-m"><h3>' + esc(m.label) + '</h3><div class="yr-w">';
      m.wks.forEach(function (i) {
        var st = wkStatus(i), cls = st === 'Published' || st === 'Closed' ? 'c-done' : st === 'Draft' ? 'c-slip' : st === 'Results' ? 'c-on' : 'c-none';
        var its = CAL ? calWeekItems(i) : [], mk = its.filter(isMark).length;
        h += '<button class="yw" data-act="pickWeek" data-wk="' + i + '" aria-current="' + (i === sel ? 'true' : 'false') + '" title="Week ' + wkNo(i) + ', ' + esc(wkLabel(i)) + ' ' + wkYear(i) + ' · ' + st + (its.length ? ' · ' + its.length + ' on the calendar' : '') + '">' +
          '<small>Wk ' + wkNo(i) + '</small><b>' + esc(WEEKS[i][0].split(' ')[0]) + '</b><i class="yd ' + cls + '" aria-hidden="true"></i>' + (mk ? '<span class="ym" aria-hidden="true">◆</span>' : '') + (its.length ? '<span class="yn">' + its.length + '</span>' : '') +
          (i === 1 ? '<span class="sr-only"> (last week, results)</span>' : i === 2 ? '<span class="sr-only"> (this week)</span>' : '') + '</button>';
      });
      h += '</div></div>';
    });
    return h + '</div><p class="sub yr-sel">Showing week ' + wkNo(sel) + ' of ' + wkYear(sel) + ': ' + esc(wkLabel(sel)) + ' · ' + esc(WEEKS[sel][2]) + ' · ' + wkStatus(sel) + '</p></section>' + calWeekHTML(sel);
  }
  /* what the Asili Program Calendar has on for one week, and how it can become part of the week's plan */
  function calWeekHTML(i) {
    var head = secHead('calendar', 'On the Asili calendar, week ' + wkNo(i), 'Week of ' + wkLabel(i) + ' ' + wkYear(i) + ', from the Asili Program Calendar' + (CAL ? ' (draft dates, still being edited)' : '') + '.');
    if (!CAL) return '<section class="sec calwk">' + head + '<div class="panel"><p class="sub">The program calendar is only in the copy shared on claude.ai, not on the public website.</p></div></section>';
    var its = calWeekItems(i), regName = region().name;
    var src = '<p class="sub cal-src">Read from the Google Sheet “Asili Program Calendar 2027”' + (CALLIVE ? ' at ' + esc(CALLIVE) : ', copy of ' + esc(shortD(CAL.asOf.slice(0, 10)))) + '. ' + esc(regName) + ' follows ' + (calsOf().length > 1 ? 'Calendar A (Mt Kenya A) and Calendar B (Mt Kenya B)' : 'Calendar ' + calsOf()[0]) + '. Lead names are not brought in.' +
      (calMcp ? ' <button class="btn small" data-act="calRefresh">Refresh from the sheet</button>' : '') + '</p>' +
      (S.region === 'mkc' && S.role === 'rm' ? '<label class="field cal-pick"><span>Mount Kenya follows</span><select id="calOf"><option value="AB"' + ((S.calOf.mkc || 'AB') === 'AB' ? ' selected' : '') + '>Both calendars, marked A or B</option><option value="A"' + (S.calOf.mkc === 'A' ? ' selected' : '') + '>Calendar A (Mt Kenya A)</option><option value="B"' + (S.calOf.mkc === 'B' ? ' selected' : '') + '>Calendar B (Mt Kenya B)</option></select></label>' : '');
    if (wkMon(i) < '2027-01-04') return '<section class="sec calwk">' + head + '<div class="panel"><p>The 2027 program calendar starts on Monday 4 January 2027 (week 1). Nothing is on it for this week. Pick a 2027 week above to see what is planned.</p>' + src + '</div></section>';
    var canAct = S.role === 'rm' && planWeek(i) && i === S.wk && wkStarted(i);
    var marks = its.filter(isMark), rest = its.filter(function (x) { return !isMark(x); });
    var ahead = []; for (var j = i + 1; j <= Math.min(WEEKS.length - 1, i + 2); j++) calWeekItems(j).filter(isMark).forEach(function (x) { if (marks.indexOf(x) < 0 && ahead.indexOf(x) < 0) ahead.push(x); });
    function row(it) {
      var k = calItems().indexOf(it), pil = it.pillar, roles = it.roles.length ? it.roles.map(function (r) { return '<span class="rl">' + esc(r) + '</span>'; }).join('') : '<span class="muted">' + (it.hq ? 'HQ' : 'No field role ticked') + '</span>';
      var acts = '';
      if (canAct) {
        if (it.type === 'Training' && it.roles.indexOf('TA') >= 0) acts += '<button class="btn small" data-act="calMust" data-k="' + k + '">Make it a must-do</button>';
        else if (it.roles.indexOf('TA') >= 0 && pil && pil !== 'duka') acts += '<button class="btn small" data-act="calPrio" data-pil="' + pil + '">Add a priority under ' + esc(WP.PILLARS[pil].label) + '</button>';
        if (it.roles.indexOf('DA') >= 0 && it.type !== 'Training') acts += '<button class="btn small" data-act="dadd">Add a duka priority</button>';
      }
      return '<li class="ci' + (isMark(it) ? ' ci-mark' : '') + '"><span class="ci-ic">' + uic(CAL_ICON[pil] || (isMark(it) ? 'target' : 'calendar')) + '</span><div class="ci-b"><div class="ci-t"><b>' + esc(it.title) + '</b>' + calTag(it) + '</div>' +
        '<div class="ci-m"><span class="chip ' + (isMark(it) ? 'c-crit' : it.type === 'Training' ? 'c-slip' : 'c-on') + '">' + esc(it.type) + '</span><span>' + esc(it.bucket === 'Season' ? 'Season' : it.bucket) + '</span><span>' + esc(calRange(it)) + '</span><span class="ci-r">' + roles + '</span></div>' +
        (it.desc ? '<details class="ci-d"><summary>What it is</summary><p>' + esc(it.desc) + '</p></details>' : '') + (acts ? '<div class="ci-a">' + acts + '</div>' : '') + '</div></li>';
    }
    var groups = {}; rest.forEach(function (it) { (groups[it.bucket] = groups[it.bucket] || []).push(it); });
    var h = '<section class="sec calwk">' + head + '<div class="panel">';
    if (!its.length) h += '<p>Nothing on the program calendar this week.</p>';
    if (marks.length) h += '<h3 class="ci-h">Deadlines and milestones this week</h3><ul class="ci-l">' + marks.map(row).join('') + '</ul>';
    Object.keys(groups).forEach(function (b) { h += '<h3 class="ci-h">' + esc(b === 'Season' ? 'Season' : b) + ' <span class="sh-n num">' + groups[b].length + '</span></h3><ul class="ci-l">' + groups[b].map(row).join('') + '</ul>'; });
    if (ahead.length) h += '<p class="note" style="margin-top:12px"><b>Coming up in the next two weeks:</b> ' + ahead.map(function (x) { return esc(x.title) + ' (' + esc(shortD(x.start)) + ')'; }).join(' · ') + '</p>';
    if (S.role === 'rm' && planWeek(i) && !wkStarted(i)) h += '<p class="sub" style="margin-top:10px">Start this week’s plan below to turn calendar activities into priorities or must-dos.</p>';
    if (S.role === 'rm' && i < 2) h += '<p class="sub" style="margin-top:10px">This week is under way or closed; pick a coming week to plan from the calendar.</p>';
    var und = calsOf().reduce(function (a, c) { return a + (CAL[c] ? CAL[c].undated : 0); }, 0);
    if (und) h += '<p class="sub" style="margin-top:10px">' + und + ' calendar row' + (und === 1 ? ' has' : 's have') + ' no dates yet (the Stawi Station practices), so ' + (und === 1 ? 'it is' : 'they are') + ' not placed on a week.</p>';
    return h + src + '</div></section>';
  }
  function calInit() {
    if (!CAL || !CAL.sheetId || !window.claude || !window.claude.use) return;
    window.claude.use('mcp').then(function (m) { if (!m) return; calMcp = m; if (S.tab === 'priorities') render(); }).catch(function () {});
  }
  function calRefresh() {
    if (!calMcp) return;
    var tabs = [['A', 'Calendar A'], ['B', 'Calendar B']];
    Promise.all(tabs.map(function (t) { return calMcp.callTool('Google Sheets', 'get_values', { spreadsheetId: CAL.sheetId, range: "'" + t[1] + "'!A1:BN120" }, { cache: false }); }))
      .then(function (res) {
        res.forEach(function (r, i) { var v = r && r.payload && r.payload.values; if (!Array.isArray(v)) throw { code: 'shape' }; CAL[tabs[i][0]] = WP.parseCal(v, tabs[i][0]); });
        var now = new Date(); CALLIVE = String((now.getUTCHours() + 3) % 24).padStart(2, '0') + ':' + String(now.getUTCMinutes()).padStart(2, '0') + ' today';
        toast('Program calendar refreshed from the sheet.'); render();
      })
      .catch(function (e) {
        var c = e && e.code;
        toast(c === 'server_not_connected' || c === 'selection_required' ? 'Add the Google Sheets connector in claude.ai Settings → Connectors to refresh. Showing the saved copy.' : c === 'needs_reauth' ? 'Reconnect Google Sheets in claude.ai Settings → Connectors.' : c === 'not_in_manifest' || c === 'approval_required' || c === 'not_granted' ? 'Google Sheets was not allowed for this page. Showing the saved copy.' : c === 'tool_error' ? 'The sheet could not be read: you may not have access to it. Showing the saved copy.' : 'The sheet could not be read just now. Showing the saved copy.');
      });
  }

  /* what the team sees for a future week: the version the RM published, never the RM's unpublished edits */
  function pubSnapHTML(snap) {
    if (!snap) return '';
    function table(l, title) {
      return '<div class="panel sec"><h3>' + title + '</h3><div class="scroll" style="margin-top:8px"><table><thead><tr><th>Priority</th><th>Pillar</th><th>Target</th><th class="r">Weight</th></tr></thead><tbody>' +
        l.map(function (p) { return '<tr><td><b>' + esc(p.title) + '</b><div class="muted" style="font-size:13px">' + esc(p.text) + '</div></td><td>' + pTag(p) + esc(WP.PILLARS[WP.pillarOfP(p)].label) + '</td><td>' + esc(targetText(p)) + '</td><td class="r n">' + p.weight + '%</td></tr>'; }).join('') + '</tbody></table></div></div>';
    }
    return '<div class="banner active" style="margin-top:12px"><div class="bhead"><span class="chip c-done">Published · version ' + snap.v + '</span><span class="sub">Set by ' + esc(region().rm) + ' for the week of ' + wkLabel(S.wk) + '. Read only.</span></div></div>' +
      (snap.exc ? '<p class="note warn" style="margin-top:10px"><b>The RM published this week over capacity:</b> ' + esc(snap.exc) + '</p>' : '') +
      table(snap.ta, 'TA priorities') + (snap.duka && snap.duka.length ? table(snap.duka, 'Duka priorities') : '');
  }
  /* the RM's visit report settings, per visit kind: report, GPS and the questions */
  function visitCfgHTML() {
    if (S.wk === 0 || S.role === 'ta' || S.role === 'da' || S.role === 'dir') return '';
    var c = vcfg(), ro = S.role !== 'rm', req = VKINDS.filter(function (k) { return c[k].mode === 'required'; }).length, opt = VKINDS.filter(function (k) { return c[k].mode === 'optional'; }).length;
    var h = '<details class="panel sec vcfg"' + (S.vcfgOpen ? ' open' : '') + '><summary><b>Field visit reports</b> <span class="sub">Required for ' + req + ', optional for ' + opt + ' of ' + VKINDS.length + ' kinds of visit' + (ro ? ' · set by the RM' : '') + '</span></summary>' +
      '<p class="sub" style="margin:10px 0">For each kind of visit: whether the TA must file a report to close the task, whether GPS is taken, and the questions. A priority or a must-do can override the report setting on its own card. Applies to the whole region.</p>' +
      '<div class="scroll"><table><thead><tr><th>Visit</th><th>Report</th><th>GPS</th><th>Questions</th></tr></thead><tbody>';
    VKINDS.forEach(function (k) {
      var x = c[k], over = k === 'must' ? mustsWk().filter(function (m) { return m.visit; }).length : k === 'ageing' ? 0 : prios().filter(function (p) { return p.metric === k && p.visit; }).length;
      h += '<tr><td><b>' + esc(vkLabel(k)) + '</b>' + (over ? '<div class="muted" style="font-size:13px">' + over + ' overridden on ' + (k === 'must' ? 'a must-do' : 'a priority') + '</div>' : '') + '</td>' +
        (ro ? '<td>' + MODE_WORD[x.mode] + '</td><td>' + (x.mode === 'off' ? '–' : GPS_WORD[x.gps]) + '</td><td>' + x.qs.length + '</td></tr>' :
        '<td><select data-vc="' + k + '|mode" aria-label="Report for ' + esc(vkLabel(k)) + '">' + ['required', 'optional', 'off'].map(function (o) { return '<option value="' + o + '"' + (x.mode === o ? ' selected' : '') + '>' + MODE_WORD[o] + '</option>'; }).join('') + '</select></td>' +
        '<td><select data-vc="' + k + '|gps" aria-label="GPS for ' + esc(vkLabel(k)) + '"' + (x.mode === 'off' ? ' disabled' : '') + '>' + ['required', 'optional', 'off'].map(function (o) { return '<option value="' + o + '"' + (x.gps === o ? ' selected' : '') + '>' + GPS_WORD[o] + '</option>'; }).join('') + '</select></td>' +
        '<td><button class="btn small" data-act="vqEdit" data-kind="' + k + '"' + (S.vqEdit === k ? ' aria-pressed="true"' : '') + '>' + x.qs.length + ' question' + (x.qs.length === 1 ? '' : 's') + '</button></td></tr>');
      if (S.vqEdit === k && !ro) {
        h += '<tr class="vq-ed"><td colspan="4"><ol class="vq-list">' + x.qs.map(function (q, qi) {
          var ty = Array.isArray(q[2]) ? 'choice' : q[2];
          return '<li><input type="text" data-vqe="' + k + '|' + qi + '|label" value="' + esc(q[1]) + '" aria-label="Question"><select data-vqe="' + k + '|' + qi + '|type" aria-label="Answer type">' + [['num', 'Number'], ['yn', 'Yes / No'], ['choice', 'Pick one'], ['text', 'Text']].map(function (o) { return '<option value="' + o[0] + '"' + (ty === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
            (ty === 'choice' ? '<input type="text" class="vq-opts" data-vqe="' + k + '|' + qi + '|opts" value="' + esc(q[2].join(', ')) + '" aria-label="Choices, separated by commas" placeholder="Choices, separated by commas">' : '') +
            '<label class="pe-chk"><input type="checkbox" data-vqe="' + k + '|' + qi + '|req"' + (q[3] ? ' checked' : '') + '> Required</label><button class="btn small" data-act="vqDel" data-kind="' + k + '" data-qi="' + qi + '"' + (x.qs.length <= 1 ? ' disabled' : '') + '>Remove</button></li>';
        }).join('') + '</ol><div class="planhd"><button class="btn small" data-act="vqAdd" data-kind="' + k + '"' + (x.qs.length >= 8 ? ' disabled' : '') + '>Add a question</button><button class="btn small" data-act="vqReset" data-kind="' + k + '">Back to the standard questions</button><span class="sub">A question marked Required must be answered before the report saves.</span></div></td></tr>';
      }
    });
    return h + '</tbody></table></div></details>';
  }
  function fixedHrsHTML() {
    if (S.role !== 'rm' || S.wk === 0) return '';
    return '<details class="panel sec fixedh"' + (S.fixOpen ? ' open' : '') + '><summary><b>Time in a TA\u2019s week</b> <span class="sub">' + (fixedH() ? fixedH() + ' h fixed duties' : 'No fixed duties') + ' · ' + moveMin() + ' min to get to each place</span></summary><label class="field" style="margin-top:12px;flex-direction:row;align-items:center;gap:12px;flex-wrap:wrap"><span style="text-transform:none;letter-spacing:0;font-size:15px;color:var(--ink)"><b>Fixed duties this week</b>: hours per TA already taken by training or meetings</span>' +
      '<input type="number" id="fixedHrsIn" min="0" max="30" step="1" value="' + fixedH() + '" style="width:90px"> <span class="sub">of ' + WP.WEEK_HOURS + ' h. Plans share out only what is left: ' + fmtH(WP.WEEK_HOURS - fixedH()) + ' h.</span></label>' +
      '<label class="field" style="flex-direction:row;align-items:center;gap:12px;flex-wrap:wrap;margin-top:10px"><span style="text-transform:none;letter-spacing:0;font-size:15px;color:var(--ink)"><span class="chip c-none">Admin setting</span> <b>Movement time</b>: minutes counted for getting to each place a TA visits in a day</span>' +
      '<input type="number" id="moveMinIn" min="0" max="120" step="5" value="' + moveMin() + '" style="width:90px"> <span class="sub">minutes per place. It comes off the day before the weights share out the rest.</span></label></details>';
  }
  function planWeekHTML() {
    var k = wkKey(), from = prevSets(S.wk), pub = !!S.wkPub[k];
    if (S.role !== 'rm') {
      if (!pub) return '<div class="panel sec"><h3>Not published yet</h3><p class="sub" style="margin-top:6px">' + esc(region().rm) + ' has not published the priorities for the week of ' + wkLabel(S.wk) + '. They will appear here once published.</p></div>';
      return pubSnapHTML(S.wkPubSnap[wkKey()]) || (viewPriorities() + mustSetHTML() + dukaSetHTML());
    }
    var cl = S.closed[S.region + '|1'], carry = cl && S.wk === 2 ? '<p class="note" style="margin:0 0 10px"><b>Carried from ' + wkLabel(1) + ':</b> ' + cl.items.filter(function (x) { return x.decision === 'Carry the gap into next week'; }).map(function (x) { return esc(x.title) + ' (' + esc(x.gapText) + ')'; }).join('; ') + '</p>' : '';
    if (!wkStarted(S.wk)) return '<div class="panel sec startwk"><h3>Plan the week of ' + wkLabel(S.wk) + '</h3>' + carry + '<p class="sub" style="margin:6px 0 14px">Start from the priorities you set for the week of ' + esc(from[2]) + ', then change what you need. Nothing reaches the team until you publish.</p>' +
      '<div class="planhd"><button class="btn solid" data-act="wkStart">Copy the week of ' + esc(from[2]) + '</button><button class="btn" data-act="wkStartDefault">Start from the region’s usual priorities</button></div></div>';
    return viewPriorities() + mustSetHTML() + dukaSetHTML();
  }
  function viewPrioMerged() {
    if (S.role === 'dir') return goalsEditor();
    var cal = calendarHTML();
    if (planWeek()) return cal + planWeekHTML();
    if (S.wk === 0) return cal + viewPriorities() + mustSetHTML() + dukaSetHTML();
    return cal + viewPrioMerged1();
  }
  function viewPrioMerged1() {
    function waits(lead) {
      return ['ta', 'duka'].map(function (set) { var l = waitingAcc(set); return l.length ? withSet(set, function () { return proposalsHTML(l, 'Weight changes waiting for you', lead); }) : ''; }).join('');
    }
    if (S.role === 'rm') {
      return waits('An AC has asked to change the time split for their area.') + viewPriorities() + splitHTML(region()) + mustSetHTML() + dukaSetHTML() +
        '<details class="sec"><summary>Who has accepted the priorities</summary>' + statusTable(region(), null) + withSet('duka', function () { return statusTable(region(), null); }) + '</details>';
    }
    if (S.role === 'ac' || S.role === 'zs') {
      var unit = S.role === 'ac' ? sArea() : sZone(), h = unitAcceptHTML(unit) + (dprios().length ? withSet('duka', function () { return unitAcceptHTML(unit); }) : '');
      if (S.role === 'ac') h += waits('A ZS in ' + unit.name + ' has asked to change the time split for their zone.');
      return '<div class="sec">' + forYouHTML(region(), prios()) + '</div>' + splitHTML(unit) + h + '<details class="sec"><summary>Each priority in full</summary>' + viewPriorities() + mustSetHTML() + dukaSetHTML() + '</details>';
    }
    return S.role === 'da' ? '<div class="sec">' + forYouHTML(region(), prios()) + '</div>' + dukaSetHTML() : viewPriorities();
  }

  /* ---------- the engine at work: one priority through the four steps, with the real (made-up) numbers ----------
     1 each TA's requirement, done and pace line (calcTA); 2 the zone's gap shared among TAs who still owe (allocateZone);
     3 each TA's ask turned into hours and a plan (planTA); 4 zones and areas as sums of their TAs (aggregate).
     "Try a change" recomputes the region with one weight or target changed. It is never saved. */
  function engZones() { return S.role === 'zs' ? [sZone()] : S.role === 'ac' ? sArea().zones : allZones(region()); }
  function engRes() {
    var l = prios(), e = S.eng;
    if (!e || e.reg !== S.region || e.wk !== S.wk) return { res: comp(S.region), l: l, sim: false };
    var l2 = JSON.parse(JSON.stringify(l)), i = l2.map(function (p) { return p.id; }).indexOf(e.pid);
    if (i < 0) return { res: comp(S.region), l: l, sim: false };
    if (e.w != null) {
      var w = Math.max(5, Math.min(90, e.w)), rest = sum(l2, function (p, j) { return j === i ? 0 : p.weight; }) || 1;
      l2.forEach(function (p, j) { p.weight = j === i ? w : Math.round(p.weight * (100 - w) / rest); });
      var diff = 100 - sum(l2, function (p) { return p.weight; }); l2[i === 0 ? 1 % l2.length : 0].weight += diff;
    }
    if (e.t != null) l2[i].target = e.t;
    var key = 'eng|' + S.region + '|' + S.day + '|' + JSON.stringify(l2) + '|' + fixedH() + '|' + moveMin() + '|' + JSON.stringify(splits());
    if (!cache[key]) cache[key] = WP.computeRegion(DATA.byId[S.region], l2, S.day, { zoneWeights: zoneWeights(S.region), duka: S.dprios[S.region], dukaZoneWeights: zoneWeights(S.region, 'duka'), fixedHours: fixedH(), travelH: moveMin() / 60, splits: splits() });
    return { res: cache[key], l: l2, sim: true };
  }
  function engAvg(rows, pid) { return rows.length ? sum(rows, function (r) { return r.calcs[pid].paceProg; }) / rows.length * 100 : 0; }
  function engBar(c, scale, metric) {
    var f = function (x) { return Math.max(0, Math.min(100, x / scale * 100)); };
    return '<div class="eb" role="img" aria-label="Done ' + esc(amt(metric, c.gain)) + ', pace line ' + esc(amt(metric, c.expected)) + ', needed ' + esc(amt(metric, c.need)) + '"><i class="eb-need" style="width:' + f(c.need) + '%"></i><i class="eb-done ' + fcls(statusFromScore(c.paceProg * 100)) + '" style="width:' + f(c.gain) + '%"></i><i class="eb-pace" style="left:' + f(c.expected) + '%"></i></div>';
  }
  function viewEngine() {
    var er = engRes(), res = er.res, l = er.l, base = comp(S.region);
    var p = l.filter(function (q) { return q.id === S.prio; })[0] || l[0], m = M[p.metric], season = WP.kindOf(p) === 'season';
    var zs = engZones(), z = zs.filter(function (x) { return x.id === S.engZone; })[0];
    if (!z) z = zs.slice().sort(function (a, b) { return engAvg(zoneRows(res, a), p.id) - engAvg(zoneRows(res, b), p.id); })[0];
    var area = DATA.byId[z.areaId], reg = region(), rows = zoneRows(res, z), D = DAYS_LONG[S.day], DL = DAYS_LONG[p.deadline];
    var h = '<div class="pills" role="group" aria-label="Priority">' + l.map(function (q) { return '<button class="pill" data-act="prio" data-id="' + q.id + '" aria-pressed="' + (q.id === p.id) + '">' + esc(q.title) + '<small>' + q.weight + '%</small></button>'; }).join('') + '</div>';
    h += '<div class="panel sec eng-ctl"><label class="field"><span>Zone</span><select id="engZone">' + zs.map(function (x) { return '<option value="' + x.id + '"' + (x.id === z.id ? ' selected' : '') + '>' + esc(x.name + ' · ZS ' + x.zs) + '</option>'; }).join('') + '</select></label>' +
      '<div class="eng-try"><b>Try a change</b> <span class="sub">to ' + esc(p.title) + ', and watch every step below recalculate. Not saved.</span><div class="eng-in">' +
      '<label class="field"><span>Weight %</span><input type="number" id="engW" min="5" max="90" value="' + p.weight + '"></label>' +
      '<label class="field"><span>Target' + (season ? ' %' : ' each') + '</span><input type="number" id="engT" min="0" step="' + (season ? '0.5' : '1') + '" value="' + p.target + '"></label>' +
      (er.sim ? '<button class="btn small" data-act="engReset">Back to the RM’s numbers</button>' : '') + '</div></div></div>';
    if (er.sim) { var bp = pById(p.id); h += '<p class="note warn sec"><b>Trying a change:</b> weight ' + p.weight + '% (the RM set ' + bp.weight + '%), target ' + esc(targetText(p)) + ' (the RM set ' + esc(targetText(bp)) + '). Other weights scale so the set still totals 100. Nothing is saved or sent.</p>'; }

    // step 1
    var scale = Math.max.apply(null, rows.map(function (r) { var c = r.calcs[p.id]; return Math.max(c.need, c.gain, 1e-9); }));
    h += '<section class="sec">' + secHead('target', '1. What each TA owes, and where they stand', 'Worked out for each TA on their own, from their territory’s numbers.') + '<div class="panel"><p class="sub" style="margin-bottom:10px">' +
      (season ? 'The target is ' + esc(targetText(p)) + '. For each TA that is a share of their own season base, minus what they had already done before this week.' : 'The target is ' + esc(targetText(p)) + ' for every TA.') +
      ' Needed this week = target − before this week. The <b>pace line</b> is how much should be done by ' + D + ' to reach it by ' + DL + '. The score is done ÷ pace line, at most 100.</p><div class="scroll"><table class="eng-t"><thead><tr><th>Territory · TA</th>' + (season ? '<th class="r">Season base</th><th class="r">Target (' + p.target + '%)</th><th class="r">Before this week</th>' : '') + '<th class="r">Needed this week</th><th class="r">Done by ' + DAYS[S.day] + '</th><th class="r">Pace line</th><th class="r">Score</th><th style="min-width:180px">Done <span class="muted">against the pace line ▏ and what is needed</span></th></tr></thead><tbody>';
    rows.forEach(function (r) {
      var c = r.calcs[p.id];
      h += '<tr><td><b>' + esc(r.ta.territory) + '</b><div class="muted">' + esc(r.ta.name) + '</div></td>' + (season ? '<td class="r n">' + esc(amt(p.metric, c.S || 0)) + '</td><td class="r n">' + esc(withUnit(p.metric, c.base)) + '</td><td class="r n">' + esc(amt(p.metric, c.A0)) + '</td>' : '') +
        '<td class="r n">' + esc(amt(p.metric, c.need)) + '</td><td class="r n">' + esc(amt(p.metric, c.gain)) + '</td><td class="r n">' + esc(amt(p.metric, c.expected)) + '</td><td class="r"><span class="bd-s ' + ST[statusFromScore(c.paceProg * 100)][1] + ' num">' + Math.round(c.paceProg * 100) + '</span></td><td>' + engBar(c, scale, p.metric) + '</td></tr>';
    });
    h += '</tbody></table></div></div></section>';

    // step 2
    var za = res.zoneAlloc[z.id] && res.zoneAlloc[z.id][p.id];
    h += '<section class="sec">' + secHead('pin', '2. The zone shares out what is still owed', season ? 'Only TAs who still owe get an ask. Nobody is asked for more than they owe or than their territory can still give.' : 'This is a fixed amount each, so there is nothing to share out: each TA’s ask is what they still owe.') + '<div class="panel">';
    if (season && za) {
      h += '<p class="sub" style="margin-bottom:10px">' + esc(z.name) + ' still owes <b>' + esc(amt(p.metric, za.gap)) + '</b> towards the ' + DL + ' target. ' +
        (za.unabsorbed > 0.5 ? '<b>' + esc(amt(p.metric, za.unabsorbed)) + '</b> cannot be assigned: the TAs who owe it have run out of ' + esc(m.unit) + ' to work with.' : 'All of it is assigned.') + '</p>';
      h += '<div class="scroll"><table class="eng-t"><thead><tr><th>Territory · TA</th><th class="r">Still owes</th><th class="r">Room left in the territory</th><th class="r">Asked this week</th><th class="r">Share of the zone’s ask</th></tr></thead><tbody>';
      rows.forEach(function (r) { var c = r.calcs[p.id], own = Math.max(0, c.raw - c.gain);
        h += '<tr><td><b>' + esc(r.ta.territory) + '</b><div class="muted">' + esc(r.ta.name) + '</div></td><td class="r n">' + (own > 0.01 ? esc(amt(p.metric, own)) : '<span class="muted">nothing</span>') + '</td><td class="r n">' + (isFinite(c.poolLeft) ? esc(amt(p.metric, c.poolLeft)) : '–') + '</td><td class="r n"><b>' + esc(amt(p.metric, c.ask)) + '</b></td><td class="r n">' + Math.round((c.share || 0) * 100) + '%</td></tr>'; });
      h += '</tbody></table></div>';
    } else {
      h += '<ul class="eng-list">' + rows.map(function (r) { var c = r.calcs[p.id]; return '<li><b>' + esc(r.ta.territory) + '</b> (' + esc(r.ta.name) + '): asked <b>' + esc(amt(p.metric, c.ask)) + '</b></li>'; }).join('') + '</ul>';
    }
    h += '</div></section>';

    // step 3
    var hrs = function (r) { return sum(r.plan.days || [], function (dd) { return sum(dd.blocks, function (b) { return b.hours; }); }); };
    var moved = false;
    h += '<section class="sec">' + secHead('calendar', '3. Owed work becomes hours: why the three plans differ', 'Each day after ' + D + ', travel comes off first (about 30 minutes for each place visited). Each priority then gets the hours its work still needs at that TA’s usual pace; when a day is too short, the weights decide the split, leaning to the nearest deadline. Spare time goes to more of a floor priority (sales, enrolment), then to check-ins. Time per unit follows from the TA’s own pace and the time available. Days with nothing open go to check-ins with groups not contacted for six weeks.') + '<div class="eng-cards">';
    rows.forEach(function (r) {
      var pl = r.plan, cap = pl.Hrem || 1, br = base.byTA[r.ta.id];
      var segs = l.filter(function (q) { return !isDA(q); }).map(function (q) { var it = pl.items.filter(function (x) { return x.pid === q.id; })[0]; return { q: q, it: it, h: it ? it.alloc : 0 }; });
      var ag = pl.ageHours || 0, tv = pl.travelH || 0, free = Math.max(0, cap - sum(segs, function (s) { return s.h; }) - ag - tv);
      h += '<article class="panel eng-c"><div class="eng-ch"><div><b>' + esc(r.ta.territory) + '</b><div class="muted">' + esc(r.ta.name) + ' · overall score ' + Math.round(r.score) + '</div></div>' + stateLine(r.score) + '</div>' +
        '<div class="eng-stack" role="img" aria-label="Hours by priority">' + (tv > 0.01 ? '<i class="eng-tv" style="width:' + (tv / cap * 100) + '%" title="Travel ' + fmtH(tv) + ' h"></i>' : '') + segs.map(function (s) { return s.h > 0.01 ? '<i class="pi-' + WP.pillarOfP(s.q) + (s.q.id === p.id ? ' on' : '') + '" style="width:' + (s.h / cap * 100) + '%" title="' + esc(s.q.title) + ' ' + fmtH(s.h) + ' h"></i>' : ''; }).join('') + (ag > 0.01 ? '<i class="eng-age" style="width:' + (ag / cap * 100) + '%" title="Check-ins ' + fmtH(ag) + ' h"></i>' : '') + '</div>' +
        '<table class="eng-mini"><tbody>' + segs.map(function (s) {
          var it = s.it, was = br && br.plan.items.filter(function (x) { return x.pid === s.q.id; })[0], dh = er.sim && was ? s.h - was.alloc : 0;
          return '<tr' + (s.q.id === p.id ? ' class="on"' : '') + '><td><span class="eng-dot pi-' + WP.pillarOfP(s.q) + '"></span>' + esc(s.q.title) + '</td><td class="r n">' + (it && !it.met ? esc(amt(s.q.metric, it.ask)) : '<span class="muted">met</span>') + '</td><td class="r n"><b>' + fmtH(s.h) + ' h</b>' + (Math.abs(dh) > 0.05 ? ' <span class="' + (dh > 0 ? 'up' : 'down') + '">' + (dh > 0 ? '+' : '−') + fmtH(Math.abs(dh)) + '</span>' : '') + (it && it.implied > 0 && it.placedUnits > 0 ? '<div class="muted">' + engPer(s.q.metric, it) + '</div>' : '') + '</td></tr>';
        }).join('') + '<tr><td><span class="eng-dot eng-tv"></span>Travel</td><td></td><td class="r n">' + fmtH(tv) + ' h</td></tr><tr><td><span class="eng-dot eng-age"></span>Check-ins with groups</td><td></td><td class="r n">' + fmtH(ag) + ' h</td></tr>' + (free > 0.05 ? '<tr><td class="muted">Free</td><td></td><td class="r n muted">' + fmtH(free) + ' h</td></tr>' : '') + '</tbody></table>' +
        '<p class="sub">' + fmtH(cap) + ' h left this week. ' + engWhy(r, p, l) + '</p></article>';
      moved = moved || segs.some(function (s) { var was = br && br.plan.items.filter(function (x) { return x.pid === s.q.id; })[0]; return was && Math.abs(s.h - was.alloc) > 0.05; });
    });
    h += '</div>' + (er.sim && !moved ? '<p class="note sec"><b>No hours moved in this zone.</b> A weight only moves hours when a TA’s week is too short for everything: otherwise each priority already gets the hours its work needs. Try a bigger target, or another zone.</p>' : '') + '</section>';

    // step 4
    var zoneLine = function (zz) { var zr = zoneRows(res, zz), a = WP.aggregate(zr, p); return { u: zz, a: a, v: engAvg(zr, p.id), n: zr.length }; };
    var areaLine = function (aa) { var ar = []; aa.zones.forEach(function (zz) { ar = ar.concat(zoneRows(res, zz)); }); return { u: aa, a: WP.aggregate(ar, p), v: engAvg(ar, p.id), n: ar.length }; };
    var allRows = res.rows, rl = { u: reg, a: WP.aggregate(allRows, p), v: engAvg(allRows, p.id), n: allRows.length };
    function rollTable(title, lines, cur, lvl) {
      var mx = Math.max.apply(null, lines.map(function (x) { return Math.max(x.a.need, x.a.gain, 1e-9); }));
      return '<h3 style="margin:14px 0 8px">' + title + '</h3><div class="scroll"><table class="eng-t"><thead><tr><th>' + lvl + '</th><th class="r">TAs</th><th class="r">Needed</th><th class="r">Done</th><th class="r">Pace line</th><th class="r">Score</th><th style="min-width:160px"></th></tr></thead><tbody>' +
        lines.slice().sort(function (x, y) { return x.v - y.v; }).map(function (x) { return '<tr' + (x.u.id === cur ? ' class="on"' : '') + '><td><b>' + esc(x.u.name) + '</b>' + (x.u.id === cur ? ' <span class="muted">(shown above)</span>' : '') + '</td><td class="r n">' + x.n + '</td><td class="r n">' + esc(amt(p.metric, x.a.need)) + '</td><td class="r n">' + esc(amt(p.metric, x.a.gain)) + '</td><td class="r n">' + esc(amt(p.metric, x.a.expected)) + '</td><td class="r"><span class="bd-s ' + ST[statusFromScore(x.v)][1] + ' num">' + Math.round(x.v) + '</span></td><td>' + engBar({ need: x.a.need, gain: x.a.gain, expected: x.a.expected, paceProg: x.v / 100 }, mx, p.metric) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }
    h += '<section class="sec">' + secHead('chart', '4. Rolling up: zones, areas, the region', 'Totals are sums of the TAs below. The score is the average of each TA’s score, so a TA far ahead cannot hide one who is behind.') + '<div class="panel">' +
      rollTable('Zones in ' + esc(area.name), area.zones.map(zoneLine), z.id, 'Zone') +
      (S.role !== 'zs' ? rollTable('Areas in ' + esc(reg.name), reg.areas.map(areaLine), area.id, 'Area') : '') +
      '<p class="sub" style="margin-top:12px"><b>' + esc(reg.name) + '</b>: ' + rl.n + ' TAs need ' + esc(amt(p.metric, rl.a.need)) + ' this week, have done ' + esc(amt(p.metric, rl.a.gain)) + ' against a pace line of ' + esc(amt(p.metric, rl.a.expected)) + '. Score ' + Math.round(rl.v) + '.</p></div></section>';
    return h;
  }
  function engPer(metric, it) {
    return M[metric].unit === 'KES' ? 'about ' + fmtH(Math.round(it.alloc / (it.placedUnits / 10000) * 4) / 4) + ' h per KES 10,000' : 'about ' + fmtH(Math.round(it.implied * 4) / 4) + ' h per ' + M[metric].unit.replace(/s$/, '');
  }
  function engWhy(r, p, l) {
    var it = r.plan.items.filter(function (x) { return x.pid === p.id; })[0], t = esc(p.title.toLowerCase());
    if (!it || it.met || it.alloc <= 0) return 'Nothing more is owed on ' + t + (it && it.stretchH > 0 ? ', so it gets ' + fmtH(it.stretchH) + ' h of stretch work above target (a floor: more is welcome).' : ', so its time goes to other work.');
    var days = Object.keys(it.byDay || {}).map(function (d) { return DAYS[+d]; });
    return esc(amt(p.metric, it.needUnits)) + ' owed on ' + t + ' needs about ' + fmtH(Math.round(it.needH * 4) / 4) + ' h at this TA’s pace (' + esc(WP.paceWords(p.metric, it.pace)) + '). ' + (it.short > 0.05 ? 'The days have room for ' + fmtH(it.alloc) + ' h, so its weight (' + p.weight + '%) decided the cut: about ' + esc(amt(p.metric, it.unscheduled)) + ' will not fit.' : 'It gets that time, on ' + days.join(', ') + '.') + (it.stretchH > 0 ? ' Plus ' + fmtH(it.stretchH) + ' h of stretch work above target.' : '');
  }



  /* ---------- Engine learning: real duka sales from Odoo, de-identified (src/odoo-data.js, tools/odoo-snapshot.js) ---------- */
  var ODOO = window.WP_ODOO || null;
  var LRN = { wk: null, pct: 100, method: 'auto', live: null };   // never saved: real figures stay out of the shared state
  var KES = function (x) { return 'KES ' + Math.round(x).toLocaleString('en-GB'); };
  var KESk = function (x) { x = Math.round(x); return x >= 1e6 ? 'KES ' + (x / 1e6).toFixed(1) + 'M' : x >= 1e4 ? 'KES ' + Math.round(x / 1e3) + 'k' : 'KES ' + x.toLocaleString('en-GB'); };
  function lrnZones() {
    if (S.role === 'dir') { var o = []; DATA.regions.forEach(function (r) { o = o.concat(allZones(r)); }); return o; }
    return scopeZones();
  }
  function lrnSeries(zs) { return zs.filter(function (z) { return ODOO.z[z.id] && !ODOO.z[z.id].none; }).map(function (z) { return ODOO.z[z.id].w; }); }
  function lrnNW() { return ODOO.weeks.length - 1; } // complete weeks held; the last label is the live week
  function lrnMethod(list, i) { if (LRN.method !== 'auto') return { method: LRN.method, err: null, checked: 0 }; var p = WP.learnPick(list, i); return p.checked ? p : { method: 'med4', err: null, checked: 0 }; }
  /* the score day: a day counts once it is over (6pm) */
  function lrnDay() { var h = new Date(ODOO.asOf).getUTCHours() + 3; return h >= 18 ? ODOO.today : ODOO.today - 1; }
  function lrnChart(list, i0, sel) {
    var nW = lrnNW(), W = 640, H = 190, L = 56, R = 26, T = 12, B = 28, pts = [], gs = [];
    for (var i = 0; i < nW; i++) { var a = 0; list.forEach(function (s) { a += s[i]; }); pts.push(a); gs.push(i >= i0 ? learnGuessTotal(list, i) : null); }
    var mx = Math.max.apply(null, pts.concat(gs.filter(function (x) { return x != null; }))) * 1.08 || 1;
    var x = function (i) { return L + i * (W - L - R) / (nW - 1); }, y = function (v) { return T + (H - T - B) * (1 - v / mx); };
    var path = function (arr) { var d = '', on = false; arr.forEach(function (v, i) { if (v == null) { on = false; return; } d += (on ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); on = true; }); return d; };
    var h = '<svg class="lrn-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Weekly duka sales and the engine’s guess">';
    [0, 0.5, 1].forEach(function (f) { var v = mx / 1.08 * f; h += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="g"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + esc(KESk(v).replace('KES ', '')) + '</text>'; });
    ODOO.weeks.slice(0, nW).forEach(function (w, i) { if (i % 2 === 0 || i === nW - 1) h += '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(w) + '</text>'; });
    if (sel != null) h += '<line x1="' + x(sel) + '" x2="' + x(sel) + '" y1="' + T + '" y2="' + (H - B) + '" class="sel"/>';
    h += '<path d="' + path(pts) + '" class="sold"/><path d="' + path(gs) + '" class="guess"/>';
    pts.forEach(function (v, i) { h += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="' + (i === sel ? 4.5 : 2.5) + '" class="sold-d"/>'; });
    gs.forEach(function (v, i) { if (v != null) h += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="' + (i === sel ? 4.5 : 2.5) + '" class="guess-d"/>'; });
    return h + '</svg><div class="lrn-key"><span class="k-sold">Sold</span><span class="k-guess">Engine’s guess, made before the week</span></div>';
  }
  function learnGuessTotal(list, i) { var m = lrnMethod(list, i).method; return WP.learnWeek(list, i, m).guess; }
  function lrnLiveHTML() {
    var st = LRN.live;
    if (!st) return '<span class="muted" id="lrnLive">Live refresh from Odoo works on claude.ai for people who have the Odoo connector.</span>';
    if (st.state === 'ready') return '<button class="btn small" data-act="lrnRefresh">Refresh from Odoo now</button> <span class="muted">Reads this week’s paid duka orders; names are dropped in your browser.</span>';
    if (st.state === 'busy') return '<span class="muted">Reading Odoo…</span>';
    if (st.state === 'done') return '<button class="btn small" data-act="lrnRefresh">Refresh again</button> <span class="muted">Updated from Odoo at ' + esc(st.at) + '. Not saved: each viewer refreshes for themselves.</span>';
    return '<button class="btn small" data-act="lrnRefresh">Try again</button> <span class="note warn" style="display:inline-block;margin:0">' + esc(st.msg) + '</span>';
  }
  function viewLearn() {
    if (!ODOO) return '<div class="panel sec"><p><b>No real sales in this copy.</b> This view reads real duka sales from Odoo, so it only has data in the copy shared on claude.ai, not on the public website.</p></div>';
    var zs = lrnZones(), list = lrnSeries(zs), nW = lrnNW(), i0 = WP.LEARN_MIN + 1;
    var sel = LRN.wk == null || LRN.wk >= nW ? nW - 1 : Math.max(i0, LRN.wk);
    var u = S.role === 'dir' ? 'the country' : unitName(curUnit()), nm = zs.length, nHeld = list.length;
    var asOf = new Date(ODOO.asOf), asTxt = DAYS_LONG[(asOf.getUTCDay() + 6) % 7] + ' ' + asOf.getUTCDate() + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][asOf.getUTCMonth()] + ', ' + String((asOf.getUTCHours() + 3) % 24).padStart(2, '0') + ':' + String(asOf.getUTCMinutes()).padStart(2, '0');
    var h = '<div class="panel sec lrn-src"><p><b>Real sales, names removed.</b> These are real duka cash sales from Odoo (paid shop orders, Kenya), as totals per duka per day. Shop, staff and customer names are dropped before anything reaches this page; each duka shows only its zone and the prototype’s made-up assistant name. Everything else in the prototype is still made up.</p>' +
      '<p class="sub">' + nHeld + ' of ' + nm + ' dukas in ' + esc(u) + ' have sales in Odoo. Data as of ' + esc(asTxt) + '. Weeks run Monday to Sunday; before ' + esc(ODOO.dailyFrom) + ' a Sunday is counted in the week before it.</p><p class="lrn-live">' + lrnLiveHTML() + '</p></div>';
    if (!nHeld) return h;

    // 1. guess, then check
    var pick = lrnMethod(list, sel), wk = WP.learnWeek(list, sel, pick.method);
    var tot = Math.abs(wk.guess - wk.sold) / Math.max(1, wk.guess);
    h += '<section class="sec">' + secHead('trend', '1. Each week the engine guesses, then checks', 'It guesses each duka’s week from the weeks before, sees what was sold, and keeps the way of guessing that has been closest.') + '<div class="panel">' +
      lrnChart(list, i0, sel) +
      '<div class="lrn-step"><button class="btn small" data-act="lrnWk" data-d="-1"' + (sel <= i0 ? ' disabled' : '') + ' aria-label="Week before">◀</button><b>Week of ' + esc(ODOO.weeks[sel]) + '</b><button class="btn small" data-act="lrnWk" data-d="1"' + (sel >= nW - 1 ? ' disabled' : '') + ' aria-label="Week after">▶</button>' +
      '<label class="field"><span>Way of guessing</span><select id="lrnMethod"><option value="auto"' + (LRN.method === 'auto' ? ' selected' : '') + '>Let the engine pick</option>' + Object.keys(WP.LEARN_METHODS).map(function (k) { return '<option value="' + k + '"' + (LRN.method === k ? ' selected' : '') + '>' + esc(WP.LEARN_METHODS[k].label) + '</option>'; }).join('') + '</select></label></div>' +
      '<p class="lrn-say">Before the week of ' + esc(ODOO.weeks[sel]) + ' the engine had seen <b>' + sel + ' weeks</b>. ' +
      (LRN.method === 'auto' ? (pick.checked ? 'It checked four ways of guessing against the last ' + pick.checked + ' week' + (pick.checked > 1 ? 's' : '') + ' it could and used <b>' + esc(WP.LEARN_METHODS[pick.method].label.toLowerCase()) + '</b>, which had been off by ' + Math.round(pick.err * 100) + '% a duka. ' : 'It could not check yet, so it used the middle of the last 4 weeks. ') : 'You chose <b>' + esc(WP.LEARN_METHODS[pick.method].label.toLowerCase()) + '</b>. ') +
      'For ' + esc(u) + ' it guessed <b>' + KESk(wk.guess) + '</b>; the dukas sold <b>' + KESk(wk.sold) + '</b>, ' + Math.round(tot * 100) + '% ' + (wk.guess > wk.sold ? 'less' : 'more') + ' than it guessed' + '. One duka at a time it was off by ' + Math.round(wk.wape * 100) + '%.</p>';
    h += '<div class="scroll"><table class="eng-t"><thead><tr><th>Way of guessing</th><th class="r">Off a duka, this week</th><th class="r">Off a duka, 4 weeks before</th><th class="r">Guess for ' + esc(u) + '</th></tr></thead><tbody>' +
      Object.keys(WP.LEARN_METHODS).map(function (k) {
        var w = WP.learnWeek(list, sel, k), n = 0, e = 0; for (var j = Math.max(WP.LEARN_MIN, sel - 4); j < sel; j++) { e += WP.learnWeek(list, j, k).wape; n++; }
        return '<tr' + (k === pick.method ? ' class="lrn-on"' : '') + '><td>' + esc(WP.LEARN_METHODS[k].label) + (k === pick.method ? ' <span class="tag">used</span>' : '') + '</td><td class="r n">' + Math.round(w.wape * 100) + '%</td><td class="r n">' + (n ? Math.round(e / n * 100) + '%' : '–') + '</td><td class="r n">' + KESk(w.guess) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<details class="how"><summary>What this tells us</summary><p>A single duka’s week swings a lot: one bulk order can double it. Guessing one duka is off by more than half most weeks, while the total for a region is much closer. So the engine should set each duka’s target from its own usual week, judge the week on the region’s total, and keep checking which way of guessing works as the season moves. Sales fell from about KES 40–60M a week in September to under KES 10M by late November, so any guess based on the past runs high while sales are falling.</p></details></div></section>';

    // 2. day pattern
    var shape = WP.learnShape(zs.filter(function (z) { return ODOO.z[z.id] && !ODOO.z[z.id].none; }).map(function (z) { return ODOO.z[z.id].h; })), asm = WP.assumedShape(), mxS = Math.max.apply(null, shape.concat(asm));
    h += '<section class="sec">' + secHead('calendar', '2. The day pattern it learnt', 'Share of a week’s sales on each day, from the daily sales since ' + esc(ODOO.dailyFrom) + ', against what the prototype assumes.') + '<div class="panel"><div class="lrn-days">' +
      DAYS.map(function (d, i) { return '<div class="ld"><div class="ld-bars"><span class="ld-l" style="height:' + Math.round(shape[i] / mxS * 100) + '%" title="Learnt ' + Math.round(shape[i] * 100) + '%"></span><span class="ld-a" style="height:' + Math.round(asm[i] / mxS * 100) + '%" title="Assumed ' + Math.round(asm[i] * 100) + '%"></span></div><b>' + Math.round(shape[i] * 100) + '%</b><small>' + esc(d) + '</small></div>'; }).join('') +
      '</div><div class="lrn-key"><span class="k-sold">Learnt from Odoo</span><span class="k-ass">Assumed by the prototype</span></div><p class="sub">Monday brings the most and Saturday the least. The pace line below uses the learnt pattern, so a duka is not called behind on Monday for sales that usually come later in the week.</p></div></section>';

    // 3. this week, scored by the engine
    var d = lrnDay(), live = nW, cum = 0; for (var k = 0; k <= d; k++) cum += shape[k];
    var p = { id: 'lrn', metric: 'dsales', mode: 'pct', target: LRN.pct, deadline: 5, weight: 100, weeks: 1, wkNo: 1, level: 'ta' };
    var rows = [];
    zs.forEach(function (z) {
      var o = ODOO.z[z.id]; if (!o || o.none) return;
      var guess = Math.max(0, WP.learnUsual(o.w, live, lrnMethod(list, live).method));
      var da = (z.das || [])[0], shim = { id: 'lrn-' + z.id, daily: { dsales: o.d.slice() }, usual: { dsales: guess }, A0: {}, pool: {}, season: {}, groups: [] };
      var c = WP.calcTA(shim, p, Math.max(0, d)), line = c.base * cum, sc = line > 0 ? Math.min(1, c.gain / line) : 1;
      rows.push({ z: z, da: da, guess: guess, c: c, line: line, sc: sc, sofar: o.d[ODOO.today] || 0 });
    });
    rows.sort(function (a, b) { return a.sc - b.sc || a.c.gain - b.c.gain; });
    var n = rows.length, cnt = { on: 0, slip: 0, behind: 0, critical: 0 }; rows.forEach(function (r) { cnt[statusFromScore(r.sc * 100)]++; });
    var tGain = WP.sum(rows, function (r) { return r.c.gain; }), tLine = WP.sum(rows, function (r) { return r.line; }), tBase = WP.sum(rows, function (r) { return r.c.base; });
    var dd = Math.max(0, d), dTxt = d < 0 ? 'no full day yet' : DAYS[0] + (dd ? '–' + DAYS[dd] : '');
    h += '<section class="sec">' + secHead('target', '3. This week, scored by the engine', 'Week of ' + ODOO.weeks[live] + '. Each duka’s target is a share of its own usual week, as the engine learnt it; the engine’s own scoring does the rest.') + '<div class="panel">' +
      '<div class="lrn-step"><label class="field"><span>Target, % of the duka’s usual week</span><input type="number" id="lrnPct" min="50" max="200" step="5" value="' + LRN.pct + '"></label><span class="sub">Try it: 100 asks for a usual week, 110 for a tenth more. Not saved.</span></div>' +
      '<p class="lrn-say">' + esc(u) + ': ' + n + (n === 1 ? ' duka asked' : ' dukas asked') + ' for <b>' + KESk(tBase) + '</b> this week. By the end of ' + esc(DAYS_LONG[dd]) + ' they should have sold <b>' + KESk(tLine) + '</b> on the learnt day pattern; they sold <b>' + KESk(tGain) + '</b> (' + Math.round(tGain / Math.max(1, tLine) * 100) + '%). ' +
      '<b>' + cnt.on + '</b> on track, ' + cnt.slip + ' slipping, ' + cnt.behind + ' behind, ' + cnt.critical + ' well behind.' + (ODOO.today > dd ? ' ' + esc(DAYS_LONG[ODOO.today]) + ' so far is shown but not scored until the day is over.' : '') + '</p>' +
      '<div class="scroll lrn-tbl"><table class="eng-t"><thead><tr><th>Duka (zone) · assistant</th><th class="r">Usual week, learnt</th><th class="r">Target</th><th class="r">Sold ' + esc(dTxt) + '</th><th class="r">Pace line</th><th class="r">Score</th>' + (ODOO.today > dd ? '<th class="r">' + esc(DAYS[ODOO.today]) + ' so far</th>' : '') + '</tr></thead><tbody>' +
      rows.map(function (r) { var s = statusFromScore(r.sc * 100);
        return '<tr><td><b>' + esc(r.z.name) + '</b><div class="muted">' + esc(S.role === 'dir' || S.role === 'rm' ? DATA.byId[r.z.areaId].name + ' · ' : '') + esc(r.da ? r.da.name : '') + '</div></td><td class="r n">' + KES(r.guess) + '</td><td class="r n">' + KES(r.c.base) + '</td><td class="r n">' + KES(r.c.gain) + '</td><td class="r n">' + KES(r.line) + '</td><td class="r"><span class="bd-s ' + ST[s][1] + ' num">' + Math.round(r.sc * 100) + '</span></td>' + (ODOO.today > dd ? '<td class="r n muted">' + KES(r.sofar) + '</td>' : '') + '</tr>'; }).join('') +
      '</tbody></table></div><details class="how"><summary>How is this worked out?</summary><p>The usual week is the engine’s guess for this week, made from the complete weeks before it with the way of guessing in step 1. The target is that times ' + LRN.pct + '%. It goes into the engine as a duka sales priority set as “% of the duka’s usual week” (the same option the RM now has on the duka set). The engine adds up what was sold Monday to the last full day; the pace line is the target times the share of a week those days usually bring (' + Math.round(cum * 100) + '%); the score is sold ÷ pace line, at most 100, with the usual bands. The assistant names are the prototype’s made-up names, not the real staff.</p></details></div></section>';
    return h;
  }
  /* live refresh: the viewer's own Odoo connector, read only (read_group on paid POS orders); names never kept */
  var lrnMcp = null;
  function lrnInit() {
    if (!ODOO || !window.claude || !window.claude.use) return;
    window.claude.use('mcp').then(function (m) { if (!m) return; lrnMcp = m; LRN.live = { state: 'ready' }; if (S.tab === 'learn') render(); }).catch(function () {});
  }
  function lrnRefresh() {
    if (!lrnMcp) return;
    var mon = Date.UTC(2026, 8, 7) + (ODOO.weeks.length - 1) * 6048e5, from = new Date(mon - 3 * 36e5).toISOString().replace('T', ' ').slice(0, 19);
    LRN.live = { state: 'busy' }; render();
    lrnMcp.callTool('Odoo Sales', 'call', { model: 'pos.order', method: 'read_group', kwargs: { domain: [['date_order', '>=', from], ['company_id', '=', 33], ['state', 'in', ['paid', 'done', 'invoiced']]], fields: ['amount_total:sum'], groupby: ['shop_id', 'date_order:day'], lazy: false, context: { tz: 'Africa/Nairobi' } } }, { cache: false })
      .then(function (res) {
        var rows = res && res.payload; if (!Array.isArray(rows)) throw { code: 'shape' };
        var norm = function (s) { return String(s).toUpperCase().replace(/^DUKA[- ]+/, '').replace(/[^A-Z0-9]/g, ''); }, zmap = {};
        DATA.regions.forEach(function (r) { allZones(r).forEach(function (z) { zmap[norm(z.name)] = z.id; }); });
        var fresh = {}, maxD = -1;
        rows.forEach(function (r) {
          var shop = r.shop_id && r.shop_id[1], zid = shop && /^DUKA/i.test(shop) ? zmap[norm(shop)] : null; // the shop name is used here and dropped
          if (!zid || typeof r.amount_total !== 'number') return;
          var di = Math.round((Date.parse(String(r['date_order:day']) + ' UTC') - mon) / 864e5); if (!(di >= 0 && di < 7)) return;
          maxD = Math.max(maxD, di); var a = fresh[zid] = fresh[zid] || [0, 0, 0, 0, 0, 0]; a[Math.min(di, 5)] += r.amount_total;
        });
        Object.keys(ODOO.z).forEach(function (id) { var a = fresh[id] || [0, 0, 0, 0, 0, 0]; ODOO.z[id].d = a.map(Math.round); if (fresh[id]) delete ODOO.z[id].none; });
        var now = new Date(); ODOO.asOf = now.toISOString(); if (maxD >= 0) ODOO.today = Math.min(5, maxD);
        LRN.live = { state: 'done', at: String((now.getUTCHours() + 3) % 24).padStart(2, '0') + ':' + String(now.getUTCMinutes()).padStart(2, '0') };
        toast('This week’s duka sales refreshed from Odoo.'); render();
      })
      .catch(function (e) {
        var c = e && e.code, msg = c === 'server_not_connected' || c === 'selection_required' ? 'Add the Odoo connector in claude.ai Settings → Connectors to refresh. The figures above are the snapshot.'
          : c === 'needs_reauth' ? 'Reconnect Odoo in claude.ai Settings → Connectors.' : c === 'not_in_manifest' || c === 'approval_required' || c === 'not_granted' ? 'Odoo was not allowed for this page. The figures above are the snapshot.'
          : c === 'blocked_by_policy' ? 'Your organisation does not allow this page to read Odoo.' : c === 'server_unavailable' ? 'Odoo did not answer just now. Try again in a minute.' : 'Odoo could not be read just now. The figures above are the snapshot.';
        LRN.live = { state: 'error', msg: msg }; render();
      });
  }

  var VIEWS = { learn: viewLearn, summary: viewSummary, visits: viewVisits, engine: viewEngine, team: viewFlags, home: viewHome, overview: viewOverview, priorities: viewPrioMerged, cascade: viewCascade, review: viewReview, trend: viewTrend, accept: viewAccept, teamOld: viewTeam, week: viewWeek, data: function () { return viewData() + resetHTML(); } };


  /* ---------- saving: shared state in the page's database (on claude.ai only) ----------
     Two documents: wp/plan (priorities, weeks, publishing, weight acceptance) and wp/plans (TA and DA plans).
     Maps are stored as [{k, v}] lists so no key ever has to be a valid field name. */
  var SAVE = { db: null, status: 'local', last: {}, busy: false, again: false, timer: null, loadT: null };
  function ents(o) { return Object.keys(o || {}).map(function (k) { return { k: k, v: o[k] }; }); }
  function unents(l) { var o = {}; (l || []).forEach(function (e) { o[e.k] = e.v; }); return o; }
  function docData(path) {
    if (path === 'wp/plan') return { v: 1, prios: ents(S.prios), dprios: ents(S.dprios), wkPrios: ents(S.wkPrios), wkDprios: ents(S.wkDprios), wkPub: ents(S.wkPub), wkPubSnap: ents(S.wkPubSnap), wkExc: ents(S.wkExc), fixedHrs: ents(S.fixedHrs), moveMin: ents(S.moveMin), acc: ents(S.acc), support: ents(S.support), done: ents(S.done), acts: ents(S.acts), closed: ents(S.closed), musts: ents(S.musts), wkMusts: ents(S.wkMusts), mustSt: ents(S.mustSt), goals: S.goals, splits: ents(S.splits), splitBy: ents(S.splitBy), visits: ents(S.visits), vcfg: ents(S.vcfg), calOf: ents(S.calOf) };
    var out = [];
    Object.keys(S.plans).forEach(function (k) { var pl = S.plans[k]; if (pl.status === 'proposed' && !pl.days && !pl.log.length) return; var c = copyOf(pl); delete c.snap; out.push({ k: k, v: c }); });
    return { v: 1, plans: out };
  }
  function applyDoc(path, d) {
    if (path === 'wp/plan') {
      var pr = unents(d.prios), dp = unents(d.dprios);
      Object.keys(pr).forEach(function (r) { S.prios[r] = pr[r]; }); Object.keys(dp).forEach(function (r) { S.dprios[r] = dp[r]; });
      S.wkPrios = unents(d.wkPrios); S.wkDprios = unents(d.wkDprios); S.wkPub = unents(d.wkPub); S.wkPubSnap = unents(d.wkPubSnap); S.wkExc = unents(d.wkExc); S.fixedHrs = unents(d.fixedHrs); S.moveMin = unents(d.moveMin); S.acc = unents(d.acc);
      S.support = unents(d.support); S.done = unents(d.done); S.acts = unents(d.acts); S.closed = unents(d.closed); S.musts = unents(d.musts); S.wkMusts = unents(d.wkMusts); S.mustSt = unents(d.mustSt); if (d.goals && d.goals.list) S.goals = d.goals; S.splits = unents(d.splits); S.splitBy = unents(d.splitBy); S.visits = unents(d.visits); S.vcfg = unents(d.vcfg); S.calOf = unents(d.calOf);
    } else S.plans = unents(d.plans);
  }
  function saveState(st) {
    SAVE.status = st; var el = $('saveSt'); if (!el) return;
    var t = { local: 'Changes are not saved in this copy', loading: 'Loading saved changes…', saved: 'All changes saved', saving: 'Saving…', readonly: 'View only: your changes are not saved', error: 'Could not save. Your changes stay until you reload.', slow: 'Saved changes cannot be reached yet' }[st];
    el.textContent = t; el.className = 'savest s-' + st;
  }
  function scheduleSave() {
    if (!SAVE.db || SAVE.status === 'readonly' || SAVE.status === 'loading') return;
    clearTimeout(SAVE.timer); SAVE.timer = setTimeout(function () { SAVE.timer = null; flush(); }, 700);
  }
  function flush() {
    if (SAVE.busy) { SAVE.again = true; return; }
    var todo = ['wp/plan', 'wp/plans'].map(function (pth) { return [pth, docData(pth)]; }).filter(function (x) { return JSON.stringify(x[1]) !== SAVE.last[x[0]]; });
    if (!todo.length) return;
    SAVE.busy = true; saveState('saving');
    var chain = Promise.resolve();
    todo.forEach(function (x) { chain = chain.then(function () { return SAVE.db.doc(x[0]).set(x[1]).then(function () { SAVE.last[x[0]] = JSON.stringify(x[1]); }); }); });
    chain.then(function () { saveState('saved'); }, function (e) { saveState(e && e.code === 'unavailable' ? 'error' : 'error'); })
      .then(function () { SAVE.busy = false; if (SAVE.again) { SAVE.again = false; flush(); } });
  }
  function connectSave() {
    if (!window.claude || !window.claude.use) return saveState('local');
    saveState('loading');
    Promise.all([window.claude.use('db'), window.claude.use('user')]).then(function (r) {
      var db = r[0], user = r[1];
      if (!db) return saveState('local');
      SAVE.db = db;
      var canWrite = user && user.can ? user.can('data.write') : null;
      var got = {};
      SAVE.loadT = setTimeout(function () { if (SAVE.status === 'loading') saveState('slow'); }, 10000);
      ['wp/plan', 'wp/plans'].forEach(function (pth) {
        db.doc(pth).onSnapshot(function (snap) {
          if (!snap.fromCache) got[pth] = true;
          var d = snap.exists ? snap.data : null, js = d ? JSON.stringify(d) : null;
          if (d && js !== SAVE.last[pth] && !SAVE.timer && !SAVE.busy && !S.edit) { SAVE.last[pth] = js; applyDoc(pth, d); render(); }
          else if (d) SAVE.last[pth] = SAVE.last[pth] || js;
          if (got['wp/plan'] && got['wp/plans'] && (SAVE.status === 'loading' || SAVE.status === 'slow')) { clearTimeout(SAVE.loadT); saveState(canWrite === false ? 'readonly' : 'saved'); }
        }, function () { clearTimeout(SAVE.loadT); saveState('error'); });
      });
    }, function () { saveState('local'); });
  }

  /* ---------- shell ---------- */
  function shell() {
    var h = '<header class="hd"><div class="hd-row"><div class="brand"><img class="logo" src="assets/tupande-by-oaf-horizontal.png" alt="Tupande by One Acre Fund" width="900" height="267"><div class="prod"><b>Work Planning</b><small>Prototype · made-up data · <span id="saveSt" class="savest" role="status"></span></small></div></div>' +
      '<div class="ctl who"><span class="demo-tag">Demo</span><label class="lab" for="roleSel">View as</label><select id="roleSel">' + ROLES.map(function (r) { return '<option value="' + r[0] + '">' + r[1] + '</option>'; }).join('') + '</select><select id="whoSel" aria-label="Which one"></select></div></div>' +
      '<div class="ctxband"><nav class="path" id="path" aria-label="Where you are"></nav><span class="bsp"></span>' +
      '<div class="wkpick"><label class="lab" for="wkSel">Week</label><select id="wkSel"></select><span id="dayCtl" class="dayctl"><label class="lab" for="daySel">Up to</label><select id="daySel">' +
      DAYS.map(function (d, i) { return '<option value="' + i + '">' + DAYS_LONG[i] + '</option>'; }).join('') + '</select></span></div></div>';
    h += '</header>' +
      '<div class="wrap"><nav class="tabs" id="tabs" aria-label="Views"></nav><main id="view"></main></div><div class="toast" id="toast" role="status" aria-live="polite" hidden></div>';
    $('app').innerHTML = h;
  }

  function tabsHTML() {
    var allowed = ROLE_TABS[S.role], np = S.role === 'ta' || S.role === 'da' ? 0 : openFlags().length, na = waitingAcc().length, h = '<div class="tgb">';
    MAIN_TABS.forEach(function (t) {
      if (allowed.indexOf(t) < 0) return;
      var n = t === 'team' ? np : t === 'priorities' ? na : 0;
      h += '<button data-tab="' + t + '" aria-selected="' + (t === S.tab) + '"><span class="tab-ic">' + uic(t === 'home' ? (S.role === 'ta' || S.role === 'da' ? 'calendar' : 'home') : t === 'priorities' ? 'target' : 'check') + '</span><span class="tl-long">' + esc(tabLabel(t)) + '</span><span class="tl-short" aria-hidden="true">' + esc(t === 'team' ? 'Flags' : tabLabel(t)) + '</span>' + (n ? ' <span class="badge" aria-label="' + n + ' waiting">' + n + '</span>' : '') + '</button>';
    });
    var more = allowed.filter(function (t) { return MAIN_TABS.indexOf(t) < 0; });
    // on a wide screen the most used of these sit in the bar too; fitTabs() hides the ones that do not fit
    var promo = PROMOTE.filter(function (t) { return more.indexOf(t) >= 0; });
    if (promo.length) h += '<span class="tab-sep" aria-hidden="true"></span>' + promo.map(function (t) { return '<button class="tab-x" data-tab="' + t + '" aria-selected="' + (t === S.tab) + '"><span class="tab-ic">' + uic((VHEAD[t] || ['info'])[0]) + '</span>' + esc(tabLabel(t)) + '</button>'; }).join('');
    if (more.length) {
      var inMore = more.indexOf(S.tab) >= 0;
      h += '<details class="more"><summary' + (inMore ? ' class="on"' : '') + '>More' + (inMore ? '<span class="tl-more">: ' + esc(tabLabel(S.tab)) + '</span>' : '') + '</summary><div class="more-m">' +
        more.map(function (t) { return '<button data-mt="' + t + '" data-tab="' + t + '" aria-selected="' + (t === S.tab) + '">' + esc(tabLabel(t)) + '</button>'; }).join('') +
        '<a class="more-ext" href="' + farmUrl() + '" target="_blank" rel="noopener">Farm Planner <span aria-hidden="true">↗</span><span class="sr"> (opens in a new tab)</span></a></div></details>';
    }
    return h + '</div>';
  }
  var PROMOTE = ['summary', 'visits', 'engine', 'learn', 'review', 'trend', 'cascade', 'week', 'overview', 'data'];
  /* show as many extra views in the bar as fit; the rest stay under More (and phones keep the short bar) */
  function fitTabs() {
    var bar = document.querySelector('#tabs .tgb'); if (!bar) return;
    var xs = [].slice.call(bar.querySelectorAll('.tab-x')), sep = bar.querySelector('.tab-sep'), more = bar.querySelector('.more');
    var phone = window.matchMedia && window.matchMedia('(max-width: 720px)').matches;
    xs.forEach(function (x) { x.hidden = phone; });
    // the bar is a flex item that grows with its content, so measure against the room the tab row really has
    var box = $('tabs'), cs = getComputedStyle(box), room = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (!phone) for (var i = xs.length - 1; i >= 0 && bar.scrollWidth > room + 1; i--) xs[i].hidden = true;
    var shown = xs.filter(function (x) { return !x.hidden; }).map(function (x) { return x.dataset.tab; });
    if (sep) sep.hidden = !shown.length;
    if (!more) return;
    [].slice.call(more.querySelectorAll('[data-mt]')).forEach(function (b) { b.hidden = shown.indexOf(b.dataset.mt) >= 0; });
    var sum = more.querySelector('summary'), inBar = shown.indexOf(S.tab) >= 0;
    if (inBar && sum) { sum.classList.remove('on'); var tm = sum.querySelector('.tl-more'); if (tm) tm.remove(); }
  }
  function whoOptions() {
    var h = '';
    if (S.role === 'dir') return '<option value="country">All regions</option>';
    if (S.role === 'rm') return DATA.regions.map(function (r) { return '<option value="' + r.id + '">' + esc(r.name) + '</option>'; }).join('');
    DATA.regions.forEach(function (rg) {
      if (S.role === 'ac') { h += '<optgroup label="' + esc(rg.name) + '">' + rg.areas.map(function (a) { return '<option value="' + a.id + '">' + esc(a.name) + ' · ' + esc(a.ac) + '</option>'; }).join('') + '</optgroup>'; return; }
      rg.areas.forEach(function (a) {
        if (S.role === 'zs') { h += '<optgroup label="' + esc(rg.name + ' › ' + a.name) + '">' + a.zones.map(function (z) { return '<option value="' + z.id + '">' + esc(z.name) + ' · ' + esc(z.zs) + '</option>'; }).join('') + '</optgroup>'; return; }
        a.zones.forEach(function (z) {
          var list = S.role === 'da' ? z.das : z.tas.filter(function (t) { return !t.vacant; });
          if (!list.length) return;
          h += '<optgroup label="' + esc(rg.name + ' › ' + z.name) + '">' + list.map(function (t) { return '<option value="' + t.id + '">' + esc(S.role === 'da' ? t.name : t.territory + ' · ' + t.name) + '</option>'; }).join('') + '</optgroup>';
        });
      });
    });
    return h;
  }
  function pathHTML() {
    var u = curUnit(), home = homeUnit(), p = pathOf(u), below = false;
    return p.map(function (x, i) {
      var lv = levelOf(x), cur = x.id === u.id, mineOrBelow = below || x.id === home.id;
      if (x.id === home.id) below = true;
      var name = esc(unitName(x));
      var body = '<small>' + esc(lv) + '</small>' + (cur ? '<b aria-current="page">' + name + '</b>' : mineOrBelow ? '<button class="linkbtn" data-act="goto" data-id="' + x.id + '">' + name + '</button>' : '<span>' + name + '</span>');
      return (i ? '<span class="sep" aria-hidden="true">›</span>' : '') + '<span class="crumb">' + body + '</span>';
    }).join('');
  }

  var VHEAD = { visits: ['pin', 'Track', 'Field visits as the TAs reported them: where each one happened (GPS) and what was found. Reports before today are made up.'],
    summary: ['msg', 'Track', 'The morning message, drafted from the data: the day’s average, the top TAs and zones, the target and the how-to lines. All figures are made up.'],
    learn: ['trend', 'Track', 'Real duka sales from Odoo, names removed: how the engine learns each duka’s usual week, checks its guesses, and scores this week.'],
    engine: ['cog', 'Track', 'One priority, followed from each TA’s numbers to their week’s plan and up to the region. All figures are made up.'],
    priorities: ['target', 'Plan', 'Set the week’s priorities, accept them or adjust the weights.'],
    team: ['check', 'Act', 'Actions your TAs and Duka Assistants say they cannot do as planned, with their reasons.'],
    overview: ['globe', 'More', 'Every region side by side, with what each RM set.'],
    cascade: ['table', 'More', 'The full table, from region down to each territory.'],
    review: ['chart', 'More', 'A card per priority, with the score day by day.'],
    trend: ['trend', 'More', 'Eight weeks of results, and whether priorities lifted the numbers.'],
    week: ['calendar', 'More', 'A territory’s plan in full, with every block and why it is there.'],
    data: ['info', 'More', 'Where the numbers come from and how the engine works.']
  };
  function viewHead() {
    var v = VHEAD[S.tab]; if (!v) return '';
    if (S.role === 'dir' && S.tab === 'priorities') v = ['target', 'Plan', 'Set a few goals for the half or the year. Each region’s share is worked out from its own data.'];
    return '<header class="vhead"><span class="vh-ic">' + uic(v[0]) + '</span><div><span class="vh-ey">' + v[1] + ' · ' + esc(S.role === 'dir' ? 'All regions' : unitName(curUnit())) + '</span><h1>' + esc(tabLabel(S.tab)) + '</h1><p>' + esc(v[2]) + '</p></div></header>';
  }
  function render() {
    ACC_SET = 'ta';
    ensure();
    $('roleSel').value = S.role;
    var ws = $('whoSel'); ws.innerHTML = whoOptions();
    ws.value = S.role === 'dir' ? 'country' : S.role === 'rm' ? S.region : S.role === 'ac' ? S.sArea : S.role === 'zs' ? S.sZone : S.role === 'ta' ? S.sTa : S.sDa;
    var og = ''; $('wkSel').innerHTML = WEEKS.map(function (w, i) { var d = new Date(w[3] + 'T00:00:00Z'), g = MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(), pre = g !== og ? (og ? '</optgroup>' : '') + '<optgroup label="' + g + '">' : ''; og = g; return pre + '<option value="' + i + '">Wk ' + w[4] + ' · ' + wkLabel(i) + ' · ' + (i < 4 ? w[2] + ' · ' : '') + wkStatus(i) + '</option>'; }).join('') + '</optgroup>';
    $('wkSel').value = String(S.wk); $('dayCtl').hidden = S.wk !== 1; $('daySel').value = String(S.day);
    $('path').innerHTML = S.role === 'dir' ? '<span class="crumb"><small>Country</small><b aria-current="page">All regions</b></span>' : pathHTML();
    $('tabs').innerHTML = tabsHTML(); fitTabs(); requestAnimationFrame(fitTabs);
    $('view').innerHTML = viewHead() + ((S.wk !== 1 && S.tab !== 'priorities' && S.tab !== 'data' && S.tab !== 'home' && S.tab !== 'learn') ? offWeek() : VIEWS[S.tab]());
    try { history.replaceState(null, '', '#' + S.tab); } catch (e) { /* hash is a convenience only */ }
  }

  function leaveEdit() {
    if (!S.edit) return;
    var pl = S.plans[S.editKey];
    if (pl && pl.snap && pl.status !== 'proposed') { pl.days = pl.snap.days; pl.reason = pl.snap.reason; }
    if (pl) pl.snap = null;
    S.edit = false;
  }
  function startEdit(taId) {
    var r = rowOf(taId), pl = getPlan(taId);
    if (!pl.days) pl.days = cloneDays(r.plan.days);
    pl.snap = { days: JSON.parse(JSON.stringify(pl.days)), reason: pl.reason };
    S.edit = true; S.editTa = taId; S.editKey = pl.key; S.err[taId] = '';
  }
  function offWeek() {
    var lab = wkLabel(S.wk), st = wkStatus(S.wk);
    if (S.wk === 0) return '<div class="panel sec"><h3>No results held for the week of ' + lab + '</h3><p class="sub" style="margin:6px 0 12px">The prototype holds activity for the week of 9 November only. In the real tool this week’s results would be here, read only.</p><div class="planhd"><button class="btn solid" data-act="thisWeek">See the week of ' + wkLabel(1) + '</button></div></div>';
    var head = S.wk === 2 ? 'The week of ' + lab + ' is under way' : 'The week of ' + lab + ' has not started yet';
    var body = S.wk === 2 ? 'Its results come in daily in the full tool. The prototype only holds activity up to 14 November, so this week’s results and plans are not shown here.' : 'Plans and results appear once the week starts and activity comes in.';
    return '<div class="panel sec"><h3>' + head + '</h3><p class="sub" style="margin:6px 0 12px">' + body + ' Its priorities are <b>' + st.toLowerCase() + '</b>.</p><div class="planhd">' +
      '<button class="btn solid" data-tab="priorities">' + (S.role === 'rm' && st !== 'Published' ? 'Set the priorities for this week' : 'See the priorities for this week') + '</button><button class="btn" data-act="thisWeek">See the week of ' + wkLabel(1) + '</button></div></div>';
  }

  var toastT = null;
  function toast(msg) {
    var el = $('toast'); if (!el) return;
    el.textContent = msg; el.hidden = false; el.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('on'); el.hidden = true; }, 4000);
  }
  function setTab(t) { leaveEdit(); S.tab = t; render(); window.scrollTo(0, 0); }

  /* a sensible starting number when the RM switches between a percentage and a number */
  function modeTarget(k, md) {
    if (md === 'num') return { sales: 250000, clients: 30, groups: 5, scoped: 8, repaid: 300000, glcalls: 12, contact: 5, duka: 4, dsales: 150000 }[k] || defaultTarget(k);
    return { glcalls: 50, duka: 100, hvc: 100, dsales: 110 }[k] || defaultTarget(k);
  }
  function defaultTarget(k) { return { sales: 10, trees: 12, aggr: 35, contact: 100, clients: 8, groups: 8, scoped: 70, repaid: 66, hvc: 20, training: 3, glcalls: 10, duka: 10, dsales: 150000, tms: 18, invvar: 5, expiry: 6 }[k]; }

  function onClick(e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tab) return setTab(b.dataset.tab);
    if (b.dataset.day !== undefined) { leaveEdit(); S.day = +b.dataset.day; return render(); }
    var act = b.dataset.act; if (!act) return;
    if (act === 'goto') { leaveEdit(); S.at = b.dataset.id; var gu = DATA.byId[S.at]; if (gu.zoneId) S.zone = gu.zoneId; if (gu.tas) S.zone = gu.id; S.tab = 'home'; render(); window.scrollTo(0, 0); return; }
    var dl0 = dpriosWk();
    if (act === 'dremove') { dl0.splice(+b.dataset.i, 1); return render(); }
    if (act === 'dbalance') { var dt = sum(dl0, function (p) { return p.weight; }); dl0.forEach(function (p) { p.weight = dt ? Math.round(p.weight / dt * 100) : Math.round(100 / dl0.length); }); dl0[0].weight += 100 - sum(dl0, function (p) { return p.weight; }); return render(); }
    if (act === 'dadd') { var used = dl0.map(function (p) { return p.metric; }), nk = Object.keys(M).filter(function (k) { return M[k].owner === 'DA' && used.indexOf(k) < 0; })[0] || 'duka'; S.uid++; dl0.push({ id: 'dn' + S.uid, metric: nk, pillar: WP.pillarOf(nk), title: M[nk].label, text: 'New duka priority for the week.', target: defaultTarget(nk), deadline: 4, weight: 0, norm: 0, aud: {} }); return render(); }
    if (act === 'dreset') { if (S.wk === 1) S.dprios[S.region] = WP.defaultDukaPriorities(S.region); else S.wkDprios[wkKey()] = WP.defaultDukaPriorities(S.region); return render(); }
    if (act === 'goRegion') { S.region = b.dataset.id; S.zone = null; S.ta = null; S.prio = null; return setTab('cascade'); }
    if (act === 'goPrios') { S.region = b.dataset.id; S.zone = null; S.ta = null; S.prio = null; return setTab('priorities'); }
    if (act === 'goAccept') return setTab('accept');
    if (act === 'goWeek') return setTab('week');
    if (act === 'prio') { S.prio = b.dataset.id; return render(); }
    if (act === 'engReset') { S.eng = null; return render(); }
    if (act === 'lrnWk') { var nW0 = lrnNW(), cur0 = LRN.wk == null || LRN.wk >= nW0 ? nW0 - 1 : LRN.wk; LRN.wk = Math.max(WP.LEARN_MIN + 1, Math.min(nW0 - 1, cur0 + (+b.dataset.d))); return render(); }
    if (act === 'lrnRefresh') return lrnRefresh();
    if (act === 'calRefresh') return calRefresh();
    if (act === 'calPrio') { S.addPillar = b.dataset.pil; render(); var ap = $('addPillar'); if (ap) { ap.scrollIntoView({ block: 'center' }); ap.focus(); } toast('Now pick what to measure under ' + WP.PILLARS[b.dataset.pil].label + ' and press Add.'); return; }
    if (act === 'calMust') {
      var ci = calItems()[+b.dataset.k]; if (!ci) return;
      var endD = Math.round((Date.parse(ci.end + 'T00:00:00Z') - Date.parse(wkMon(S.wk) + 'T00:00:00Z')) / 864e5);
      S.uid++; mustsWk().push({ id: 'm' + Date.now().toString(36) + S.uid, title: ci.title, lead: ci.roles.indexOf('ZS') >= 0 ? 'ZS' : 'TA', with: ci.roles.indexOf('ZS') >= 0 ? ['TA'] : [], per: 'territory', deadline: endD >= 0 && endD <= 5 ? endD : 4, hours: 2, pillar: ci.pillar || 'extension', text: ci.desc, how: [], seed: false });
      toast('“' + ci.title + '” is a must-do for this week. Set who leads it, the day and the hours.'); return render();
    }
    if (act === 'toggle') { var id = b.dataset.id, def = id === S.region || id.indexOf('-a') > -1 && id.indexOf('-z') < 0 || (S.role === 'zs' && id === sZone().id); S.open[id] = !isOpen(id, def); return render(); }
    if (act === 'expandAll') { allZones(region()).forEach(function (z) { S.open[z.id] = true; S.open[z.areaId] = true; }); S.open[S.region] = true; return render(); }
    if (act === 'collapseAll') { allZones(region()).forEach(function (z) { S.open[z.id] = false; S.open[z.areaId] = true; }); return render(); }
    if (act === 'plan') { leaveEdit(); var t = DATA.byId[b.dataset.id]; S.region = t.regionId; S.ta = t.id; S.zone = t.zoneId; S.prio = null; return setTab('week'); }
    if (act === 'thisWeek') { S.wk = 1; return render(); }
    if (act === 'openRM') { S.role = 'rm'; S.region = b.dataset.id; S.at = null; S.zone = null; S.ta = null; S.prio = null; S.tab = 'home'; render(); window.scrollTo(0, 0); return; }
    if (act === 'lgLv') { S.lgLv = b.dataset.v; return render(); }
    if (act === 'lgCat') { S.lgCat = b.dataset.v; return render(); }
    if (act === 'gRemove') { S.goals.list.splice(+b.dataset.i, 1); toast('Goal removed.'); return render(); }
    if (act === 'gBalance') { var gl = S.goals.list, gt = sum(gl, function (g) { return g.weight; }); gl.forEach(function (g) { g.weight = gt ? Math.round(g.weight / gt * 100) : Math.round(100 / gl.length); }); gl[0].weight += 100 - sum(gl, function (g) { return g.weight; }); return render(); }
    if (act === 'gReset') { S.goals = WP.defaultGoals(); toast('Back to the sample goals.'); return render(); }
    if (act === 'gAdd') { var usedG = S.goals.list.map(function (g) { return g.metric; }), ng = Object.keys(M).filter(function (k) { return M[k].kind !== 'rule' && usedG.indexOf(k) < 0; })[0] || 'groups'; S.uid++; S.goals.list.push({ id: 'g' + Date.now().toString(36) + S.uid, metric: ng, pillar: WP.pillarOf(ng), title: M[ng].label, mode: 'num', target: goalDefault(ng), weight: 0 }); toast('Goal added. Set its target and weight.'); return render(); }
    if (act === 'actDone' || act === 'actNot') { S.acts[b.dataset.k] = { status: act === 'actDone' ? 'done' : 'not', note: ($('actNote' + b.dataset.n).value || '').trim() }; toast(act === 'actDone' ? 'Marked done.' : 'Marked not done. Keep it for tomorrow.'); return render(); }
    if (act === 'closeWeek') {
      var r9 = comp(S.region), its = [];
      prios().concat(dprios()).forEach(function (p, i) {
        var rows9 = isDA(p) ? r9.dRows : r9.rows, gap9 = sum(rows9, function (r) { return r.calcs[p.id] ? r.calcs[p.id].remaining : 0; });
        var sel = $('carry' + i); its.push({ title: p.title, gapText: gap9 > (M[p.metric].unit === 'KES' ? 500 : 0.5) ? amt(p.metric, gap9) + ' still owed' : 'met', decision: sel ? sel.value : 'Nothing to carry' });
      });
      S.closed[S.region + '|1'] = { at: new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), items: its };
      toast('Week closed. The carry-forward decisions show when you plan the next week.'); return render();
    }
    if (act === 'howAdd' || act === 'howRemove') {
      var hp = b.dataset.how.split('|'), hl = hp[0] === 'data-how' ? prios()[+hp[1]] : mustsWk()[+hp[1]];
      if (!hl || (S.wk >= 2 && !wkStarted(S.wk))) return;
      hl.how = hl.how || [];
      if (act === 'howAdd') hl.how.push({ text: '', url: '' }); else hl.how.splice(+hp[2], 1);
      S.openMore = hp[0] + '|' + hp[1]; return render();
    }
    if (act === 'mustAdd') { S.uid++; mustsWk().push({ id: 'm' + Date.now().toString(36) + S.uid, title: 'New must-do', lead: 'ZS', with: ['TA'], per: 'territory', deadline: 4, hours: 1, pillar: 'compliance', text: '', how: [], seed: false }); toast('Must-do added. Set who leads it and by when.'); return render(); }
    if (act === 'mustRemove') { mustsWk().splice(+b.dataset.mi, 1); toast('Must-do removed.'); return render(); }
    if (act === 'mustDone' || act === 'mustUndo') {
      var mk = b.dataset.mk, cur = (function () { var pr = mk.split('|'), mm = musts().filter(function (x) { return x.id === pr[1]; })[0]; return mustState(mm, DATA.byId[pr[2]]); })();
      S.mustSt[mk] = { day: cur.day, done: act === 'mustDone' }; toast(act === 'mustDone' ? 'Marked done.' : 'Back to scheduled.'); return render();
    }
    if (act === 'sumCopy') {
      var tx = $('sumTxt').textContent;
      var fallback = function () { var ta = document.createElement('textarea'); ta.value = tx; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (er) { /* the text stays on screen to copy by hand */ } document.body.removeChild(ta); };
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tx).catch(fallback); else fallback(); } catch (er) { fallback(); }
      toast('Copied. Paste it into WhatsApp.'); return;
    }
    if (act === 'taskDone') { S.done[b.dataset.k] = true; toast('Marked done.'); return render(); }
    if (act === 'taskUndo') { delete S.done[b.dataset.k]; delete S.visits[b.dataset.k]; return render(); }
    if (act === 'vqEdit') { S.vcfgOpen = true; S.vqEdit = S.vqEdit === b.dataset.kind ? null : b.dataset.kind; return render(); }
    if (act === 'vqAdd') { S.vcfgOpen = true; vcfg()[b.dataset.kind].qs.push(['q' + Date.now().toString(36), 'New question', 'text', false]); toast('Question added. Give it a name.'); return render(); }
    if (act === 'vqDel') { S.vcfgOpen = true; vcfg()[b.dataset.kind].qs.splice(+b.dataset.qi, 1); toast('Question removed.'); return render(); }
    if (act === 'vqReset') { S.vcfgOpen = true; vcfg()[b.dataset.kind].qs = defaultVcfg()[b.dataset.kind].qs; toast('Back to the standard questions.'); return render(); }
    if (act === 'vOpen') { S.vForm = b.dataset.k; S.supForm = null; return render(); }
    if (act === 'vCancel') { S.vForm = null; return render(); }
    if (act === 'vGps') {
      var gk = b.dataset.k, out = $('vGpsOut'), fail = function (why) { S.vGps[gk] = { err: why }; render(); };
      if (out) out.textContent = 'Finding your location…';
      if (!navigator.geolocation) return fail('this device or page does not offer it');
      try {
        navigator.geolocation.getCurrentPosition(function (pos) { S.vGps[gk] = { lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy, at: Date.now() }; render(); },
          function (er) { fail(er && er.code === 1 ? 'permission refused, or not offered on this page' : er && er.code === 3 ? 'it took too long' : 'no position found'); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
      } catch (er) { fail('this page may not ask for it'); }
      return;
    }
    if (act === 'vSend') {
      var vkey = b.dataset.k, vp = vkey.split('|'), vperson = DATA.byId[vp[0]], vdi = +vp[3], vd = S.vDraft[vkey] || {}, vg = S.vGps[vkey];
      var vrow = comp(S.region).byTA[vperson.id] || comp(S.region).byDA[vperson.id], vpl = peekPlan(vperson.id), vday = (vpl ? effDays(vpl, vrow) : vrow.plan.days).filter(function (x) { return x.i === vdi; })[0];
      var vblk = vday ? vday.blocks.filter(function (bb, n) { return taskKey(vperson.id, vdi, bb, n) === vkey; })[0] : null, vmo = vblk && visitMode(vperson, vblk), vkind = vmo && vmo.mode !== 'off' && vmo.kind;
      if (!vkind) { S.vForm = null; return render(); }
      var miss = vqs(vkind).filter(function (q) { return q[3] && (vd[q[0]] === '' || vd[q[0]] == null); })[0];
      if (miss) { toast('Fill in “' + miss[1] + '” first.'); return; }
      if (!vg && vmo.gps === 'required') { toast('Capture GPS first. If it is not available, the form asks why.'); return; }
      var ans = {}; vqs(vkind).forEach(function (q) { if (vd[q[0]] != null && vd[q[0]] !== '') ans[q[0]] = vd[q[0]]; });
      var now = new Date();
      S.visits[vkey] = { personId: vperson.id, zoneId: vperson.zoneId, region: S.region, wk: S.wk, day: vdi, hour: now.getHours(), min: now.getMinutes(), kind: vkind, title: vblk.title, where: vblk.where || '', ans: ans, note: (vd._note || '').trim(),
        gps: vmo.gps === 'off' ? null : vg && vg.lat != null ? { lat: +vg.lat.toFixed(6), lon: +vg.lon.toFixed(6), acc: Math.round(vg.acc) } : { why: vmo.gps === 'optional' ? 'Optional, not taken' : vd._nogps || NOGPS[1] } };
      S.done[vkey] = true;
      if (vblk.pid === 'must') { var vmm = musts().filter(function (x) { return x.id === vblk.mid; })[0], vmu = vmm.per === 'territory' ? vperson : vmm.per === 'zone' ? DATA.byId[vperson.zoneId] : DATA.byId[vperson.areaId], vcur = mustState(vmm, vmu); S.mustSt[mustKey(vmm, vmu)] = { day: vcur.day, done: true }; } S.vForm = null; delete S.vDraft[vkey]; delete S.vGps[vkey];
      toast('Visit report saved. The task is done.'); return render();
    }
    if (act === 'supOpen') { S.supForm = b.dataset.k; return render(); }
    if (act === 'supCancel') { S.supForm = null; return render(); }
    if (act === 'supSend') {
      var sk = b.dataset.k, parts = sk.split('|'), person = DATA.byId[parts[0]], di = +parts[3], zn = DATA.byId[person.zoneId];
      var rowP = comp(S.region).byTA[person.id] || comp(S.region).byDA[person.id], plP = peekPlan(person.id), dP = (plP ? effDays(plP, rowP) : rowP.plan.days).filter(function (x) { return x.i === di; })[0];
      var blk = dP ? dP.blocks.filter(function (bb, n) { return taskKey(person.id, di, bb, n) === sk; })[0] : null;
      S.uid++; var sid = 's' + Date.now().toString(36) + S.uid;
      S.support[sid] = { id: sid, task: sk, personId: person.id, zoneId: zn.id, region: S.region, title: blk ? blk.title : 'Task', taskText: blk ? blk.text : '', reason: $('supReason').value, note: ($('supNote').value || '').trim(),
        owner: 'ZS ' + zn.zs, review: DAYS_LONG[Math.min(5, di + 1)], status: 'open', updates: [], resolution: '' };
      S.supForm = null; toast('Sent to ' + zn.zs + '. It stays open until it is resolved.'); return render();
    }
    if (act === 'supUpdate' || act === 'supResolve') {
      var sx = S.support[b.dataset.id], txt = ($('supUpd' + b.dataset.id).value || '').trim();
      if (!txt) { toast(act === 'supResolve' ? 'Say how it was resolved, so the request has a record.' : 'Write the update first.'); return; }
      var who0 = S.role === 'zs' ? 'ZS' : S.role === 'ac' ? 'AC' : 'RM';
      if (act === 'supUpdate') { sx.updates.push(who0 + ': ' + txt); toast('Update added.'); } else { sx.status = 'resolved'; sx.resolution = txt; toast('Resolved.'); }
      return render();
    }
    if (act === 'resetAsk') { S.confirmReset = true; return render(); }
    if (act === 'resetNo') { S.confirmReset = false; return render(); }
    if (act === 'resetYes') {
      S.confirmReset = false; S.goals = WP.defaultGoals(); DATA.regions.forEach(function (r) { S.prios[r.id] = WP.defaultPriorities(r.id); S.dprios[r.id] = WP.defaultDukaPriorities(r.id); });
      S.wkPrios = {}; S.wkDprios = {}; S.wkPub = {}; S.acc = {}; S.plans = {}; S.musts = {}; S.wkMusts = {}; S.mustSt = {}; S.splits = {}; S.splitBy = {}; S.visits = {}; S.vcfg = {}; S.done = {}; S.edit = false; toast('Cleared. Everyone now sees the sample data.'); return render();
    }
    if (act === 'pickWeek') { leaveEdit(); S.wk = +b.dataset.wk; S.tab = 'priorities'; return render(); }
    if (act === 'wkStart' || act === 'wkStartDefault') {
      var pf = prevSets(S.wk), kk = wkKey();
      S.wkPrios[kk] = act === 'wkStart' ? JSON.parse(JSON.stringify(pf[0])) : WP.defaultPriorities(S.region);
      S.wkDprios[kk] = act === 'wkStart' ? JSON.parse(JSON.stringify(pf[1])) : WP.defaultDukaPriorities(S.region);
      S.wkMusts[kk] = act === 'wkStart' ? JSON.parse(JSON.stringify(prevMusts(S.wk))) : WP.defaultMusts();
      toast('Draft started for the week of ' + wkLabel(S.wk) + '. It is not visible to the team yet.'); return render();
    }
    if (act === 'unpublish') { S.wkPub[wkKey()] = false; toast('Unpublished. The team no longer sees the week of ' + wkLabel(S.wk) + '.'); return render(); }
    if (act === 'goPriosWk') { S.tab = 'priorities'; return render(); }
    if (act === 'publish') {
      var pk = wkKey(), pc = publishCheck();
      if (pc.block.length) { toast(pc.block[0] + ' Publishing is blocked.'); return render(); }
      if (pc.needExc.length && !(S.wkExc[pk] || '').trim()) { toast('This week does not fit. Record why you are publishing anyway first.'); return render(); }
      var old = S.wkPubSnap[pk], v = old ? old.v + 1 : 1, stamp = new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      S.wkPubSnap[pk] = { v: v, sig: setsSig(), ta: JSON.parse(JSON.stringify(prios())), duka: JSON.parse(JSON.stringify(dpriosWk())), exc: (S.wkExc[pk] || '').trim(),
        log: (old && old.log || []).concat(['v' + v + ' published ' + stamp + (pc.needExc.length ? ' with an exception' : '')]) };
      S.wkPub[pk] = true; toast((v > 1 ? 'Republished' : 'Published') + ' the week of ' + wkLabel(S.wk) + (v > 1 ? ' as version ' + v + '.' : ' to ACs, ZSs, TAs and Duka Assistants.')); return render();
    }
    if (act === 'tuset') { S.tu = b.dataset.id || null; if (S.tu && DATA.byId[S.tu] && !DATA.byId[S.tu].zones && !DATA.byId[S.tu].tas) S.zone = DATA.byId[S.tu].zoneId; return render(); }
    if (act === 'tlevel') { S.tlevel = b.dataset.id; return render(); }
    if (act === 'role') {
      leaveEdit(); var nr = b.dataset.id, zz = S.zone && DATA.byId[S.zone];
      if (nr === 'ac' && zz) S.sArea = zz.areaId;
      if (nr === 'zs' && zz) S.sZone = zz.id;
      if (nr === 'ta' && S.ta && DATA.byId[S.ta] && !DATA.byId[S.ta].role) S.sTa = S.ta;
      S.role = nr; S.accEdit = null; S.tu = null; S.rvArea = null; S.rvZone = null; S.level = 'region'; S.rlevel = null; S.tlevel = null; S.zone = null; S.ta = null; S.open = {};
      return render();
    }
    if (/^acc/.test(act)) ACC_SET = b.dataset.set || 'ta';
    var au = S.accRole === 'ac' ? S.accArea : S.zone, ac0 = null, ek = eKey(au);
    if (act === 'accAccept') { ac0 = getAcc(au); ac0.status = 'active'; ac0.weights = null; ac0.draft = null; ac0.proposed = null; ac0.reason = ''; ac0.comment = ''; ac0.log.push('Accepted as set'); S.accEdit = null; S.accErr[ek] = ''; toast('Accepted the ' + (ACC_SET === 'duka' ? 'duka' : 'TA') + ' priorities as the RM set them.'); return render(); }
    if (act === 'accEdit' || act === 'accWithdraw') {
      ac0 = getAcc(au);
      if (act === 'accWithdraw') { ac0.status = 'proposed'; ac0.log.push('Withdrawn'); }
      ac0.draft = (ac0.proposed && (act === 'accWithdraw' || ac0.status === 'returned') ? ac0.proposed : ac0.weights || accList().map(function (p) { return p.weight; })).slice();
      S.accEdit = ek; S.accErr[ek] = ''; return render();
    }
    if (act === 'accCancel') { ac0 = getAcc(au); ac0.draft = null; S.accEdit = null; S.accErr[ek] = ''; return render(); }
    if (act === 'accReset') { ac0 = getAcc(au); ac0.draft = accList().map(function (p) { return p.weight; }); return render(); }
    if (act === 'accSend') {
      ac0 = getAcc(au); var rmw = accList().map(function (p) { return p.weight; }), dr = ac0.draft || rmw, totw = sum(dr, function (x) { return x; });
      var tooFar = dr.some(function (x, i) { return Math.abs(x - rmw[i]) > 20; });
      var ap0 = approverOf(DATA.byId[au]);
      if (totw !== 100) S.accErr[ek] = 'The weights total ' + totw + '%. They must total 100.';
      else if (tooFar) S.accErr[ek] = 'A weight can move by at most 20 points from the RM’s.';
      else if (dr.join() === rmw.join()) S.accErr[ek] = 'The weights are the same as the RM’s. Accept them as set instead.';
      else if (!(ac0.reason || '').trim()) S.accErr[ek] = 'Say why you are changing the weights. ' + ap0.who + ' needs it to decide.';
      else { ac0.proposed = dr.slice(); ac0.status = 'pending'; ac0.comment = ''; ac0.draft = null; ac0.log.push('Sent to ' + ap0.who); S.accEdit = null; S.accErr[ek] = ''; toast('Weight change sent to ' + ap0.who + '.'); }
      return render();
    }
    if (act === 'accApprove' || act === 'accReturn') {
      var uid = b.dataset.id; ac0 = peekAcc(uid); if (!ac0) return;
      var ap1 = approverOf(DATA.byId[uid]);
      if (act === 'accApprove') { ac0.status = 'active'; ac0.weights = ac0.proposed.slice(); ac0.approvedBy = ap1.who; ac0.log.push(ap1.who + ' approved'); S.accErr[eKey(uid)] = ''; toast('Approved the weight change for ' + DATA.byId[uid].name + '.'); }
      else {
        var cm2 = ($('acm' + eKey(uid)).value || '').trim();
        if (!cm2) { S.accErr[eKey(uid)] = 'Add a comment so they know what to change.'; return render(); }
        ac0.status = 'returned'; ac0.comment = cm2; ac0.draftComment = ''; ac0.log.push(ap1.who + ' returned it'); S.accErr[eKey(uid)] = ''; toast('Returned to ' + ownerOf(DATA.byId[uid]) + ' with your comment.');
      }
      return render();
    }
    if (act === 'rprio') { S.rprio = b.dataset.id; return render(); }
    if (act === 'rvopen') { if (b.dataset.lv === 'area') { S.rvArea = b.dataset.id; S.rvZone = null; } else { S.rvZone = b.dataset.id; S.zone = b.dataset.id; } return render(); }
    if (act === 'rvup') { if (b.dataset.to === 'region') { S.rvArea = null; S.rvZone = null; } else S.rvZone = null; return render(); }
    if (act === 'rlevel') { S.rlevel = b.dataset.id; return render(); }
    if (act === 'zone') { S.zone = b.dataset.id; return render(); }
    if (act === 'whatif') { S.whatif = b.dataset.id; return render(); }
    if (act === 'level') { S.level = b.dataset.id; return render(); }
    var ta0 = S.ta, pl = S.plans[planKey(ta0)] || null, r0 = null;
    if (act === 'accept' || act === 'useRecAccept') {
      pl = getPlan(ta0); pl.status = 'active'; pl.days = null; pl.approvedBy = null; pl.snap = null; pl.reason = ''; pl.comment = '';
      pl.prioSig = prioSig(setOf(ta0)); pl.log.push('You accepted the recommended plan'); S.err[ta0] = ''; S.edit = false; toast('Plan accepted. It is now the plan for the rest of the week.'); return render();
    }
    if (act === 'editStart') { startEdit(ta0); return render(); }
    if (act === 'editCancel') { leaveEdit(); S.err[ta0] = ''; return render(); }
    if (act === 'useRec') { pl = getPlan(ta0); pl.days = null; pl.reason = ''; pl.snap = null; if (pl.status !== 'proposed') { pl.status = 'proposed'; } pl.log.push('You went back to the recommended plan'); S.edit = false; S.err[ta0] = ''; return render(); }
    if (act === 'withdraw') { pl = getPlan(ta0); pl.status = 'proposed'; pl.log.push('You withdrew the plan'); startEdit(ta0); return render(); }
    if (act === 'send') {
      pl = getPlan(ta0); r0 = rowOf(ta0);
      if (!pl.days || daysSig(pl.days) === daysSig(r0.plan.days)) S.err[ta0] = 'Nothing has changed from the recommended plan. Change a block first, or accept the plan as it is.';
      else if (!(pl.reason || '').trim()) S.err[ta0] = 'Say why you are changing the plan. ' + r0.zone.zs + ' needs it to decide.';
      else { pl.prioSig = prioSig(setOf(ta0)); pl.status = 'pending'; pl.comment = ''; pl.snap = null; pl.log.push('You sent it to ' + r0.zone.zs); S.edit = false; S.err[ta0] = ''; toast('Sent to ' + r0.zone.zs + ' for approval.'); }
      return render();
    }
    if (act === 'bminus' || act === 'bplus' || act === 'bremove') {
      pl = getPlan(ta0); if (!pl.days) return;
      var fb = findBlock(pl, b.dataset.b); if (!fb) return;
      if (act === 'bremove') fb.day.blocks.splice(fb.j, 1);
      else {
        var nh = fb.block.hours + (act === 'bplus' ? 0.25 : -0.25);
        if (nh < 0.25 || (act === 'bplus' && dayHours(fb.day) + 0.25 > fb.day.cap + 1e-9)) return;
        fb.block.edited = true;
        if (!fb.block.metric) fb.block.hours = nh;
        if (fb.block.metric) { var mm = M[fb.block.metric]; if (fb.block.pace == null) fb.block.pace = fb.block.units > 1e-9 ? fb.block.hours / fb.block.units : null;
          fb.block.hours = nh; fb.block.units = fb.block.pace ? (mm.unit === 'KES' ? nh / fb.block.pace : Math.round(nh / fb.block.pace)) : 0; fb.block.text = WP.blockText(DATA.byId[ta0], pById(fb.block.pid, setOf(ta0)), fb.block.units, fb.block.k || 0, rowOf(ta0).calcs[fb.block.pid]); }
      }
      S.err[ta0] = ''; return render();
    }
    if (act === 'addBlock') {
      pl = getPlan(ta0); if (!pl.days) return;
      var apid = $('addPid').value, aday = +$('addDay').value, ap = pById(apid, setOf(ta0)), dd = pl.days.filter(function (x) { return x.i === aday; })[0];
      if (!dd) return;
      if (dayHours(dd) + 0.5 > dd.cap + 1e-9) { S.err[ta0] = dd.label + ' is full. Remove or shorten something there first.'; return render(); }
      S.uid++;
      dd.blocks.push({ bid: 'b' + S.uid, pid: apid, title: ap.title, metric: ap.metric, hours: 0.5, units: 0, text: 'Your own addition: extra time on ' + ap.title + '.', reasons: [DATA.byId[ta0].role === 'DA' ? 'Added by the Duka Assistant' : 'Added by the TA'], part: 'Added', overdue: false, added: true, edited: false, rec: 0 });
      S.err[ta0] = ''; return render();
    }
    if (act === 'approve' || act === 'return') {
      var tid = b.dataset.id; pl = peekPlan(tid); if (!pl) return;
      var zsn = DATA.byId[DATA.byId[tid].zoneId].zs;
      if (act === 'approve') { var acm = ($('cm' + tid) && $('cm' + tid).value || '').trim(); pl.status = 'active'; pl.approvedBy = zsn; pl.approveComment = acm; pl.log.push(zsn + ' approved it' + (acm ? ': “' + acm + '”' : '')); S.err[tid] = ''; toast('Approved ' + DATA.byId[tid].name + '’s plan.'); }
      else {
        var cm = ($('cm' + tid).value || '').trim();
        if (!cm) { S.err[tid] = 'Add a comment so the TA knows what to change.'; return render(); }
        pl.status = 'returned'; pl.comment = cm; pl.draftComment = ''; pl.log.push(zsn + ' returned it'); S.err[tid] = ''; toast('Returned to ' + DATA.byId[tid].name + ' with your comment.');
      }
      return render();
    }
    var l = prios();
    if (act === 'remove') { l.splice(+b.dataset.i, 1); return render(); }
    if (act === 'balance') {
      var tot = sum(l, function (p) { return p.weight; });
      if (tot === 0) l.forEach(function (p) { p.weight = Math.round(100 / l.length); });
      else l.forEach(function (p) { p.weight = Math.round(p.weight / tot * 100); });
      var diff = 100 - sum(l, function (p) { return p.weight; }); l[0].weight += diff;
      return render();
    }
    if (act === 'splitReset' || act === 'splitFit') {
      var sk = b.dataset.k.split('|'), sr = S.splits[S.region] || {}, cur0 = sr[sk[0]] && sr[sk[0]][sk[1]];
      if (act === 'splitReset') { if (sr[sk[0]]) delete sr[sk[0]][sk[1]]; delete S.splitBy[S.region + '|' + sk[0] + '|' + sk[1]]; toast('Back to the split from the data.'); return render(); }
      var pp0 = pById(sk[0]), tot0 = comp(S.region).splits[sk[0]].units[sk[1]].amount, s0 = sum(Object.keys(cur0 || {}), function (k) { return +cur0[k] || 0; });
      if (cur0 && s0 > 0) Object.keys(cur0).forEach(function (k) { var v = cur0[k] * tot0 / s0; cur0[k] = M[pp0.metric].unit === 'KES' ? Math.round(v / 1000) * 1000 : Math.round(v); });
      toast('The parts now add up to ' + amt(pp0.metric, tot0) + '.'); return render();
    }
    if (act === 'toMust') {
      var tp0 = l[+b.dataset.i]; if (!tp0) return;
      mustsWk().push({ id: 'm' + (++S.uid), title: tp0.title, lead: 'ZS', with: ['TA'], per: 'territory', deadline: tp0.deadline, hours: 1.5, pillar: WP.pillarOfP(tp0), text: tp0.text, how: tp0.how || [] });
      l.splice(+b.dataset.i, 1);
      toast('“' + tp0.title + '” is now a must-do. Balance the weights of the rest to 100.'); return render();
    }
    if (act === 'add') {
      var k = $('addMetric').value; S.uid++;
      l.push({ id: 'n' + S.uid, metric: k, pillar: addPil(), title: M[k].label, text: 'New priority for the week.', target: defaultTarget(k), deadline: 4, weight: 0, norm: 0, aud: {}, days: M[k].kind === 'rule' ? 30 : undefined });
      return render();
    }
    if (act === 'reset') { S.prios[S.region] = WP.defaultPriorities(S.region); S.prio = null; return render(); }
  }

  function onInput(e) {
    if (e.target.dataset.vqe && /\|label$/.test(e.target.dataset.vqe)) { var vi = e.target.dataset.vqe.split('|'), vq0 = vcfg()[vi[0]].qs[+vi[1]]; if (vq0 && e.target.value.trim()) vq0[1] = e.target.value; return; }
    if (e.target.dataset.vq) { var vq = e.target.dataset.vq, cut = vq.lastIndexOf('|'), vkk = vq.slice(0, cut); (S.vDraft[vkk] = S.vDraft[vkk] || {})[vq.slice(cut + 1)] = e.target.value; return; }
    if (e.target.dataset.gf === 'title') { var gi = S.goals.list[+e.target.dataset.gi]; if (gi) gi.title = e.target.value; return; }
    if (e.target.dataset.gf) return;
    var hw = e.target.dataset.how || e.target.dataset.mhow;
    if (hw && e.target.dataset.hf) { var hp2 = hw.split('|'), hlist = (e.target.dataset.how ? prios() : mustsWk())[+hp2[0]]; if (hlist && hlist.how && hlist.how[+hp2[1]]) hlist.how[+hp2[1]][e.target.dataset.hf] = e.target.value; return; }
    if (e.target.dataset.mf === 'title' || e.target.dataset.mf === 'text') { var mi = mustsWk()[+e.target.dataset.mi]; if (mi) mi[e.target.dataset.mf] = e.target.value; return; }
    if (e.target.dataset.mf) return; // selects, checkboxes and hours are handled on change
    if (e.target.id === 'sumNote') { S.sumNote = e.target.value; return; }
    if (e.target.id === 'excNote') { S.wkExc[wkKey()] = e.target.value; var pb0 = document.querySelector('#pubBanner [data-act=publish]'); if (pb0) pb0.disabled = !!(publishCheck().block.length || !e.target.value.trim()); return; }
    if (e.target.id === 'accReason') { var unitR = S.accRole === 'ac' ? S.accArea : S.zone; withSet(e.target.dataset.set || 'ta', function () { getAcc(unitR).reason = e.target.value; }); return; }
    if (e.target.dataset.acm) { withSet(e.target.dataset.set || 'ta', function () { var pa = peekAcc(e.target.dataset.acm); if (pa) pa.draftComment = e.target.value; }); return; }
    if (e.target.dataset.aw !== undefined) return;
    if (e.target.id === 'planReason') { getPlan(S.ta).reason = e.target.value; return; }
    if (e.target.dataset.cm) { var pc = peekPlan(e.target.dataset.cm); if (pc) pc.draftComment = e.target.value; return; }
    var f = e.target.dataset.f; if (!f) return;
    var i = +e.target.dataset.i, p = prios()[i], v = e.target.value;
    if (f === 'title' || f === 'text') p[f] = v;
    else if (f === 'metric' || f === 'pillar' || f === 'mode' || f === 'norm' || f === 'visit' || f === 'level' || f === 'weeks' || f === 'wkNo' || f === 'type') return; // handled on change
    else p[f] = Math.max(0, Number(v) || 0);
    if (f === 'deadline') return;
    refreshLive();
  }
  function onChange(e) {
    var t = e.target;
    if (t.dataset.vc) { var vc = t.dataset.vc.split('|'); S.vcfgOpen = true; vcfg()[vc[0]][vc[1]] = t.value; toast(vkLabel(vc[0]) + ': ' + (vc[1] === 'mode' ? 'report ' + MODE_WORD[t.value].toLowerCase() : 'GPS ' + GPS_WORD[t.value].toLowerCase()) + '.'); return render(); }
    if (t.dataset.vqe) {
      var ve = t.dataset.vqe.split('|'), vqq = vcfg()[ve[0]].qs[+ve[1]]; if (!vqq) return; S.vcfgOpen = true;
      if (ve[2] === 'type') vqq[2] = t.value === 'choice' ? ['Option 1', 'Option 2'] : t.value;
      else if (ve[2] === 'req') vqq[3] = t.checked;
      else if (ve[2] === 'opts') { var ol = t.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean); vqq[2] = ol.length ? ol : ['Option 1']; }
      else if (ve[2] === 'label') vqq[1] = t.value.trim() || vqq[1];
      return render();
    }
    if (t.id === 'goalPer') { S.goals.period = t.value; return render(); }
    if (t.dataset.gf && t.dataset.gf !== 'title') {
      var g = S.goals.list[+t.dataset.gi]; if (!g) return;
      var gf = t.dataset.gf;
      if (gf === 'pillar') g.pillar = t.value;
      else if (gf === 'metric') { g.metric = t.value; g.pillar = WP.pillarOf(t.value); g.title = M[t.value].label; g.mode = 'num'; g.target = goalDefault(t.value); }
      else if (gf === 'mode') { g.mode = t.value; g.target = t.value === 'pct' ? 90 : goalDefault(g.metric); }
      else if (gf === 'target') g.target = Math.max(0, Number(t.value) || 0);
      else if (gf === 'weight') g.weight = Math.max(0, Math.min(100, Math.round(Number(t.value) || 0)));
      return render();
    }
    if (t.id === 'sumP') { S.sumP = t.value; return render(); }
    if (t.id === 'sumNote') { S.sumNote = t.value; return render(); }
    if (t.dataset.mday) {
      var pk = t.dataset.mday.split('|'), mm0 = musts().filter(function (x) { return x.id === pk[1]; })[0], c0 = mustState(mm0, DATA.byId[pk[2]]);
      S.mustSt[t.dataset.mday] = { day: t.value === '' ? null : +t.value, done: t.value === '' ? false : c0.done };
      toast(t.value === '' ? 'Day cleared.' : 'Set for ' + DAYS_LONG[+t.value] + '. It is in the TA\u2019s plan for that day.'); return render();
    }
    if (t.dataset.mf && t.dataset.mf !== 'title' && t.dataset.mf !== 'text') {
      var mx = mustsWk()[+t.dataset.mi]; if (!mx) return;
      var mf = t.dataset.mf;
      if (mf === 'lead') { var old = mx.lead; mx.lead = t.value; mx.with = (mx.with || []).filter(function (r) { return r !== t.value; }); if (old !== t.value && mx.with.indexOf(old) < 0) mx.with.push(old); mx.with.sort(function (a, b) { return ['AC', 'ZS', 'TA'].indexOf(a) - ['AC', 'ZS', 'TA'].indexOf(b); }); if (PER_OK[mx.lead].indexOf(mx.per) < 0) mx.per = 'territory'; }
      else if (mf === 'with') { mx.with = (mx.with || []).filter(function (r) { return r !== t.dataset.mr; }); if (t.checked) mx.with.push(t.dataset.mr); mx.with.sort(function (a, b) { return ['AC', 'ZS', 'TA'].indexOf(a) - ['AC', 'ZS', 'TA'].indexOf(b); }); }
      else if (mf === 'per') mx.per = t.value;
      else if (mf === 'visit') { if (t.value) mx.visit = t.value; else delete mx.visit; }
      else if (mf === 'deadline') mx.deadline = +t.value;
      else if (mf === 'hours') mx.hours = Math.max(0.5, Math.min(8, Math.round((+t.value || 1) * 2) / 2));
      if (mf === 'lead' || mf === 'per') mx.seed = false; // the sample states no longer match
      return render();
    }
    if (t.id === 'engZone') { S.engZone = t.value; return render(); }
    if (t.id === 'calOf') { S.calOf.mkc = t.value; return render(); }
    if (t.id === 'lrnMethod') { LRN.method = t.value; return render(); }
    if (t.id === 'lrnPct') { var lp = parseFloat(t.value); if (!isNaN(lp)) LRN.pct = Math.max(50, Math.min(200, lp)); return render(); }
    if (t.id === 'engW' || t.id === 'engT') {
      var ep = S.prio && pById(S.prio).id === S.prio ? S.prio : prios()[0].id, cur = S.eng && S.eng.pid === ep && S.eng.reg === S.region ? S.eng : { pid: ep, reg: S.region, wk: S.wk, w: null, t: null };
      var val = parseFloat(t.value); if (isNaN(val)) return;
      if (t.id === 'engW') cur.w = val; else cur.t = val;
      S.eng = cur; return render();
    }
    if (t.dataset.df) {
      var dp = dpriosWk()[+t.dataset.di], df = t.dataset.df;
      if (df === 'pillar') dp.pillar = t.value;
      else if (df === 'mode') { dp.mode = t.value; dp.target = modeTarget(dp.metric, dp.mode); }
      else if (df === 'metric') { delete dp.mode; if (dp.title === M[dp.metric].label) dp.title = M[t.value].label; if (WP.pillarOfP(dp) === WP.pillarOf(dp.metric)) dp.pillar = WP.pillarOf(t.value); dp.metric = t.value; dp.target = defaultTarget(t.value); }
      else if (df === 'title') dp.title = t.value || M[dp.metric].label;
      else dp[df] = Math.max(0, Math.round(Number(t.value) || 0));
      return render();
    }
    if (t.dataset.move) {
      var pl2 = getPlan(S.ta), fb2 = pl2.days ? findBlock(pl2, t.dataset.move) : null, to = t.value === '' ? null : +t.value;
      if (!fb2 || to === null) return render();
      var td = pl2.days.filter(function (x) { return x.i === to; })[0];
      if (dayHours(td) + fb2.block.hours > td.cap + 1e-9) { S.err[S.ta] = td.label + ' does not have ' + fmtH(fb2.block.hours) + ' h free. Shorten something there first.'; return render(); }
      fb2.day.blocks.splice(fb2.j, 1); fb2.block.edited = true; td.blocks.push(fb2.block); S.err[S.ta] = ''; return render();
    }
    if (t.dataset.aw !== undefined) { ACC_SET = t.dataset.set || 'ta'; var unitW = S.accRole === 'ac' ? S.accArea : S.zone, aw = getAcc(unitW); if (aw.draft) { aw.draft[+t.dataset.aw] = Math.max(0, Math.round(Number(t.value) || 0)); } return render(); }
    if (t.id === 'daySel') { leaveEdit(); S.day = +t.value; return render(); }
    if (t.id === 'moveMinIn') { S.fixOpen = true; S.moveMin[S.region] = Math.max(0, Math.min(120, Math.round(+t.value || 0))); return render(); }
    if (t.id === 'fixedHrsIn') { S.fixOpen = true; S.fixedHrs[S.region] = Math.max(0, Math.min(30, Math.round(+t.value || 0))); return render(); }
    if (t.id === 'roleSel') {
      leaveEdit(); var cu = curUnit(); S.role = t.value; S.at = null; S.accEdit = null; S.tu = null; S.rvArea = null; S.rvZone = null; S.level = 'region'; S.rlevel = null; S.tlevel = null; S.open = {};
      if (cu.zoneId) { S.sZone = cu.zoneId; S.sArea = cu.areaId; if (cu.role === 'DA') S.sDa = cu.id; else S.sTa = cu.id; } else if (cu.tas) { S.sZone = cu.id; S.sArea = cu.areaId; } else if (cu.zones) S.sArea = cu.id;
      S.zone = null; S.ta = null; S.tab = 'home'; return render();
    }
    if (t.id === 'whoSel') {
      if (S.role === 'dir') return;
      leaveEdit(); var wu = DATA.byId[t.value]; S.region = wu.areas ? wu.id : wu.regionId; S.at = null; S.zone = null; S.ta = null; S.prio = null; S.accEdit = null; S.tu = null; S.rvArea = null; S.rvZone = null;
      if (S.role === 'ac') S.sArea = wu.id; else if (S.role === 'zs') S.sZone = wu.id; else if (S.role === 'ta') S.sTa = wu.id; else if (S.role === 'da') S.sDa = wu.id;
      return render();
    }
    if (t.id === 'wkSel') { leaveEdit(); S.wk = +t.value; if (S.wk !== 1 && S.tab !== 'data' && S.tab !== 'home') S.tab = 'priorities'; return render(); }
    if (t.id === 'zoneSel') S.accEdit = null;
    if (t.id === 'regSel' || t.id === 'zoneSel' || t.id === 'taSel') leaveEdit();
    if (t.id === 'regSel') { S.rvArea = null; S.rvZone = null; S.tu = null; S.accArea = null; S.accEdit = null; S.sArea = null; S.sZone = null; S.sTa = null; }
    if (t.id === 'unitSel') { leaveEdit(); if (S.role === 'ac') S.sArea = t.value; else if (S.role === 'ta') S.sTa = t.value; else S.sZone = t.value; S.accEdit = null; S.tu = null; S.rvArea = null; S.rvZone = null; S.zone = null; S.ta = null; return render(); }
    if (t.id === 'regSel') { S.region = t.value; S.zone = null; S.ta = null; S.prio = null; return render(); }
    if (t.id === 'addPillar') { S.addPillar = t.value; return render(); }
    if (t.dataset.split) {
      var spk = t.dataset.split.split('|'), pid0 = spk[0], uid0 = spk[1], u0 = DATA.byId[uid0], res0 = comp(S.region), sp0 = res0.splits[pid0];
      var reg0 = S.splits[S.region] = S.splits[S.region] || {}, pm = reg0[pid0] = reg0[pid0] || {};
      if (!pm[uid0]) { pm[uid0] = {}; WP.kidsOf(u0).forEach(function (k) { pm[uid0][k.id] = sp0.units[k.id] ? Math.round(sp0.units[k.id].amount) : 0; }); }
      pm[uid0][spk[2]] = Math.max(0, +t.value || 0);
      S.splitBy[S.region + '|' + pid0 + '|' + uid0] = { by: personOf(u0).replace(/^(RM|AC|ZS) /, '$1 '), day: S.day };
      toast('Split saved for ' + unitName(u0) + '. Plans below follow it.'); return render();
    }
    if (t.id === 'zoneSel') { S.zone = t.value; return render(); }
    if (t.id === 'taSel') { S.ta = t.value; S.zone = DATA.byId[t.value].zoneId; return render(); }
    var f = t.dataset.f; if (!f) return;
    var p = prios()[+t.dataset.i];
    if (f === 'pillar') { p.pillar = t.value; return render(); }
    if (f === 'metric') {
      if (WP.pillarOfP(p) === WP.pillarOf(p.metric)) p.pillar = WP.pillarOf(t.value);
      p.metric = t.value; delete p.mode; p.target = defaultTarget(t.value); if (!wholeUnit(p)) p.norm = 0; if (M[t.value].kind === 'rule') p.days = p.days || 30;
      if (p.title === 'New priority' || Object.keys(M).some(function (k) { return M[k].label === p.title; })) p.title = M[t.value].label;
      return render();
    }
    if (f === 'deadline') { p.deadline = +t.value; }
    if (f === 'mode') { p.mode = t.value; p.target = modeTarget(p.metric, p.mode); return render(); }
    if (f === 'level') { p.level = t.value; if (t.value !== 'ta' && WP.modeOf(p) === 'num' && p.target < 50 && M[p.metric].unit !== 'KES') p.target = p.target * (t.value === 'zone' ? 3 : t.value === 'area' ? 15 : 120); return render(); }
    if (f === 'weeks') { p.weeks = +t.value; if (WP.wkNoOf(p) > p.weeks) p.wkNo = p.weeks; return render(); }
    if (f === 'wkNo') { p.wkNo = +t.value; return render(); }
    if (f === 'type') { p.type = t.value; return render(); }
    if (f === 'norm') { p.norm = +t.value; return render(); }
    if (f === 'visit') { if (t.value) p.visit = t.value; else delete p.visit; toast(t.value ? 'Visit report ' + MODE_WORD[t.value].toLowerCase() + ' for this priority.' : 'This priority follows the region setting.'); return render(); }
    refreshLive();
    // other tabs read the model fresh on the next render
  }

  function init() {
    shell();
    var h = (location.hash || '').replace('#', '');
    if (VIEWS[h]) S.tab = h;
    document.addEventListener('click', function (e) { document.querySelectorAll('details.more[open]').forEach(function (d) { if (!d.contains(e.target)) d.removeAttribute('open'); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') document.querySelectorAll('details.more[open]').forEach(function (d) { d.removeAttribute('open'); d.querySelector('summary').focus(); }); });
    document.addEventListener('click', function (e) { onClick(e); scheduleSave(); });
    document.addEventListener('input', function (e) { onInput(e); scheduleSave(); });
    document.addEventListener('change', function (e) { onChange(e); scheduleSave(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTabs); // labels change width once the web fonts load
    var fitT = null; window.addEventListener('resize', function () { cancelAnimationFrame(fitT); fitT = requestAnimationFrame(fitTabs); });
    window.addEventListener('hashchange', function () { var x = (location.hash || '').replace('#', ''); if (VIEWS[x] && x !== S.tab) { S.tab = x; render(); } });
    render();
    connectSave();
    lrnInit();
    calInit();
  }
  window.__WP = { S: S, DATA: DATA, render: render, setTab: setTab };
  init();
})();
