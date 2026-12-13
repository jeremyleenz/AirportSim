# Airport Ops expansion roadmap

Start with a small airport and give players time to learn its operations. Airport improvements relieve bottlenecks. Players choose when to take on more traffic through optional airline contracts.

## 1. Start with a smaller airport (complete for MVP)

The compact starter terminal has two gates, one baggage carousel, two check-in counters, and two security lanes. One counter and one lane are staffed at opening. Players can open the second of each as queues build. A clear aisle runs from the entrance across the front of the queues. The terminal starts with shared seating and two toilet stalls, with space for players to build their first concession.

Day 1 starts with one overnight aircraft and a free gate for the first inbound. Early flights are staggered so players can handle an arrival and a departure before more turnarounds overlap. The base timetable cycles through a standard day, a lunchtime rush, and a late-afternoon rush. The first two takeoff times stay fixed.

In-game prompts guide players through gate assignment and dispatch as those actions become relevant. Ready flights are automatically assigned to the next free carousel.

## 2. Carry the treasury and save progress (complete for MVP)

The closing treasury carries into the next day after base operating costs, extra staffing, ground handling, fines, and baggage and missed-passenger service credits. The base rate covers one staffed check-in counter, one staffed security lane, and keeping the terminal open. The shift report shows the opening and closing balances, the cost breakdown, and the time spent waiting for a free baggage carousel.

Progress saves in the browser during each shift, including when players pause or leave the tab. Reopening resumes at the saved time and preserves the pause state. At the end of each shift, the game saves the next day, treasury, timetable, and overnight aircraft. Players can use **Reset progress** in the Terminal tab and confirm to start a fresh Day 1 with the starter airport and treasury.

The base schedule stays available after a loss so players can earn money back through operations.

## 3. Offer the first capacity upgrades (complete for MVP)

The shift report offers capacity shortcuts into Terminal layout and highlights one when the shift recorded busy queues with every station staffed or a wait for a free carousel. Players choose where to place each facility. A decent first shift can fund one addition.

- **Baggage carousel** lets another flight use baggage claim. When several ready flights are waiting, players can choose which flight gets the next free carousel.
- **Security lane** adds a scanner and its own queue. Players can staff it when queues build.
- **Check-in desk** adds a desk with its own queue and baggage belt.

Applying the layout saves the updated treasury and facility placements. New facilities open the next morning and are restored when the game reopens.

## 4. Add a third gate and the first route contracts (complete for MVP)

Each additional gate costs $140,000 and can be placed on an exterior wall with room for the lounge and aircraft stand. Players can extend the terminal themselves to make room for overlapping turnarounds. The 12-flight base timetable stays available.

Players can sign routes independently between shifts. Pacific Link adds a Christchurch turnaround, Kōwhai Air offers two flights each to Canberra and Queenstown, Pacific Atlas adds two Gold Coast turnarounds, Northreach offers two Cairns turnarounds, and Southern Arc offers one Sydney and two Perth turnarounds. Each preview shows flight times, daily passenger and baggage volumes, and potential earnings. Signing all seven brings the schedule to 24 daily departures. Contracts are saved alongside purchases and can be ended between shifts.

New Queenstown signings require at least 90% average passenger satisfaction across the last three completed shifts. The route pays a $750 premium per completed departure. The offer shows the requirement, the player's rolling average, and the reason when signing is locked.

Tomorrow’s schedule shows the next day’s base pattern and active routes. Players can preview an unsigned route in that timetable before signing. Contract flights keep their advertised times across the three base timetable patterns.

## 5. Build the terminal editor (complete for MVP)

Players can rearrange a working terminal and adjust airport grounds before the next shift.

### Available in the layout planner

Between shifts, players select equipment directly on the 3D map. A second click picks up the selected item. Dragging anywhere pans the map. The action bar keeps Rotate in place for repeated turns. The landing footprint snaps to the invisible grid. A quarter-turn rotates each check-in desk or security lane together with its queue. Gates snap to any exterior wall. The desk, queue, seating, bridge and aircraft stand turn together, and aircraft and baggage tugs follow the new routes. The checked-bag belt reconnects under the floor, screening exits align with wall openings and gate queues lead back to their jet bridges. Cafés, carousels, claim seating, restroom stalls and drawn partitions also turn in 90° steps.

Clear interior removes the interior in one undoable step and keeps gates with parked aircraft. The Build catalogue shows 3D previews and prices. Players can restore starter equipment for free, buy additional desks, lanes, carousels and amenities, and place them anywhere they fit on the terminal floor. Gates offer standard, compact, and open waiting layouts. Players can reposition the runway, main taxiway and both runway links, along with the ATC tower, access road, car park, trees, lights, and planters. Additional terminals and runways are later expansions.

Players draw walls by setting two endpoints on the map. They can redraw, rotate or remove interior walls, including the original screening and baggage claim partitions. Lanes move independently and create openings where scanners meet a wall. Drag an exterior wall handle or use the step controls to resize the terminal. The preview shows dimensions, cost, attached gates and the repositioned road or airfield.

The planner checks the draft for gate and taxiway clearance, space for check-in queues, clear approaches and exits at screening, and access to the carousels and amenities. Players can temporarily remove essential facilities while editing. Before applying, the planner checks for a working set of facilities and walkable routes through the new layout. Every gate must be reachable through a forward-facing screening lane. A red line marks any public route to a gate that bypasses screening. Drawn dividers snap to the exterior and extend with it to keep checkpoints enclosed.

Players can draft several changes together, undo and redo edits, and see the total cost and remaining funds before applying. Leaving with an unapplied draft prompts for confirmation. Existing equipment moves are free. Construction includes new facilities, terminal floor area, drawn walls, and relocations of screening and airfield infrastructure. The next shift uses the new positions, and the report can show the average walk through screening.

Applying a layout saves the changed positions, capacity upgrades, and updated treasury together. Reopening the game restores the layout. Layouts saved by the first desk-and-lane planner continue to work.

### Completed development order

1. **Terminal building fundamentals (complete).** Copy equipment or dividers with D or the action bar. Touch selection tolerates small movements. Rotation preserves the grab point and dividers snap to the drawing grid.
2. **Rooms and walls (complete).** Draw a room in one edit, add doors on any interior divider and lay or lift oak, tile and carpet.
3. **Passenger flow (complete).** Players spot congestion and long walks by watching passengers during shifts. The editor still checks essential access and security separation.
4. **Furniture and decoration (complete).** Add individual seats, wide stalls, basins, hand dryers, two shops, signs, a flower box, a sculpture or a bin. Nearby gates share the available seats.
5. **Airport grounds (complete).** Select terminal equipment and grounds items on the same map. In Build, use Infrastructure to locate the runway, taxiway, links, tower, road and car park. Decor includes trees and lights alongside indoor items. Existing outdoor placements load in place.

## 6. Expand airline contracts and airport capacity (complete for MVP)

Cairns and Perth bring the roster to seven optional airline contracts and 24 daily departures when all are signed. Players can preview the fixed flight times before signing and add gates, check-in desks, screening lanes, and baggage carousels as their airport grows. Holding aircraft, queues, and baggage waits show where more capacity would help.

### Use passenger satisfaction to unlock premium routes (complete)

Queenstown pays a $750 premium per completed departure and unlocks once passenger satisfaction averages at least 90% over the last three completed shifts. The contract offer shows the current average and the requirement between shifts.

## 7. Add richer amenities (complete for MVP)

Screened passengers can make purchases at the café, restaurants and shops when they have time before boarding. The shift report records visits, purchases, sales, costs and net earnings for each venue. Completed visits, seating, restroom availability and décor visible along passenger routes contribute to satisfaction.

## Longer-term ideas

- **Travelators.** Add placeable straight sections for long concourses once walking time regularly affects boarding. Let players choose the direction and leave a parallel walking route. Compare time saved against construction and operating costs.
- **Additional runways** move up when flights regularly wait for runway slots despite adequate gate and staffing capacity.
- **Immigration** adds passport control alongside the first international contract that requires it.
- **Parking** becomes a capacity and revenue decision once how passengers reach the airport affects gameplay.
- **Additional terminals** become worthwhile when assigning flights and facilities across buildings gives players a meaningful choice.
- **Ground transportation** adds bus, rail, or shuttle connections once travel to the airport influences when passengers reach the terminal.
