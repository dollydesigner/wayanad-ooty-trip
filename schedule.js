/* Trip calculator. No page code here, so it can be tested on its own (see tests/). All times are minutes after midnight. */
(function (root) {
  "use strict";
  const rad = Math.PI / 180;
  const km = (a, b) => {
    const s = Math.sin((b[0] - a[0]) * rad / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin((b[1] - a[1]) * rad / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(s));
  };
  const hopMin = k => k < 0.15 ? 0 : k * 1.4 / 28 * 60;          // short unknown road: 1.4 x straight line at 28 km/h
  const r5 = m => Math.ceil(Math.round(m) / 5) * 5;
  const BUFFERS = { light: [20, 5], normal: [35, 10], heavy: [60, 15] };

  function make(TRIP, ROUTES) {
    const day = id => TRIP.days.find(d => d.id === id);
    const dst = (st, id) => (st.days && st.days[id]) || {};

    function place(st, id) {
      const own = st.places && st.places[id], base = TRIP.places[id];
      if (own) return { id, name: own.name || base.name, ll: own.ll || base.ll, q: own.ll ? undefined : base.q, base: base.ll, moved: !!own.ll };
      if (base) return { id, name: base.name, ll: base.ll, q: base.q, base: base.ll };
      const c = (st.custom || {})[id];
      return c ? { id, name: c.name, ll: c.ll || null, near: c.near, custom: true } : null;
    }
    function known(a, b, d) {                                    // built-in road time between two built-in places
      if (a === b) return { min: 0, km: 0, line: null };
      const r = ROUTES[a + ">" + b], q = r || ROUTES[b + ">" + a];
      if (!q) return null;
      const g = TRIP.google[a + ">" + b] || (TRIP.google[b + ">" + a]);
      return { min: g || q[0] * (d.factor || 1.4), km: q[1], line: q[2], rev: !r };
    }
    function anchor(st, p, d) {                                  // nearest built-in place, plus the extra bit of road
      if (TRIP.places[p.id]) return { id: p.id, extra: p.moved ? km(p.ll, p.base) : 0 };
      if (p.near && TRIP.places[p.near]) return { id: p.near, extra: 0 };
      if (!p.ll) return null;
      let best = null;
      for (const id of placesOf(d)) { const k = km(p.ll, TRIP.places[id].ll); if (!best || k < best.extra) best = { id, extra: k }; }
      return best;
    }
    const placesOf = d => [...new Set([d.start.at, ...d.items.map(i => i.at), d.end.at].filter(Boolean))];
    function travel(st, a, b, d) {
      if (!a || !b || a === b) return { min: 0, km: 0 };
      const A = place(st, a), B = place(st, b);
      if (!A || !B) return { min: 0, km: 0 };
      const x = anchor(st, A, d), y = anchor(st, B, d);
      if (!x || !y) return { min: 0, km: 0 };
      if (x.id === y.id && A.ll && B.ll) { const k = km(A.ll, B.ll); return { min: hopMin(k), km: k * 1.4, guess: true }; }
      const m = known(x.id, y.id, d), e = x.extra + y.extra;
      if (m) return { min: m.min + hopMin(e), km: m.km + e * 1.4, line: e < 3 ? m.line : null, rev: m.rev, guess: e > .15 };
      const k = km(A.ll || TRIP.places[x.id].ll, B.ll || TRIP.places[y.id].ll);
      return { min: k * 1.4 / 35 * 60, km: k * 1.4, guess: true };
    }

    function order(st, id) {
      const d = day(id), s = dst(st, id), all = d.items.map(i => i.id).concat(Object.keys(st.custom || {}).filter(c => st.custom[c].day === id));
      const o = (s.o || []).filter(i => all.includes(i));
      all.forEach((x, n) => { if (!o.includes(x)) { const p = all[n - 1], at = o.indexOf(p); o.splice(st.custom && st.custom[x] ? o.length : at + 1, 0, x); } });
      return o;
    }
    function item(st, id, iid) {
      const d = day(id), b = d.items.find(i => i.id === iid);
      if (b) return b;
      if (iid === "hdrop" || iid === "hpick") { const at = d.rest.at, nm = place(st, at).name; return { id: iid, kind: "hotel", at, min: 15, name: (iid === "hdrop" ? "Drop at " : "Pick up from ") + nm }; }
      const c = st.custom[iid];
      return { id: iid, kind: "stop", at: (c.ll || c.near) ? iid : null, name: c.name, min: c.min, custom: true, pri: 2 };
    }
    const isOn = (st, id, it) => { const e = (dst(st, id).i || {})[it.id] || {}; return e.on === undefined ? !it.off : !!e.on; };
    /* What those who cannot manage a place do there: "all" = come along, "car" = wait in the car, "hotel" = stay at the hotel. */
    const way = (st, id, it) => ((dst(st, id).i || {})[it.id] || {}).w || it.wait || (it.hard && it.plan) || (it.hard ? "car" : "all");
    /* One drop before the first "hotel" place and, where the day ends elsewhere, one pickup after the last.
       A detour over 45 minutes is not worth it: then they stay from the morning, or until the last place of the day. */
    function care(st, id, ids) {
      const d = day(id); if (!d.rest) return null;
      const on = ids.map(i => item(st, id, i)).filter(it => isOn(st, id, it)), h = on.filter(it => it.kind === "stop" && way(st, id, it) === "hotel"); if (!h.length) return null;
      const at = d.rest.at, go = on.filter(it => it.at), home = d.start.at === at, min = (x, y) => travel(st, x, y, d).min, extra = (x, y) => min(x, at) + min(at, y) - min(x, y);
      let i = go.indexOf(h[0]), j = go.indexOf(h[h.length - 1]); if (i < 0) i = 0; if (j < 0) j = go.length - 1;
      const o = { at, ask: d.rest.ask, pick: !!d.rest.pick, drop: false, stay: false, first: (go[i] || h[0]).id };
      if (!i) o.stay = home;
      else if (extra(go[i - 1].at, go[i].at) > 45) { o.stay = home; o.first = go[0].id; }
      if (o.stay) o.first = on[0].id;
      const k = go.findIndex(it => it.id === o.first), before = k > 0 ? go[k - 1].at : d.start.at;
      o.drop = !o.stay && before !== at;
      if (j < go.length - 1 && extra(go[j].at, go[j + 1].at) > 45) j = go.length - 1;
      o.last = (go[j] || h[h.length - 1]).id;
      return o;
    }
    const buffer = st => BUFFERS[st.buf] || (Array.isArray(st.buf) ? st.buf : BUFFERS.normal);

    function compute(st, id) {
      const d = day(id), s = dst(st, id), act = s.a || {}, edits = s.i || {}, [pct, pad] = buffer(st);
      const rows = [], sa = act.start || {};
      let t = sa.l !== undefined ? sa.l : (s.s !== undefined ? s.s : d.start.time), prev = d.start.at;
      rows.push({ id: "start", kind: "start", it: d.start, on: true, arr: t, leave: t, travel: 0, place: place(st, prev), act: sa, warn: [] });
      const ids = order(st, id), cr = care(st, id, ids);
      if (cr) { if (cr.pick) ids.splice(ids.indexOf(cr.last) + 1, 0, "hpick"); if (cr.drop) ids.splice(ids.indexOf(cr.first), 0, "hdrop"); }
      ids.push("end");
      let away = false;
      let credit = 0;                                            // part of the next drive already done before a meal stop
      const nextDrive = n => {
        for (let k = n + 1; k < ids.length; k++) {
          const it = ids[k] === "end" ? d.end : item(st, id, ids[k]);
          if (!it.at || (ids[k] !== "end" && !isOn(st, id, it))) continue;
          const m = it.at === prev ? 0 : travel(st, prev, it.at, d).min;
          return m > 0 ? r5(m * (1 + pct / 100) + pad) : 0;
        }
        return 0;
      };
      for (let n = 0; n < ids.length; n++) {
        const iid = ids[n];
        const end = iid === "end", it = end ? d.end : item(st, id, iid), on = end || isOn(st, id, it), e = edits[iid] || {}, a = act[iid] || {};
        const at = it.at || null, row = { id: iid, kind: end ? "end" : it.kind, it, on, act: a, edit: e, place: at ? place(st, at) : null, warn: [] };
        rows.push(row);
        if (!end && it.kind === "stop") row.way = way(st, id, it);
        if (cr && iid === cr.first) away = true;
        if (iid === "hpick") away = false;
        row.away = away && !end;
        if (!on) { const dv = travel(st, prev, at, d); row.km = dv.km; continue; }
        const dv = at ? travel(st, prev, at, d) : { min: 0, km: 0 };
        const moves = at && at !== prev && dv.min > 0;
        row.from = prev; row.km = dv.km; row.line = dv.line; row.rev = dv.rev; row.guess = dv.guess; row.moves = !!moves;
        if (moves) { row.travel = r5(dv.min * (1 + pct / 100) + pad) - credit; credit = 0; }
        else if (!at) {                                          // meal on the way: part of the next drive comes first
          const left = nextDrive(n) - credit;
          row.travel = a.a !== undefined ? Math.max(0, Math.min(left, a.a - t)) : it.into ? Math.max(0, Math.min(it.into, Math.floor(left * .7 / 5) * 5)) : 0;
          credit += row.travel;
        } else row.travel = 0;
        row.travel = Math.max(0, row.travel + (e.d || 0));
        row.arr = a.a !== undefined ? a.a : t + row.travel;
        if (at) prev = at;
        if (end) { row.leave = row.arr; t = row.arr; continue; }
        let begin = row.arr;
        if (it.open && begin < it.open && a.l === undefined) { row.wait = it.open - begin; begin = it.open; }
        if (it.gap && begin >= it.gap[0] && begin < it.gap[1] && a.l === undefined) { row.wait = it.gap[1] - begin; begin = it.gap[1]; }
        const min = Math.max(0, e.m !== undefined ? e.m : it.min);
        row.min = min;
        if (it.until) { const u = it.until + (e.u || 0); row.until = u; row.leave = Math.max(u, begin + 15); }
        else row.leave = begin + min;
        if (a.l !== undefined) row.leave = a.l;
        row.leave = Math.max(row.leave, row.arr);
        row.begin = begin;
        if (it.close) {
          const last = it.last || it.close;
          if (row.arr >= last) row.warn.push({ k: "closed", at: last });
          else if (row.leave > it.close) row.warn.push({ k: "short", at: it.close, left: it.close - begin });
        }
        if (it.show && row.arr > it.show) row.warn.push({ k: "show", at: it.show });
        t = row.leave;
      }
      // everything before the last tapped button counts as done
      const live = rows.filter(r => r.on);
      let last = -1; live.forEach((r, n) => { if (r.act.a !== undefined || r.act.l !== undefined) last = n; });
      live.forEach((r, n) => { r.done = n < last || (n === last && (r.act.l !== undefined || r.kind === "end")); r.here = n === last && !r.done; });
      const end = rows[rows.length - 1], target = s.t !== undefined ? s.t : d.end.target;
      const out = { care: cr, day: d, rows, live, end, finish: end.arr, target, started: last >= 0, next: live.find(r => !r.done && !r.here) || null, here: live.find(r => r.here) || null };
      if (d.end.by) { out.margin = d.end.by - end.arr; out.level = out.margin < 15 ? "bad" : out.margin < 40 ? "warn" : "ok"; }
      else out.level = end.arr <= target ? "ok" : end.arr <= target + 60 ? "warn" : "bad";
      out.closed = live.filter(r => !r.done && !r.here && r.warn.some(w => w.k === "closed" || w.k === "show"));
      return out;
    }

    const clone = x => JSON.parse(JSON.stringify(x));
    function setItem(st, id, iid, patch) {
      const n = clone(st); n.days = n.days || {}; const s = n.days[id] = n.days[id] || {}; s.i = s.i || {}; s.i[iid] = Object.assign({}, s.i[iid], patch); return n;
    }
    const good = c => c.level === "ok" && !c.closed.length;
    /* Which places to skip so the day ends on time. Closed places go first, then the least important that save the most time. */
    function suggest(st, id) {
      let s = st, c = compute(s, id); const before = c.finish, skip = [];
      while (!good(c) && skip.length < 12) {
        const opts = c.live.filter(r => r.kind !== "start" && r.kind !== "end" && !r.done && !r.here && (r.kind === "stop") && !r.it.keep).map(r => {
          const n = setItem(s, id, r.id, { on: false }), cc = compute(n, id), saved = c.finish - cc.finish;
          const shut = r.warn.some(w => w.k === "closed");
          return { r, n, cc, saved, score: (shut ? 1e4 : 0) + (r.it.risky ? 5e3 : 0) + saved * [0, .35, 1, 1.7][r.it.pri || 2] };
        }).filter(o => o.saved > 0 || o.score >= 5e3).sort((a, b) => b.score - a.score);
        if (!opts.length) break;
        const o = opts[0]; skip.push({ id: o.r.id, name: o.r.it.name, saved: o.saved, closed: o.r.warn.some(w => w.k === "closed") }); s = o.n; c = compute(s, id);
      }
      return { skip, before, after: c.finish, state: s, ok: good(c), result: c };
    }
    return { compute, suggest, travel: (st, a, b, id) => travel(st, a, b, day(id)), order, item, isOn, way, place, setItem, buffer, day, clone };
  }

  /* ---- share links and place input ---- */
  const enc = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));
  function parseLL(txt) {                                         // full Google Maps link or "lat, lon"
    let s = String(txt || ""); try { s = decodeURIComponent(s); } catch (e) { }
    const m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || s.match(/[?&](?:q|query|destination|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || s.match(/^\s*\(?(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\)?\s*$/);
    if (!m) return null;
    const ll = [+m[1], +m[2]];
    return ll[0] > 6 && ll[0] < 38 && ll[1] > 67 && ll[1] < 98 ? ll : null;     // must be in India
  }
  function clean(x) {                                             // accept only known shapes from a link or file
    const o = { v: 1 }, num = n => typeof n === "number" && isFinite(n) && Math.abs(n) < 5000, str = (s, n) => String(s || "").slice(0, n);
    const ll = a => Array.isArray(a) && a.length === 2 && a.every(n => typeof n === "number" && isFinite(n)) ? a : undefined;
    if (!x || typeof x !== "object") return null;
    if (typeof x.buf === "string" && BUFFERS[x.buf]) o.buf = x.buf; else if (Array.isArray(x.buf) && x.buf.length === 2 && x.buf.every(num)) o.buf = x.buf.map(n => Math.min(200, Math.max(0, n)));
    if (x.h24) o.h24 = 1; if (x.big) o.big = 1;
    const key = /^[a-z0-9]{1,20}$/i;
    o.days = {}; for (const [d, s] of Object.entries(x.days || {})) {
      if (!/^d\d+$/.test(d) || !s || typeof s !== "object") continue; const n = o.days[d] = {};
      if (num(s.s)) n.s = s.s; if (num(s.t)) n.t = s.t;
      if (Array.isArray(s.o)) n.o = s.o.filter(k => typeof k === "string" && key.test(k)).slice(0, 60);
      for (const [f, ks] of [["i", ["m", "d", "u"]], ["a", ["a", "l"]]]) if (s[f] && typeof s[f] === "object") {
        n[f] = {}; for (const [k, e] of Object.entries(s[f])) if (key.test(k) && e && typeof e === "object") { const r = n[f][k] = {}; ks.forEach(q => { if (num(e[q])) r[q] = e[q]; }); if (f === "i" && typeof e.on === "boolean") r.on = e.on; if (f === "i" && ["all", "car", "hotel"].includes(e.w)) r.w = e.w; }
      }
    }
    o.custom = {}; for (const [k, c] of Object.entries(x.custom || {})) if (/^x[a-z0-9]+$/.test(k) && c && /^d\d+$/.test(c.day)) o.custom[k] = { day: c.day, name: str(c.name, 60) || "Stop", min: num(c.min) ? c.min : 30, ll: ll(c.ll), near: key.test(c.near || "") ? c.near : undefined };
    o.places = {}; for (const [k, p] of Object.entries(x.places || {})) if (key.test(k) && p) o.places[k] = { name: str(p.name, 60) || undefined, ll: ll(p.ll) };
    o.checks = {}; for (const [k, c] of Object.entries(x.checks || {})) if (key.test(k) && c) o.checks[k] = 1;
    return o;
  }
  const api = { make, km, parseLL, clean, BUFFERS, pack: st => enc(JSON.stringify(st)), unpack: s => { try { return clean(JSON.parse(dec(s))); } catch (e) { return null; } } };
  root.Schedule = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
