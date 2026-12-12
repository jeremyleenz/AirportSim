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

## 5. Build the terminal editor (in progress)

Prioritise the terminal builder before expanding outdoor construction. Players should be able to rearrange a working terminal, understand the effect on passenger routes, and start the next shift with confidence.

### Available in the layout planner

Between shifts, players select equipment directly on the 3D map. A second click picks up the selected item. Dragging anywhere pans the map. The action bar keeps Rotate in place for repeated turns. The landing footprint snaps to the invisible grid. A quarter-turn rotates each check-in desk or security lane together with its queue. Gates snap to any exterior wall. The desk, queue, seating, bridge and aircraft stand turn together, and aircraft and baggage tugs follow the new routes. The checked-bag belt reconnects under the floor, screening exits align with wall openings and gate queues lead back to their jet bridges. Cafés, carousels, claim seating, restroom stalls and drawn partitions also turn in 90° steps.

Clear interior removes the interior in one undoable step and keeps gates with parked aircraft. The Build catalogue shows 3D previews and prices. Players can restore starter equipment for free, buy additional desks, lanes, carousels and amenities, and place them anywhere they fit on the terminal floor. Gates offer standard, compact, and open waiting layouts. Players can reposition the runway, main taxiway and both runway links, along with the ATC tower, access road, car park, trees, lights, and planters. Additional terminals and runways are later expansions.

Players draw walls by setting two endpoints on the map. They can redraw, rotate or remove interior walls, including the original screening and baggage claim partitions. Lanes move independently and create openings where scanners meet a wall. Drag an exterior wall handle or use the step controls to resize the terminal. The preview shows dimensions, cost, attached gates and the repositioned road or airfield.

The planner checks the draft for gate and taxiway clearance, space for check-in queues, clear approaches and exits at screening, and access to the carousels and amenities. Players can temporarily remove essential facilities while editing. Before applying, the planner checks for a working set of facilities and walkable routes through the new layout. Every gate must be reachable through a forward-facing screening lane. A red line marks any public route to a gate that bypasses screening. Drawn dividers snap to the exterior and extend with it to keep checkpoints enclosed.

Players can draft several changes together, undo and redo edits, and see the total cost and remaining funds before applying. Leaving with an unapplied draft prompts for confirmation. Existing equipment moves are free. Construction includes new facilities, terminal floor area, drawn walls, and relocations of screening and airfield infrastructure. The next shift uses the new positions, and the report can show the average walk through screening.

Applying a layout saves the changed positions, capacity upgrades, and updated treasury together. Reopening the game restores the layout. Layouts saved by the first desk-and-lane planner continue to work.

### Next steps in priority order

1. **Terminal building fundamentals (complete).** Copy equipment or dividers with D or the action bar. Touch selection tolerates small movements. Rotation preserves the grab point and dividers snap to the drawing grid.
2. **Rooms and walls (complete).** Draw a room in one edit, add doors on any interior divider and lay or lift oak, tile and carpet.
3. **Passenger flow.** Show queue space, accessible routes, congestion and blocked paths while building. Highlight where a passenger would get stuck and show how an edit changes the route.
4. **Furniture and decoration.** Allow individual seats to be placed independently of gates. Extend the current stall, kiosk and plant tools with more toilet fixtures, shops, signs and decorations. Show which items passengers can reach.
5. **Airport grounds.** Once terminal editing works well, move the existing runway, taxiway, tower, road and parking controls into a separate mode. Keep the terminal as the default editing area and preserve outdoor layouts in existing saves.

## 6. Expand airline contracts and airport capacity

Offer more route contracts from the same or different airlines. A route in a quieter window may suit the current airport, while one during a busy arrival period may justify building capacity first. Use holding traffic, queues, and baggage waits to judge where further expansion would help.

### Use passenger satisfaction to unlock premium routes

Measure passenger satisfaction across the whole shift using queue waits, departure delays, missed flights, and baggage waits. Use a rolling average across several shifts to unlock premium airline contracts, such as higher-paying routes. Show the average and the requirement for the next offer between shifts.

## 7. Add richer amenities

Passengers already use the café, shared seating, and toilets. Future upgrades give players more control over amenity capacity and placement and make the effects visible during a shift.

Use the placeable **retail kiosk** and existing passenger wait time to test spending and concession revenue before developing a full restaurant.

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
