/* All trip details. To change something for good, edit this file on github.com (see README).
   Times are minutes after midnight: h(6) = 6:00 am, h(17,30) = 5:30 pm. "min" = minutes spent there.
   hard = why a place is not baby friendly.  rest = the hotel where some can wait that day (pick:1 = collect them again).
   wait = already decided where they wait.  plan = where they wait unless changed.  far:1 = too far from the hotel to go back.  keep:1 = never suggested for skipping.
   off:1 = starts switched off.  pri 1 = must see, 3 = first to skip.  "q" is the name Google Maps knows the place by.
   Positions and opening hours: Google Maps, 24 Dec 2026, unless "check" says otherwise. */
(function (root) {
  "use strict";
  const h = (a, b) => a * 60 + (b || 0);
  // Wayanad places can be done on 30 or 31 Dec. Each day lists which start switched on; the rest wait under "More places".
  const W = {
    soochipara: { id: "soochipara", hard: "About 1 km of steep steps down, and the same back up.", kind: "stop", at: "soochipara", name: "Soochipara Falls", min: 75, open: h(8), close: h(17), last: h(16), pri: 1, note: "About 1 km of steep steps down and back up. Hard with a baby or for elders.", check: "Closing time is from travel sites." },
    zipline: { id: "zipline", hard: "Adventure rides, not for babies.", kind: "stop", at: "zipline", name: "Zipline, sky cycle, giant swing", min: 40, open: h(9), close: h(18), last: h(17), pri: 2, note: "On the Meppadi to Chooralmala road. 'Meppadi zipline' nearby is marked temporarily closed.", check: "Check the closing time." },
    kandi: { id: "kandi", hard: "Rough jeep track, then a high glass bridge.", kind: "stop", at: "kandi", name: "900 Kandi", min: 105, open: h(6), close: h(18), last: h(16, 30), pri: 1, note: "Forest eco park with its own glass bridge. The last stretch is by jeep, included in this time. Jeep and entry cost extra.", tel: "06235043889" },
    teagarden: { id: "teagarden", kind: "stop", at: "teagarden", name: "Tea gardens", min: 20, pri: 3, note: "You drive past them on the way to Soochipara, so photos need no extra stop. There are tea estates all along the Meppadi road, so any safe spot will do." },
    lakkidi: { id: "lakkidi", kind: "stop", at: "lakkidi", name: "Lakkidi View Point", min: 15, pri: 2, note: "Roadside view over the ghat bends. Best before dark." },
    pookode: { id: "pookode", kind: "stop", at: "pookode", name: "Pookode Lake", min: 60, open: h(9), close: h(17), last: h(16, 30), pri: 1, note: "Easy lakeside path. Boating costs extra.", check: "Hours from travel sites: 9 am to 5 pm." },
    honey: { id: "honey", kind: "stop", at: "honey", name: "Honey Museum", min: 30, open: h(9), close: h(21), pri: 3, note: "Short indoor stop with a shop. Open until 9 pm." },
    banasura: { id: "banasura", kind: "stop", at: "banasura", name: "Banasura Sagar Dam", min: 60, open: h(9), close: h(17), last: h(16, 30), pri: 1, note: "Large earth dam with lake views. Speed boats cost extra.", check: "Hours from travel sites: 9 am to 5 pm." },
    meenmutty: { id: "meenmutty", hard: "Rocky, slippery trek of 500 m or more from the parking.", kind: "stop", at: "meenmutty", name: "Meenmutty Falls", min: 60, open: h(10), close: h(17), last: h(16), pri: 3, note: "The one near Banasura Dam. Slippery rocks and a short trek, hard with a baby or for elders. The other Meenmutty, near Vaduvanchal, is reported closed.", check: "Ask the driver if it is open." },
    enooru: { id: "enooru", hard: "Jeep ride up to a village on a hill slope.", kind: "stop", at: "enooru", name: "Tribal Village (En Ooru)", min: 90, open: h(9), close: h(17), last: h(16, 30), pri: 2, note: "Cars park below and a jeep takes you up. It was very crowded in the last New Year week.", check: "The tour plan only says 'Tribal Village'. Confirm with the driver." },
    kanthanpara: { id: "kanthanpara", kind: "stop", at: "kanthanpara", name: "Kanthanpara Falls", min: 45, open: h(9), close: h(16, 30), last: h(16), pri: 2, note: "Smaller falls with an easier walk than Soochipara." },
    attamala: { id: "attamala", hard: "High glass bridge.", kind: "stop", at: "attamala", name: "Attamala Glass Bridge", min: 45, open: h(7), close: h(18), last: h(17), pri: 2, risky: 1, note: "Close to the 2024 landslide area.", warn: "May be closed. Google Maps shows a road closure on the way. Call before you go.", tel: "09745408049" }
  };
  // on = { place: minutes } for the places that start switched on that day
  const pick = (on, more) => id => Object.assign({}, W[id], id in on ? { min: on[id], full: W[id].min } : { off: 1 }, more);
  const ON6 = { meenmutty: 40, banasura: 35, pookode: 35, enooru: 55, lakkidi: 10, honey: 20 }, ON7 = { teagarden: 10, soochipara: 50, attamala: 25, zipline: 25 };
  const TRIP = {
    title: "Family Trip Guide",
    places: {
      eluru: { name: "Eluru", q: "APSRTC New Bus Stand, Eluru", ll: [16.70739, 81.08945] },
      bza: { name: "Vijayawada Junction", q: "Vijayawada Junction railway station", ll: [16.51868, 80.61997] },
      ypr: { name: "Yesvantpur Junction", q: "Yesvantpur Junction, Bengaluru", ll: [13.02375, 77.55171] },
      stay: { name: "RK Hegde Nagar stay", ll: [13.071469, 77.626831] },
      moa: { name: "Phoenix Mall of Asia", q: "Phoenix Mall of Asia, Bengaluru", ll: [13.07063, 77.59142] },
      bhartiya: { name: "Bhartiya Mall", q: "Bhartiya Mall of Bengaluru", ll: [13.08343, 77.64335] },
      lumbini: { name: "Lumbini Gardens", q: "Lumbini Garden, Nagavara, Bengaluru", ll: [13.04337, 77.60918] },
      iskcon: { name: "ISKCON Temple", q: "ISKCON Bangalore, Hare Krishna Hill", ll: [13.00963, 77.5511] },
      lalbagh: { name: "Lalbagh Garden", q: "Lalbagh Botanical Garden, Bengaluru", ll: [12.94942, 77.58468] },
      cubbon: { name: "Cubbon Park", q: "Sri Chamarajendra Park, Bengaluru", ll: [12.97525, 77.59289] },
      nandi: { name: "Nandi Hills", q: "Nandi Hills, Karnataka", ll: [13.37074, 77.68406] },
      adiyogi: { name: "Adiyogi", q: "Adiyogi Shiva Statue Chikkaballapur", ll: [13.48644, 77.70694] },
      wonderla: { name: "Wonderla", q: "Wonderla Amusement Park, Bengaluru", ll: [12.83504, 77.40082] },
      mysuru: { name: "Mysuru hotel", q: "Mysuru Junction", ll: [12.31627, 76.6454] },
      palace: { name: "Mysore Palace", q: "Mysuru Palace", ll: [12.30516, 76.65517] },
      chamundi: { name: "Chamundi Hills", q: "Shri Chamundeshwari Temple, Chamundi Hill, Mysuru", ll: [12.27251, 76.67072] },
      brindavan: { name: "Brindavan Gardens", q: "Brindavan Gardens, Krishnarajasagara", ll: [12.42327, 76.57451] },
      srirangapatna: { name: "Srirangapatna", q: "Daria Daulat Bagh, Srirangapatna", ll: [12.42004, 76.69686] },
      banasura: { name: "Banasura Sagar Dam", q: "Banasura Sagar Dam, Padinjarathara", ll: [11.67, 75.95778] },
      meenmutty: { name: "Meenmutty Falls", q: "Banasuramala Meenmutty Waterfalls", ll: [11.67772, 75.93568] },
      pookode: { name: "Pookode Lake", q: "Pookode Lake, Wayanad", ll: [11.54068, 76.02708] },
      enooru: { name: "En Ooru", q: "En Ooru, Kunnathidavaka", ll: [11.52969, 76.01544] },
      lakkidi: { name: "Lakkidi View Point", q: "Lakkidi View Point", ll: [11.5122, 76.01893] },
      honey: { name: "Honey Museum", q: "Honey Museum Wayanad, Vythiri", ll: [11.54523, 76.0318] },
      capital: { name: "Capital Residency", q: "Capital Residency, Capital Tower, Sultan Bathery", ll: [11.6638, 76.26137] },
      teagarden: { name: "Meppadi tea gardens", q: "Meppadi Tea Estates", ll: [11.57802, 76.14921] },
      kanthanpara: { name: "Kanthanpara Falls", q: "Kanthanpara Waterfalls, Meppadi", ll: [11.52393, 76.15269] },
      soochipara: { name: "Soochipara Falls", q: "Soochipara Waterfalls, Wayanad", ll: [11.50898, 76.16389] },
      attamala: { name: "Attamala Glass Bridge", q: "wayanad Glass Bridge Attamala", ll: [11.50004, 76.15956] },
      zipline: { name: "Zipline", ll: [11.50391, 76.14597] },
      kandi: { name: "900 Kandi", q: "Glass Bridge 900 Kandi Wayanad", ll: [11.50265, 76.11091] },
      fairstay: { name: "Hotel Fairstay", q: "Fairstay Ooty, Coonoor Main Road", ll: [11.39829, 76.72186] },
      doddabetta: { name: "Doddabetta Peak", q: "Doddabetta Peak, Ooty", ll: [11.40073, 76.73582] },
      teafactory: { name: "Tea Factory", q: "The Tea Factory & The Tea Museum, Ooty", ll: [11.41187, 76.72084] },
      eagle: { name: "Eagles Dare", q: "Eagles Dare Adventures, Ooty", ll: [11.41202, 76.72045] },
      botanical: { name: "Botanical Garden", q: "Government Botanical Garden, Ooty", ll: [11.41888, 76.71139] },
      rose: { name: "Rose Garden", q: "Government Rose Garden, Ooty", ll: [11.40632, 76.70898] },
      ootylake: { name: "Ooty Lake", q: "Tamilnadu Tourism Boat House, Ooty", ll: [11.40584, 76.68788] },
      pine: { name: "Pine Forest", q: "Pine Forest (Ooty) - Nilgiris", ll: [11.44009, 76.65968] },
      pykara: { name: "Pykara Falls", q: "Pykara Waterfall, Naduvattam", ll: [11.4729, 76.60415] },
      president: { name: "Hotel President Park", q: "Hotel President Park Coimbatore, Nawab Hakim Rd", ll: [10.99273, 76.96052] },
      podanur: { name: "Podanur Junction", q: "Podanur Junction", ll: [10.96401, 76.98897] }
    },
    // Quickest usual time on Google Maps for the real travel day and hour (minutes). The delay setting is added on top.
    google: {
      "eluru>bza": 65, "bza>eluru": 65, "ypr>stay": 30, "stay>moa": 14, "moa>stay": 14, "stay>nandi": 70, "nandi>adiyogi": 55,
      "stay>wonderla": 80, "wonderla>stay": 90, "stay>palace": 150, "stay>mysuru": 155, "mysuru>banasura": 200, "banasura>pookode": 45, "honey>capital": 60,
      "capital>soochipara": 80, "capital>kandi": 80, "capital>lakkidi": 55, "mysuru>capital": 130, "mysuru>soochipara": 210, "mysuru>kandi": 210, "kandi>soochipara": 35,
      "kandi>zipline": 30, "honey>kandi": 60, "soochipara>pykara": 205, "kandi>pykara": 205, "pookode>pykara": 190, "honey>pykara": 190, "banasura>pykara": 200,
      "kandi>fairstay": 225, "pykara>fairstay": 55, "fairstay>pykara": 50, "ootylake>president": 180, "pine>president": 190, "doddabetta>president": 180, "president>podanur": 10,
      "mysuru>meenmutty": 221, "mysuru>kanthanpara": 210, "meenmutty>banasura": 11, "pookode>enooru": 26, "honey>enooru": 28, "enooru>lakkidi": 33, "lakkidi>honey": 14,
      "lakkidi>pookode": 16, "capital>attamala": 86, "capital>enooru": 80, "capital>kanthanpara": 59, "soochipara>attamala": 13, "attamala>zipline": 7, "attamala>kandi": 35,
      "zipline>kanthanpara": 49, "attamala>kanthanpara": 54, "kanthanpara>soochipara": 57, "kandi>kanthanpara": 55, "kanthanpara>pykara": 183, "zipline>pykara": 197, "attamala>pykara": 200,
      "teagarden>pykara": 175, "enooru>pykara": 217, "lakkidi>pykara": 206, "fairstay>rose": 12, "rose>pine": 33, "pine>ootylake": 22, "ootylake>botanical": 16,
      "botanical>pine": 31, "botanical>doddabetta": 21, "doddabetta>teafactory": 13, "doddabetta>eagle": 13, "ootylake>teafactory": 25, "ootylake>eagle": 25, "teafactory>president": 190,
      "eagle>president": 190
    },
    days: [
      { id: "d1", date: "2026-12-25", short: "25 Dec", title: "Eluru to the train", color: "#5b6b73", factor: 1.2,
        start: { at: "eluru", time: h(14, 45), name: "Leave Eluru" },
        items: [{ id: "tea", kind: "meal", name: "Tea stop", min: 15, into: 40, off: 1 }],
        end: { at: "bza", by: h(17, 35), name: "Vijayawada Junction", train: "Train 17211 Kondaveedu Express", note: "Leaves 5:35 pm and reaches Yesvantpur at 9:55 am tomorrow. There is no pantry car, so carry dinner and water." } },
      { id: "d2", date: "2026-12-26", short: "26 Dec", title: "Bengaluru: rest and a mall", color: "#7a4fb5", rest: { at: "stay" }, factor: 1.45,
        start: { at: "ypr", time: h(9, 55), name: "Train reaches Yesvantpur", train: 1 },
        items: [
          { id: "rest", kind: "rest", at: "stay", name: "Hegde Nagar: bath, lunch, rest", min: 300, until: h(16), note: "Kept free until about 4 pm after the night train." },
          { id: "moa", kind: "stop", at: "moa", name: "Phoenix Mall of Asia", min: 120, open: h(10), close: h(22), pri: 1, note: "Big mall about 6 km away, with a food court and a kids' play area. Traffic around it is heavy on holiday weekends.", check: "Hours from a listing: 10 am to 10 pm." },
          { id: "dinner", kind: "meal", name: "Dinner at the mall", min: 45 },
          { id: "bhartiya", kind: "stop", at: "bhartiya", name: "Bhartiya Mall", min: 90, off: 1, pri: 3, note: "The closest big mall, if you want less driving." },
          { id: "lumbini", kind: "stop", at: "lumbini", name: "Lumbini Gardens", min: 75, off: 1, pri: 3, note: "Lakeside park at Nagavara.", check: "Check locally that it is open." },
          { id: "iskcon", kind: "stop", at: "iskcon", name: "ISKCON Temple", min: 75, off: 1, pri: 2, note: "Evening aarti. Busy at weekends." },
          { id: "lalbagh", kind: "stop", at: "lalbagh", name: "Lalbagh Garden", min: 90, off: 1, pri: 3, note: "Old garden with a lake and Glass House. It is across the city, so allow for traffic." },
          { id: "cubbon", kind: "stop", at: "cubbon", name: "Cubbon Park", min: 60, off: 1, pri: 3, note: "Free, shady park in the city centre." }
        ],
        end: { at: "stay", target: h(21, 30), name: "Back at Hegde Nagar" } },
      { id: "d3", date: "2026-12-27", short: "27 Dec", title: "Nandi Hills and Adiyogi", color: "#b0532a", rest: { at: "stay" }, factor: 1.13,
        start: { at: "stay", time: h(8), name: "Leave Hegde Nagar" },
        items: [
          { id: "bfast", kind: "meal", name: "Breakfast on the way", min: 35, into: 30 },
          { id: "nandi", kind: "stop", at: "nandi", name: "Nandi Hills", min: 150, pri: 1, note: "Hilltop fort and views. On Sundays cars can queue for a long time on the hill road, so go early.", check: "The hill sometimes closes to private cars at short notice. Check the news that morning." },
          { id: "lunch", kind: "meal", name: "Lunch near Chikkaballapur", min: 60, into: 30 },
          { id: "adiyogi", kind: "stop", at: "adiyogi", name: "Adiyogi and light show", min: 240, open: h(6), until: h(19, 20), show: h(19), close: h(20), pri: 1, note: "The light show starts about 7:00 pm and lasts about 14 minutes. Sit down by 6:30 pm.", check: "Show time is from travel sites. Ask when you arrive." },
          { id: "dinner", kind: "meal", name: "Dinner on the way back", min: 45, into: 30, off: 1 }
        ],
        end: { at: "stay", target: h(21, 30), name: "Back at Hegde Nagar" } },
      { id: "d4", date: "2026-12-28", short: "28 Dec", title: "Wonderla", color: "#0f7f8c", rest: { at: "stay" }, factor: 1.6,
        start: { at: "stay", time: h(9), name: "Leave Hegde Nagar" },
        items: [
          { id: "wonderla", wait: "hotel", kind: "stop", at: "wonderla", name: "Wonderla", min: 420, open: h(11), until: h(18), close: h(19), pri: 1, note: "Google Maps shows 11 am to 6 pm on Mondays. Take spare clothes and towels. Lunch is available inside.", check: "Holiday hours can differ. Check wonderla.com." },
          { id: "dinner", kind: "meal", name: "Dinner on the way back", min: 45, into: 60, off: 1 }
        ],
        end: { at: "stay", target: h(21), name: "Back at Hegde Nagar" } },
      { id: "d5", date: "2026-12-29", short: "29 Dec", title: "To Mysuru", color: "#a3357c", rest: { at: "mysuru", ask: "early check-in" }, factor: 1.3,
        start: { at: "stay", time: h(8), name: "Leave Hegde Nagar" },
        items: [
          { id: "bfast", kind: "meal", name: "Breakfast on the way", min: 40, into: 60 },
          { id: "palace", kind: "stop", at: "palace", name: "Mysore Palace", min: 120, open: h(10), close: h(17, 30), last: h(17), pri: 1, note: "Open 10 am to 5:30 pm. You leave your shoes at a counter.", tel: "08212421051" },
          { id: "lunch", kind: "meal", name: "Lunch in Mysuru", min: 60 },
          { id: "chamundi", kind: "stop", at: "chamundi", name: "Chamundi Hills temple", min: 75, open: h(7, 30), close: h(18), gap: [h(14), h(15, 30)], pri: 1, note: "You can drive up. The temple closes from 2:00 to 3:30 pm." },
          { id: "brindavan", kind: "stop", at: "brindavan", name: "Brindavan Gardens", min: 120, off: 1, pri: 2, note: "Evening musical fountain.", check: "Ask for the fountain time that day." },
          { id: "srirangapatna", kind: "stop", at: "srirangapatna", name: "Srirangapatna: Daria Daulat", min: 60, off: 1, pri: 3, note: "Tipu Sultan's summer palace. It is on the road from Bengaluru, so move it before Mysore Palace if you add it.", check: "Check closing time, about 5 pm." },
          { id: "dinner", kind: "meal", name: "Dinner", min: 45, off: 1 }
        ],
        end: { at: "mysuru", target: h(20, 30), name: "Mysuru hotel", hotel: 1, note: "Sleep early. The tour cab comes at 5:00 am tomorrow." } },
      { id: "d6", date: "2026-12-30", short: "30 Dec", title: "Mysuru to Wayanad", color: "#0b7a5c", rest: { at: "capital", ask: "early check-in" }, factor: 1.5, tour: 1,
        start: { at: "mysuru", time: h(5), name: "Tour cab pickup, Mysuru", note: "Leaving before 5:00 does not help: forest roads into Wayanad are shut at night, usually until 6:00 am. Ask the driver which road he takes." },
        items: [
          { id: "bfast", kind: "meal", name: "Breakfast on the way", min: 45, into: 75 },
          ...["banasura", "meenmutty"].map(pick(ON6)),
          { id: "lunch", kind: "meal", name: "Lunch", min: 45 },
          ...["pookode", "enooru", "lakkidi", "honey", "teagarden", "soochipara", "zipline", "kandi", "attamala", "kanthanpara"].map(pick(ON6)),
          { id: "dinner", kind: "meal", name: "Dinner", min: 45, into: 45 }
        ],
        end: { at: "capital", target: h(21), name: "Capital Residency, Sultan Bathery", hotel: 1, note: "No meals are included at this hotel." } },
      { id: "d7", date: "2026-12-31", short: "31 Dec", title: "Wayanad to Ooty", color: "#a85700", rest: { at: "capital", pick: 1, ask: "late check-out" }, factor: 1.5, tour: 1,
        start: { at: "capital", time: h(6), name: "Check out, leave the hotel" },
        items: [
          { id: "bfast", kind: "meal", name: "Breakfast outside", min: 30, into: 10, note: "The hotel plan has no meals, so stop on the way." },
          ...["teagarden", "soochipara", "attamala", "zipline", "kandi", "kanthanpara", "lakkidi", "pookode", "honey", "banasura", "meenmutty", "enooru"].map(pick(ON7, { far: 1 })),
          { id: "lunch", kind: "meal", name: "Quick lunch on the way", min: 30, into: 60 },
          { id: "pykara", hard: "Long walk from the parking, then many steps down.", kind: "stop", at: "pykara", name: "Pykara Falls", min: 45, full: 60, open: h(8, 30), close: h(17, 30), last: h(16, 45), pri: 1, far: 1, keep: 1, note: "On the Gudalur to Ooty road, so there is no extra driving. Last entry is about 4:45 pm, so leave the zipline by about 11:15 am. A battery car covers part of the walk." },
          { id: "pine", kind: "stop", at: "pine", name: "Pine Forest", min: 30, open: h(8), close: h(18), last: h(17, 45), pri: 2, off: 1, note: "On the same road, closer to Ooty. Add it if you leave Pykara by 4:30 pm." },
          { id: "ootylake", kind: "stop", at: "ootylake", name: "Ooty Lake boating", min: 60, open: h(9), close: h(18), last: h(17, 15), pri: 2, off: 1, note: "In Ooty, near the hotel." },
          { id: "rose", hard: "Terraces with many steps.", kind: "stop", at: "rose", name: "Rose Garden", min: 45, open: h(7), close: h(18, 30), last: h(18), pri: 3, off: 1, far: 1, note: "Terraced garden with many steps." },
          { id: "dinner", kind: "meal", name: "Dinner", min: 45, off: 1 }
        ],
        end: { at: "fairstay", target: h(21), name: "Hotel Fairstay, Ooty", hotel: 1, note: "Forest and ghat road. Try to pass Gudalur before dark. Ooty nights are very cold." } },
      { id: "d8", date: "2027-01-01", short: "1 Jan", title: "Ooty to Coimbatore", color: "#1f5fbf", rest: { at: "fairstay", pick: 1, ask: "late check-out" }, factor: 1.4, tour: 1,
        start: { at: "fairstay", time: h(7), name: "Breakfast done, leave the hotel" },
        items: [
          { id: "rose", hard: "Terraces with many steps.", kind: "stop", at: "rose", name: "Rose Garden", min: 30, full: 40, open: h(7), close: h(18, 30), last: h(18), pri: 3, note: "Terraced garden with many steps." },
          { id: "botanical", kind: "stop", at: "botanical", name: "Botanical Garden", min: 60, full: 75, open: h(8), close: h(18, 30), last: h(17, 45), pri: 1, note: "Large lawns and old trees." },
          { id: "ootylake", kind: "stop", at: "ootylake", name: "Ooty Lake boating", min: 50, full: 60, open: h(9), close: h(18), last: h(17, 15), pri: 1, note: "Expect a boat queue on New Year's Day." },
          { id: "pine", kind: "stop", at: "pine", name: "Pine Forest", min: 25, full: 30, open: h(8), close: h(18), last: h(17, 45), pri: 2, note: "Short walk and photos." },
          { id: "lunch", kind: "meal", name: "Lunch", min: 50 },
          { id: "teafactory", kind: "stop", at: "teafactory", name: "Tea Factory and Museum", min: 30, full: 40, open: h(9), close: h(18), last: h(17, 30), pri: 2, note: "See tea being made, with tasting. Easy for everyone." },
          { id: "eagle", hard: "Adventure rides, not for babies. The Tea Factory beside it is easy.", kind: "stop", at: "eagle", name: "Eagles Dare Adventures", min: 35, full: 45, open: h(9, 30), close: h(18), last: h(17, 15), pri: 3, note: "Zipline and sky cycle, right beside the Tea Factory. Rides cost extra." },
          { id: "doddabetta", kind: "stop", at: "doddabetta", name: "Doddabetta Peak", min: 30, full: 40, open: h(7), close: h(18), last: h(17, 30), pri: 1, note: "Highest point in the Nilgiris. Clearest in the morning, and cold.", check: "Hours from travel sites." },
          { id: "pykara", hard: "Long walk from the parking, then many steps down.", kind: "stop", at: "pykara", name: "Pykara Falls", min: 60, open: h(8, 30), close: h(17, 30), last: h(16, 45), pri: 3, off: 1, note: "Planned on 31 Dec, on the way in. From here it means driving out and back." },
          { id: "dinner", kind: "meal", name: "Dinner on the way", min: 45, into: 110 }
        ],
        end: { at: "president", target: h(21, 30), name: "Hotel President Park, Coimbatore", hotel: 1, note: "In Ukkadam. The train is tomorrow at 11:12 am." } },
      { id: "d9", date: "2027-01-02", short: "2 Jan", title: "Podanur train", color: "#5b6b73", factor: 1.35, tour: 1,
        start: { at: "president", time: h(9, 45), name: "Breakfast done, leave the hotel" },
        items: [{ id: "snacks", kind: "meal", name: "Buy food for the train", min: 20, into: 5, off: 1 }],
        end: { at: "podanur", by: h(11, 12), name: "Podanur Junction", train: "Train 07234 special", note: "Leaves 11:12 am and reaches Vijayawada at 12:50 pm tomorrow. There is no pantry car, so carry food for 25 hours.", warn: "The agency's plan says an evening drop at Coimbatore station. Your train is in the morning, from Podanur. Confirm with the agency and the driver." } },
      { id: "d10", date: "2027-01-03", short: "3 Jan", title: "Home to Eluru", color: "#5b6b73", factor: 1.2,
        start: { at: "bza", time: h(12, 50), name: "Train reaches Vijayawada", train: 1 },
        items: [{ id: "lunch", kind: "meal", name: "Lunch in Vijayawada", min: 45, off: 1 }],
        end: { at: "eluru", target: h(17), name: "Home, Eluru" } }
    ],
    checks: [
      { id: "podanur", t: "Agency: drop at Podanur by 10:15 am on 2 Jan", n: "Their plan says an evening drop at Coimbatore station, but train 07234 leaves Podanur at 11:12 am.", hot: 1 },
      { id: "swap", t: "Agency: agree the new order of places", n: "30 Dec, 5:00 am: Banasura, Meenmutty, Pookode, Tribal Village, Lakkidi, Honey Museum. 31 Dec, 6:00 am: tea gardens, Soochipara, Attamala bridge, zipline, then Pykara on the way to Ooty. 1 Jan, 7:00 am: Ooty only.", hot: 1 },
      { id: "pickup", t: "Agency: exact pickup point in Mysuru, 5:00 am on 30 Dec", n: "Give them your Mysuru hotel name. Save it here too, in Settings.", hot: 1 },
      { id: "attamala", t: "Is Attamala Glass Bridge open?", n: "Google Maps shows a road closure on the way. Ask the driver to use 900 Kandi's glass bridge if it is shut.", hot: 1 },
      { id: "epass", t: "Agency: Ooty e-pass for the cab", n: "Vehicles from outside the Nilgiris need one. The agency or driver should have it before 31 Dec." },
      { id: "mysuruhotel", t: "Save the Mysuru hotel in Settings", n: "Until then the plan uses Mysuru railway station." },
      { id: "capital", t: "Confirm Capital Residency is the one in Sultan Bathery", n: "Google Maps shows it at Capital Tower, opposite Mint Mall, Chungam." },
      { id: "resthotel", t: "Ask the hotels if some of you can wait there", n: "The plan has them wait in the car at hard places. If you choose the hotel instead, ask Capital Residency for a late check-out on 31 Dec, and Hotel Fairstay on 1 Jan." },
      { id: "wonderla", t: "Check Wonderla hours for 28 Dec", n: "Google Maps shows 11 am to 6 pm." },
      { id: "train1", t: "Check train 17211 on 25 Dec before leaving", n: "Leaves Vijayawada at 5:35 pm." },
      { id: "train2", t: "Check train 07234 on the evening of 1 Jan", n: "Special trains can change time." },
      { id: "id", t: "ID cards, tickets, chargers, power bank" },
      { id: "warm", t: "Sweaters, caps and socks for Ooty" },
      { id: "meds", t: "Medicines, including for motion sickness on ghat roads" },
      { id: "cash", t: "Cash for entry tickets, jeeps and parking", n: "Entry tickets, boating, jeeps, lunch and dinner are not in the tour price." }
    ]
  };
  // Other ways to do the three tour days, with longer visits. The days above are the "most places" plan.
  const plan = (id, time, order, w) => {
    const d = TRIP.days.find(x => x.id === id), o = order.split(" "), i = {};
    for (const it of d.items) {
      const on = o.includes(it.id), e = {};
      if (on === !!it.off) e.on = on;
      if (on && (it.full || it.min) !== it.min) e.m = it.full;
      if (on && w && it.hard) e.w = w;
      if (Object.keys(e).length) i[it.id] = e;
    }
    return { s: time, o, i };
  };
  TRIP.plans = {
    big: { d6: plan("d6", h(6), "bfast soochipara lunch zipline kandi dinner", "hotel"), d7: plan("d7", h(7), "bfast lakkidi pookode lunch pykara"), d8: plan("d8", h(7, 45), "pine ootylake rose lunch botanical teafactory doddabetta dinner") },
    easy: { d6: plan("d6", h(6), "bfast banasura lunch pookode lakkidi honey dinner"), d7: plan("d7", h(8), "bfast pykara lunch pine ootylake rose"), d8: plan("d8", h(8), "botanical teafactory lunch doddabetta dinner") }
  };
  root.TRIP = TRIP;
  if (typeof module !== "undefined") module.exports = TRIP;
})(typeof window !== "undefined" ? window : globalThis);
