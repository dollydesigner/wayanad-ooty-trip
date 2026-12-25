# Family Trip Guide

Day-by-day trip plan, 25 Dec 2026 to 3 Jan 2027, with a map and times that recalculate.

**Open it:** https://dollydesigner.github.io/wayanad-ooty-trip/

## Using it
- **On your phone:** open the link in Chrome or Safari, then choose "Add to Home screen". After the first visit it also opens without signal. Google maps, Google photos and large photos need internet. To keep the large photos too, use Settings, "Save all photos on this phone".
- **Skip or add a place:** use the switch beside it. All later times change.
- **Change time at a place or a drive:** use the − and + buttons.
- **During the trip:** tap "We have left" and "We have arrived". If you are delayed, tap +15, +30 or +1 h.
- **See photos before you decide.** Tap the photos on a place, or "See photos and choose places" at the top of a day. Then drop or add the place there. "Photos on Google" shows more.
- **Three tour plans.** Settings, "Plan for the tour days": Most places, Big sights or Easy places. Everything left out is under "More places and stops" on each day.
- **Not baby friendly?** These places have a purple box. Choose who waits in the car or stays at the hotel. The hotel drop and pickup are added to the times. For any other place, open its Details.
- **Too late?** Tap "Fit the day" in the bottom bar. It suggests what to skip and shows the new arrival time.
- **Order, exact minutes, opening hours, phone numbers:** "Details and order" on each place.
- **Mistake?** Tap Undo, or reset the day.
- **Other phones:** changes stay on the phone that made them. Use Settings, "Share my plan" to send your version.

## Changing it for good
Everyday changes do not need this. To change the starting plan for everyone:
1. Open `trip-data.js` here on github.com and tap the pencil.
2. Edit a value. `min: 60` is minutes at the place. `time: h(6, 30)` is 6:30 am. `off: 1` starts it switched off.
3. Tap "Commit changes". The site updates in a few minutes.

If the site stops working after an edit, open the file's History on GitHub and restore the earlier version.

New built-in places also need `tools/places.json` and `python tools/build-routes.py`. It is easier to use "Add your own stop" on the site.

## Files
`schedule.js` calculates times, `app.js` draws the page, `routes.js` holds road times, `photos.js` and `img/` hold the photos, `sw.js` handles offline use. Run the tests with `node --test tests/schedule.test.js`.

Photos are from Wikimedia Commons under free licences and were made smaller. Each photo in the site names its photographer, licence and source; the full list is in `photos.js`.

Road data © OpenStreetMap contributors (ODbL), routed with OSRM.
