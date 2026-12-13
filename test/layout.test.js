"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const scripts = ["renderer.js", "layout.js", "airport.js", "passengers.js", "baggage.js"];
const source = scripts.map(file => fs.readFileSync(path.join(__dirname, "..", file), "utf8")).join("\n");
const {airportLayouts, createAirport, createPassengerFlow, createBaggage} = vm.runInNewContext(
  source + "\n;({airportLayouts, createAirport, createPassengerFlow, createBaggage})"
);
const {withUpgrades, planningItems, placementProblem, movePlacement, readPlacements, constructionCost} = airportLayouts;

function move(upgrades, placements, id, changes) {
  const layout = withUpgrades(upgrades, {placements});
  const item = planningItems(layout).find(item => item.id === id);
  assert.ok(item, id);
  return movePlacement(layout, item, {x: item.x, z: item.z, ...changes});
}

function plan(upgrades, placements) {
  return {upgrades, placements, layout: withUpgrades(upgrades, {placements})};
}

test("new openings restore the compact terminal and leave clear room at the entrance", () => {
  const placements = airportLayouts.newGamePlacements();
  const restored = readPlacements({}, placements);
  assert.deepEqual(restored, placements);
  const layout = withUpgrades({}, {placements: restored});
  const airport = createAirport(layout);
  assert.equal(layout.cafe.removed, true);
  assert.equal(layout.restroomStalls.length, 2);
  assert.equal(layout.baggageClaim.carousels.length, 1);
  const betweenGates = airport.terminalPaths.sharedSeats.filter(({position: [x, , z]}) => x > -16.35 && x < -8.55 && z < 14.45);
  assert.equal(betweenGates.length, 9);
  assert.ok(layout.gates.every(gate => airport.terminalPaths.loungeSeats(gate).length === 12));
  const {floor, terminalPaths: paths} = airport;
  const aisleZ = paths.entrance.z - 1.3;
  assert.ok(paths.walkingMap.direct([-12.4, floor, aisleZ], [12, floor, aisleZ]));
  for (const type of ["checkIn", "security"]) {
    const front = Math.max(...paths[type].banks.map(bank => bank.front ?? paths[type].front));
    const markerEnd = front + (paths.queueRows - 1) * paths.queueSpacing + 1.105;
    assert.ok(paths.entrance.z - markerEnd >= 2.4);
  }
  assert.equal(withUpgrades({}).cafe.removed, undefined);
  assert.notEqual(airportLayouts.newGamePlacements().cafe, placements.cafe);
});

test("a new airport pays for its first café and for additional café capacity", () => {
  const placements = airportLayouts.newGamePlacements();
  const compact = {...placements, cafe: {...placements.cafe, removed: false}};
  assert.equal(placementProblem(plan({}, compact).layout), "");
  assert.equal(constructionCost(plan({}, placements), plan({}, compact)), 9000);
  assert.equal(constructionCost(plan({}, compact), plan({}, {...compact, cafe: {...compact.cafe, x: -25}})), 0);
  const enlarged = {...compact, "wall-west": {x: -38.55, z: 18}};
  const standard = {...enlarged, cafe: {...enlarged.cafe, x: -26, z: 20.3, seating: "standard"}};
  assert.equal(placementProblem(plan({}, standard).layout), "");
  assert.equal(constructionCost(plan({}, enlarged), plan({}, standard)), 4000);
  const oldCafe = {cafe: {x: -25, z: 22.9, removed: true}};
  const restoredCafe = {cafe: {...oldCafe.cafe, removed: false}};
  assert.equal(constructionCost(plan({}, oldCafe), plan({}, restoredCafe)), 0);
});

test("saved desks from the first planner keep their exact world positions", () => {
  const saved = {"check-in-1": {x: 3.38, z: 21.48}, "security-1": {x: -9.15, z: 20.7}};
  const restored = readPlacements({}, saved);
  assert.equal(JSON.stringify(restored), JSON.stringify(saved));
  const layout = withUpgrades({}, {placements: restored});
  assert.equal(layout.checkIn.banks[0].deskZ, 21.48);
  assert.equal(layout.security.banks[0].x, -9.15);
});

test("security opens onto the concourse unless a saved layout placed a rear wall", () => {
  const layout = withUpgrades({});
  assert.ok(layout.solidWalls.some(wall => wall.id === "wall-screening"));
  assert.ok(!layout.solidWalls.some(wall => wall.id === "wall-screened"));
  assert.ok(!planningItems(layout).some(item => item.id === "wall-screened"));
  assert.ok(!createAirport(layout).terminalScene().some(model => model.stationId === "wall-screened"));
  assert.equal(layout.security.useExitAisle, false);
  const plant = {"plant-new-1": {x: 1.4, z: 18.15}};
  assert.ok(readPlacements({}, plant));

  const legacy = readPlacements({}, {"wall-screened": {x: 0, z: 17.9}});
  assert.ok(legacy);
  assert.equal(withUpgrades({}, {placements: legacy}).security.useExitAisle, true);
  const removed = {"wall-screened": {...legacy["wall-screened"], removed: true}};
  assert.ok(readPlacements({}, {...removed, ...plant}));

  const wall = {x: -13, z: 15.5, endX: -13, endZ: 18.5};
  const placements = readPlacements({}, {"wall-screened": wall});
  assert.ok(placements);
  const restored = withUpgrades({}, {placements});
  const partition = restored.interiorWalls.find(item => item.id === "wall-screened");
  assert.equal(partition.x, wall.x);
  assert.equal(partition.endZ, wall.endZ);
  assert.equal(restored.security.useExitAisle, false);
});

test("screening walls preserve the entrance aisle and move the lane equipment and baggage feed together", () => {
  const upgrades = {};
  const layout = withUpgrades(upgrades);
  const blocked = move(upgrades, {}, "wall-screening", {z: 21.7});
  assert.match(placementProblem(withUpgrades(upgrades, {placements: blocked})), /walking aisle/);

  let placements = move(upgrades, {}, "wall-front", {z: 30.41});
  placements = move(upgrades, placements, "wall-screening", {z: 21.7});
  const expanded = withUpgrades(upgrades, {placements});
  assert.equal(placementProblem(expanded), "");
  assert.equal(expanded.checkIn.banks[0].deskZ, layout.checkIn.banks[0].deskZ + 1);
  assert.equal(expanded.security.belt.exitZ, layout.security.belt.exitZ + 1);
  assert.ok(expanded.corridorZ > expanded.walls.publicWall);

  const airport = createAirport(expanded);
  const flow = createPassengerFlow(airport).create();
  assert.equal(flow.checkIn[0].deskZ, expanded.checkIn.banks[0].deskZ);
  assert.equal(flow.security[0].front, expanded.security.front);
  assert.equal(airport.luggageFromDesk(flow.checkIn[0].x, flow.checkIn[0].deskZ)[0][2], flow.checkIn[0].deskZ);
});

test("a saved concourse expansion restores its enlarged baggage claim and custom carousel", () => {
  const upgrades = {gate: "east-concourse", carousel: "near-exit"};
  const placements = readPlacements(upgrades, {"carousel-1": {x: 26.4, z: 23.65}});
  assert.ok(placements);
  const layout = withUpgrades(upgrades, {placements});
  assert.equal(placementProblem(layout), "");
  assert.ok(layout.terminal.right > withUpgrades({}).terminal.right);
  assert.ok(layout.gates.some(gate => gate.id === "A03"));
  assert.ok(Math.abs(layout.baggageClaim.carousels[0].x - 26.4) < 1e-8);
  assert.ok(Math.abs(layout.baggageClaim.carousels[0].z - 23.65) < 1e-8);
  const airport = createAirport(layout);
  assert.equal(airport.baggageClaim.carousels[0].left, layout.baggageClaim.carousels[0].x);
  assert.equal(createPassengerFlow(airport).create().claimSpots.size, 2);
});

test("the draft charges only for construction since the last applied layout", () => {
  const applied = plan({}, {});
  const placements = move({}, {}, "wall-front", {z: 29.41});
  const expanded = plan({}, placements);
  assert.equal(constructionCost(applied, expanded), 6930);
  assert.equal(constructionCost(expanded, expanded), 0);

  const withDesk = plan({}, {...placements, "unit-checkIn-1": {x: -36.15, z: 20.25}});
  assert.equal(placementProblem(withDesk.layout), "");
  assert.equal(constructionCost(expanded, withDesk), 65000);
  const freeMove = plan({}, move({}, {}, "check-in-1", {x: 2.85}));
  assert.equal(constructionCost(applied, freeMove), 0);
});

test("additional floor and matching finishes charge only for newly covered space", () => {
  const start = {x: 0, z: 15}, end = {x: 10, z: 20};
  const base = plan({}, airportLayouts.drawRoom(plan({}, {}).layout, start, end, "tile").placements);
  const extension = {x: 15, z: 20};
  const enlarged = plan({}, airportLayouts.drawRoom(base.layout, start, extension, "tile").placements);
  const replaced = plan({}, airportLayouts.drawRoom(base.layout, start, extension, "oak").placements);
  assert.equal(constructionCost(base, enlarged), 25 * 35);
  assert.equal(constructionCost(base, replaced), 75 * 55);
  const firstWing = plan({}, {"wing-1": {parent: "wall-front", from: -34, to: -24, depth: 8}});
  const relocated = plan({}, {"wing-1": {parent: "wall-front", from: 15, to: 25, depth: 8}});
  assert.equal(placementProblem(firstWing.layout), "");
  assert.equal(placementProblem(relocated.layout), "");
  assert.equal(constructionCost(firstWing, relocated), 80 * 220);
  assert.equal(constructionCost(firstWing, plan({}, {})), 0);
});

test("a road automatically displaced by a wing is billed only for an independent move", () => {
  const placements = {"wing-1": {parent: "wall-front", from: -34, to: -15, depth: 13},
    road: {x: 0, z: 38.2}, parking: {x: -26.5, z: 49}};
  const base = plan({}, placements);
  assert.ok(base.layout.wingRoadShift > 0);
  assert.equal(placementProblem(base.layout), "");
  assert.equal(constructionCost(base, base), 0);
  const furniture = plan({}, {...placements, "unit-chair-1": {x: -12.5, z: 17.5}});
  assert.equal(placementProblem(furniture.layout), "");
  assert.equal(constructionCost(base, furniture), 1250);
  const moved = plan({}, {...placements, road: {x: 0, z: 56}, parking: {x: -26.5, z: 68.5}});
  assert.equal(placementProblem(moved.layout), "");
  assert.equal(constructionCost(base, moved), 5000);
});

test("the capacity guide finds a usable site and previews a gate expansion without editing the layout", () => {
  const base = plan({}, {});
  const desk = airportLayouts.capacitySite(base.layout, {}, "checkIn");
  assert.equal(desk.issue, "");
  assert.equal(desk.item.turn, 0);
  assert.equal(desk.item.z, base.layout.checkIn.deskZ);
  assert.equal(desk.item.x, 10.65);
  assert.equal(constructionCost(base, desk), 65000);
  const lane = airportLayouts.capacitySite(base.layout, {}, "security");
  assert.equal(lane.issue, "");
  assert.equal(lane.item.turn, 0);
  assert.equal(lane.item.x, -10.35);
  assert.equal(lane.item.z, base.layout.security.checkpointZ);
  const both = airportLayouts.capacitySite(lane.layout, lane.upgrades, "checkIn");
  assert.equal(both.issue, "");
  assert.equal(both.layout.security.banks.length, 3);
  assert.equal(both.layout.checkIn.banks.length, 3);
  const carousel = airportLayouts.capacitySite(base.layout, {}, "carousel");
  assert.match(carousel.issue, /arrivals area beside the existing carousel/);
  assert.equal(carousel.item.z, base.layout.baggageClaim.carousels[0].z);
  assert.ok(airportLayouts.capacitySite(base.layout, {}, "gate").issue);

  const guide = airportLayouts.capacityGateExpansion(base.layout, {});
  assert.equal(guide.wall.id, "wall-west");
  assert.ok(guide.distance > 0);
  assert.ok(guide.site.item.stand);
  assert.equal(base.layout.gates.length, 2);
  assert.deepEqual(base.placements, {});

  const x = Number((guide.wall.x - guide.distance).toFixed(3));
  const expanded = plan({}, movePlacement(base.layout, guide.wall, {x, z: guide.wall.z}));
  const site = airportLayouts.capacitySite(expanded.layout, {}, "gate");
  assert.equal(site.issue, "");
  assert.notEqual(site.item.turn, 2);
  assert.equal(site.placements.A03.standalone, true);
  assert.equal(site.layout.terminal.left, x);
  assert.equal(constructionCost(base, site), constructionCost(base, expanded) + 140000);
});

test("additional gates have stable numbers, restore from saves, and charge once per new stand", () => {
  const upgrades = {gate: airportLayouts.upgrades.gate.site.id};
  const placements = {...airportLayouts.newGamePlacements(),
    "wall-west": {x: -70.35, z: 18}, "wall-east": {x: 46.65, z: 18},
    tower: {x: 51.05, z: 10.5}, "wall-lobby-3": {x: 12.75, z: 14.8, endX: 26.05, endZ: 14.8},
    A01: {x: -17.5, z: -4.75, edgeId: "wall-back", seating: "compact"},
    A02: {x: 5.5, z: -4.75, edgeId: "wall-back", seating: "compact"},
    A03: {x: -39.8, z: -4.75, edgeId: "wall-back", seating: "compact", standalone: true}
  };
  for (const id of ["plant-concourse", "shared-bench-4", "shared-bench-5", "shared-bench-6"]) {
    placements[id] = {...placements[id], removed: true};
  }
  const base = plan(upgrades, placements);
  assert.equal(placementProblem(base.layout), "");
  const fourth = airportLayouts.capacityBuild(base.layout, upgrades, "gate");
  assert.equal(fourth.id, "A04");
  const withFourth = plan(upgrades, {...fourth.placements,
    A04: {x: -62.1, z: -4.75, edgeId: "wall-back", seating: "compact"}});
  assert.equal(placementProblem(withFourth.layout), "");
  assert.equal(constructionCost(base, withFourth), 140000);
  const fifth = airportLayouts.capacitySite(withFourth.layout, upgrades, "gate");
  assert.equal(fifth.id, "A05");
  assert.equal(fifth.issue, "");
  assert.equal(constructionCost(base, fifth), 280000);
  assert.equal(constructionCost(withFourth, fifth), 140000);
  const restored = readPlacements(upgrades, fifth.placements);
  assert.ok(restored);
  const saved = plan(upgrades, restored);
  assert.deepEqual(Array.from(saved.layout.gates, gate => gate.id), ["A01", "A02", "A03", "A04", "A05"]);
  assert.equal(restored.A04.edgeId, "wall-back");
  assert.equal(restored.A04.seating, "compact");
  assert.equal(constructionCost(fifth, saved), 0);
  const airport = createAirport(saved.layout);
  const {fixed} = airport.scene();
  assert.ok(airport.gates[3].taxiPath.length);
  assert.ok(airport.gates.slice(3).every(gate => fixed.some(model => model.stationId === gate.id)));

  const removed = plan(upgrades, {...saved.placements, A04: {...saved.placements.A04, removed: true}});
  assert.ok(readPlacements(upgrades, removed.placements));
  const rebuilt = airportLayouts.capacityBuild(removed.layout, upgrades, "gate");
  assert.equal(rebuilt.id, "A04");
  assert.equal(constructionCost(removed, plan(upgrades, rebuilt.placements)), 140000);
  assert.equal(constructionCost(saved, plan(upgrades, rebuilt.placements)), 0);
});

test("the queue area keeps custom positions for plants removed from the starter layout", () => {
  const saved = {
    "plant-east-entrance": {x: -11, z: 15.8},
    "plant-arrivals-entry": {x: -14.5, z: 16.85}
  };
  const starter = plan({}, {});
  assert.ok(starter.layout.landscape.every(({id}) => !Object.hasOwn(saved, id)));
  const restored = readPlacements({}, saved);
  assert.ok(restored, placementProblem(withUpgrades({}, {placements: saved})));
  const plants = plan({}, restored).layout.landscape;
  for (const [id, {x, z}] of Object.entries(saved)) {
    const plant = plants.find(plant => plant.id === id);
    assert.deepEqual([plant.x, plant.z], [x, z]);
  }
});

test("capacity suggestions follow player-built checkpoints and arrivals areas", () => {
  const custom = plan({}, {...clearInterior(),
    "unit-checkIn-1": {x: 2.5, z: 20.7}, "unit-carousel-1": {x: 15, z: 19.5},
    "unit-security-1": {x: -3, z: 19.5},
    "partition-1": {x: -13, z: 19.5, endX: 12, endZ: 19.5},
    "partition-2": {x: 12, z: 19.5, endX: 12, endZ: 28.91},
    "partition-3": {x: -13, z: 19.5, endX: -13, endZ: 28.91}
  });
  const lane = airportLayouts.capacitySite(custom.layout, {}, "security");
  assert.equal(lane.issue, "");
  assert.equal(lane.item.z, 19.5);
  assert.equal(lane.item.turn, 0);

  const moved = plan({}, {"wall-west": {x: -58, z: 18}, cafe: {x: -25, z: 22.9, removed: true},
    "carousel-1": {x: -40, z: 22.7}});
  const carousel = airportLayouts.capacitySite(moved.layout, {}, "carousel");
  assert.equal(carousel.issue, "");
  assert.ok(carousel.item.x < 0);
  assert.equal(carousel.item.z, 22.7);
});

test("relocated stands and a relocated runway rebuild the usable airfield", () => {
  let placements = move({}, {}, "A01", {x: -24.75});
  placements = move({}, placements, "runway", {z: -49});
  const layout = withUpgrades({}, {placements});
  assert.equal(placementProblem(layout), "");
  const airport = createAirport(layout);
  assert.equal(airport.gates[0].id, "A01");
  assert.equal(airport.gates[0].x, -24.75);
  assert.equal(airport.runwayZ, -49);
  assert.equal(createBaggage(airport, 5).create().loaders.length, 2);
  assert.match(placementProblem(withUpgrades({}, {placements: move({}, placements, "A01", {x: -19.95})})), /between gates/);
});

test("paid amenities require clear floor space and restore their capacity", () => {
  const expanded = move({}, {}, "wall-west", {x: -46.95});
  const placements = {...expanded, "retail-kiosk": {x: -44.55, z: 10}};
  const restored = readPlacements({}, placements);
  assert.equal(JSON.stringify(restored), JSON.stringify(placements));
  const layout = withUpgrades({}, {placements: restored});
  assert.equal(placementProblem(layout), "");
  assert.equal(createPassengerFlow(createAirport(layout)).create().cafe.filter(spot => spot.access).length, 2);
  const kiosk = placements["retail-kiosk"];
  assert.match(placementProblem(withUpgrades({}, {placements: {...placements, "extra-restrooms": {x: kiosk.x + 1.2, z: kiosk.z + 1.5}}})),
    /space between/);
});

test("moving an individual stall updates its entrance while leaving its neighbours in place", () => {
  const first = "concourse-restrooms-stall-1";
  const original = createAirport(withUpgrades({})).terminalPaths.restroomStalls;
  const placements = move({}, {}, first, {z: 12});
  assert.equal(placementProblem(withUpgrades({}, {placements})), "");
  const airport = createAirport(withUpgrades({}, {placements: readPlacements({}, placements)}));
  const moved = airport.terminalPaths.restroomStalls;
  assert.equal(moved[0].id, first);
  assert.equal(moved[0].entryPath.at(-1)[2], 12);
  assert.equal(moved[0].entryPath[0][2], 12.7);
  assert.deepEqual(moved.slice(1), original.slice(1));
  assert.equal(createPassengerFlow(airport).create().restrooms[0].id, first);
  const models = airport.terminalScene().filter(({stationId}) => stationId?.startsWith("concourse-restrooms-stall-"));
  assert.equal(models.length, 4);
  assert.ok(models.some(({stationId, z}) => stationId === first && z === 12));

  const blocked = move({}, {}, first, {x: original[1].position[0], z: 11.5});
  assert.match(placementProblem(withUpgrades({}, {placements: blocked})), /space between restroom stall/);
});

test("removals survive reload and the last required facility cannot be removed", () => {
  const removed = move({}, {}, "check-in-2", {removed: true});
  removed["tree-road-2"] = {x: -33, z: 30.9, removed: true};
  const restored = withUpgrades({}, {placements: readPlacements({}, removed)});
  assert.equal(restored.checkIn.banks.length, 1);
  assert.equal(restored.landscape.some(({id}) => id === "tree-road-2"), false);
  const attemptsToRemoveLast = move({}, removed, "check-in-1", {removed: true});
  assert.match(placementProblem(withUpgrades({}, {placements: attemptsToRemoveLast})), /at least one/);
});

test("gate layouts and rotated carousels update the passenger and baggage models", () => {
  let placements = move({}, {}, "A02", {seating: "compact"});
  placements = move({}, placements, "carousel-1", {turn: 2});
  const restored = withUpgrades({}, {placements: readPlacements({}, placements)});
  const airport = createAirport(restored);
  assert.equal(airport.terminalPaths.loungeSeats(0).length, 12);
  const belt = airport.baggageClaim.carousels[0];
  assert.ok(belt.feed[0][0] < belt.left);
  assert.equal(airport.terminalScene().find(({stationId}) => stationId === belt.id).angle, Math.PI);
});

test("walls can enclose empty space but must keep occupied space reachable", () => {
  const placements = {
    "partition-1": {x: -34, z: 22, endX: -32, endZ: 22},
    "partition-2": {x: -32, z: 22, endX: -32, endZ: 23},
    "partition-3": {x: -32, z: 23, endX: -34, endZ: 23}
  };
  const restored = withUpgrades({}, {placements: readPlacements({}, placements)});
  assert.equal(restored.drawnWalls.length, 3);
  assert.equal(createAirport(restored).terminalPaths.drawnWalls.length, 3);
  placements["partition-4"] = {x: -34, z: 23, endX: -34, endZ: 22};
  assert.equal(placementProblem(withUpgrades({}, {placements})), "");
  // Enclose the original arrivals room without touching any equipment.
  const barrier = {"partition-5": {x: 12.75, z: 16, endX: 12.75, endZ: 19}};
  assert.match(placementProblem(withUpgrades({}, {placements: barrier})), /leave an opening/i);
});

test("independent taxiway and runway link positions survive saves", () => {
  let placements = move({}, {}, "taxiway", {z: -25.2});
  placements = move({}, placements, "taxi-link-west", {x: -41.4});
  placements = move({}, placements, "taxi-link-east", {x: 42.6});
  const restored = withUpgrades({}, {placements: readPlacements({}, placements)});
  const airport = createAirport(restored);
  assert.deepEqual([airport.taxiwayZ, airport.westLinkX, airport.eastLinkX], [-25.2, -41.4, 42.6]);
  assert.equal(airport.terminalScene().filter(({stationId}) => stationId?.startsWith("taxi-link-")).length, 2);
});

test("compact and open gates release usable floor while keeping aircraft clearance", () => {
  const bench = {"extra-seating-1": {x: 8.25, z: 12}};
  assert.match(placementProblem(withUpgrades({}, {placements: bench})), /boarding lounge/);
  for (const [seating, width, seats] of [["compact", 13.7, 12], ["open", 8.6, 0]]) {
    const placements = move({}, bench, "A02", {seating});
    const restored = readPlacements({}, placements);
    assert.ok(restored);
    const layout = withUpgrades({}, {placements: restored});
    const gate = planningItems(layout).find(item => item.id === "A02");
    assert.ok(Math.abs(gate.width - width) < 1e-8);
    assert.equal(gate.stand.width, 21.4);
    const airport = createAirport(layout);
    const {left, right} = airport.gates[1].lounge;
    const queue = createPassengerFlow(airport).create().boarding[1];
    assert.equal(queue.spots.seats.length, seats);
    assert.ok(queue.spots.standing.length > 0);
    for (const spot of [...queue.spots.seats, ...queue.spots.standing]) {
      assert.ok(spot.position[0] >= left && spot.position[0] <= right);
      assert.ok(spot.aisleX >= left && spot.aisleX <= right);
    }
    assert.ok(queue.points.at(-1)[0] < right);
    const crowded = move({}, placements, "A01", {x: -20});
    assert.match(placementProblem(withUpgrades({}, {placements: crowded})), /aircraft clearance/);
  }
});

test("the café moves and rotates as one unit with its seats, label and access aisle", () => {
  const original = withUpgrades({});
  assert.equal(original.cafe.tables.length, 5);
  const blocked = move({}, {}, "cafe", {turn: 2});
  assert.match(placementProblem(withUpgrades({}, {placements: blocked})), /potted plant/);
  const moved = move({}, blocked, "cafe", {x: -21.4, seating: "compact"});
  const restored = readPlacements({}, moved);
  assert.ok(restored);
  const layout = withUpgrades({}, {placements: restored});
  assert.equal(layout.cafe.tables.length, 3);
  assert.ok(layout.cafe.width < original.cafe.width);
  const airport = createAirport(layout);
  assert.equal(airport.terminalScene().filter(model => model.stationId === "cafe").length, 4);
  assert.equal(airport.terminalPaths.cafeLabel[0], -21.4);
  const flow = createPassengerFlow(airport).create();
  assert.equal(flow.cafe.length, 6);
  for (const seat of flow.cafe) {
    assert.ok(Math.abs(seat.position[0] - layout.cafe.x) < layout.cafe.width / 2);
    assert.ok(Math.abs(seat.aisleZ - layout.cafe.z) <= layout.cafe.depth / 2 + 1e-8);
    assert.ok(seat.doorX < layout.cafe.x - layout.cafe.width / 2);
  }
  const removed = move({}, moved, "cafe", {removed: true});
  const empty = createAirport(withUpgrades({}, {placements: readPlacements({}, removed)}));
  assert.equal(empty.terminalPaths.cafeLabel, null);
  assert.equal(empty.terminalPaths.cafeSeats.length, 0);
});

test("the standard café retains customised and removed tables from old saves", () => {
  const saved = {"cafe-table-1": {x: -30.8, z: 24.25, turn: 1}, "cafe-table-4": {x: -20, z: 23.35, removed: true}};
  const placements = readPlacements({}, saved);
  assert.ok(placements);
  const layout = withUpgrades({}, {placements});
  assert.equal(layout.cafe.tables.length, 4);
  assert.equal(layout.cafe.tables[0].turn, 1);
  const moved = move({}, placements, "cafe", {x: -25.6});
  const next = withUpgrades({}, {placements: readPlacements({}, moved)});
  assert.ok(Math.abs(next.cafe.tables[0].x + 31.4) < 1e-8);
});

test("an old counter overlap is flagged for editing without erasing the saved airport", () => {
  const saved = {"plant-new-1": {x: -29.2, z: 20}, "check-in-1": {x: 2.85, z: 21.25}};
  const placements = readPlacements({}, saved);
  assert.equal(JSON.stringify(placements), JSON.stringify(saved));
  assert.match(placementProblem(withUpgrades({}, {placements})), /café counter/);
  const cleared = move({}, placements, "plant-new-1", {x: -23, z: 26.5});
  assert.equal(placementProblem(withUpgrades({}, {placements: cleared})), "");
});

function gateOnWall(turn) {
  const removed = {x: 0, z: 0, removed: true};
  const placements = {cafe: removed, "wall-west": {x: -48, z: 18}, "wall-east": {x: 40, z: 18},
    "wall-lobby-3": removed, "lobby-bench": removed};
  const {terminal, baggageClaim} = withUpgrades({}, {placements});
  placements.A01 = airportLayouts.gatePosition(terminal, baggageClaim.outerX, turn, turn % 2 ? 18.545 : -25);
  return placements;
}

test("all four exterior walls take the same gate block, with its door on the wall and its stand outside", () => {
  const reference = createAirport(withUpgrades({}));
  function landmarks(airport) {
    const gate = airport.gates[0];
    const paths = airport.terminalPaths;
    return [...paths.bridgePath(gate), ...paths.boardingPath(gate), ...paths.arrivalPath(gate),
      ...paths.loungeSeats(gate).map(spot => spot.position), ...airport.luggageToAircraft(0).slice(1)];
  }
  const points = landmarks(reference);
  for (const turn of [0, 1, 2, 3]) {
    const placements = gateOnWall(turn);
    const saved = readPlacements({}, placements);
    assert.ok(saved, placementProblem(withUpgrades({}, {placements})));
    const layout = withUpgrades({}, {placements: saved});
    const airport = createAirport(layout);
    const gate = airport.gates[0];
    const item = planningItems(layout).find(item => item.id === "A01");
    const edge = [layout.terminal.back, layout.terminal.left, layout.terminal.front, layout.baggageClaim.outerX][turn];
    const axis = turn % 2 ? "x" : "z";
    const inward = turn < 2 ? 1 : -1;
    assert.equal(airportLayouts.nearestGateEdge(layout, gate.desk), turn);
    assert.ok(Math.abs((gate.desk[axis] - edge) * inward - 1.1) < 1e-8);
    assert.ok((gate[axis] - edge) * inward < -12);
    assert.equal(item.axis, turn % 2 ? "z" : "x");
    assert.equal(turn % 2 ? item.depth : item.width, 18.9);
    const rotated = landmarks(airport);
    assert.ok(Math.abs(rotated[0][turn % 2 ? 0 : 2] - edge) < 1e-8);
    assert.equal(rotated.length, points.length);
    points.forEach(([x, y, z], i) => {
      const [dx, dz] = airportLayouts.rotateOffset(x - reference.gates[0].x, z - reference.gates[0].z, turn);
      assert.ok(Math.hypot(rotated[i][0] - gate.x - dx, rotated[i][2] - gate.z - dz) < 1e-8);
      assert.equal(rotated[i][1], y);
    });
    if (turn) assert.equal(gate.taxiPath.at(-1)[1], airport.taxiwayZ);
  }
});

test("rear gates outside the runway links get a paved connection to the main taxiway", () => {
  const initial = withUpgrades({});
  assert.ok(initial.gates.every(gate => !gate.taxiPath.length));
  assert.equal(initial.airfield.taxiway.width, 99);

  const upgrades = {gate: "east-concourse"};
  const layouts = [
    {x: -60.2, expanded: {"wall-west": {x: -70.35, z: 18}}},
    {x: 52, expanded: {"wall-east": {x: 68.25, z: 18}, "wall-lobby-3": {x: 0, z: 0, removed: true}}},
  ];
  for (const {x, expanded} of layouts) {
    const wall = airportLayouts.perimeterWall(withUpgrades({}, {placements: expanded}), "wall-back");
    const A03 = {...airportLayouts.gateAtEdge(wall, x), standalone: true};
    const placements = readPlacements(upgrades, {...expanded, A03});
    assert.ok(placements);
    const layout = withUpgrades(upgrades, {placements});
    const gate = layout.gates.find(gate => gate.id === "A03");
    const {taxiwayZ, westLinkX, eastLinkX} = layout.airfield;
    assert.ok(gate.x < westLinkX || gate.x > eastLinkX);
    assert.equal(gate.taxiPath.length, 2);
    assert.equal(gate.taxiPath.at(-1)[0], gate.x);
    assert.equal(gate.taxiPath.at(-1)[1], taxiwayZ);

    const paved = createAirport(layout).gateConnections().find(object => object.stationId === "taxiway").mesh.data;
    const xs = paved.filter((_, index) => index % 9 === 0);
    const item = planningItems(layout).find(item => item.id === "taxiway");
    assert.equal(Math.min(...xs), item.x + item.offsetX - item.width / 2);
    assert.equal(Math.max(...xs), item.x + item.offsetX + item.width / 2);
    assert.ok(Math.min(...xs) < Math.min(gate.x, westLinkX));
    assert.ok(Math.max(...xs) > Math.max(gate.x, eastLinkX));
  }
});

test("gates follow resized walls and respect existing entrances, roads and neighbouring aircraft", () => {
  const west = gateOnWall(1);
  const extended = withUpgrades({}, {placements: {...west, "wall-west": {x: -52, z: 18}}});
  assert.ok(Math.abs(extended.gates[0].desk.x + 50.9) < 1e-8);
  const front = gateOnWall(2);
  const problem = changes => placementProblem(withUpgrades({}, {placements: {...front, ...changes}}));
  assert.equal(problem({}), "");
  assert.match(problem({road: {x: 0, z: 36.2}}), /access road/);
  assert.match(problem({A01: {...front.A01, x: 0}}), /entrance/);
  assert.match(problem({A01: {...front.A01, x: 20}}), /arrivals exit/);
  assert.match(problem({A02: {...front.A01, x: -26}}), /aircraft clearance/);
  const legacy = readPlacements({}, {A01: {turn: 1, x: -25, z: -4.75}, "check-in-1": {x: 3.38, z: 21.48}});
  assert.equal(legacy.A01.turn, 0);
  assert.equal(legacy["check-in-1"].x, 3.38);
});

test("arrivals and checked baggage reach the carousel from every gate orientation", () => {
  for (const turn of [0, 1, 2, 3]) {
    const airport = createAirport(withUpgrades({}, {placements: gateOnWall(turn)}));
    const passengers = createPassengerFlow(airport), flow = passengers.create();
    const baggage = createBaggage(airport, 5), animation = baggage.create();
    const flight = {manifest: [], stage: "deplaning", gate: 0, passengers: 0, incomingPassengers: 6, carousel: null};
    const bags = baggage.arrived(animation, flight);
    passengers.startDeplaning(flight, 0, bags);
    for (let tick = 1; tick <= 1500; tick++) {
      baggage.advance(animation, tick / 10, .1);
      passengers.advance([flight], flow, tick / 10, .1, () => {}, () => { flight.stage = "parked"; });
    }
    assert.ok([...bags.values()].every(bag => bag.claimed), "bags at turn " + turn);
    assert.equal(flow.arrivals.length, 0);
    assert.equal(animation.trip, null);
  }
});

test("desks, screening lanes and boarding queues work end to end in all four orientations", () => {
  for (const turn of [0, 1, 2, 3]) {
    const placements = {
      ...gateOnWall(turn),
      "security-1": {x: [-6.75, -10.35, -7.35, -5.55][turn], z: [20.7, 23.725, 28.145, 23.725][turn], turn},
      "security-2": {x: -.75, z: 20.7},
      "check-in-2": {x: [7.05, 7.05, 8.85, 11.25][turn], z: [21.25, 23.685, 26.95, 23.685][turn], turn}
    };
    if (turn === 2) placements["wall-front"] = {x: 0, z: 32.91};
    const saved = readPlacements({}, placements);
    assert.ok(saved, placementProblem(withUpgrades({}, {placements})));
    const layout = withUpgrades({}, {placements: saved});
    const airport = createAirport(layout);
    const models = airport.terminalScene();
    for (const id of ["check-in-2", "security-1", "A01"]) {
      const item = planningItems(layout).find(item => item.id === id);
      assert.equal(item.turn, turn);
      assert.equal(item.rotations, 4);
      assert.ok(models.some(model => model.stationId === id && model.angle === turn * Math.PI / 2));
      if (id !== "A01") assert.equal(item.width > item.depth, Boolean(turn % 2));
    }

    const passengers = createPassengerFlow(airport);
    const flow = passengers.create();
    for (const bank of [...flow.checkIn, ...flow.security]) {
      bank.status = ["check-in-2", "security-1"].includes(bank.id) ? "open" : "closed";
    }
    const flight = {manifest: passengers.manifest(12, 0, 4), gate: 0, stage: "boarding", departure: 300};
    let checkedIn = 0, screened = false;
    const desk = placements["check-in-2"];
    const onCheckedIn = (person, z, x) => {
      checkedIn++;
      const [bagX, , bagZ] = airport.luggageFromDesk(x, z)[0];
      const [dx, dz] = airportLayouts.rotateOffset(-.22, 0, turn);
      assert.equal(bagX, desk.x + dx);
      assert.equal(bagZ, desk.z + dz);
    };
    for (let tick = 1; tick <= 1200 && flight.manifest.some(person => person.zone !== "boarded"); tick++) {
      passengers.advance([flight], flow, tick / 10, .1, () => {}, () => {}, onCheckedIn);
      const person = flight.manifest.find(p => p.securityBag && p.route?.zone === "concourse");
      if (person && !screened) {
        assert.equal(person.securityBag.lane.turn, turn);
        const [x, , z] = person.route.points.at(-1);
        assert.equal(x, layout.security.banks[0].exitX);
        const lane = layout.security.banks[0];
        const exit = airportLayouts.screeningExit(lane.x, layout.security).at(-1);
        assert.equal(z, airportLayouts.stationPoint(lane, ...exit)[1]);
        screened = true;
      }
    }
    assert.equal(checkedIn, flight.manifest.length);
    assert.ok(screened);
    assert.equal(flow.screenedWalk.passengers, flight.manifest.length);
    assert.ok(flight.manifest.every(person => person.zone === "boarded"));
  }
});

test("sideways queues reserve the whole aisle and follow a moved screening wall", () => {
  const lane = {"security-1": {x: -10.35, z: 23.725, turn: 1}};
  assert.match(placementProblem(withUpgrades({}, {placements: lane})), /walking aisle between/);
  const placements = {...lane, "security-2": {x: -.75, z: 20.7}, "check-in-2": {x: 7.05, z: 23.685, turn: 1}};
  const blocked = {...placements, "plant-new-1": {x: -11.95, z: 21.7}};
  assert.match(placementProblem(withUpgrades({}, {placements: blocked})), /queues clear/);
  const shifted = move({}, placements, "wall-screening", {z: 20.2});
  assert.ok(readPlacements({}, shifted));
  for (const id of ["check-in-2", "security-1"]) {
    assert.equal(shifted[id].turn, 1);
    assert.ok(Math.abs(shifted[id].z - placements[id].z + .5) < 1e-8);
  }
});

test("a scanner beyond the original checkpoint does not reserve an aisle back to it", () => {
  const placements = {
    A02: {x: 0, z: -4.75, seating: "open"},
    "security-1": {x: 4, z: 15.95, turn: 1},
    "plant-new-1": {x: 2.4, z: 19.3}
  };
  const layout = withUpgrades({}, {placements});
  assert.equal(placementProblem(layout, {draft: true}), "");
  // The plant is clear, but the old screen still has an unguarded opening.
  assert.match(placementProblem(layout), /without screening/);
  assert.ok(readPlacements({}, placements));
});

test("quarter-turned cafés keep their tables and have an aisle back to the concourse", () => {
  for (const turn of [1, 3]) {
    const standard = {cafe: {x: -25, z: 28.65, turn}};
    assert.match(placementProblem(withUpgrades({}, {placements: standard})), /compact café/);
    for (const placements of [
      {...standard, "wall-front": {x: 0, z: 39.41}},
      {cafe: {x: -25, z: 23.45, turn, seating: "compact"}}
    ]) {
      const saved = readPlacements({}, placements);
      assert.ok(saved);
      const layout = withUpgrades({}, {placements: saved});
      const unit = planningItems(layout).find(item => item.id === "cafe");
      assert.equal(unit.depth, layout.cafe.width);
      assert.equal(unit.width, layout.cafe.depth);
      const seats = createAirport(layout).terminalPaths.cafeSeats;
      assert.equal(seats.length, placements.cafe.seating === "compact" ? 6 : 10);
      for (const spot of seats) {
        assert.equal(spot.access[0][2], spot.position[2]);
        assert.equal(spot.access.at(-1)[2], 17.7);
      }
    }
  }
});

test("rotated claim equipment, restroom doors and drawn walls retain their geometry", () => {
  for (const turn of [1, 3]) {
    const placements = {
      "carousel-1": {x: 15.35, z: turn === 1 ? 20.3 : 19.3, turn},
      "claim-seats-1-1": {removed: true, x: 19, z: 24.35},
      "claim-seats-2-1": {x: 23.25, z: 21.5, turn},
      "wall-west": {x: -46.95, z: 0},
      "extra-restrooms": {x: -42, z: 12, turn},
      A02: {x: 0, z: -4.75, seating: "open"},
      "concourse-restrooms-stall-1": {x: 6, z: 13, turn},
      "partition-1": {x: -34, z: 22, endX: -32, endZ: 22}
    };
    const changed = move({}, placements, "partition-1", {turn: 1});
    const saved = readPlacements({}, changed);
    assert.ok(saved, placementProblem(withUpgrades({}, {placements: changed})));
    const layout = withUpgrades({}, {placements: saved});
    assert.equal(layout.drawnWalls[0].x, layout.drawnWalls[0].endX);
    assert.equal(Math.abs(layout.drawnWalls[0].z - layout.drawnWalls[0].endZ), 2);
    const airport = createAirport(layout);
    const belt = airport.baggageClaim.carousels[0];
    assert.equal(belt.loop[0][0], belt.loop[9][0] + (turn === 1 ? -1.1 : 1.1));
    assert.ok(Math.abs(belt.loop[0][2] - belt.loop[9][2]) > 6);
    assert.equal(belt.feed.at(-1)[2], belt.loop[0][2]);
    assert.equal(belt.waitingSpots[0].pickup[2], belt.waitingSpots[0].position[2]);
    const seats = airport.baggageClaim.claimSeats;
    assert.equal(seats[0].position[0], seats.at(-1).position[0]);
    for (const stall of airport.terminalPaths.restroomStalls.filter(stall => placements[stall.id] || stall.id.startsWith("extra-"))) {
      assert.equal(stall.exitAngle, turn * Math.PI / 2);
      assert.equal(stall.entryPath.at(-1)[2], stall.position[2]);
      assert.equal(Math.sign(stall.entryPath.at(-1)[0] - stall.position[0]), turn === 1 ? 1 : -1);
    }
  }
});

test("a redrawn checkpoint uses both endpoints and leaves desks and scanners in place", () => {
  const original = withUpgrades({});
  const position = {x: -13, z: 15.5, endX: -13, endZ: 18.5};
  const saved = readPlacements({}, move({}, {}, "wall-screening", position));
  assert.ok(saved);
  const layout = withUpgrades({}, {placements: saved});
  const wall = planningItems(layout).find(item => item.id === "wall-screening");
  assert.equal(wall.start.x, position.x);
  assert.equal(wall.end.z, position.endZ);
  assert.equal(wall.depth, 3);
  assert.deepEqual(layout.security.banks, original.security.banks);
  assert.deepEqual(layout.checkIn.banks, original.checkIn.banks);
  const map = airportLayouts.walkingMap(layout);
  const route = map.route(map.point(-14, 17), map.point(-12, 17));
  assert.ok(route.length > 1);
  assert.ok(route.some(([, , z]) => z < 15.5 || z > 18.5));
  const cleared = {...saved, "wall-screening": {...saved["wall-screening"], removed: true}};
  const restored = withUpgrades({}, {placements: readPlacements({}, cleared)});
  assert.equal(restored.solidWalls.some(item => item.id === "wall-screening"), false);
});

test("arrivals collect bags from a carousel in the former café and use the exit", () => {
  const placements = {cafe: {x: -25, z: 22.9, removed: true}, "carousel-1": {x: -31, z: 22.7}};
  const saved = readPlacements({}, placements);
  assert.ok(saved);
  const airport = createAirport(withUpgrades({}, {placements: saved}));
  const passengers = createPassengerFlow(airport);
  const flow = passengers.create();
  const arrival = {manifest: [], stage: "deplaning", gate: 1, passengers: 0, incomingPassengers: 4, carousel: "carousel-1"};
  const bags = Array.from({length: 4}, () => ({flight: arrival}));
  passengers.startDeplaning(arrival, 0, new Map(bags.map((bag, index) => [index, bag])));
  for (let tick = 1; tick <= 900; tick++) {
    for (const {person} of flow.arrivals) {
      if (!person.arrivalBag || !person.spot?.pickup) continue;
      const [x, , z] = person.spot.pickup;
      assert.ok(x < -20);
      person.arrivalBag.claimPose = {x, z};
    }
    passengers.advance([arrival], flow, tick / 10, .1, () => {}, () => { arrival.stage = "done"; });
  }
  assert.ok(bags.every(bag => bag.claimed));
  assert.equal(flow.arrivals.length, 0);
  assert.ok(airport.baggageClaim.label[0] < -20);
});

function clearInterior() {
  const empty = {};
  for (const item of planningItems(withUpgrades({}))) {
    if (item.hidden || item.ground || ["wall", "accessDoor"].includes(item.type)) continue;
    empty[item.id] = {x: item.x, z: item.z, removed: true};
  }
  return empty;
}

test("a draft can be emptied and rebuilt without starter rooms, desks or lanes", () => {
  const empty = clearInterior();
  const cleared = withUpgrades({}, {placements: empty});
  assert.equal(placementProblem(cleared, {draft: true}), "");
  assert.match(placementProblem(cleared), /at least one/);
  assert.doesNotThrow(() => createAirport(cleared).terminalScene());
  const placements = {...empty,
    "unit-checkIn-1": {x: -25, z: 18}, "unit-security-1": {x: -18, z: 17},
    "unit-carousel-1": {x: 1, z: 21}, "unit-checkIn-2": {x: -12, z: 10},
    "unit-seating-1": {x: 18, z: 20}, "unit-stall-1": {x: 19, z: 26},
    "unit-shop-1": {x: 12.5, z: 12}, "unit-cafe-1": {x: 12, z: 23}
  };
  const saved = readPlacements({}, placements);
  assert.ok(saved, placementProblem(withUpgrades({}, {placements})));
  const layout = withUpgrades({}, {placements: saved});
  assert.equal(layout.interiorWalls.length, 0);
  assert.equal(placementProblem(layout, {draft: true}), "");
  assert.match(placementProblem(layout), /without screening/);
  assert.equal(layout.checkIn.banks.length, 2);
  assert.equal(layout.security.banks[0].z, 17);
  const {equipment} = airportLayouts;
  assert.equal(constructionCost(plan({}, empty), plan({}, saved)),
    2 * equipment.checkIn.price + equipment.security.price + equipment.carousel.price + equipment.seating.price +
    equipment.stall.price + equipment.shop.price + equipment.cafe.price);
  const passengers = createPassengerFlow(createAirport(layout));
  const flow = passengers.create();
  const flight = {manifest: passengers.manifest(12, 0, 4), gate: 0, stage: "boarding", boardingAt: 0};
  for (let i = 1; i <= 1200; i++) passengers.advance([flight], flow, i / 10, .1, () => {});
  assert.ok(flight.manifest.every(person => person.zone === "boarded"));
  const conflict = {...placements, "unit-shop-2": {x: -25, z: 19}};
  assert.match(placementProblem(withUpgrades({}, {placements: conflict})), /queues clear/);
  const expanded = {...placements, "wall-east": {x: 36, z: 18}, A03: {x: 25, z: -4.75, standalone: true}};
  const upgrades = {gate: "east-concourse"};
  const gateSave = readPlacements(upgrades, expanded);
  assert.ok(gateSave, placementProblem(withUpgrades(upgrades, {placements: expanded})));
  const extraGate = withUpgrades(upgrades, {placements: gateSave});
  assert.equal(extraGate.gates.length, 3);
  assert.equal(extraGate.baggageClaim.outerX, 36);
  assert.equal(extraGate.interiorWalls.length, 0);
});

test("pulling the back wall moves the apron, runway, links and baggage transfer together", () => {
  const saved = {runway: {x: 0, z: -49}, taxiway: {x: 0, z: -25.2}, "taxi-link-west": {x: -41.4, z: -37.1}};
  const original = plan({}, saved);
  const placements = move({}, saved, "wall-back", {z: -1.82});
  const restored = readPlacements({}, placements);
  assert.ok(restored);
  const expanded = plan({}, restored);
  const {airfield, assets, gates, checkIn} = expanded.layout;
  assert.equal(airfield.runwayZ, -59);
  assert.equal(airfield.taxiwayZ, -35.2);
  assert.equal(airfield.westLinkX, -41.4);
  assert.equal(restored["taxi-link-west"].z, -47.1);
  assert.equal(gates[0].z, original.layout.gates[0].z - 10);
  assert.equal(assets.tower.z, original.layout.assets.tower.z - 10);
  assert.equal(checkIn.transfer[2], original.layout.checkIn.transfer[2] - 10);
  assert.equal(constructionCost(original, expanded), 138600);
  assert.equal(saved.runway.z, -49);
  const airport = createAirport(expanded.layout);
  assert.equal(airport.luggageFromDesk(3.45).at(-1)[2], checkIn.transfer[2]);
  assert.equal(airport.gates[0].z, -14.75);
  assert.equal(placementProblem(expanded.layout), "");
});

test("pulling the front wall preserves custom kerb and parking offsets without charging twice", () => {
  const saved = {road: {x: 3, z: 40.2}, parking: {x: -20, z: 53}};
  const placements = move({}, saved, "wall-front", {z: 41.91});
  const expanded = plan({}, placements);
  assert.equal(placementProblem(expanded.layout), "");
  assert.equal(expanded.layout.assets.road.z, 53.2);
  assert.equal(expanded.layout.assets.parking.z, 66);
  assert.equal(expanded.layout.assets.road.x, 3);
  assert.equal(expanded.layout.airfield.runwayZ, -46);
  assert.equal(constructionCost(plan({}, saved), expanded), 13 * 63 * 220);
  const independent = move({}, placements, "road", {z: 54.2});
  assert.equal(constructionCost(expanded, plan({}, independent)), 5000);
  const restored = move({}, readPlacements({}, placements), "wall-front", {z: 28.91});
  assert.deepEqual({...restored.road}, saved.road);
  assert.deepEqual({...restored.parking}, saved.parking);
});

test("security separation checks real paths, permits edits and preserves existing layouts", () => {
  const original = withUpgrades({});
  assert.equal(placementProblem(original), "");
  for (const id of ["wall-screening", "wall-security-west", "wall-claim-2"]) {
    const wall = original.interiorWalls.find(item => item.id === id);
    const placements = {[id]: {...wall, removed: true}};
    const draft = withUpgrades({}, {placements});
    assert.equal(placementProblem(draft, {draft: true}), "");
    let route;
    assert.match(placementProblem(draft, {onBypass: path => route = path}), /A01 without screening/);
    assert.equal(route[0][2], draft.terminal.front);
    assert.ok(route.length >= 2);
    assert.ok(readPlacements({}, placements)[id].removed);
  }
  const fixed = {"wall-screening": {x: -13.1, z: 20.7, removed: true},
    "partition-1": {x: -13, z: 20.5, endX: 12.5, endZ: 20.5}};
  assert.equal(placementProblem(withUpgrades({}, {placements: fixed})), "");
  const gap = {...fixed, "partition-1": {...fixed["partition-1"], endX: 11.5}};
  assert.match(placementProblem(withUpgrades({}, {placements: gap})), /without screening/);
});

test("a custom checkpoint can use multiple lanes or a side wall and must lead toward the gates", () => {
  const placements = {...clearInterior(),
    "unit-checkIn-1": {x: 2.5, z: 20.7}, "unit-carousel-1": {x: 15, z: 19.5},
    "unit-security-1": {x: -3, z: 19.5}, "unit-security-2": {x: -7, z: 19.5},
    "partition-1": {x: -13, z: 19.5, endX: 12, endZ: 19.5},
    "partition-2": {x: 12, z: 19.5, endX: 12, endZ: 28.91},
    "partition-3": {x: -13, z: 19.5, endX: -13, endZ: 28.91}
  };
  assert.equal(placementProblem(withUpgrades({}, {placements})), "");
  const expanded = move({}, placements, "wall-front", {z: 32.91});
  assert.equal(expanded["partition-2"].endZ, 32.91);
  assert.equal(expanded["partition-3"].endZ, 32.91);
  assert.equal(placements["partition-2"].endZ, 28.91);
  assert.equal(placementProblem(withUpgrades({}, {placements: expanded})), "");
  assert.equal(constructionCost(plan({}, placements), plan({}, expanded)), 4 * 63 * 220 + 8 * 180);
  delete placements["unit-security-2"];
  placements["unit-security-1"] = {x: -13, z: 24, turn: 1};
  assert.equal(placementProblem(withUpgrades({}, {placements})), "");
  placements["unit-security-1"].turn = 3;
  assert.match(placementProblem(withUpgrades({}, {placements})), /Face a screening lane/);
  placements["unit-security-1"].turn = 1;
  // A small part of the public doorway is now on the gate side, beyond all spawn points.
  placements["partition-1"].endX = 8;
  placements["partition-2"].x = placements["partition-2"].endX = 8;
  let path;
  assert.match(placementProblem(withUpgrades({}, {placements}), {onBypass: route => path = route}), /without screening/);
  assert.ok(path[0][0] > 8);
});

test("rooms reuse shared walls, charge only new work and save the floor and walkable doorway", () => {
  const base = plan({}, {"wall-west": {x: -50, z: 18}});
  const a = {x: -49, z: 15}, b = {x: -40, z: 21};
  const room = plan({}, airportLayouts.drawRoom(base.layout, a, b).placements);
  const adjacent = plan({}, airportLayouts.drawRoom(room.layout, b, {x: -49, z: 25}).placements);
  assert.equal(adjacent.layout.drawnWalls.length, 7);
  const inside = [-44, .78, 18], outside = [-39, .78, 18];
  assert.equal(airportLayouts.walkingMap(room.layout).route(inside, outside).length, 0);
  const door = airportLayouts.nearestDoor(room.layout, {x: -40.1, z: 18});
  const finished = plan({}, {...airportLayouts.drawRoom(room.layout, b, a, "oak").placements, "door-1": door});
  assert.equal(placementProblem(finished.layout), "");
  assert.equal(airportLayouts.walkingMap(finished.layout).route(inside, outside).length, 1);
  assert.equal(constructionCost(base, finished), 180 * 30 + 900 + 55 * 54);
  const restored = plan({}, readPlacements({}, finished.placements));
  assert.equal(restored.layout.floors[0].material, "oak");
  assert.equal(restored.layout.doors[0].wallId, door.wallId);
  assert.equal(constructionCost(finished, restored), 0);
  assert.ok(createAirport(restored.layout).terminalScene().some(m => m.stationId === "door-1"));
  const wall = planningItems(restored.layout).find(item => item.id === door.wallId);
  const moved = movePlacement(restored.layout, wall, {x: -41, z: 15, endX: -41, endZ: 21});
  assert.equal(plan({}, moved).layout.doors[0].x, -41);
  assert.ok(!movePlacement(restored.layout, wall, {...moved[door.wallId], removed: true})["door-1"]);
});

test("a door through the checkpoint still requires screening", () => {
  const door = airportLayouts.nearestDoor(withUpgrades({}), {x: -11, z: 20.7});
  const layout = plan({}, {"door-1": door}).layout;
  assert.equal(placementProblem(layout, {draft: true}), "");
  assert.match(placementProblem(layout), /without screening/);
});

test("enclosed seating needs a reachable doorway before applying", () => {
  const base = plan({}, {"wall-west": {x: -50, z: 18}, "unit-seating-1": {x: -45, z: 18}});
  const room = plan({}, airportLayouts.drawRoom(base.layout, {x: -49, z: 15}, {x: -40, z: 21}).placements);
  assert.equal(placementProblem(room.layout, {draft: true}), "");
  assert.match(placementProblem(room.layout), /reach shared bench/);
  const door = airportLayouts.nearestDoor(room.layout, {x: -44, z: 21});
  const repaired = plan({}, {...room.placements, "door-1": door});
  assert.equal(placementProblem(repaired.layout), "");
});

test("catalogue furniture persists, rotates and supplies usable seats, stalls and shop stops", () => {
  const base = plan({}, {"wall-west": {x: -60, z: 18}});
  const types = ["chair", "basin", "dryer", "wideStall", "books", "gifts", "sign", "wcSign", "planter", "sculpture", "bin"];
  const placements = {...base.placements};
  for (const [i, type] of types.entries()) {
    placements["unit-" + type + "-1"] = {x: -57 + 5 * (i % 4), z: 12 + 6 * Math.floor(i / 4), turn: i % 4};
  }
  placements["unit-chair-1"] = {x: -39, z: 15, turn: 1};
  const built = plan({}, placements);
  assert.equal(placementProblem(built.layout), "");
  assert.equal(constructionCost(base, built), types.reduce((sum, type) => sum + airportLayouts.equipment[type].price, 0));
  const restored = plan({}, readPlacements({}, placements));
  const airport = createAirport(restored.layout);
  const models = airport.terminalScene();
  const items = planningItems(restored.layout);
  for (const type of types) {
    const id = "unit-" + type + "-1";
    assert.equal(items.find(i => i.id === id)?.turn, placements[id].turn, type);
    assert.ok(models.some(m => m.stationId === id && m.mesh.data.length), type);
  }
  const flow = createPassengerFlow(airport).create();
  assert.equal(flow.restrooms.length, base.layout.restroomStalls.length + 1);
  assert.equal(flow.cafe.length, base.layout.cafeTables.length * 2 + 4);
  const chair = flow.sharedSeats.find(s => s.id === "unit-chair-1");
  assert.equal(chair.angle, Math.PI / 2);
  assert.ok(flow.boarding[0].spots.chairs.includes(chair));
  assert.ok(airport.terminalPaths.walkingMap.route(chair.access[0], chair.position).length);
  const conflict = plan({}, {...placements, "unit-basin-2": {x: -39, z: 15}});
  assert.match(placementProblem(conflict.layout), /space between/);
});

test("larger shops and restaurants save their footprints and serve reachable screened passengers", () => {
  const expansion = {"wall-west": {x: -72, z: 18}};
  const placements = {...expansion,
    "retail-kiosk": {x: -64.2, z: 22.4, walkIn: true},
    "unit-books-1": {x: -52.2, z: 12.5, walkIn: true},
    "unit-gifts-1": {x: -43.8, z: 12.5, walkIn: true},
    "unit-restaurant-1": {x: -63.6, z: 14, turn: 1}
  };
  const restored = readPlacements({}, placements);
  assert.ok(restored, placementProblem(withUpgrades({}, {placements})));
  assert.deepEqual(JSON.parse(JSON.stringify(restored)), placements);
  const built = plan({}, restored);
  assert.equal(placementProblem(built.layout), "");
  assert.equal(constructionCost(plan({}, expansion), built), 7500 + 7000 + 5000 + 13000);
  const venues = [...built.layout.shops, ...built.layout.restaurants];
  const airport = createAirport(built.layout);
  const models = airport.terminalScene();
  for (const unit of venues) {
    const item = planningItems(built.layout).find(({id}) => unit.id === id);
    assert.ok(item.width * item.depth > 3.6 * 2.85);
    assert.equal(item.width, unit.turn % 2 ? unit.depth : unit.width);
    assert.ok(models.some(({stationId, mesh}) => stationId === unit.id && mesh.data.length > 1000));
    const spots = airport.terminalPaths.cafeSeats.filter(spot => spot.venueId === unit.id);
    assert.equal(spots.length, unit.type === "restaurant" ? 8 : 2);
    assert.ok(spots.every(spot => spot.airside && spot.airsideGates.includes(0) && spot.access.length));
  }

  const passengers = createPassengerFlow(airport);
  const flow = passengers.create();
  flow.cafe = flow.cafe.filter(spot => spot.venueId === "unit-restaurant-1");
  const person = passengers.manifest(1, 0, 0)[0];
  person.zone = "concourse";
  person.position = [-59.6, airport.floor, 14];
  const flight = {manifest: [person], gate: 0, stage: "parked", boardingAt: 240};
  for (let tick = 1; tick <= 210; tick++) passengers.advance([flight], flow, tick / 10, .1, () => {});
  assert.equal(person.spot?.venueId, "unit-restaurant-1");
  assert.equal(person.zone, "cafe");
  assert.ok(person.seated);
  const restaurant = passengers.concessionReport(flow, 21, 3.4).venues.find(({id}) => id === "unit-restaurant-1");
  assert.equal(restaurant.visits, 1);
  assert.equal(restaurant.purchases, 1);
  assert.ok(restaurant.sales > restaurant.costs);
  flight.stage = "boarding";
  for (let tick = 211; tick <= 2400; tick++) passengers.advance([flight], flow, tick / 10, .1, () => {});
  assert.equal(person.zone, "boarded");
  assert.ok(flow.cafe.every(spot => !spot.owner));
});

test("concession sales require a completed visit and are limited to one purchase per category", () => {
  const airport = createAirport(withUpgrades({}, {placements: {
    "wall-west": {x: -72, z: 18},
    "retail-kiosk": {x: -64.2, z: 22.4, walkIn: true},
    "unit-books-1": {x: -52.2, z: 12.5, walkIn: true}
  }}));
  const passengers = createPassengerFlow(airport);
  const flow = passengers.create();
  const person = passengers.manifest(1, 0, 0)[0];
  const flight = {manifest: [person], gate: 0, stage: "parked", boardingAt: 600};
  const advance = now => passengers.advance([flight], flow, now, .1, () => {});
  const report = (id, now) => passengers.concessionReport(flow, now, 3.4).venues.find(row => row.id === id);
  function enter(id, now) {
    if (person.spot) person.spot.owner = null;
    const spot = flow.cafe.find(seat => seat.venueId === id && seat.airside);
    assert.ok(spot, id);
    spot.owner = person;
    Object.assign(person, {zone: "concourse", spot, position: spot.position,
      route: {points: [spot.position], index: 0, zone: "cafe"}, cafeUntil: 500, cafeAt: 900});
    advance(now);
  }
  enter("retail-kiosk", 1);
  assert.equal(report("retail-kiosk", 1).visits, 1);
  assert.equal(report("retail-kiosk", 1).purchases, 0);
  advance(7);
  advance(8);
  assert.equal(report("retail-kiosk", 8).purchases, 1);
  enter("unit-books-1", 12);
  advance(19);
  assert.equal(report("unit-books-1", 19).visits, 1);
  assert.equal(report("unit-books-1", 19).purchases, 0);
  enter("cafe", 20);
  flight.stage = "boarding";
  advance(21);
  advance(26);
  assert.equal(report("cafe", 26).visits, 1);
  assert.equal(report("cafe", 26).purchases, 0);
  assert.equal(passengers.concessionReport(flow, 26, 3.4).sales, report("retail-kiosk", 26).sales);
});

test("passengers waiting to join a boarding line stay in the queue when a shop is available", () => {
  const placements = {...airportLayouts.newGamePlacements(), "unit-shop-1": {x: -24, z: 20, walkIn: true}};
  const airport = createAirport(withUpgrades({}, {placements}));
  const passengers = createPassengerFlow(airport);
  const flow = passengers.create();
  const [person] = passengers.manifest(1, 0, 0);
  const flight = {manifest: [person], gate: 0, stage: "parked", boardingAt: 600};
  const queue = flow.boarding[0];
  const shop = flow.cafe.find(spot => spot.venueId === "unit-shop-1" && spot.airsideGates.includes(0));
  assert.ok(shop);
  Object.assign(person, {zone: "gate", position: queue.points[1], restroomAt: Infinity});
  queue.approaching.push({person, offset: queue.offsets[1]});

  passengers.advance([flight], flow, 1, .1, () => {});
  assert.equal(person.zone, "gateQueue");
  assert.equal(person.cafeUntil, undefined);
  assert.equal(queue.line[0].person, person);

  // A saved passenger whose shop route was overwritten releases the reservation and keeps boarding.
  Object.assign(person, {spot: shop, cafeUntil: 20});
  shop.owner = person;
  passengers.advance([flight], flow, 2, .1, () => {});
  assert.equal(person.zone, "gateQueue");
  assert.equal(person.cafeUntil, undefined);
  assert.equal(shop.owner, null);
});

test("seating, visible sculptures, and restroom access affect the amenity report through passenger use", () => {
  const layout = withUpgrades({}, {placements: {
    "unit-chair-1": {x: -35, z: 17.5}, "unit-sculpture-1": {x: -32, z: 17.5}
  }});
  assert.equal(placementProblem(layout), "");
  const airport = createAirport({...layout, landscape: []});
  const passengers = createPassengerFlow(airport), flow = passengers.create();
  const seat = flow.sharedSeats.find(spot => spot.id === "unit-chair-1");
  const person = passengers.manifest(1, 0, 0)[0];
  const flight = {id: "QA100", stage: "scheduled", gate: null, manifest: [person]};
  const restrooms = flow.restrooms;
  flow.restrooms = [];
  Object.assign(person, {zone: "sharedSeats", seated: true, position: seat.position, spot: seat, restroomAt: 0, cafeAt: Infinity});
  seat.owner = person;
  for (const now of [1, 3, 9, 10]) passengers.advance([flight], flow, now, .1, () => {});
  const waiting = passengers.amenityReport(flow);
  assert.equal(waiting.seating, 1);
  assert.equal(waiting.decor, 1);
  assert.equal(waiting.restroomRequests, 1);
  assert.equal(waiting.restroomGuests, 0);
  assert.ok(waiting.points > 0);

  const stall = restrooms[0];
  Object.assign(person, {zone: "restroom", position: stall.position,
    restroomVisit: {stall, leaveAt: 12, exit: stall.entryPath.slice().reverse()}});
  passengers.advance([flight], flow, 12, .1, () => {});
  const served = passengers.amenityReport(flow);
  assert.equal(served.restroomGuests, 1);
  assert.equal(served.restroomRequests, 1);
});

test("restaurant sizes match the café and preserve already-placed restaurants", () => {
  const id = "unit-restaurant-1";
  const expansion = {"wall-west": {x: -72, z: 18}};
  const base = plan({}, expansion);
  const legacy = {...expansion, [id]: {x: -59, z: 14}};
  const original = plan({}, readPlacements({}, legacy));
  assert.equal(original.layout.restaurants[0].width, 10.2);
  assert.equal(original.layout.restaurants[0].depth, 7.2);
  for (const [seating, seats, price] of [["standard", 16, 19500], ["compact", 8, 13000]]) {
    const placed = move({}, legacy, id, {seating});
    const loaded = plan({}, readPlacements({}, placed));
    assert.equal(placementProblem(loaded.layout), "");
    const {width, depth} = airportLayouts.cafeLayouts[seating];
    assert.equal(loaded.layout.restaurants[0].width, width);
    assert.equal(loaded.layout.restaurants[0].depth, depth);
    assert.equal(constructionCost(base, loaded), price);
    assert.equal(constructionCost(original, loaded), 0);
    const airport = createAirport(loaded.layout);
    assert.equal(airport.terminalPaths.cafeSeats.filter(spot => spot.venueId === id && spot.airside).length, seats);
    assert.ok(airport.terminalScene().some(object => object.stationId === id));
  }
  const compact = plan({}, move({}, legacy, id, {seating: "compact"}));
  const standard = plan({}, move({}, compact.placements, id, {seating: "standard"}));
  assert.equal(constructionCost(compact, standard), 6500);
  const snug = move({}, legacy, id, {x: -66.45, seating: "compact"});
  assert.equal(placementProblem(plan({}, snug).layout), "");
  const tooWide = move({}, snug, id, {seating: "standard"});
  assert.match(placementProblem(plan({}, tooWide).layout), /inside the terminal/);
});

test("the same layout preserves indoor and outdoor placements alongside older grounds edits", () => {
  const previous = {
    runway: {x: 0, z: -48}, taxiway: {x: 0, z: -24.2}, "taxi-link-west": {x: -42, z: -36.1},
    "taxi-link-east": {x: 42, z: -36.1}, tower: {x: -48, z: 4}, road: {x: 2, z: 37},
    parking: {x: -22, z: 51}, "tree-new-1": {x: -45, z: 49}
  };
  const loaded = plan({}, readPlacements({}, previous));
  assert.deepEqual(JSON.parse(JSON.stringify(loaded.placements)), previous);
  for (const id of Object.keys(previous)) assert.ok(planningItems(loaded.layout).some(i => i.id === id && i.ground), id);
  const mixed = plan({}, {...loaded.placements, "unit-chair-1": {x: -36, z: 17}, "light-new-1": {x: 6, z: 45}});
  assert.equal(placementProblem(mixed.layout), "");
  assert.equal(constructionCost(loaded, mixed), 2650);
  const reloaded = plan({}, readPlacements({}, mixed.placements));
  assert.equal(reloaded.layout.airfield.runwayZ, -48);
  const items = planningItems(reloaded.layout);
  assert.ok(items.some(i => i.id === "light-new-1" && i.ground));
  assert.ok(items.some(i => i.id === "unit-chair-1" && !i.ground));
});

test("airfield quarter turns preserve paved runway links and the connection to the terminal apron", () => {
  const base = plan({}, {});
  let placements = base.placements;
  for (const turn of [1, 2, 3, 0]) {
    placements = airportLayouts.rotateAirfield(plan({}, placements).layout);
    const rotated = plan({}, readPlacements({}, placements));
    assert.equal(placementProblem(rotated.layout), "");
    const {airfield} = rotated.layout;
    assert.equal(airfield.turn, turn);
    const airport = createAirport(rotated.layout);
    assert.equal(airport.runwayName, turn % 2 ? "18 / 36" : "09 / 27");
    const objects = airport.terminalScene();
    for (const item of planningItems(rotated.layout).filter(item => item.local)) {
      assert.equal(item.rotations, 4);
      assert.ok(objects.some(object => object.stationId === item.id && object.mesh.data.length), item.id);
    }
    assert.equal(constructionCost(base, rotated), turn ? 18000 : 0);
    if (turn % 2) {
      const runway = planningItems(rotated.layout).find(item => item.id === "runway");
      assert.equal(runway.depth, 102);
      assert.equal(airport.holdingPosition.x, airfield.apronJoint[0]);
      assert.equal(airport.airfieldPose(42, airfield.runwayZ, Math.PI / 2).x, runway.x);
      const link = planningItems(rotated.layout).find(item => item.id === "taxi-link-west");
      const moved = plan({}, move({}, placements, link.id, {z: link.z + (turn === 1 ? -2 : 2)}));
      assert.equal(moved.layout.airfield.westLinkX, -43);
      assert.equal(placementProblem(moved.layout), "");
    }
  }
});

test("runway and taxiway moves in both axes keep all links and apron joins paved", () => {
  const starter = plan({}, {"taxi-link-west": {x: -41.4, z: -34.6}});
  const worldMove = (layout, id, x, z) => move({}, layout.placements, id, airportLayouts.airfieldPoint(layout.airfield, x, z));
  for (const turn of [0, 1, 2, 3]) {
    const base = plan({}, {...starter.placements, runway: {x: 0, z: -46, turn}});
    const relocatedRunway = plan({}, worldMove(base.layout, "runway", 60, -70));
    const placements = worldMove(relocatedRunway.layout, "taxiway", -42, -37);
    const restored = plan({}, readPlacements({}, placements));
    assert.equal(placementProblem(restored.layout), "");
    const {airfield, gates} = restored.layout;
    assert.deepEqual([airfield.runwayX, airfield.runwayZ, airfield.taxiwayX, airfield.taxiwayZ], [60, -70, -42, -37]);
    assert.ok(Math.abs(airfield.westLinkX - 18.6) < 1e-8);
    assert.equal(airfield.eastLinkX, 105);
    assert.equal(restored.placements["taxi-link-west"].x, -41.4);
    assert.equal(constructionCost(base, relocatedRunway), 18000);
    assert.equal(constructionCost(relocatedRunway, restored), 9000);

    const airport = createAirport(restored.layout);
    const paved = airport.gateConnections().find(object => object.stationId === "taxiway").mesh.data;
    const longitudinalAxis = turn % 2 ? "z" : "x";
    const along = paved.filter((_, index) => index % 9 === (longitudinalAxis === "z" ? 2 : 0));
    const left = Math.min(...along), right = Math.max(...along);
    const joins = [airport.holdingPosition, ...[airfield.westLinkX, airfield.eastLinkX].map(x =>
      airportLayouts.airfieldPoint(airfield, x, airfield.taxiwayZ))];
    if (turn % 2) joins.push({x: airfield.apronJoint[0], z: airfield.apronJoint[1]});
    else joins.push(...gates);
    for (const join of joins) assert.ok(join[longitudinalAxis] > left && join[longitudinalAxis] < right);

    const tooClose = plan({}, worldMove(restored.layout, "runway", 60, -49));
    assert.match(placementProblem(tooClose.layout), /room for the links/);
  }
});

test("legacy taxiway footprint centres do not become longitudinal moves", () => {
  const saved = {taxiway: {x: -11.5, z: -25.2}};
  const layout = plan({}, readPlacements({}, saved)).layout;
  assert.equal(layout.airfield.taxiwayX, 0);
  assert.equal(layout.airfield.taxiwayZ, saved.taxiway.z);
});

test("a quarter-turned access road saves its orientation and sends traffic along the new axis", () => {
  const base = plan({}, {});
  const blocked = plan({}, move({}, {}, "road", {turn: 1}));
  assert.match(placementProblem(blocked.layout), /road clear of the terminal/);
  const placements = move({}, {}, "road", {x: 59, turn: 1});
  const roadside = plan({}, readPlacements({}, placements));
  assert.equal(placementProblem(roadside.layout), "");
  const road = planningItems(roadside.layout).find(item => item.type === "road");
  assert.equal(road.turn, 1);
  assert.equal(road.depth, 104);
  assert.equal(constructionCost(base, roadside), 5000);
  const scene = createAirport(roadside.layout).scene();
  assert.ok(scene.traffic.every(({dx, dz, z}) => dx === 0 && Math.abs(dz) === 1 && z === road.z));
  const light = planningItems(roadside.layout).find(item => item.id === "light-road-1");
  const rotatedLight = plan({}, move({}, placements, light.id, {turn: (light.turn + 1) % 4}));
  assert.equal(placementProblem(rotatedLight.layout), "");
});

test("partition handles extend to a junction, preserve the door, and reject trimming through it", () => {
  const saved = {
    "wall-west": {x: -50, z: 18},
    "partition-1": {x: -48, z: 17, endX: -43, endZ: 17},
    "partition-2": {x: -40.2, z: 16, endX: -40.2, endZ: 19}
  };
  const base = plan({}, saved);
  const door = airportLayouts.nearestDoor(base.layout, {x: -45.5, z: 17});
  const initial = plan({}, {...saved, "door-1": door});
  const wall = planningItems(initial.layout).find(item => item.id === "partition-1");
  const resize = target => airportLayouts.resizePartition(initial.layout, wall, "end", target);
  const extended = plan({}, resize(-40.15).placements);
  assert.equal(extended.placements[wall.id].endX, -40.2);
  assert.equal(extended.layout.doors[0].x, door.x);
  assert.equal(constructionCost(initial, extended), 504);
  assert.equal(placementProblem(extended.layout), "");
  assert.ok(readPlacements({}, extended.placements));
  assert.match(resize(-45.2).issue, /door centre/);
  assert.equal(initial.placements[wall.id].endX, -43);
});

test("shifting a room wall stretches connected segments and leaves unrelated walls in place", () => {
  const expanded = plan({}, {"wall-west": {x: -50, z: 18}});
  const room = airportLayouts.drawRoom(expanded.layout, {x: -48, z: 15}, {x: -42, z: 21}).placements;
  const initial = plan({}, {...room, "partition-5": {x: -45, z: 15, endX: -45, endZ: 12}});
  const wall = planningItems(initial.layout).find(item => item.id === "partition-1");
  const shifted = plan({}, airportLayouts.resizePartition(initial.layout, wall, "center", 14).placements);
  assert.equal(shifted.placements["partition-1"].z, 14);
  assert.equal(shifted.placements["partition-2"], initial.placements["partition-2"]);
  assert.equal(shifted.placements["partition-3"].z, 14);
  assert.equal(shifted.placements["partition-4"].z, 14);
  assert.equal(shifted.placements["partition-5"].z, 14);
  assert.equal(constructionCost(initial, shifted), 360);
  assert.equal(placementProblem(shifted.layout), "");
});

test("sliding the starter screening wall moves its lanes and keeps their openings", () => {
  const base = plan({}, {}).layout;
  const wall = planningItems(base).find(item => item.id === "wall-screening");
  const z = wall.z - .5;
  const shift = airportLayouts.resizePartition(base, wall, "center", z);
  const layout = plan({}, readPlacements({}, shift.placements)).layout;
  assert.equal(placementProblem(layout), "");
  const sections = layout.solidWalls.filter(wall => wall.id === "wall-screening");
  for (const bank of layout.security.banks) {
    const original = base.security.banks.find(lane => lane.id === bank.id);
    assert.equal(bank.x, original.x);
    assert.equal(bank.z, z);
    const portal = bank.x + layout.security.portalOffsetX;
    assert.ok(!sections.some(section => section.x <= portal && portal <= section.endX));
  }
  assert.equal(layout.checkIn.banks[0].z, base.checkIn.banks[0].z);

  const redraw = movePlacement(base, wall, {x: -13, z: 20, endX: -4.75, endZ: 20});
  assert.equal(redraw["security-1"].z, 20);
  assert.equal(redraw["security-2"], undefined);
});

test("moving a drawn checkpoint carries the lane through its span", () => {
  const placements = {...clearInterior(),
    "partition-1": {x: -32, z: 17, endX: -32, endZ: 23},
    "unit-security-1": {x: -32, z: 20.5, turn: 1},
    "unit-security-2": {x: -32, z: 26.5, turn: 1},
  };
  const base = plan({}, placements).layout;
  const findWall = layout => planningItems(layout).find(item => item.id === "partition-1");
  const wall = findWall(base);
  const shortened = airportLayouts.resizePartition(base, wall, "start", 18);
  assert.equal(shortened.placements["unit-security-1"], placements["unit-security-1"]);

  const shifted = airportLayouts.resizePartition(base, wall, "center", -31.5);
  assert.equal(shifted.placements["unit-security-1"].x, -31.5);
  assert.equal(shifted.placements["unit-security-1"].z, 20.5);
  assert.equal(shifted.placements["unit-security-2"], placements["unit-security-2"]);

  const rotated = move({}, shifted.placements, wall.id, {turn: 1});
  const {x, z, turn} = rotated["unit-security-1"];
  assert.equal(x, -31);
  assert.equal(z, 20);
  assert.equal(turn, 2);
  assert.equal(rotated["unit-security-2"], placements["unit-security-2"]);

  const withoutEquipment = movePlacement(base, wall, {x: -31.5, z: wall.z, turn: 0}, {attachmentIds: new Set()});
  assert.equal(withoutEquipment["unit-security-1"], placements["unit-security-1"]);
});

test("shortening the starter screening wall creates a bypass that can be closed by resizing again", () => {
  const initial = plan({}, {});
  const findWall = layout => planningItems(layout).find(item => item.id === "wall-screening");
  const wall = findWall(initial.layout);
  const shorter = plan({}, airportLayouts.resizePartition(initial.layout, wall, "start", -11.6).placements);
  assert.equal(placementProblem(shorter.layout, {draft: true}), "");
  assert.match(placementProblem(shorter.layout), /without screening/);
  const repaired = plan({}, airportLayouts.resizePartition(shorter.layout, findWall(shorter.layout), "start", -13.08).placements);
  assert.equal(repaired.placements[wall.id].x, -13.1);
  assert.equal(placementProblem(repaired.layout), "");
  assert.equal(constructionCost(initial, repaired), 0);
});

test("connected wings leave a walkable opening without making the outdoor notch walkable", () => {
  const applied = plan({}, {});
  const first = {"wing-1": {parent: "wall-east", from: 8.5, to: 27.5, depth: 23}};
  const placements = {...first, "wing-2": {parent: "wing-1-back", from: 27, to: 48, depth: 12}};
  const expanded = plan({}, placements);
  const {layout} = expanded;
  assert.equal(placementProblem(layout), "");
  assert.equal(layout.airfield.runwayZ, applied.layout.airfield.runwayZ);
  assert.equal(layout.assets.road.z, applied.layout.assets.road.z);
  assert.equal(constructionCost(applied, expanded), (19 * 23 + 21 * 12) * 220);
  const east = layout.exterior.find(edge => edge.id === "wall-east");
  assert.equal(east.spans.some(([a, b]) => a < 15 && b > 15), false);
  const walk = airportLayouts.walkingMap(layout);
  const a = walk.point(12, 11), b = walk.point(39, -1);
  assert.equal(walk.open(walk.point(23, 1)), false);
  assert.equal(airportLayouts.segmentOnFloor(layout.footprint, a, b), false);
  const route = [a, ...walk.route(a, b)];
  assert.ok(route.length > 2);
  assert.deepEqual(route.at(-1), b);
  assert.ok(route.slice(1).every((next, i) => airportLayouts.segmentOnFloor(layout.footprint, route[i], next)));
  assert.ok(readPlacements({}, placements)["wing-2"]);
  const wall = planningItems(layout).find(item => item.id === "wing-1-east");
  const resized = plan({}, movePlacement(layout, wall, {x: wall.x + 1, z: wall.z}));
  assert.equal(resized.placements["wing-1"].depth, 24);
  assert.equal(constructionCost(expanded, resized), 19 * 220);
  const outdoors = plan({}, {...placements, "unit-chair-1": {x: 22, z: 1}});
  assert.match(placementProblem(outdoors.layout, {draft: true}), /inside the terminal/);
});

test("wing gates connect to the apron and shift the airfield only when they need room", () => {
  const placements = {"wing-1": {parent: "wall-east", from: 8.5, to: 27.5, depth: 23},
    "wing-2": {parent: "wing-1-back", from: 27, to: 48, depth: 12}};
  const empty = plan({}, placements);
  const edge = empty.layout.exterior.find(wall => wall.id === "wing-2-back");
  placements.A02 = {...airportLayouts.gateAtEdge(edge, 37.5), seating: "compact"};
  const layout = plan({}, readPlacements({}, placements)).layout;
  assert.equal(placementProblem(layout), "");
  assert.ok(layout.airfield.runwayZ < empty.layout.airfield.runwayZ);
  assert.equal(layout.assets.road.z, empty.layout.assets.road.z);
  assert.ok(Math.abs((layout.airfield.taxiwayZ - layout.airfield.runwayZ) - 22.8) < 1e-8);
  const airport = createAirport(layout);
  assert.equal(airport.gates.find(gate => gate.id === "A02").edgeId, edge.id);
  assert.ok(airport.terminalScene().some(object => object.stationId === edge.id));
  const apronGate = airport.gates.find(gate => gate.id === "A02");
  const bridgeEntrance = airport.terminalPaths.bridgePath(apronGate)[0];
  assert.ok(Math.abs(bridgeEntrance[2] - edge.fixed) < 1e-8);
  const passengers = createPassengerFlow(airport), flow = passengers.create();
  const baggage = createBaggage(airport, 5), animation = baggage.create();
  const flight = {manifest: [], stage: "deplaning", gate: 1, passengers: 0, incomingPassengers: 6, carousel: null};
  const bags = baggage.arrived(animation, flight);
  passengers.startDeplaning(flight, 0, bags);
  for (let tick = 1; tick <= 1500; tick++) {
    baggage.advance(animation, tick / 10, .1);
    passengers.advance([flight], flow, tick / 10, .1, () => {}, () => { flight.stage = "parked"; });
  }
  assert.ok([...bags.values()].every(bag => bag.claimed));
  assert.equal(flow.arrivals.length, 0);
});

test("a wing keeps the entrance clear and closes off a security bypass before apply", () => {
  const initial = plan({}, {});
  const frontWing = {parent: "wall-front", from: -36, to: -20, depth: 13};
  const front = plan({}, {"wing-1": frontWing});
  assert.equal(placementProblem(front.layout), "");
  assert.ok(front.layout.assets.road.z > initial.layout.assets.road.z);
  assert.ok(front.layout.assets.parking.z > initial.layout.assets.parking.z);
  assert.equal(front.layout.airfield.runwayZ, initial.layout.airfield.runwayZ);
  const entrance = plan({}, {"wing-1": {...frontWing, from: -12, to: 2}});
  assert.match(placementProblem(entrance.layout, {draft: true}), /Leave the main entrance/);

  const screening = {...clearInterior(), "unit-checkIn-1": {x: 2.5, z: 23.2},
    "unit-carousel-1": {x: 15, z: 24}, "unit-security-1": {x: -3, z: 19.5},
    "partition-1": {x: initial.layout.terminal.left, z: 19.5, endX: initial.layout.baggageClaim.outerX, endZ: 19.5}};
  assert.equal(placementProblem(plan({}, screening).layout), "");
  const bypass = {...screening, "wing-1": {parent: "wall-west", from: 16, to: 24, depth: 10}};
  assert.match(placementProblem(plan({}, bypass).layout), /without screening/);
  bypass["partition-1"] = {...bypass["partition-1"], x: initial.layout.terminal.left - 10};
  assert.equal(placementProblem(plan({}, bypass).layout), "");
});

test("passengers use a relocated wing entrance and side exit after saving the layout", () => {
  const base = withUpgrades({});
  const placements = {"wing-1": {parent: "wall-front", from: -4, to: 5, depth: 6},
    "arrivals-exit": airportLayouts.accessDoorAtEdge(base.exterior.find(edge => edge.id === "wall-east"), 22)};
  const wing = withUpgrades({}, {placements});
  placements["terminal-entrance"] = airportLayouts.accessDoorAtEdge(wing.exterior.find(edge => edge.id === "wing-1-front"), 0);
  const saved = readPlacements({}, placements);
  assert.ok(saved);
  const layout = withUpgrades({}, {placements: saved});
  assert.equal(placementProblem(layout), "");
  const enlarged = move({}, saved, "wing-1-front", {z: 37.91});
  assert.equal(withUpgrades({}, {placements: enlarged}).accessDoors[0].z, 37.91);
  const airport = createAirport(layout);
  const [entrance, exit] = layout.accessDoors;
  const models = airport.terminalScene();
  for (const door of [entrance, exit]) {
    assert.ok(models.some(model => model.stationId === door.id && model.x === door.x && model.z === door.z));
  }
  const passengers = createPassengerFlow(airport), flow = passengers.create();
  const departure = {manifest: passengers.manifest(8, 0, 4), gate: 0, stage: "boarding", departure: 300};
  const arrival = {manifest: [], gate: 1, stage: "deplaning", passengers: 0, incomingPassengers: 4, carousel: null};
  passengers.startDeplaning(arrival, 0);
  let entered = false, exited = false;
  for (let tick = 1; tick <= 1200; tick++) {
    passengers.advance([departure, arrival], flow, tick / 10, .1, () => {}, () => { arrival.stage = "parked"; });
    entered ||= departure.manifest.some(person => person.position?.[2] > entrance.z && person.position[1] === airport.floor);
    exited ||= flow.arrivals.some(({person}) => person.position[0] > exit.x && person.position[1] === airport.floor);
  }
  assert.ok(entered && exited);
  assert.ok(departure.manifest.every(person => person.zone === "boarded"));
  assert.equal(flow.arrivals.length, 0);
});

test("moving access doors cannot strand passengers or open a route around screening", () => {
  const base = withUpgrades({});
  const at = (edgeId, along) => airportLayouts.accessDoorAtEdge(base.exterior.find(edge => edge.id === edgeId), along);
  const doors = {"terminal-entrance": at("wall-front", -2), "arrivals-exit": at("wall-east", 22)};
  const layout = placements => withUpgrades({}, {placements});
  const wall = (x, z, endX, endZ) => ({x, z, endX, endZ});
  const trappedExit = layout({...doors, "partition-1": wall(23.7, 20, 23.7, 24),
    "partition-2": wall(23.7, 20, base.baggageClaim.outerX, 20), "partition-3": wall(23.7, 24, base.baggageClaim.outerX, 24)});
  assert.equal(placementProblem(trappedExit, {draft: true}), "");
  assert.match(placementProblem(trappedExit), /reach the arrivals exit/);

  const wing = {...doors, "wing-1": {parent: "wall-front", from: -4, to: 5, depth: 6}};
  wing["terminal-entrance"] = airportLayouts.accessDoorAtEdge(layout(wing).exterior.find(edge => edge.id === "wing-1-front"), 0);
  assert.match(placementProblem(layout({...wing, "partition-1": wall(-4, 31, 5, 31)})), /entrance to check-in/);
  assert.match(placementProblem(layout({...doors, "terminal-entrance": at("wall-west", 21)})), /without screening/);
});

test("entrance and exit widths survive moves, saves, and exterior wall resizing", () => {
  const base = withUpgrades({});
  const [entrance, exit] = base.accessDoors;
  const wider = move({}, {}, entrance.id, {edgeId: entrance.edgeId, width: 18.6});
  assert.equal(placementProblem(withUpgrades({}, {placements: wider})), "");
  const narrow = move({}, wider, entrance.id, {width: 3.6});
  const shifted = move({}, narrow, entrance.id, {...airportLayouts.accessDoorAtEdge(base.perimeter.find(wall => wall.id === "wall-front"), -2)});
  const resized = move({}, shifted, exit.id, {edgeId: exit.edgeId, width: 2.25});
  const expanded = move({}, resized, "wall-front", {z: 30.41});
  const saved = readPlacements({}, expanded);
  assert.ok(saved, placementProblem(withUpgrades({}, {placements: expanded})));
  const layout = withUpgrades({}, {placements: saved});
  assert.equal(layout.accessDoors[0].width, 3.6);
  assert.equal(layout.accessDoors[0].x, -2);
  assert.equal(layout.accessDoors[1].width, 2.25);
  for (const door of layout.accessDoors) assert.equal(door.z, 30.41);
  assert.match(placementProblem(withUpgrades({}, {placements: move({}, resized, exit.id, {width: 2.85})})), /arrivals exit clear/);
});

test("trees and streetlights keep their full model height on the terminal forecourt", () => {
  const layout = withUpgrades({}, {placements: {
    "tree-new-1": {x: -18, z: 30.5}, "light-new-1": {x: -14, z: 30.5}
  }});
  assert.equal(placementProblem(layout), "");
  const models = createAirport(layout).terminalScene();
  for (const id of ["tree-new-1", "light-new-1"]) {
    const model = models.find(candidate => candidate.stationId === id);
    assert.equal(model.y, layout.terminal.floor);
    assert.ok(model.mesh.data.some((value, index) => index % 9 === 1 && value > 2));
  }
});

test("loose tables serve a reachable café or supply ordinary seats near a gate", () => {
  const near = "unit-cafe-1", far = "unit-cafe-2";
  const placements = {"wall-west": {x: -45, z: 17}, [near]: {x: -37, z: 22, turn: 1}, [far]: {x: -40, z: 16, turn: 2}};
  function seats(changes = {}) {
    const layout = plan({}, {...placements, ...changes}).layout;
    assert.equal(placementProblem(layout), "");
    return createPassengerFlow(createAirport(layout)).create();
  }
  const flow = seats();
  assert.equal(flow.cafe.filter(seat => seat.tableId === near).length, 2);
  assert.equal(flow.cafe.some(seat => seat.tableId === far), false);
  const generalSeats = flow.sharedSeats.filter(seat => seat.tableId === far);
  assert.equal(generalSeats.length, 2);
  assert.ok(generalSeats.every(seat => flow.boarding[0].spots.chairs.includes(seat)));
  const separated = seats({"partition-1": {x: -35.25, z: 17, endX: -35.25, endZ: 28.91}});
  assert.equal(separated.cafe.some(seat => seat.tableId === near), false);
  assert.equal(separated.sharedSeats.filter(seat => seat.tableId === near).length, 2);
  const closed = seats({cafe: {x: -25, z: 22.9, removed: true}});
  assert.equal(closed.cafe.length, 0);
  assert.equal(closed.sharedSeats.filter(seat => seat.tableId === near || seat.tableId === far).length, 4);
});

test("flush exterior walls select, render and resize as one wall", () => {
  const initial = plan({}, {"wing-1": {parent: "wall-front", from: -37.5, to: -23, depth: 8}});
  const {layout} = initial;
  const wall = planningItems(layout).find(item => item.id === "wing-1-west");
  const {left, right} = airportLayouts.placementArea(wall, layout);
  const x = airportLayouts.snapWingCoordinate(wall.x - .6, wall.x, .6, left, right, [layout.terminal.left]);
  assert.equal(x, layout.terminal.left);
  const flush = plan({}, movePlacement(layout, wall, {x, z: wall.z}));
  assert.equal(placementProblem(flush.layout), "");
  const merged = airportLayouts.perimeterWall(flush.layout, "wing-1-west");
  assert.equal(merged.id, "wall-west");
  assert.equal(merged.spans.length, 1);
  assert.equal(merged.spans[0][0], layout.terminal.back);
  assert.equal(merged.spans[0][1], layout.terminal.front + 8);
  assert.ok(!planningItems(flush.layout).some(item => item.id === "wing-1-west"));
  const scene = createAirport(flush.layout).gateConnections(true);
  assert.ok(scene.some(model => model.stationId === "wall-west"));
  assert.ok(!scene.some(model => model.stationId === "wing-1-west"));

  const widened = plan({}, move({}, flush.placements, "wall-west", {x: x - .6}));
  assert.equal(placementProblem(widened.layout), "");
  const restored = plan({}, readPlacements({}, widened.placements));
  assert.equal(restored.layout.terminal.left, x - .6);
  assert.equal(restored.layout.wings[0].rect.left, x - .6);
  assert.equal(restored.layout.wings[0].rect.right, -23);
  assert.equal(airportLayouts.perimeterWall(restored.layout, "wing-1-west").id, "wall-west");

  const room = airportLayouts.wingFromRoom(flush.layout, {x: -33, z: 26.5}, {x: -44, z: 34.5});
  assert.equal(room.parent, "wing-1-west");
  assert.equal(placementProblem(plan({}, {...flush.placements, "wing-2": room}).layout), "");
  // Exact bounds also take precedence over the independent half-metre grid used when drawing a wing.
  assert.equal(airportLayouts.snapWingCoordinate(-37.91, 0, .5, x, -10), x);
});

test("a terminal extension can grow past the corner of its connecting wall", () => {
  const placements = {"wing-1": {parent: "wall-east", from: 12, to: 24, depth: 12}};
  const base = plan({}, placements);
  assert.equal(placementProblem(base.layout), "");
  const grown = plan({}, move({}, placements, "wing-1-front", {z: 33}));
  assert.equal(placementProblem(grown.layout), "");
  assert.equal(grown.layout.terminal.front, base.layout.terminal.front);
  assert.equal(grown.layout.wings[0].rect.front, 33);
  assert.ok(grown.layout.assets.road.z > base.layout.assets.road.z);
  assert.equal(readPlacements({}, grown.placements)["wing-1"].to, 33);

  const detached = plan({}, move({}, grown.placements, "wing-1-back", {z: 26}));
  assert.match(placementProblem(detached.layout), /at least 4 m.*connected/);
});

test("pulling the exposed attachment edge fills the corner beside the terminal", () => {
  const placements = {"wing-1": {parent: "wall-front", from: -47.95, to: -23, depth: 8}};
  const base = plan({}, placements);
  const {front, back, floor} = base.layout.terminal;
  const wall = planningItems(base.layout).find(item => item.id === "wing-1-back");
  const grown = plan({}, move({}, placements, wall.id, {z: front - .5}));
  assert.equal(placementProblem(grown.layout), "");
  assert.equal(JSON.stringify(grown.placements["wing-1"]), JSON.stringify(placements["wing-1"]));
  assert.equal(grown.layout.terminal.front, front);
  assert.equal(constructionCost(base, grown), 1100);
  assert.equal(airportLayouts.walkingMap(base.layout).open([-44, floor, front - .25]), false);
  assert.equal(airportLayouts.walkingMap(grown.layout).open([-44, floor, front - .25]), true);

  const nextWall = airportLayouts.resizedExteriorWall(grown.layout, wall, front - .5);
  const saved = readPlacements({}, grown.placements);
  assert.equal(plan({}, saved).layout.perimeter.find(edge => edge.id === nextWall.id).fixed, front - .5);
  const flush = plan({}, move({}, saved, nextWall.id, {z: back}));
  assert.equal(placementProblem(flush.layout), "");
  assert.equal(airportLayouts.resizedExteriorWall(flush.layout, nextWall, back).id, "wall-back");

  const restored = plan({}, move({}, saved, nextWall.id, {z: front}));
  assert.equal(JSON.stringify(restored.placements), JSON.stringify(placements));
  assert.equal(airportLayouts.resizedExteriorWall(restored.layout, nextWall, front).id, wall.id);
});

test("the front wall can expand beside a wing already at the construction boundary", () => {
  const {left, front} = plan({}, {}).layout.terminal;
  const placements = {
    "wing-1": {parent: "wall-front", from: -48, to: -16.95, depth: 62 - front},
    "wing-2": {parent: "wing-1-back", from: -48, to: left, depth: 8.5, wallResize: true},
  };
  const base = plan({}, placements);
  assert.equal(placementProblem(base.layout), "");
  const grown = plan({}, move({}, placements, "wall-front", {z: front + .5}));
  assert.equal(placementProblem(grown.layout), "");
  assert.equal(grown.layout.terminal.front, front + .5);
  assert.equal(JSON.stringify(grown.layout.wings.map(wing => wing.rect)),
    JSON.stringify(base.layout.wings.map(wing => wing.rect)));
  assert.equal(constructionCost(base, grown), 4620);
  assert.equal(grown.layout.assets.road.z, base.layout.assets.road.z);

  const saved = readPlacements({}, grown.placements);
  const flush = plan({}, move({}, saved, "wall-front", {z: 62}));
  assert.equal(placementProblem(flush.layout), "");
  const wall = airportLayouts.perimeterWall(flush.layout, "wall-front");
  assert.equal(wall, airportLayouts.perimeterWall(flush.layout, "wing-1-front"));
  assert.equal(wall.spans.length, 1);
  assert.equal(wall.spans[0][0], -48);
  assert.equal(wall.spans[0][1], flush.layout.baggageClaim.outerX);
});

test("gates can still use the front wall when their wing becomes part of that wall", () => {
  const placements = {"wing-1": {parent: "wall-front", from: -37, to: -12, depth: 8}};
  const edge = plan({}, placements).layout.exterior.find(wall => wall.id === "wing-1-front");
  placements.A01 = {...airportLayouts.gateAtEdge(edge, -25), seating: "compact"};
  assert.equal(placementProblem(plan({}, placements).layout, {draft: true}), "");

  const {layout} = plan({}, move({}, placements, "wall-front", {z: edge.fixed}));
  assert.equal(placementProblem(layout, {draft: true}), "");
  assert.equal(airportLayouts.gateWall(layout, layout.gates.find(gate => gate.id === "A01")).id, "wall-front");
});

test("floor tile seams line up across the terminal, a wing and its resized corner", () => {
  const {layout} = plan({}, {
    "wing-1": {parent: "wall-front", from: -48, to: -23, depth: 8},
    "wing-2": {parent: "wing-1-back", from: -48, to: -37.95, depth: 8.5, wallResize: true},
  });
  const seams = [];
  for (const {mesh: {data}} of createAirport(layout).terminalScene()) {
    // A flat rectangle contributes two triangles with six vertices of nine values each.
    for (let i = 0; i < data.length; i += 27) {
      if (![i + 1, i + 10, i + 19].every(y => data[y] === layout.terminal.floor + .013)) continue;
      seams.push({xs: [data[i], data[i + 9], data[i + 18]], zs: [data[i + 2], data[i + 11], data[i + 20]]});
    }
  }
  const onSeam = (x, z) => seams.some(({xs, zs}) =>
    x >= Math.min(...xs) && x <= Math.max(...xs) && z >= Math.min(...zs) && z <= Math.max(...zs));
  assert.ok(onSeam(-43.5, 28.7) && onSeam(-43.5, 29.2), "a seam continues across the wing's old back wall");
  assert.ok(onSeam(-38.2, 28.18) && onSeam(-37.7, 28.18), "a seam continues between the corner and concourse");
  assert.ok(!onSeam(-43.5, 17), "seams stop where there is no floor");
});

test("wall and room drawings create connected wings when they cross the shell", () => {
  const base = plan({}, {});
  const {layout} = base;
  const {wingFromRoom, wingFromWall} = airportLayouts;
  const inside = {x: 23, z: 11}, outside = {x: 43, z: 23};
  const room = wingFromRoom(layout, inside, outside);
  assert.equal(room.parent, "wall-east");
  assert.equal(room.from, 11);
  assert.equal(room.to, 23);
  assert.ok(Math.abs(room.depth - 17.95) < 1e-8);
  assert.deepEqual(wingFromRoom(layout, outside, inside), room);
  const built = plan({}, {"wing-1": room});
  assert.equal(placementProblem(built.layout), "");
  assert.equal(constructionCost(base, built), 47388);
  assert.equal(wingFromRoom(layout, inside, {x: 25, z: 14}), null);
  assert.equal(wingFromRoom(layout, {x: 27, z: 11}, outside), null);

  const from = {x: 21, z: 13}, to = {x: 34, z: 13};
  const wall = wingFromWall(layout, from, to, "x");
  assert.equal(wall.parent, "wall-east");
  assert.equal(wall.to - wall.from, 4);
  assert.deepEqual(wingFromWall(layout, to, from, "x"), wall);
  assert.equal(placementProblem(plan({}, {"wing-1": wall}).layout), "");
  assert.equal(wingFromWall(layout, from, {x: 24, z: 13}, "x"), null);
  assert.equal(wingFromWall(layout, {x: 26, z: 13}, to, "x"), null);
});

test("charging seats and modular grounds pieces retain their models, costs and usable footprints after saving", () => {
  const placements = {
    "unit-compactCharging-1": {x: 0, z: 16, turn: 2},
    "unit-paving-1": {x: 27, z: 30.5},
    "unit-paving-2": {x: 30, z: 30.5},
    "unit-canopy-1": {x: 27, z: 30.5},
    "unit-outdoorBench-1": {x: 27, z: 30.45}
  };
  const saved = readPlacements({}, placements);
  assert.ok(saved);
  assert.equal(saved["unit-compactCharging-1"].turn, 2);
  const layout = withUpgrades({}, {placements: saved});
  assert.equal(placementProblem(layout), "");
  assert.equal(constructionCost(plan({}, {}), plan({}, saved)), 11050);
  assert.equal(constructionCost(plan({}, saved), plan({}, {...saved, "unit-paving-2": {x: 33, z: 30.5}})), 0);

  const airport = createAirport(layout);
  const scene = airport.terminalScene();
  assert.ok(Object.keys(saved).every(id => scene.some(model => model.stationId === id && model.mesh.data.length)));
  const seats = airport.terminalPaths.sharedSeats.filter(spot => spot.id?.startsWith("unit-compactCharging-1-"));
  assert.equal(seats.length, 2);
  assert.ok(seats.every(spot => spot.airside && spot.seated && airport.terminalPaths.screenedWalkingMap.open(spot.position)));
  assert.match(placementProblem(withUpgrades({}, {placements: {...saved, "unit-paving-2": {x: 29, z: 30.5}}})), /pedestrian paving/);
  assert.match(placementProblem(withUpgrades({}, {placements: {"unit-outdoorBench-1": {x: 14.1, z: 29.9}}})), /arrivals exit/);
  assert.match(placementProblem(withUpgrades({}, {placements: {"unit-cartBay-1": {x: 0, z: layout.airfield.taxiwayZ}}})), /aircraft routes/);
});
