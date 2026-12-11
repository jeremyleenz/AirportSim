# Airport Ops expansion roadmap

Start with a small airport and give players time to learn its operations. Airport improvements relieve bottlenecks. Players choose when to take on more traffic through optional airline contracts.

## 1. Start with a smaller airport (complete for MVP)

The compact starter terminal has two gates, one baggage carousel, two check-in counters, and two security lanes. One counter and one lane are staffed at opening. Players can open the second of each as queues build.

Day 1 starts with one overnight aircraft and a free gate for the first inbound. Early flights are staggered so players can handle an arrival and a departure before more turnarounds overlap. The base timetable cycles through a standard day, a lunchtime rush, and a late-afternoon rush. The first two takeoff times stay fixed.

In-game prompts guide players through gate assignment and dispatch as those actions become relevant. Ready flights are automatically assigned to the next free carousel.

## 2. Carry the treasury and save progress (complete for MVP)

The closing treasury carries into the next day after base operating costs, extra staffing, ground handling, fines, and baggage service credits. The base rate covers one staffed check-in counter, one staffed security lane, and keeping the terminal open. The shift report shows the opening and closing balances, the cost breakdown, and the time spent waiting for a free baggage carousel.

Progress saves in the browser during each shift, including when players pause or leave the tab. Reopening resumes at the saved time and preserves the pause state. At the end of each shift, the game saves the next day, treasury, timetable, and overnight aircraft. Players can use **Reset progress** in the Terminal tab and confirm to start a fresh Day 1 with the starter airport and treasury.

The base schedule stays available after a loss so players can earn money back through operations.

## 3. Offer the first capacity upgrades (complete for MVP)

Players can buy a second baggage carousel, a third security lane, or a third check-in desk between shifts. A decent first shift can fund one upgrade. Players choose what to buy based on the bottlenecks they encountered. The purchase confirmation previews the facility’s fixed placement.

- **Second carousel** adds capacity near the arrivals exit so two flights can use baggage claim at once. When more than one ready flight is waiting, players can change which flight gets the next free carousel.
- **Third security lane** adds a screening lane beside the café that players can staff when queues build.
- **Third check-in desk** adds a desk with its own queue and baggage belt. The second desk shifts toward baggage claim to make room.

Each completed purchase saves the updated treasury and the facility’s placement. Upgrades are available the next morning and are restored when the game reopens. The base schedule remains available after each upgrade.

## 4. Add a third gate and the first route contracts (complete for MVP)

Gate A03 costs $140,000 and extends the concourse east. The upgrade preview shows the new stand and jet bridge. The 12-flight base timetable stays available, and players can buy A03 when they want more room for overlapping turnarounds.

Players can sign routes independently between shifts. Pacific Link adds a late-morning Christchurch turnaround, Kōwhai Air offers two flights each to Canberra and Queenstown, Pacific Atlas adds two late-day Gold Coast turnarounds, and Southern Arc adds a Sydney turnaround during the afternoon peak. Each preview shows flight times, daily passenger and baggage volumes, and potential earnings. Signing all five brings the schedule to 20 daily departures. Contracts are saved alongside purchases and can be ended between shifts.

New Queenstown signings require at least 90% average passenger satisfaction across the last three completed shifts. The route pays a $750 premium per completed departure. The offer shows the requirement, the player's rolling average, and the reason when signing is locked.

Tomorrow’s schedule shows the next day’s base pattern and active routes. Players can preview an unsigned route in that timetable before signing. Contract flights keep their advertised times across the three base timetable patterns.

## 5. Add airport layout customisation

The first release adds grid-snapped placement between shifts. Players pick up a desk or lane with its queue on the 3D map and set it down in a compatible spot along the screening wall. The footprint shows where the station will land on the invisible grid. Players can draft several moves, undo them, and apply valid layouts for free. The checked-bag belt reconnects to the desks and runs under the floor when a layout puts security lanes in its path. Queues and passengers use the new positions on the next shift.

Extend planning mode to place new facilities and relocate more of the airport, including gates, baggage carousels, seating, shops, and other amenities. Bring terminal and runway placement into the same mode as those expansions become available.

Let players choose where the exterior walls go and move them outward on the layout grid to expand the terminal. Let them also reposition the interior walls on both sides of security in the same draft as the screening lanes. This gives players control over how much space goes to the public queues and how much goes to the screened concourse.

Let players draft several changes together and check that the resulting layout works before they apply it. Gates need a passenger route and access to the taxiway. Check-in and security need queue space and a route from the public terminal through screening to the gates. Check that the walls keep the public and screened areas separate and that each lane has a clear approach and exit. Carousels need passenger access and a baggage handling connection. Explain which connection or space a placement needs when it cannot be used.

Show the cost before players apply a change. Let them undo moves so they can try different placements and recover from an accidental tap on mobile. Let players see the effects during the next shift, such as shorter walks to gates or less congestion around check-in.

Extend the browser save to cover every facility and wall the player can place or move. Save the terminal footprint, facility and wall positions, and updated treasury when the player applies the layout, and restore that layout on reopening.

## 6. Expand airline contracts and airport capacity

Offer more route contracts from the same or different airlines. A route in a quieter window may suit the current airport, while one during a busy arrival period may justify building capacity first. Use holding traffic, queues, and baggage waits to judge where further expansion would help.

### Use passenger satisfaction to unlock premium routes

Measure passenger satisfaction across the whole shift using queue waits, departure delays, missed flights, and baggage waits. Use a rolling average across several shifts to unlock premium airline contracts, such as higher-paying routes. Show the average and the requirement for the next offer between shifts.

## 7. Add richer amenities

Passengers already use the café, shared seating, and toilets. Future upgrades give players more control over amenity capacity and placement and make the effects visible during a shift.

Start with a small **retail kiosk**. Use existing passenger wait time to test spending and concession revenue before developing a full restaurant.

- **Restaurants** once the spending model supports a fuller food and drink service.
- **Additional shared seating** once passenger satisfaction has a clear effect on gameplay. Let players place seats in accessible waiting areas and see where passengers use them.
- **Additional toilets** once restroom availability has a clear effect on the passenger experience.
- **Travelators** once walking distances can affect whether passengers reach their gates on time.

## Longer-term ideas

- **Additional runways** move up when flights regularly wait for runway slots despite adequate gate and staffing capacity.
- **Immigration** adds passport control alongside the first international contract that requires it.
- **Parking** becomes a capacity and revenue decision once how passengers reach the airport affects gameplay.
- **Additional terminals** become worthwhile when assigning flights and facilities across buildings gives players a meaningful choice.
- **Ground transportation** adds bus, rail, or shuttle connections once travel to the airport influences when passengers reach the terminal.
