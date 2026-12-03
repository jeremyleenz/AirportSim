# Airport Ops

An isometric airport operations game. It runs in a browser with WebGL 2, with no backend or account required for players.

See the [expansion roadmap](ROADMAP.md) for the planned progression, airport improvements, and airline contracts.

## Saved progress

The game saves your shift in this browser as you play, when you pause, and when you leave the tab. Reopening restores the saved time, passengers, aircraft, and treasury. If you paused before leaving, the shift stays paused. Between shifts, reopening brings back the shift report and your plans for the next day. The next shift begins when you choose **Start Day**.

To start over, open **Operations → Terminal** and choose **Reset progress** at the bottom. Confirming starts Day 1 and removes the current run and its upgrades.

Between shifts, open **Airport upgrades** to buy a second baggage carousel, a third security lane, a third check-in desk, or Gate A03. You can buy several upgrades if the treasury covers them. The confirmation screen previews where each upgrade will go. The game saves the purchase and location together with the updated treasury. Purchased facilities are available the next morning.

Open **Terminal layout** between shifts. Click or tap a desk or lane on the 3D airport map to lift it with its queue, then click or tap its new spot to set it down. On desktop, the model follows your pointer while you hold it. You can place desks and security lanes in any order along the screening wall. The checked-bag belt reconnects to each desk and runs beneath the floor where it crosses security. If a spot is incompatible, the station stays in your hand and the planner explains why. The move buttons support keyboard placement. You can undo draft moves and apply the layout for free. The next shift uses the new positions. Passengers favour the nearest open security lane after check-in unless a shorter queue farther away is likely to save them time.

Open **Airline contracts** between shifts to sign or end routes to Christchurch, Canberra, the Gold Coast, Sydney, and Queenstown. Christchurch and Sydney each add one daily turnaround. Canberra, the Gold Coast, and Queenstown each add two. Sydney arrives at 14:35 during the afternoon peak, and Queenstown adds late-morning and early-afternoon traffic. With all five signed, the schedule has 20 daily departures. Contract changes start the next morning.

New Queenstown signings require at least 90% average passenger satisfaction across your last three completed shifts. The route pays a $750 premium per completed departure. The Queenstown offer shows your rolling average, how many shifts have been recorded while you build up to three, and the reason when signing is locked.

The base timetable cycles through a standard day, a lunchtime rush, and a late-afternoon rush. Use **Tomorrow’s schedule** between shifts to see the next day’s flight times. Open it from a contract to preview how that route fits before signing.

Ready flights get the next free baggage carousel automatically. When multiple ready flights are waiting, open **Baggage claim** to prioritise one for the next free carousel.

Baggage service credits cost $10 per passenger-minute after the first five minutes spent waiting for a free carousel once the bag is ready. The total is visible in Baggage claim during the shift and in the shift report. The report also counts passengers who waited over 25 minutes in total for their bags.

The shift ends after all departures, overnight arrivals, and baggage claims are resolved. At the 19:00 curfew, the shift ends and the report shows any baggage claims still open.

## Package for deployment

Run `make package` from the repository to copy the game to `dist/` and create `airport-sim.zip`. The ZIP has `index.html` at its root and contains all the files needed to play. Rerun the command after changes to make a new package.

## Publish and share

GitHub Actions publishes two builds to GitHub Pages. Push to `main` to update the live game or to `codex/terminal-layout-planner` to update the layout preview. The preview uses its own browser save slot. [Play Airport Ops](https://jeremyleenz.github.io/AirportSim/) · [Play the layout preview](https://jeremyleenz.github.io/AirportSim/preview/)

For manual deployments, serve the contents of `dist/` from a static web host.

## Preview locally

```sh
make build
python3 -m http.server --bind 127.0.0.1 --directory dist 8000
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) in a browser.
