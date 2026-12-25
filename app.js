/* Page code: draws the plan, saves changes on this phone, and handles sharing and maps. */
(function () {
  "use strict";
  const T = window.TRIP, E = Schedule.make(T, window.ROUTES), KEY = "trip-guide-v1";
  const $ = s => document.querySelector(s), view = $("#view"), dlg = $("#dlg"), toastEl = $("#toast");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DAYNAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  /* ---------- time ---------- */
  const fake = new URLSearchParams(location.search).get("now"), t0 = Date.now();       // ?now=2026-12-30T10:00 previews the trip day
  const now = () => fake ? new Date(new Date(fake).getTime() + Date.now() - t0) : new Date();
  const minsOn = d => Math.floor((now() - new Date(d.date + "T00:00")) / 60000);
  function clock(m, plain) {
    const plus = m >= 1440; m = ((Math.round(m) % 1440) + 1440) % 1440; const H = Math.floor(m / 60), M = String(m % 60).padStart(2, "0");
    const s = st.h24 ? String(H).padStart(2, "0") + ":" + M : ((H + 11) % 12 + 1) + ":" + M + (H < 12 ? " am" : " pm");
    return s + (plus && !plain ? " next day" : "");
  }
  const dur = m => { m = Math.round(m); const H = Math.floor(m / 60), M = m % 60; return H ? H + " h" + (M ? " " + M + " min" : "") : M + " min"; };
  const toInput = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
  const fromInput = v => { const m = /^(\d\d):(\d\d)/.exec(v || ""); return m ? +m[1] * 60 + +m[2] : null; };
  const night = (m, dayStart) => m !== null && m < 240 && dayStart > 240 ? m + 1440 : m;   // 12:30 am belongs to the evening before

  /* ---------- saved plan ---------- */
  let st = { v: 1 }, undo = [], canSave = true;
  try { const x = localStorage.getItem(KEY); if (x) st = Schedule.clean(JSON.parse(x)) || { v: 1 }; } catch (e) { canSave = false; }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); canSave = true; } catch (e) { canSave = false; } };
  function change(next, msg) {
    undo.push(st); if (undo.length > 40) undo.shift();
    st = next; store(); render(); if (msg) toast(msg + (canSave ? "" : " This browser is not saving changes."), true);
  }
  function edit(fn, msg) { const n = E.clone(st); n.days = n.days || {}; const s = n.days[cur] = n.days[cur] || {}; fn(s, n); change(n, typeof msg === "function" ? msg() : msg); }
  const doUndo = () => { if (!undo.length) return; st = undo.pop(); store(); render(); toast("Undone."); };
  let tt; function toast(msg, u) { toastEl.innerHTML = `<span>${esc(msg)}</span>${u ? '<button data-a="undo">Undo</button>' : ""}`; toastEl.hidden = false; clearTimeout(tt); tt = setTimeout(() => toastEl.hidden = true, u ? 6000 : 3500); }

  /* ---------- which day ---------- */
  function todayId() {
    for (let i = 0; i < T.days.length; i++) {
      const m = minsOn(T.days[i]);
      if (m >= 0 && m < 1440) {
        if (m < 240 && i > 0) { const c = E.compute(st, T.days[i - 1].id); if (!c.end.done && (c.started || c.finish > m + 1440)) return T.days[i - 1].id; }
        return T.days[i].id;
      }
    }
    return null;
  }
  let cur = todayId() || (minsOn(T.days[0]) < 0 ? T.days[0].id : T.days[T.days.length - 1].id), tab = "plan", sketch = !navigator.onLine, whole = false;

  /* ---------- small pieces ---------- */
  const gq = p => encodeURIComponent(p.q || p.ll.join(","));                              // the name Google knows, or the exact point
  const navUrl = p => p && p.ll ? `https://www.google.com/maps/dir/?api=1&destination=${gq(p)}&travelmode=driving` : null;
  const placeOf = r => r.place ? (r.place.near && !r.place.ll ? E.place(st, r.place.near) : r.place) : null;
  const navBtn = (r, cls, label) => { const u = navUrl(placeOf(r)); return u ? `<a class="btn ${cls || ""}" href="${u}" target="_blank" rel="noopener">${IC.nav}${label || "Navigate"}</a>` : ""; };
  const nameOf = r => (r.it.hotel || r.kind === "end" || r.kind === "start") && st.places && r.it.at && st.places[r.it.at] && st.places[r.it.at].name ? st.places[r.it.at].name : r.it.name;
  const finishName = c => c.day.end.by ? c.end.place.name : c.day.end.hotel ? "Hotel" : c.day.id === "d10" ? "Home" : "Back";
  function warnText(r, w) {
    if (w.k === "closed") return `You would arrive at ${clock(r.arr)}, after the last entry (${clock(w.at)}).`;
    if (w.k === "short") return w.left > 0 ? `Closes at ${clock(w.at)}, so you would get about ${dur(w.left)}.` : `Closes at ${clock(w.at)}.`;
    return `You would miss the ${clock(w.at)} show.`;
  }
  const after = () => { const c = E.compute(st, cur); return `${finishName(c)} by ${clock(c.finish)}.`; };
  const finAfter = (id, patch) => { const c = E.compute(E.setItem(st, cur, id, patch), cur); return `${finishName(c)} by ${clock(c.finish)}.`; };

  const svg = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = { nav: svg('<path d="M20 4 4 10.5l7 2.5 2.5 7z"/>'), more: svg('<path d="M5 7h14M5 12h14M5 17h8"/>'), call: svg('<path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>'), pin: svg('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'), tick: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), warn: svg('<path d="M12 4 2.8 20h18.4zM12 10v4.5M12 17.2v.1"/>'), info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>'), baby: svg('<circle cx="12" cy="12" r="8.5"/><path d="M9 10.5v.1M15 10.5v.1M9 14.8c1.8 1.6 4.2 1.6 6 0M12 3.5c-1.6 1-1.4 3 .4 3"/>'), photo: svg('<path d="M3.5 5.5h17v13h-17zM4 16l4.5-4.5 4 4 2.5-2.5 5 5"/><circle cx="15.5" cy="9.3" r="1.4"/>'), home: svg('<path d="M4 11.5 12 5l8 6.5M6.5 10v9h11v-9M10.5 19v-5h3v5"/>'), add: svg('<path d="M12 5v14M5 12h14"/>'), send: svg('<path d="M12 15V4M7.5 8 12 3.5 16.5 8M5 13v6h14v-6"/>') };
  const flag = (k, t) => `<div class="flag ${k}">${k === "ok" ? IC.info : IC.warn}<span>${t}</span></div>`;
  const stepper = (a, id, v, less, val, more) => `<div class="stepper"><button data-a="${a}" data-id="${id}" data-v="-${v}" aria-label="${less}">−${v}</button><b>${val}</b><button data-a="${a}" data-id="${id}" data-v="${v}" aria-label="${more}">+${v}</button></div>`;
  const tool = (icon, label, attrs, tag) => `<${tag || "button"} class="tool" ${attrs}>${icon}${label}</${tag || "button"}>`;
  const navTool = r => { const u = navUrl(placeOf(r)); return u ? tool(IC.nav, "Navigate", `href="${u}" target="_blank" rel="noopener" aria-label="Navigate to ${esc(nameOf(r))}"`, "a") : ""; };

  /* ---------- places that are hard with a baby or for elders ---------- */
  const WAYS = [["all", "Come along"], ["car", "Wait in car"], ["hotel", "Stay at hotel"]];
  const waySeg = (id, w, far) => `<div class="ways ${far ? "two" : ""}" role="group" aria-label="Those who cannot go">${WAYS.filter(x => !far || x[0] !== "hotel").map(([k, t]) => `<button data-a="way" data-id="${id}" data-v="${k}" aria-pressed="${w === k}">${t}</button>`).join("")}</div>`;
  function careBlock(r) {
    if (r.done || (r.kind !== "stop" && !r.away)) return "";
    if (r.away && r.way !== "hotel") return `<p class="awayline">${IC.home}<span>Some of you are at the hotel during this stop</span></p>`;
    if (r.it.wait && r.way === r.it.wait) return `<p class="awayline">${IC.home}<span>Not everyone goes. Some stay at Hegde Nagar.</span></p>`;
    if (!r.it.hard && r.way === "all") return "";
    return `<div class="care"><p>${IC.baby}<span>${r.it.hard ? `<b>Not baby friendly.</b> ${esc(r.it.hard)}` : "<b>Some of you are not going in.</b>"}</span></p>${waySeg(r.id, r.way, r.it.far)}</div>`;
  }
  const hardRows = c => c.live.filter(r => r.kind === "stop" && r.it.hard && !r.done && !r.here);
  const allWay = (s, w) => { let n = s; hardRows(E.compute(s, cur)).forEach(r => { n = E.setItem(n, cur, r.id, { w: w === "hotel" && r.it.far ? "car" : w }); }); return n; };
  function careTop(c) {
    const h = hardRows(c); if (h.filter(r => !r.it.far).length < 2 || !c.day.rest) return "";
    const b = (w, t) => `<button data-a="wayall" data-v="${w}" aria-pressed="${h.every(r => r.way === w)}">${t}<small>${finishName(c)} ${clock(E.compute(allWay(st, w), cur).finish)}</small></button>`;
    return `<section class="card caretop"><h3>${IC.baby}${h.length} ${h.length > 1 ? "places are" : "place is"} not baby friendly</h3><p class="note">${h.map(r => esc(nameOf(r))).join(", ")}. Where should those not going wait?</p><div class="ways two">${b("car", "All: wait in car")}${b("hotel", "All: stay at hotel")}</div></section>`;
  }

  /* ---------- photos ---------- */
  const PH = window.PHOTOS || {}, pics = it => PH[it.at] || [], src = (it, n, small) => `img/${it.at}-${n + 1}${small ? "s" : ""}.webp`;
  const near = d => ({ d2: "Bengaluru", d3: "Chikkaballapur", d4: "Bengaluru", d5: "Mysuru", d6: "Wayanad", d7: "Wayanad", d8: "Ooty" }[d] || "");
  const googlePics = r => { const nm = T.places[r.it.at].name; return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(nm + " " + (["pykara", "pine", "ootylake", "rose"].includes(r.it.at) ? "Ooty" : near(cur)))}`; };
  const mapPage = r => { const p = placeOf(r); return `https://www.google.com/maps/search/?api=1&query=${gq(p)}`; };
  const hasPics = r => r.kind === "stop" && !r.it.custom && !!T.places[r.it.at];
  function strip(r) {
    if (!hasPics(r) || r.done) return "";
    const p = pics(r.it), nm = esc(nameOf(r));
    if (!p.length) return `<a class="nopic" href="${esc(googlePics(r))}" target="_blank" rel="noopener">${IC.photo}<span>See photos on Google</span></a>`;
    return `<button class="pics" data-a="photos" data-id="${r.id}" aria-label="Photos of ${nm}">${p.slice(0, 3).map((x, n) => `<img src="${src(r.it, n, 1)}" width="264" height="198" loading="lazy" alt="">`).join("")}</button>`;
  }
  function photosDlg(id, n) {
    const c = E.compute(st, cur), all = c.rows.filter(hasPics), list = all.filter(r => r.on).concat(all.filter(r => !r.on)); if (!list.length) return;
    let i = list.findIndex(r => r.id === id); if (i < 0) i = 0;
    const r = list[i], it = r.it, p = pics(it), nm = esc(nameOf(r)), nx = list[(i + 1) % list.length], pv = list[(i + list.length - 1) % list.length];
    open(`<h2 tabindex="-1" autofocus>${nm}</h2><p>${r.on ? `Going: ${clock(r.arr)} to ${clock(r.leave)}` : `Not in this day's plan${elsewhere(r) ? ". " + elsewhere(r) : ""}`}</p>
      ${p.length ? `<div class="gal" role="group" aria-label="Photos, swipe sideways">${p.map((x, k) => `<figure><img src="${src(it, k)}" style="background-image:url(${src(it, k, 1)})" ${k ? 'loading="lazy"' : ""} alt="${nm}, photo ${k + 1} of ${p.length}"><figcaption>${k + 1} of ${p.length}. Photo: <a href="${esc(x[3])}" target="_blank" rel="noopener">${esc(x[0])}</a>, ${x[2] ? `<a href="${esc(x[2])}" target="_blank" rel="noopener">${esc(x[1])}</a>` : esc(x[1])}</figcaption></figure>`).join("")}</div>${p.length > 1 ? '<p class="note">Swipe the photo to see more.</p>' : ""}` : '<p class="note">No free photo of this place was found for this site. Google has photos from visitors.</p>'}
      <div class="btns"><a class="btn half" href="${esc(googlePics(r))}" target="_blank" rel="noopener">${IC.photo}Photos on Google</a><a class="btn half" href="${esc(mapPage(r))}" target="_blank" rel="noopener">${IC.pin}Google Maps page</a></div>
      ${it.hard ? `<div class="care"><p>${IC.baby}<span><b>Not baby friendly.</b> ${esc(it.hard)}</span></p></div>` : ""}${it.warn ? flag("bad", esc(it.warn)) : ""}${it.note ? `<p class="note">${esc(it.note)}</p>` : ""}
      ${r.done ? "" : `<div class="btns"><button class="btn wide ${r.on ? "red" : "go"}" data-a="phototoggle" data-id="${r.id}">${r.on ? "Drop this place" : "Add to this day"}</button></div><p class="note" style="text-align:center">${esc(finishName(c))} now ${clock(c.finish)}. ${r.on ? "Without it" : "With it"}: ${clock(E.compute(E.setItem(st, cur, r.id, { on: !r.on }), cur).finish)}.</p>`}
      <div class="btns"><button class="btn half" data-a="photos" data-id="${pv.id}" aria-label="Previous place: ${esc(nameOf(pv))}">Previous place</button><button class="btn half" data-a="photos" data-id="${nx.id}" aria-label="Next place: ${esc(nameOf(nx))}">Next place</button><button class="btn wide" data-a="close">Close</button></div>`);
  }

  /* ---------- live card ---------- */
  function liveCard(c) {
    const m = minsOn(c.day), n = c.next, here = c.here; let h, big, btn, planned;
    if (!c.started) {
      planned = c.rows[0].leave; h = esc(nameOf(c.rows[0])); big = (c.day.start.train ? "Due at " : "Leave at ") + clock(planned);
      btn = `<button class="btn go wide" data-a="left" data-id="start">${c.day.start.train ? "Train has arrived" : "We have left"}</button>`;
    } else if (here) {
      planned = here.leave; h = "You are at " + esc(nameOf(here)); big = "Leave by " + clock(planned) + (n ? `, then ${esc(nameOf(n))}` : "");
      btn = `<button class="btn go wide" data-a="left" data-id="${here.id}">We have left</button>`;
    } else if (n) {
      planned = n.arr; h = "Next: " + esc(nameOf(n)); big = "Arrive about " + clock(planned) + (n.kind !== "end" && n.leave > n.arr ? `, leave ${clock(n.leave)}` : "");
      btn = navBtn(n, "half go") + `<button class="btn half ${placeOf(n) ? "" : "go"}" data-a="arrived" data-id="${n.id}">${n.kind === "meal" ? "We have stopped" : "We have arrived"}</button>`;
    } else return `<section class="now"><h3>That is all for today</h3><p class="big">You reached ${esc(nameOf(c.end))} at ${clock(c.finish)}.</p></section>`;
    const behind = m - planned, tell = behind >= 10 ? `<div class="behind"><p>${IC.warn}<span>About ${dur(behind)} behind the plan</span></p><button class="btn wide" data-a="late" data-v="${Math.ceil(behind / 5) * 5}">Move the plan to the time now</button>${behind >= 30 ? '<small>Already further along? Find that stop below, open its Details and tap "We are here now".</small>' : ""}</div>` : "";
    return `<section class="now" aria-label="Right now"><h3>${h}</h3><p class="big">${big}</p><p class="clock">It is ${clock(m, true)} now</p><div class="btns">${btn}</div>${tell}
      <div class="late"><span>Running late?</span><div class="stepper"><button data-a="late" data-v="15" aria-label="Add 15 minutes">+15</button><button data-a="late" data-v="30" aria-label="Add 30 minutes">+30</button><button data-a="late" data-v="60" aria-label="Add 1 hour">+1 h</button></div></div></section>`;
  }
  function addLate(v) {
    const c = E.compute(st, cur); let id, key, base;
    if (!c.started) { edit(s => { s.s = (s.s !== undefined ? s.s : c.day.start.time) + v; }); toast("Start moved. " + after(), true); return; }
    const r = c.here || c.next; if (!r) return;
    id = r.id; key = c.here ? (r.it.until ? "u" : "m") : "d";
    edit(s => { s.i = s.i || {}; const e = s.i[id] = s.i[id] || {}; base = e[key]; e[key] = (base !== undefined ? base : key === "m" ? r.it.min : 0) + v; });
    toast(`Added ${dur(v)}. ` + after(), true);
  }

  const hotelNote = (c, t) => `<p class="note">${t}${c.care.ask ? ` Ask the hotel for ${c.care.ask}.` : ""}</p>`;
  /* ---------- plan ---------- */
  let moreOpen = false;
  const elsewhere = r => { const d = r.kind === "stop" && T.days.find(x => x.id !== cur && x.items.some(i => i.id === r.id && i.at === r.it.at && E.isOn(st, x.id, i))); return d ? `Planned on ${d.short}` : ""; };
  function offRow(r, nm) {
    const e = elsewhere(r);
    return `<li class="stop off" id="s-${r.id}"><span class="node" aria-hidden="true"></span><div class="row1"><div class="nm"><h3>${nm}</h3>${e || r.it.hard ? `<p>${[e, r.it.hard ? "Not baby friendly" : ""].filter(Boolean).join(". ")}</p>` : ""}</div>${tool(IC.more, "Details", `data-a="more" data-id="${r.id}" aria-label="Details and order: ${nm}"`)}<button class="sw" role="switch" aria-checked="false" aria-label="${nm}: skipped" data-a="toggle" data-id="${r.id}"><i></i>Skipped</button></div>${strip(r)}</li>`;
  }
  function planView() {
    const c = E.compute(st, cur), d = c.day, isToday = todayId() === cur, dt = new Date(d.date + "T00:00"); let n = 0;
    let h = `<div class="dayhead"><h2>${esc(d.title)}</h2><p>${DAYNAMES[dt.getDay()]}, ${esc(d.short)}${isToday ? " · today" : ""}</p></div>`;
    if (isToday) h += liveCard(c);
    if (c.rows.filter(hasPics).length > 1) h += `<div class="btns choose"><button class="btn wide" data-a="photos">${IC.photo}See photos and choose places</button></div>`;
    h += careTop(c) + '<ol class="line">';
    let extra = "", extras = 0;
    for (const r of c.rows) {
      const it = r.it, id = r.id, nm = esc(nameOf(r));
      if (!r.on) { extra += offRow(r, nm); extras++; continue; }
      if (r.on && r.travel > 0 && id !== "start") h += `<li class="leg"><span>${r.moves || !r.place ? "Drive" : "Extra time"} ${dur(r.travel)}${r.km && r.moves ? ` · ${Math.round(r.km)}\u00a0km` : ""}${r.guess ? " (estimate)" : ""}</span><div class="stepper small"><button data-a="drive" data-id="${id}" data-v="-10" aria-label="Drive to ${nm}: 10 minutes less">−10</button><button data-a="drive" data-id="${id}" data-v="10" aria-label="Drive to ${nm}: 10 minutes more">+10</button></div></li>`;
      if (r.kind === "stop" && r.on) n++;
      const node = `<span class="node" aria-hidden="true">${r.done ? IC.tick : r.kind === "hotel" ? IC.home : r.kind === "stop" && r.on ? n : ""}</span>`;
      const cls = `stop ${id === "start" ? "first" : id === "end" ? "last" : r.kind} ${r.on ? "" : "off"} ${r.done ? "done" : ""} ${r.here ? "here" : ""}`;
      if (id === "start") {
        h += `<li class="${cls}">${node}<div class="row1"><div class="nm"><h3>${nm}</h3><p class="time" data-t="${id}">${clock(r.leave)}</p></div></div>
          ${r.done ? "" : `<div class="ctl">${stepper("start", "", 15, "15 minutes earlier", it.train ? "Train time" : "Start time", "15 minutes later")}</div>`}${it.note && !r.done ? `<p class="note">${esc(it.note)}</p>` : ""}${c.care && c.care.stay && !r.done ? hotelNote(c, `Some of you stay at ${esc(c.rows[0].place.name)}. ${c.care.pick ? "The pickup is added below." : "You meet them there at the end of the day."}`) : ""}</li>`;
        continue;
      }
      if (id === "end") {
        const by = d.end.by;
        h += `<li class="${cls}">${node}<div class="row1"><div class="nm"><h3>${nm}</h3><p class="time" data-t="${id}">${clock(r.arr)}</p>${it.train ? `<p>${esc(it.train)}, ${clock(by)}</p>` : ""}</div></div>
          ${it.warn ? flag("bad", esc(it.warn)) : ""}${it.note ? `<p class="note">${esc(it.note)}</p>` : ""}${it.at === "mysuru" && !(st.places || {}).mysuru ? flag("warn", "Hotel not saved yet. The plan uses Mysuru railway station.") : ""}
          <div class="btns">${navBtn(r, "half")}${it.at === "mysuru" || it.hotel ? `<button class="btn half" data-a="hotel" data-id="${it.at}">${IC.pin}Set hotel place</button>` : ""}</div></li>`;
        continue;
      }
      if (id === "hdrop" || id === "hpick") {
        const t = id === "hdrop" ? (c.care.pick ? "The pickup is added below." : "No pickup needed. You meet them here at the end of the day.") : "Call them when you start driving back.";
        h += `<li class="${cls}">${node}<div class="row1"><div class="nm"><h3>${nm}</h3><p class="time" data-t="${id}">${clock(r.arr, r.leave >= 1440 && r.arr >= 1440)} <span>to ${clock(r.leave)}</span></p></div></div>${r.done ? "" : id === "hdrop" ? hotelNote(c, t) : `<p class="note">${t}</p>`}<div class="ctl">${r.done ? "" : stepper("stay", id, 15, "15 minutes less at the hotel", dur(r.min), "15 minutes more at the hotel")}<div class="tools">${navTool(r)}</div></div></li>`;
        continue;
      }
      const details = tool(IC.more, "Details", `data-a="more" data-id="${id}" aria-label="Details and order: ${nm}"`);
      h += `<li class="${cls}" id="s-${id}">${node}<div class="row1"><div class="nm"><h3>${nm}</h3>${r.on ? `<p class="time" data-t="${id}">${clock(r.arr, r.leave >= 1440 && r.arr >= 1440)} <span>to ${clock(r.leave)}</span></p>` : ""}</div>${r.on ? "" : details}<button class="sw" role="switch" aria-checked="${!!r.on}" aria-label="${nm}: ${r.on ? "going" : "skipped"}" data-a="toggle" data-id="${id}"><i></i>${r.on ? "Going" : "Skipped"}</button></div>`;
      if (r.on) {
        h += strip(r);
        if (it.warn) h += flag("bad", esc(it.warn));
        h += careBlock(r);
        if (!r.done) for (const w of r.warn) h += flag(w.k === "short" ? "warn" : "bad", warnText(r, w));
        if (r.wait && !r.done) h += flag("warn", `Opens at ${clock(r.begin)}. You would wait ${dur(r.wait)}.`);
        if (it.show && r.arr < it.show - 120 && !r.done && !r.here) h += flag("ok", `You get here ${dur(it.show - r.arr)} before the show, so earlier stops can be longer.`);
        h += `<div class="ctl">${r.done ? "" : r.until ? stepper("until", id, 15, `Leave ${nm} 15 minutes earlier`, "Leave time", `Leave ${nm} 15 minutes later`) : stepper("stay", id, 15, `15 minutes less at ${nm}`, dur(r.min), `15 minutes more at ${nm}`)}<div class="tools">${navTool(r)}${details}</div></div>`;
      }
      h += "</li>";
    }
    h += "</ol>";
    if (extras) h += `<details class="card extra" ${moreOpen ? "open" : ""}><summary>More places and stops (${extras})</summary><p class="note">Skipped or not planned today. Switch one on to add it.</p><ol class="line">${extra}</ol></details>`;
    h += `<div class="btns foot"><button class="btn wide" data-a="add">${IC.add}Add your own stop</button><button class="btn half" data-a="sharetext">${IC.send}Send ${isToday ? "today's" : "these"} times</button><button class="btn half red" data-a="resetday">Reset this day</button></div>`;
    const bad = c.level !== "ok" || c.closed.length; let a, b;
    if (d.end.by) { a = `${esc(finishName(c))} ${clock(c.finish)}`; b = c.margin < 0 ? `${dur(-c.margin)} after the train leaves` : `${dur(c.margin)} before the train`; }
    else { a = `${esc(finishName(c))} ${clock(c.finish)}`; const l = c.finish - c.target; b = l > 0 ? `${dur(l)} late` : "On time"; if (c.closed.length) b += `, ${c.closed.length} place${c.closed.length > 1 ? "s" : ""} closed`; }
    const lv = c.level === "ok" && c.closed.length ? "warn" : c.level;
    h += c.end.done ? "" : `<div class="fin"><div class="${lv}"><p>${a}<small>${b}</small></p>${bad ? '<button data-a="fit">Fit the day</button>' : ""}</div></div>`;
    return h;
  }

  /* ---------- dialogs ---------- */
  function open(html) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
  const close = () => { if (dlg.open) dlg.close(); };
  let fitPick = null;
  function fitDlg() {
    const g = E.suggest(st, cur);
    if (!fitPick) fitPick = Object.fromEntries(g.skip.map(s => [s.id, true]));
    let s = st; g.skip.forEach(x => { if (fitPick[x.id]) s = E.setItem(s, cur, x.id, { on: false }); }); const c = E.compute(s, cur), old = E.compute(st, cur);
    const many = Object.values(fitPick).filter(Boolean).length;
    open(`<h2>Fit the day</h2><p>${esc(finishName(old))} now: <b>${clock(old.finish)}</b></p>
      ${g.skip.length ? `<p class="note">Skipping these helps most. Untick any you want to keep.</p>${g.skip.map(x => `<label class="pick"><input type="checkbox" data-a="fitpick" data-id="${x.id}" ${fitPick[x.id] ? "checked" : ""}><span>${esc(x.name)}<small>${x.closed ? "Would be closed on arrival. " : ""}${x.saved > 0 ? "Saves about " + dur(x.saved) : ""}</small></span></label>`).join("")}` : `<p class="note">There is nothing left to skip. Start earlier, or shorten a stop.</p>`}
      ${flag(c.level === "ok" && !c.closed.length ? "ok" : "warn", `With this plan: ${esc(finishName(c)).toLowerCase()} by ${clock(c.finish)}${c.closed.length ? `, ${c.closed.length} still closed on arrival` : ""}`)}
      ${g.skip.length && c.level !== "ok" && many === g.skip.length ? '<p class="note">Still later than your target. Start earlier, or shorten a stop.</p>' : ""}
      <div class="btns">${many ? `<button class="btn go wide" data-a="fitgo">Skip ${many === 1 ? "this place" : "these " + many + " places"}</button>` : ""}<button class="btn wide" data-a="close">Keep my plan</button></div>`);
  }
  function moreDlg(id) {
    const c = E.compute(st, cur), r = c.rows.find(x => x.id === id), it = r.it, o = E.order(st, cur), i = o.indexOf(id), live = todayId() === cur;
    const hrs = it.open || it.close ? `Open ${it.open ? clock(it.open) : ""}${it.close ? " to " + clock(it.close) : ""}${it.last && it.last !== it.close ? `. Plan to arrive before ${clock(it.last)}` : ""}.` : "";
    open(`<h2>${esc(it.name)}</h2>${it.warn ? flag("bad", esc(it.warn)) : ""}${hrs ? `<p>${hrs}</p>` : ""}${it.note ? `<p class="note">${esc(it.note)}</p>` : ""}${it.check ? flag("warn", esc(it.check)) : ""}
      <div class="btns">${navBtn(r, "half")}${it.tel ? `<a class="btn half" href="tel:${it.tel}">${IC.call}Call</a>` : ""}${live && r.on && !r.here ? `<button class="btn go wide" data-a="arrived" data-id="${id}">We are here now</button>` : ""}</div>
      <label>Order in the day</label><div class="btns" style="margin-top:.3rem"><button class="btn half" data-a="move" data-id="${id}" data-v="-1" ${i ? "" : "disabled"}>Move earlier</button><button class="btn half" data-a="move" data-id="${id}" data-v="1" ${i < o.length - 1 ? "" : "disabled"}>Move later</button></div>
      ${r.on && r.kind === "stop" && c.day.rest ? `<label>Those who cannot go</label>${waySeg(id, r.way, it.far)}` : ""}
      ${r.on && !it.until ? `<label for="mm">Time here, in minutes</label><input id="mm" type="number" inputmode="numeric" min="0" max="900" step="5" value="${r.min}">` : ""}
      ${r.on ? `<div class="two"><label>We arrived at<input id="aa" type="time" value="${r.act.a !== undefined ? toInput(r.act.a) : ""}"></label><label>We left at<input id="ll" type="time" value="${r.act.l !== undefined ? toInput(r.act.l) : ""}"></label></div><p class="note">Fill these in only to correct the real times. Leave empty if not reached yet.</p>` : ""}
      <div class="btns"><button class="btn go wide" data-a="moresave" data-id="${id}">Save</button>${it.custom ? `<button class="btn half red" data-a="del" data-id="${id}">Delete stop</button>` : ""}<button class="btn half" data-a="close">Close</button></div>`);
  }
  function placeFields(v) { return `<label for="pl">Google Maps link or coordinates (optional)</label><input id="pl" value="${esc(v || "")}" placeholder="12.3051, 76.6551" autocomplete="off"><p class="note">In Google Maps, press and hold on the place, then copy the two numbers shown. Short maps.app.goo.gl links do not work here.</p><button class="btn wide" style="margin-top:.4rem;width:100%" data-a="gps">Use where I am now</button>`; }
  function addDlg() {
    const c = E.compute(st, cur), near = [...new Map(c.rows.filter(r => r.place && T.places[r.place.id]).map(r => [r.place.id, r.place.name])).entries()];
    open(`<h2>Add your own stop</h2><label for="nn">Name</label><input id="nn" maxlength="60" placeholder="Temple, shop, viewpoint"><label for="mm">Minutes there</label><input id="mm" type="number" inputmode="numeric" min="5" max="900" step="5" value="30">
      <label for="af">After</label><select id="af">${c.rows.filter(r => r.on && r.id !== "end").map(r => `<option value="${r.id}">${esc(nameOf(r))}</option>`).join("")}</select>
      <label for="ne">Where is it?</label><select id="ne"><option value="">On the way, no extra driving</option>${near.map(([k, n]) => `<option value="${k}">Next to ${esc(n)}</option>`).join("")}</select>${placeFields()}
      <div class="btns"><button class="btn go wide" data-a="addgo">Add stop</button><button class="btn wide" data-a="close">Cancel</button></div>`);
  }
  function hotelDlg(id) {
    const p = (st.places || {})[id] || {};
    open(`<h2>${esc(T.places[id].name)}</h2><label for="nn">Name</label><input id="nn" maxlength="60" value="${esc(p.name || "")}" placeholder="${esc(T.places[id].name)}">${placeFields(p.ll ? p.ll.join(", ") : "")}
      <div class="btns"><button class="btn go wide" data-a="hotelgo" data-id="${id}">Save</button>${p.ll || p.name ? `<button class="btn half red" data-a="hoteldel" data-id="${id}">Use the original</button>` : ""}<button class="btn half" data-a="close">Cancel</button></div>`);
  }
  const confirmDlg = (h, p, a, label) => open(`<h2>${h}</h2><p>${p}</p><div class="btns"><button class="btn go wide" data-a="${a}">${label}</button><button class="btn wide" data-a="close">Cancel</button></div>`);

  /* ---------- map ---------- */
  function decode(s) { const o = []; let i = 0, a = 0, b = 0; const n = () => { let r = 0, h = 0, c; do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << h; h += 5; } while (c >= 32); return r & 1 ? ~(r >> 1) : r >> 1; }; while (i < s.length) { a += n(); b += n(); o.push([a / 1e5, b / 1e5]); } return o; }
  function stopsOf(id) { const c = E.compute(st, id), o = []; c.live.forEach(r => { const p = placeOf(r); if (p && p.ll && (!o.length || o[o.length - 1].p.ll + "" !== p.ll + "")) o.push({ p, r }); }); return o; }
  const LET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  function mapView() {
    const ids = ["stay", "mysuru", "capital", "fairstay", "president", "podanur"];
    const pts = whole ? ids.map(i => ({ p: E.place(st, i) })) : stopsOf(cur), d = E.day(cur), ll = x => gq(x.p);
    const src = `https://www.google.com/maps?saddr=${ll(pts[0])}&daddr=${pts.slice(1).map(ll).join("+to:")}&dirflg=d&output=embed`, app = "https://www.google.com/maps/dir/" + pts.map(ll).join("/") + "/";
    return `<div class="dayhead"><h2>${whole ? "Whole road trip" : esc(d.title)}</h2><p>${whole ? "Bengaluru to Podanur" : esc(d.short) + ", places switched on"}</p></div>
      <div class="seg" style="grid-template-columns:1fr 1fr"><button data-a="whole" data-v="" aria-pressed="${!whole}">This day</button><button data-a="whole" data-v="1" aria-pressed="${whole}">Whole trip</button></div>
      <div class="mapwrap">${sketch ? `<svg id="sk" role="img" aria-label="Route drawing"></svg><div class="zoom"><button data-a="zoom" data-v="1.5" aria-label="Zoom in">+</button><button data-a="zoom" data-v="0.667" aria-label="Zoom out">−</button></div>` : `<iframe class="gmap" title="Google map of the route" src="${esc(src)}" loading="lazy" allowfullscreen referrerpolicy="no-referrer-when-downgrade"></iframe>`}</div>
      <div class="btns"><a class="btn go wide" href="${esc(app)}" target="_blank" rel="noopener">${IC.nav}Open this route in Google Maps</a><button class="btn wide" data-a="sketch">${sketch ? "Show Google map (needs internet)" : "Show offline drawing"}</button></div>
      <section class="card mlist"><h3>Tap a place to navigate</h3>${pts.map((x, i) => `<a href="${navUrl(x.p)}" target="_blank" rel="noopener"><i class="num">${LET[i]}</i><b>${esc(x.p.name)}</b><span>${x.r ? clock(x.r.arr, true) : ""}</span></a>`).join("")}</section>`;
  }
  let vb = null;
  function drawSketch() {
    const s = $("#sk"); if (!s) return; const W = s.clientWidth, H = s.clientHeight, K = Math.cos(12 * Math.PI / 180), P = ll => [ll[1] * K * 1000, -ll[0] * 1000];
    const days = whole ? T.days.filter(d => !["d1", "d10"].includes(d.id)) : [E.day(cur)], lines = [], pins = []; let all = [];
    days.forEach(d => {
      const list = stopsOf(d.id); for (let i = 1; i < list.length; i++) {
        const r = list[i].r, t = E.travel(st, list[i - 1].r.place.id, r.place.id, d.id), g = (t.line ? decode(t.line) : [list[i - 1].p.ll, list[i].p.ll]).map(P);
        lines.push({ g, c: d.color, dash: !t.line }); all = all.concat(g);
      }
      list.forEach((x, i) => { const q = P(x.p.ll); all.push(q); pins.push({ q, t: whole ? "" : LET[i], n: x.p.name, c: d.color, end: x.r.kind === "end" || x.r.kind === "start" }); });
      if (!whole) E.compute(st, d.id).rows.filter(r => !r.on && r.place && r.place.ll).forEach(r => pins.unshift({ q: P(r.place.ll), t: "", n: "", c: "#94a59c", off: 1 }));
    });
    if (!vb) { const xs = all.map(p => p[0]), ys = all.map(p => p[1]), w = Math.max(...xs) - Math.min(...xs) || 5, h = Math.max(...ys) - Math.min(...ys) || 5, k = Math.max(w * 1.3 / W, h * 1.2 / H); vb = { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2, k }; }
    const X = p => [((p[0] - vb.x) / vb.k + W / 2).toFixed(1), ((p[1] - vb.y) / vb.k + H / 2).toFixed(1)], used = [];
    s.innerHTML = lines.map(l => `<path d="M${l.g.map(p => X(p).join(",")).join("L")}" fill="none" stroke="${l.c}" stroke-width="4" stroke-linejoin="round" ${l.dash ? 'stroke-dasharray="6 7"' : ""}/>`).join("") + pins.map(p => {
      const [x, y] = X(p.q).map(Number); let lab = "";
      if (p.n && (!whole || p.end)) { const w = p.n.length * 7.2, left = x + 16 + w > W, bx = left ? x - 16 - w : x + 16; if (!used.some(u => Math.abs(u[1] - y) < 15 && bx < u[0] + u[2] && u[0] < bx + w)) { used.push([bx, y, w]); lab = `<text x="${left ? x - 15 : x + 15}" y="${y + 5}" text-anchor="${left ? "end" : "start"}">${esc(p.n)}</text>`; } }
      return `<circle cx="${x}" cy="${y}" r="${p.t ? 12 : 6}" fill="${p.c}" stroke="#fff" stroke-width="2"/>${p.t ? `<text class="n" x="${x}" y="${y + 4}" text-anchor="middle">${p.t}</text>` : ""}${lab}`;
    }).join("");
  }
  const ptr = new Map(); let pinch = 0;
  view.addEventListener("pointerdown", e => { const s = e.target.closest("#sk"); if (s) { ptr.set(e.pointerId, [e.clientX, e.clientY]); s.setPointerCapture(e.pointerId); pinch = 0; } });
  view.addEventListener("pointermove", e => {
    const o = ptr.get(e.pointerId); if (!o || !vb) return; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 1) { vb.x -= (e.clientX - o[0]) * vb.k; vb.y -= (e.clientY - o[1]) * vb.k; }
    else { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) vb.k *= pinch / d; pinch = d; }
    drawSketch();
  });
  ["pointerup", "pointercancel"].forEach(n => view.addEventListener(n, e => { ptr.delete(e.pointerId); pinch = 0; }));

  /* ---------- to do and settings ---------- */
  function todoView() {
    const k = st.checks || {};
    return `<div class="dayhead"><h2>To do</h2><p>Tick each one when it is settled</p></div><section class="card">${T.checks.slice().sort((a, b) => !!k[a.id] - !!k[b.id]).map(c => `<label class="pick"><input type="checkbox" data-a="check" data-id="${c.id}" ${k[c.id] ? "checked" : ""}><span ${k[c.id] ? 'style="opacity:.6"' : ""}>${c.hot && !k[c.id] ? '<b style="color:var(--bad)">Important: </b>' : ""}${esc(c.t)}${c.n ? `<small>${esc(c.n)}</small>` : ""}</span></label>`).join("")}</section>`;
  }
  const TOUR = ["d6", "d7", "d8"], going = s => TOUR.map(d => E.day(d).items.filter(i => i.kind === "stop" && E.isOn(s, d, i)).map(i => i.id)), planSt = v => ({ days: T.plans[v] || {} });
  function planCard() {
    const now = JSON.stringify(going(st)), b = (v, t, n) => { const g = going(planSt(v)); return `<button data-a="plan" data-v="${v}" aria-pressed="${JSON.stringify(g) === now}">${t}: ${g.flat().length} places<small>${n}</small><small>${TOUR.map(d => { const k = E.compute(Object.assign({}, st, planSt(v)), d); return `${esc(E.day(d).short)} ${clock(k.rows[0].leave)} to ${clock(k.finish)}`; }).join("<br>")}</small></button>`; };
    return `<section class="card"><h3>Plan for the tour days</h3><p class="note">Changes 30 Dec, 31 Dec and 1 Jan together. All of them pass Pykara on the way to Ooty. Your own changes on those days are replaced; you can undo.</p><div class="seg plans">${b("most", "Most places", "Early starts and shorter visits. Leaves out only 900 Kandi and Kanthanpara Falls.")}${b("big", "Big sights", "Fewer places, longer visits. Has 900 Kandi. Some wait at the hotel on 30 Dec.")}${b("easy", "Easy places", "Banasura Dam, lakes and gardens. Few hard places.")}</div></section>`;
  }
  function setView() {
    const [pct, pad] = E.buffer(st), b = Array.isArray(st.buf) ? "custom" : st.buf || "normal", hot = ["mysuru", "capital", "fairstay", "president"];
    const seg = (id, n, t) => `<button data-a="buf" data-v="${id}" aria-pressed="${b === id}">${n}<small>${t}</small></button>`;
    return `<div class="dayhead"><h2>Settings</h2><p>Changes are saved on this phone</p></div>${canSave ? "" : '<div class="flag bad">' + IC.warn + "<span>This browser is not saving changes. Open the site in Chrome or Safari, not in private mode.</span></div>"}
      <section class="card"><h3>How much delay to expect</h3><p class="note">Added to every drive, for traffic, ghat roads and getting everyone back in the car.</p><div class="seg">${seg("light", "Light", "+20%, 5 min")}${seg("normal", "Normal", "+35%, 10 min")}${seg("heavy", "Heavy", "+60%, 15 min")}</div>
        <div class="two"><label>Extra on drives, %<input type="number" inputmode="numeric" min="0" max="200" step="5" value="${pct}" data-c="pct"></label><label>Extra per stop, min<input type="number" inputmode="numeric" min="0" max="60" step="5" value="${pad}" data-c="pad"></label></div></section>
      ${planCard()}
      <section class="card"><h3>Start time each day</h3>${T.days.map(d => `<div class="trow"><span>${esc(d.short)}<small>${esc(d.start.name)}</small></span><input type="time" aria-label="Start ${esc(d.short)}" value="${toInput(((st.days || {})[d.id] || {}).s ?? d.start.time)}" data-c="start" data-id="${d.id}"></div>`).join("")}</section>
      <section class="card"><h3>Reach the hotel by</h3><p class="note">The bar turns amber or red when the plan is later than this.</p>${T.days.filter(d => !d.end.by).map(d => `<div class="trow"><span>${esc(d.short)}<small>${esc(d.end.name)}</small></span><input type="time" aria-label="Target ${esc(d.short)}" value="${toInput(((st.days || {})[d.id] || {}).t ?? d.end.target)}" data-c="target" data-id="${d.id}"></div>`).join("")}</section>
      <section class="card"><h3>Hotels</h3>${hot.map(i => { const p = E.place(st, i); return `<div class="trow"><span>${esc(p.name)}<small>${p.moved ? "Your location" : i === "mysuru" ? "Not saved yet" : "From Google Maps"}</small></span><button class="btn" data-a="hotel" data-id="${i}">Change</button></div>`; }).join("")}</section>
      <section class="card"><h3>Display</h3><div class="btns"><button class="btn half" data-a="h24">${st.h24 ? "Use 12-hour clock" : "Use 24-hour clock"}</button><button class="btn half" data-a="big">${st.big ? "Normal text" : "Larger text"}</button></div></section>
      <section class="card"><h3>Photos without signal</h3><p class="note">Small photos are saved by themselves. This also saves the large ones, about 8 MB, so use Wi-Fi.</p><div class="btns"><button class="btn wide" data-a="savephotos">${IC.photo}Save all photos on this phone</button></div></section>
      <section class="card"><h3>Share and back up</h3><p class="note">The link carries your whole plan, including your own stops and saved places. Others can open it on their phones.</p><div class="btns"><button class="btn go wide" data-a="share">${IC.send}Share my plan</button><button class="btn half" data-a="backup">Save backup file</button><button class="btn half" data-a="restore">Load backup file</button></div><input id="file" type="file" accept=".json,application/json" hidden></section>
      <section class="card"><h3>Start again</h3><div class="btns"><button class="btn half red" data-a="resetday">Reset ${esc(E.day(cur).short)}</button><button class="btn half red" data-a="resetall">Reset everything</button></div></section>
      <p class="note pad">Drive times are estimates: Google Maps times read on 24 and 25 Dec 2026 for the main drives, OpenStreetMap roads for short ones, plus your delay setting. Opening hours were read from Google Maps and travel sites on 24 Dec 2026 and can change. Photos are from Wikimedia Commons, made smaller; each one names its photographer and licence. Road data © OpenStreetMap contributors.</p>`;
  }

  /* ---------- draw ---------- */
  let shown = { day: "", t: {} };
  function markMoved() {
    const t = {}; view.querySelectorAll("[data-t]").forEach(e => { const k = e.dataset.t, x = t[k] = e.textContent; if (shown.day === cur && shown.t[k] && shown.t[k] !== x) e.classList.add("moved"); });
    shown = { day: cur, t };
  }
  function render() {
    const f = document.activeElement, key = f && view.contains(f) && f.dataset.a ? [f.dataset.a, f.dataset.id || "", f.dataset.v || ""] : null, today = todayId();
    document.documentElement.classList.toggle("big", !!st.big); document.documentElement.style.setProperty("--c", E.day(cur).color);
    $("#undo").disabled = !undo.length;
    $("#days").innerHTML = T.days.map(d => `<button data-a="day" data-id="${d.id}" aria-current="${d.id === cur}" class="${d.id === today ? "today" : ""}">${esc(d.short)}<small>${d.id === today ? "Today" : DAYNAMES[new Date(d.date + "T00:00").getDay()].slice(0, 3)}</small></button>`).join("");
    $("#days").hidden = tab === "todo" || tab === "set";
    document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-current", b.dataset.tab === tab));
    const hot = T.checks.filter(c => c.hot && !(st.checks || {})[c.id]).length; $("#hot").hidden = !hot; $("#hot").textContent = hot;
    view.innerHTML = tab === "map" ? mapView() : tab === "todo" ? todoView() : tab === "set" ? setView() : planView();
    if (tab === "map" && sketch) drawSketch();
    if (tab === "plan") markMoved();
    if (key) { const g = [...view.querySelectorAll(`[data-a="${key[0]}"]`)].find(x => (x.dataset.id || "") === key[1] && (x.dataset.v || "") === key[2]); if (g) g.focus({ preventScroll: true }); }
  }
  const showDay = () => { const b = $('#days [aria-current="true"]'); if (b) b.scrollIntoView({ block: "nearest", inline: "center" }); };
  async function shareOut(data, copyText) {
    try { if (navigator.share) { await navigator.share(data); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    open(`<h2>Share</h2><p class="note">Copy this, or send it on WhatsApp.</p><input id="cp" readonly value="${esc(copyText)}"><div class="btns"><button class="btn go half" data-a="copy">Copy</button><a class="btn half" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(copyText)}">WhatsApp</a><button class="btn wide" data-a="close">Close</button></div>`);
    dlg.dataset.copy = copyText;
  }

  /* ---------- actions ---------- */
  const act = (id, k) => { const m = minsOn(E.day(cur)); edit(s => { s.a = s.a || {}; const a = s.a[id] = Object.assign({}, s.a[id]); a[k] = m; if (k === "a") delete a.l; }); };
  const bump = (id, k, base, v, lo) => edit(s => { s.i = s.i || {}; const e = s.i[id] = s.i[id] || {}; e[k] = Math.max(lo, (e[k] !== undefined ? e[k] : base) + v); });
  const readPlace = () => { const v = $("#pl").value.trim(); if (!v) return { ll: undefined }; const ll = Schedule.parseLL(v); return ll ? { ll } : { err: /goo\.gl/.test(v) ? "That short link hides the location. Open it in Google Maps, press and hold on the place, and copy the two numbers." : "That location was not understood. Use two numbers like 12.3051, 76.6551." }; };
  const A = {
    undo: doUndo, close,
    day(id) { cur = id; vb = null; whole = false; render(); showDay(); scrollTo(0, 0); },
    toggle(id) { const it = E.item(st, cur, id), on = !E.isOn(st, cur, it); const m = `${on ? "Added" : "Skipped"}: ${it.name}. ${finAfter(id, { on })}`; edit(s => { s.i = s.i || {}; s.i[id] = Object.assign({}, s.i[id], { on }); }, m); },
    stay(id, v) { const it = E.item(st, cur, id); bump(id, "m", it.min, +v, 0); toast(after(), true); },
    way(id, v) {
      const inDlg = dlg.open; edit(s => { s.i = s.i || {}; s.i[id] = Object.assign({}, s.i[id], { w: v }); }); if (inDlg) moreDlg(id);
      const k = E.compute(st, cur).care; toast((v === "hotel" && k ? (k.drop ? "Hotel drop" : "Hotel stay") + (k.pick ? " and pickup added. " : " added. ") : v === "car" ? "They wait in the car. " : "Everyone goes. ") + after(), true);
    },
    plan(id, v) {
      const n = E.clone(st); n.days = n.days || {}; for (const d of ["d6", "d7", "d8"]) { const o = n.days[d] || {}, p = T.plans[v] ? E.clone(T.plans[v][d]) : {}; if (o.a) p.a = o.a; if (o.t !== undefined) p.t = o.t; n.days[d] = p; }
      change(n, `${{ most: "Most places", big: "Big sights", easy: "Easy places" }[v]} plan set for 30 Dec to 1 Jan.`);
    },
    wayall(id, v) { change(allWay(st, v)); toast((v === "hotel" ? "They stay at the hotel. " : "They wait in the car. ") + after(), true); },
    photos(id) { photosDlg(id); },
    phototoggle(id) { A.toggle(id); photosDlg(id); },
    async savephotos() {
      const u = Object.keys(PH).flatMap(k => PH[k].map((x, n) => `img/${k}-${n + 1}.webp`)); let ok = 0; toast("Saving photos. Keep this page open…");
      for (let i = 0; i < u.length; i += 4) await Promise.all(u.slice(i, i + 4).map(x => fetch(x).then(r => r.ok ? r.blob() : Promise.reject()).then(() => { ok++; }, () => { })));
      toast(ok === u.length ? "All photos are saved on this phone." : `Saved ${ok} of ${u.length} photos. Try again with a better signal.`);
    },
    until(id, v) { bump(id, "u", 0, +v, -900); toast(after(), true); },
    drive(id, v) { bump(id, "d", 0, +v, -600); toast(after(), true); },
    start(id, v) { const c = E.compute(st, cur), key = c.rows[0].act.l !== undefined; edit(s => { if (key) s.a.start.l += +v; else s.s = Math.max(0, c.rows[0].leave + +v); }); toast(after(), true); },
    late(id, v) { addLate(+v); },
    arrived(id) { close(); act(id, "a"); toast("Arrival saved. " + after(), true); scrollTo({ top: 0 }); },
    left(id) { act(id, "l"); toast("Saved. " + after(), true); },
    fit() { fitPick = null; fitDlg(); },
    fitgo() { const ids = Object.keys(fitPick).filter(k => fitPick[k]); close(); edit(s => { s.i = s.i || {}; ids.forEach(i => s.i[i] = Object.assign({}, s.i[i], { on: false })); }); toast(`Skipped ${ids.length}. ` + after(), true); },
    more: moreDlg,
    move(id, v) { const o = E.order(st, cur), i = o.indexOf(id), j = i + +v; if (j < 0 || j >= o.length) return; o.splice(j, 0, o.splice(i, 1)[0]); edit(s => { s.o = o; }); toast(`Moved ${+v < 0 ? "earlier" : "later"}. ` + after(), true); moreDlg(id); },
    moresave(id) {
      const mm = $("#mm"), aa = $("#aa"), ll = $("#ll"), it = E.item(st, cur, id), ds = E.compute(st, cur).rows[0].leave, x = aa ? night(fromInput(aa.value), ds) : null, y = ll ? night(fromInput(ll.value), ds) : null;
      if (x !== null && y !== null && y < x) { toast("The leaving time is before the arrival time."); return; }
      close(); edit(s => {
        s.i = s.i || {}; s.a = s.a || {}; const e = s.i[id] = Object.assign({}, s.i[id]);
        if (mm && mm.value !== "") { const m = Math.min(900, Math.max(0, +mm.value || 0)); if (m !== (e.m !== undefined ? e.m : it.min)) e.m = m; }
        if (aa) { const a = {}; if (x !== null) a.a = x; if (y !== null) a.l = y; if (x === null && y === null) delete s.a[id]; else s.a[id] = a; }
      }); toast("Saved. " + after(), true);
    },
    add: addDlg,
    addgo() {
      const nm = $("#nn").value.trim(); if (!nm) { toast("Give the stop a name."); $("#nn").focus(); return; }
      const p = readPlace(); if (p.err) { toast(p.err); return; }
      const id = "x" + Date.now().toString(36), aft = $("#af").value, o = E.order(st, cur), near = $("#ne").value, min = Math.min(900, Math.max(5, +$("#mm").value || 30)); o.splice(o.indexOf(aft) + 1, 0, id); close();
      edit((s, n) => { n.custom = n.custom || {}; n.custom[id] = { day: cur, name: nm.slice(0, 60), min, ll: p.ll, near: p.ll ? undefined : near || undefined }; s.o = o; }); toast(`Added ${nm}. ` + after(), true);
    },
    del(id) { close(); edit((s, n) => { delete n.custom[id]; if (s.o) s.o = s.o.filter(x => x !== id); if (s.a) delete s.a[id]; if (s.i) delete s.i[id]; }, "Stop deleted."); },
    hotel: hotelDlg,
    hotelgo(id) { const p = readPlace(); if (p.err) { toast(p.err); return; } const nm = $("#nn").value.trim(); close(); edit((s, n) => { n.places = n.places || {}; if (!nm && !p.ll) delete n.places[id]; else n.places[id] = { name: nm || undefined, ll: p.ll }; if (id === "mysuru" && p.ll) { n.checks = n.checks || {}; n.checks.mysuruhotel = 1; } }, "Hotel saved."); },
    hoteldel(id) { close(); edit((s, n) => { delete n.places[id]; }, "Original hotel place restored."); },
    gps() { if (!navigator.geolocation) { toast("This phone does not share its location here."); return; } toast("Finding your location…"); navigator.geolocation.getCurrentPosition(p => { const i = $("#pl"); if (i) i.value = p.coords.latitude.toFixed(5) + ", " + p.coords.longitude.toFixed(5); toast("Location filled in."); }, () => toast("Location is blocked or not available."), { enableHighAccuracy: true, timeout: 15000 }); },
    whole(id, v) { whole = !!v; vb = null; render(); }, sketch() { sketch = !sketch; vb = null; render(); }, zoom(id, v) { if (vb) { vb.k /= +v; drawSketch(); } },
    buf(id, v) { const n = E.clone(st); n.buf = v; change(n, "Delay setting changed for every day."); },
    h24() { const n = E.clone(st); n.h24 = n.h24 ? undefined : 1; change(n); }, big() { const n = E.clone(st); n.big = n.big ? undefined : 1; change(n); },
    share() { const u = location.origin + location.pathname + "#p=" + Schedule.pack(st); shareOut({ title: T.title, text: "Our trip plan", url: u }, u); },
    sharetext() { const c = E.compute(st, cur), t = `*${c.day.short}: ${c.day.title}*\n` + c.live.map(r => `${clock(r.arr, true)}  ${nameOf(r)}`).join("\n"); shareOut({ text: t }, t); },
    copy() { const t = dlg.dataset.copy || ""; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast("Copied."), () => { const i = $("#cp"); i.focus(); i.select(); toast("Press and hold the text to copy it."); }); },
    backup() { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(st, null, 1)], { type: "application/json" })); a.download = "trip-plan-backup.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast("Backup file saved."); },
    restore() { $("#file").click(); },
    resetday() { confirmDlg(`Reset ${esc(E.day(cur).short)}?`, "All changes for this day are removed, including arrival times and your own stops. You can undo this right after.", "resetdaygo", "Reset this day"); },
    resetdaygo() { close(); const n = E.clone(st); if (n.days) delete n.days[cur]; for (const k in n.custom || {}) if (n.custom[k].day === cur) delete n.custom[k]; change(n, "Day reset."); },
    resetall() { confirmDlg("Reset everything?", "Every change on this phone is removed: times, skipped places, hotels and ticks. You can undo this right after.", "resetallgo", "Reset everything"); },
    resetallgo() { close(); change({ v: 1 }, "Everything reset."); },
    useshared() { const s = incoming; incoming = null; close(); change(s, "Shared plan opened."); }
  };
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-tab]"); if (t) { tab = t.dataset.tab; render(); scrollTo(0, 0); showDay(); return; }
    if (e.target === dlg) { close(); return; }
    const b = e.target.closest("[data-a]"); if (!b || b.disabled || b.type === "checkbox") return;
    if (b.dataset.a !== "undo" || b.closest("#toast")) { if (b.closest("#toast")) toastEl.hidden = true; }
    if (A[b.dataset.a]) A[b.dataset.a](b.dataset.id, b.dataset.v);
  });
  document.addEventListener("toggle", e => { if (e.target.classList && e.target.classList.contains("extra")) moreOpen = e.target.open; }, true);
  $("#undo").addEventListener("click", doUndo);
  document.addEventListener("change", e => {
    const x = e.target, a = x.dataset.a, c = x.dataset.c;
    if (a === "fitpick") { fitPick[x.dataset.id] = x.checked; fitDlg(); return; }
    if (a === "check") { const n = E.clone(st); n.checks = n.checks || {}; if (x.checked) n.checks[x.dataset.id] = 1; else delete n.checks[x.dataset.id]; change(n); return; }
    if (x.id === "file" && x.files[0]) { x.files[0].text().then(t => { let s = null; try { s = Schedule.clean(JSON.parse(t)); } catch (err) { } if (s) change(s, "Backup loaded."); else toast("That file is not a trip backup."); }); return; }
    if (c === "pct" || c === "pad") { const n = E.clone(st), b = E.buffer(st).slice(); b[c === "pct" ? 0 : 1] = Math.min(c === "pct" ? 200 : 60, Math.max(0, +x.value || 0)); n.buf = b; change(n, "Delay setting changed for every day."); return; }
    if (c === "start" || c === "target") { let m = fromInput(x.value); if (m === null) return; const n = E.clone(st), d = E.day(x.dataset.id); n.days = n.days || {}; const s = n.days[d.id] = n.days[d.id] || {}; if (c === "start") s.s = m; else s.t = night(m, 300); change(n, `${d.short}: ${finishName(E.compute(n, d.id)).toLowerCase()} by ${clock(E.compute(n, d.id).finish)}.`); }
  });
  /* ---------- shared links, clock, offline ---------- */
  let incoming = null;
  function readHash() {
    const m = /^#p=([\w-]+)$/.exec(location.hash); if (!m) return; const s = Schedule.unpack(m[1]); history.replaceState(null, "", location.pathname + location.search);
    if (!s) { toast("That shared link is damaged or incomplete."); return; }
    if (JSON.stringify(s) === JSON.stringify(Schedule.clean(st))) return;
    incoming = s; open(`<h2>Open the shared plan?</h2><p>It replaces the plan saved on this phone. You can undo this right after.</p><div class="btns"><button class="btn go wide" data-a="useshared">Use the shared plan</button><button class="btn wide" data-a="close">Keep mine</button></div>`);
  }
  addEventListener("hashchange", readHash);
  addEventListener("resize", () => { if (tab === "map" && sketch) drawSketch(); });
  addEventListener("offline", () => { sketch = true; vb = null; if (tab === "map") render(); });
  setInterval(() => { if (tab === "plan" && !dlg.open && document.visibilityState === "visible" && todayId() === cur) render(); }, 30000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && tab === "plan" && !dlg.open) render(); });
  render(); showDay(); readHash();
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => { });
    navigator.serviceWorker.ready.then(r => setTimeout(() => r.active && r.active.postMessage("photos"), 4000)).catch(() => { });
  }
})();
