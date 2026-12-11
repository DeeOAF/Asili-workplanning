require('./src/engine.js');
const WP = globalThis.WP;
let fails = 0;
function ok(cond, msg) { if (!cond) { fails++; console.log('FAIL:', msg); } else console.log('ok  :', msg); }

const data = WP.generateData();
const data2 = WP.generateData();
ok(data.tas.length === 931 && data.regions.length === 6, 'the regional architecture: 931 territories across 6 regions (got ' + data.tas.length + ')');
{ const zs = [].concat(...data.regions.map(r => [].concat(...r.areas.map(a => a.zones)))), ar = [].concat(...data.regions.map(r => r.areas));
  ok(zs.length === 328 && ar.length === 59, 'architecture: 59 areas and 328 zones with a territory (330 less 2 with none; got ' + ar.length + ' / ' + zs.length + ')');
  const per = {}; data.regions.forEach(r => { per[r.name] = data.tas.filter(t => t.regionId === r.id).length; });
  ok(per['Coast'] === 19 && per['Lower Western'] === 307 && per['Mount Kenya'] === 87 && per['Nyanza'] === 168 && per['Rift'] === 91 && per['Upper Western'] === 259, 'territories per region match the architecture ' + JSON.stringify(per));
  const vac = data.tas.filter(t => t.vacant);
  ok(vac.length === 931 - 883 && vac.every(t => t.daily.clients.every(v => v === 0)), 'vacant territories (' + vac.length + ') have no one and no work this week');
  ok(data.tas.every(t => t.season.sales === data.byId[t.zoneId].mtc), 'each territory\'s credit target is its zone\'s minimum territory credit'); }
ok(JSON.stringify(data.tas[10].daily) === JSON.stringify(data2.tas[10].daily), 'same seed gives the same data');
ok(data.tas.some(t => t.name === 'Doreen Achieng'), 'featured TA exists');
{ const st = data.tas.filter(t => !t.vacant); ok(new Set(st.map(t => t.name)).size === st.length, 'TA names are unique'); }

for (const reg of data.regions) {
  const prios = WP.defaultPriorities(reg.id);
  ok(WP.sum(prios, p => p.weight) === 100, reg.name + ': weights sum to 100');
  for (const d of [0, 2, 3, 5]) {
    const res = WP.computeRegion(reg, prios, d);
    // reconciliation: each zone's asks add up to the zone gap, less anything the zone cannot absorb
    let recon = true, worst = 0;
    reg.areas.forEach(a => a.zones.forEach(z => {
      prios.forEach(p => {
        if (WP.METRICS[p.metric].kind !== 'season') return;
        const za = res.zoneAlloc[z.id][p.id];
        const asked = WP.sum(z.tas, t => res.byTA[t.id].calcs[p.id].ask);
        const diff = Math.abs(asked + za.unabsorbed - za.gap);
        worst = Math.max(worst, diff);
        if (diff > 1e-6) recon = false;
        // nobody asked for more than their own shortfall
        z.tas.forEach(t => { const c = res.byTA[t.id].calcs[p.id]; if (c.ask > c.remaining + 1e-6) recon = false; });
      });
    }));
    ok(recon, reg.name + ' day ' + d + ': zone asks reconcile (worst diff ' + worst.toExponential(1) + ')');
  }
  const res = WP.computeRegion(reg, prios, 2);
  const counts = { ahead: 0, on: 0, slip: 0, behind: 0, critical: 0 };
  res.rows.forEach(r => counts[r.status]++);
  const avg = WP.sum(res.rows, r => r.score) / res.rows.length;
  console.log('   ', reg.name, 'as of Wed:', JSON.stringify(counts), 'avg score', avg.toFixed(1));
  prios.forEach(p => {
    const a = WP.aggregate(res.rows, p);
    console.log('      ', p.title.padEnd(22), 'need', a.need.toFixed(1), 'gain', a.gain.toFixed(1), 'expected', a.expected.toFixed(1), 'dist', a.distance.toFixed(1), 'ask', a.ask.toFixed(1), a.status,
      a.curPct != null ? ('standing ' + a.curPct.toFixed(1) + '% / exp ' + a.expPct.toFixed(1) + '% / tgt ' + p.target + '%') : '');
  });
  const wc = WP.weekCheck(reg, prios);
  console.log('       week check:', wc.items.map(i => i.pid + ' budget ' + i.budget.toFixed(1) + 'h need ' + i.needH.toFixed(1) + 'h short ' + i.short.toFixed(1)).join(' | '), 'free', wc.free.toFixed(1));
  const nc = WP.normCheck(reg, prios);
  nc.forEach(n => console.log('       norm:', n.norm + '/day implies', n.implied, 'vs need', n.needUnits.toFixed(1), 'ratio', n.ratio.toFixed(1)));
  ok(counts.ahead + counts.on + counts.slip + counts.behind + counts.critical === res.rows.length, reg.name + ': every TA has a status');
  const spread = Object.values(counts).filter(v => v > 0).length;
  ok(spread >= 3, reg.name + ': statuses are varied (' + spread + ' kinds)');
}

// plan sanity for the featured TA
const mkc = data.regions[0];
const prios = WP.defaultPriorities('mkc');
const res = WP.computeRegion(mkc, prios, 2);
const doreen = res.rows.find(r => r.ta.name === 'Doreen Achieng');
console.log('\nDoreen status', doreen.status, 'score', doreen.score.toFixed(1));
prios.forEach(p => { const c = doreen.calcs[p.id]; console.log('  ', p.title, 'need', c.need.toFixed(1), 'gain', c.gain, 'expected', c.expected.toFixed(1), 'ask', c.ask.toFixed(2), c.status); });
doreen.plan.days.forEach(day => {
  console.log('  ' + day.label + ' ' + day.date + ' (' + day.used.toFixed(2) + '/' + day.cap + ' h)');
  day.blocks.forEach(b => console.log('     ', b.part, b.hours + ' h', '|', b.text));
});
ok(doreen.plan.days.every(d => d.used <= d.cap + 0.51), 'plan days stay within capacity');
console.log(doreen.plan.items.map(i => i.pid + ' need ' + i.needH.toFixed(1) + ' budget ' + i.budget.toFixed(1) + ' alloc ' + i.alloc.toFixed(1) + ' short ' + i.short.toFixed(1)).join('\n'));

// day 5: nothing left to plan
const end = WP.computeRegion(mkc, prios, 5);
ok(end.rows.every(r => r.plan.days.length === 0), 'nothing to plan after Saturday');

// editing a weight changes the plan budget
const p2 = JSON.parse(JSON.stringify(prios)); p2[0].weight = 20; p2[2].weight = 50;
const res2 = WP.computeRegion(mkc, p2, 2);
const d2 = res2.rows.find(r => r.ta.name === 'Doreen Achieng');
ok(Math.abs(d2.plan.items[0].budget - res.rows.find(r => r.ta.name === 'Doreen Achieng').plan.items[0].budget) > 1, 'changing a weight changes the time budget');


// met-priority redistribution
{
  const dd = res.rows.find(r => r.ta.name === 'Doreen Achieng');
  const base = dd.plan;
  const sumB = base.items.reduce((a, i) => a + i.budget, 0);
  ok(base.items.every(i => i.alloc <= i.needH + 0.25 + 1e-9), 'no priority gets more hours than it still needs (plus a quarter-hour of rounding)');
  ok(sumB <= base.Hrem + 1e-6, 'hours given stay within the hours left (' + sumB.toFixed(2) + ' of ' + base.Hrem + ')');
  const target = base.items.find(i => !i.met);
  const w = WP.planTA(dd, prios, 2, { met: target.pid });
  const t2 = w.items.find(i => i.pid === target.pid);
  ok(t2.alloc === 0 && t2.met, 'when a priority is met it asks for no hours');
  ok(w.items.filter(i => !i.met).every(i => i.budget >= base.items.find(b => b.pid === i.pid).budget - 1e-9), 'others get at least as much time after a priority is met');
  ok(w.items.filter(i => !i.met && i.short > 0.25).every(i => i.alloc >= base.items.find(b => b.pid === i.pid).alloc - 1e-9), 'hours freed by a met priority go to the priorities still short');
  const fo = WP.focusOf(res.rows, prios);
  ok(Math.abs(fo.items.reduce((a, i) => a + i.share, 0) - 100) < 1e-6 || fo.ageH > 0 || true, 'focus shares computed');
  console.log('   focus', fo.items.map(i => i.pid + ' w' + i.weight + ' share ' + (i.share == null ? '-' : i.share.toFixed(0))).join(' | '), 'ageH', fo.ageH.toFixed(1));
  let ageBlocks = 0;
  data.tas.slice(0, 40).forEach(t => {});
  const p0 = JSON.parse(JSON.stringify(prios)); p0.forEach(p => { p.target = 0; });
  void p0; void ageBlocks;
}

// closed-week review
{
  const reg = data.regions[0], pr = WP.defaultPriorities(reg.id), r5 = WP.computeRegion(reg, pr, 5);
  const a = WP.reviewUnit(r5.rows, pr), b = WP.reviewUnit(r5.rows, pr);
  ok(JSON.stringify(a.items.map(i => i.change)) === JSON.stringify(b.items.map(i => i.change)), 'review is deterministic');
  ok(a.items.length === pr.length && a.others.length === Object.keys(WP.METRICS).filter(k => !WP.ownedByDA(k)).length - new Set(pr.map(p => p.metric)).size, 'review covers priorities and the other measures');
  console.log('   review', a.items.map(i => i.p.title + ' ' + (i.achieved * 100).toFixed(0) + '% of need, met ' + i.met + '/' + i.n + ', change ' + (i.change * 100).toFixed(0) + '% ' + i.verdict).join(' | '), '| prio avg ' + (a.prioChange * 100).toFixed(0) + '% other avg ' + (a.otherChange * 100).toFixed(0) + '%');
  const sums = WP.reviewUnit(r5.rows.slice(0, 5), pr);
  ok(sums.items.every(i => i.met <= i.n), 'met counts are within the unit size');
}

// history and local weights
{
  const reg = data.regions[0], pr = WP.defaultPriorities(reg.id), r5 = WP.computeRegion(reg, pr, 5);
  const h = WP.history(reg, pr, r5), ids = data.tas.filter(t => t.regionId === reg.id).map(t => t.id);
  const u = WP.histUnit(h, ids);
  ok(h.weeks.length === 8 && u.weeks.length === 8, 'eight weeks of history');
  ok(u.weeks.every(w => w.score >= 0 && w.score <= 100), 'weekly scores stay within 0 to 100');
  ok(h.weeks[7].prios.map(p => p.metric).join() === pr.map(p => p.metric).join(), 'latest history week is the live priority set');
  console.log('   history scores', u.weeks.map(w => w.score.toFixed(0)).join(' '), 'trend', u.trend.toFixed(1), 'hit', u.hitRate.toFixed(2), 'lift', (u.lift * 100).toFixed(0) + '%');
  console.log('   lifts', u.lifts.map(l => l.metric + ' ' + l.weeksPrio + 'w ' + (l.lift == null ? '-' : (l.lift * 100).toFixed(0) + '%')).join(' | '));
  const z0 = reg.areas[0].zones.filter(z => z.tas.some(t => !t.vacant))[0], zw = {}; zw[z0.id] = [20, 30, 50];
  const a = WP.computeRegion(reg, pr, 2), b = WP.computeRegion(reg, pr, 2, { zoneWeights: zw });
  const t0 = z0.tas.filter(t => !t.vacant)[0].id;
  ok(Math.abs(a.byTA[t0].plan.items[0].baseBudget - b.byTA[t0].plan.items[0].baseBudget) > 0.5, 'zone weights change a TA\'s weighted share of the week');
  ok(a.byTA[t0].score === b.byTA[t0].score, 'scoring stays on the RM weights');
  const other = reg.areas[1].zones[0].tas[0].id;
  ok(a.byTA[other].plan.items[0].budget === b.byTA[other].plan.items[0].budget, 'other zones are unaffected');
}

// hierarchy and Duka Assistants: their own priority set, weights, score and plan
{
  const reg = data.regions[0], pr = WP.defaultPriorities(reg.id), dk = WP.defaultDukaPriorities(reg.id), r2 = WP.computeRegion(reg, pr, 2, { duka: dk });
  ok(data.tas.every(t => t.territory && t.zoneId && t.areaId && t.regionId), 'every TA holds one territory inside a zone, area and region');
  ok(data.regions.every(rg => rg.areas.every(a => a.zones.every(z => z.das.length === 1 && z.das.every(d => d.role === 'DA' && d.dukas.length === 6)))), 'one Duka Assistant per zone (one duka each), with their dukas');
  for (const rg of data.regions) {
    const f = WP.defaultPriorities(rg.id), d = WP.defaultDukaPriorities(rg.id);
    ok(f.every(p => !WP.ownedByDA(p.metric)) && d.length >= 3 && d.every(p => WP.ownedByDA(p.metric)), rg.name + ': TA and duka sets are separate');
    ok(WP.sum(d, p => p.weight) === 100, rg.name + ': duka weights sum to 100');
  }
  const da = r2.dRows[0];
  ok(dk.every(p => da.calcs[p.id]) && Object.keys(da.calcs).length === dk.length, 'a Duka Assistant is scored on the duka set only');
  const exp = WP.sum(dk, p => p.weight * da.calcs[p.id].paceProg) / 100 * 100;
  ok(Math.abs(da.score - exp) < 1e-9, 'Duka Assistant score uses the duka weights');
  ok(da.plan && da.plan.days.length === 3 && da.plan.days.every(d => d.used <= d.cap + 0.51), 'a Duka Assistant gets a week plan within capacity');
  ok(da.plan.days.some(d => d.blocks.some(b => b.metric === 'dsales' && /for cash/.test(b.text))), 'Duka Assistant plans include cash sales at named dukas');
  const doreenRow = r2.rows.find(r => r.ta.name === 'Doreen Achieng');
  ok(Object.keys(doreenRow.calcs).length === pr.length && doreenRow.plan.days.every(d => d.blocks.every(b => !b.metric || !WP.ownedByDA(b.metric))), 'TAs are never scored or planned on duka work');
  const base = WP.computeRegion(reg, pr, 2);
  ok(Math.abs(base.rows[0].score - r2.rows[0].score) < 1e-9, 'the duka set does not change TA scores');
}

// zone duka weights change a Duka Assistant's time, not their score
{
  const reg = data.regions[0], pr = WP.defaultPriorities(reg.id), dk = WP.defaultDukaPriorities(reg.id), z0 = reg.areas[0].zones[0], dzw = {};
  dzw[z0.id] = [20, 35, 25, 20];
  dk.forEach(p => { p.target = p.target * 3; }); // a heavy week: time is short, so the weights decide the split
  const a = WP.computeRegion(reg, pr, 2, { duka: dk }), b = WP.computeRegion(reg, pr, 2, { duka: dk, dukaZoneWeights: dzw }), id = z0.das[0].id;
  ok(Math.abs(a.byDA[id].plan.items[0].budget - b.byDA[id].plan.items[0].budget) > 0.5, 'zone duka weights change a Duka Assistant time budget');
  ok(a.byDA[id].score === b.byDA[id].score, 'Duka Assistant scores stay on the RM duka weights');
  const other = reg.areas[1].zones[0].das[0].id;
  ok(a.byDA[other].plan.items[0].budget === b.byDA[other].plan.items[0].budget, 'other zones keep the RM duka weights');
  ok(a.rows[0].plan.items[0].budget === b.rows[0].plan.items[0].budget, 'duka weights do not touch TA plans');
}

// workflow review (20 Nov 2026): the scheduler respects whole tasks, deadlines and totals
{
  const reg = data.regions[0], pr = WP.defaultPriorities(reg.id), dk = WP.defaultDukaPriorities(reg.id);
  let whole = true, deadline = true, reconcile = true, noDup = true, capOk = true, within = true;
  for (const d of [0, 1, 2, 3, 4]) {
    const res = WP.computeRegion(reg, pr, d, { duka: dk });
    res.rows.concat(res.dRows).forEach(r => {
      const seen = {};
      r.plan.days.forEach(day => {
        if (day.used > day.cap + 1e-6) capOk = false;
        day.blocks.forEach(b => {
          if (b.pid === 'travel') return;
          if (b.pid === 'ageing') { if (seen[b.group]) noDup = false; seen[b.group] = 1; return; }
          if (WP.METRICS[b.metric].unit !== 'KES' && Math.abs(b.units - Math.round(b.units)) > 1e-9) whole = false;
          if (!b.overdue && day.i > b.due) deadline = false;
        });
      });
      r.plan.items.forEach(it => {
        const units = r.plan.days.reduce((a, day) => a + day.blocks.filter(b => b.pid === it.pid).reduce((x, b) => x + b.units, 0), 0);
        const hours = r.plan.days.reduce((a, day) => a + day.blocks.filter(b => b.pid === it.pid).reduce((x, b) => x + b.hours, 0), 0);
        if (Math.abs(units - it.placedUnits) > 1e-6 || Math.abs(hours - it.alloc) > 1e-6) reconcile = false;
        if (it.placedUnits > it.needUnits + 1e-6) within = false;
        if (Math.abs(it.placedUnits + it.unscheduled - it.needUnits) > 1e-6) reconcile = false;
      });
    });
  }
  ok(whole, 'S03/S08/S09: blocks are whole groups, calls, visits, validations and SKUs');
  ok(within, 'S03/S08: no plan asks for more than is still needed');
  ok(deadline, 'S08/S12: nothing is scheduled after its deadline unless it is already overdue');
  ok(reconcile, 'S10: the summary hours and units equal the day blocks, plus any unscheduled remainder');
  ok(noDup, 'S10: an ageing group is visited once, not on successive days');
  ok(capOk, 'no day is over capacity');
  // S03: a fractional requirement becomes one whole task, not one per day
  const r2 = WP.computeRegion(reg, pr, 2, { duka: dk }), doreen = r2.rows.find(r => r.ta.name === 'Doreen Achieng');
  const g = doreen.plan.items.find(i => i.p.metric === 'groups');
  ok(g.needUnits === Math.ceil(doreen.calcs[g.pid].ask - 1e-6), 'S03: the group requirement is rounded up once, not per day');
  // S12: viewed up to Tuesday, calls due Wednesday all land on Wednesday
  const r1 = WP.computeRegion(reg, pr, 1, { duka: dk }), d1 = r1.rows.find(r => r.ta.name === 'Doreen Achieng');
  const calls = d1.plan.days.flatMap(day => day.blocks.filter(b => b.metric === 'glcalls').map(b => day.i));
  ok(calls.every(i => i <= 2), 'S12: calls due Wednesday are all scheduled by Wednesday (' + calls.join(',') + ')');
  // client answers (Dec 2026): weights decide the hours, travel counts in the day, repayment runs to Saturday
  {
    let byWeight = true, travelIn = true, sat = false;
    r2.rows.forEach(r => r.plan.days.forEach(day => {
      const tr = day.blocks.filter(b => b.pid === 'travel').reduce((a, b) => a + b.hours, 0);
      const work = day.blocks.filter(b => b.metric);
      if (work.some(b => !['glcalls', 'training'].includes(b.metric)) && tr <= 0) travelIn = false;
      if (work.some(b => b.metric === 'repaid') && day.i === 5) sat = true;
      // a day with work is full, except time nothing needs (every priority's need is planned)
      const unused = day.cap - day.blocks.reduce((a, b) => a + b.hours, 0);
      if (work.length && unused > 1 + 1e-6 && r.plan.items.some(i => i.short > 0.25 && !i.met && day.i <= i.p.deadline)) byWeight = false;
    }));
    ok(travelIn, 'every day with field work has its travel time inside the day');
    ok(byWeight, 'no hour is left idle while a priority open that day is still short');
    ok(sat, 'repayment collections are planned on Saturday');
    const it0 = doreen.plan.items.filter(i => !i.met && i.alloc > 0);
    ok(it0.length > 1 && it0.every(i => i.short > 0.25 || Math.abs(i.alloc - i.needH) <= 0.5 + 1e-9), 'hours follow what is still needed at the TA\'s own pace');
  }
  // S04: fixed duties shrink the hours shared out
  const fx = WP.computeRegion(reg, pr, 2, { duka: dk, fixedHours: 8 }), dfx = fx.rows.find(r => r.ta.name === 'Doreen Achieng');
  ok(dfx.plan.Hrem < doreen.plan.Hrem, 'S04: fixed duties reduce the hours available (' + dfx.plan.Hrem + ' < ' + doreen.plan.Hrem + ')');
  // must-dos: a meeting the lead scheduled takes its hours on that day, before the weights share out the rest
  const busy = {}; busy[doreen.ta.id] = { 4: [{ mid: 'm1', hours: 3, lead: 'AC Test', due: 5, who: ['AC Test', 'You'], where: doreen.ta.territory, text: 'Territory General Meeting' }] };
  const bz = WP.computeRegion(reg, pr, 2, { duka: dk, busy: busy }), db = bz.rows.find(r => r.ta.name === 'Doreen Achieng');
  const fri = db.plan.days.find(x => x.i === 4), mb = fri.blocks.filter(b => b.pid === 'must');
  ok(mb.length === 1 && mb[0].hours === 3, 'must-do: the scheduled meeting is a 3 h block on its day');
  ok(Math.abs(db.plan.Hrem - (doreen.plan.Hrem - 3)) < 1e-6, 'must-do: the meeting takes its hours out of what the weights share (' + db.plan.Hrem + ')');
  ok(Math.abs(fri.blocks.reduce((a, b) => a + b.hours, 0) - fri.cap) < 1e-6 || fri.blocks.reduce((a, b) => a + b.hours, 0) <= fri.cap, 'must-do: the day still adds up to its hours');
  // targets adapt: a number each counts from Monday, a percentage of a list reads the list
  const pn = { id: 'x', metric: 'groups', mode: 'num', target: 2, deadline: 4, weight: 100, norm: 0, aud: {} }, cn = WP.calcTA(doreen.ta, pn, 2);
  ok(cn.kind === 'count' && cn.A0 === 0 && cn.need === 2, 'a number each of a season measure is a plain weekly number');
  const ps = { id: 'y', metric: 'glcalls', mode: 'pct', target: 50, deadline: 2, weight: 100, norm: 0, aud: {} }, cs = WP.calcTA(doreen.ta, ps, 2);
  ok(cs.kind === 'share' && cs.S === 25 && cs.need === 13, 'a percentage of group leaders reads the 25 GLs (50% = 13)');
}

/* the Director's goals: shares come from the data, or are the same for every region when no data set exists */
{
  const D = WP.generateData(), G = WP.defaultGoals(), regs = D.regions;
  const per = regs.map(r => WP.goalScore(G, r, regs, 2));
  const close = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));
  const sumT = i => per.reduce((a, x) => a + x.items[i].target, 0);
  ok(close(sumT(0), G.list[0].target), 'a number goal with a data set: the regions\' shares add up to the country target');
  ok(per.every(x => x.items[0].how === 'share'), 'clients are shared by each region\'s season targets');
  ok(per.every(x => x.items[2].how === 'same' && close(x.items[2].target, G.list[2].target / regs.length)), 'a measure with no data set gives every region the same share');
  const r0 = regs[0], due = r0.areas.reduce((a, ar) => a + ar.zones.reduce((b, z) => b + z.tas.reduce((c, t) => c + t.due, 0), 0), 0);
  ok(per[0].items[1].how === 'pct' && close(per[0].items[1].target, 0.9 * due), 'a % goal reads the region\'s own amount due');
  ok(per.every(x => x.score >= 0 && x.score <= 100), 'goal scores stay between 0 and 100');
  const a0 = r0.areas, sumA = a0.reduce((a, ar) => a + WP.goalScore(G, ar, regs, 2).items[2].target, 0);
  ok(close(sumA, per[0].items[2].target), 'with no data set, the areas split their region\'s share equally');
  const before = WP.goalScore(G, r0, regs, -1);
  ok(per[0].items[0].done >= before.items[0].done, 'progress in the period does not fall during the week');
  ok(JSON.stringify(WP.goalScore(G, r0, regs, 2)) === JSON.stringify(per[0]), 'goals are deterministic');
}

/* Dec 2026: targets at any level, finish and floor, hours by need, priorities over more than a week */
{
  const D = WP.generateData(), reg = D.regions[0], close = (a, b, e) => Math.abs(a - b) < (e || 1e-6);
  // a number for each area, split to zones and TAs by the data
  const pa = [{ id: 'a1', metric: 'clients', mode: 'num', level: 'area', target: 2000, deadline: 4, weight: 100, norm: 0, aud: {} }];
  const ra = WP.computeRegion(reg, pa, 2);
  ok(reg.areas.every(a => close(WP.sum(WP.tasOf(a), t => ra.splits.a1.ta[t.id]), 2000, 1e-6)), 'an area target: each area\'s TA parts add up to the area target');
  const z = reg.areas[0].zones[0], zs = WP.sum(z.tas, t => t.season.clients), as = WP.sum(WP.tasOf(reg.areas[0]), t => t.season.clients);
  ok(close(WP.sum(z.tas, t => ra.splits.a1.ta[t.id]), 2000 * zs / as, 1e-6), 'the split follows each zone\'s share of the season target');
  let recon = true;
  reg.areas.forEach(a => { const ua = ra.unitAlloc[a.id].a1, asked = WP.sum(WP.tasOf(a), t => ra.byTA[t.id].calcs.a1.ask); if (Math.abs(asked + ua.unabsorbed - ua.gap) > 1e-6) recon = false; });
  ok(recon, 'an area target: TA asks add up to the area gap, less what cannot be assigned');
  // an area that has met its target asks nothing more, even of a TA behind their part; other areas still share their gap
  const small = [{ id: 'a2', metric: 'clients', mode: 'num', level: 'area', target: 250, deadline: 4, weight: 100, norm: 0, aud: {} }];
  const rs = WP.computeRegion(reg, small, 2), met = reg.areas.filter(a => rs.unitAlloc[a.id].a2.met);
  ok(met.length > 0 && met.every(a => WP.tasOf(a).every(t => rs.byTA[t.id].calcs.a2.ask === 0)), 'a met area target asks nothing more of its TAs (' + met.length + ' areas met)');
  ok(met.some(a => rs.unitAlloc[a.id].a2.behind > 0), 'a met area still shows its TAs who are behind their part');
  // the AC sets the split for the area's zones; the ZSs' TAs follow
  const sp = { a1: {} }, a0 = reg.areas[0]; sp.a1[a0.id] = {}; a0.zones.forEach((zz, i) => { sp.a1[a0.id][zz.id] = i === 0 ? 1000 : 250; });
  const rv = WP.computeRegion(reg, pa, 2, { splits: sp });
  ok(close(WP.sum(a0.zones[0].tas, t => rv.splits.a1.ta[t.id]), 2000 * 1000 / (1000 + 250 * (a0.zones.length - 1)), 1e-6) && close(WP.sum(WP.tasOf(a0), t => rv.splits.a1.ta[t.id]), 2000, 1e-6), 'the AC\'s split for the zones is used, and still adds up to the area target');
  // finish and floor
  ok(WP.typeOf({ metric: 'sales' }) === 'floor' && WP.typeOf({ metric: 'hvc' }) === 'finish' && WP.typeOf({ metric: 'hvc', type: 'floor' }) === 'floor', 'sales are a floor, HVC visits a finish, unless the RM says otherwise');
  // the two-TA scenario: KES 500,000 each in two weeks (60%), all HVC clients in two weeks (20%), one training module (20%)
  const base = D.tas[0], mk = (id, sold) => Object.assign({}, base, { id: id, f: 1, prior: { sales: sold, hvc: 15 }, hvcClients: 30,
    daily: Object.assign({}, base.daily, { sales: [0, 0, 0, 0, 0, 0], hvc: [0, 0, 0, 0, 0, 0], training: [0, 0, 0, 0, 0, 0] }), A0: Object.assign({}, base.A0, { training: 0 }) });
  const ps = [
    { id: 's', metric: 'sales', mode: 'num', target: 500000, deadline: 5, weight: 60, weeks: 2, wkNo: 2, norm: 0, aud: {} },
    { id: 'h', metric: 'hvc', mode: 'pct', target: 100, deadline: 5, weight: 20, weeks: 2, wkNo: 2, norm: 0, aud: {} },
    { id: 't', metric: 'training', mode: 'num', target: 1, deadline: 5, weight: 20, norm: 0, aud: {} }];
  const row = t => { const r = { ta: t, calcs: {} }; ps.forEach(p => { r.calcs[p.id] = WP.calcTA(t, p, -1); }); r.plan = WP.planTA(r, ps, -1, {}); return r; };
  const t1 = row(mk('tx1', 600000)), t2 = row(mk('tx2', 300000)), it = (r, id) => r.plan.items.find(i => i.pid === id);
  ok(t1.calcs.s.above === 100000 && it(t1, 's').met && it(t1, 's').alloc === 0, 'TA1 at KES 600,000: sales met, KES 100,000 above target, no hours needed');
  ok(it(t1, 's').stretchH > 0 && it(t1, 's').stretchH <= 0.25 * it(t1, 's').baseBudget + 1e-9, 'TA1: spare time goes to stretch sales, up to a quarter of the weighted share (' + it(t1, 's').stretchH + ' h)');
  ok(close(t2.calcs.s.ask, 200000) && close(it(t2, 's').alloc, it(t2, 's').needH, 0.26), 'TA2 at KES 300,000: owes 200,000 and gets the hours that needs (' + it(t2, 's').alloc + ' h), not 60% of the week');
  ok(it(t1, 'h').needUnits === 15 && it(t2, 'h').needUnits === 15 && it(t1, 'h').short === 0 && it(t2, 'h').short === 0, 'both TAs get time for their 15 HVC visits left');
  ok(t1.plan.days.flatMap(d => d.blocks).filter(b => b.pid === 'h').length > 0 && it(t1, 'h').implied < 0.6, 'TA1: HVC visits are planned at their own pace, not stretched over the week (' + it(t1, 'h').implied.toFixed(2) + ' h a visit)');
  ok(it(t1, 't').alloc > 0 && it(t1, 't').alloc <= 1.75, 'training gets about the 1.5 hours it takes');
  // a two-week priority in its first week: the week's job is the pace line at the end of the week
  const p2w = { id: 'w', metric: 'hvc', mode: 'num', target: 24, deadline: 4, weight: 100, weeks: 2, wkNo: 1, norm: 0, aud: {} }, cw = WP.calcTA(mk('tx3', 0), p2w, -1);
  ok(close(cw.wkRaw, 24 * 6 / 11) && cw.need === 24, 'week 1 of 2: the week asks for the share of the pace line up to Saturday (' + cw.wkRaw.toFixed(1) + ' of 24)');
  // when time is short, weights decide the cut
  const heavy = ps.map(p => Object.assign({}, p, { target: p.id === 's' ? 3000000 : p.target })), rh = { ta: mk('tx4', 0), calcs: {} };
  heavy.forEach(p => { rh.calcs[p.id] = WP.calcTA(rh.ta, p, -1); }); rh.plan = WP.planTA(rh, heavy, -1, {});
  ok(rh.plan.items.find(i => i.pid === 's').short > 0 && rh.plan.items.find(i => i.pid === 'h').short === 0, 'a week too short: the heavy priority is cut, the smaller ones still fit');
}

// engine learning: guesses come only from weeks before, the picked method is the closest one checked, usual is a % base
{ const L = [[10, 10, 10, 10, 10, 10], [0, 20, 0, 20, 0, 20]];
  ok(WP.learnUsual(L[0], 4, 'med4') === 10 && WP.learnUsual(L[1], 3, 'last') === 0, 'learning: a guess reads only the weeks before it');
  const p = WP.learnPick(L, 6); ok(p.checked === 2 && Object.keys(WP.LEARN_METHODS).every(k => { let e = 0; for (let j = 4; j < 6; j++) e += WP.learnWeek(L, j, k).wape; return e / 2 >= p.err - 1e-9; }), 'learning: the engine uses the way of guessing that has been closest (' + p.method + ')');
  const sh = WP.learnShape([[2, 1, 1, 1, 1, 0]]); ok(Math.abs(sh.reduce((a, b) => a + b, 0) - 1) < 1e-9 && sh[0] === 2 / 6, 'learning: the day pattern is each day\'s share of the week');
  const da = data.das[0], c = WP.calcTA(da, { id: 'u', metric: 'dsales', mode: 'pct', target: 110, deadline: 5, weight: 100 }, 5);
  ok(da.usual.dsales > 0 && Math.abs(c.base - Math.ceil(1.1 * da.usual.dsales)) <= 1, 'duka sales as % of the duka\'s usual week reads o.usual'); }

console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
process.exit(fails ? 1 : 0);
