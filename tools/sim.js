#!/usr/bin/env node
/* Balance simulator: a bot plays Story mode with the real physics and economy and reports pacing.
   Usage: node tools/sim.js [--strategy smart|cheap] [--ff 2|1|4] [--overhead 20] [--seeds 15] [--max 300] [--skill .5] [--verbose] [--json]
   - Physics, parts, costs, research, payouts and milestones come from src/phys.js.
   - Chapters and achievements are read from src/e_game.js, so the report follows the game's real numbers.
   - The bot launches at 86 degrees, holds the nose near vertical while it has fuel, then follows its velocity,
     fires boosts at the apex (the perfect-boost window) and never steers toward coins.
     Path-spawned coin arcs, fuel cans and in-path hazards are simulated the same way the game spawns them.
   - --skill: chance the bot hits each PERFECT DROP (0 never taps DROP, 1 always perfect).
   - Time per flight = overhead (aim + results + hangar shopping, seconds) + air time / fast-forward. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const P = require('../src/phys.js');
const ROOT = path.join(__dirname, '..');

/* ---------- options ---------- */
const argv = process.argv.slice(2), opt = { strategy: 'smart', ff: 2, overhead: 20, seeds: 15, max: 300, skill: .5, verbose: false, json: false };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i].replace(/^--/, '');
  if (a === 'verbose' || a === 'json') opt[a] = true;
  else if (a in opt) opt[a] = isNaN(+argv[i + 1]) ? argv[++i] : +argv[++i];
  else if (a === 'help' || a === 'h') { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 9).join('\n')); process.exit(0) }
  else { console.error('unknown option ' + argv[i]); process.exit(2) }
}

/* ---------- pull CHAPTERS and ACH from the game source ---------- */
const GAME = fs.readFileSync(path.join(ROOT, 'src', 'e_game.js'), 'utf8');
const grab = name => { const m = new RegExp(`const ${name}=([\\s\\S]*?);\\n`).exec(GAME); if (!m) throw new Error(`could not find ${name} in e_game.js`); return m[1] };
const ctx = vm.createContext({ Math, Object, A1: P.A1, A2CUR: P.A2CUR, save: null, CATS: ['launcher', 'body', 'engine', 'fins', 'boost'], ITEMS: P.ITEMS, RESEARCH: P.RESEARCH, SPACE: P.SPACE });
const CHAPTERS = vm.runInContext(grab('CHAPTERS'), ctx), NL = CHAPTERS.filter(c => c.k === 'dist').length;   // Act 1 landmarks first, then sky chapters
ctx.CLASSIC = vm.runInContext(/const CLASSIC=(\[[^\]]*\])/.exec(GAME)[1], ctx);
const ACH = vm.runInContext(grab('ACH'), ctx);
const CATS = ctx.CATS;

/* ---------- deterministic Math.random for path spawns ---------- */
function seeded(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296 } }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const HAZT = vm.runInContext(grab('HAZT'), ctx), HAZSP = vm.runInContext('(' + grab('HAZSP') + ')', ctx);   // in-path hazard table from e_game.js
const HAZ = (y, R) => { const L = HAZT.find(h => y < h[0])[1]; return L[(R() * L.length) | 0] };

/* ---------- save + shop (mirrors e_game.js) ---------- */
const newSave = () => ({ g1: Array(20).fill(0), cash: 0, rp: 0, day: 1, own: { launcher: [0], body: [0], fins: [0], engine: [], boost: [] }, stages: 1, rs: {}, best: { alt: 0, dist: 0, spd: 0, time: 0 }, miles: { alt: 0, dist: 0, spd: 0, time: 0 }, chap: 0, ach: {}, st: { flights: 0, coins: 0 } });
const act = (s, c) => { const o = s.own[c]; return o && o.length ? o.length - 1 : -1 };
const gearOf = s => { const g = { stages: s.stages }; for (const c of CATS) { const i = act(s, c); g[c] = i < 0 ? null : [i, s.own[c][i]] } return g };
function offers(s) {
  const o = [];
  for (const c of CATS) {
    const i = act(s, c), l = i >= 0 ? s.own[c][i] : 0;
    if (i >= 0 && l < 3) o.push({ name: `${P.ITEMS[c][i]} Mk ${l + 1}`, cost: P.upCost(c, i, l), fn: () => s.own[c][i]++, mut: g => g[c][1]++ });
    if (i + 1 < P.ITEMS[c].length) o.push({ name: P.ITEMS[c][i + 1], cost: P.itemCost(c, i + 1), fn: () => s.own[c].push(0), mut: g => { g[c] = [i + 1, 0] } });
  }
  if (s.stages < 4 && act(s, 'engine') >= 0 && s.stages < P.mountsOf(gearOf(s))) o.push({ name: `Stage ${s.stages + 1}`, cost: P.itemCost('stages', s.stages), fn: () => s.stages++, mut: g => g.stages++ });
  return o;
}
const predCache = new Map();
function predictAlt(g, rs, md) { const key = md + JSON.stringify([g, rs]); if (!predCache.has(key)) predCache.set(key, P.predictFlight(g, rs, md)); return predCache.get(key) }
function shop(s, log) {
  for (let guard = 0; guard < 200; guard++) {
    let pick = null;
    const aff = offers(s).filter(o => o.cost <= s.cash);
    if (!aff.length) break;
    if (opt.strategy === 'smart') {           // what the hangar's "BEST" badge suggests: most predicted metres per dollar
      const md = s.chap < NL ? 'dist' : 'alt', g = gearOf(s), base = predictAlt(g, s.rs, md);
      for (const o of aff) { const g2 = JSON.parse(JSON.stringify(g)); o.mut(g2); o.gain = predictAlt(g2, s.rs, md) - base }
      const good = aff.filter(o => o.gain > 0);
      if (!good.length) break;                                      // nothing helps: save the money
      pick = good.reduce((a, b) => b.gain / Math.max(1, b.cost) > a.gain / Math.max(1, a.cost) ? b : a);
      /* save up when a clearly better buy (more metres per dollar) costs at most two more flights of income */
      const all = offers(s).filter(o => o.cost > s.cash && o.cost <= s.cash + 2 * (s.lastEarn || 0));
      for (const o of all) { const g2 = JSON.parse(JSON.stringify(g)); o.mut(g2); o.gain = predictAlt(g2, s.rs, md) - base }
      if (all.some(o => o.gain / o.cost > 1.5 * pick.gain / Math.max(1, pick.cost))) break;
    } else pick = aff.reduce((a, b) => b.cost < a.cost ? b : a);   // cheapest first
    s.cash -= pick.cost; pick.fn(); if (log) log.push(pick.name);
    if (!/ Mk |^Stage|^[A-Z][a-z]+ \d+$/.test(pick.name) && s.lastEarn && s.chap < NL) (s.partRatios = s.partRatios || []).push(pick.cost / s.lastEarn);
  }
  for (let guard = 0; guard < 200; guard++) {
    const ks = Object.keys(P.RESEARCH).filter(k => (s.rs[k] || 0) < P.RESEARCH[k].max && P.rpCost(k, s.rs[k] || 0) <= s.rp);
    if (!ks.length) break;
    const k = ks.reduce((a, b) => P.rpCost(b, s.rs[b] || 0) < P.rpCost(a, s.rs[a] || 0) ? b : a);
    s.rp -= P.rpCost(k, s.rs[k] || 0); s.rs[k] = (s.rs[k] || 0) + 1; if (log) log.push(`${P.RESEARCH[k].n} ${s.rs[k]}`);
  }
}
function checkAch(s, r) {
  ctx.save = s; let cash = 0, rp = 0;
  for (const a of ACH) { if (s.ach[a[0]]) continue; let ok = false; try { ok = a[5](r || { alt: 0, dist: 0, spd: 0, time: 0, hitK: {} }) } catch (e) { } if (ok) { s.ach[a[0]] = 1; cash += a[3]; rp += a[4] } }
  return [cash, rp];
}

/* ---------- one flight (mirrors startFlight / physTick / pathSpawns / showResults) ---------- */
const LAT = 1.5;   // typical on-screen lateral spread factor used by pathSpawns
function fly(s, R) {
  const act = s.chap < NL ? 1 : 2, K = P.statsOf(gearOf(s), s.rs), S = P.newRun(K), W = act === 1 ? P.makeValley(s.day * 31 + 7) : P.makeWorld(s.day * 31 + 7); W.k = 1;
  S.cur = act === 1 ? 1 : P.A2CUR; let md = 'dist';
  if (act === 1) { S.act = 1; S.noFall = true; if (s.chap === NL - 1) { W.wall = { x: P.A1.FINISH * P.A1.FIN_M / P.A1.KD, h: 15, v: P.wallNeed(s.wallKnock) }; S.wallX = W.wall.x }
    const g = gearOf(s), cnt = m => { const st = P.predictStats(g, s.rs, m); return P.a1Check(s.g1, st).length + (m === 'dist' ? .5 : 0) }; md = s.chap < NL - 1 && cnt('alt') > cnt('dist') ? 'alt' : 'dist' }
  const run = { stageT: 0, boostsUsed: 0, stagesDropped: 0, fuel: 0, balloons: 0, hitK: {}, bounces: 0, dust: 0 };
  P.launch(S, act === 1 ? P.AIM[md] : 86 * Math.PI / 180);
  const h = 1 / 120, ev = []; let sonic = false, i = 0;
  // collision checks only need nearby objects: rebuild a culled view every 30 ticks (0.25 s). Same results, ~10x faster.
  const V = { coins: [], fuel: [], obs: [], jets: W.jets, k: 1, get wall() { return W.wall } }, near = (o, r) => Math.abs(o.x - S.x) < r && Math.abs(o.y - S.y) < r;
  while (!S.end && i < 900 * 120) {
    if (i % 30 === 0) { const r = Math.hypot(S.vx, S.vy) * .3 + 120; V.coins = W.coins.filter(o => !o.got && near(o, r)); V.fuel = W.fuel.filter(o => !o.got && near(o, r)); V.obs = W.obs.filter(o => !o.got && near(o, r + 40)) }
    if (i % 30 === 0 && S.st === 'fly' && (!S.apex || act === 1)) {          // pathSpawns
      const sp = Math.hypot(S.vx, S.vy);
      if (sp >= 8) {
        const ux = S.vx / sp, uy = S.vy / sp, px = -uy, py = ux;
        if (S.t >= (run.nArc || .8)) { run.nArc = S.t + 2.5; const ahead = sp * 1.3 + 20, side = (R() < .5 ? -1 : 1) * (4 * K.mag * .5 + R() * 14) * Math.min(LAT, 1.5), v = Math.max(3, Math.round(S.y * .0025)), sx = S.x + ux * ahead + px * side, sy = S.y + uy * ahead + py * side, gap = 4 + sp * .01;
          for (let k = 0; k < 5; k++) { const c = { x: sx + ux * k * gap + px * Math.sin(k / 4 * Math.PI) * 4, y: sy + uy * k * gap + py * Math.sin(k / 4 * Math.PI) * 4, v }; W.coins.push(c); V.coins.push(c) } }
        if (S.t >= (run.nFuel || 6) && S.stage < S.stages.length) { run.nFuel = S.t + 10; const ahead = sp * 1.6 + 30, side = (R() < .5 ? -1 : 1) * (30 + R() * 30) * LAT; { const o = { x: S.x + ux * ahead + px * side, y: S.y + uy * ahead + py * side }; W.fuel.push(o); V.fuel.push(o) } }
        if (S.y > (act === 1 ? 12 : 60) && S.y < 26000 && S.t >= (run.nHaz || 4)) { run.nHaz = S.t + 8 + R() * 3; const [k, dmg, r] = HAZ(S.y, R), ahead = sp * 2.3 + 40, side = (R() - .5) * 36 * LAT;
          const o = P.newObs(k, S.x + ux * ahead + px * side, S.y + uy * ahead + py * side, dmg, r, R() * 7, HAZSP[k] ? (R() < .5 ? -1 : 1) * HAZSP[k] : 0, (R() * 5) | 0, 1); W.obs.push(o); V.obs.push(o) }
      }
    }
    // DROP STAGE: once per stage, when a tenth of a tank is left (inside the green window), with probability opt.skill
    if (S.st === 'fly' && P.canDrop(S) && run.dropTried !== S.stage && S.stages[S.stage] <= .1 * K.fuel) { run.dropTried = S.stage; if (R() < opt.skill) { const dv = []; P.dropStage(S, dv); for (const e of dv) { run.stagesDropped++; run.stageT = S.t } } }
    // pilot: hold ~88 deg while burning, then follow velocity; boost in the perfect window at the apex
    const va = Math.atan2(S.vy, S.vx), tg = P.fuelLeft(S) > 0 ? 88 * Math.PI / 180 : va;
    if (act === 1) { ev.length = 0; P.flyStep(S, { pitch: P.pilot(S, md) }, h, V, ev); P.stepWorld(W, h); i++ }
    else {
    if (S.boosts > 0 && S.t > 1 && P.fuelLeft(S) <= 0 && Math.abs(S.vy) < 6) {
      const bp = K.bp; K.bp *= 1.3; if (P.useBoost(S)) { S.bonus.push(['Perfect boost', Math.round((40 + S.y * .02) * S.cur)]); run.boostsUsed++ } K.bp = bp;
    }
    ev.length = 0; P.flyStep(S, { pitch: clamp(P.wrap(tg - S.th) * 4, -1, 1) }, h, V, ev); P.stepWorld(W, h); i++;
    }
    const v = Math.hypot(S.vx, S.vy); if (!sonic && v > 343 && P.rhoAt(S.y) > .05) { sonic = true; S.bonus.push(['Sound barrier', 500 * S.cur]) }
    for (const e of ev) {
      if (e[0] === 'stage') { run.stagesDropped++; run.stageT = S.t } else if (e[0] === 'fuel') run.fuel++; else if (e[0] === 'balloon') run.balloons++; else if (e[0] === 'bounce') run.bounces++; else if (e[0] === 'dust') run.dust++; else if (e[0] === 'hit') run.hitK[e[1].k] = 1;
      else if (e[0] === 'loop') S.bonus.push(['Loop', 100]);
    }
  }
  if (!S.end) S.end = 'time';
  // results
  const rows = P.payout(S), st = { alt: S.maxAlt, dist: S.dist, spd: S.maxV * 3.6, time: S.air };
  let total = rows.reduce((a, r) => a + r[3], 0), rpG = 0;
  for (const k in st) if (st[k] > s.best[k]) s.best[k] = Math.round(st[k]);
  for (const k in P.MILES) while (s.miles[k] < P.MILES[k].length && st[k] >= P.MILES[k][s.miles[k]]) { total += act === 1 ? 0 : Math.round(P.MILES[k][s.miles[k]] * P.MILE_PAY[k] * P.A2CUR); rpG += 1; s.miles[k]++ }
  const chapters = [];
  let goals = 0; if (act === 1) for (const gl of P.a1Check(s.g1, S)) { s.g1[gl.s * 4 + gl.k] = 1; total += gl.pay; rpG += 1; goals++ }
  if (S.wallHit) s.wallKnock = P.wallAfterHit(s.wallKnock, S.wallHit);
  const chDone = c => c.k === 'alt' ? S.maxAlt >= c.y : c.fin ? !!S.wallBroken : !!s.g1[CHAPTERS.indexOf(c) * 4];
  while (s.chap < CHAPTERS.length && chDone(CHAPTERS[s.chap])) { const c = CHAPTERS[s.chap]; total += c.cash; rpG += c.rp; chapters.push(c.n); s.chap++ }
  s.st.flights++; s.st.coins += S.coins;
  const [ac0, ar] = checkAch(s, { alt: S.maxAlt, dist: S.dist, spd: S.maxV * 3.6, time: S.air, coins: S.coins, end: S.end, hits: S.hits, hp: S.hp, loops: S.loops, balloons: run.balloons, fuel: run.fuel, stagesDropped: run.stagesDropped, boostsUsed: run.boostsUsed, eng: !!K.nst, hitK: run.hitK, bounces: run.bounces, dust: run.dust });
  const ac = Math.round(ac0 * (act === 1 ? .1 : P.A2CUR)); total += ac; rpG += ar;
  if (S.maxAlt >= 10000) rpG += Math.floor(S.maxAlt / 10000);
  s.cash += total; s.rp += rpG; s.day++; s.lastEarn = total;
  return { act, md, goals, wall: S.wallBroken ? 'SMASH' : S.wallOver ? 'over' : S.wallHit ? 'hit' : '', dist: S.dist, alt: S.maxAlt, air: S.air, end: S.end, hits: S.hits, coins: S.coins, earned: total, rp: rpG, chapters };
}

/* ---------- play one story run ---------- */
function play(seed) {
  const R = seeded(seed * 7919 + 13), s = newSave(), reach = {}, flights = [];
  let minutes = 0, air = 0;
  for (let f = 1; f <= opt.max && s.chap < CHAPTERS.length; f++) {
    const log = []; shop(s, log); { const [c0, r0] = checkAch(s, null); s.cash += Math.round(c0 * (s.chap < NL ? .1 : P.A2CUR) - c0) }   // purchase-based achievements pay in the hangar (checkAch already added the base cash)
    const r = fly(s, R); minutes += (opt.overhead + r.air / opt.ff) / 60; air += r.air / opt.ff / 60;
    flights.push(Object.assign({ f, bought: log }, r));
    for (const c of r.chapters) reach[c] = { flights: f, minutes };
    if (opt.verbose) console.log(`#${String(f).padStart(3)} A${r.act} ${String(Math.round(r.act === 1 ? r.dist : r.alt)).padStart(6)} m${r.act === 1 ? '>' : '^'} ${r.end.padEnd(6)} ${r.md || ''} g${r.goals || 0}${r.wall ? ' WALL:' + r.wall : ''} hits ${r.hits}  +$${r.earned} +${r.rp}RP  ${r.chapters.length ? '[' + r.chapters.join(', ') + '] ' : ''}${log.length ? 'bought: ' + log.join(', ') : ''}`);
  }
  let streak = 0, worst = 0; for (const x of flights) { if (x.act !== 1) break; if (x.goals || x.chapters.length) streak = 0; else worst = Math.max(worst, ++streak) }
  const gl = flights.slice(0, 20).map(x => x.goals || 0);
  const early = flights.slice(0, 17).map(x => x.bought.length), cat = flights.findIndex(x => x.bought.includes('Hay Catapult')) + 1;
  const inc = flights.slice(0, 17).map(x => x.earned / Math.max(1, flights[0].earned)), parts = s.partRatios || [];
  return { reach, flights: flights.length, minutes, air, done: s.chap >= CHAPTERS.length, early, cat, inc, parts, worst, gl };
}

/* ---------- report ---------- */
const runs = []; for (let k = 0; k < opt.seeds; k++) { if (opt.verbose) console.log(`\n--- seed ${k + 1} ---`); runs.push(play(k + 1)) }
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN };
const rows = CHAPTERS.map(c => { const f = runs.map(r => r.reach[c.n]).filter(Boolean); return { chapter: c.n, alt: c.y, flights: med(f.map(x => x.flights)), minutes: med(f.map(x => x.minutes)), reached: f.length } });
if (opt.json) { console.log(JSON.stringify({ opt, rows, runs: runs.map(r => ({ flights: r.flights, minutes: r.minutes, air: r.air, done: r.done })) }, null, 1)); process.exit(0) }
console.log(`\nWhen Pigs Fly pacing  (strategy=${opt.strategy}, ff=${opt.ff}x, overhead=${opt.overhead}s/flight, ${opt.seeds} seeds, median)`);
console.log('Chapter          Target   Flights   Minutes');
for (const [i, r] of rows.entries()) { if (i === 0) console.log('-- Act 1: distance --'); if (i === NL) console.log('-- Act 2: height --'); console.log(`${r.chapter.padEnd(15)} ${String(r.alt).padStart(7)}   ${r.reached ? String(r.flights).padStart(7) : '      -'}   ${r.reached ? r.minutes.toFixed(1).padStart(7) : '      -'}${r.reached < runs.length ? `  (${r.reached}/${runs.length} runs)` : ''}`) }
const a1 = rows[NL - 1];
const pr = runs.flatMap(r => r.parts).sort((a, b) => a - b);
console.log(`\nShape (median): income vs flight 1 for flights 1-17: ${[...Array(17).keys()].map(k => { const v = med(runs.map(r => r.inc[k] || 0)); return v < 10 ? v.toFixed(1) : Math.round(v) }).join(' ')}`);
console.log(`New parts in Act 1 cost (in flights of the last flight's income): median ${pr.length ? pr[pr.length >> 1].toFixed(1) : '-'}, middle half ${pr.length ? pr[pr.length >> 2].toFixed(1) + '-' + pr[(pr.length * 3) >> 2].toFixed(1) : '-'}`);
console.log(`Act 1 goals met per flight (median, flights 1-20): ${[...Array(20).keys()].map(k => med(runs.map(r => r.gl[k] || 0))).join(' ')}   (reference 15-day guide: 1 or 2 a day, all 20 by day 16)`);
console.log(`Longest Act 1 run of flights with no goal or landmark (worst run): ${Math.max(...runs.map(r => r.worst))}   (target: 2 or fewer)`);
console.log(`Early game (median): items bought before flights 1-17: ${[...Array(17).keys()].map(k => med(runs.map(r => r.early[k] || 0))).join(' ')}; Hay Catapult bought before flight ${med(runs.map(r => r.cat))}`);
console.log(`Act 1 done: ${a1.reached ? `${a1.flights} flights, ${a1.minutes.toFixed(0)} min` : 'not reached'}   target ~17 flights (Learn to Fly 1 'good player' pace)`);
const sp = rows[rows.length - 1];
const ma = med(runs.map(r => r.air)), mm = med(runs.map(r => r.minutes));
console.log(`\nWhole story: ${mm.toFixed(0)} min = ${ma.toFixed(0)} min in the air (at ${opt.ff}x) + ${(mm - ma).toFixed(0)} min on the pad, results and hangar`);
const sf = runs.filter(r => r.done).map(r => r.flights).sort((x, y) => x - y);
if (sf.length) console.log(`Spread over ${runs.length} seeds: ${sf[0]}-${sf[sf.length - 1]} flights to space (middle half ${sf[sf.length >> 2]}-${sf[(sf.length * 3) >> 2]})`);
console.log(`Space: ${sp.reached ? `${sp.flights} flights, ${sp.minutes.toFixed(0)} min` : 'not reached'}   Act 2 target ~70 flights after Act 1 (~87 total)`);
