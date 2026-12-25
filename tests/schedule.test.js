"use strict";
const test = require("node:test"), A = require("node:assert/strict"), S = require("../schedule.js"), T = require("../trip-data.js"), R = require("../routes.js");
const E = S.make(T, R), row = (c, id) => c.rows.find(r => r.id === id), fin = (s, d) => E.compute(s, d).finish;

// The original agency order with every place on: a long day that exercises the rules.
const allOn = (o, w) => ({ o, i: Object.fromEntries(o.map(i => [i, w && T.days[5].items.concat(T.days[6].items).some(x => x.id === i && x.hard) ? { on: true, w: "car" } : { on: true }])) });
const FULL = { days: {
  d6: allOn("bfast meenmutty banasura lunch pookode enooru lakkidi honey dinner".split(" "), 1),
  d7: Object.assign({ s: 480 }, allOn("bfast teagarden soochipara lunch attamala zipline kandi kanthanpara dinner".split(" "), 1)),
  d8: allOn("doddabetta teafactory eagle botanical lunch rose ootylake pine pykara dinner".split(" ")) } };
for (const i of ["soochipara", "zipline", "kandi"]) FULL.days.d6.i[i] = { on: false };
for (const i of ["lakkidi", "pookode", "pykara"]) FULL.days.d7.i[i] = { on: false };
const mg = (d, p) => { const n = E.clone(FULL); Object.assign(n.days[d], p); return n; };

test("every built-in drive has a real road time", () => {
  for (const d of T.days) { const ids = [...new Set([d.start.at, ...d.items.map(i => i.at), d.end.at].filter(Boolean))];
    for (const a of ids) for (const b of ids) if (a !== b) { const t = E.travel({}, a, b, d.id); A.ok(t.min > 0 && t.line, `${d.id} ${a}>${b}`); A.ok(!t.guess); } }
});
test("positions match between the plan and the route tool", () => {
  const p = require("../tools/places.json").places; for (const k in T.places) A.deepEqual(T.places[k].ll, p[k], k);
});
test("all three tour plans end on time, with every open place reached in time and nothing planned twice", () => {
  for (const [name, st] of [["most", {}], ["big", { days: T.plans.big }], ["easy", { days: T.plans.easy }]]) {
    const seen = [];
    for (const d of ["d6", "d7", "d8"]) { const c = E.compute(st, d); A.equal(c.level, "ok", name + d); for (const r of c.live) { A.equal(r.warn.length, 0, name + r.id); if (r.kind === "stop") seen.push(r.id); } }
    A.equal(new Set(seen).size, seen.length); A.ok(seen.includes("pykara")); A.ok(seen.length >= { most: 18, big: 12, easy: 11 }[name], name + seen.length);
  }
});
test("every agency place can still be added on some tour day", () => { const all = new Set(["d6", "d7", "d8"].flatMap(d => T.days.find(x => x.id === d).items.map(i => i.id))); for (const i of "meenmutty banasura pookode enooru lakkidi honey teagarden soochipara attamala zipline kandi kanthanpara pykara pine ootylake rose botanical doddabetta teafactory eagle".split(" ")) A.ok(all.has(i), i); });
test("Pykara is on the way in, with 20 minutes to spare even after the delay setting", () => { const p = row(E.compute({}, "d7"), "pykara"); A.ok(p.arr <= p.it.last - 20); });
test("30 Dec: those who wait are dropped at the hotel before the first hard place", () => { const q = E.compute({ days: T.plans.big }, "d6").live.map(r => r.id); A.equal(q.indexOf("hdrop"), q.indexOf("soochipara") - 1); A.ok(!q.includes("hpick")); });
test("a late start on 31 Dec never suggests skipping Pykara", () => { const g = E.suggest({ days: { d7: { s: 480 } } }, "d7"); A.ok(g.ok); A.ok(!g.skip.some(x => x.id === "pykara")); });
test("times always move forward", () => { for (const d of T.days) { let t = 0; for (const r of E.compute({}, d.id).live) { A.ok(r.arr >= t && r.leave >= r.arr, d.id + r.id); t = r.leave; } } });
test("both trains have a safe margin", () => { for (const d of ["d1", "d9"]) { const c = E.compute({}, d); A.equal(c.level, "ok"); A.ok(c.margin >= 45); } });
test("a late start makes the train warning turn red", () => { const c = E.compute({ days: { d9: { s: 11 * 60 } } }, "d9"); A.equal(c.level, "bad"); A.ok(c.margin < 0); });
test("skipping saves time and turning it back on restores it", () => {
  const a = fin(FULL, "d8"), s = E.setItem(FULL, "d8", "pykara", { on: false }); A.ok(a - fin(s, "d8") >= 90); A.equal(fin(E.setItem(s, "d8", "pykara", { on: true }), "d8"), a);
});
test("longer stay and longer drive push the finish", () => { const a = fin(FULL, "d6"); A.equal(fin(E.setItem(FULL, "d6", "pookode", { m: row(E.compute(FULL, "d6"), "pookode").min + 30 }), "d6"), a + 30); A.equal(fin(E.setItem(FULL, "d6", "honey", { d: 20 }), "d6"), a + 20); });
test("a drive cannot go below zero", () => A.ok(row(E.compute(E.setItem(FULL, "d6", "honey", { d: -500 }), "d6"), "honey").travel === 0));
test("reordering changes the route", () => { const o = E.order(FULL, "d8"); o.unshift(o.splice(o.indexOf("pykara"), 1)[0]); const c = E.compute(mg("d8", { o }), "d8"); A.equal(c.rows[1].id, "pykara"); A.notEqual(c.finish, fin(FULL, "d8")); });
test("real times replace planned times", () => {
  const p = row(E.compute(FULL, "d6"), "banasura"), c = E.compute(mg("d6", { a: { banasura: { a: p.arr + 40 } } }), "d6"), b = row(c, "banasura");
  A.equal(b.arr, p.arr + 40); A.ok(b.here); A.ok(row(c, "meenmutty").done); A.equal(c.finish, fin(FULL, "d6") + 40); A.equal(c.next.id, "lunch");
});
test("leaving marks a stop done and moves to the next", () => { const c = E.compute(mg("d6", { a: { start: { l: 370 } } }), "d6"); A.ok(c.started); A.equal(c.here, null); A.equal(c.next.id, "bfast"); });
test("a breakfast stop does not lengthen the drive", () => {
  const c = E.compute(FULL, "d6"), s = E.compute(E.setItem(FULL, "d6", "bfast", { on: false }), "d6"); A.equal(c.finish - s.finish, 45);
  A.equal(row(c, "bfast").travel + row(c, "meenmutty").travel, row(s, "meenmutty").travel);
});
test("light show: stay until it ends, warn if missed", () => {
  A.equal(row(E.compute({}, "d3"), "adiyogi").leave, 1160); const c = E.compute({ days: { d3: { s: 14 * 60 } } }, "d3"); A.ok(row(c, "adiyogi").warn.some(w => w.k === "show"));
});
test("waits for opening time and the temple break", () => {
  const w = E.compute({ days: { d4: { s: 7 * 60 } } }, "d4"); A.ok(row(w, "wonderla").wait > 0); A.equal(row(w, "wonderla").leave, 1080);
  const o = ["chamundi", "palace"], c = row(E.compute({ days: { d5: { o, s: 660 } } }, "d5"), "chamundi"); A.ok(c.begin >= 930 || c.arr < 840);
});
test("fit the day reaches the target on every late day", () => { for (const d of ["d6", "d7", "d8"]) { const g = E.suggest(FULL, d); A.ok(g.ok, d); A.ok(g.after < g.before); A.ok(g.skip.length <= 5); } });
test("fit the day never touches finished stops", () => { const g = E.suggest(mg("d8", { a: { botanical: { a: 800 } } }), "d8"); for (const s of g.skip) A.ok(!["doddabetta", "teafactory", "eagle", "botanical"].includes(s.id)); });
test("the unconfirmed glass bridge is among the first to go", () => A.ok(E.suggest(FULL, "d7").skip.some(s => s.id === "attamala")));
test("own stop: near a place, at a point, or on the way", () => {
  for (const x of [{ near: "pine" }, { ll: [11.43, 76.66] }, {}]) { const s = { custom: { x1: Object.assign({ day: "d8", name: "Shop", min: 30 }, x) }, days: { d8: { o: [...E.order({}, "d8"), "x1"] } } }; const c = E.compute(s, "d8"); A.ok(row(c, "x1").on); A.ok(isFinite(c.finish) && c.finish >= fin({}, "d8") + 30 - 5); }
});
test("moving the Mysuru hotel keeps long drives sensible", () => { const a = E.travel({}, "mysuru", "meenmutty", "d6").min, b = E.travel({ places: { mysuru: { ll: [12.3052, 76.6552] } } }, "mysuru", "meenmutty", "d6").min; A.ok(Math.abs(a - b) < 15); });
test("after midnight keeps counting", () => A.ok(E.compute(E.setItem({}, "d8", "lunch", { m: 300 }), "d8").finish > 1440));
test("share link round trip, with Telugu text", () => { const s = { v: 1, buf: [40, 5], days: { d6: { s: 390, o: ["honey"], i: { honey: { on: false, d: 10 } }, a: { honey: { a: 900, l: 930 } } } }, custom: { x1: { day: "d6", name: "గుడి", min: 20, near: "honey" } }, places: { mysuru: { name: "Hotel", ll: [12.3, 76.6] } }, checks: { cash: 1 } }; A.deepEqual(JSON.parse(JSON.stringify(S.unpack(S.pack(s)))), s); });
test("damaged or hostile links are cleaned", () => {
  A.equal(S.unpack("zzz"), null); const s = S.clean({ buf: "bad", days: { "<x>": {}, d6: { s: "9", i: { "a b": { m: 1 }, honey: { m: 1e9, on: "yes" } } } }, custom: { x1: { day: "d6", name: { a: 1 }, min: "x" } } });
  A.equal(s.buf, undefined); A.deepEqual(Object.keys(s.days), ["d6"]); A.deepEqual(s.days.d6.i, { honey: {} }); A.equal(s.custom.x1.min, 30);
});
test("reads Google Maps links and plain numbers", () => {
  A.deepEqual(S.parseLL("12.3051, 76.6551"), [12.3051, 76.6551]);
  A.deepEqual(S.parseLL("https://www.google.com/maps/place/13%C2%B004'17.3%22N/@13.0724422,77.6207271,2128m/data=!3m1!8m2!3d13.071469!4d77.626831?entry=ttu"), [13.071469, 77.626831]);
  A.equal(S.parseLL("https://maps.app.goo.gl/abc"), null); A.equal(S.parseLL("hello"), null);
});

const hotel = (d, ...ids) => ids.reduce((s, i) => E.setItem(s, d, i, { w: "hotel" }), FULL), seq = c => c.live.map(r => r.id);
test("waiting in the car changes no times", () => { for (const d of ["d6", "d7", "d8"]) { let s = FULL; for (const r of E.compute(FULL, d).live) if (r.it.hard) s = E.setItem(s, d, r.id, { w: "car" }); A.equal(fin(s, d), fin(FULL, d)); } });
test("31 Dec: they stay from the morning and are collected once, on the way to Ooty", () => {
  for (const ids of [["soochipara"], ["kandi"], ["soochipara", "attamala", "zipline", "kandi"]]) {
    const c = E.compute(hotel("d7", ...ids), "d7"), q = seq(c), extra = c.finish - fin(FULL, "d7");
    A.ok(c.care.stay && !q.includes("hdrop")); A.equal(q.indexOf("hpick"), q.indexOf("kanthanpara") + 1); A.ok(extra > 0 && extra <= 75, String(extra)); A.ok(row(c, "teagarden").away);
  }
});
test("1 Jan: a short drop and pickup in the middle of the day", () => {
  const c = E.compute(hotel("d8", "rose"), "d8"), q = seq(c); A.equal(q.indexOf("hdrop"), q.indexOf("rose") - 1); A.equal(q.indexOf("hpick"), q.indexOf("rose") + 1);
  A.ok(row(c, "hpick").travel > 0 && c.finish > fin(FULL, "d8")); A.ok(!row(c, "botanical").away && !row(c, "ootylake").away);
});
test("30 Dec: a late choice still drops them on the way in", () => { const c = E.compute(hotel("d6", "enooru"), "d6"), q = seq(c); A.equal(q.indexOf("hdrop"), q.indexOf("meenmutty") - 1); A.ok(c.finish - fin(FULL, "d6") <= 45); });
test("30 Dec: dropped at tonight's hotel on the way, no pickup", () => { const c = E.compute(hotel("d6", "meenmutty"), "d6"), q = seq(c); A.ok(q.includes("hdrop") && !q.includes("hpick")); A.ok(row(c, "honey").away); });
test("Wonderla: staying at Hegde Nagar changes no times", () => { const c = E.compute({}, "d4"); A.ok(c.care.stay && !c.care.drop && !c.care.pick); A.equal(c.finish, fin(E.setItem({}, "d4", "wonderla", { w: "all" }), "d4")); });
test("skipping the hard place removes its drop and pickup", () => { const s = E.setItem(hotel("d8", "pykara"), "d8", "pykara", { on: false }); A.equal(E.compute(s, "d8").care, null); A.equal(fin(s, "d8"), fin(E.setItem(FULL, "d8", "pykara", { on: false }), "d8")); });
test("the waiting choice survives a shared link", () => { const s = S.unpack(S.pack(Object.assign({ v: 1 }, hotel("d7", "kandi")))); A.equal(fin(s, "d7"), fin(hotel("d7", "kandi"), "d7")); A.equal(S.clean({ days: { d7: { i: { kandi: { w: "<b>" } } } } }).days.d7.i.kandi.w, undefined); });

test("at hard places in the main plan, those who stay behind wait in the car", () => { for (const d of ["d6", "d7", "d8"]) { const c = E.compute({}, d); A.equal(c.care, null); for (const r of c.live) if (r.it.hard) A.equal(r.way, "car", r.id); } });
test("the longer plans give full visit times", () => { const c = E.compute({ days: T.plans.big }, "d7"); A.equal(row(c, "pykara").min, 60); A.equal(row(c, "pookode").min, 60); });
test("every photo has both sizes, a photographer, a licence and a source, and belongs to a place", () => {
  const P = require("../photos.js"), fs = require("fs"), f = new Set(fs.readdirSync(__dirname + "/../img")); let n = 0;
  for (const k in P) { A.ok(T.places[k], k); P[k].forEach((x, i) => { n += 2; A.ok(f.has(`${k}-${i + 1}.webp`) && f.has(`${k}-${i + 1}s.webp`), k + i); A.ok(x[0] && x[1] && /^https:\/\/commons\.wikimedia\.org\//.test(x[3]), k + i); A.ok(!/NC|ND/.test(x[1])); }); }
  A.equal(f.size, n);
});
