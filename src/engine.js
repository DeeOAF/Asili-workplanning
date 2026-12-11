/* Work Planning engine: illustrative data generator + deterministic cascade.
   No DOM access. All arithmetic is plain code; nothing here calls a language model. */
(function (root) {
  'use strict';

  /* ---------- constants ---------- */
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DAY_DATES = ['9 Nov', '10 Nov', '11 Nov', '12 Nov', '13 Nov', '14 Nov'];
  var DAY_CAP = [7, 7, 7, 7, 7, 3]; // productive hours per day
  var WEEK_HOURS = 38;
  var AGEING_DAYS = 42; // a group nobody has contacted for six weeks gets a check-in
  var TRAVEL_H = 0.5;   // travel inside the working day: about 30 minutes for each place visited
  var DESK = { glcalls: 1, training: 1, tms: 1 }; // done by phone or app: no travel

  // kind: season = cumulative % of a season target (gap is shared down by headroom)
  //       rate   = ratio that applies to every unit (converted to KES to collect)
  //       count  = a fixed number each person owes (visits, modules, calls)
  var METRICS = {
    clients:  { label: 'Clients enrolled',        unit: 'clients', kind: 'season', hrs: 0.6,       mean: 6.0, of: 'season' },
    groups:   { label: 'Groups enrolled',         unit: 'groups',  kind: 'season', hrs: 4.5,       mean: 1.05, of: 'season' },
    scoped:   { label: 'GLs scoped',              unit: 'GLs',     kind: 'season', hrs: 1.1,       mean: 1.55, of: 'season' },
    repaid:   { label: 'Repayment collected',     unit: 'KES',     kind: 'rate',   hrs: 1 / 20000, mean: 58000, of: 'due' },
    sales:    { label: 'Credit sales',            unit: 'KES',     kind: 'season', hrs: 1 / 25000, mean: 42000, of: 'season' },
    hvc:      { label: 'HVC client visits',       unit: 'visits',  kind: 'count',  hrs: 0.5,       mean: 5.7, of: 'hvcs' },
    training: { label: 'Training modules passed', unit: 'modules', kind: 'count',  hrs: 1.5,       mean: 0.42 },
    glcalls:  { label: 'GL validation calls',     unit: 'calls',   kind: 'count',  hrs: 0.25,      mean: 4.1, of: 'gls' },
    trees:    { label: 'Tree and poultry orders',  unit: 'orders',  kind: 'count',  hrs: 0.5,       mean: 2.6 },
    aggr:     { label: 'Produce aggregated',       unit: 'bags',    kind: 'count',  hrs: 0.3,       mean: 7.5 },
    contact:  { label: 'Groups not contacted lately', unit: 'groups', kind: 'rule',  hrs: 0.75,      mean: 0, of: 'flagged', rule: 'Reach every group nobody has contacted for this many days or more' },
    // Duka Assistants: a separate workforce selling for cash at the dukas (TAs sell on credit and do extension)
    dsales:   { label: 'Duka cash sales',          unit: 'KES',        kind: 'count', hrs: 1 / 25000, mean: 38000, owner: 'DA', of: 'usual' },
    tms:      { label: 'TMS validations',          unit: 'validations', kind: 'count', hrs: 0.4,      mean: 4.2,   owner: 'DA' },
    invvar:   { label: 'Inventory variances resolved', unit: 'variances', kind: 'count', hrs: 1.25,  mean: 1.1,   owner: 'DA' },
    expiry:   { label: 'Seed expiry risks cleared', unit: 'SKUs',      kind: 'count', hrs: 0.75,      mean: 1.4,   owner: 'DA' },
    duka:     { label: 'Duka compliance visits',   unit: 'dukas',      kind: 'count', hrs: 1,         mean: 2.2,   owner: 'DA', of: 'dukas' }
  };
  /* the pillar each measure serves, so a priority can be read as a push on enrolment, repayment, HVC, extension or the duka network */
  /* the RM's eight pillars. Every priority names one (p.pillar); a measure's home pillar is the default */
  var PILLARS = {
    trees:       { label: 'Trees & Poultry', short: 'Trees', metrics: ['trees'] },
    enrolment:   { label: 'Enrolment', short: 'Enrol', metrics: ['clients', 'groups', 'sales'] },
    repayment:   { label: 'Repayment', short: 'Repay', metrics: ['repaid'] },
    extension:   { label: 'Extension', short: 'Ext', metrics: ['training', 'scoped', 'glcalls', 'contact'] },
    hvc:         { label: 'HVC', short: 'HVC', metrics: ['hvc'] },
    aggregation: { label: 'Aggregation', short: 'Aggr', metrics: ['aggr'] },
    duka:        { label: 'Duka', short: 'Duka', metrics: ['dsales', 'tms', 'invvar', 'expiry'] },
    compliance:  { label: 'Compliance', short: 'Comp', metrics: ['duka'] }
  };
  function ownedByDA(metric) { return METRICS[metric].owner === 'DA'; }
  function pillarOfP(p) { return p && p.pillar && PILLARS[p.pillar] ? p.pillar : pillarOf(p.metric); }
  function pillarOf(metric) { for (var k in PILLARS) if (PILLARS[k].metrics.indexOf(metric) >= 0) return k; return null; }

  var KIND_LABEL = { season: 'Trajectory', rate: 'Rate', count: 'Per person', share: 'Share of a list', rule: 'Rule on the data' };
  /* A target is either a percentage of a data set or a plain number each. The measure says which data set
     a percentage is read against (METRICS[].of); measures with no data set behind them take numbers only. */
  var BASES = {
    season: { label: 'of the season target', short: 'season target' },
    due:    { label: 'of the amount due', short: 'amount due' },
    flagged:{ label: 'of the groups the rule flags', short: 'flagged groups' },
    gls:    { label: 'of their group leaders', short: 'group leaders (25 each)' },
    hvcs:   { label: 'of their HVC clients', short: 'HVC clients' },
    dukas:  { label: 'of their dukas', short: 'dukas (6 each)' },
    usual:  { label: 'of the duka’s usual week', short: 'usual week (learnt from sales)' }
  };
  function modeOf(p) { var m = METRICS[p.metric]; if (!m.of) return 'num'; return p.mode || (m.kind === 'count' ? 'num' : 'pct'); }
  /* the kind the engine works the priority as: a % of the season target is a trajectory, a % of a list is a share,
     a number of a season measure is a plain number each this week */
  function kindOf(p) {
    var m = METRICS[p.metric], md = modeOf(p);
    if (m.kind === 'rule') return 'rule';
    if (md === 'pct') return m.kind === 'count' ? 'share' : m.kind;
    return 'count';
  }
  /* Finish or floor. A finish target is the whole job (visit every HVC client, pass the module): once met, its time
     is freed. A floor target is the least that is wanted (sales, enrolment, collections): more is welcome, so once
     its need is planned it may take spare time as stretch work, up to a quarter of its weighted share. */
  var FLOOR = { clients: 1, groups: 1, sales: 1, repaid: 1, trees: 1, aggr: 1, dsales: 1 };
  var STRETCH = 0.25;
  function typeOf(p) { return p.type === 'finish' || p.type === 'floor' ? p.type : (FLOOR[p.metric] ? 'floor' : 'finish'); }
  /* The level a target is set at: each TA, or each zone, area or the region as a whole. A target above the TA is
     split down by the data (each unit's share of the data set the measure reads), or as the AC or ZS sets it, and
     the unit's remaining gap is shared among its TAs who are behind. A % of the season target is a zone target by
     default, as it always was; the contact rule and duka work stay per person. */
  var LEVELS = ['ta', 'zone', 'area', 'region'];
  function levelOf(p) {
    if (ownedByDA(p.metric) || kindOf(p) === 'rule') return 'ta';
    if (LEVELS.indexOf(p.level) >= 0) return p.level;
    return kindOf(p) === 'season' ? 'zone' : 'ta';
  }
  /* A priority can run over 1 to 4 weeks. wkNo says which week of that period the planned week is; the pace line
     runs across the whole period and the week's job is to reach it by the end of the week. */
  function weeksOf(p) { return kindOf(p) === 'rule' ? 1 : Math.max(1, Math.min(4, Math.round(p.weeks || 1))); }
  function wkNoOf(p) { return Math.max(1, Math.min(weeksOf(p), Math.round(p.wkNo || 1))); }
  function pacePeriod(p, d) {
    var W = weeksOf(p), k = wkNoOf(p), before = (k - 1) * 6, total = (W - 1) * 6 + p.deadline + 1;
    var endDay = k === W ? p.deadline : 5;
    return { now: Math.min(1, Math.max(0, (before + d + 1) / total)), endWk: Math.min(1, (before + endDay + 1) / total), W: W, k: k };
  }

  /* ---------- default regional priorities (illustrative) ---------- */
  function P(id, metric, title, text, target, deadline, weight, extra) {
    var o = { id: id, metric: metric, pillar: pillarOf(metric), title: title, text: text, target: target, deadline: deadline, weight: weight, norm: 0, aud: {} };
    if (extra) for (var k in extra) o[k] = extra[k];
    // How-to lines: how the RM wants the work done. Shown on the task cards, no hours, no score. Links stay empty until the RM pastes a real one.
    if (!o.how) o.how = metric === 'clients' || metric === 'groups' ? [
      { text: 'Use the standard product pitch in every conversation.', url: '' },
      { text: 'Tell every client that input pick-up starts in early January.', url: '' },
      { text: 'Sign up groups of 10 to 20 members; remind GLs of their incentives.', url: '' }
    ] : metric === 'repaid' ? [{ text: 'Start with the largest arrears; agree a date for the rest.', url: '' }] : [];
    return o;
  }
  /* Must-dos: one-off tasks with a lead, the people who join, one per unit, and a deadline. No weight and no score:
     they are counted as not scheduled, scheduled or done. The lead picks the day; the day then takes its hours in each TA's plan. */
  function defaultMusts() {
    return [{ id: 'm1', title: 'Territory General Meeting', lead: 'AC', with: ['ZS', 'TA'], per: 'territory', deadline: 5, hours: 3, pillar: 'enrolment',
      text: 'Schedule and run a Territory General Meeting in every territory, alongside the ZS and the TA.',
      how: [{ text: 'Invite every GL in the territory a week ahead.', url: '' }, { text: 'Use the enrolment training deck for the main session.', url: '' }] }];
  }

  /* ---------- the regional architecture (Asili Regional Staff Placement, Regional Architecture tab, 10 Mar 2026) ----------
     Structure only: zone (one duka each), area code, minimum territory credit (KES thousands), minimum repaid %,
     duka open on Saturday (S) or Sunday (U), TA count, IC count, territories (the rest are vacant), Rahisi variant B.
     No staff names: every person in the prototype is made up. */
  var ARCH = "Kikoneni,CTA01,1000,85,S,0,0,2,\nKwale,CTA01,1000,85,S,2,0,2,\nMamba,CTA01,1000,85,S,0,1,2,\nMkongani,CTA01,1000,85,S,2,0,2,\nMsambweni,CTA01,1000,85,S,2,0,2,\nDzitsoni,CTA02,1000,85,S,1,1,2,\nKakanjuni,CTA02,1000,85,S,1,0,2,\nKidutani,CTA02,1000,85,S,2,0,2,\nMaereni,CTA02,1000,85,S,1,0,1,\nMatanomane,CTA02,1000,85,S,1,1,2,\nAmukura,LWA01,2000,89,S,7,1,8,\nKimwanga,LWA01,2000,89,S,7,0,7,\nMalaba,LWA01,2000,89,S,8,0,8,\nMungatsi,LWA01,2000,89,S,5,0,5,\nMyanga,LWA01,2000,89,S,5,1,6,\nBungoma,LWA02,2000,89,S,3,0,3,\nDorofu,LWA02,2000,89,S,5,0,6,\nMateka,LWA02,2000,89,S,3,0,3,\nNandolia,LWA02,2000,89,S,4,0,4,\nSang'alo,LWA02,2000,89,S,2,0,2,\nChegulo,LWA03,2000,89,S,4,0,4,\nIkoli,LWA03,2000,89,S,2,1,3,\nButere,LWA09,2000,89,S,7,0,7,\nMalava,LWA03,2000,89,S,7,0,7,\nSamitsi,LWA03,2000,89,S,6,0,6,\nIngotse,LWA04,2000,89,S,5,0,5,\nKakamega,LWA04,2000,89,S,5,0,5,\nKakunga,LWA04,2000,89,S,7,0,7,\nLukume,LWA04,2000,89,S,4,0,4,\nShinyalu,LWA04,2000,89,S,4,0,4,\nEjinja,LWA05,2000,89,S,4,0,4,\nKabula,LWA05,2000,89,S,2,0,2,\nMumias,LWA05,2000,89,S,5,0,5,\nMusamba,LWA05,2000,89,S,2,0,2,\nNasianda,LWA05,2000,89,S,4,0,4,\nBusia,LWA06,2000,89,S,4,0,4,\nMalanga,LWA06,2000,89,S,3,1,4,\nMatayos,LWA06,2000,89,S,2,0,2,\nObekai,LWA06,2000,89,S,3,0,3,\nBumala,LWA07,2000,89,S,5,0,5,\nButula,LWA07,2000,89,S,6,0,6,\nFunyula,LWA07,2000,89,S,4,0,4,\nKonyango,LWA07,2000,89,S,4,0,4,\nUgunja,LWA07,2000,89,S,4,0,4,\nBondo,LWA08,2000,89,S,2,0,3,\nNyangoma Kogelo,LWA08,2000,89,S,2,0,2,\nSiaya,LWA08,2000,89,S,4,0,4,\nUkwala,LWA08,2000,89,S,3,0,3,\nUranga,LWA08,2000,89,S,3,0,3,\nBuhuru,LWA09,2000,89,S,8,0,8,\nBukura,LWA09,2000,89,S,4,1,5,\nMalaha,LWA09,2000,89,S,4,0,4,\nShianda,LWA09,2000,89,S,4,0,5,\nShiatsala,LWA09,2000,89,S,5,0,5,\nBarko,LWA10,2000,89,S,3,0,3,\nMulwanda,LWA10,2000,89,S,8,0,8,\nSiala,LWA10,2000,89,S,3,1,4,\nSirodha,LWA10,2000,89,S,5,0,5,\nYala,LWA10,2000,89,S,5,0,5,\nDaraja Mbili,LWA11,2000,89,S,0,1,2,\nKit Mikayi,LWA11,2000,89,S,2,0,3,\nLuanda,LWA11,2000,89,S,6,0,6,\nMadiany,LWA11,2000,89,S,3,0,3,\nNdori,LWA11,2000,89,S,2,0,2,\nDago,LWA12,2000,89,S,3,0,3,\nEsibuye,LWA12,2000,89,S,5,0,5,\nGambogi,LWA12,2000,89,S,4,0,4,\nMajengo,LWA12,2000,89,S,8,0,9,\nMamboleo,LWA12,2000,89,S,1,0,1,\nEmasatsi,LWA13,2000,89,S,5,0,5,\nKhayega,LWA13,2000,89,S,6,0,6,\nKilingili,LWA13,2000,89,S,4,0,4,\nMudete,LWA13,2000,89,S,5,0,5,\nShimanyiro,LWA13,2000,89,S,3,0,3,\nSiekuti,LWA13,2000,89,S,2,0,2,\nChepsonoi,LWA14,1700,89,S,3,0,3,\nCheptulu,LWA14,1700,89,S,3,0,3,\nKaptumo,LWA14,1700,89,S,2,0,2,\nKaseta,LWA14,1700,89,S,2,0,3,\nKobujoi,LWA14,1700,89,S,2,0,3,\nKisia,LWA14,1700,89,S,3,0,3,\nSerem,LWA14,1700,89,S,3,0,3,\nKiengu,MKA01,1500,87,S,1,0,1,B\nMaua,MKA01,1500,87,S,0,1,1,B\nMikinduri,MKA01,1500,87,S,2,0,2,B\nMulika,MKA01,1500,87,S,1,0,1,B\nMuriri,MKA01,1500,87,S,2,0,2,B\nChaaria,MKA02,1500,87,S,3,0,3,B\nGiaki,MKA01,1500,87,S,2,1,3,B\nMaili Saba B,MKA02,1500,87,S,1,0,1,B\nKibirichia,MKA02,1500,87,S,2,0,2,B\nKiirua,MKA02,1500,87,S,2,0,2,B\nKianjai,MKA01,1500,87,S,2,0,2,B\nMeru,MKA02,1500,87,S,3,0,3,B\nKeria,MKA03,1500,87,S,3,0,3,B\nMitunguu,MKA02,1500,87,S,3,0,3,B\nNkubu,MKA03,1500,87,S,2,0,2,B\nKaanwa,MKA03,1500,87,S,1,0,1,B\nKibugua,MKA03,1500,87,S,1,0,1,B\nKarurumo,MKA03,1500,87,S,1,0,1,B\nKianjokoma,MKA04,1500,87,S,1,0,1,\nRunyenjes,MKA03,1500,87,S,1,0,1,B\nEmbu,MKA04,1500,87,S,2,0,2,\nKibugu,MKA04,1500,87,S,1,0,1,\nKithimu,MKA04,1500,87,S,1,0,1,\nUgweri,MKA03,1500,87,S,1,0,1,B\nGategi,MKA04,1500,87,S,1,0,1,\nGatunyu,MKA05,1500,87,S,1,0,1,\nKenol,MKA05,1500,87,S,2,0,2,\nWang'uru,MKA04,1500,87,S,1,0,1,\nKutus,MKA06,1500,87,S,2,0,2,\nBaricho,MKA06,1500,87,S,2,0,2,\nKaratina,MKA06,1500,87,S,4,0,4,\nKerugoya,MKA06,1500,87,S,2,0,2,\nSagana,MKA06,1500,87,S,2,0,2,\nGatitu,MKA07,1500,87,S,1,0,1,\nKangema,MKA07,1500,87,S,0,1,1,\nMukurweini,MKA07,1500,87,S,4,0,4,\nOthaya,MKA07,1500,87,S,1,0,1,\nWamagana,MKA07,1500,87,S,2,0,2,\nKangari,MKA05,1500,87,S,1,0,1,\nKirere,MKA05,1500,87,S,2,0,2,\nMaragua,MKA05,1500,87,S,1,0,2,\nSaba Saba,MKA05,1500,87,S,1,1,2,\nKangundo,MKA08,1500,87,S,1,0,1,B\nKithimani,MKA08,1500,87,S,1,0,1,B\nKitui Central,MKA08,1500,87,S,1,0,1,B\nKathiani,MKA08,1500,87,S,1,0,1,B\nMachakos,MKA08,1500,87,S,1,0,2,B\nWamunyu,MKA08,1500,87,S,1,0,1,B\nAthi Town,MKA09,1500,87,S,0,1,1,B\nKathonzweni,MKA09,1500,87,S,1,0,1,B\nKola,MKA09,1500,87,S,1,0,1,B\nMbooni,MKA09,1500,87,S,1,0,1,B\nMukuyuni,MKA09,1500,87,S,1,0,1,B\nKiawara,MKA07,1500,87,S,1,0,1,\nKehancha,NZA01,1500,85,S,1,0,2,\nLolgorien,NZA01,1500,85,S,0,0,1,\nNtimaru,NZA01,1500,85,U,1,0,1,\nOgwedhi,NZA01,1500,85,S,1,0,1,\nOldanyati,NZA01,0,85,S,0,0,0,\nEnoosaen,NZA04,1500,85,S,1,0,1,\nGiribe,NZA02,1500,85,U,1,0,2,\nMabera,NZA02,1500,85,S,2,0,2,\nMasara,NZA02,1500,85,S,0,0,1,\nMigori,NZA01,1500,85,S,4,0,4,\nNyandema,NZA02,1500,85,U,1,0,1,\nGot Kojowi,NZA03,1500,85,S,2,0,2,\nHoma Bay,NZA03,1500,85,U,1,0,1,\nKobodo,NZA03,1500,85,U,2,0,2,\nMbita,NZA03,1500,85,S,1,0,1,\nNdhiwa,NZA03,1500,85,S,1,0,1,\nKandiege,NZA03,1500,85,S,3,0,3,\nOyani Masai,NZA01,1500,85,S,1,0,1,\nRanen,NZA06,1500,85,S,2,0,2,\nRiat,NZA03,1500,85,S,1,0,1,\nSiruti,NZA02,1500,85,S,1,0,1,\nUriri,NZA02,1500,85,U,3,0,3,\nNyamarambe,NZA06,1500,85,S,2,0,2,\nGesusu,NZA04,1500,85,U,2,0,3,\nKilgoris,NZA04,1500,85,U,1,0,1,\nMogunga,NZA04,1500,85,U,3,0,3,\nNyamache,NZA04,1500,85,S,1,0,1,\nOmogenda,NZA04,1500,85,U,2,0,2,\nMecheo,NZA10,1500,85,U,1,1,3,\nEtago,NZA05,1500,85,S,2,0,2,\nNyakeyo,NZA05,1500,85,S,1,0,1,\nOgembo,NZA05,1500,85,U,3,0,3,\nKisii,NZA05,1500,85,U,3,0,3,\nKegogi,NZA05,1500,85,S,3,0,3,\nNyamaiya,NZA13,1500,85,S,2,0,2,\nTabaka,NZA06,1500,85,S,2,0,2,\nMagina,NZA06,1500,85,U,1,0,1,\nNdege Oriedo,NZA06,1500,85,U,2,0,2,\nRodi,NZA07,1500,85,U,2,0,2,\nRongo,NZA06,1500,85,S,1,0,1,\nSuneka,NZA06,1500,85,U,2,0,3,\nGeturi Junction,NZA05,1500,85,S,2,0,2,\nMosocho,NZA07,1500,85,S,2,0,2,\nNyangiela,NZA07,1500,85,U,2,0,2,\nNyawita,NZA07,1500,85,U,1,0,1,\nOyugis,NZA07,1500,85,S,6,0,6,\nNdiru,NZA07,1500,85,S,4,0,4,\nKapsoit,NZA08,1500,85,S,3,0,3,\nAhero,NZA08,1500,85,S,1,0,1,\nAwasi,NZA08,1500,85,S,1,0,3,\nKatito,NZA08,1500,85,S,2,0,2,\nKoru,NZA08,1500,85,S,2,0,2,\nMuhoroni,NZA08,1500,85,U,2,0,2,\nGachuba,NZA09,1500,85,S,1,0,1,\nKemera,NZA05,1500,85,S,3,0,3,\nKeumbu,NZA09,1500,85,U,2,0,2,\nMosobeti,NZA09,1500,85,S,1,0,1,\nNyakongo,NZA09,1500,85,S,1,0,1,\nRigoma,NZA09,1500,85,S,1,0,1,\nKeroka,NZA09,1500,85,U,3,0,3,\nNyansiongo,NZA10,1500,85,U,2,0,2,\nChebole,NZA10,1500,85,S,2,0,2,\nMakimenyi,NZA10,1500,85,S,1,0,2,\nNdanai,NZA10,1500,85,S,2,0,2,\nSotik,NZA10,1500,85,U,2,0,2,\nTendwet Narok,NZA11,1500,85,S,1,0,1,\nBomet,NZA11,1500,85,S,2,0,2,\nLitein,NZA11,1500,85,S,1,1,2,\nMogogosiek,NZA11,1500,85,S,1,0,1,\nTendwet,NZA11,1500,85,S,1,0,1,\nMulot,NZA11,1500,85,S,0,1,1,\nKendu Bay,NZA12,1500,85,S,3,0,3,\nLida,NZA12,1500,85,S,2,0,2,\nNyamarimba,NZA12,1500,85,S,2,0,2,\nOlima,NZA12,1500,85,S,2,0,2,\nKadongo,NZA12,1500,85,S,5,0,5,\nKolweny,NZA12,1500,85,S,1,0,1,\nKebirigo,NZA13,1500,85,S,3,0,3,\nNyamusi,NZA13,1500,85,U,2,0,2,\nChepnyogaa,NZA13,1500,85,S,4,0,4,\nIkonge,NZA13,1500,85,U,2,0,2,\nKapsuser,NZA13,1500,85,U,2,0,2,\nSondu,NZA13,1500,85,S,5,1,6,\nChepkoiyo,RTA01,1500,87,S,3,0,3,\nChororget,RTA01,1500,87,S,1,0,1,\nFlax,RTA01,1500,87,S,2,1,3,\nIten,RTA01,1500,87,S,2,0,2,\nKapsaret,RTA01,1500,87,S,1,1,2,\nNaiberi,RTA01,1500,87,S,2,0,2,\nBaraton,RTA02,1500,87,S,3,0,3,\nBurnt Forest,RTA02,1500,87,S,2,0,2,\nKapsabet,RTA02,1500,87,S,3,0,3,\nMosoriot,RTA02,1500,87,S,3,0,3,\nOlessos,RTA02,1500,87,S,3,0,3,\nKapkuong,RTA03,1500,87,S,2,0,3,\nKibukwo,RTA03,1500,87,S,3,0,3,\nMeteitei,RTA03,1500,87,S,2,0,2,\nNandi Hills,RTA03,1500,87,S,2,0,2,\nSonghor,RTA03,1500,87,S,2,0,2,\nEldama Ravine,RTA04,1500,87,S,0,0,2,\nKamwosor,RTA04,1500,87,S,2,0,3,\nMlango Nne,RTA04,1500,87,S,1,0,1,\nMakutano Baringo,RTA04,1500,87,S,1,0,1,\nTorongo,RTA04,1500,87,S,0,0,1,\nBrooke Centre,RTA05,1500,87,S,2,0,2,\nChepseon,RTA05,1500,87,S,2,0,2,\nKipsirichet,RTA05,1500,87,S,2,0,2,\nMolo,RTA05,1500,87,S,1,0,1,\nMtaragon,RTA05,1500,87,S,1,0,1,\nKampi ya Moto,RTA06,1500,87,S,1,0,2,\nMau Narok,RTA06,1500,87,S,1,0,2,\nMogotio,RTA04,1500,87,S,1,0,1,\nNjoro,RTA06,1500,87,S,1,0,2,\nStoo Mbili,RTA06,1500,87,S,2,0,3,\nEngineer,RTA07,1500,87,S,1,0,1,\nKinungi,RTA07,1500,87,S,1,0,1,\nMurungaru,RTA07,1500,87,S,1,0,2,\nNarok,RTA07,1500,87,S,1,0,1,\nSuswa,RTA07,1500,87,S,1,0,1,\nMaili Kumi,RTA06,1500,87,S,1,0,1,\nNyahururu,RTA09,1500,87,S,1,0,2,\nSubukia,RTA06,1500,87,S,1,0,1,\nWiyumiririe,RTA08,1500,87,S,1,0,1,\nCharagita,RTA08,1500,87,S,1,0,1,\nDondori,RTA06,1500,87,S,2,0,2,\nKanjuiri,RTA08,1500,87,S,1,0,1,\nKasuku,RTA08,1500,87,S,2,0,2,\nMawingu,RTA08,1500,87,S,1,0,1,\nMiharati,RTA08,1500,87,S,0,0,0,\nOl Kalou,RTA08,1500,87,S,3,0,3,\nKinamba,RTA09,1500,87,S,1,0,2,\nMaralal,RTA09,1500,87,S,0,0,1,\nRumuruti,RTA09,1500,87,S,1,0,2,\nEndebes,UWA01,2000,89,S,2,0,3,\nKitale,UWA01,2000,89,S,6,0,6,\nKolongolo,UWA01,2000,89,S,4,0,4,\nMakutano,UWA01,2000,89,S,3,0,3,\nKiminini,UWA02,2000,89,S,7,0,7,\nKissawai,UWA01,2000,89,S,3,0,3,\nLukhome,UWA02,2000,89,S,1,1,2,\nMuroki,UWA02,2000,89,S,2,0,2,\nKachibora,UWA03,2000,89,S,3,0,3,\nKapcherop,UWA03,2000,89,S,2,0,2,\nKapsara,UWA03,2000,89,S,2,0,2,\nSibanga,UWA03,2000,89,S,3,0,3,\nChebarus,UWA04,2000,89,S,3,0,3,\nMaili Saba,UWA03,2000,89,S,5,0,5,\nMatunda,UWA04,2000,89,S,4,0,4,\nNdalu,UWA04,2000,89,S,4,0,4,\nNzoia Market,UWA04,2000,89,S,3,0,3,\nBugar,UWA05,1500,89,S,2,0,2,\nKabenes,UWA05,1500,89,S,3,0,3,\nKapkoros,UWA05,1500,89,S,0,0,1,\nKapsowar,UWA05,1500,89,S,1,0,1,\nMoiben,UWA05,1500,89,S,2,0,3,\nBrigadier,UWA06,2000,89,S,6,0,6,\nNasiandaN,UWA06,2000,89,S,6,0,6,\nPanpaper,UWA06,2000,89,S,9,0,9,\nSoy,UWA06,2000,89,S,5,0,6,\nMwamba,UWA06,2000,89,S,3,0,4,\nKamukuywa,UWA07,2000,89,S,6,0,6,\nKaptama,UWA07,2000,89,S,2,1,3,\nNaitiri,UWA02,2000,89,S,9,0,10,\nSikhendu,UWA02,2000,89,S,5,0,5,\nTongaren,UWA04,2000,89,S,4,0,4,\nKapkateny,UWA08,2000,89,S,2,0,2,\nKapsokwony,UWA08,2000,89,S,2,0,2,\nKimilili,UWA08,2000,89,S,8,0,8,\nKuywa,UWA08,2000,89,S,3,0,3,\nNamwela,UWA11,2000,89,S,2,0,3,\nKapsoo,UWA09,2000,89,S,2,0,2,\nKoromaiti,UWA09,2000,89,S,4,0,4,\nLukusi,UWA09,2000,89,S,3,0,3,\nLunyu,UWA09,2000,89,S,5,0,5,\nMukhonje,UWA09,2000,89,S,4,0,4,\nBokoli,UWA08,2000,89,S,4,0,4,\nBukembe,UWA10,2000,89,S,4,0,4,\nLuuya,UWA07,2000,89,S,3,0,3,\nMisikhu,UWA07,2000,89,S,6,0,6,\nWebuye,UWA07,2000,89,S,10,0,11,\nChelelemuk,UWA11,2000,89,S,8,0,8,\nCheptais,UWA11,2000,89,S,8,0,8,\nLwakhakha,UWA11,2000,89,S,4,0,4,\nMalakisi,UWA11,2000,89,S,6,0,8,\nNgenyilel,UWA12,2000,89,S,3,0,3,\nBaharini,UWA12,2000,89,S,3,0,3,\nKabiyet,UWA12,2000,89,S,4,0,4,\nKipkaren,UWA12,2000,89,S,1,1,2,\nLemoock,UWA12,2000,89,S,3,0,3,\nButonge,UWA10,2000,89,S,4,0,4,\nChwele,UWA10,2000,89,S,6,0,6,\nMayanja,UWA10,2000,89,S,6,0,6,\nNalondo,UWA10,2000,89,S,5,0,5,\nSirisia,UWA10,2000,89,S,3,0,3,";
  var REGION_OF = { CTA: 'coast', LWA: 'lw', MKA: 'mkc', NZA: 'nyz', RTA: 'rift', UWA: 'uw' };
  function archZones() {
    return ARCH.split('\n').map(function (l) {
      var f = l.split(',');
      return { name: f[0], area: f[1], region: REGION_OF[f[1].slice(0, 3)], mtc: (+f[2]) * 1000, minRepaid: +f[3], dukaDay: f[4] === 'U' ? 'Sunday' : 'Saturday', ta: +f[5], ic: +f[6], terr: +f[7], variant: f[8] === 'B' ? 'Variant B' : 'Standard' };
    });
  }
  var REGION_DEFS = [
    {
      id: 'mkc', name: 'Mount Kenya', rm: 'Njeri Mwangi', basis: 'Style taken from the weekly enrolment and repayment notes',
      areas: [['Mt Kenya A', 'Caroline Wafula'], ['Mt Kenya B', 'Ibrahim Salim'], ['Meru', 'Kendi Mutua'], ['Embu', 'Muthoni Njagi'], ['Kirinyaga', 'Wanjiru Kariuki'], ['Murang\'a', 'Kamau Ndungu'], ['Kilifi', 'Rehema Baya'], ['Coast', 'Zawadi Mwalimu']],
      also: { AC: ['Review the Healthy Path with your ZSs and agree an execution plan for each zone.', 'Check progress every morning and support the lagging zones first.'],
              ZS: ['Help each TA build a workplan and pick the clients and GLs to start with.', 'Review progress with every TA each day.'] },
      prios: [
        P('p1', 'groups', 'Group enrolment', 'Reach 8% of our group target by Friday and 35% by 30 November. Every TA enrols at least 1 group a day, starting with last season finishers and GLs already scoped.', 8, 4, 40, { norm: 1,
          aud: { AC: 'Rank zones by gap and support the furthest behind first.', ZS: 'Sit with the TAs carrying most of the gap and fix their week.', TA: 'Enrol a group a day, finishers and scoped GLs first.' } }),
        P('p2', 'repaid', 'Repayment', 'Lift portfolio repayment to 66% by Saturday. Chase the biggest arrears first.', 66, 5, 30, {
          aud: { AC: 'Watch zone repayment each morning.', ZS: 'Pair TAs with the biggest arrears for joint visits.', TA: 'Collect from the largest arrears first.' } }),
        P('p3', 'glcalls', 'GL validation calls', 'Finish 12 GL validation calls each by Wednesday 11am.', 12, 2, 10, {
          aud: { AC: 'Confirm every ZS has the call list.', ZS: 'Check calls are done before the Wednesday deadline.', TA: 'Call your GLs before any group visit.' } }),
        P('p4', 'contact', 'Reach groups not contacted lately', 'Reach out to every group not contacted in the past 30 days by Friday.', 100, 4, 20, {
          days: 30, aud: { AC: 'Compare each zone’s list of groups not contacted and push the longest lists first.', ZS: 'Check each TA’s flagged groups daily and help with the longest gaps.', TA: 'Reach your flagged groups, longest gap first.' } })
      ],
      duka: [
        P('d1', 'dsales', 'Duka cash sales', 'Each Duka Assistant sells KES 180,000 for cash by Friday, seed and fertiliser first.', 180000, 4, 40, {
          aud: { AC: 'Compare duka sales by zone each morning.', ZS: 'Review each DA\'s sales against target daily.', DA: 'Sell for cash, seed and fertiliser first.' } }),
        P('d2', 'tms', 'TMS validations', 'Validate every inventory transfer in TMS within a day: 20 each by Friday.', 20, 4, 25, {
          aud: { AC: 'Check no transfer waits more than a day.', ZS: 'Confirm transfers are validated the same day.', DA: 'Validate each transfer in TMS the day it arrives.' } }),
        P('d3', 'invvar', 'Inventory variances', 'Resolve 5 inventory variances each by Friday, the largest first.', 5, 4, 20, {
          aud: { AC: 'Follow up the largest variances in your area.', ZS: 'Check variances with the DA before Friday.', DA: 'Recount and resolve the largest variance first.' } }),
        P('d4', 'expiry', 'Seed expiry risk', 'Clear 6 seed SKUs at risk of expiry each, by sale or transfer, by Friday.', 6, 4, 15, {
          aud: { AC: 'Agree transfers between zones for expiring seed.', ZS: 'Agree which SKUs to move or sell first.', DA: 'Sell or transfer the SKUs closest to expiry first.' } })
      ]
    },
    {
      id: 'rift', name: 'Rift', rm: 'Kiprono Cheruiyot', basis: 'Illustrative priorities: no Rift notes seen yet',
      areas: [['Rift North', 'Jepkoech Langat'], ['Rift South', 'Mutai Kiprop'], ['Nakuru', 'Chebet Rotich'], ['Kericho', 'Kipkemoi Ngetich'], ['Bomet', 'Cherono Koech'], ['Uasin Gishu', 'Kibet Tanui'], ['Trans Nzoia', 'Wekesa Simiyu'], ['Elgeyo', 'Jelagat Kosgei']],
      also: { AC: ['Plan HVC visits by zone so no zone is left for Friday.'], ZS: ['Book training slots for your TAs on Monday.'] },
      prios: [
        P('p1', 'hvc', 'HVC visits', 'Every TA visits 30 HVC clients this week, soya and sunflower first.', 30, 4, 40, {
          aud: { AC: 'Make sure each zone has a visit plan by Tuesday.', ZS: 'Cluster HVC visits by village.', TA: 'Visit 6 HVC clients a day, soya and sunflower first.' } }),
        P('p2', 'clients', 'Client enrolment', 'Reach 9% of clients enrolled by Friday.', 9, 4, 35, {
          aud: { AC: 'Support zones below the Healthy Path.', ZS: 'Agree each TA\'s enrolment list.', TA: 'Enrol within groups you already know.' } }),
        P('p3', 'training', 'Training', 'All TAs and ZSs complete 4 training modules and pass at 80%.', 4, 4, 25, {
          aud: { AC: 'Block training time in your zones.', ZS: 'Complete your own modules first.', TA: 'Finish one module each day.' } })
      ],
      duka: [
        P('d1', 'dsales', 'Duka cash sales', 'Each Duka Assistant sells KES 160,000 for cash by Friday.', 160000, 4, 45, {
          aud: { AC: 'Compare duka sales by zone each morning.', ZS: 'Review each DA\'s sales against target daily.', DA: 'Sell for cash, seed and fertiliser first.' } }),
        P('d2', 'tms', 'TMS validations', 'Validate 18 inventory transfers each in TMS by Friday.', 18, 4, 30, {
          aud: { AC: 'Check no transfer waits more than a day.', ZS: 'Confirm transfers are validated the same day.', DA: 'Validate each transfer in TMS the day it arrives.' } }),
        P('d3', 'duka', 'Duka compliance', 'Visit 10 dukas each for compliance by Friday.', 10, 4, 25, {
          aud: { AC: 'Check each zone\'s duka visits on Wednesday.', ZS: 'Agree the duka list with your Duka Assistants on Monday.', DA: 'Visit the dukas not seen this month first.' } })
      ]
    },
    {
      id: 'uw', name: 'Upper Western', rm: 'Namukhula Wekesa', basis: 'Illustrative priorities: no Upper Western notes seen yet',
      areas: [['Upper Western East', 'Simiyu Barasa'], ['Upper Western West', 'Nekesa Wanyama'], ['Bungoma', 'Wafula Makokha'], ['Kimilili', 'Nasimiyu Wanjala'], ['Webuye', 'Masinde Wekesa'], ['Malakisi', 'Nafula Khisa'], ['Kitale', 'Barasa Mukhwana'], ['Cheptais', 'Naliaka Sifuna']],
      also: { AC: ['Review GL scoping lists with each ZS on Tuesday.'], ZS: ['Confirm scoped GLs with a call before enrolment.'] },
      prios: [
        P('p1', 'repaid', 'Repayment', 'Reach 68% repayment by Saturday. Every TA works their own arrears list.', 68, 5, 45, {
          aud: { AC: 'Compare zone repayment daily.', ZS: 'Joint visits for the three largest arrears per TA.', TA: 'Work your arrears list from the largest.' } }),
        P('p2', 'scoped', 'GL scoping', 'Scope 70% of target GLs by the end of the week.', 70, 4, 35, {
          aud: { AC: 'Track scoping by zone.', ZS: 'Review each TA\'s scoped list.', TA: 'Scope the GLs with the most farmers first.' } }),
        P('p3', 'hvc', 'HVC visits', 'Each TA visits 20 HVC clients, groundnut and soya first.', 20, 4, 20, {
          aud: { AC: 'No action beyond monitoring.', ZS: 'Cluster visits by village.', TA: 'About 4 HVC visits a day.' } })
      ],
      duka: [
        P('d1', 'dsales', 'Duka cash sales', 'Each Duka Assistant sells KES 170,000 for cash by Friday.', 170000, 4, 40, {
          aud: { AC: 'Compare duka sales by zone each morning.', ZS: 'Review each DA\'s sales against target daily.', DA: 'Sell for cash, seed and fertiliser first.' } }),
        P('d2', 'invvar', 'Inventory variances', 'Resolve 5 inventory variances each by Friday.', 5, 4, 30, {
          aud: { AC: 'Follow up the largest variances in your area.', ZS: 'Check variances with the DA before Friday.', DA: 'Recount and resolve the largest variance first.' } }),
        P('d3', 'expiry', 'Seed expiry risk', 'Clear 6 seed SKUs at risk of expiry each by Friday.', 6, 4, 30, {
          aud: { AC: 'Agree transfers between zones for expiring seed.', ZS: 'Agree which SKUs to move or sell first.', DA: 'Sell or transfer the SKUs closest to expiry first.' } })
      ]
    },
    {
      id: 'lw', name: 'Lower Western', rm: 'Otieno Ouma', basis: 'Style taken from the Weekly Focus note and the Stawi Station note',
      areas: [['Lower Western North', 'Atieno Opiyo'], ['Lower Western South', 'Awino Onyango'], ['Kakamega', 'Shikuku Amukoye'], ['Butere', 'Khavere Ingosi'], ['Mumias', 'Wangila Ouma'], ['Vihiga', 'Kageha Mmbone'], ['Busia', 'Okumu Wandera'], ['Teso', 'Akello Emojong']],
      also: { AC: ['Support the lagging zones on repayment first.'], ZS: ['Stawi Station: finish socketing by Thursday.', 'Send the weekly KPI form by Friday noon.'] },
      prios: [
        P('p1', 'repaid', 'Repayment completion', 'Lift repayment to 70% by Saturday. Every TA reaches 70% on their own portfolio.', 70, 5, 45, {
          aud: { AC: 'Support lagging zones on repayment.', ZS: 'Joint visits for the largest arrears.', TA: 'Collect from the largest arrears first.' } }),
        P('p2', 'scoped', 'GL scoping', 'Scope 70% of target GLs by Friday.', 70, 4, 30, {
          aud: { AC: 'Track scoping by zone.', ZS: 'Check scoped lists with each TA.', TA: 'Scope the biggest GLs first.' } }),
        P('p3', 'glcalls', 'GL validation calls', 'Complete GL validation calls by Wednesday 11am, 10 each.', 10, 2, 25, {
          aud: { AC: 'Confirm ZS call lists.', ZS: 'Check calls before the deadline.', TA: 'Call before visiting.' } })
      ],
      duka: [
        P('d1', 'dsales', 'Duka cash sales', 'Each Duka Assistant sells KES 180,000 for cash by Friday, Stawi Station dukas first.', 180000, 4, 35, {
          aud: { AC: 'Compare duka sales by zone each morning.', ZS: 'Review each DA\'s sales against target daily.', DA: 'Sell for cash, seed and fertiliser first.' } }),
        P('d2', 'tms', 'TMS validations', 'Validate every transfer within a day: 20 each by Friday.', 20, 4, 35, {
          aud: { AC: 'Check no transfer waits more than a day.', ZS: 'Confirm transfers are validated the same day.', DA: 'Validate each transfer in TMS the day it arrives.' } }),
        P('d3', 'expiry', 'Seed expiry risk', 'Clear 6 seed SKUs at risk of expiry each by Friday.', 6, 4, 30, {
          aud: { AC: 'Agree transfers between zones for expiring seed.', ZS: 'Agree which SKUs to move or sell first.', DA: 'Sell or transfer the SKUs closest to expiry first.' } })
      ]
    },
    {
      id: 'nyz', name: 'Nyanza', rm: 'Achieng Awino', basis: 'Illustrative priorities: no Nyanza notes seen yet',
      areas: [['Nyanza North', 'Auma Odhiambo'], ['Nyanza South', 'Omondi Okoth'], ['Kisumu', 'Achieng Owuor'], ['Siaya', 'Otieno Ochieng'], ['Homa Bay', 'Akinyi Odera'], ['Migori', 'Odhiambo Ongeri'], ['Kisii', 'Kerubo Nyamweya'], ['Nyamira', 'Moraa Onsongo']],
      also: { AC: ['Keep one training day free in every zone.'], ZS: ['Share the enrolment list with TAs on Monday.'] },
      prios: [
        P('p1', 'clients', 'Client enrolment', 'Reach 10% of clients enrolled by Friday.', 10, 4, 40, {
          aud: { AC: 'Support zones below the Healthy Path.', ZS: 'Agree enrolment lists with TAs.', TA: 'Enrol within groups you already know.' } }),
        P('p2', 'repaid', 'Repayment', 'Lift repayment to 66% by Saturday.', 66, 5, 35, {
          aud: { AC: 'Watch zone repayment daily.', ZS: 'Joint visits for the largest arrears.', TA: 'Collect from the largest arrears first.' } }),
        P('p3', 'training', 'Training', 'All TAs and ZSs complete 3 training modules with an 80% pass rate.', 3, 4, 25, {
          aud: { AC: 'Protect training time.', ZS: 'Complete your own modules first.', TA: 'Finish a module a day.' } })
      ],
      duka: [
        P('d1', 'dsales', 'Duka cash sales', 'Each Duka Assistant sells KES 150,000 for cash by Friday.', 150000, 4, 50, {
          aud: { AC: 'Compare duka sales by zone each morning.', ZS: 'Review each DA\'s sales against target daily.', DA: 'Sell for cash, seed and fertiliser first.' } }),
        P('d2', 'tms', 'TMS validations', 'Validate 18 inventory transfers each in TMS by Friday.', 18, 4, 25, {
          aud: { AC: 'Check no transfer waits more than a day.', ZS: 'Confirm transfers are validated the same day.', DA: 'Validate each transfer in TMS the day it arrives.' } }),
        P('d3', 'invvar', 'Inventory variances', 'Resolve 5 inventory variances each by Friday.', 5, 4, 25, {
          aud: { AC: 'Follow up the largest variances in your area.', ZS: 'Check variances with the DA before Friday.', DA: 'Recount and resolve the largest variance first.' } })
      ]
    }
  ];
  // Coast is its own region in the architecture; until its RM sets priorities it starts from Mount Kenya's illustrative set
  (function () {
    var mk = REGION_DEFS[0];
    REGION_DEFS.splice(1, 0, { id: 'coast', name: 'Coast', rm: 'Mwanaisha Hamisi', basis: 'Illustrative priorities: starts from the Mount Kenya set', also: mk.also,
      prios: JSON.parse(JSON.stringify(mk.prios)), duka: JSON.parse(JSON.stringify(mk.duka)) });
  })();

  /* ---------- random helpers ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clip(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function sum(arr, f) { var s = 0; for (var i = 0; i < arr.length; i++) s += f ? f(arr[i], i) : arr[i]; return s; }

  var FIRST = ['Achieng', 'Wanjiru', 'Kiprop', 'Naliaka', 'Otieno', 'Mwende', 'Cheptoo', 'Barasa', 'Akinyi', 'Kamau', 'Nekesa', 'Wambui', 'Kibet', 'Atieno', 'Mutua', 'Chebet', 'Simiyu', 'Adhiambo', 'Njoroge', 'Auma', 'Kiplagat', 'Nafula', 'Omondi', 'Wairimu', 'Rotich', 'Awino', 'Nyambura', 'Juma', 'Faith', 'Brian', 'Grace', 'Peter', 'Mercy', 'Samuel', 'Esther', 'Joseph', 'Lucy', 'Daniel', 'Beatrice', 'Collins', 'Dorcas', 'Emmanuel', 'Hellen', 'Isaac', 'Joyce', 'Kennedy', 'Lilian', 'Moses'];
  var LAST = ['Mwangi', 'Odhiambo', 'Wekesa', 'Kiptoo', 'Mutiso', 'Ochieng', 'Karanja', 'Chelimo', 'Wafula', 'Onyango', 'Kimani', 'Langat', 'Masinde', 'Owino', 'Njuguna', 'Koech', 'Wanyama', 'Okoth', 'Gitau', 'Cheruiyot', 'Barasa', 'Opiyo', 'Maina', 'Sang', 'Mulwa', 'Anyango', 'Kariuki', 'Ruto', 'Nyaga', 'Akello'];
  var GROUP_NAMES = ['Tumaini', 'Umoja', 'Jipe Moyo', 'Harambee', 'Bidii', 'Amani', 'Imani', 'Upendo', 'Pamoja', 'Baraka', 'Neema', 'Furaha', 'Maendeleo', 'Nuru', 'Ushindi', 'Subira', 'Mwangaza', 'Tegemeo', 'Chemichemi', 'Faraja', 'Tujenge', 'Mshikamano', 'Juhudi', 'Matumaini', 'Kazi Bora', 'Shangwe', 'Wema', 'Tumani'];
  var VIL_A = ['Ki', 'Ka', 'Mu', 'Ng', 'Ol', 'Ch', 'Kap', 'Ndu', 'Mwa', 'Bu', 'Sia', 'Oya'];
  var VIL_B = ['lima', 'tungu', 'bogo', 'wera', 'ndiri', 'mbini', 'sabuli', 'tiet', 'nyoro', 'kembu', 'rongo', 'taru'];

  /* ---------- data generator ---------- */
  function generateData(seed) {
    var rng = mulberry32(seed || 20261109);
    function rand() { return rng(); }
    function randn() { var u = 0, v = 0; while (u === 0) u = rng(); while (v === 0) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
    function rint(a, b) { return a + Math.floor(rng() * (b - a + 1)); }
    function prob(x) { var f = Math.floor(x); return f + (rng() < x - f ? 1 : 0); }
    function pick(a) { return a[Math.floor(rng() * a.length)]; }
    var used = {};
    function personName() {
      for (var tries = 0; tries < 50; tries++) {
        var n = pick(FIRST) + ' ' + pick(LAST);
        if (!used[n]) { used[n] = 1; return n; }
      }
      var m = pick(FIRST) + ' ' + String.fromCharCode(65 + rint(0, 25)) + '. ' + pick(LAST);
      used[m] = 1; return m;
    }
    function village() { return pick(VIL_A) + pick(VIL_B); }

    var data = { regions: [], tas: [], byId: {}, seed: seed || 20261109 };
    var idc = 0, featuredDone = false, ARCHZ = archZones();

    REGION_DEFS.forEach(function (rd) {
      var region = { id: rd.id, name: rd.name, rm: rd.rm, basis: rd.basis, also: rd.also, areas: [] };
      // areas and zones as the regional architecture has them; zones with no territory are left out
      var codes = [], byCode = {};
      ARCHZ.forEach(function (z) { if (z.region !== rd.id || z.terr < 1) return; if (!byCode[z.area]) { byCode[z.area] = []; codes.push(z.area); } byCode[z.area].push(z); });
      codes.sort();
      var storyArea = codes.length - 1; // last area carries the weak zone
      codes.forEach(function (code, ai) {
        var area = { id: rd.id + '-a' + (ai + 1), name: code, code: code, ac: personName(), zones: [], regionId: rd.id };
        byCode[code].forEach(function (az, zi) {
          var zoneEffect = (ai === storyArea && zi === 1) ? 0.58 : 0.82 + rand() * 0.36;
          var zone = { id: area.id + '-z' + (zi + 1), name: az.name, zs: personName(), tas: [], areaId: area.id, regionId: rd.id, effect: zoneEffect,
            mtc: az.mtc, minRepaid: az.minRepaid, dukaDay: az.dukaDay, variant: az.variant, nTA: az.ta, nIC: az.ic, nVac: Math.max(0, az.terr - az.ta - az.ic) };
          for (var ti = 0; ti < az.terr; ti++) {
            var staff = ti < az.ta ? 'TA' : ti < az.ta + az.ic ? 'IC' : 'vacant';
            var featured = !featuredDone && rd.id === 'mkc' && staff === 'TA' && az.terr >= 3 && ti === 1;
            if (featured) featuredDone = true;
            var f = clip((1 + 0.22 * randn()) * zoneEffect, 0.3, 1.7);
            if (featured) f = 0.86;
            var S = { clients: rint(340, 460), groups: rint(85, 115), scoped: 25 }; // one GL per group
            var due = Math.round(rint(2000000, 2900000) / 1000) * 1000;
            var A0 = {
              clients: Math.round(S.clients * clip(0.030 + 0.011 * randn(), 0.005, 0.07)),
              groups: Math.round(S.groups * clip(0.036 + 0.014 * randn(), 0.005, 0.08)),
              scoped: Math.round(S.scoped * clip(0.41 + 0.08 * randn(), 0.15, 0.7)),
              repaid: Math.round(due * clip(0.58 + 0.07 * randn(), 0.35, 0.78) / 1000) * 1000,
              hvc: 0, glcalls: 0, duka: 0, trees: 0, aggr: 0, training: rint(0, 2)
            };
            var pool = {
              clients: Math.round(S.clients * (0.35 + rand() * 0.55)),
              groups: Math.round(S.groups * (0.25 + rand() * 0.45)),
              scoped: Math.max(1, S.scoped - A0.scoped)
            };
            var daily = {};
            Object.keys(METRICS).forEach(function (mk) {
              if (ownedByDA(mk) || mk === 'trees' || mk === 'aggr' || mk === 'contact' || mk === 'sales') return;
              var arr = [];
              for (var di = 0; di < 6; di++) {
                var dayF = di === 5 ? 0.4 : 1;
                var noise = clip(1 + 0.35 * randn(), 0.2, 2.2);
                var v = METRICS[mk].mean * f * dayF * noise;
                if (mk === 'repaid') v = Math.round(v / 500) * 500;
                else if (mk === 'training') v = rng() < METRICS[mk].mean * f * dayF ? 1 : 0;
                else v = prob(v);
                arr.push(v);
              }
              daily[mk] = arr;
            });
            Object.keys(METRICS).forEach(function (mk) { if (ownedByDA(mk) || mk === 'contact') daily[mk] = [0, 0, 0, 0, 0, 0]; });
            ['trees', 'aggr'].forEach(function (mk) {
              var hr2 = hashRng('nm|' + rd.id + ai + zi + ti + mk), arr2 = [];
              for (var di = 0; di < 6; di++) { var x2 = METRICS[mk].mean * f * (di === 5 ? 0.4 : 1) * clip(1 + 0.35 * gauss('nmg|' + rd.id + ai + zi + ti + mk + di), 0.2, 2.2), fl2 = Math.floor(x2); arr2.push(fl2 + (hr2() < x2 - fl2 ? 1 : 0)); }
              daily[mk] = arr2;
            });
            // credit sales and the HVC client list come from their own hash streams, so no other number moves
            var hk = rd.id + ai + zi + ti, hs4 = hashRng('sales|' + hk);
            S.sales = az.mtc || 1500000; // the zone's minimum territory credit is each territory's season credit target
            A0.sales = Math.round(S.sales * clip(0.32 + 0.08 * gauss('sa0|' + hk), 0.12, 0.6) / 1000) * 1000;
            pool.sales = Math.max(0, S.sales - A0.sales);
            daily.sales = [0, 1, 2, 3, 4, 5].map(function (di) { return Math.round(METRICS.sales.mean * f * (di === 5 ? 0.4 : 1) * clip(1 + 0.35 * gauss('sd|' + hk + '|' + di), 0.2, 2.2) / 500) * 500; });
            var hvcClients = 18 + Math.floor(hs4() * 23); // 18 to 40 HVC clients each
            // duka work belongs to the zone's Duka Assistants
            // training can never pass 4 modules in total
            var tcap = 4 - A0.training, ts = 0;
            daily.training = daily.training.map(function (v) { var k = Math.min(v, Math.max(0, tcap - ts)); ts += k; return k; });
            var village1 = village();
            var gl = [];
            var gcount = 25; // about 25 groups (GLs) per TA
            for (var gi = 0; gi < gcount; gi++) {
              var members = rint(8, 24);
              gl.push({
                name: GROUP_NAMES[(gi + ti * 7 + zi * 3) % GROUP_NAMES.length],
                village: gi % 3 === 0 ? village1 : village(),
                members: members,
                unenrolled: Math.round(members * rand() * 0.6),
                arrears: rng() < 0.7 ? Math.round(rint(4000, 70000) / 500) * 500 : 0,
                lastContact: rint(3, 70)
              });
              var hc = hashRng('contact|' + rd.id + ai + zi + ti + gi), cd = -1;
              for (var cdi = 0; cdi < 6 && cd < 0; cdi++) if (hc() < 0.11 * clip(f, 0.4, 1.4) * (cdi === 5 ? 0.5 : 1)) cd = cdi;
              gl[gl.length - 1].contactDay = cd; // day this week the group was reached (-1 = not yet)
            }
            if (staff === 'vacant') Object.keys(daily).forEach(function (mk) { daily[mk] = [0, 0, 0, 0, 0, 0]; }); // nobody works a vacant territory this week
            var ta = {
              id: 'ta' + (++idc), name: staff === 'vacant' ? 'Vacant' : featured ? 'Doreen Achieng' : personName(), staff: staff, vacant: staff === 'vacant',
              regionId: rd.id, areaId: area.id, zoneId: zone.id, territory: az.name + ' T' + (ti + 1), village: village1,
              f: f, season: S, due: due, A0: A0, pool: pool, daily: daily, groups: gl, hvcClients: hvcClients
            };
            if (featured) used['Doreen Achieng'] = 1;
            zone.tas.push(ta);
            data.tas.push(ta);
            data.byId[ta.id] = ta;
          }
          area.zones.push(zone);
          data.byId[zone.id] = zone;
        });
        region.areas.push(area);
        data.byId[area.id] = area;
      });
      data.regions.push(region);
      data.byId[region.id] = region;
    });
    // Stawi Stations: two per zone. Tree and chick orders and their stages are illustrative, from their own hash streams.
    data.regions.forEach(function (rg) { rg.areas.forEach(function (ar) { ar.zones.forEach(function (zn) {
      var hs = hashRng('stawiname|' + zn.id), st = [0, 1].map(function () { return 'Stawi ' + VIL_A[Math.floor(hs() * VIL_A.length)] + VIL_B[Math.floor(hs() * VIL_B.length)]; });
      zn.stawi = st;
      zn.tas.forEach(function (t, ti) {
        var hr3 = hashRng('stawi|' + t.id);
        t.stawi = st[ti % 2]; t.chickShare = 0.3 + hr3() * 0.35; t.collectF = 0.45 + hr3() * 0.45; t.distF = 0.4 + hr3() * 0.55;
      });
    }); }); });
    // Duka Assistants: a separate branch under the zone, two per zone, generated last
    data.das = [];
    var dn = 0;
    data.regions.forEach(function (rg) { rg.areas.forEach(function (ar) { ar.zones.forEach(function (zn) {
      zn.das = [0].map(function (k) { // one Duka Assistant per zone: each zone has one duka
        var id = 'da' + (++dn), f = clip((1 + 0.18 * gauss('dof|' + id)) * zn.effect, 0.35, 1.6), hr = hashRng('dod|' + id), dd = {}, a0 = {};
        Object.keys(METRICS).forEach(function (mk) {
          if (!ownedByDA(mk)) return;
          var arr = [], mf = clip(1 + 0.2 * gauss('dm|' + id + '|' + mk), 0.5, 1.5);
          for (var di = 0; di < 6; di++) {
            var x = METRICS[mk].mean * f * mf * DAYF[di] * clip(1 + 0.3 * gauss('dd|' + id + '|' + mk + '|' + di), 0.3, 2);
            if (METRICS[mk].unit === 'KES') arr.push(Math.round(x / 500) * 500);
            else { var fl = Math.floor(x); arr.push(fl + (hr() < x - fl ? 1 : 0)); }
          }
          dd[mk] = arr; a0[mk] = 0;
        });
        var usual = {}; Object.keys(dd).forEach(function (mk) { usual[mk] = Math.round(dd[mk].reduce(function (a, b) { return a + b; }, 0) * clip(1 + 0.12 * gauss('du|' + id + '|' + mk), 0.7, 1.3)); });
        var o = { usual: usual, id: id, name: personName(), role: 'DA', regionId: rg.id, areaId: ar.id, zoneId: zn.id, territory: null, f: f, season: {}, due: 0, A0: a0, pool: {}, daily: dd, groups: [], dukas: [] };
        var dk = ['Agrovet', 'Farm Shop', 'Stores', 'Duka', 'Agro Centre', 'Traders'];
        for (var j = 0; j < 6; j++) { var vv = village(); o.dukas.push({ name: vv + ' ' + dk[(j + k) % dk.length], village: vv }); }
        o.patch = o.dukas[0].village + ' to ' + o.dukas[5].village;
        data.das.push(o); data.byId[id] = o; return o;
      });
    }); }); });
    return data;
  }

  function defaultPriorities(regionId) {
    var rd = REGION_DEFS.filter(function (r) { return r.id === regionId; })[0];
    return JSON.parse(JSON.stringify(rd.prios));
  }
  /* the Duka Assistants' own set: separate measures, separate weights totalling 100 */
  function defaultDukaPriorities(regionId) {
    var rd = REGION_DEFS.filter(function (r) { return r.id === regionId; })[0];
    return JSON.parse(JSON.stringify(rd.duka || []));
  }

  /* ---------- per-TA, per-priority calculation ---------- */
  function paceAt(d, dl) { return Math.min(1, (d + 1) / (dl + 1)); }

  /* the data set a measure reads, for one person: the base of a percentage and the weight of a data-led split */
  function dataOf(o, p) {
    var of = METRICS[p.metric].of;
    if (of === 'season') return (o.season && o.season[p.metric]) || 0;
    if (of === 'due') return o.due || 0;
    if (of === 'hvcs') return o.hvcClients || 0;
    if (of === 'gls') return (o.groups || []).length;
    if (of === 'dukas') return (o.dukas || []).length;
    if (of === 'usual') return (o.usual && o.usual[p.metric]) || 0;
    if (of === 'flagged') return flaggedGroups(o, p).length;
    return null;
  }
  /* what was done in the weeks of a longer priority before the planned week (prototype: made up from the person's
     usual pace on its own hash stream). A % of the season target or the amount due already counts it in its standing. */
  function priorWeeks(o, p) {
    var k = wkNoOf(p), ek = kindOf(p);
    if (k <= 1 || ek === 'season' || ek === 'rate' || ek === 'rule') return 0;
    if (o.prior && o.prior[p.metric] != null) return o.prior[p.metric]; // real results for the weeks before, when the data has them
    var perf = clip(1 + 0.12 * gauss('pw|' + o.id + '|' + p.metric), 0.55, 1.5), v = typicalWeek(o, p.metric) * (k - 1) * perf;
    return METRICS[p.metric].unit === 'KES' ? Math.round(v / 500) * 500 : Math.round(v);
  }
  function hoursPerUnit(o, metric) { return METRICS[metric].hrs / clip(o.f || 1, 0.6, 1.5); } // the person's usual pace

  function calcTA(ta, p, d, baseOv) {
    var m = METRICS[p.metric], S = null, base, ek = kindOf(p), md = modeOf(p);
    if (ek === 'season') { S = ta.season[p.metric]; base = p.target / 100 * S; }
    else if (ek === 'rate') { S = ta.due; base = p.target / 100 * S; }
    else if (ek === 'rule') { var fl = flaggedGroups(ta, p); S = fl.length; base = md === 'pct' ? Math.ceil(p.target / 100 * S - 1e-9) : Math.min(p.target, S); }
    else if (ek === 'share') { S = dataOf(ta, p) || 0; base = Math.ceil(p.target / 100 * S - 1e-9); }
    else { base = p.target; }
    if (baseOv != null) base = baseOv; // this person's part of a zone, area or region target
    // what was done before this week only counts against a season or portfolio percentage
    var A0 = ek === 'season' || ek === 'rate' ? (ta.A0[p.metric] || 0) : 0;
    var gain = priorWeeks(ta, p), wkGain = 0;
    if (ek === 'rule') gain = Math.min(base, fl.filter(function (g) { return g.contactDay >= 0 && g.contactDay <= d; }).length);
    else for (var i = 0; i <= d; i++) wkGain += ta.daily[p.metric][i];
    gain += wkGain;
    var raw = base - A0;
    var need = Math.max(0, raw);
    var pp = pacePeriod(p, d), pace = pp.now;
    var expected = need * pace;
    var distance = gain - expected;
    var remaining = Math.max(0, need - gain);
    // the week's job: reach the pace line by the end of this week (the whole need when this is the last week)
    var wkRaw = raw > 0 ? raw * pp.endWk : raw, wkRemaining = Math.max(0, wkRaw - gain);
    var progress = need > 0 ? Math.min(1, gain / need) : 1;
    var paceProg = need > 0 ? Math.min(1, gain / Math.max(1e-9, need * pace)) : 1;
    var poolLeft = ek === 'season' ? Math.max(0, (ta.pool[p.metric] || 0) - gain) : Infinity;
    var c = {
      pid: p.id, metric: p.metric, kind: ek, mode: md, S: S, base: base, A0: A0, raw: raw, need: need, gain: gain, wkGain: wkGain,
      pace: pace, expected: expected, distance: distance, remaining: remaining, wkRaw: wkRaw, wkRemaining: wkRemaining, weeks: pp.W, wkNo: pp.k,
      progress: progress, paceProg: paceProg, poolLeft: poolLeft, ask: wkRemaining, above: Math.max(0, gain - need), type: typeOf(p), level: levelOf(p)
    };
    if (ek === 'rule') { c.flagged = fl; c.days = p.days || 30; c.d0 = d; }
    c.status = statusOf(c);
    return c;
  }

  /* a rule priority reads the visit data: which of this TA's groups match the rule at the start of the week */
  function flaggedGroups(ta, p) {
    var days = p.days || 30;
    return (ta.groups || []).filter(function (g) { return g.lastContact >= days; }).sort(function (a, b) { return b.lastContact - a.lastContact; });
  }
  function naCalc(p) {
    return { pid: p.id, metric: p.metric, kind: 'count', S: null, base: 0, A0: 0, raw: 0, need: 0, gain: 0, pace: 1, expected: 0, distance: 0, remaining: 0, progress: 1, paceProg: 1, poolLeft: 0, ask: 0, status: 'done', na: true };
  }
  /* Duka priorities are carried by Duka Assistants: a unit above the TA is read from its zones' assistants, a single TA carries nothing */
  function daRowsFor(rows) {
    if (rows.length && rows[0].isDA) return rows;
    if (rows.length === 1) return [];
    var seen = {}, out = [];
    rows.forEach(function (r) { if (!seen[r.zone.id]) { seen[r.zone.id] = 1; (r.das || []).forEach(function (d) { out.push(d); }); } });
    return out;
  }
  function statusOf(c) {
    if (c.need <= 0) return 'done';
    if (c.gain >= c.need) return 'done';
    var r = c.distance / c.need;
    if (r >= 0.08) return 'ahead';
    if (r >= -0.08) return 'on';
    if (r >= -0.25) return 'slip';
    if (r >= -0.5) return 'behind';
    return 'critical';
  }

  /* Share a unit's remaining gap for the week between its TAs (a zone by default; an area or the region when the
     target is set there). Surplus counts: a TA ahead of their part lowers the unit's gap. Only TAs behind their own
     part carry it, and nobody is asked for more than their own shortfall or the farmers they still have left. */
  function allocateZone(rows, pid) {
    var gap = Math.max(0, sum(rows, function (r) { return r.calcs[pid].wkRaw - r.calcs[pid].gain; }));
    var cands = [];
    rows.forEach(function (r) {
      var c = r.calcs[pid];
      var own = c.wkRaw - c.gain;
      c.ask = 0;
      if (own > 1e-9 && !r.ta.vacant) { var cap = Math.min(own, c.poolLeft); /* a vacant territory cannot take a share */ cands.push({ c: c, cap: cap, w: isFinite(c.poolLeft) ? Math.max(0.5, c.poolLeft) : own, got: 0 }); }
    });
    var left = gap, active = cands.slice(), guard = 0;
    while (left > 1e-6 && active.length && guard++ < 20) {
      var W = sum(active, function (a) { return a.w; }), used = 0, next = [];
      active.forEach(function (a) {
        var give = Math.min(left * a.w / W, a.cap - a.got);
        a.got += give; used += give;
        if (a.cap - a.got > 1e-6) next.push(a);
      });
      left -= used; active = next;
      if (used < 1e-9) break;
    }
    cands.forEach(function (a) { a.c.ask = a.got; a.c.share = gap > 0 ? a.got / gap : 0; });
    var need = sum(rows, function (r) { return r.calcs[pid].need; }), gain = sum(rows, function (r) { return r.calcs[pid].gain; });
    return { gap: gap, unabsorbed: Math.max(0, left), gross: sum(cands, function (a) { return a.c.wkRaw - a.c.gain; }), met: need > 0 && gain >= need - 1e-6, need: need, gain: gain,
      behind: rows.filter(function (r) { return r.calcs[pid].remaining > 1e-6; }).length, n: rows.length };
  }

  /* ---------- splitting a target above the TA down the hierarchy ---------- */
  function kidsOf(u) { return u.areas || u.zones || u.tas || null; }
  function tasOf(u) { var k = kidsOf(u); return !k ? [u] : u.tas ? u.tas : [].concat.apply([], k.map(tasOf)); }
  function unitsAt(region, level) {
    if (level === 'region') return [region];
    if (level === 'area') return region.areas;
    if (level === 'zone') return [].concat.apply([], region.areas.map(function (a) { return a.zones; }));
    return [];
  }
  /* the target for one unit at the priority's level: a % of the unit's own data set, or the number the RM set for each unit */
  function unitTarget(u, p) {
    if (modeOf(p) === 'pct') return p.target / 100 * sum(tasOf(u), function (t) { return dataOf(t, p) || 0; });
    return p.target;
  }
  /* split an amount down to each TA: by the data (each unit's share of the data set; equal when the measure has none),
     or as the RM, AC or ZS set it for the units under them (splits[pid][unitId] = {childId: amount}) */
  function splitDown(u, amount, p, splits, out, src) {
    var kids = kidsOf(u);
    if (!kids) { out[u.id] = amount; return; }
    var ov = splits && splits[p.id] && splits[p.id][u.id], ws;
    if (ov) ws = kids.map(function (k) { return Math.max(0, +ov[k.id] || 0); });
    if (!ov || sum(ws) <= 0) ws = kids.map(function (k) { var w = sum(tasOf(k), function (t) { var x = dataOf(t, p); return x == null ? 1 : x; }); return w; });
    var W = sum(ws);
    kids.forEach(function (k, i) {
      var a = W > 0 ? amount * ws[i] / W : amount / kids.length;
      if (src) src[k.id] = { amount: a, set: !!ov };
      splitDown(k, a, p, splits, out, src);
    });
  }
  /* the split of one priority for a region: each unit's amount, and whether someone set it or it follows the data */
  function splitOf(region, p, splits) {
    var lv = levelOf(p), out = {}, src = {};
    if (lv === 'ta') return null;
    unitsAt(region, lv).forEach(function (u) { var t = unitTarget(u, p); src[u.id] = { amount: t, set: false, top: true }; splitDown(u, t, p, splits, out, src); });
    return { level: lv, ta: out, units: src };
  }

  /* ---------- weights to time, then time to a day-by-day plan ---------- */
  function hrsFor(metric, units) { return units * METRICS[metric].hrs; }
  function hTxt(h) { var x = Math.round(h * 4) / 4; return (x % 1 ? x.toFixed(2).replace(/0$/, '') : x) + ' h'; }
  /* a pace in plain words: minutes per visit, or KES per hour */
  function paceWords(metric, hpu) {
    var m = METRICS[metric];
    if (m.unit === 'KES') return 'about KES ' + (Math.round(1 / hpu / 1000) * 1000).toLocaleString('en-US') + ' an hour';
    var one = m.unit.replace(/s$/, ''), mins = hpu * 60;
    return mins < 90 ? 'about ' + Math.round(mins / 5) * 5 + ' minutes a ' + one : 'about ' + (Math.round(hpu * 4) / 4) + ' h a ' + one;
  }

  function planTA(row, prios, d, opts) {
    opts = opts || {};
    var days = [];
    for (var i = d + 1; i <= 5; i++) days.push(i);
    // fixed duties (training, meetings, travel) come off every day before priorities share the rest
    var capF = row.ta.vacant ? 0 : Math.max(0, Math.min(1, (WEEK_HOURS - (opts.fixedHours || 0)) / WEEK_HOURS)); // a vacant territory has no hours
    var busy = opts.busy || {}, busyH = function (di) { return sum(busy[di] || [], function (x) { return x.hours; }); };
    // a must-do scheduled on a day (a meeting, say) takes its hours before the priorities share the rest
    var dayCap = function (di) { return Math.max(0, Math.round(DAY_CAP[di] * capF * 4) / 4 - busyH(di)); };
    var Hrem = sum(days, dayCap);

    var TRV = opts.travelH != null ? opts.travelH : TRAVEL_H; // movement time per place, set by an admin
    var lane = !!row.isDA, inLane = function (p) { return ownedByDA(p.metric) === lane; };
    var wTA = sum(prios, function (p) { return inLane(p) ? p.weight : 0; }) || 100;
    var paceH = function (p) { return hoursPerUnit(row.ta, p.metric); };
    // 1. what each priority still needs this week, in units and in hours at this person's usual pace
    var items = prios.map(function (p) {
      var c = row.calcs[p.id];
      var ask = opts.met === p.id ? 0 : c.ask;
      // work happens in whole groups, calls, visits and SKUs; only KES amounts are continuous
      var whole = METRICS[p.metric].unit !== 'KES', needUnits = whole ? (ask > 1e-6 ? Math.ceil(ask - 1e-6) : 0) : ask;
      var pu = paceH(p), needH = needUnits * pu;
      return { pid: p.id, p: p, weight: p.weight, ask: ask, needUnits: needUnits, whole: whole, needH: needH, pace: pu, type: typeOf(p),
        met: whole ? needUnits < 1 : ask < 1000, // met when less than one unit (or KES 1,000) is still owed
        daOwned: ownedByDA(p.metric), baseBudget: inLane(p) ? Hrem * p.weight / wTA : 0, budget: 0, alloc: 0, overdue: false };
    });

    // 2. hours follow what is still needed. Each day, travel comes off first; then each open priority gets what it
    //    still needs. When the day is too short, the weights decide the split, leaning to the nearest deadline.
    //    A small remainder is finished in one go rather than split across days.
    var open = items.filter(function (it) { return !it.met && it.needUnits > 1e-9 && inLane(it.p); });
    var activeW = sum(open, function (it) { return it.weight; });
    items.forEach(function (it) {
      it.overdue = d >= it.p.deadline && !it.met;
      it.alloc = 0; it.placedUnits = 0; it.unscheduled = 0; it.short = 0; it.shortUnits = 0; it.byDay = {}; it.left = open.indexOf(it) >= 0 ? it.needH : 0;
      it.stretchH = 0; it.stretchByDay = {}; it.stretchCap = it.type === 'floor' && inLane(it.p) ? STRETCH * it.baseBudget : 0;
      if (it.met) it.needUnits = 0; // under KES 1,000 left counts as met: nothing to plan
    });
    var q4 = function (x) { return Math.floor(x * 4 + 1e-9) / 4; };
    var travel = {}, spare = {}, field = {};
    days.forEach(function (di) {
      var c = dayCap(di), el = open.filter(function (it) { return (it.overdue || di <= it.p.deadline) && it.left > 0.01; });
      field[di] = el.filter(function (it) { return !DESK[it.p.metric]; }).length;
      var tr = Math.min(c, TRV * field[di]), net = c - tr, left = net;
      travel[di] = el.length ? tr : 0;
      if (!el.length) { spare[di] = c; return; }
      var daysTo = function (it) { return it.overdue ? 1 : days.filter(function (x) { return x >= di && x <= it.p.deadline; }).length || 1; };
      // small remainders first, in one go
      el.forEach(function (it) { if (it.left <= 1.5 && it.left <= left + 1e-9) { var hh = Math.min(left, Math.ceil(it.left * 4 - 1e-9) / 4); it.byDay[di] = (it.byDay[di] || 0) + hh; it.alloc += hh; it.left = Math.max(0, it.left - hh); left -= hh; } });
      // then the weights (and how near each deadline is) share what is left, nobody getting more than they need
      var act = el.filter(function (it) { return it.left > 0.01; }), guard = 0;
      while (left > 0.24 && act.length && guard++ < 12) {
        var W = sum(act, function (it) { return it.weight / daysTo(it); }), used = 0;
        act.forEach(function (it) {
          var share = W > 0 ? left * (it.weight / daysTo(it)) / W : left / act.length;
          var hh = Math.min(Math.ceil(it.left * 4 - 1e-9) / 4, q4(share));
          if (hh < 0.25 && it.left > 0.25) return;
          if (hh <= 1e-9) return;
          it.byDay[di] = (it.byDay[di] || 0) + hh; it.alloc += hh; it.left = Math.max(0, it.left - hh); used += hh;
        });
        left -= used; act = act.filter(function (it) { return it.left > 0.01; });
        if (used < 1e-9) {
          // quarter-hour rounding left a sliver: give it to the heaviest priority still short
          var top = act.slice().sort(function (a, b) { return b.weight - a.weight; })[0];
          if (top && left >= 0.25) { var hx = Math.min(q4(left), Math.ceil(top.left * 4 - 1e-9) / 4); top.byDay[di] = (top.byDay[di] || 0) + hx; top.alloc += hx; top.left = Math.max(0, top.left - hx); left -= hx; }
          else break;
        }
      }
      spare[di] = Math.max(0, left);
    });
    // spare time on a day: stretch work on floor priorities (sales, enrolment, collections) that are open that day,
    // up to a quarter of their weighted share, by weight
    days.forEach(function (di) {
      var c = spare[di]; if (c < 0.5) return;
      var fl = items.filter(function (it) { return it.stretchCap - it.stretchH > 0.24 && di <= it.p.deadline && it.left <= 0.01; });
      if (!fl.length) return;
      if (!travel[di] && fl.some(function (it) { return !DESK[it.p.metric]; })) { var t0 = Math.min(c, TRV); travel[di] = t0; c -= t0; }
      var W = sum(fl, function (it) { return it.weight; });
      fl.forEach(function (it) {
        var hh = Math.min(q4(c * it.weight / W), q4(it.stretchCap - it.stretchH));
        if (hh < 0.25) return;
        it.stretchByDay[di] = hh; it.stretchH += hh;
      });
      spare[di] = Math.max(0, spare[di] - (travel[di] && !field[di] ? travel[di] : 0) - sum(fl, function (it) { return it.stretchByDay[di] || 0; }));
    });
    // spread what is owed over the hours each priority got: whole units except KES, at the person's own pace;
    // when the week was too short, only what fits is placed and the rest shows as cut
    var unitsBy = {};
    items.forEach(function (it) {
      var ds = Object.keys(it.byDay).map(Number), u = {};
      it.budget = it.alloc;
      if (!ds.length) { it.unscheduled = it.met ? 0 : it.needUnits; unitsBy[it.pid] = u; return; }
      var fits = it.whole ? Math.min(it.needUnits, Math.floor(it.alloc / it.pace + 0.25)) : Math.min(it.needUnits, it.alloc / it.pace);
      if (it.whole && fits < 1 && it.needUnits >= 1) fits = 1; // at least the one task the hours were given for
      if (!it.whole) ds.forEach(function (di) { u[di] = fits * it.byDay[di] / it.alloc; });
      else {
        var given = 0, rem = ds.map(function (di) { var x = fits * it.byDay[di] / it.alloc, f = Math.floor(x + 1e-9); u[di] = f; given += f; return { di: di, r: x - f }; });
        rem.sort(function (a, b) { return (b.r - a.r) || (a.di - b.di); });
        for (var q = 0; q < fits - given; q++) u[rem[q % rem.length].di]++;
      }
      var nm = it.whole ? (it.p.norm || 0) : 0;
      if (nm > 0) {
        ds.sort(function (a, b) { return a - b; });
        ds.forEach(function (di, j) {
          while (u[di] < nm) {
            var donor = null;
            ds.slice(j + 1).forEach(function (dj) { if (u[dj] > nm && (donor === null || u[dj] > u[donor])) donor = dj; });
            if (donor === null) ds.slice(j + 1).forEach(function (dj) { if (u[dj] > 0 && (donor === null || dj > donor)) donor = dj; });
            if (donor === null) break;
            u[donor]--; u[di]++;
          }
        });
        it.norm = nm;
      }
      it.placedUnits = sum(ds, function (di) { return u[di]; });
      it.unscheduled = Math.max(0, it.needUnits - it.placedUnits);
      unitsBy[it.pid] = u;
    });
    items.forEach(function (it) {
      it.implied = it.placedUnits > 1e-9 ? it.alloc / it.placedUnits : 0; // hours per unit this plan gives
      it.short = Math.max(0, it.needH - it.alloc); it.shortUnits = it.unscheduled;
      it.topUp = 0; it.released = it.met ? it.baseBudget : 0;
      it.gained = it.met ? 0 : Math.max(0, it.alloc - it.baseBudget);
      it.stretchUnits = it.stretchH > 0 ? (it.whole ? Math.floor(it.stretchH / it.pace) : it.stretchH / it.pace) : 0;
    });
    var placed = {};
    items.forEach(function (it) {
      placed[it.pid] = Object.keys(it.byDay).map(function (di) { return { di: +di, units: unitsBy[it.pid][di] || 0, hours: it.byDay[di] }; });
      placed[it.pid + ':stretch'] = Object.keys(it.stretchByDay).map(function (di) { var h = it.stretchByDay[di]; return { di: +di, units: it.whole ? Math.floor(h / it.pace + 1e-9) : h / it.pace, hours: h, stretch: true }; });
    });
    var order2 = items.filter(function (it) { return it.alloc > 0 || it.stretchH > 0; })
      .sort(function (a, b) { return (b.overdue - a.overdue) || (a.p.deadline - b.p.deadline) || (b.weight - a.weight); });

    // 3. hours that nothing needs go to groups nobody has contacted for six weeks, one hour each, each group once
    var ruleOn = prios.some(function (p) { return p.metric === 'contact'; }); // a contact rule already covers these groups
    var ageing = ruleOn || lane ? [] : row.ta.groups.filter(function (g) { return g.lastContact >= AGEING_DAYS; }).sort(function (a, b) { return b.lastContact - a.lastContact; });
    var ageBlocks = {}, ai = 0, cap = {};
    days.forEach(function (di) {
      var c = spare[di] || 0;
      if (ai < ageing.length && !travel[di] && c >= 1 + TRV - 1e-9) { travel[di] = TRV; c -= TRV; }
      while (ai < ageing.length && c >= 1 - 1e-9) { (ageBlocks[di] = ageBlocks[di] || []).push(ageing[ai++]); c -= 1; }
      cap[di] = c;
    });
    var spareDays = days;
    var ageH = ai;
    var free = sum(spareDays, function (di) { return cap[di]; });
    var ptr = {}, lastK = {};
    var dayPlans = days.map(function (di) {
      var blocks = [], clock = 0, c = dayCap(di), places = [];
      var parts = [];
      order2.forEach(function (it) { parts.push([it, false]); });
      order2.forEach(function (it) { if (it.stretchH > 0) parts.push([it, true]); });
      parts.forEach(function (pr) {
        var it = pr[0], st = pr[1];
        var bit = placed[it.pid + (st ? ':stretch' : '')].filter(function (x) { return x.di === di; })[0];
        if (!bit || bit.hours < 0.05) return;
        if (st && bit.units < 1e-9) bit.units = it.whole ? 1 : bit.units;
        var units = bit.units, hours = bit.hours, cont = !st && it.whole && units < 1e-9;
        var k = cont ? (lastK[it.pid] || 0) : (ptr[it.pid] || 0);
        var p2 = cont ? (function () { var o = {}; o[it.pid] = k; return o; })() : ptr;
        var act = actionFor(row.ta, it.p, cont ? 1 : units, hours, p2, row.calcs[it.pid], it, Hrem);
        if (!cont) lastK[it.pid] = k;
        var text = st ? 'Above target: ' + act.text.charAt(0).toLowerCase() + act.text.slice(1) : cont ? 'Keep going: ' + act.text.charAt(0).toLowerCase() + act.text.slice(1) : act.text;
        var dueToday = !it.overdue && di === it.p.deadline;
        var why = st ? 'What this week needs is already planned. The target is a floor, so spare time goes to more of it, up to a quarter of its weighted share'
          : hours + ' h on ' + DAYS[di] + ', at your usual pace of ' + paceWords(it.p.metric, it.pace);
        blocks.push({ pid: st ? it.pid + ':stretch' : it.pid, stretch: st, title: it.p.title, metric: it.p.metric, hours: hours, units: units, k: k, text: text, who: act.who, where: act.where,
          reasons: [why].concat(st ? [] : act.reasons).concat(dueToday && !st ? ['Due today' + (it.p.metric === 'glcalls' && it.p.deadline === 2 ? ' by 11am' : '')] : []),
          part: di === 5 ? 'Morning' : (clock + hours / 2 < 3.5 ? 'Morning' : 'Afternoon'), overdue: it.overdue, due: it.p.deadline });
        if (!DESK[it.p.metric] && act.where && places.indexOf(act.where) < 0) places.push(act.where);
        clock += hours;
      });
      (ageBlocks[di] || []).forEach(function (g) {
        blocks.push({ pid: 'ageing', title: 'Ageing check-ins', metric: null, hours: 1, units: null, group: g.name, who: [g.name + ' group'], where: g.village,
          text: 'Check in with ' + g.name + ' (' + g.lastContact + ' days since last contact)',
          reasons: ['No priority needs this time, so it goes to groups nobody has contacted for six weeks (42 days) or more'], part: 'Afternoon', overdue: false });
        if (places.indexOf(g.village) < 0) places.push(g.village);
      });
      (busy[di] || []).slice().reverse().forEach(function (x) {
        blocks.unshift({ pid: 'must', k: x.mid, mid: x.mid, title: 'Must-do', metric: null, hours: x.hours, units: null, who: x.who, where: x.where, text: x.text, lead: x.lead, output: x.output || 'Held',
          reasons: ['Scheduled by ' + x.lead + '. It takes ' + x.hours + ' h of the day before the weights share out the rest'], part: 'Morning', overdue: false, dueDay: x.due });
      });
      if (travel[di] > 1e-9) blocks.unshift({ pid: 'travel', title: 'Travel', metric: null, hours: travel[di], units: null, who: ['You'], where: places.join(', '),
        text: places.length > 1 ? 'Travel between ' + places.slice(0, -1).join(', ') + ' and ' + places[places.length - 1] : 'Travel to ' + (places[0] || 'the field') + ' and back',
        reasons: ['Travel counts inside the working day: about ' + Math.round(TRV * 60) + ' minutes for each place visited (set by an admin)'], part: 'Through the day', overdue: false });
      return { i: di, label: DAYS[di], date: DAY_DATES[di], cap: c + busyH(di), blocks: blocks, used: Math.round(sum(blocks, function (b) { return b.hours; }) * 100) / 100 };
    });
    var travelH = sum(days, function (di) { return travel[di] || 0; });
    return { days: dayPlans, Hrem: Hrem, items: items, free: free, ageHours: ageH, activeW: activeW, travelH: travelH,
      unscheduled: items.filter(function (it) { return it.unscheduled > 1e-6; }) };
  }

  /* the sentence for a block of a given size, used when someone edits a block's hours */
  function blockText(ta, p, units, k, calc) {
    var ptr = {}; ptr[p.id] = k || 0;
    return actionFor(ta, p, units, 0, ptr, calc || { gain: 0 }, { budget: 0, gained: 0, topUp: 0, overdue: false }, 0).text;
  }

  /* where a group of TAs will really spend their time, against what the RM's weights say */
  function focusOf(rows, prios) {
    var items = prios.map(function (p, i) {
      var agg = aggregate(rows, p);
      return {
        pid: p.id, p: p, weight: p.weight, agg: agg, daOwned: ownedByDA(p.metric),
        alloc: sum(rows, function (r) { return r.plan.items[i].alloc; }),
        needH: sum(rows, function (r) { return r.plan.items[i].needH; }),
        metCount: sum(rows, function (r) { return r.plan.items[i].met ? 1 : 0; })
      };
    });
    var ageH = sum(rows, function (r) { return r.plan.ageHours || 0; });
    var total = sum(items, function (it) { return it.alloc; });
    var lane = !!(rows.length && rows[0].isDA), out = function (it) { return it.daOwned !== lane; };
    var wT = sum(items, function (it) { return out(it) ? 0 : it.weight; }) || 1;
    items.forEach(function (it) {
      it.weightEff = out(it) ? null : it.weight / wT * 100;
      it.share = (total > 0 && !out(it)) ? it.alloc / total * 100 : null;
      it.delta = it.share == null ? null : it.share - it.weightEff;
    });
    return { items: items, total: total, ageH: ageH, n: rows.length, over: total <= 0 };
  }

  function ranked(ta, key, fn) {
    ta._rank = ta._rank || {};
    if (!ta._rank[key]) ta._rank[key] = ta.groups.slice().sort(fn);
    return ta._rank[key];
  }

  function actionFor(ta, p, units, hours, ptr, calc, item, Hrem) {
    var m = p.metric, reasons = [];
    if (item.needH != null) reasons.push(item.short > 0.05
      ? 'This week needs about ' + hTxt(item.needH) + ' for it at your pace, but the days have room for ' + hTxt(item.alloc) + '. The weights (' + p.weight + '%) decided the cut'
      : 'About ' + hTxt(item.needH) + ' this week covers what is still needed');
    if (item.overdue) reasons.unshift('Deadline passed, so this goes first');
    var text, who = [], where = '';
    var k = ptr[p.id] || 0;
    if (m === 'clients' || m === 'groups') {
      var list = ranked(ta, 'enrol', function (a, b) { return ((b.lastContact >= AGEING_DAYS) - (a.lastContact >= AGEING_DAYS)) || (b.unenrolled - a.unenrolled); });
      var g1 = list[k % list.length], g2 = list[(k + 1) % list.length];
      ptr[p.id] = k + 2;
      if (m === 'clients') {
        text = 'Enrol about ' + Math.max(1, Math.round(units)) + ' clients in ' + g1.name + ' (' + g1.unenrolled + ' not yet enrolled) and ' + g2.name + ' (' + g2.unenrolled + ')';
      } else {
        var n = Math.max(1, Math.round(units));
        text = 'Enrol ' + n + (n === 1 ? ' group' : ' groups') + ' around ' + g1.village + ', last season finishers first';
      }
      who = m === 'clients' ? [g1.name + ' group', g2.name + ' group'] : [g1.name + ' group']; where = g1.village;
      if (g1.lastContact >= AGEING_DAYS) reasons.push('Ageing rule: ' + g1.name + ' has had no contact for ' + g1.lastContact + ' days');
    } else if (m === 'scoped') {
      var l2 = ranked(ta, 'scope', function (a, b) { return b.members - a.members; });
      var s1 = l2[k % l2.length];
      ptr[p.id] = k + 1;
      who = ['Group leader, ' + s1.name]; where = s1.village;
      var ns = Math.max(1, Math.round(units)); text = ns === 1 ? 'Scope the group leader of ' + s1.name + ' (' + s1.members + ' members)' : 'Scope about ' + ns + ' GLs, starting with the group leader of ' + s1.name + ' (' + s1.members + ' members)';
    } else if (m === 'contact') {
      var fl2 = (calc.flagged || []).filter(function (g) { return !(g.contactDay >= 0 && g.contactDay <= (calc.d0 != null ? calc.d0 : -1)); });
      var n2 = Math.max(1, Math.round(units)), pk = [];
      for (var q = 0; q < n2 && fl2.length; q++) pk.push(fl2[(k + q) % fl2.length]);
      ptr[p.id] = k + n2;
      who = pk.map(function (g) { return g.name + ' group'; }); where = pk.length ? pk[0].village : '';
      text = 'Reach ' + pk.slice(0, 3).map(function (g) { return g.name + ' (' + g.lastContact + ' days)'; }).join(', ') + (pk.length > 3 ? ' and ' + (pk.length - 3) + ' more' : '') + (where ? ', starting in ' + where : '');
      reasons.push('Rule: no contact for ' + (calc.days || 30) + ' days or more. Longest gap first.');
    } else if (m === 'repaid') {
      // name enough groups in arrears, largest first, to cover the amount
      var l3 = ranked(ta, 'arrears', function (a, b) { return b.arrears - a.arrears; }).filter(function (g) { return g.arrears > 0; });
      var picks = [], covered = 0, start = k;
      while (l3.length && covered < units && picks.length < l3.length) { var gg = l3[(start + picks.length) % l3.length]; picks.push(gg); covered += gg.arrears; }
      ptr[p.id] = k + Math.max(1, picks.length);
      who = picks.map(function (g) { return g.name + ' group'; }); where = picks.length ? picks[0].village : '';
      var shown = picks.slice(0, 3).map(function (g) { return g.name + ' (KES ' + g.arrears.toLocaleString('en-US') + ')'; }).join(', ');
      text = 'Collect about KES ' + (Math.round(units / 1000) * 1000).toLocaleString('en-US') + (picks.length ? ' from ' + shown + (picks.length > 3 ? ' and ' + (picks.length - 3) + ' more groups in arrears' : '') : '');
    } else if (m === 'sales') {
      // credit sales: groups with members not yet signed up first, then the largest groups
      var ls = ranked(ta, 'sales', function (a, b) { return (b.unenrolled - a.unenrolled) || (b.members - a.members); });
      var sg1 = ls[k % ls.length], sg2 = ls[(k + 1) % ls.length];
      ptr[p.id] = k + 2; who = [sg1.name + ' group', sg2.name + ' group']; where = sg1.village;
      text = 'Sell about KES ' + (Math.round(units / 1000) * 1000).toLocaleString('en-US') + ' on credit in ' + sg1.name + ' and ' + sg2.name + ', members not yet signed up first';
    } else if (m === 'hvc') {
      var v = ta.groups[k % ta.groups.length].village;
      ptr[p.id] = k + 1; who = ['HVC clients in ' + ta.groups[k % ta.groups.length].name]; where = v;
      text = 'Visit ' + Math.max(1, Math.round(units)) + ' HVC clients around ' + v + ', in one loop';
    } else if (m === 'training') {
      var mod = Math.min(4, ta.A0.training + calc.gain + 1 + k);
      ptr[p.id] = k + 1;
      who = ['You']; where = 'Training app';
      text = 'Training module ' + mod + ' and its assessment (80% to pass)';
    } else if (m === 'trees') {
      var tg = ta.groups[k % ta.groups.length]; ptr[p.id] = k + 1; who = [tg.name + ' group']; where = tg.village;
      text = 'Take ' + Math.max(1, Math.round(units)) + ' tree and poultry orders in ' + tg.name + ' (' + tg.village + ')';
    } else if (m === 'aggr') {
      var ag = ta.groups[k % ta.groups.length]; ptr[p.id] = k + 1; who = [ag.name + ' group']; where = ag.village + ' collection point';
      text = 'Aggregate about ' + Math.max(1, Math.round(units)) + ' bags of produce from ' + ag.name + ' at the collection point';
    } else if (ownedByDA(m)) {
      var dl = ta.dukas && ta.dukas.length ? ta.dukas : ta.groups, d1 = dl[k % dl.length], d2 = dl[(k + 1) % dl.length], n2 = Math.max(1, Math.round(units));
      ptr[p.id] = k + 1; who = m === 'dsales' ? [d1.name, d2.name] : [d1.name]; where = d1.village;
      text = m === 'dsales' ? 'Sell about KES ' + (Math.round(units / 1000) * 1000).toLocaleString('en-US') + ' for cash at ' + d1.name + ' and ' + d2.name + ', seed and fertiliser first'
        : m === 'tms' ? 'Validate ' + n2 + ' inventory ' + (n2 === 1 ? 'transfer' : 'transfers') + ' in TMS for ' + d1.name + ', oldest first'
        : m === 'invvar' ? 'Recount stock at ' + d1.name + ' and resolve ' + n2 + (n2 === 1 ? ' variance' : ' variances') + ', largest first'
        : m === 'expiry' ? 'Clear ' + n2 + ' seed ' + (n2 === 1 ? 'SKU' : 'SKUs') + ' near expiry at ' + d1.name + ', by sale or transfer'
        : 'Check ' + n2 + ' dukas for compliance around ' + d1.village + ', starting with ' + d1.name;
    } else {
      var l4 = ranked(ta, 'calls', function (a, b) { return b.members - a.members; });
      var c1 = l4[k % l4.length];
      ptr[p.id] = k + 1; who = ['Group leaders, from ' + c1.name]; where = 'By phone';
      var nc = Math.max(1, Math.round(units)); text = nc === 1 ? 'Call the GL of ' + c1.name : 'Call ' + nc + ' GLs, starting with ' + c1.name;
    }
    return { text: text, reasons: reasons, who: who, where: where };
  }

  /* ---------- compute a whole region ---------- */
  function computeRegion(region, prios, d, opts) {
    opts = opts || {};
    var rows = [], byTA = {}, zoneAlloc = {}, dRows = [], byDA = {};
    // TAs work to the field set; Duka Assistants work to their own duka set (opts.duka), with its own weights
    var taP = prios.filter(function (p) { return !ownedByDA(p.metric); }), daP = (opts.duka || []).concat(prios.filter(function (p) { return ownedByDA(p.metric); }));
    prios = taP;
    // a target above the TA is split down by the data, or as the AC or ZS set it; a % with no one's split keeps each TA's own base
    var splitRes = {}, unitAlloc = {};
    prios.forEach(function (p) {
      var sp = splitOf(region, p, opts.splits);
      if (!sp) return;
      var setBy = opts.splits && opts.splits[p.id] && Object.keys(opts.splits[p.id]).length;
      sp.apply = modeOf(p) === 'num' || !!setBy;
      splitRes[p.id] = sp;
    });
    region.areas.forEach(function (area) {
      area.zones.forEach(function (zone) {
        var zrows = zone.tas.map(function (ta) {
          var calcs = {};
          prios.forEach(function (p) { var sp = splitRes[p.id]; calcs[p.id] = calcTA(ta, p, d, sp && sp.apply ? sp.ta[ta.id] : null); });
          return { ta: ta, zone: zone, area: area, calcs: calcs };
        });
        var zd = (zone.das || []).map(function (o) {
          var calcs = {};
          daP.forEach(function (p) { calcs[p.id] = calcTA(o, p, d); });
          var wsD = sum(daP, function (p) { return p.weight; }) || 1;
          var sc = daP.length ? sum(daP, function (p) { return p.weight * calcs[p.id].paceProg; }) / wsD * 100 : 100;
          var rowD = { ta: o, zone: zone, area: area, calcs: calcs, isDA: true, score: sc, status: sc >= 95 ? 'on' : sc >= 82 ? 'slip' : sc >= 60 ? 'behind' : 'critical' };
          var dzw = opts.dukaZoneWeights && opts.dukaZoneWeights[zone.id];
          rowD.plan = planTA(rowD, dzw ? daP.map(function (p, i) { var c = {}; Object.keys(p).forEach(function (k) { c[k] = p[k]; }); c.weight = dzw[i]; return c; }) : daP, d, { fixedHours: opts.fixedHours, travelH: opts.travelH });
          rowD.localWeights = dzw || null;
          dRows.push(rowD); byDA[o.id] = rowD; return rowD;
        });
        zrows.forEach(function (r) { r.das = zd; });
        zoneAlloc[zone.id] = {};
        prios.forEach(function (p) {
          if (levelOf(p) === 'zone') zoneAlloc[zone.id][p.id] = allocateZone(zrows, p.id);
        });
        zone._rows = zrows;
      });
      // an area target: the area's gap is shared among its TAs who are behind, across its zones
      prios.forEach(function (p) {
        if (levelOf(p) !== 'area') return;
        var ar = [].concat.apply([], area.zones.map(function (z) { return z._rows; }));
        (unitAlloc[area.id] = unitAlloc[area.id] || {})[p.id] = allocateZone(ar, p.id);
      });
    });
    // a region target: one gap for the whole region
    prios.forEach(function (p) {
      if (levelOf(p) !== 'region') return;
      var all = [].concat.apply([], region.areas.map(function (a) { return [].concat.apply([], a.zones.map(function (z) { return z._rows; })); }));
      (unitAlloc[region.id] = unitAlloc[region.id] || {})[p.id] = allocateZone(all, p.id);
    });
    region.areas.forEach(function (area) {
      area.zones.forEach(function (zone) {
        var zrows = zone._rows; delete zone._rows;
        prios.forEach(function (p) { if (levelOf(p) === 'zone') (unitAlloc[zone.id] = unitAlloc[zone.id] || {})[p.id] = zoneAlloc[zone.id][p.id]; });
        var wsum = sum(taP, function (p) { return p.weight; }) || 1;
        zrows.forEach(function (r) {
          r.score = sum(taP, function (p) { return p.weight * r.calcs[p.id].paceProg; }) / wsum * 100;
          var allGood = taP.every(function (p) { var s = r.calcs[p.id].status; return s === 'ahead' || s === 'done'; });
          r.status = allGood ? 'ahead' : r.score >= 95 ? 'on' : r.score >= 82 ? 'slip' : r.score >= 60 ? 'behind' : 'critical';
          var zw = opts.zoneWeights && opts.zoneWeights[zone.id];
          r.plan = planTA(r, zw ? prios.map(function (p, i) { var c = {}; Object.keys(p).forEach(function (k) { c[k] = p[k]; }); c.weight = zw[i]; return c; }) : prios, d, { fixedHours: opts.fixedHours, travelH: opts.travelH, busy: opts.busy && opts.busy[r.ta.id] });
          r.localWeights = zw || null;
          rows.push(r); byTA[r.ta.id] = r;
        });
      });
    });
    return { rows: rows, byTA: byTA, dRows: dRows, byDA: byDA, zoneAlloc: zoneAlloc, unitAlloc: unitAlloc, splits: splitRes, d: d, prios: prios, duka: daP };
  }

  /* roll a list of TA rows up into one line for a priority */
  function aggregate(rows, p) {
    var m = METRICS[p.metric];
    if (ownedByDA(p.metric)) rows = daRowsFor(rows);
    var a = { n: rows.length, need: 0, gain: 0, expected: 0, distance: 0, remaining: 0, ask: 0, A0: 0, S: 0, counts: { done: 0, ahead: 0, on: 0, slip: 0, behind: 0, critical: 0 } };
    rows.forEach(function (r) {
      var c = r.calcs[p.id];
      a.need += c.need; a.gain += c.gain; a.expected += c.expected; a.distance += c.distance;
      a.remaining += c.remaining; a.ask += c.ask; a.A0 += c.A0; a.S += (c.S || 0);
      a.counts[c.status]++;
    });
    a.status = a.need <= 0 ? 'done' : a.gain >= a.need ? 'done' : (function () {
      var r = a.distance / a.need;
      return r >= 0.08 ? 'ahead' : r >= -0.08 ? 'on' : r >= -0.25 ? 'slip' : r >= -0.5 ? 'behind' : 'critical';
    })();
    if (kindOf(p) !== 'count' && a.S > 0) {
      a.curPct = (a.A0 + a.gain) / a.S * 100;
      a.expPct = (a.A0 + a.expected) / a.S * 100;
    }
    a.na = rows.length === 0;
    return a;
  }

  /* what the weights imply for time, before the week starts */
  /* what one TA owes this week before it starts: their part of a unit target, and only this week's share of a longer one */
  function weekNeed(region, prios, splits) {
    var sp = {}, tas = [];
    prios.forEach(function (p) { if (!ownedByDA(p.metric)) { var x = splitOf(region, p, splits); if (x) { x.apply = modeOf(p) === 'num' || !!(splits && splits[p.id] && Object.keys(splits[p.id]).length); sp[p.id] = x; } } });
    region.areas.forEach(function (a) { a.zones.forEach(function (z) { z.tas.forEach(function (t) { tas.push(t); }); }); });
    return { tas: tas, of: function (t, p) { var x = sp[p.id], c = calcTA(t, p, -1, x && x.apply ? x.ta[t.id] : null); return Math.max(0, c.wkRaw - c.gain); } };
  }
  function weekCheck(region, prios, fixedHours, travelPer, splits) {
    var TRV = travelPer != null ? travelPer : TRAVEL_H;
    var WH0 = Math.max(0, WEEK_HOURS - (fixedHours || 0)), tas = [];
    // travel counts inside the day: about 30 minutes for each field priority open that day
    var travelH = 0;
    for (var di = 0; di < 6; di++) travelH += TRV * prios.filter(function (p) { return !ownedByDA(p.metric) && !DESK[p.metric] && di <= p.deadline; }).length * (WH0 / WEEK_HOURS);
    var WH = Math.max(0, WH0 - travelH);
    var wn = weekNeed(region, prios, splits); tas = wn.tas;
    var wT = sum(prios, function (p) { return ownedByDA(p.metric) ? 0 : p.weight; }) || 1;
    var out = prios.map(function (p) {
      if (ownedByDA(p.metric)) return { pid: p.id, weight: p.weight, budget: 0, needUnits: 0, needH: 0, owner: 'DA' };
      var needUnits = sum(tas, function (t) { return wn.of(t, p); }) / tas.length;
      var needH = sum(tas, function (t) { return wn.of(t, p) * hoursPerUnit(t, p.metric); }) / tas.length;
      return { pid: p.id, weight: p.weight, budget: WH * p.weight / wT, needUnits: needUnits, needH: needH };
    });
    var spare = WH - sum(out, function (o) { return Math.min(o.needH, o.budget); });
    var order = out.slice().sort(function (a, b) { return b.weight - a.weight; });
    out.forEach(function (o) { o.alloc = Math.min(o.needH, o.budget); });
    order.forEach(function (o) { var add = Math.min(spare, o.needH - o.alloc); if (add > 1e-9) { o.alloc += add; spare -= add; } });
    out.forEach(function (o) { o.short = Math.max(0, o.needH - o.alloc); o.shortUnits = o.short / METRICS[prios.filter(function (p) { return p.id === o.pid; })[0].metric].hrs; });
    return { items: out, totalNeed: sum(out, function (o) { return o.needH; }), free: Math.max(0, spare), tas: tas.length, hours: WH, travel: Math.round(travelH * 4) / 4,
      short: sum(out, function (o) { return o.short; }) };
  }

  /* does a daily norm agree with what the target needs? */
  function normCheck(region, prios, splits) {
    var wn = weekNeed(region, prios, splits), tas = wn.tas;
    var res = [];
    prios.forEach(function (p) {
      if (!p.norm || ownedByDA(p.metric)) return;
      var needUnits = sum(tas, function (t) { return wn.of(t, p); }) / tas.length;
      var implied = p.norm * (p.deadline + 1);
      res.push({ pid: p.id, norm: p.norm, implied: implied, needUnits: needUnits, ratio: needUnits > 0 ? implied / needUnits : Infinity });
    });
    return res;
  }


  /* ---------- closed-week review ---------- */
  function hashRng(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return mulberry32(h >>> 0);
  }
  /* Prototype only: stands in for the average of the four weeks before, which the real tool reads from weekly snapshots.
     Priority measures are given a slightly lower history so the review has something to find. */
  var NONPRIO = 0.88;
  var DAYF = [1, 1, 1, 1, 1, 0.4];
  function dayShare(d) { var a = 0, b = 0; for (var i = 0; i < 6; i++) { b += DAYF[i]; if (i <= d) a += DAYF[i]; } return a / b; }
  function priorAvg(ta, metric, isPriority) {
    var r = hashRng(ta.id + '|' + metric), u = 0, v = 0;
    while (u === 0) u = r(); while (v === 0) v = r();
    var z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v), typical = 0;
    for (var d = 0; d < 6; d++) typical += METRICS[metric].mean * ta.f * (d === 5 ? 0.4 : 1);
    var ratio = Math.max(0.4, Math.min(1.6, NONPRIO + 0.16 * z));
    return typical * ratio;
  }
  function weekGain(ta, metric, d) { var t = 0; for (var i = 0; i <= (d == null ? 5 : d); i++) t += ta.daily[metric][i]; return t; }
  function reviewUnit(rows, prios, d) {
    d = d == null ? 5 : d; var share = dayShare(d);
    var ids = {}; prios.forEach(function (p) { ids[p.metric] = true; });
    var items = prios.map(function (p) {
      var need = 0, gain = 0, prior = 0, met = 0, pp = 0, rr = ownedByDA(p.metric) ? daRowsFor(rows) : rows;
      if (!rr.length) return { pid: p.id, p: p, weight: p.weight, need: 0, gain: 0, prior: 0, met: 0, n: 0, achieved: 1, change: null, verdict: 'met-flat', na: true };
      rr.forEach(function (r) {
        var c = r.calcs[p.id];
        need += c.need; gain += c.gain; prior += priorAvg(r.ta, p.metric, true) * share; pp += c.paceProg;
        if (c.remaining <= 1e-9) met++;
      });
      var achieved = need > 0 ? gain / need : 1, change = prior > 0 ? (gain - prior) / prior : null, v;
      var isMet = d >= 5 ? (achieved >= 0.98 && met / rr.length >= 0.8) : (pp / rr.length >= 0.95), up = change != null && change > 0.05;
      v = isMet ? (up ? 'met-up' : 'met-flat') : (up ? 'short-up' : 'short-flat');
      return { pid: p.id, p: p, weight: p.weight, need: need, gain: gain, prior: prior, met: met, n: rr.length, achieved: achieved, change: change, verdict: v };
    });
    var others = Object.keys(METRICS).filter(function (k) { return !ids[k] && !ownedByDA(k); }).map(function (k) {
      var gain = 0, prior = 0;
      (ownedByDA(k) ? daRowsFor(rows) : rows).forEach(function (r) { gain += weekGain(r.ta, k, d) * NONPRIO; prior += priorAvg(r.ta, k, false) * share; });
      return { metric: k, gain: gain, prior: prior, change: prior > 0 ? (gain - prior) / prior : null };
    });
    function avg(a) { var x = a.filter(function (i) { return i.change != null; }); return x.length ? sum(x, function (i) { return i.change; }) / x.length : null; }
    return { items: items, others: others, prioChange: avg(items), otherChange: avg(others), n: rows.length };
  }


  /* ---------- eight-week history (prototype: generated, except the latest week which is the live data) ---------- */
  var HIST_WEEKS = ['21 Sep', '28 Sep', '5 Oct', '12 Oct', '19 Oct', '26 Oct', '2 Nov', '9 Nov'];
  var WSETS = [[50, 30, 20], [40, 40, 20], [40, 30, 30], [60, 20, 20], [45, 35, 20]];
  function gauss(key) { var r = hashRng(key), u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function typicalWeek(ta, metric) { var t = 0; for (var d = 0; d < 6; d++) t += METRICS[metric].mean * ta.f * DAYF[d]; return t; }
  /* weights for a generated past week: the weight set over the first three, 15 for any fourth, scaled back to 100 */
  function histPrios(metrics, ws, w2) {
    var raw = metrics.map(function (m, i) { return i < ws.length ? ws[i] : 15; }), tot = sum(raw);
    var out = metrics.map(function (m, i) { return { id: 'h' + w2 + i, metric: m, title: METRICS[m].label, weight: Math.round(raw[i] * 100 / tot) }; });
    out[0].weight += 100 - sum(out, function (p) { return p.weight; });
    return out;
  }
  function history(region, prios, rows5, dd) {
    dd = dd == null ? 5 : dd;
    var keys = Object.keys(METRICS), r = hashRng('hist|' + region.id), sets = [];
    var cur = prios.map(function (p) { return p.metric; });
    sets[7] = cur;
    for (var w = 6; w >= 0; w--) {
      var s = sets[w + 1].slice();
      if (r() < 0.55) { var i = Math.floor(r() * s.length), pool = keys.filter(function (k) { return s.indexOf(k) < 0 && !ownedByDA(k); }); s[i] = pool[Math.floor(r() * pool.length)]; }
      sets[w] = s;
    }
    var tas = [], struct = [];
    region.areas.forEach(function (a) { var sa = { id: a.id, zones: [] }; a.zones.forEach(function (z) { var sz = { id: z.id, tas: [], das: (z.das || []) }; z.tas.forEach(function (t) { tas.push(t); sz.tas.push(t.id); }); sa.zones.push(sz); }); struct.push(sa); });
    var weeks = [];
    function zf(zoneId, w2) { return 1.0 + 0.012 * (w2 + 1) * (gauss('zs|' + zoneId) > 0 ? 1 : -0.6) + 0.07 * gauss('zw|' + zoneId + '|' + w2) + 0.03 * gauss('rw|' + region.id + '|' + w2); }
    for (var w2 = 0; w2 < 8; w2++) {
      var live = w2 === 7;
      var pl = live ? prios.map(function (p) { return { id: p.id, metric: p.metric, pillar: p.pillar, title: p.title, weight: p.weight }; })
        : histPrios(sets[w2], WSETS[Math.floor(hashRng('w|' + region.id + w2)() * WSETS.length)], w2);
      var wk = { label: HIST_WEEKS[w2], live: live, prios: pl, idx: {}, p: {}, score: {}, dp: {}, zidx: {} };
      var wT = sum(pl, function (p) { return ownedByDA(p.metric) ? 0 : p.weight; }) || 1;
      // Duka Assistants, one value per zone
      struct.forEach(function (sa) { sa.zones.forEach(function (sz) {
        var zi = {}, dpz = [];
        keys.filter(ownedByDA).forEach(function (m) {
          var isP = pl.some(function (p) { return p.metric === m; });
          if (live) {
            var vals = sz.das.map(function (o) { var t = typicalWeek(o, m); return t > 0 ? weekGain(o, m, dd) / (t * dayShare(dd)) : 1; });
            zi[m] = (sum(vals) / (vals.length || 1)) * (isP ? 1 : NONPRIO);
          } else zi[m] = Math.max(0.35, Math.min(1.6, (isP ? 1.0 : NONPRIO) * zf(sz.id, w2) + 0.14 * gauss(sz.id + '|do|' + w2 + '|' + m)));
        });
        pl.forEach(function (p) {
          if (!ownedByDA(p.metric)) { dpz.push(null); return; }
          if (live) { var rr = (rows5.dRows || []).filter(function (x) { return x.zone.id === sz.id; }); dpz.push(rr.length ? sum(rr, function (x) { return x.calcs[p.id].paceProg; }) / rr.length : 1); }
          else dpz.push(Math.max(0, Math.min(1, zi[p.metric] * 1.02)));
        });
        wk.dp[sz.id] = dpz; wk.zidx[sz.id] = zi;
      }); });
      tas.forEach(function (ta) {
        var idx = {}, pr = [];
        var zfa = zf(ta.zoneId, w2);
        keys.forEach(function (m) {
          if (ownedByDA(m)) { idx[m] = wk.zidx[ta.zoneId][m]; return; }
          var isP = pl.some(function (p) { return p.metric === m; });
          if (live) { var t = typicalWeek(ta, m); idx[m] = (t > 0 ? weekGain(ta, m, dd) / (t * dayShare(dd)) : 1) * (isP ? 1 : NONPRIO); }
          else idx[m] = Math.max(0.35, Math.min(1.6, (isP ? 1.0 : NONPRIO) * zfa + 0.14 * gauss(ta.id + '|' + w2 + '|' + m)));
        });
        pl.forEach(function (p) { pr.push(ownedByDA(p.metric) ? null : (live ? rows5.byTA[ta.id].calcs[p.id].paceProg : Math.max(0, Math.min(1, idx[p.metric] * 1.02)))); });
        wk.idx[ta.id] = idx; wk.p[ta.id] = pr;
        wk.score[ta.id] = sum(pl, function (p, i) { return pr[i] == null ? 0 : p.weight * pr[i]; }) / wT * 100;
      });
      weeks.push(wk);
    }
    return { weeks: weeks, keys: keys, struct: struct };
  }
  function histUnit(h, ids) {
    function mean(a) { a = a.filter(function (x) { return x != null; }); return a.length ? sum(a) / a.length : null; }
    var single = ids.length === 1, inIds = {}; ids.forEach(function (id) { inIds[id] = 1; });
    var zones = [], areas = [];
    h.struct.forEach(function (sa) {
      var full = true, zs = [];
      sa.zones.forEach(function (sz) {
        var n = sz.tas.filter(function (id) { return inIds[id]; }).length;
        if (n > 0) zones.push(sz);
        if (n === sz.tas.length) zs.push(sz); else full = false;
      });
      if (full && sa.zones.length) areas.push(sa);
    });
    var fullZones = zones.filter(function (sz) { return sz.tas.every(function (id) { return inIds[id]; }); });
    // progress on priority i for a set of TAs and the zones they belong to
    function prog(wk, i, taIds, zIds) {
      if (ownedByDA(wk.prios[i].metric)) return (single && taIds.length === 1) ? null : mean(zIds.map(function (z) { return wk.dp[z][i]; }));
      return mean(taIds.map(function (id) { return wk.p[id][i]; }));
    }
    function allMet(wk, taIds, zIds, th) {
      var any = false, ok = true;
      wk.prios.forEach(function (p, i) { var v = prog(wk, i, taIds, zIds); if (v == null) return; any = true; if (v < th) ok = false; });
      return any && ok;
    }
    var weeks = h.weeks.map(function (wk) {
      var zIds = zones.map(function (z) { return z.id; });
      var wsum = 0, acc = 0, hits = 0, n = 0;
      wk.prios.forEach(function (p, i) { var v = prog(wk, i, ids, zIds); if (v == null) return; wsum += p.weight; acc += p.weight * v; n++; if (v >= 0.95) hits++; });
      var sc = wsum ? acc / wsum * 100 : null;
      var met = ids.filter(function (id) { return wk.p[id].every(function (x) { return x == null || x >= 0.98; }); }).length / ids.length;
      var lv = {
        areas: { met: areas.filter(function (a) { return allMet(wk, [].concat.apply([], a.zones.map(function (z) { return z.tas; })), a.zones.map(function (z) { return z.id; }), 0.95); }).length, n: areas.length },
        zones: { met: fullZones.filter(function (z) { return allMet(wk, z.tas, [z.id], 0.95); }).length, n: fullZones.length },
        tas: { met: ids.filter(function (id) { return allMet(wk, [id], [], 0.95); }).length, n: ids.length }
      };
      return { label: wk.label, live: wk.live, prios: wk.prios, score: sc, met: met, hits: hits, n: n, lv: lv };
    });
    var lifts = h.keys.map(function (m) {
      var pi = [], ni = [];
      h.weeks.forEach(function (wk) {
        var v = mean(ids.map(function (id) { return wk.idx[id][m]; }));
        if (wk.prios.some(function (p) { return p.metric === m; })) pi.push(v); else ni.push(v);
      });
      var a = mean(pi), b = mean(ni), blocked = single && ownedByDA(m);
      return { metric: m, title: METRICS[m].label, owner: ownedByDA(m) ? 'DA' : 'TA', weeksPrio: pi.length, prioIdx: blocked ? null : a, nonIdx: blocked ? null : b, lift: (!blocked && a != null && b != null && b > 0) ? a / b - 1 : null };
    });
    var pillars = Object.keys(PILLARS).map(function (k) {
      var ms = PILLARS[k].metrics, pi = [], ni = [], sc = [], tw = 0, blocked = single && ms.every(ownedByDA);
      weeks.forEach(function (w, wi) {
        var wk = h.weeks[wi], hit = wk.prios.some(function (p) { return pillarOfP(p) === k; });
        var v = mean(ms.map(function (m) { return mean(ids.map(function (id) { return wk.idx[id][m]; })); }));
        (hit ? pi : ni).push(v);
        var parts = [], zIds = zones.map(function (z) { return z.id; });
        wk.prios.forEach(function (p, i) { if (pillarOfP(p) === k) { var pv = prog(wk, i, ids, zIds); if (pv != null) parts.push({ w: p.weight, s: pv, t: p.title }); } });
        w.pil = w.pil || {};
        if (parts.length) { var ws = sum(parts, function (x) { return x.w; }); w.pil[k] = { score: sum(parts, function (x) { return x.w * x.s; }) / (ws || 1) * 100, weight: ws, titles: parts.map(function (x) { return x.t; }) }; sc.push(w.pil[k].score); tw++; }
        else w.pil[k] = null;
      });
      var a = mean(pi), b = mean(ni);
      return { key: k, label: PILLARS[k].label, owner: ms.every(ownedByDA) ? 'DA' : 'TA', weeksPrio: blocked ? 0 : tw, avgScore: mean(sc), prioIdx: a, nonIdx: b, lift: (!blocked && a != null && b != null && b > 0) ? a / b - 1 : null };
    });
    var scores = weeks.map(function (w) { return w.score; });
    var trend = mean(scores.slice(4)) - mean(scores.slice(0, 4));
    var totHits = sum(weeks, function (w) { return w.hits; }), tot = sum(weeks, function (w) { return w.n; });
    var ls = lifts.filter(function (x) { return x.lift != null && x.weeksPrio >= 2; });
    return { pillars: pillars, weeks: weeks, lifts: lifts, avg: mean(scores), trend: trend, hitRate: tot ? totHits / tot : 0, lift: ls.length ? mean(ls.map(function (x) { return x.lift; })) : null };
  }

  /* ---------- the Director's goals for a half or a year ----------
     A goal is a measure, a target for the whole country, a period and a weight. Each region's share comes from
     the data: a % reads the region's own data set (season targets, amount due); a number is split by each region's
     share of that data set; a measure with no data set behind it gives every region the same share. Progress is
     what the region's people have delivered in the period, against a straight pace line to the end of the period. */
  var PERIODS = {
    H2: { label: 'H2 2026', long: 'July to December 2026', end: '31 Dec 2026', weeks: 26, before: 19 },
    Y:  { label: '2026', long: 'January to December 2026', end: '31 Dec 2026', weeks: 52, before: 45 }
  };
  /* ---------- learning from real sales (Odoo duka sales, de-identified) ----------
     The engine guesses each duka's usual week from the weeks it has seen, checks every way of guessing against the
     weeks that followed, and uses the one that has been closest. Nothing here is made up: it reads what it is given. */
  var LEARN_METHODS = {
    last: { label: 'Last week', fn: function (h) { return h[h.length - 1]; } },
    med4: { label: 'Middle of the last 4 weeks', fn: function (h) { var s = h.slice(-4).sort(function (a, b) { return a - b; }), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; } },
    avg4: { label: 'Average of the last 4 weeks', fn: function (h) { var s = h.slice(-4); return sum(s, function (x) { return x; }) / s.length; } },
    ewm:  { label: 'Recent weeks count more', fn: function (h) { var f = h[0]; for (var i = 1; i < h.length; i++) f = 0.5 * h[i] + 0.5 * f; return f; } }
  };
  var LEARN_MIN = 4; // weeks seen before the engine guesses
  function learnUsual(series, i, method) { var h = series.slice(0, i); return h.length ? LEARN_METHODS[method].fn(h) : 0; }
  /* how close each way of guessing was in week i: WAPE = sum |guess - sold| / sum sold, over the dukas given */
  function learnWeek(list, i, method) {
    var f = 0, a = 0, e = 0;
    list.forEach(function (s) { var g = learnUsual(s, i, method), x = s[i]; f += g; a += x; e += Math.abs(g - x); });
    return { guess: f, sold: a, wape: a > 0 ? e / a : 0 };
  }
  /* the method the engine would pick before week i: lowest error over the (up to 4) weeks before it that it could check */
  function learnPick(list, i) {
    var best = null;
    Object.keys(LEARN_METHODS).forEach(function (k) {
      var n = 0, err = 0;
      for (var j = Math.max(LEARN_MIN, i - 4); j < i; j++) { err += learnWeek(list, j, k).wape; n++; }
      var sc = n ? err / n : Infinity;
      if (!best || sc < best.err) best = { method: k, err: sc, checked: n };
    });
    return best;
  }
  /* the share of a week each day brings, learnt from daily sales (Mon..Sat); the engine assumes DAYF otherwise */
  function learnShape(dailyList) {
    var t = [0, 0, 0, 0, 0, 0]; dailyList.forEach(function (d) { for (var i = 0; i < 6; i++) t[i] += d[i] || 0; });
    var all = t[0] + t[1] + t[2] + t[3] + t[4] + t[5];
    return all > 0 ? t.map(function (x) { return x / all; }) : DAYF.map(function (x) { return x / 5.4; });
  }
  function assumedShape() { return DAYF.map(function (x) { return x / 5.4; }); }

  /* ---------- the Asili Program Calendar (Google Sheet "Asili Program Calendar 2027", tabs Calendar A and B) ----------
     parseCal reads a tab's cells as Sheets returns them: rows of [_, Activity, Description, Type, Lead, AC, ZS, TA, DA, E&A,
     Start, End, Weeks, Status]. The Lead column holds staff names and is never read (only 'HQ' is kept). Rows without
     dates (the Stawi Station practices) are counted, not placed. Key checkpoints become one-day items. */
  var CAL_BUCKET = { 'Enrollment': 'enrolment', 'Dukas': 'duka', 'Stawi Stations': 'trees', 'Repayment': 'repayment', 'Extension': 'extension', 'Aggregation': 'aggregation', 'Marketing': null, 'People & Performance': null, 'Season': null };
  var MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function calDate(txt, year, endOfMonth) {
    var m = /^\s*([A-Z][a-z]{2})[a-z]*\.?\s*(\d{1,2})?\s*$/.exec(String(txt || '')); if (!m) return null;
    var mo = MON3.indexOf(m[1]); if (mo < 0) return null;
    var d = m[2] ? +m[2] : endOfMonth ? new Date(Date.UTC(year, mo + 1, 0)).getUTCDate() : 1;
    return year + '-' + String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }
  function parseCal(values, cal, year) {
    var rows = values || [], bucket = 'Season', items = [], undated = 0, ROLES = ['AC', 'ZS', 'TA', 'DA', 'E&A'];
    var head = rows.length && rows[0] && rows[0][2] ? /(20\d\d)/.exec(rows[0][2]) : null; year = year || (head ? +head[1] : 2027);
    rows.forEach(function (r) {
      var t = String((r && r[1]) || '').trim(); if (!t || t === 'Activity' || t === 'Roles' || t === 'Status' || /^Calendar [AB]$/.test(t)) return;
      var sec = /^\d+\.\s+(.+)$/.exec(t); if (sec) { bucket = sec[1].trim(); return; }
      if (t === 'Season overview and team rhythm') { bucket = 'Season'; return; }
      if (t === 'Key checkpoints') {
        String(r[2] || '').replace(/\.$/, '').split(';').forEach(function (part) {
          var m = /^\s*([A-Z][a-z]{2}(?:\s+\d{1,2})?)\s+(.+)$/.exec(part); if (!m) return;
          var d = calDate(m[1], year); if (d) items.push({ cal: cal, bucket: 'Season', pillar: null, title: m[2].charAt(0).toUpperCase() + m[2].slice(1), desc: '', type: 'Checkpoint', roles: [], hq: false, start: d, end: d, status: 'Draft' });
        });
        return;
      }
      var st = calDate(r[10], year), en = calDate(r[11], year, true);
      if (!st || !en) { if (r[3] && bucket !== 'Season') undated++; return; }
      items.push({ cal: cal, bucket: bucket, pillar: CAL_BUCKET.hasOwnProperty(bucket) ? CAL_BUCKET[bucket] : null, title: t, desc: String(r[2] || ''), type: String(r[3] || 'Activity'),
        roles: ROLES.filter(function (x, i) { return String(r[5 + i]).toUpperCase() === 'TRUE'; }), hq: String(r[4] || '').trim() === 'HQ', start: st, end: en < st ? st : en, status: String(r[13] || 'Draft') });
    });
    return { cal: cal, year: year, items: items, undated: undated };
  }
  /* the items that touch the week starting on Monday mon ('YYYY-MM-DD'), Monday to Sunday */
  function calWeek(items, mon) {
    var a = Date.parse(mon + 'T00:00:00Z'), b = a + 6 * 864e5;
    return (items || []).filter(function (it) { return Date.parse(it.start + 'T00:00:00Z') <= b && Date.parse(it.end + 'T00:00:00Z') >= a; });
  }

  var GOAL_OF = { season: 1, due: 1, gls: 1, dukas: 1 }; // data sets a goal can be split by (the contact rule is weekly only)
  function goalBaseOf(o, m) {
    var of = METRICS[m].of;
    if (!GOAL_OF[of]) return null;
    if (of === 'season') return o.season[m] || 0;
    if (of === 'due') return o.due || 0;
    if (of === 'gls') return (o.groups || []).length;
    if (of === 'dukas') return (o.dukas || []).length;
    return null;
  }
  function goalMode(g) { return g.mode === 'pct' && (METRICS[g.metric].of === 'season' || METRICS[g.metric].of === 'due') ? 'pct' : 'num'; }
  function defaultGoals() {
    return { period: 'H2', list: [
      { id: 'g1', metric: 'clients', pillar: 'enrolment', title: 'Enrol 500,000 clients', mode: 'num', target: 500000, weight: 35 },
      { id: 'g2', metric: 'repaid', pillar: 'repayment', title: 'Collect 90% of what is due', mode: 'pct', target: 90, weight: 35 },
      { id: 'g3', metric: 'hvc', pillar: 'hvc', title: 'HVC client visits', mode: 'num', target: 480000, weight: 15 },
      { id: 'g4', metric: 'dsales', pillar: 'duka', title: 'Duka cash sales', mode: 'num', target: 2300000000, weight: 15 }
    ] };
  }
  function peopleOf(units, m) { // the people who carry a measure in a set of regions, areas or zones
    var out = [];
    units.forEach(function (u) {
      var zs = u.areas ? [].concat.apply([], u.areas.map(function (a) { return a.zones; })) : u.zones ? u.zones : [u];
      zs.forEach(function (z) { (ownedByDA(m) ? z.das || [] : z.tas).forEach(function (o) { out.push(o); }); });
    });
    return out;
  }
  /* what one person has delivered in the period: a % of a data set reads their standing on it (before the week plus
     the week so far); a number adds the weeks before (made up from their usual pace) to the week so far */
  function periodDone(o, g, per, d) {
    var m = g.metric, wk = weekGain(o, m, d);
    if (goalMode(g) === 'pct') return (o.A0[m] || 0) + wk;
    var perf = Math.max(0.6, Math.min(1.4, 1 + 0.10 * gauss('gr|' + o.regionId + '|' + m) + 0.05 * gauss('gz|' + o.zoneId + '|' + m) + 0.08 * gauss('gt|' + o.id + '|' + m)));
    return typicalWeek(o, m) * per.before * perf + wk;
  }
  /* one goal for one unit (region, area or zone) among all units of the country (the list of regions) */
  function goalUnit(g, unit, country, per, d) {
    var m = g.metric, mine = peopleOf([unit], m), all = peopleOf(country, m), md = goalMode(g);
    var base = function (l) { var b = 0, any = false; l.forEach(function (o) { var x = goalBaseOf(o, m); if (x != null) { b += x; any = true; } }); return any ? b : null; };
    var bMine = base(mine), bAll = base(all), target, how;
    if (md === 'pct') { target = g.target / 100 * (bMine || 0); how = 'pct'; }
    else if (bAll) { target = g.target * (bMine || 0) / bAll; how = 'share'; }
    else {
      // no data set: the same for every region, then the same for every area in a region, and so on
      var share = unit.country ? country.length : 1;
      if (!unit.areas) { var rg = country.filter(function (r) { return r.id === unit.regionId; })[0]; share /= rg.areas.length; if (unit.tas) { var ar = rg.areas.filter(function (a) { return a.id === unit.areaId; })[0]; share /= ar.zones.length; } }
      target = g.target / country.length * share; how = 'same';
    }
    var done = sum(mine, function (o) { return periodDone(o, g, per, d); });
    var elapsed = (per.before + (d < 0 ? 0 : dayShare(d))) / per.weeks;
    var expected = target * elapsed, weeksLeft = Math.max(0, per.weeks - per.before - (d < 0 ? 0 : dayShare(d)));
    return { gid: g.id, target: target, done: done, expected: expected, base: bMine, how: how, elapsed: elapsed, weeksLeft: weeksLeft,
      prog: expected > 0 ? Math.min(1, done / expected) : 1, ratio: expected > 0 ? done / expected : 1, perWeek: weeksLeft > 0 ? Math.max(0, target - done) / weeksLeft : 0, n: mine.length };
  }
  function goalScore(goals, unit, country, d) {
    var per = PERIODS[goals.period] || PERIODS.H2, items = goals.list.map(function (g) { return goalUnit(g, unit, country, per, d); });
    var ws = sum(goals.list, function (g) { return g.weight; }) || 1;
    return { items: items, score: sum(goals.list, function (g, i) { return g.weight * items[i].prog; }) / ws * 100 };
  }


  root.WP = {
    DAYS: DAYS, DAY_DATES: DAY_DATES, DAY_CAP: DAY_CAP, WEEK_HOURS: WEEK_HOURS, METRICS: METRICS, PILLARS: PILLARS, pillarOf: pillarOf, pillarOfP: pillarOfP, blockText: blockText, ownedByDA: ownedByDA, defaultDukaPriorities: defaultDukaPriorities, daRowsFor: daRowsFor, KIND_LABEL: KIND_LABEL, defaultMusts: defaultMusts, BASES: BASES, modeOf: modeOf, kindOf: kindOf,
    REGION_DEFS: REGION_DEFS, generateData: generateData, defaultPriorities: defaultPriorities,
    calcTA: calcTA, computeRegion: computeRegion, aggregate: aggregate, focusOf: focusOf, reviewUnit: reviewUnit, history: history, histUnit: histUnit, weekCheck: weekCheck, normCheck: normCheck,
    parseCal: parseCal, calWeek: calWeek, CAL_BUCKET: CAL_BUCKET,
    LEARN_METHODS: LEARN_METHODS, LEARN_MIN: LEARN_MIN, learnUsual: learnUsual, learnWeek: learnWeek, learnPick: learnPick, learnShape: learnShape, assumedShape: assumedShape,
    allocateZone: allocateZone, planTA: planTA, PERIODS: PERIODS, defaultGoals: defaultGoals, goalUnit: goalUnit, goalScore: goalScore, goalMode: goalMode, goalBaseOf: goalBaseOf, GOAL_OF: GOAL_OF, TRAVEL_H: TRAVEL_H, paceAt: paceAt, sum: sum,
    hashRng: hashRng, typeOf: typeOf, levelOf: levelOf, weeksOf: weeksOf, wkNoOf: wkNoOf, pacePeriod: pacePeriod, splitOf: splitOf, unitTarget: unitTarget, unitsAt: unitsAt, tasOf: tasOf, kidsOf: kidsOf, dataOf: dataOf, hoursPerUnit: hoursPerUnit, paceWords: paceWords, LEVELS: LEVELS, STRETCH: STRETCH
  };
})(typeof window !== 'undefined' ? window : globalThis);
