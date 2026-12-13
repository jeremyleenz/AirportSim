"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const scripts = ["renderer.js", "layout.js", "airport.js"];
const source = scripts.map(file => fs.readFileSync(path.join(__dirname, "..", file), "utf8")).join("\n");
const {world, airportLayouts, createAirport} = vm.runInNewContext(source + "\n;({world, airportLayouts, createAirport})");

test("camera turns preserve the zoom and centre and align rendering with map picking", () => {
  let frame;
  const context = {
    createImageData: (width, height) => ({width, height, data: new Uint8ClampedArray(width * height * 4)}),
    putImageData: image => { frame = image; }
  };
  const canvas = {clientWidth: 320, clientHeight: 180, getContext: type => type === "2d" ? context : null};
  const renderer = world.createRenderer(canvas);
  const {view} = renderer;
  Object.assign(view, {zoom: 2, x: 30, y: -16});
  const mesh = new world.Mesh().box(0, 0, 0, 3, 2, 2, "#ffffff");
  const station = {mesh, stationId: "desk", x: -4, z: 7};
  const aircraft = {mesh, flightId: "PL42", x: 14, z: -9, angle: Math.PI / 4};
  const models = [station, aircraft];
  renderer.render(models, undefined, models.length);
  const centre = () => renderer.pointOnPlane(160, 90, 0);
  const anchor = centre();
  const initialStation = renderer.project(station.x, 1, station.z);
  const stationPositions = new Set();

  for (let turn = 0; turn < 4; turn++) {
    assert.equal(view.turn, turn);
    assert.equal(view.zoom, 2);
    assert.ok(centre().every((coordinate, axis) => Math.abs(coordinate - anchor[axis]) < 1e-8));
    renderer.render(models, undefined, models.length);
    const hit = renderer.project(station.x, 1, station.z);
    const ground = renderer.pointOnPlane(...hit, 1);
    assert.ok(Math.hypot(ground[0] - station.x, ground[2] - station.z) < 1e-8);
    assert.equal(renderer.pickStation(...hit), station.stationId);
    const aircraftPoint = renderer.project(aircraft.x, 1, aircraft.z);
    assert.equal(renderer.pickAircraft(...aircraftPoint), aircraft.flightId);
    const bounds = renderer.projectBounds(aircraft);
    assert.ok(aircraftPoint[0] > bounds.left && aircraftPoint[0] < bounds.right);
    assert.ok(aircraftPoint[1] > bounds.top && aircraftPoint[1] < bounds.bottom);
    const pixel = (Math.floor(hit[1]) * frame.width + Math.floor(hit[0])) * 4;
    assert.ok(frame.data[pixel] > 180);
    stationPositions.add(hit.map(Math.round).join(","));
    renderer.turnCamera(1);
  }
  assert.equal(stationPositions.size, 4);
  assert.equal(view.turn, 0);
  assert.ok(renderer.project(station.x, 1, station.z).every((value, axis) => Math.abs(value - initialStation[axis]) < 1e-8));
  renderer.turnCamera(-1);
  assert.equal(view.turn, 3);
  // Rotating the device preserves a panned camera, including after a quarter turn.
  const beforeResize = centre();
  Object.assign(canvas, {clientWidth: 180, clientHeight: 320});
  renderer.render(models);
  const portraitCentre = renderer.pointOnPlane(90, 160, 0);
  assert.ok(portraitCentre.every((coordinate, axis) => Math.abs(coordinate - beforeResize[axis]) < 1e-8));
  assert.equal(view.zoom, 2);
  Object.assign(canvas, {clientWidth: 320, clientHeight: 180});
  renderer.fit({left: -50, right: 15, back: -10, front: 30});
  renderer.render(models);
  assert.equal(view.turn, 3);
  const fittedCentre = renderer.project(-17.5, 1, 10);
  assert.ok(Math.hypot(fittedCentre[0] - 320 * .495, fittedCentre[1] - 180 * .51) < 1e-8);
});

test("terminal perimeter meshes lower the camera-facing walls and retain their station ids", () => {
  const layout = airportLayouts.withUpgrades({});
  const airport = createAirport(layout);
  for (const editing of [false, true]) {
    const shell = airport.gateConnections(editing);
    for (const {id, turn} of layout.perimeter) {
      const object = shell.find(object => object.stationId === id);
      assert.equal(object.mesh, object.cameraVariants[0].mesh);
      for (let cameraTurn = 0; cameraTurn < 4; cameraTurn++) {
        const {stationId, mesh} = object.cameraVariants[cameraTurn];
        assert.equal(stationId, id);
        let maxY = 0;
        for (let i = 1; i < mesh.data.length; i += 9) maxY = Math.max(maxY, mesh.data[i]);
        const facing = (turn - cameraTurn + 4) % 4;
        assert.equal(maxY < layout.terminal.floor + 1.5, facing === 2 || (facing === 1 && editing), id);
      }
    }
  }
});
