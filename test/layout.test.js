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
const {withUpgrades, planningItems, placementProblem, movePlacement, readPlacements,
  placementsForUpgrade, findAvailablePlacement, constructionCost} = airportLayouts;

function move(upgrades, placements, id, changes) {
  const layout = withUpgrades(upgrades, {placements});
  const item = planningItems(layout).find(item => item.id === id);
  assert.ok(item, id);
  return movePlacement(layout, item, {x: item.x, z: item.z, ...changes});
}

function plan(upgrades, placements) {
  return {upgrades, placements, layout: withUpgrades(upgrades, {placements})};
}

test("saved desks from the first planner keep their exact world positions", () => {
  const saved = {"check-in-1": {x: 3.38, z: 21.48}, "security-1": {x: -9.15, z: 20.7}};
  const restored = readPlacements({}, saved);
  assert.equal(JSON.stringify(restored), JSON.stringify(saved));
  const layout = withUpgrades({}, {placements: restored});
  assert.equal(layout.checkIn.banks[0].deskZ, 21.48);
  assert.equal(layout.security.banks[0].x, -9.15);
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

test("a custom carousel follows the baggage claim relocation when the concourse expands", () => {
  const placements = move({}, {}, "carousel-1", {x: 15.95});
  const upgrades = {gate: "east-concourse", carousel: "near-exit"};
  const migrated = placementsForUpgrade(upgrades, placements, "gate");
  const layout = withUpgrades(upgrades, {placements: migrated});
  assert.equal(placementProblem(layout), "");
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

  const upgrades = {checkIn: "middle"};
  const withDesk = plan(upgrades, placementsForUpgrade(upgrades, placements, "checkIn"));
  assert.equal(constructionCost(expanded, withDesk), 110000);
  const freeMove = plan({}, move({}, {}, "check-in-1", {x: 2.85}));
  assert.equal(constructionCost(applied, freeMove), 0);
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
  const placements = findAvailablePlacement({}, expanded, "retail-kiosk");
  assert.ok(placements);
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

test("drawn walls can meet at corners and must leave a way through", () => {
  const placements = {
    "partition-1": {x: -34, z: 22, endX: -32, endZ: 22},
    "partition-2": {x: -32, z: 22, endX: -32, endZ: 23},
    "partition-3": {x: -32, z: 23, endX: -34, endZ: 23}
  };
  const restored = withUpgrades({}, {placements: readPlacements({}, placements)});
  assert.equal(restored.drawnWalls.length, 3);
  assert.equal(createAirport(restored).terminalPaths.drawnWalls.length, 3);
  placements["partition-4"] = {x: -34, z: 23, endX: -34, endZ: 22};
  assert.match(placementProblem(withUpgrades({}, {placements})), /leave an opening/i);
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
