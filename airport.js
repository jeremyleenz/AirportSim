"use strict";

function exteriorWallHeight(side, editing, cameraTurn) {
  const relative = (side - cameraTurn + 4) % 4;
  if (relative === 2 || (relative === 1 && editing)) return .72;
  return side === 0 ? 2.6 : 2.52;
}

function createAirport(layout, {legacySortingBelt = false} = {}) {
  const {Mesh} = world;
  const {airfield} = layout;
  const {runwayX, runwayZ, taxiwayX, taxiwayZ, westLinkX, eastLinkX,
    apronLeft, apronRight, backShift, taxiway, turn: airfieldTurn, apronJoint} = airfield;

  const colors = {
    grass: "#8fa486", asphalt: "#545f60", apron: "#9ca7a3", concrete: "#deded0",
    warm: "#e9e4d5", frame: "#506c70", glass: "#90babb", pale: "#d9e7df",
    white: "#f4f2df", paint: "#efbf62", ink: "#293e45", teal: "#4b847d"
  };
  const {grass, asphalt, apron, concrete, warm, frame, glass, pale, white, paint, ink, teal} = colors;
  const {floor, left: terminalLeft, right: terminalRight, back: terminalBackZ, front: terminalFrontZ, cafeBoundaryX,
    cafeDoorX, securityEndX} = layout.terminal;
  const {side, outerX: claimOuterX, leftX: claimInsetX, backZ: claimBackZ, doorZ, doorWidth,
    seating: claimSeating, standingRows: claimStandingRows, approachZ: claimApproachZ,
    aisleZ: claimAisleZ = doorZ, label: claimLabel} = layout.baggageClaim;
  const claimDoorX = layout.baggageClaim.doorX ?? (side === "east" ? terminalRight : terminalLeft);
  const claimLeft = claimInsetX ?? Math.min(claimOuterX, claimDoorX);
  const claimRight = claimInsetX === undefined ? Math.max(claimOuterX, claimDoorX) : claimOuterX;
  const claimRoom = {left: claimLeft, right: claimRight, back: claimBackZ ?? terminalBackZ,
    front: terminalFrontZ, doorZ, doorWidth};
  const buildingLeft = Math.min(terminalLeft, claimLeft);
  const buildingRight = Math.max(terminalRight, claimRight);
  const customFloor = Object.keys(layout.placements).some(id => /^wall-(screen|security|claim|lobby)/.test(id));
  const {road, parking} = layout.assets;
  const {rotateOffset, localPoint, stationPoint, gateDoor, gateDesk, gateBack, assetBounds, airfieldPoint, sideRoadDriveway} = airportLayouts;
  const {shopFixtures, venueEntry, accessDoorGaps, accessDoorMullions, wallSpanSections, accessApproachLength} = airportLayouts;
  const runwayDirections = airfieldTurn === 1 ? ["36", "18"] : airfieldTurn === 3 ? ["18", "36"] : ["09", "27"];
  const runwayName = airfieldTurn % 2 ? "18 / 36" : "09 / 27";
  function airfieldPose(x, z, angle) {
    return {...airfieldPoint(airfield, x, z), angle: airfieldTurn === 2 ? -angle : angle + airfieldTurn * Math.PI / 2};
  }
  const movedAlong = Boolean(runwayX || taxiwayX);
  const apronCenterX = airportLayouts.footprintBounds(layout.footprint);
  const apronX = airfield.apronJoinX ?? (apronCenterX.left + apronCenterX.right) / 2 * (airfieldTurn === 2 ? -1 : 1);
  const holdingHeading = movedAlong && eastLinkX - 1 < apronX ? Math.PI / 2 : -Math.PI / 2;
  const holdingPosition = airfieldPose(eastLinkX - 1, taxiwayZ, holdingHeading);
  const gates = layout.gates.map(gate => ({...gate, name: gate.id, angle: gate.turn * Math.PI / 2}));
  function rotateModel(x, z, turn, targetZ = z) {
    const [dx, dz] = rotateOffset(x, z, turn);
    return {x: x - dx, z: targetZ - dz, angle: turn * Math.PI / 2};
  }
  const [entrance, airsideExit] = layout.accessDoors;
  const roadsidePlanters = [-36.7, -33, -24, -7, 5, buildingRight - 1.8];
  const streetLevel = floor - .16;
  const terrain = -.076;
  const pavement = "#bdc5b8";
  const street = assetBounds(road), carPark = assetBounds(parking);
  const roadAtLeft = road.x < (buildingLeft + buildingRight) / 2;
  const curb = roadAtLeft ? street.right : street.left;
  const frontDoors = layout.accessDoors.filter(door => door.turn === 2);
  const frontageEnds = [curb, ...frontDoors.flatMap(door => [door.x - door.width / 2, door.x + door.width / 2])];
  const forecourt = road.turn % 2
    ? {left: Math.min(...frontageEnds), right: Math.max(...frontageEnds), back: terminalFrontZ - .1, front: terminalFrontZ + 6}
    : {left: buildingLeft - 1, right: buildingRight + 4.5, back: terminalFrontZ - .1, front: street.back};
  const {sortingZ: sortingBeltZ, beltDescent: [descentStartZ, descentEndZ], transfer: baggageTransfer, ...checkIn} = layout.checkIn;
  const checkInQueue = {...checkIn, banks: checkIn.banks.map(({deskOffsets, ...bank}) =>
    ({...bank, desks: deskOffsets.map(offset => bank.x + offset)}))};
  const checkInDesks = checkInQueue.banks.flatMap(({id, desks, deskZ, turn}) => desks.map(x => ({id, x, z: deskZ, turn})));
  const securityBelt = {...layout.security.belt, surfaceY: floor + layout.security.belt.surfaceHeight};
  const securityQueue = {...layout.security, belt: securityBelt};
  const firstDesk = checkInDesks.slice().sort((a, b) => a.x - b.x)[0];
  const sorterUnderfloor = !firstDesk || checkInDesks.some(desk => desk.turn || Math.abs(desk.z - sortingBeltZ) > 1.7) ||
    (!legacySortingBelt && securityQueue.banks.some(({x, turn}) => turn || x > firstDesk.x));
  const sortingBeltY = floor + (sorterUnderfloor ? -.53 : .39);
  const sortingBeltTail = [[baggageTransfer[0], sortingBeltY, sortingBeltZ],
    [baggageTransfer[0], sortingBeltY, descentStartZ], [baggageTransfer[0], baggageTransfer[1], descentEndZ], baggageTransfer];
  const baggageColors = ["#c96445", "#376582", "#cf9d45", "#586a52"];
  const cargoHatchZ = 4.2;
  const cargoSillY = 1.23;

  function claimCarousel({id, number, x: left, z, turn = 0}) {
    const right = left + 6.55, radius = .55, height = floor + .43;
    const arc = (x, start) => Array.from({length: 9}, (_, i) => {
      const angle = start + i * Math.PI / 8;
      return [x + radius * Math.cos(angle), height, z + radius * Math.sin(angle)];
    });
    const loop = [...arc(right, -Math.PI / 2), ...arc(left, Math.PI / 2)];
    loop.push(loop[0]);
    const waitingSpots = [-1, 1].flatMap(side => Array.from({length: 42}, (_, index) => {
      const row = index % 3;
      const x = left + .15 + Math.floor(index / 3) * .47 + row * .11;
      const spacing = 1.26 + row * .39 + (index * 11 % 5 - 2) * .035;
      return {position: [x, floor, z + side * spacing], pickup: [x, floor, z + side * 1.16],
        aisleZ: z + side * 2.36, angle: side > 0 ? Math.PI : 0, seated: false};
    }));
    const feed = [[right + 1.85, height + .48, z - radius], [right + .55, height, z - radius], loop[0]];
    const carousel = {id, number, left, right, z, radius, height, loop, waitingSpots, feed};
    if (!turn) return carousel;
    const origin = {x: (left + right) / 2, z, turn};
    const rotate = ([px, py, pz]) => {
      const p = localPoint(origin, px - origin.x, pz - z);
      return [p.x, py, p.z];
    };
    return {...carousel, loop: loop.map(rotate), feed: feed.map(rotate),
      waitingSpots: waitingSpots.map(spot => {
        const [aisleX, , aisleZ] = rotate([spot.position[0], floor, spot.aisleZ]);
        return {...spot, position: rotate(spot.position), pickup: rotate(spot.pickup), angle: spot.angle + turn * Math.PI / 2,
          aisleX, aisleZ: turn % 2 ? z + (turn === 1 ? 4 : -4) : aisleZ};
      }),
      model: {carousel, ...rotateModel(origin.x, z, turn)}};
  }

  const seatOffset = side === "east" ? 1.6 : 0;
  const claimBenchGroups = claimSeating.map(({id, z, direction, turn = 0, x: center}) => ({id, z, direction, turn, center, benches: [
      {x: center - 1.8, tint: "#698c7e"}, {x: center + 2, tint: "#557b88"}
    ]}));
  const claimSeats = claimBenchGroups.flatMap(({center, z, direction, benches, turn}) => benches.flatMap(({x}) => {
    const origin = {x: center, z, turn};
    const bench = localPoint(origin, x - center, 0);
    const aisle = localPoint(origin, x - center, direction * .8);
    return benchSeats(bench.x, bench.z, direction === 1 ? 0 : Math.PI, x, turn).map(spot => ({
      ...spot, aisleX: turn % 2 ? aisle.x : spot.position[0], aisleZ: turn % 2 ? z - 4.25 : aisle.z
    }));
  }));
  const walkingMap = airportLayouts.walkingMap(layout);
  const claimObstacles = airportLayouts.planningItems(layout).filter(item =>
    ["carousel", "claimSeats", "stall", "shop", "restaurant", "seating", "plant", "cafe", "fixture"].includes(item.type));
  const standing = Array.from({length: claimStandingRows.length * 9}, (_, index) => {
    const row = Math.floor(index / 9);
    const x = claimLeft + seatOffset + 2 + index % 9 * .77 + (row % 2) * .23;
    const z = claimStandingRows[row] + (index * 7 % 5 - 2) * .06;
    return {position: [x, floor, z], aisleZ: z, angle: index * 2.4, seated: false};
  });
  const carousels = layout.baggageClaim.carousels.map(claimCarousel);
  const relocated = layout.baggageClaim.carousels.some(({x, z}) => x + 3.275 < claimLeft || z < (claimBackZ ?? layout.restrooms.dividerZ));
  const claimStanding = (relocated ? carousels.flatMap(belt => belt.waitingSpots.filter((_, i) => i % 3 === 2)
    .map(({position, angle}) => ({position, aisleZ: position[2], angle, seated: false}))) : standing)
    .filter(({position: [x, , z]}) => walkingMap.open([x, floor, z]) && !claimObstacles.some(item =>
      !(relocated && item.type === "carousel") &&
      Math.abs(x - item.x - item.offsetX) < item.width / 2 + .3 && Math.abs(z - item.z) < item.depth / 2 + .3));
  const baggageClaim = {
    entranceZ: claimRoom.doorZ,
    entranceX: claimDoorX,
    approachZ: claimApproachZ,
    aisleZ: claimAisleZ,
    carousels,
    claimSeats, claimStanding,
    label: layout.baggageClaim.carousels.length ? [layout.baggageClaim.carousels[0].x + 3.275, 1.35, layout.baggageClaim.carousels[0].z]
      : claimLabel ?? [(claimRoom.left + claimRoom.right) / 2, 1.1, (claimRoom.back + claimRoom.front) / 2]
  };
  const {queueRows, queueSpacing} = airportLayouts;
  function gatePoint(gate, dx, dz) {
    const p = localPoint(gate.frame, dx, dz);
    return [p.x, floor, p.z];
  }
  const toiletBowlOffset = .76;
  const toiletSeatHeight = .30;
  const {sharedBenches, cafe, cafeTables, restrooms, seatingNook, shops, restaurants} = layout;
  const decorations = [
    ...layout.landscape.map(({x, z, scale = 1}) => ({x, z, clearance: scale * .8})),
    ...layout.fixtures.filter(({variant, decor}) => decor || ["sign", "wcSign", "planter", "sculpture", "bin"].includes(variant))
      .map(({x, z, width, depth, decor}) => ({x, z, clearance: (decor ? Math.min(width, depth) : Math.hypot(width, depth)) / 2 + .05})),
    ...layout.grounds.filter(({decor}) => decor).map(({x, z, width, depth}) =>
      ({x, z, clearance: Math.min(width, depth) / 2 + .05, outside: true}))
  ];
  const concessions = [
    ...(!cafe.removed ? [{id: cafe.id, label: "Café", kind: "cafe"}] : []),
    ...shops.map(({id, label, variant}) => ({id, label, kind: variant})),
    ...restaurants.map(({id, label, seating}) => ({id, label, kind: seating === "standard" ? "restaurant" : "compactRestaurant"}))
  ];
  const venueCounts = new Map();
  for (const venue of concessions) venueCounts.set(venue.label, (venueCounts.get(venue.label) ?? 0) + 1);
  const venueNumbers = new Map();
  for (const venue of concessions) {
    const {label} = venue;
    if (venueCounts.get(label) === 1) continue;
    const number = (venueNumbers.get(label) ?? 0) + 1;
    venueNumbers.set(label, number);
    venue.label += " " + number;
  }
  const cafeSign = localPoint(cafe, 0, -3.85);
  const cafeLabel = cafe.removed ? null : [cafeSign.x, 1.84, cafeSign.z];
  const restaurantLabels = restaurants.map(restaurant => {
    const {x, z} = localPoint(restaurant, 0, -restaurant.depth / 2 + .18);
    return {id: restaurant.id, x, z, label: concessions.find(venue => venue.id === restaurant.id).label};
  });
  const restroomStalls = layout.restroomStalls.map(({id, x, frontZ, roomSize, aisleX, approachZ, doorZ, turn, outside, aisleTurnX}) => {
    const inside = (dz, height = floor) => {
      const p = localPoint({x, z: frontZ, turn}, 0, dz - roomSize);
      return [p.x, height, p.z];
    };
    const entryPath = [];
    if (aisleX !== x || outside) entryPath.push([aisleX, floor, doorZ]);
    if (outside && turn) {
      entryPath.push([aisleTurnX, floor, doorZ], [aisleTurnX, floor, outside.z], [outside.x, floor, outside.z]);
    } else entryPath.push([x, floor, doorZ]);
    entryPath.push([x, floor, frontZ]);
    return {id, position: inside(1.54), seatedPosition: inside(toiletBowlOffset + .13, floor + toiletSeatHeight - .29),
      exitAngle: turn * Math.PI / 2, approach: [aisleX, floor, approachZ], entryPath};
  });

  function benchSeats(x, z, angle, aisleX, turn = 0) {
    return [-.86, 0, .86].map(offset => {
      const [dx, dz] = rotateOffset(offset, 0, turn);
      return {position: [x + dx, floor, z + dz], angle: angle + turn * Math.PI / 2, aisleX, seated: true};
    });
  }

  function loungeSeats(gate) {
    if (typeof gate === "number") gate = gates.find(entry => entry.x === gate);
    const {left, right, benches} = gate.lounge;
    return benches.flatMap(dx => [10.25, 12.8].flatMap((z, row) => {
      const aisle = dx < 0 ? left + .30 : right - .29;
      const rowZ = z + (row ? -.58 : .58);
      const [cx, , cz] = gatePoint(gate, dx, z);
      const edge = gatePoint(gate, aisle, rowZ);
      return benchSeats(cx, cz, row ? Math.PI : 0, edge[0], gate.turn).map(spot => {
        const step = localPoint({x: spot.position[0], z: spot.position[2], turn: gate.turn}, 0, rowZ - z);
        return {...spot, access: [[step.x, floor, step.z], edge, gatePoint(gate, aisle, 14.52)]};
      });
    }));
  }

  const sharedSeats = sharedBenches.flatMap(({x, z, turn = 0, aisleX = x - 1.95}) => benchSeats(x, z, 0, aisleX, turn));
  const chairs = layout.fixtures.filter(item => item.variant === "chair" || item.seats);
  const looseTables = cafeTables.filter(table => !table.parent);
  const screened = chairs.length || looseTables.length || concessions.length
    ? airportLayouts.walkingMap(layout, {screeningClosed: true}) : null;
  const gateDoors = gates.map(gate => gatePoint(gate, gateDoor, gateBack + .4));
  const walksFromGate = screened ? gateDoors.map(door => screened.routesFrom(door)) : [];

  function tableSeat({id, x, z, turn = 0}, side) {
    const [dx, dz] = rotateOffset(0, .91 * side, turn);
    return {tableId: id, position: [x + dx, floor + .03, z + dz],
      angle: (side > 0 ? Math.PI : 0) + turn * Math.PI / 2, seated: true};
  }

  function reachesCafe(table, {x, z}) {
    if (cafe.removed) return false;
    const [across, forward] = rotateOffset(table.x - cafe.x, table.z - cafe.z, -(cafe.turn ?? 0));
    const edge = cafe.width / 2 - .35;
    const target = localPoint(cafe, Math.max(-edge, Math.min(edge, across)), Math.max(-1.6, Math.min(3.5, forward)));
    const destination = [target.x, floor, target.z];
    const start = [x, floor, z];
    // Nearby tables around a solid wall or across screening don't extend the café.
    const cafeSeatingReach = 6;
    if (Math.hypot(target.x - x, target.z - z) > cafeSeatingReach || !screened.open(destination)) return false;
    const route = screened.route(start, destination);
    let previous = start, distance = 0;
    for (const next of route) {
      distance += Math.hypot(next[0] - previous[0], next[2] - previous[2]);
      previous = next;
    }
    return route.length > 0 && distance <= cafeSeatingReach;
  }

  for (const chair of chairs) {
    for (const [index, dx] of (chair.seats ?? [0]).entries()) {
      const {x, z} = localPoint(chair, dx, chair.approach);
      const access = [x, floor, z];
      const seat = localPoint(chair, dx, 0);
      const reachable = walksFromGate.flatMap((route, gate) => route(access).length ? [gate] : []);
      const nearby = reachable.filter(gate => Math.hypot(gateDoors[gate][0] - x, gateDoors[gate][2] - z) <= 15);
      sharedSeats.push({id: chair.seats ? `${chair.id}-seat-${index + 1}` : chair.id,
        position: [seat.x, floor, seat.z], angle: (chair.turn ?? 0) * Math.PI / 2,
        seated: true, access: [access], nearby, ...(chair.seats ? {airside: reachable.length > 0} : {})});
    }
  }

  const extraCafeSeats = [];
  for (const table of looseTables) {
    const approaches = [-1, 1].map(side => [[0, side * 1.45], [-.85, side * .91], [.85, side * .91]]
      .map(([x, z]) => localPoint(table, x, z))
      .find(({x, z}) => screened.open([x, floor, z])));
    const cafeTable = approaches.some(approach => approach && reachesCafe(table, approach));
    for (const [index, approach] of approaches.entries()) {
      if (!approach) continue;
      const {x, z} = approach;
      const access = [x, floor, z];
      const reachable = walksFromGate.flatMap((route, gate) => route(access).length ? [gate] : []);
      const seat = {...tableSeat(table, index ? 1 : -1), access: [access], freestanding: true, airside: reachable.length > 0};
      if (cafeTable) extraCafeSeats.push(seat);
      else {
        seat.nearby = reachable.filter(gate => Math.hypot(gateDoors[gate][0] - x, gateDoors[gate][2] - z) <= 15);
        sharedSeats.push(seat);
      }
    }
  }

  function venueSpots(unit, positions) {
    const entry = venueEntry(unit);
    const entrance = [entry.x, floor, entry.z];
    const airsideGates = screened.open(entrance)
      ? walksFromGate.flatMap((route, gate) => route(entrance).length ? [gate] : []) : [];
    return positions.map(({x, z, angle, seated, visitDuration}) => {
      const at = localPoint(unit, x, z);
      const position = [at.x, floor, at.z];
      const access = screened.open(position) && screened.open(entrance) ? screened.route(position, entrance) : [];
      return {position, angle: angle + (unit.turn ?? 0) * Math.PI / 2, seated, visitDuration, freestanding: true,
        venueId: unit.id, airsideGates, access, airside: airsideGates.length > 0 && access.length > 0};
    });
  }

  function cafeAccess(spot) {
    const [x, , z] = spot.position;
    const seat = [x, floor, z];
    const airsideGates = screened.open(seat) ? walksFromGate.flatMap((route, gate) => route(seat).length ? [gate] : []) : [];
    return {...spot, venueId: spot.venueId ?? cafe.id, airside: airsideGates.length > 0, airsideGates};
  }

  const cafeSeats = cafeTables.filter(table => table.parent).flatMap(table => [-1, 1].map(side => {
    const {turn = 0} = table;
    const seat = tableSeat(table, side);
    // The counter, table rows and access aisle all use the same local frame.
    const facing = turn === cafe.turn ? side : -side;
    const aisle = localPoint(cafe, cafe.width / 2 + .46, facing > 0 ? 3.85 : -1.4);
    if (cafe.turn % 2) {
      const endZ = cafe.z - cafe.width / 2 - .35;
      return {...seat, access: [[aisle.x, floor, seat.position[2]], [aisle.x, floor, endZ], [aisle.x, floor, 17.7]]};
    }
    return {...seat, aisleZ: aisle.z, doorX: aisle.x};
  })).concat(extraCafeSeats).map(cafeAccess).concat(shops.flatMap(shop => {
    if (shop.walkIn) return venueSpots(shop, [{x: .68, z: -.8, angle: Math.PI, seated: false},
      {x: 1.08, z: .64, angle: Math.PI / 2, seated: false}]);
    const {id, x, z, turn = 0} = shop;
    return [-1.15, 1.15].map(offset => {
      const [dx, dz] = rotateOffset(offset, 1.5, turn);
      const [ax, az] = rotateOffset(offset, 2.05, turn);
      const aisleX = turn === 2 ? x - 2.25 : x + ax;
      return cafeAccess({position: [x + dx, floor, z + dz], angle: Math.PI + turn * Math.PI / 2, seated: false, venueId: id,
        access: [[x + ax, floor, z + az], [aisleX, floor, z + az], [aisleX, floor, 17.55]]});
    });
  }), restaurants.flatMap(restaurant => venueSpots(restaurant, restaurant.tables.flatMap(({x, z}) => [-1, 1].map(side =>
    ({x: x + side * .9, z, angle: -side * Math.PI / 2, seated: true, visitDuration: 38}))))));

  const concourseLeft = terminalLeft + 2.4;
  const concourseRight = terminalRight - 1.3;

  const bridgeLocal = [[gateDoor, floor, gateBack], [gateDoor, floor, gateBack - .68],
    [-3.35, 1.45, 3.3], [-1.05, 1.45, 1.2], [-.60, 1.45, 1.2]];
  function bridgePath(gate) {
    return bridgeLocal.map(([x, y, z]) => {
      const p = localPoint(gate.frame, x, z);
      return [p.x, y, p.z];
    });
  }

  function deskBeltFeed(x, z) {
    const desk = checkInDesks.find(desk => desk.x === x && desk.z === z);
    if (desk?.turn || Math.abs(z - sortingBeltZ) > 1.7 || z <= sortingBeltZ + .35) {
      const top = localPoint(desk ?? {x, z}, -.22, 0), outlet = localPoint(desk ?? {x, z}, -.22, -.4);
      return [[top.x, floor + .754, top.z], [outlet.x, floor + .16, outlet.z],
        [outlet.x, sortingBeltY, outlet.z], [outlet.x, sortingBeltY, sortingBeltZ]];
    }
    const beltX = x - .22;
    const from = [beltX, floor + .754, z];
    const merge = [beltX, sortingBeltY, sortingBeltZ];
    if (!sorterUnderfloor) return [from, merge];
    const chuteZ = securityQueue.checkpointZ + .29;
    return [from, [beltX, floor + .16, chuteZ], [beltX, sortingBeltY, chuteZ], merge];
  }

  function luggageFromDesk(x, z = checkInQueue.deskZ) {
    return [...deskBeltFeed(x, z), ...sortingBeltTail];
  }

  function luggageToAircraft(gate) {
    const foot = localPoint(gates[gate], 4.85, cargoHatchZ + 2.4);
    const hatch = localPoint(gates[gate], 1.08, cargoHatchZ);
    return [baggageTransfer, [foot.x, .53, foot.z], [hatch.x, cargoSillY, hatch.z]];
  }

  const boardingSnake = [[gateDoor, 9.22], [gateDoor, 13.64], [-2.88, 13.64], [-2.88, 9.79], [-1.06, 9.79], [-1.06, 14.27]];
  function boardingPath(gate) {
    return [...boardingSnake, [gate.lounge.right - .29, 14.27]].map(([dx, dz]) => gatePoint(gate, dx, dz));
  }

  function arrivalPath(gate) {
    const aisle = gate.lounge.left + .30;
    return [gatePoint(gate, gateDoor, 8.62), gatePoint(gate, aisle, 8.62), gatePoint(gate, aisle, 14.52)];
  }

  function curve(points, steps = 16) {
    const result = [];
    for (let i = 0; i <= steps; i++) {
      let t = i / steps;
      let p = points;
      while (p.length > 1) p = p.slice(0, -1).map((v, n) => v.map((c, axis) => c + (p[n + 1][axis] - c) * t));
      result.push(p[0]);
    }
    return result;
  }

  const digitStrokes = [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [1, 2]], [[1, 2], [0, 2]],
    [[0, 2], [0, 1]], [[0, 1], [0, 0]], [[0, 1], [1, 1]]];
  const digitSegments = {
    "0": [0, 1, 2, 3, 4, 5], "1": [1, 2], "2": [0, 1, 6, 4, 3], "3": [0, 1, 2, 3, 6],
    "4": [1, 2, 5, 6], "5": [0, 2, 3, 5, 6],
    "6": [0, 2, 3, 4, 5, 6], "7": [0, 1, 2], "8": [0, 1, 2, 3, 4, 5, 6], "9": [0, 1, 2, 3, 5, 6]
  };
  function runwayNumber(mesh, text, x, z, direction) {
    [...text].forEach((digit, i) => {
      for (const s of digitSegments[digit]) {
        const line = digitStrokes[s].map(([u, v]) => [x + direction * (1 - v) * 1.37, z + direction * (u + i * 1.7 - 1.35) * 1.25]);
        mesh.line(...line, .29, .041, white);
      }
    });
  }

  function runway() {
    const mesh = new Mesh();
    mesh.rect(0, .005, 0, 102, 15.5, "#707b73");
    mesh.rect(0, .012, 0, 100, 13.5, "#4c575a");
    for (const z of [-6.15, 6.15]) mesh.rect(0, .025, z, 98, .16, white);
    for (let x = -45; x < 47; x += 7.4) mesh.rect(x, .026, 0, 3.55, .2, white);
    for (const x of [-32.5, 32.5]) {
      for (let n = -3; n <= 3; n++) mesh.rect(x, .029, n * .76, 5.2, .18, "#909994");
    }
    for (let x = -48; x <= 48; x += 2) {
      for (const z of [-6.7, 6.7]) mesh.rect(x, .024, z, .15, .25, "#a4abb1");
    }
    runwayNumber(mesh, runwayDirections[0], -38.5, 0, 1);
    runwayNumber(mesh, runwayDirections[1], 38.5, 0, -1);
    return {mesh, ...airfieldPoint(airfield, runwayX, runwayZ),
      angle: (airfieldTurn % 2 ? airfieldTurn : 0) * Math.PI / 2,
      stationId: "runway", stationEquipment: true, castShadow: false};
  }

  function rearApron(mesh) {
    const apronWidth = apronRight - apronLeft;
    const apronCenter = (apronRight + apronLeft) / 2;
    const apronBack = Math.min(-19.1 + backShift, taxiwayZ + 2.9), apronFront = 4.4 + backShift;
    mesh.rect(apronCenter, .009, (apronBack + apronFront) / 2, apronWidth, apronFront - apronBack, apron);
    mesh.rect(apronCenter, .012, -18.4 + backShift, apronWidth, 1.4, "#858f8c");
    mesh.rect(apronCenter, .015, -17.7 + backShift, apronWidth - .1, .16, white);
    for (let x = apronLeft + 3.5; x < apronRight; x += 4) mesh.rect(x, .018, -17.3 + backShift, 2.4, .10, "#dce3d3");
    for (let x = apronLeft; x <= apronRight; x += 5) mesh.rect(x, .011, -7.1 + backShift, .052, 22, "#899593");
    for (let z = -15 + backShift; z <= terminalBackZ; z += 3.8) mesh.rect(apronCenter, .012, z, apronWidth - .2, .055, "#8a9691");
  }

  function ground() {
    const mesh = new Mesh();
    mesh.rect(0, -.08, 0, 560, 560, grass);
    const grassColors = ["#90a688", "#8ba184", "#93a989", "#8da382"];
    for (let i = -9; i <= 9; i++) mesh.rect(i * 12 + 6, -.076, -10, 12, 145, grassColors[(i + 12) % 4]);
    const pave = ({left, right, back, front}, y, color) => {
      if (right > left && front > back) mesh.box((left + right) / 2, terrain, (back + front) / 2,
        right - left, y - terrain, front - back, color);
    };
    pave(forecourt, floor, pavement);
    if (road.turn % 2) {
      pave(sideRoadDriveway(road, parking), streetLevel + .02, asphalt);
      const crossing = road.x + (roadAtLeft ? 1 : -1) * 2.05;
      for (let n = -3; n <= 3; n++) mesh.rect(crossing, streetLevel + .044, forecourt.back + 3.25 + n * .58, 2.55, .26, white);
      return mesh;
    }
    pave({left: parking.x - 2, right: parking.x + 2, back: street.front, front: carPark.back}, streetLevel + .02, asphalt);
    for (const {x} of frontDoors.filter(door => door.x >= street.left + 2 && door.x <= street.right - 2)) {
      const z = road.z - 2.05;
      for (let n = -3; n <= 3; n++) mesh.rect(x + n * .58, streetLevel + .044, z, .26, 2.55, white);
    }
    for (const x of roadsidePlanters) {
      const center = x + road.x, z = road.z - 5.3;
      if (center - 1.9 < forecourt.left || center + 1.9 > forecourt.right || z - .75 < forecourt.back) continue;
      if (!layout.landscape.some(tree => tree.type === "tree" && Math.hypot(tree.x - center, tree.z - z) < .05)) continue;
      mesh.rect(center, floor + .006, z, 3.6, 1.45, "#798e77");
      mesh.rect(center, floor + .008, road.z - 4.53, 3.8, .13, concrete);
    }
    return mesh;
  }

  function groundEquipment() {
    const base = ({width, depth}, color) => new Mesh().box(0, terrain - streetLevel, 0, width, streetLevel - terrain, depth, color);
    const roadMesh = base(road, "#68706a").rect(0, .025, 0, road.width, road.depth, asphalt)
      .rect(0, .031, -3.65, 93, .14, "#d4d4bb").rect(0, .032, 3.65, 97, .13, "#bac4b9");
    for (let x = -48; x < 52; x += 3.7) roadMesh.rect(x, .033, -.2, 1.7, .13, "#dce0cf");
    const parkingMesh = base(parking, "#727d72").rect(0, .018, 0, parking.width, parking.depth, "#64726d")
      .rect(0, .022, 4.2, 38, .12, "#d9dcbd");
    for (let x = -17.5; x < 19.5; x += 2.6) {
      parkingMesh.rect(x, .024, 2, .09, 4.4, "#c5c9aa");
      if (x + 1.3 < 19) parkingMesh.box(x + 1.3, .019, 3.93, 1.3, .086, .14, "#b0b9a7");
    }
    for (const x of [-8, 8]) {
      const direction = Math.sign(x);
      parkingMesh.path([[x - direction * .6, -2.4], [x + direction * .6, -2.4]], .129, .023, "#d7d8b9")
        .path([[x + direction * .17, -2.74], [x + direction * .6, -2.4], [x + direction * .17, -2.06]], .114, .023, "#d7d8b9");
    }
    for (const x of [-18.65, 18.65]) parkingMesh.box(x, .018, 3.62, .18, .13, 2.19, "#a5b1a0");
    const towerMesh = new Mesh();
    tower(towerMesh, 0, 0);
    const linkLength = taxiwayZ - runwayZ;
    const links = [["west", westLinkX], ["east", eastLinkX]].map(([side, x]) => {
      const center = airfieldPoint(airfield, x, (runwayZ + taxiwayZ) / 2);
      const bend = (x - runwayX) * .17;
      const marking = curve([[x, runwayZ + 2.5], [x, taxiwayZ + 1.2], [x - bend, taxiwayZ]]).map(([x, z]) => {
        const point = airfieldPoint(airfield, x, z);
        return [point.x, point.z];
      });
      return {mesh: new Mesh().rect(center.x, .014, center.z, apronJoint ? linkLength : 9, apronJoint ? 9 : linkLength, asphalt)
        .path(marking, .16, .026, paint),
        stationId: "taxi-link-" + side, stationEquipment: true, castShadow: false};
    });
    return [
      ...links,
      ...[[road, roadMesh], [parking, parkingMesh], [layout.assets.tower, towerMesh]].map(([asset, mesh]) => ({
        mesh, x: asset.x, y: asset.id === "tower" ? 0 : streetLevel, z: asset.z,
        angle: (asset.turn ?? 0) * Math.PI / 2, stationId: asset.id, stationEquipment: true,
        castShadow: asset.id === "tower"
      }))
    ];
  }

  function landscapeScene() {
    return layout.landscape.map(({id, type, x, z, scale, height, dual, turn = 0}) => {
      const mesh = new Mesh();
      const paved = x >= forecourt.left && x <= forecourt.right && z >= forecourt.back && z <= forecourt.front;
      if (type === "plant") planter(mesh, 0, floor, 0, scale);
      else if (type === "tree") tree(mesh, 0, 0, scale);
      else lamp(mesh, 0, 0, height, dual);
      const y = type !== "plant" && paved ? floor : 0;
      return {mesh, x, y, z, angle: turn * Math.PI / 2, stationId: id, stationEquipment: true};
    });
  }

  function groundsScene() {
    const onForecourt = (x, z) => x >= forecourt.left && x <= forecourt.right && z >= forecourt.back && z <= forecourt.front;
    return layout.grounds.map(item => {
      const {id, x, z, turn = 0, variant, width, depth, surface} = item;
      const mesh = new Mesh();
      const y = surface ? 0 : onForecourt(x, z) ? floor : .024;
      const box = (x, y, z, width, height, depth, color) => mesh.box(x, y, z, width, height, depth, color);
      if (surface) {
        // Each slab meets the paving or grass below it, including transitions at the forecourt edge.
        const colors = ["#b0ada0", "#c6c3b2", "#bbb6a6"];
        for (let row = -1; row <= 1; row++) for (let column = -1; column <= 1; column++) {
          const at = localPoint(item, column, row);
          const top = (onForecourt(at.x, at.z) ? floor : 0) + .027;
          box(column, terrain, row, .987, top - terrain, .987, colors[(row + 1 + (column + 1) * 2) % 3]);
        }
      } else if (variant === "canopy") {
        for (const side of [-1, 1]) {
          for (const end of [-1, 1]) {
            box(side * 2.77, -.82, end * 1.27, .16, 3.37, .16, frame);
            box(side * 2.77, 0, end * 1.27, .34, .11, .34, "#c0c9bf");
          }
          box(0, 2.47, side * 1.27, 5.97, .15, .14, frame);
        }
        box(0, 2.61, 0, width, .16, depth, "#b9d2cd");
        for (let x = -2.5; x <= 2.5; x += 1) box(x, 2.765, 0, .055, .033, depth, "#779d9b");
        box(0, 2.635, 1.45, width, .12, .1, teal);
      } else if (variant === "outdoorBench") {
        for (const side of [-1, 1]) box(side * 1.13, 0, 0, .16, .62, .73, frame);
        for (const z of [-.29, -.09, .11, .31]) box(0, .39, z, 2.85, .083, .178, "#b19162");
        for (const height of [.61, .81]) box(0, height, -.38, 2.85, .16, .09, "#b19162");
      } else if (variant === "raisedBed") {
        box(0, 0, 0, width, .35, depth, "#a8a696");
        box(0, .35, 0, width - .22, .07, depth - .22, "#625d48");
        for (const [index, x] of [-1.55, -.8, 0, .8, 1.55].entries()) {
          mesh.ring(x, .4, index % 2 ? .24 : -.22, .45, .29, .37, "#68886c", 8);
          mesh.ring(x + .08, .69, index % 2 ? .31 : -.15, .17, .22, .19, index % 2 ? "#d6b874" : "#a77487", 8);
        }
      } else if (variant === "treeGrove") {
        mesh.flat([[-2.5,-1.06],[-1.75,-1.86],[1.58,-1.78],[2.55,-.6],[2.38,.97],[1.23,1.9],[-1.42,1.73],[-2.57,.66]], .019, "#7b8868");
        tree(mesh, -1.56, -.29, .87);
        tree(mesh, 0, .72, 1.1);
        tree(mesh, 1.52, -.59, .93);
      } else if (variant === "fountain") {
        mesh.ring(0, 0, 0, 2.06, 2.06, .33, "#b2b8ae", 16);
        mesh.ring(0, .329, 0, 1.83, 1.83, .011, "#649da9", 16);
        mesh.ring(0, .34, 0, .34, .23, .82, "#aebeb4", 10);
        mesh.ring(0, 1.06, 0, .32, .67, .24, "#c6cdc0", 12);
        mesh.ring(0, 1.298, 0, .55, .55, .009, "#8bc2c7", 12);
        mesh.ring(0, 1.3, 0, .075, .031, .37, "#b4dbdd", 8);
        for (let n = 0; n < 8; n++) {
          const angle = n * Math.PI / 4;
          const dx = Math.cos(angle), dz = Math.sin(angle);
          mesh.line([dx * .75, dz * .75], [dx * 1.21, dz * 1.21], .032, .343, "#a9ced0");
        }
      } else if (variant === "cartBay") {
        box(0, 0, 0, width, .084, depth, "#828d8a");
        for (const side of [-1, 1]) {
          mesh.rect(side * 2.85, .092, 0, .1, 3.22, paint);
          mesh.rect(0, .092, side * 1.59, 5.78, .1, paint);
        }
        for (const x of [-1.8, 0, 1.8]) {
          box(x, .24, 0, 1.22, .33, 2.08, "#d4a153");
          for (const side of [-1, 1]) {
            mesh.ring(x + side * .57, .086, -.57, .15, .15, .25, ink, 8);
            mesh.ring(x + side * .57, .086, .57, .15, .15, .25, ink, 8);
            box(x + side * .54, .57, -.07, .1, .44, 1.89, "#dea84f");
          }
          box(x, .58, -.92, 1.1, .45, .11, "#bd8946");
          box(x, .26, 1.19, .18, .085, .34, frame);
        }
      } else if (variant === "serviceShed") {
        box(0, 0, 0, width, .16, depth, "#b2b8af");
        box(0, .16, 0, 5.73, 2.67, 4.24, "#a9b8ae");
        box(0, 2.83, 0, width, .25, depth, frame);
        box(-.48, .16, 2.13, 3.73, 2.33, .14, "#566d72");
        for (let h = .31; h < 2.4; h += .16) box(-.48, h, 2.208, 3.7, .028, .02, "#819799");
        box(2, .16, 2.13, .77, 1.96, .12, "#47626a");
        box(2, 1.54, 2.2, .51, .34, .028, "#a4ced0");
        box(1.52, 3.08, -.77, 1.17, .12, .78, "#839a99");
      }
      return {mesh, x, y, z, angle: turn * Math.PI / 2, stationId: id, stationEquipment: true, castShadow: !surface};
    });
  }

  function wall(mesh, x, z, length, alongX, height) {
    const span = (a, b, y, h, color, thickness) => {
      mesh.box(x + (alongX ? a : 0), y, z + (alongX ? 0 : a),
        alongX ? b : thickness, h, alongX ? thickness : b, color);
    };
    span(0, length, floor, .22, frame, .23);
    span(0, length, floor + .22, height - .37, glass, .155);
    span(0, length, floor + height - .15, .15, "#d8e5db", .27);
    span(0, length, floor + height * .46, .065, "#76999b", .19);
    for (let p = -length / 2 + .06; p < length / 2; p += 1.68) {
      span(p, .062, floor + .2, height - .22, frame, .21);
    }
  }

  function bench(mesh, x, z, color, direction = 1) {
    const metal = "#485b5e";
    mesh.box(x, floor + .14, z, 2.39, .08, .30, metal);
    for (const end of [-1, 1]) {
      mesh.box(x + end * .91, floor, z, .088, .18, .34, metal);
      mesh.box(x + end * .91, floor, z, .22, .04, .45, "#818f89");
    }
    for (let i = -1; i <= 1; i++) {
      const seat = x + i * .81;
      mesh.box(seat, floor + .18, z, .77, .069, .61, metal);
      mesh.box(seat, floor + .24, z + direction * .025, .735, .083, .55, color);
      mesh.box(seat, floor + .28, z - direction * .249, .77, .34, .12, metal);
      mesh.box(seat, floor + .314, z - direction * .182, .711, .286, .071, color);
    }
    for (const end of [-1, 1]) {
      mesh.box(x + end * 1.21, floor + .22, z + direction * .14, .047, .205, .06, metal);
      mesh.box(x + end * 1.21, floor + .419, z + direction * .009, .053, .05, .424, "#87978e");
    }
  }

  function planter(mesh, x, y, z, size = 1) {
    const part = (dx, dy, dz, lower, upper, height, color, sides) =>
      mesh.ring(x + dx * size, y + dy * size, z + dz * size, lower * size, upper * size, height * size, color, sides);
    part(0, 0, 0, .24, .31, .42, "#a5b1a7", 8);
    part(0, .39, 0, .33, .344, .076, "#ccd2bd", 8);
    part(0, .465, 0, .284, .284, .008, "#7c6d52", 8);
    part(0, .46, 0, .062, .041, .34, "#716d47", 6);
    part(0, .59, 0, .14, .30, .2, "#527a63", 7);
    part(.075, .77, -.018, .26, .13, .24, "#739779", 7);
    part(-.164, .62, .105, .13, .199, .22, "#668b6b", 6);
    part(.172, .54, .095, .105, .165, .205, "#729575", 6);
    part(-.104, .8, -.132, .132, .061, .261, "#87a683", 6);
  }

  function desk(mesh, x, z, tint) {
    mesh.box(x, floor, z, 1.37, .074, .59, "#566964");
    mesh.box(x, floor + .074, z, 1.45, .577, .65, tint);
    mesh.box(x, floor + .13, z + .325, 1.18, .452, .027, "#426f69");
    mesh.box(x, floor + .515, z + .34, 1.17, .04, .024, "#a4bfb2");
    for (const side of [-1, 1]) mesh.box(x + side * .64, floor + .1, z + .328, .035, .49, .026, "#d4ded0");
    mesh.box(x, floor + .64, z, 1.56, .11, .76, "#ede9d7");
    mesh.box(x + .31, floor + .75, z - .1, .32, .038, .20, "#566864");
    mesh.box(x + .31, floor + .782, z - .1, .091, .082, .068, "#687b76");
    mesh.box(x + .31, floor + .848, z - .1, .36, .205, .086, ink);
    mesh.box(x + .31, floor + .884, z - .147, .302, .134, .013, "#a2c7be");
    mesh.box(x + .31, floor + .759, z - .282, .29, .031, .105, "#546863");
    mesh.box(x - .36, floor + .75, z - .062, .31, .13, .28, "#667a76");
    mesh.box(x - .36, floor + .816, z + .081, .232, .031, .014, ink);
    mesh.box(x - .36, floor + .79, z + .105, .139, .018, .055, white);
  }

  function bollard(mesh, x, z, y = floor) {
    mesh.ring(x, y, z, .12, .13, .07, frame, 6);
    mesh.ring(x, y + .07, z, .043, .048, .39, "#56686b", 5);
    mesh.ring(x, y + .44, z, .07, .07, .06, "#95ada8", 6);
  }

  function queue(mesh, x, {front, width}) {
    const back = front + (queueRows - 1) * queueSpacing;
    for (const edge of [-width / 2, width / 2]) {
      mesh.box(x + edge, floor + .445, (front + back) / 2, .041, .049, back - front, "#63817f");
      for (const z of [front, (front + back) / 2, back]) bollard(mesh, x + edge, z);
    }
    for (const offset of [-width * .24, 0, width * .24]) {
      mesh.rect(x + offset, floor + .034, (front + back) / 2, .045, back - front, "#afbeb4");
    }
  }

  function boardingQueue(mesh) {
    mesh.path(boardingSnake, .72, floor + .025, "#b8cbc4");
    for (const [left, right, from, to] of [[0, null, 9.64, 14.1], [0, 2, 9.64, 12.88],
      [2, 4, 10.49, 14.04], [4, null, 9.58, 14.08]]) {
      const rail = right === null ? boardingSnake[left][0] + (left === 0 ? -.91 : .91)
        : (boardingSnake[left][0] + boardingSnake[right][0]) / 2;
      mesh.box(rail, floor + .445, (from + to) / 2, .041, .049, to - from, "#63817f");
      for (const z of [from, (from + to) / 2, to]) bollard(mesh, rail, z);
    }
  }

  function standMarkings(mesh) {
    mesh.line([0, -16], [0, 3.45], .14, .028, paint);
    mesh.rect(0, .031, 2.2, 2.25, .17, paint);
    mesh.path([[-10.7, 5.5], [-10.7, -11.3], [-8.8, -15], [8.8, -15],
      [10.7, -11.3], [10.7, 5.5]], .1, .031, "#dae0d2");
    const hatch = "#bf755b";
    const a = -7.7;
    mesh.path([[a, 3.9], [a + 4.8, 3.9], [a + 4.8, 7.9], [a, 7.9], [a, 3.9]], .12, .033, hatch);
    for (let n = 0; n < 5; n++) mesh.line([a + n * .85, 7.9], [a + n * .85 + .85, 3.9], .105, .034, hatch);
    for (const side of [-1, 1]) {
      for (let n = 0; n < 3; n++) mesh.rect(side * (1.7 + n * .48), .031, -13.3, .28, .14, white);
    }
    for (const dx of [-7.8, -6.7, 6.6, 8]) {
      mesh.ring(dx, 0, 4.6 + (dx > 0 ? -.8 : 0), .22, .04, .44, "#d79050", 7);
    }
  }

  function bridge(mesh) {
    const points = bridgeLocal.slice(0, -1);
    for (let i = 1; i < points.length; i++) {
      const [ax, ay, az] = points[i - 1];
      const [bx, by, bz] = points[i];
      const width = .57;
      mesh.face([[ax - width, ay, az], [bx - width, by, bz], [bx + width, by, bz],
        [ax + width, ay, az]], pale, [0, 1, 0]);
      for (const side of [-1, 1]) {
        const a = ax + side * width, b = bx + side * width;
        const height = side === -1 ? .15 : .43;
        mesh.face([[a, ay - .20, az], [b, by - .20, bz], [b, by + height, bz],
          [a, ay + height, az]], glass, [side, 0, 0]);
        mesh.face([[a + side * .008, ay - .18, az], [b + side * .008, by - .18, bz],
          [b + side * .008, by - .09, bz], [a + side * .008, ay - .09, az]], frame, [side, 0, 0]);
        const length = Math.hypot(bx - ax, bz - az);
        const bays = Math.max(1, Math.round(length / 1.1));
        for (let bay = 0; bay < bays; bay++) {
          const t = (bay + .08) / bays, u = t + Math.min(.055 / length, .28);
          const position = (f, top) => [a + (b - a) * f + side * .011,
            ay + (by - ay) * f + (top ? height : -.19), az + (bz - az) * f];
          mesh.face([position(t, false), position(u, false), position(u, true), position(t, true)], "#9fb7ac", [side, 0, 0]);
        }
      }
    }
    mesh.box(-3.35, .04, 3.3, .39, 1.19, .54, frame);
    mesh.box(gateDoor, .04, gateBack - .46, .63, .63, .75, frame);
  }

  function securityPartition(mesh, x, z, length, alongX) {
    const span = (offset, width, y, height, depth, color) => {
      mesh.box(x + (alongX ? offset : 0), floor + y, z + (alongX ? 0 : offset),
        alongX ? width : depth, height, alongX ? depth : width, color);
    };
    span(0, length, 0, .12, .19, "#788c87");
    span(0, length, .12, .56, .07, "#aec5be");
    span(0, length, .68, .06, .13, "#dce9df");
    const panels = Math.ceil(length / 2.8);
    for (let i = 1; i < panels; i++) {
      span(length * (i / panels - .5), .06, .12, .56, .11, "#728e85");
    }
  }

  function screeningLane(mesh, x) {
    const {checkpointZ, portalOffsetX, portalWidth} = securityQueue;
    const {offsetX, surfaceY, entryZ, exitZ} = securityBelt;
    const beltLength = entryZ - exitZ + .57;
    const beltZ = (entryZ + exitZ) / 2;
    const portalX = x + portalOffsetX;
    const leftPost = portalX - portalWidth / 2;
    const rightPost = portalX + portalWidth / 2;
    const beltX = x + offsetX;
    mesh.box(beltX, floor, beltZ, .84, .13, beltLength - .08, "#485e60");
    mesh.box(beltX, floor + .1, beltZ, .95, surfaceY - floor - .155, beltLength, "#667e7d");
    mesh.box(beltX, surfaceY - .055, beltZ, .76, .055, beltLength, "#3e5356");
    for (let z = exitZ - .15; z <= entryZ + .15; z += .2) {
      mesh.rect(beltX, surfaceY + .003, z, .71, .025, "#627b7c");
    }
    for (const side of [-1, 1]) {
      mesh.box(beltX + side * .49, floor, checkpointZ, .14, 1.15, .98, "#7f9993");
      mesh.box(beltX + side * .438, surfaceY - .061, beltZ, .064, .073, beltLength, "#abbab1");
      for (const dz of [-.31, .31]) {
        mesh.box(beltX + side * .563, floor + .33, checkpointZ + dz, .024, .325, .25, "#526f6c");
        for (let i = 0; i < 3; i++) {
          mesh.box(beltX + side * .577, floor + .395 + i * .061, checkpointZ + dz, .014, .025, .164, "#91a8a0");
        }
      }
    }
    mesh.box(beltX, surfaceY, checkpointZ, .84, .53, .54, ink);
    for (const side of [-1, 1]) {
      for (let flap = -2; flap <= 2; flap++) {
        mesh.box(beltX + flap * .143, surfaceY + .085, checkpointZ + side * .278, .124, .39, .035, "#536765");
      }
    }
    mesh.box(beltX, floor + 1.07, checkpointZ, 1.12, .09, .98, "#7f9993");
    mesh.box(beltX, floor + 1.14, checkpointZ, 1.16, .10, .98, "#dfe9e0");
    mesh.box(beltX + .541, floor + .82, checkpointZ + .23, .051, .177, .274, ink);
    mesh.box(beltX + .571, floor + .872, checkpointZ + .235, .016, .084, .168, "#7aa89c");
    for (const edge of [leftPost, rightPost]) {
      mesh.box(edge, floor, checkpointZ, .14, 1.62, .34, "#dfe9e0");
      mesh.box(edge, floor, checkpointZ, .17, .19, .37, frame);
    }
    mesh.box(portalX, floor + 1.54, checkpointZ, portalWidth + .19, .20, .38, "#dfe9e0");
    mesh.box(portalX, floor + 1.594, checkpointZ + .194, portalWidth * .63, .101, .025, ink);
    mesh.box(portalX - .071, floor + 1.624, checkpointZ + .209, .118, .037, .014, "#a9c8a3");
    mesh.box(portalX + .086, floor + 1.624, checkpointZ + .209, .046, .037, .014, "#dcb86f");
    mesh.rect(portalX, floor + .026, checkpointZ, portalWidth, 1.2, "#97b8ac");
  }

  function stationScene() {
    let deskIndex = 0;
    function unit(bank, group, color) {
      const {id, x, baseZ, z, turn, desks, front = group.front} = bank;
      const mesh = new Mesh();
      const start = baseZ - .32, end = front + (queueRows - 1) * queueSpacing + .24;
      mesh.rect(x, floor + .022, (start + end) / 2, group.width + .34, end - start, color);
      queue(mesh, x, {front, width: group.width});
      if (desks) {
        for (const deskX of desks) desk(mesh, deskX, baseZ, deskIndex++ % 2 ? "#87a5a2" : "#6c9b91");
      } else {
        screeningLane(mesh, x);
      }
      return {mesh, ...rotateModel(x, baseZ, turn, z), stationId: id, stationEquipment: true};
    }
    return [...checkInQueue.banks.map(bank => unit(bank, checkInQueue, "#d4d9ce")),
      ...securityQueue.banks.map(bank => unit(bank, securityQueue, "#cbd8d1"))];
  }

  function concourseDoor(mesh, x, z, width) {
    for (const offset of [-width / 2, width / 2]) mesh.box(x + offset, floor, z, .14, 1.48, .25, frame);
    mesh.box(x, floor + 1.43, z, width + .14, .16, .25, teal);
    mesh.rect(x, floor + .04, z, width, .65, "#8fb5ac");
  }

  // Only these meshes need to change as the gate slides along its wall.
  function gateConnections(editing = false) {
    const mesh = new Mesh();
    rearApron(mesh);
    const {x: laneX, z: laneZ, width, depth, stripeLeft, stripeRight} = taxiway;
    const a = airfieldPoint(airfield, stripeLeft, taxiwayZ), b = airfieldPoint(airfield, stripeRight, taxiwayZ);
    const mainTaxiway = new Mesh().rect(laneX, .013, laneZ, apronJoint ? depth : width, apronJoint ? width : depth, asphalt)
      .line([a.x, a.z], [b.x, b.z], .15, .018, paint);
    const objects = [{mesh, castShadow: false},
      {mesh: mainTaxiway, stationId: "taxiway", stationEquipment: true, castShadow: false}];
    if (apronJoint) {
      // Connect the existing apron to the perpendicular taxiway outside the stands.
      const lane = airfield.apronLane;
      mesh.rect(lane.x, .013, lane.z, lane.width, lane.depth, asphalt)
        .line([lane.stripeLeft, lane.z], [lane.stripeRight, lane.z], .15, .018, paint);
    }
    for (const {x, z, turn, taxiPath} of gates) {
      if (!turn) {
        const apronEnd = z - 11.25;
        if (layout.wings.length) {
          mesh.rect(x, .019, (taxiwayZ + z + 11.75) / 2, 22, z + 11.75 - taxiwayZ, apron);
        }
        const approach = apronJoint?.[0] ?? airfieldPoint(airfield, westLinkX, taxiwayZ).x;
        const approachX = x + (x < approach ? 9 : -9);
        mesh.path(curve([[approachX, taxiwayZ], [x, taxiwayZ], [x, apronEnd]]), .16, .03, paint);
        continue;
      }
      const lane = taxiPath.at(-1)[0];
      const route = [...taxiPath, [Math.sign(lane) * Math.min(Math.abs(lane) - 1, 42), taxiwayZ]];
      mesh.path(route, 7.4, .023, asphalt);
      mesh.path(route, .15, .032, paint);
    }

    for (const edge of layout.perimeter) {
      const {id, turn, fixed, spans} = edge;
      const alongX = !(turn % 2);
      const gaps = accessDoorGaps(layout, id);
      const lintels = [];
      for (const gate of gates.filter(gate => airportLayouts.gateWall(layout, gate)?.id === id)) {
        const [x, , z] = bridgePath(gate)[0];
        const at = alongX ? x : z;
        gaps.push([at - .72, at + .72]);
        lintels.push([x, z]);
      }
      const sections = wallSpanSections(spans, gaps);
      const variants = new Map();
      const byTurn = Array.from({length: 4}, (_, cameraTurn) => {
        const height = exteriorWallHeight(turn, editing, cameraTurn);
        if (!variants.has(height)) {
          const mesh = new Mesh();
          for (const [x, z] of lintels) {
            mesh.box(x, floor + 1.05, z, alongX ? 1.54 : .24, .19, alongX ? .24 : 1.54, pale);
          }
          for (const [start, end] of sections) {
            const middle = (start + end) / 2;
            wall(mesh, alongX ? middle : fixed, alongX ? fixed : middle, end - start, alongX, height);
          }
          variants.set(height, {mesh, stationId: id, stationEquipment: true});
        }
        return variants.get(height);
      });
      objects.push({...byTurn[0], cameraVariants: byTurn});
    }

    return objects;
  }

  function furnish(mesh, {variant, width, depth, seats}) {
    const box = (x, y, z, w, h, d, color) => mesh.box(x, floor + y, z, w, h, d, color);
    if (seats) {
      const pod = variant === "quietPod";
      const textile = pod ? "#798d76" : "#518b96";
      mesh.rect(0, floor + .044, 0, width, depth, pod ? "#b2ad8c" : "#6b9599");
      box(0, 0, -depth / 2 + .19, width - .04, pod ? 1.45 : .92, .3, pod ? "#baaa8b" : frame);
      if (pod) for (const side of [-1, 1]) {
        box(side * 1.4, 0, -.17, .2, 1.3, 1.73, "#baaa8b");
        box(side * 1.28, .42, -.2, .12, .72, 1.33, textile);
      }
      for (const x of seats) {
        box(x, 0, -.03, .86, .28, .83, frame);
        box(x, .28, .03, .91, .14, .79, textile);
        box(x, .38, -.39, .91, .52, .19, textile);
        if (!pod) {
          box(x + .55, .28, .03, .16, .35, .75, frame);
          box(x + .55, .63, .11, .16, .032, .17, ink);
          box(x + .55, .658, .09, .066, .011, .063, "#9ae5ba");
        }
      }
    } else if (variant === "playArea") {
      box(0, 0, 0, width - .02, .06, depth - .02, "#649398");
      for (const [index, x] of [-1.8, -.6, .6, 1.8].entries()) {
        box(x, .061, .99, 1.18, .012, 1.25, index % 2 ? "#87b5b4" : "#a0c5bc");
      }
      box(.6, .06, -.64, 1.08, .66, 1.23, "#dcb65e");
      for (const x of [-.02, 1.22]) box(x, .06, -.64, .13, 1.07, 1.23, "#be8054");
      for (let step = 0; step < 4; step++) {
        box(.6, .06, .95 - step * .22, .86, .16 + step * .14, .27, "#e6c375");
      }
      for (const [x, z, size, color] of [[-1.63, -.7, .53, "#d68670"], [-1.04, .03, .4, "#d5af60"], [1.89, .69, .45, "#9eabb9"]]) {
        mesh.ring(x, floor + .06, z, size, size * .93, .32 + size / 3, color, 8);
      }
      box(0, .06, -1.86, 5.3, .52, .18, "#9bb4aa");
    } else if (variant === "chair") {
      for (const x of [-.285, .285]) {
        box(x, .02, 0, .073, .235, .41, frame);
        box(x, 0, 0, .168, .042, .54, "#84968c");
      }
      box(0, .177, 0, .67, .067, .54, frame);
      box(0, .2, 0, .77, .14, .67, "#538395");
      box(0, .3, -.29, .77, .5, .14, "#427082");
      box(0, .363, -.209, .68, .38, .045, "#6a98a6");
      for (const x of [-.39,.39]) box(x, .27, 0, .08, .2, .56, "#d4b483");
    } else if (variant === "basin") {
      box(0, 0, 0, 1.1, .65, .67, teal);
      box(0, .65, 0, 1.2, .08, .76, white);
      mesh.ring(0, floor+.74, .02, .25, .24, .02, "#91babe");
      mesh.ring(0, floor + .759, .02, .174, .174, .006, "#a6c6c4", 12);
      mesh.ring(0, floor + .764, .021, .045, .045, .009, "#617978", 8);
      box(0, .73, -.25, .075, .22, .08, frame);
      box(0, .92, -.18, .08, .05, .18, frame);
      box(0, .78, -.36, 1, .84, .06, "#b8d5de");
      box(0, 1.04, -.325, .86, .525, .012, "#c9ddd9");
      box(0, .177, .336, .92, .38, .024, "#769d93");
      box(0, .453, .354, .16, .033, .019, "#d1ded3");
    } else if (variant === "dryer") {
      box(0, 0, -.12, .63, 1.47, .18, frame);
      box(0, .65, .02, .52, .62, .34, white);
      box(0, .76, .18, .38, .13, .05, ink);
      box(0, 1, .18, .15, .04, .06, teal);
      box(0, 1.21, .19, .35, .043, .018, "#c3d4c8");
    } else if (variant === "sign" || variant === "wcSign") {
      box(0, 0, 0, .67, .1, .45, frame);
      box(0, 0, 0, .12, 1.95, .12, frame);
      box(0, 1.56, 0, variant === "sign" ? 1.85 : 1.2, .84, .15, ink);
      if (variant === "sign") {
        box(0, 1.92, 0, 1.2, .12, .19, paint);
        for (let i=0;i<5;i++) for (const side of [-1,1]) box(.59-i*.075, 1.92+side*i*.065, 0, .13, .12, .2, paint);
      } else {
        for (const x of [-.23,.23]) {
          box(x, 2.13, 0, .14, .15, .19, white);
          box(x, 1.9, 0, .2, .19, .19, white);
          for (const dx of [-.06,.06]) box(x+dx, 1.7, 0, .07, .23, .19, white);
        }
        box(.23, 1.84, 0, .32, .12, .19, white);
      }
    } else if (variant === "planter") {
      box(0, 0, 0, 2.14, .45, .78, "#a57050");
      box(0, .41, 0, 2.2, .07, .84, "#d5b88f");
      for (let i=0;i<7;i++) {
        const x = (i-3)*.28;
        mesh.ring(x, floor+.47, 0, .24, .18, .32, "#54836a", 7);
        mesh.ring(x, floor+.77, i%2 ? .1 : -.11, .09, .11, .09, i%2 ? "#f3cd59" : "#f28577", 6);
      }
    } else if (variant === "sculpture") {
      box(0, 0, 0, 1.4, .28, 1.4, pale);
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 8;
        for (const side of [-1, 1]) {
          const r = .39 * side;
          mesh.ring(Math.cos(angle)*r, floor+.28+i*.15, Math.sin(angle)*r, .26, .24, .18, side > 0 ? teal : paint, 6);
        }
      }
    } else if (variant === "bin") {
      mesh.ring(0, floor, 0, .31, .36, .86, teal, 10);
      mesh.ring(0, floor + .04, 0, .324, .324, .078, frame, 10);
      mesh.ring(0, floor + .83, 0, .371, .367, .112, "#c9d6ca", 10);
      mesh.box(0, floor + .943, 0, .39, .013, .167, ink);
      mesh.box(0, floor + .5, .352, .181, .168, .013, "#b8d6bd");
      mesh.box(0, floor + .536, .361, .101, .03, .014, teal);
    }
  }

  function tileSeams(mesh) {
    const {left: originX, back: originZ} = layout.baseline;
    const height = floor + .013;
    // Clip the shared tile pattern to each piece of the floor, including partial tiles at the walls.
    function seams(min, max, origin, spacing, halfWidth, draw) {
      const first = Math.ceil((min - halfWidth - origin) / spacing);
      const end = (max + halfWidth - origin) / spacing;
      for (let index = first; index < end; index++) {
        const center = origin + index * spacing;
        const from = Math.max(min, center - halfWidth), to = Math.min(max, center + halfWidth);
        if (to > from) draw((from + to) / 2, to - from);
      }
    }
    for (const {left, right, back, front} of layout.footprint) {
      const x = (left + right) / 2, z = (back + front) / 2;
      seams(left, right, originX + .15, 1.9, .016, (center, width) =>
        mesh.rect(center, height, z, width, front - back, "#c5cec6"));
      seams(back, front, originZ + .12, 1.42, .017, (center, depth) =>
        mesh.rect(x, height, center, right - left, depth, "#c8cfc5"));
    }
  }

  const shopPalettes = {
    shop: {sign: "#286867", wood: "#486e68", base: "#d1e1d6", seam: "#a5bdb2", light: "#eff0d6"},
    gifts: {sign: "#b35e57", wood: "#995952", base: "#e5c8b1", seam: "#d1b299", light: "#f7e4c8"},
    books: {sign: "#605075", wood: "#735844", base: "#cbae8c", seam: "#a88b70", light: "#eee1c8"}
  };

  function merchandise(mesh, x, y, z, variant, index, angle = 0) {
    const colors = ["#d5a44f", "#ca755c", "#51807b", "#a38ab0", "#ebe4bd"];
    const color = colors[index % colors.length];
    if (variant === "books") {
      const height = .22 + .06 * (index % 3);
      mesh.box(x, y, z, .14 + .024 * (index % 2), height, .23, color, angle);
      mesh.box(x, y + height - .045, z, .145, .028, .235, "#f2e7cd", angle);
    } else if (variant === "gifts") {
      const height = .16 + .045 * (index % 3);
      mesh.box(x, y, z, .23, height, .22, color, angle);
      mesh.box(x, y + height, z, .245, .036, .235, color, angle);
      mesh.box(x, y + height + .035, z, .05, .02, .235, "#f5e7cc", angle);
      mesh.box(x, y + height + .036, z, .245, .02, .05, "#f5e7cc", angle);
    } else if (index % 3 === 0) {
      mesh.ring(x, y, z, .082, .077, .24, color, 8);
      mesh.ring(x, y + .24, z, .047, .047, .048, "#e8e3d4", 8);
    } else {
      mesh.box(x, y, z, .19, .19 + index % 2 * .095, .19, color, angle);
      mesh.box(x, y + .11, z, .195, .03, .195, "#efe3c3", angle);
    }
  }

  function shopShelf(mesh, shelf, variant, palette, sideways = false) {
    const {x, z} = shelf;
    const length = sideways ? shelf.depth : shelf.width;
    const depth = sideways ? shelf.width : shelf.depth;
    const pose = {x, z, turn: sideways ? 1 : 0};
    const angle = pose.turn * Math.PI / 2;
    const box = (dx, y, dz, width, height, depth, color) => {
      const at = localPoint(pose, dx, dz);
      mesh.box(at.x, floor + y, at.z, width, height, depth, color, angle);
    };
    box(0, 0, -.06, length, .22, depth - .07, palette.wood);
    box(0, .16, -depth / 2 + .08, length, 1.42, .13, palette.wood);
    for (const dx of [-(length - .15) / 2, (length - .15) / 2]) {
      box(dx, .16, 0, .11, 1.42, depth, palette.wood);
    }
    for (let row = 0; row < 3; row++) {
      const y = .26 + .43 * row;
      box(0, y, 0, length, .062, depth, palette.light);
      const count = Math.floor((length - .33) / (variant === "books" ? .21 : .3));
      for (let i = 0; i < count; i++) {
        const at = localPoint(pose, (i - (count - 1) / 2) * (variant === "books" ? .21 : .3), .04 + (i % 3) * .025);
        merchandise(mesh, at.x, floor + y + .062, at.z, variant, i + row * 7, angle);
      }
    }
  }

  function shopSign(mesh, z, variant, color) {
    const top = floor + 1.92;
    mesh.box(0, top, z, 1.35, .49, .14, color);
    const front = z + .085;
    if (variant === "books") {
      for (let i = 0; i < 3; i++) mesh.box(-.23 + i * .23, top + .08, front, .16, .26 + (i % 2) * .06, .05,
        ["#eee7c6", "#d4ac6f", "#c28671"][i]);
    } else if (variant === "gifts") {
      mesh.box(0, top + .08, front, .39, .25, .05, "#f1e1b7");
      mesh.box(0, top + .08, front + .03, .055, .27, .02, "#a45650");
      mesh.box(0, top + .29, front + .03, .4, .05, .02, "#a45650");
      for (const x of [-.105, .105]) mesh.box(x, top + .33, front, .13, .07, .05, "#f1e1b7");
    } else {
      mesh.box(0, top + .08, front, .34, .22, .06, "#e1ead1");
      for (const x of [-.09, .09]) mesh.box(x, top + .27, front, .04, .13, .04, "#e1ead1");
      mesh.box(0, top + .39, front, .21, .035, .04, "#e1ead1");
    }
  }

  function drawShop(mesh, shop) {
    const {variant, width, depth, walkIn} = shop;
    const palette = shopPalettes[variant];
    mesh.rect(0, floor + .043, 0, width, depth, palette.base);
    for (let z = -depth / 2 + .5; z < depth / 2 - .15; z += .5) {
      mesh.rect(0, floor + .045, z, width - .07, .023, palette.seam);
    }
    const {shelves, display, counter} = walkIn ? shopFixtures(shop) : {
      shelves: [{x: 0, z: -.61, width: 3.25, depth: .72}],
      counter: {x: .98, z: .48, width: 1.27, depth: .58}
    };
    for (const [index, shelf] of shelves.entries()) shopShelf(mesh, shelf, variant, palette, index === 1);
    const signZ = shelves[0].z;
    for (const x of [-width / 2 + .25, width / 2 - .25]) mesh.box(x, floor, signZ - .12, .13, 2.21, .14, palette.wood);
    mesh.box(0, floor + 1.62, signZ, width - .3, .13, .53, palette.sign);
    mesh.box(0, floor + 1.61, signZ + .24, width - .42, .045, .065, "#f5e6b3");
    shopSign(mesh, signZ, variant, palette.sign);
    if (display) {
      mesh.box(display.x, floor, display.z, display.width, .61, display.depth, palette.wood);
      mesh.box(display.x, floor + .61, display.z, display.width, .072, display.depth, palette.light);
      for (let i = 0; i < 4; i++) merchandise(mesh, display.x + (i - 1.5) * .29, floor + .682, display.z, variant, i);
    }
    const {x, z, width: w, depth: d} = counter;
    mesh.box(x, floor, z, w - .08, .85, d - .06, palette.sign);
    mesh.box(x, floor + .82, z, w, .12, d, palette.light);
    mesh.box(x + .09, floor + .94, z - d / 4, .36, .22, .085, "#364541");
    mesh.box(x + .09, floor + .94, z - d / 4 + .11, .38, .057, .31, "#515a50");
    merchandise(mesh, x - w * .28, floor + .94, z + d * .23, variant, 3);
  }

  function drawRestaurant(mesh, {width, depth, tables, counter}) {
    mesh.rect(0, floor + .043, 0, width, depth, "#d0a577");
    for (let z = -depth / 2 + .34; z < depth / 2; z += .34) {
      mesh.rect(0, floor + .045, z, width - .07, .023, "#b58c68");
    }
    const {x, z, width: w, depth: d} = counter;
    mesh.box(x, floor, z, w - .12, .86, d - .12, "#38645c");
    mesh.box(x, floor + .85, z, w, .12, d, "#eddfc7");
    const panels = Math.round(w / .72);
    for (let i = 0; i < panels; i++) {
      mesh.box(x - w / 2 + (i + .5) * w / panels, floor + .15, z + d / 2 - .05, .52, .64, .036, "#527970");
    }
    const servingStations = w > 10 ? [-w / 4, w / 4] : [0];
    for (const station of servingStations) {
      for (let i = 0; i < 5; i++) {
        const panX = station - 2.65 + i * .65;
        mesh.box(panX, floor + .97, z, .5, .06, .42, "#7b8580");
        mesh.ring(panX, floor + 1.04, z, .19, .17, .135, ["#bf8050", "#8c9b64", "#e9c78a"][i % 3], 10);
      }
      mesh.box(station + 2.18, floor + .97, z - .12, .98, .59, .58, "#848f89");
      mesh.box(station + 2.18, floor + 1.06, z + .18, .8, .35, .04, "#4d605a");
      for (const post of [-2.85, 2.85]) mesh.box(station + post, floor, -depth / 2 + .14, .13, 2.14, .14, "#655846");
      mesh.box(station, floor + 1.81, -depth / 2 + .14, 5.25, .33, .16, "#324d46");
      for (const dx of [-1.65, 0, 1.65]) {
        mesh.box(station + dx, floor + 1.86, -depth / 2 + .24, 1.38, .23, .048, "#f0dfb8");
        for (let line = 0; line < 3; line++) mesh.box(station + dx, floor + 1.9 + line * .056, -depth / 2 + .27,
          .68 + line * .1, .018, .015, "#67766a");
      }
    }
    for (const {x, z} of tables) {
      mesh.box(x, floor, z, .18, .66, .3, "#665548");
      mesh.box(x, floor + .65, z, 1.12, .112, .84, "#f4e7ce");
      for (const side of [-1, 1]) {
        mesh.box(x + side * .9, floor, z, .46, .36, .52, "#816247");
        mesh.box(x + side * .9, floor + .34, z, .47, .10, .54, "#749383");
        mesh.box(x + side * 1.19, floor + .27, z, .14, .52, .59, "#4b6d5f");
        mesh.ring(x + side * .3, floor + .762, z, .145, .145, .018, "#f9f3de", 12);
        mesh.ring(x + side * .32, floor + .762, z - .25, .04, .053, .102, "#87aaa6", 8);
      }
      mesh.box(x, floor + .762, z, .13, .13, .13, "#ccaa74");
    }
  }

  function coffeeCup(mesh, x, y, z, color, size = 1) {
    mesh.ring(x, y, z, .071 * size, .084 * size, .11 * size, color, 10);
    mesh.ring(x, y + .11 * size, z, .061 * size, .061 * size, .008, "#80543a", 10);
    mesh.box(x + .084 * size, y + .042 * size, z, .049 * size, .035 * size, .042 * size, color);
  }

  function drawCafe(mesh, {width, depth, counterX, counterWidth}) {
    const walnut = "#73523d", darkWood = "#583f33", cream = "#f2e1c4", green = "#3c6460";
    const dividerZ = -3.85, counterZ = -2.83;
    mesh.rect(0, floor + .025, 0, width, depth, "#c69b71");
    for (let row = 0, z = -depth / 2 + .23; z < depth / 2 - .14; row++, z += .43) {
      mesh.rect(0, floor + .027, z, width - .07, .39, ["#bf9169", "#cba17a", "#d1a780", "#c49870"][row % 4]);
      for (let x = -width / 2 + .8 + row % 3 * .73; x < width / 2 - .08; x += 2.5) {
        mesh.rect(x, floor + .029, z, .023, .4, "#a37c57");
      }
    }
    // The back display sits on the existing divider and all service equipment
    // stays on the counter, leaving the table approaches open.
    mesh.box(0, floor, dividerZ, width, .74, .21, darkWood);
    mesh.box(0, floor + .74, dividerZ, width, .065, .27, cream);
    for (let x = -width / 2 + .13; x < width / 2 - .08; x += .24) {
      mesh.box(x, floor + .08, dividerZ + .11, .12, .59, .035, walnut);
    }
    const menus = counterWidth > 6 ? 3 : 2;
    const menuWidth = menus * 1.28;
    const menuBottom = floor + 1.57;
    for (const x of [counterX - menuWidth / 2 + .05, counterX + menuWidth / 2 - .05]) {
      mesh.box(x, floor + .8, dividerZ, .088, .89, .11, darkWood);
    }
    mesh.box(counterX, menuBottom - .08, dividerZ, menuWidth + .08, .56, .16, green);
    for (let panel = 0; panel < menus; panel++) {
      const x = counterX - menuWidth / 2 + (panel + .5) * 1.28;
      mesh.box(x, menuBottom, dividerZ + .09, 1.13, .38, .045, "#2d4b48");
      mesh.box(x - .16, menuBottom + .295, dividerZ + .119, .63, .034, .02, "#d8bb7a");
      for (let line = 0; line < 3; line++) {
        const y = menuBottom + .095 + line * .063;
        mesh.box(x - .17, y, dividerZ + .12, .48 + .075 * (line % 2), .019, .02, cream);
        mesh.box(x + .35, y, dividerZ + .12, .15, .019, .02, "#d8bb7a");
      }
    }
    for (let x = counterX + counterWidth / 2 + .7; x < width / 2 - .4; x += 1.58) {
      mesh.box(x, floor + .805, dividerZ, .58, .18, .21, "#8b6348");
      for (let i = -1; i <= 1; i++) {
        mesh.ring(x + i * .17, floor + .96, dividerZ, .092, .073, .16 + (i === 0 ? .075 : 0),
          i ? "#63876e" : "#49735d", 6);
      }
    }

    mesh.box(counterX, floor, counterZ, counterWidth - .15, .64, .82, darkWood);
    mesh.box(counterX, floor + .13, counterZ + .409, counterWidth - .16, .5, .028, green);
    for (let x = counterX - counterWidth / 2 + .19; x < counterX + counterWidth / 2 - .12; x += .18) {
      mesh.box(x, floor + .145, counterZ + .429, .076, .464, .028, walnut);
    }
    mesh.box(counterX, floor + .63, counterZ, counterWidth + .06, .13, .98, cream);
    const worktop = floor + .76;
    const espressoX = counterX - counterWidth / 2 + 1.03;
    mesh.box(espressoX, worktop, counterZ, 1.25, .37, .52, "#8b9c97");
    mesh.box(espressoX, worktop + .31, counterZ + .265, 1.21, .15, .065, "#344649");
    mesh.box(espressoX, worktop, counterZ + .28, 1.29, .065, .22, "#536463");
    for (const dx of [-.31, .02, .35]) {
      mesh.box(espressoX + dx, worktop + .21, counterZ + .295, .11, .115, .1, "#394641");
      mesh.ring(espressoX + dx, worktop + .067, counterZ + .31, .063, .068, .093, cream, 10);
      mesh.ring(espressoX + dx, worktop + .37, counterZ - .055, .072, .079, .09, cream, 10);
    }
    mesh.ring(espressoX + .91, worktop, counterZ, .129, .116, .23, "#5a6f6a", 10);
    mesh.ring(espressoX + .91, worktop + .23, counterZ, .11, .14, .23, "#aa7b56", 10);
    const displayX = counterX + counterWidth / 2 - .99;
    mesh.box(displayX, worktop, counterZ, 1.54, .078, .66, walnut);
    mesh.box(displayX, worktop + .39, counterZ, 1.56, .055, .65, "#b9cfbf");
    for (const dx of [-.74, .74]) {
      for (const dz of [-.28, .28]) mesh.box(displayX + dx, worktop + .07, counterZ + dz, .044, .33, .045, "#9eb5ab");
    }
    mesh.box(displayX, worktop + .225, counterZ - .125, 1.46, .032, .39, "#cea580");
    for (let i = 0; i < 5; i++) {
      const x = displayX + (i - 2) * .265;
      mesh.ring(x, worktop + .079, counterZ + .1, .106, .083, .09, "#bf8b55", 8);
      mesh.ring(x, worktop + .257, counterZ - .115, .091, .065, .079, i % 2 ? "#e4ae70" : "#a46744", 8);
    }
    const checkoutX = displayX - 1.18;
    mesh.box(checkoutX, worktop, counterZ + .08, .37, .067, .28, "#677575");
    mesh.box(checkoutX, worktop + .067, counterZ + .03, .32, .25, .079, "#425451");
    mesh.box(checkoutX + .02, worktop + .114, counterZ + .074, .253, .146, .015, "#83a797");
  }

  function drawCafeTable(mesh) {
    mesh.ring(0, floor, 0, .225, .225, .055, "#54473a", 10);
    mesh.ring(0, floor + .055, 0, .103, .105, .55, "#665846", 8);
    mesh.ring(0, floor + .6, 0, .58, .58, .065, "#855e46", 12);
    mesh.ring(0, floor + .647, 0, .564, .564, .043, "#f0e4cc", 12);
    for (const side of [-1, 1]) {
      const z = side * .91;
      for (const x of [-.2, .2]) mesh.box(x, floor, z, .065, .34, .36, "#735542");
      mesh.box(0, floor + .28, z, .49, .105, .47, "#9b7457");
      mesh.box(0, floor + .361, z, .475, .065, .457, "#588379");
      mesh.box(0, floor + .31, side * 1.16, .48, .34, .105, "#6c5748");
      mesh.box(0, floor + .416, side * 1.105, .432, .206, .065, "#648d80");
    }
    mesh.ring(.19, floor + .69, .13, .145, .145, .022, "#f7efdd", 12);
    coffeeCup(mesh, .19, floor + .712, .13, "#97b4a9");
    mesh.box(-.19, floor + .69, -.12, .15, .055, .108, "#b87b55");
  }

  function terminal() {
    const mesh = new Mesh();
    const objects = [{mesh}];
    const equipment = (id, pose) => {
      const model = new Mesh();
      objects.push({mesh: model, ...pose, stationId: id, stationEquipment: true});
      return model;
    };
    const centerX = (terminalLeft + terminalRight) / 2;
    const centerZ = (terminalBackZ + terminalFrontZ) / 2;
    const width = terminalRight - terminalLeft;
    const depth = terminalFrontZ - terminalBackZ;
    const buildingCenter = (buildingLeft + buildingRight) / 2;
    const buildingWidth = buildingRight - buildingLeft;
    mesh.box(buildingCenter, .031, centerZ, buildingWidth + .1, .75, depth + .10, "#bdc9c1");
    mesh.box(buildingCenter, .46, centerZ, buildingWidth + .4, .32, depth + .34, "#ecede1");
    mesh.rect(buildingCenter, floor + .006, centerZ, buildingWidth, depth, warm);
    if (!customFloor) {
      const {checkpointZ} = securityQueue;
      mesh.rect(centerX, floor + .008, (terminalBackZ + checkpointZ) / 2, width, checkpointZ - terminalBackZ, "#dce7db");
      mesh.rect((cafeBoundaryX + terminalLeft) / 2, floor + .008, (checkpointZ + terminalFrontZ) / 2,
        cafeBoundaryX - terminalLeft, terminalFrontZ - checkpointZ, "#dce7db");
      mesh.rect(centerX, floor + .010, 17.1, width, 3.6, "#e9ece3");
    }
    for (const {left, right, back, front} of layout.footprint.slice(1)) {
      const x = (left + right) / 2, z = (back + front) / 2;
      mesh.box(x, .031, z, right - left + .1, .75, front - back + .1, "#bdc9c1");
      mesh.box(x, .46, z, right - left + .4, .32, front - back + .34, "#ecede1");
      mesh.rect(x, floor + .012, z, right - left, front - back, "#e4e9dd");
    }
    tileSeams(mesh);

    for (const gate of gates) {
      const {id, frame: pose, lounge: {left, right, benches}} = gate;
      const transform = {x: pose.x, z: pose.z, angle: gate.angle};
      const apronMesh = equipment(id, transform);
      if (gate.turn) apronMesh.rect(0, .022, -4.2, 21.8, 23.5, apron);
      standMarkings(apronMesh);
      bridge(apronMesh);
      const boarding = equipment(id, transform);
      const center = (left + right) / 2;
      boarding.rect(center, floor + .018, 11.8, right - left, 5.45, "#a6b9b7");
      boarding.rect(center, floor + .020, 14.36, right - left - .1, .11, "#e3e8d1");
      for (const dx of benches) {
        bench(boarding, dx, 10.25, "#628388");
        bench(boarding, dx, 12.8, "#55797d", -1);
      }
      boardingQueue(boarding);
      desk(boarding, gateDesk.x, gateDesk.z, teal);
      boarding.box(-6.12, floor + .94, 9.5, .09, 1.12, .09, frame);
      boarding.box(-6.12, floor + 1.8, 9.5, 1.5, .36, .14, ink);
      boarding.box(-6.12, floor + 1.89, 9.599, 1.22, .12, .06, paint);
    }

    const orientedEquipment = (id, x, z, turn) => {
      const model = new Mesh();
      objects.push({mesh: model, x, z, angle: turn * Math.PI / 2, stationId: id, stationEquipment: true});
      return model;
    };
    for (const {id, x, z, turn = 0} of sharedBenches) bench(orientedEquipment(id, x, z, turn), 0, 0, "#63836c");
    if (seatingNook && !customFloor) drawSeatingNook(mesh);
    if (restrooms?.lobbyEntryZ !== undefined) drawToiletLobbyBesideCheckIn(mesh);
    else if (restrooms?.direction === -1) drawEarlierConcourse(mesh);
    else if (restrooms) restroomLobby(mesh);

    if (!cafe.removed) drawCafe(orientedEquipment(cafe.id, cafe.x, cafe.z, cafe.turn), cafe);
    for (const {id, x, z, turn = 0, parent} of cafeTables) {
      drawCafeTable(orientedEquipment(parent ?? id, x, z, turn));
    }
    for (const fixture of layout.fixtures) {
      const {id, x, z, turn = 0} = fixture;
      furnish(orientedEquipment(id, x, z, turn), fixture);
    }
    for (const shop of shops) drawShop(orientedEquipment(shop.id, shop.x, shop.z, shop.turn ?? 0), shop);
    for (const restaurant of restaurants) drawRestaurant(orientedEquipment(restaurant.id, restaurant.x, restaurant.z, restaurant.turn ?? 0), restaurant);
    for (const {x, z, endX, endZ, material} of layout.floors) {
      const {color, seam} = airportLayouts.finishes[material];
      const cx = (x + endX) / 2, cz = (z + endZ) / 2;
      mesh.rect(cx, floor + .035, cz, endX - x, endZ - z, color);
      const spacing = material === "oak" ? .32 : 1;
      for (let i = z + spacing; i < endZ; i += spacing) mesh.rect(cx, floor + .037, i, endX - x, .022, seam);
      if (material !== "oak") for (let i = x + 1; i < endX; i++) mesh.rect(i, floor + .037, cz, .022, endZ - z, seam);
    }
    for (const {id, x, z, turn} of layout.doors) {
      const frame = orientedEquipment(id, x, z, turn);
      frame.rect(0, floor + .05, 0, 1.6, .65, "#69bba7");
      for (const side of [-1, 1]) frame.box(side * .8, floor, 0, .14, 1.3, .32, teal);
      frame.box(0, floor + 1.24, 0, 1.74, .14, .32, teal);
      frame.box(0, floor + 1.38, 0, .95, .04, .24, "#baffe3");
    }
    const screens = new Set(layout.interiorWalls.filter(wall => wall.screen).map(wall => wall.id));
    for (const {id, x, z, endX, endZ} of layout.solidWalls) {
      const length = Math.hypot(endX - x, endZ - z);
      if (!length) continue;
      const draw = screens.has(id) ? securityPartition : wall;
      draw(equipment(id), (x + endX) / 2, (z + endZ) / 2, length, z === endZ, 1.15);
    }

    return objects;
  }

  function tree(mesh, x, z, s) {
    mesh.ring(x, 0, z, .13 * s, .095 * s, .95 * s, "#726e53", 6);
    mesh.ring(x, .66 * s, z, .45 * s, .76 * s, .49 * s, "#56765c", 8);
    mesh.ring(x, 1.15 * s, z, .76 * s, .54 * s, .57 * s, "#6e8f6b", 8);
    mesh.ring(x - .09 * s, 1.54 * s, z - .065 * s, .53 * s, .15 * s, .9 * s, "#86a47d", 8);
    for (const [dx, dz, height, color] of [[.32, -.08, .58, "#74956e"], [-.24, .25, .47, "#7c9c74"]]) {
      mesh.ring(x + dx * s, 1.16 * s, z + dz * s, .345 * s, .21 * s, height * s, color, 7);
      mesh.ring(x + dx * s, (1.16 + height) * s, z + dz * s, .21 * s, .045 * s, .22 * s, color, 7);
    }
  }

  function tower(mesh, x, z) {
    mesh.box(x, .015, z, 6.4, .23, 6.4, "#b7beb0");
    mesh.ring(x, .22, z, 2.48, 2.37, .6, "#c2cec4", 8);
    mesh.box(x + .98, .225, z + 2.19, .91, .548, .1, "#668680");
    mesh.box(x + 1.15, .32, z + 2.246, .089, .032, .019, "#d4dfcf");
    mesh.box(x + .98, .763, z + 2.22, .98, .076, .41, "#879e9a");
    mesh.ring(x, .82, z, 1.58, 1.23, 6.72, "#b1c5bf", 8);
    mesh.box(x - 1.12, 1, z + .34, .10, 6.04, .51, "#759792");
    mesh.ring(x, 7.54, z, 1.42, 2.42, 1.13, "#a4b9b2", 8);
    mesh.ring(x, 8.67, z, 2.44, 2.44, .21, "#e4ebda", 8);
    mesh.ring(x, 8.88, z, 2.31, 2.5, 1.26, "#577f86", 8);
    for (let n = 0; n < 8; n++) {
      const angle = n * Math.PI / 4;
      const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
      mesh.face([[x + 2.314 * dx, 8.89, z + 2.314 * dz], [x + 2.505 * dx, 10.124, z + 2.505 * dz],
        [x + 2.505 * dx - .075 * dz, 10.124, z + 2.505 * dz + .075 * dx],
        [x + 2.314 * dx - .075 * dz, 8.89, z + 2.314 * dz + .075 * dx]], "#acc1b5", [dx, -.153, dz]);
    }
    mesh.ring(x, 10.14, z, 2.57, 2.46, .27, "#e3e9da", 8);
    mesh.ring(x, 10.41, z, .095, .065, 1.82, "#627578", 6);
    mesh.box(x, 11.79, z, 1.36, .11, .20, "#ca8062", .40);
    mesh.ring(x, 12.185, z, .095, .075, .113, "#c07565", 8);
  }

  function lamp(mesh, x, z, h, dual = false) {
    mesh.box(x, .025, z, .35, .21, .35, "#969e92");
    mesh.box(x, .2, z, .11, h, .11, frame);
    mesh.box(x, .195, z, .159, .57, .16, "#64827d");
    mesh.box(x, h + .16, z + (dual ? 0 : .36), .09, .12, dual ? 1.44 : .79, frame);
    for (const side of dual ? [-1, 1] : [1]) {
      mesh.box(x, h + .092, z + side * .72, .39, .147, .38, "#809d99");
      mesh.box(x, h + .067, z + side * .728, .326, .03, .302, "#e9e6c8");
      mesh.box(x, h + .233, z + side * .72, .26, .039, .275, "#abc1b4");
    }
  }

  function details() {
    const mesh = new Mesh();
    if (gates.some(gate => gate.turn === 3)) return mesh;
    const serviceX = buildingRight + (side === "east" ? 4.25 : 7.55);
    const servicePathWidth = serviceX + 3 - buildingRight;
    mesh.rect(buildingRight + servicePathWidth / 2, .018, 9.85, servicePathWidth, 3, "#a5ada1");
    mesh.box(serviceX, .02, 15, 6, .27, 8.9, "#b2b9ad");
    mesh.box(serviceX, .29, 14.25, 4.9, 2.4, 6.35, "#a2bab4");
    mesh.box(serviceX, 2.68, 14.25, 5.18, .25, 6.6, "#dce4d6");
    mesh.box(serviceX, 2.72, 14.25, 5.19, .083, 6.61, "#677d77");
    for (const z of [12.85, 14.5, 16.15]) {
      mesh.box(serviceX - 2.46, 1.38, z, .058, .58, 1.28, "#5f7d81");
      mesh.box(serviceX - 2.494, 1.6, z, .018, .049, 1.22, "#a1b7ab");
    }
    mesh.box(serviceX, .31, 17.43, 3.6, 1.66, .041, "#718c8d");
    for (let n = 0; n < 5; n++) mesh.box(serviceX, .6 + n * .24, 17.46, 3.55, .055, .035, "#b6c7bc");
    for (const x of [serviceX - 1.89, serviceX + 1.89]) {
      mesh.box(x, .31, 17.454, .094, 1.75, .085, "#657d78");
      mesh.box(x, .36, 17.504, .059, .23, .036, "#d4ab61");
    }
    mesh.box(serviceX, 2.035, 17.45, 3.91, .112, .157, "#647d77");
    mesh.box(serviceX + .19, 2.93, 13.12, 1.44, .295, 1.68, "#95a7a0");
    for (const z of [12.73, 13.47]) {
      mesh.ring(serviceX + .19, 3.222, z, .275, .275, .033, "#697f79", 10);
      mesh.box(serviceX + .19, 3.255, z, .39, .018, .06, "#b7c3b5");
    }
    return mesh;
  }

  function aircraft(livery) {
    const mesh = new Mesh();
    const body = "#f3f4e9", belly = "#bfced0", cabin = "#304f5e";
    const silver = "#cddbdc", rim = "#879ca4";
    const rings = [
      [-9, .10, .10, .16], [-8.25, .44, .43, .25], [-6.6, .94, .82, .11],
      [-4.8, 1.19, 1.11, 0], [5.1, 1.19, 1.11, 0], [6.9, 1.04, .98, -.12],
      [7.75, .78, .70, -.29], [8.48, .41, .42, -.39], [8.68, .09, .135, -.42]
    ];
    const sides = 24;
    const point = ([z, rx, ry, dy], a) => [rx * Math.cos(a), 1.73 + dy + ry * Math.sin(a), z];
    for (let i = 1; i < rings.length; i++) {
      for (let n = 0; n < sides; n++) {
        const a = n * 2 * Math.PI / sides, b = (n + 1) * 2 * Math.PI / sides;
        const steps = [point(rings[i - 1], a), point(rings[i - 1], b), point(rings[i], b), point(rings[i], a)];
        mesh.face(steps, n > 13 && n < 22 ? belly : body);
      }
    }
    for (const side of [-1, 1]) {
      const wing = [[side * .86, -.1], [side * 2.95, -.38], [side * 9.43, -5.16],
        [side * 9.2, -5.78], [side * 6.65, -5.12], [side * 1.06, -3.78]];
      mesh.flat(wing, 1.55, silver);
      for (let i = 1; i <= wing.length; i++) {
        const a = wing[i - 1], b = wing[i % wing.length];
        mesh.face([[a[0], 1.55, a[1]], [b[0], 1.55, b[1]], [b[0], 1.42, b[1]], [a[0], 1.42, a[1]]], rim);
      }
      mesh.face([[side * 9.02, 1.54, -5.02], [side * 9.38, 2.67, -5.43],
        [side * 9.66, 2.67, -5.99], [side * 9.18, 1.54, -5.75]], livery, [side * .6, .6, .17]);
      mesh.flat([[side * .24, -6.33], [side * 3.75, -8.39], [side * 3.71, -8.94],
        [side * .17, -8.43]], 2.03, silver);
      mesh.box(side * 3.0, 1.01, -.77, .43, .59, 1.51, "#a5b9bd");
      const u = side * 3.0;
      const tube = (r, a, z) => [u + r * Math.cos(a), 1.02 + r * Math.sin(a), z];
      for (let n = 0; n < 16; n++) {
        const a = n * Math.PI / 8, b = (n + 1) * Math.PI / 8;
        mesh.face([tube(.37, a, -2.05), tube(.37, b, -2.05), tube(.58, b, -.36), tube(.58, a, -.36)], body);
        mesh.face([tube(.58, a, -.36), tube(.58, b, -.36), tube(.52, b, .59), tube(.52, a, .59)], body);
        mesh.face([tube(.52, a, .59), tube(.52, b, .59), tube(.39, b, .61), tube(.39, a, .61)], rim, [0, 0, 1]);
      }
      mesh.face(Array.from({length: 16}, (_, n) => tube(.39, n * Math.PI / 8, .598)), "#293f49", [0, 0, 1]);
      mesh.box(side * .9, .10, -1.49, .28, .46, .43, ink);
      mesh.box(side * .9, .49, -1.49, .13, .51, .13, rim);

      for (let z = -5.1; z <= 5.27; z += .48) {
        const edge = side * (z < -4.7 ? 1.106 : 1.174);
        mesh.face([[edge, 1.89, z], [edge, 2.07, z], [edge, 2.085, z + .125],
          [edge, 1.9, z + .165]], cabin, [side, .13, 0]);
      }
      mesh.face([[side * 1.023, 2.08, 6.17], [side * .974, 2.28, 6.21],
        [side * .716, 2.19, 7.12], [side * .776, 1.94, 7.22]], cabin, [side, .3, .3]);
      mesh.face([[side * .08, 1.89, 7.74], [side * .08, 2.11, 7.42],
        [side * .663, 2.17, 7.17], [side * .726, 1.93, 7.34]], cabin, [side * .4, .4, .7]);
      mesh.face([[side * 1.075, cargoSillY, cargoHatchZ - .49], [side * 1.205, 1.68, cargoHatchZ - .49],
        [side * 1.205, 1.68, cargoHatchZ + .49], [side * 1.075, cargoSillY, cargoHatchZ + .49]], belly, [side, -.24, 0]);
      mesh.face([[side * 1.092, cargoSillY + .02, cargoHatchZ - .43], [side * 1.209, 1.63, cargoHatchZ - .43],
        [side * 1.209, 1.63, cargoHatchZ + .43], [side * 1.092, cargoSillY + .02, cargoHatchZ + .43]], cabin, [side, -.24, 0]);
    }
    mesh.box(0, .10, 5.55, .24, .36, .37, ink);
    mesh.box(0, .43, 5.55, .12, .61, .12, rim);
    for (const side of [-1, 1]) {
      mesh.face([[side * .133, 2.01, -6.1], [side * .062, 5.64, -8.02],
        [side * .049, 5.57, -9.43], [side * .12, 1.97, -8.86]], livery, [side, .1, .07]);
      mesh.face([[side * .097, 3.16, -7.02], [side * .072, 4.73, -8.14],
        [side * .069, 4.71, -8.65], [side * .097, 3.17, -7.57]], "#e1eee2", [side, .1, .05]);
    }
    return mesh;
  }

  function vehicle(tint, truck = false) {
    const mesh = new Mesh();
    const length = truck ? 2.45 : 2.05;
    mesh.box(0, .18, 0, .99, .47, length, tint);
    mesh.box(0, .63, truck ? .58 : -.09, .88, truck ? .63 : .38, truck ? .92 : 1.02, "#799da3");
    mesh.box(0, truck ? 1.25 : 1.01, truck ? .58 : -.09, .91, .09, truck ? .94 : 1.04, tint);
    if (truck) mesh.box(0, .56, -.58, .94, .62, 1.1, "#b9c5bb");
    for (const side of [-1, 1]) {
      for (const z of [-.65, .65]) mesh.box(side * .46, .03, z, .18, .37, .36, "#293e42");
      for (const z of [-.65, .65]) mesh.box(side * .545, .141, z, .023, .131, .131, "#9caeaa");
      mesh.box(side * .493, .27, 0, .033, .048, length - .24, "#4d6263");
      mesh.box(side * .446, .723, truck ? .64 : .02, .027, .043, .075, "#d5e1d6");
      mesh.box(side * .32, .46, length / 2, .16, .12, .025, "#ffffd8");
      mesh.box(side * .32, .47, -length / 2, .16, .10, .025, "#bd695e");
    }
    mesh.box(0, .27, length / 2 - .012, .35, .102, .05, "#687a79");
    mesh.box(0, .26, -length / 2 + .01, .77, .084, .05, "#768987");
    return mesh;
  }

  function baggageBeltScene() {
    if (!firstDesk) return [];
    const mesh = new Mesh();
    const drawBelt = (mesh, from, to) => {
      const [x, y, z] = from;
      const [nextX, nextY, nextZ] = to;
      const length = Math.hypot(nextX - x, nextZ - z);
      if (length < .001) return;
      const dx = .29 * (nextZ - z) / length;
      const dz = .29 * (x - nextX) / length;
      const a = [x + dx, y - .02, z + dz], b = [x - dx, y - .02, z - dz];
      const c = [nextX - dx, nextY - .02, nextZ - dz], d = [nextX + dx, nextY - .02, nextZ + dz];
      const below = ([px, py, pz]) => [px, py - .095, pz];
      mesh.face([a, b, c, d], "#667b7a", [0, 1, 0]);
      mesh.face([a, d, below(d), below(a)], "#acb8ae");
      mesh.face([b, below(b), below(c), c], "#acb8ae");
    };
    const start = deskBeltFeed(firstDesk.x, firstDesk.z).at(-1);
    const main = [start, ...sortingBeltTail];
    for (let i = 1; i < main.length; i++) drawBelt(mesh, main[i - 1], main[i]);
    if (sorterUnderfloor) {
      const [fromX, , z] = start;
      const [endX] = sortingBeltTail[0];
      // Flush access panels show the sorter without crossing the walking surface with a raised belt.
      mesh.line([fromX, z], [endX, z], .52, floor + .029, "#a5b6aa");
      for (let x = fromX + .46; x < endX; x += .92) mesh.rect(x, floor + .033, z, .035, .52, "#778d86");
    }
    const feeds = checkInDesks.map(({id, x, z, turn}) => {
      const [deskTop, outlet] = deskBeltFeed(x, z);
      const feed = new Mesh();
      drawBelt(feed, deskTop, outlet);
      if (sorterUnderfloor) {
        feed.box(outlet[0], floor, outlet[2], turn % 2 ? .38 : .64, .15, turn % 2 ? .64 : .38, "#667b7a");
        feed.rect(outlet[0], floor + .153, outlet[2], turn % 2 ? .26 : .48, turn % 2 ? .48 : .26, "#34494b");
      } else {
        feed.box(outlet[0], floor, outlet[2], .23, .36, .4, "#9cab9e");
      }
      return {mesh: feed, stationId: id, stationEquipment: true};
    });
    for (const z of [descentStartZ, (descentStartZ + descentEndZ) / 2, descentEndZ]) {
      const progress = (descentStartZ - z) / (descentStartZ - descentEndZ);
      const y = sortingBeltY + (baggageTransfer[1] - sortingBeltY) * progress;
      mesh.box(baggageTransfer[0], .04, z, .36, y - .13, .37, "#9cab9e");
    }
    return [{mesh}, ...feeds];
  }

  function suitcase(color) {
    return new Mesh().box(0, 0, 0, .47, .31, .52, color)
      .box(0, .31, 0, .46, .025, .105, "#a2aaa3")
      .box(0, .335, 0, .17, .053, .075, ink);
  }

  function baggageClaimHall() {
    const mesh = new Mesh();
    const {left, right, back, front, doorZ, doorWidth} = claimRoom;
    const x = (left + right) / 2;
    const z = (back + front) / 2;
    if (!customFloor) {
      mesh.rect(x, floor + .025, z, right - left, front - back, "#d0dfdd");
      for (let tileZ = back + 1.35; tileZ < front - .2; tileZ += 1.35) {
        mesh.rect(x, floor + .027, tileZ, right - left, .028, "#aebfbc");
      }
      for (let tileX = left + 1.45; tileX < right - .2; tileX += 1.45) {
        mesh.rect(tileX, floor + .028, z, .028, front - back, "#aebfbc");
      }
    }
    const hasDoor = !layout.placements["wall-claim-1"] && !layout.placements["wall-claim-2"];
    if (hasDoor && claimInsetX !== undefined) {
      concourseDoor(mesh, claimDoorX, back, doorWidth);
    } else if (hasDoor) {
      for (const edge of [doorZ - doorWidth / 2, doorZ + doorWidth / 2]) {
        mesh.box(claimDoorX, floor, edge, .25, 1.47, .14, frame);
      }
      mesh.box(claimDoorX, floor + 1.43, doorZ, .25, .16, doorWidth + .14, teal);
    }

    return mesh;
  }

  function accessDoorScene() {
    return layout.accessDoors.map(({id, x, z, turn, width}) => {
      const mesh = new Mesh();
      const half = width / 2;
      const fascia = id === "terminal-entrance" ? teal : frame;
      const depth = accessApproachLength;
      mesh.box(0, terrain, depth / 2, width, floor - terrain + .006, depth, pavement);
      mesh.rect(0, floor + .055, 0, width, .42, "#929f9a");
      for (const distance of [.54, 1.13]) mesh.rect(0, floor + .009, distance, width, .022, "#a5b1a6");
      const mullions = accessDoorMullions(width);
      for (const along of mullions) {
        mesh.rect(along, floor + .01, depth / 2 + .15, .022, depth - .3, "#a5b1a6");
        mesh.box(along, floor + .02, 0, .22, 2.22, .29, glass);
      }
      for (const jamb of [-half - .065, ...mullions, half + .065]) {
        mesh.box(jamb, floor, 0, .13, 2.25, .34, frame);
        mesh.box(jamb, floor + .12, .17, .09, 1.96, .035, "#8faead");
        mesh.box(jamb, floor + .88, .199, .12, .065, .025, white);
      }
      mesh.box(0, floor + 2.12, 0, width + .26, .25, .32, fascia);
      mesh.box(0, floor + 2.36, .37, width + .32, .12, 1.12, pale);
      const edges = [-half, ...mullions, half];
      for (let bay = 1; bay < edges.length; bay++) {
        mesh.box((edges[bay - 1] + edges[bay]) / 2, floor + 2.34, .52, .35, .025, .095, white);
      }
      return {mesh, x, z, angle: (turn + 2) % 4 * Math.PI / 2, stationId: id, stationEquipment: true};
    });
  }

  function claimSeatingScene() {
    return claimBenchGroups.map(({id, z: seatZ, direction, turn, center, benches}) => {
      const mesh = new Mesh();
      mesh.rect(center, floor + .031, seatZ, 8.28, 1.42, "#cbbda4");
      for (const {x, tint} of benches) bench(mesh, x, seatZ, tint, direction);
      mesh.ring(center + .1, floor, seatZ, .16, .12, .35, frame, 8);
      mesh.ring(center + .1, floor + .35, seatZ, .41, .41, .075, "#e4cba1", 12);
      return {mesh, ...rotateModel(center, seatZ, turn), stationId: id, stationEquipment: true};
    });
  }

  function drawEarlierConcourse(mesh) {
    const {checkpointZ} = securityQueue;
    mesh.rect((securityEndX + claimLeft) / 2, floor + .024, (checkpointZ + terminalFrontZ) / 2,
      claimLeft - securityEndX, terminalFrontZ - checkpointZ, "#dee5da");
    for (const x of [securityEndX + .7, claimLeft - .72]) planter(mesh, x, floor, 22.8, 1.18);
    mesh.rect(42.1, floor + .017, 11.9, 8.8, 4.2, "#b8c9bf");
    planter(mesh, 47.8, floor, 13.15, 1.3);
  }

  function drawSeatingNook(mesh) {
    const {x, z} = seatingNook;
    mesh.rect(x, floor + .024, z, 9.65, 6.9, "#c7d7ca");
    mesh.box(x, floor, z + .28, 1.7, .34, 2.45, "#8caa9c");
    mesh.box(x, floor + .34, z + .28, 1.8, .09, 2.53, "#c2cfc0");
    for (const [dx, dz, size] of [[-.24, -.46, .95], [.28, .24, 1.25], [-.16, .91, .83]]) {
      planter(mesh, x + dx, floor + .41, z + dz, size);
    }
  }

  function drawToiletLobbyBesideCheckIn(mesh) {
    const {lobbyEntryZ, aisleX, doorWidth} = restrooms;
    const doorLeft = aisleX - doorWidth / 2;
    const doorRight = aisleX + doorWidth / 2;
    const depth = terminalFrontZ - lobbyEntryZ;
    const middleZ = (lobbyEntryZ + terminalFrontZ) / 2;
    mesh.rect((securityEndX + claimLeft) / 2, floor + .024, middleZ, claimLeft - securityEndX, depth, "#dee5da");
    wall(mesh, securityEndX, middleZ, depth, false, 1.15);
    wall(mesh, (securityEndX + doorLeft) / 2, lobbyEntryZ, doorLeft - securityEndX, true, 1.15);
    wall(mesh, (doorRight + claimLeft) / 2, lobbyEntryZ, claimLeft - doorRight, true, 1.15);
    concourseDoor(mesh, aisleX, lobbyEntryZ, doorWidth);
    bench(mesh, securityEndX + 2.65, lobbyEntryZ + 1.15, "#789f97", 1);
    for (const x of [securityEndX + .72, claimLeft - 1.05]) planter(mesh, x, floor, lobbyEntryZ + 1.15, 1.05);
  }

  function restroomLobby(mesh) {
    const {doorZ, doorWidth, dividerZ, lobbyLeft = claimLeft, lobbyRight = claimRight} = restrooms;
    const doorX = restrooms.lobbyLeft ?? claimDoorX;
    const depth = dividerZ - terminalBackZ;
    const width = lobbyRight - lobbyLeft;
    const center = (lobbyLeft + lobbyRight) / 2;
    if (!customFloor) mesh.rect(center, floor + .03, (terminalBackZ + dividerZ) / 2, width, depth, "#dee5da");
    if (layout.placements["wall-lobby-1"] || layout.placements["wall-lobby-2"]) return;
    for (const offset of [-doorWidth / 2, doorWidth / 2]) mesh.box(doorX, floor, doorZ + offset, .26, 1.55, .15, teal);
    mesh.box(doorX, floor + 1.46, doorZ, .28, .22, doorWidth + .2, teal);
    mesh.rect(doorX, floor + .041, doorZ, .62, doorWidth, "#8fb5ac");

  }

  function drawRestroomStall({roomSize}) {
    const mesh = new Mesh();
    const left = -roomSize / 2, right = roomSize / 2, back = -roomSize, front = 0, mid = -roomSize / 2;
    const tile = "#dbdecf", partition = "#d3ddd4", door = "#507f80";

    mesh.rect(0, floor + .033, mid, roomSize, roomSize, tile);
    for (let seam = left + .45; seam < right; seam += .45) mesh.rect(seam, floor + .034, mid, .018, roomSize, "#bfc9bd");
    for (let seam = back + .45; seam < front; seam += .45) mesh.rect(0, floor + .034, seam, roomSize, .018, "#bfc9bd");
    mesh.box(0, floor, back + .08, roomSize, 1.12, .16, partition);
    for (const edge of [left + .06, right - .06]) {
      mesh.box(edge, floor, mid, .12, 1.12, roomSize, partition);
      mesh.box(edge, floor + 1.12, mid, .12, .055, roomSize, pale);
    }

    const leftJamb = -.57, rightJamb = .57;
    mesh.box((left + leftJamb) / 2, floor, front, leftJamb - left, 1.04, .14, partition);
    mesh.box((right + rightJamb) / 2, floor, front, right - rightJamb, 1.04, .14, partition);
    for (const edge of [leftJamb, rightJamb]) {
      mesh.box(edge, floor, front, .13, 1.53, .18, door);
      mesh.box(edge, floor + .196, .093, .057, .98, .025, "#6c9b97");
    }
    mesh.box(0, floor + 1.48, front, 1.26, .36, .2, door);
    mesh.rect(0, floor + .04, front, 1.1, .45, door);
    mesh.box(0, floor + 1.71, .11, .1, .08, .022, white);
    mesh.box(0, floor + 1.56, .11, .115, .12, .022, white);

    const sinkX = right - .45, sinkZ = -1.45;
    mesh.box(sinkX, floor, sinkZ, .75, .63, 1.05, "#8caeab");
    mesh.box(sinkX, floor + .63, sinkZ, .825, .1, 1.12, white);
    mesh.ring(sinkX, floor + .733, sinkZ, .232, .215, .023, "#9bb9b5", 12);
    mesh.ring(sinkX, floor + .757, sinkZ, .174, .174, .008, "#bbd3cb", 12);
    mesh.ring(sinkX, floor + .764, sinkZ, .043, .043, .008, "#678381", 8);
    mesh.box(sinkX + .25, floor + .734, sinkZ, .079, .175, .071, "#7b9593");
    mesh.box(sinkX + .196, floor + .882, sinkZ, .179, .037, .062, "#a8bcb8");
    mesh.box(sinkX, floor + .222, sinkZ + .527, .616, .344, .03, "#638c83");
    mesh.box(sinkX, floor + .47, sinkZ + .546, .139, .039, .023, "#cddbd1");
    if (roomSize > 3) {
      for (const x of [-.52,.52]) mesh.box(x, floor+.6, back+.65, .075, .08, 1.12, teal);
      mesh.box(left+.23, floor, mid, .32, .61, 1.4, pale);
    }
    mesh.box(0, floor, back + .29, .62, .61, .42, white);
    mesh.box(0, floor + .603, back + .29, .654, .046, .455, "#e8edde");
    mesh.box(.17, floor + .647, back + .26, .104, .019, .071, "#9eb3ad");
    const bowlZ = back + toiletBowlOffset;
    const bowlHeight = toiletSeatHeight - .024;
    mesh.ring(0, floor, bowlZ, .23, .32, bowlHeight, white, 10);
    mesh.ring(0, floor + bowlHeight, bowlZ, .301, .294, .024, "#e5e9e1", 12);
    mesh.ring(0, floor + toiletSeatHeight - .007, bowlZ, .214, .207, .008, "#9eb9b5", 12);
    mesh.ring(0, floor + toiletSeatHeight, bowlZ, .137, .137, .007, "#bfd4cb", 10);
    return mesh;
  }

  function baggageCarousel({number, left, right, z, radius, height, loop, feed}) {
    const mesh = new Mesh();
    const centerX = (left + right) / 2;
    mesh.rect(centerX, floor + .032, z - .35, right - left + 2.5, 2.35, "#b9ceca");
    mesh.box(centerX, floor, z, right - left, .40, (radius + .36) * 2, "#a9bcb7");
    for (const x of [left, right]) mesh.ring(x, floor, z, radius + .36, radius + .36, .40, "#a9bcb7", 16);
    const outline = loop.map(([x, , z]) => [x, z]);
    mesh.path(outline, .72, height - .015, "#d3ddd5");
    mesh.path(outline, .58, height - .008, "#46595b");
    for (const side of [-1, 1]) {
      mesh.box(centerX, floor + .047, z + side * (radius + .36), right - left, .248, .032, "#859d98");
      for (let x = left + .32; x < right; x += .69) {
        mesh.box(x, floor + .080, z + side * (radius + .377), .026, .176, .021, "#65837d");
      }
    }
    for (const [end, direction] of [[left, -1], [right, 1]]) {
      for (let spoke = 1; spoke < 8; spoke++) {
        const a = (spoke / 8 - .5) * Math.PI;
        const point = distance => [end + direction * Math.cos(a) * distance, z + Math.sin(a) * distance];
        mesh.line(point(radius - .263), point(radius + .263), .023, height - .003, "#637779");
      }
    }
    for (let x = left; x <= right; x += .26) {
      for (const edge of [-1, 1]) mesh.rect(x, height - .004, z + edge * radius, .024, .54, "#637779");
    }
    const [chute, foot] = feed;
    const feedZ = chute[2];
    mesh.box(chute[0] + .35, floor, feedZ, .82, .96, .96, "#7d9b96");
    mesh.box(chute[0] + .35, floor + .96, feedZ, .86, .07, 1, pale);
    const hatchX = chute[0] - .065;
    mesh.box(hatchX, height + .42, feedZ, .05, .19, .56, "#506964");
    for (let strip = -2; strip <= 2; strip++) {
      mesh.box(hatchX - .026, height + .405, feedZ + strip * .128, .02, .215, .046, "#617e74");
    }
    mesh.face([[chute[0], chute[1] - .02, feedZ + .31], [chute[0], chute[1] - .02, feedZ - .31],
      [foot[0], foot[1] - .02, feedZ - .31], [foot[0], foot[1] - .02, feedZ + .31]], "#526769");
    mesh.rect((foot[0] + right) / 2, height - .012, feedZ, foot[0] - right, .58, "#526769");

    const signZ = z + 1.55;
    const digits = String(number);
    const spacing = Math.min(.329, 1.16 / digits.length);
    mesh.rect(centerX, floor + .029, signZ, Math.max(.83, spacing * digits.length + .24), .9, teal);
    for (const [index, digit] of [...digits].entries()) {
      for (const segment of digitSegments[digit]) {
        const line = digitStrokes[segment].map(([u, v]) => [
          centerX + (index - (digits.length - 1) / 2 + (u - .5) * .7) * spacing, signZ + (v - 1) * .256
        ]);
        mesh.line(...line, .052, floor + .03, white);
      }
    }
    return mesh;
  }

  function claimedSuitcase(color) {
    return new Mesh().box(-.28, .11, -.13, .23, .33, .18, color)
      .box(-.28, .44, -.13, .11, .055, .044, ink);
  }

  function baggageTrain() {
    const yellow = "#e7ab53";
    const tug = new Mesh().box(0, .18, 0, 1.2, .35, 1.85, yellow)
      .box(0, .53, -.26, .82, .23, .66, "#4b6c73")
      .box(0, .76, -.26, .86, .055, .7, yellow)
      .box(0, .2, -1.02, .25, .1, .31, ink);
    const trailer = new Mesh().box(0, .17, 0, 1.18, .26, 1.70, "#a78550")
      .box(0, .29, .96, .16, .11, .46, ink)
      .box(0, .29, -.96, .18, .11, .3, ink);
    for (const side of [-1, 1]) {
      for (const z of [-.57, .57]) {
        tug.box(side * .57, .02, z, .21, .34, .34, ink);
        trailer.box(side * .5, .02, z, .21, .32, .30, ink);
      }
      trailer.box(side * .55, .42, 0, .07, .17, 1.7, yellow);
    }
    return {tug, trailer};
  }

  function baggageLoader() {
    const [foot, hatch] = luggageToAircraft(0).slice(-2);
    const length = Math.hypot(hatch[0] - foot[0], hatch[2] - foot[2]);
    const yellow = "#e7ab53";
    const truck = new Mesh().box(0, .13, length * .35, 1.34, .22, length * .76, yellow)
      .box(.68, .35, length * .35, .50, .48, .75, "#4c6d75")
      .box(.68, .83, length * .35, .55, .08, .79, yellow)
      .box(0, .32, length * .65, .60, .49, .23, "#81918b");
    const lower = foot[1] - .022, upper = hatch[1] - .022;
    truck.face([[-.46, lower, 0], [-.46, upper, length], [.46, upper, length], [.46, lower, 0]], "#344e54", [0, 1, 0]);
    for (const side of [-1, 1]) {
      for (const z of [.24, length * .65]) truck.box(side * .63, .025, z, .22, .32, .43, ink);
      const x = side * .46;
      truck.face([[x, lower - .085, 0], [x, upper - .085, length], [x, upper + .095, length],
        [x, lower + .095, 0]], yellow, [side, 0, 0]);
    }
    const roller = new Mesh().box(0, 0, 0, .89, .027, .073, "#7f9696");
    const crew = [-.10, .10].map(stride => traveler("#efaf47", "#bb896a", stride, false)
      .box(0, .36, 0, .29, .055, .30, "#e7e4c7")
      .box(-.14, .46, .18, .095, .088, .31, "#efaf47")
      .box(.14, .46, .18, .095, .088, .31, "#efaf47")
      .box(0, .69, .04, .24, .075, .26, yellow));
    return {truck, roller, crew};
  }

  const carryOnOffset = [.22, .02, -.12];

  function carryOn(mesh, tint, x = 0, y = 0, z = 0) {
    return mesh.box(x, y, z, .24, .26, .27, tint).box(x, y + .26, z, .10, .042, .055, ink);
  }

  function carryOnPosition(person) {
    const [x, y, z] = person.position;
    const [side, height, behind] = carryOnOffset;
    const c = Math.cos(person.angle), s = Math.sin(person.angle);
    return [x + side * c + behind * s, y + height, z - side * s + behind * c];
  }

  function traveler(tint, skin, stride = 0, withBag = true) {
    const mesh = new Mesh();
    mesh.ring(0, -.014, 0, .22, .22, .019, "#a8b2a9", 6);
    mesh.box(-.081, Math.max(0, stride) * .27, stride, .109, .31, .137, "#475458");
    mesh.box(.081, Math.max(0, -stride) * .27, -.01 - stride, .109, .32, .137, "#454f54");
    mesh.ring(0, .26, 0, .154, .205, .31, tint, 6);
    mesh.ring(0, .57, .013, .113, .111, .14, skin, 8);
    mesh.ring(0, .69, .005, .11, .08, .058, "#4d5146", 7);
    if (withBag) carryOn(mesh, tint, ...carryOnOffset);
    return mesh;
  }

  function seatedTraveler(tint, skin, bend = 1, withBag = true) {
    const mesh = new Mesh();
    const blend = (from, to) => from + (to - from) * bend;
    for (const x of [-.085, .085]) {
      mesh.box(x, blend(.23, .29), .107 * bend, .12, .10, blend(.137, .29), "#475458");
      mesh.box(x, .025, .244 * bend, .10, .32, .13, "#475458");
      mesh.box(x, .018, .285 * bend, .12, .07, .18, "#3f4b50");
    }
    mesh.ring(0, blend(.26, .326), -.044 * bend, .15, .185, blend(.31, .191), tint, 6);
    mesh.ring(0, blend(.57, .516), blend(.013, -.03), .113, .111, blend(.14, .119), skin, 8);
    mesh.ring(0, blend(.69, .627), blend(.005, -.038), .11, .08, blend(.058, .047), "#4d5146", 7);
    if (withBag) carryOn(mesh, tint, .27, .01, -.17);
    return mesh;
  }

  function staffMember(jacket, trim, skin, hair, working) {
    const mesh = new Mesh();
    mesh.ring(0, .013, 0, .23, .18, .007, "#a8b5aa", 8);
    for (const x of [-.082, .082]) {
      mesh.box(x, .019, .027, .127, .066, .209, "#344247");
      mesh.box(x, .07, 0, .113, .42, .137, "#3e4c54");
    }
    mesh.ring(0, .44, 0, .161, .206, .37, jacket, 8);
    mesh.ring(0, .795, 0, .064, .064, .073, skin, 8);
    mesh.ring(0, .84, .011, .113, .107, .172, skin, 10);
    mesh.ring(0, .972, -.011, .121, .111, .077, hair, 9);
    mesh.box(0, .884, -.07, .176, .112, .074, hair);
    mesh.box(0, .613, .127, .054, .165, .02, "#ede8d9");
    mesh.box(0, .61, .145, .033, .102, .018, trim);
    mesh.box(.098, .682, .136, .062, .044, .018, "#e8e2cb");
    for (const side of [-1, 1]) {
      const x = side * .162;
      mesh.box(x, .612, 0, .104, .177, .135, jacket);
      mesh.box(x, .764, .014, .104, .029, .105, trim);
      if (working) {
        mesh.box(x, .612, .105, .093, .089, .213, jacket);
        mesh.box(x, .613, .22, .084, .071, .074, skin);
      } else {
        mesh.box(x, .452, .027, .097, .181, .106, jacket);
        mesh.box(x, .416, .042, .083, .064, .09, skin);
      }
    }
    return mesh;
  }

  function staffStations() {
    const appearances = [["#bd8968", "#433c38"], ["#e0b18d", "#57453d"], ["#986849", "#353635"]];
    function post(x, z, angle, jacket, trim, appearance) {
      const [skin, hair] = appearances[appearance % appearances.length];
      return {x, y: floor, z, angle, castShadow: false,
        idle: staffMember(jacket, trim, skin, hair, false), working: staffMember(jacket, trim, skin, hair, true)};
    }
    const checkIn = new Map(checkInQueue.banks.map((bank, index) => [bank.id, bank.desks.map((deskX, desk) => {
      const [x, z] = stationPoint(bank, deskX + .31, bank.baseZ - .77);
      return post(x, z, bank.turn * Math.PI / 2, "#34736d", "#dbac55", index + desk);
    })]));
    const security = new Map(securityQueue.banks.map((bank, index) => {
      const [x, z] = stationPoint(bank, bank.x + securityBelt.offsetX - .87, bank.baseZ + .83);
      return [bank.id, [post(x, z, (bank.turn + 1) * Math.PI / 2, "#45637c", "#adbfc3", index + 1)]];
    }));
    const atGate = gates.map((gate, index) => {
      const [x, , z] = gatePoint(gate, gateDoor + .87, gateDesk.z);
      return post(x, z, gate.angle - Math.PI / 3, "#61516f", "#d5ab69", index + 2);
    });
    return {checkIn, security, gates: atGate};
  }

  function staffActors(stations, flow, staffedFlights, now) {
    const actors = [];
    function show({idle, working, ...pose}, busy) {
      actors.push({...pose, mesh: busy ? working : idle});
    }
    for (const type of ["checkIn", "security"]) {
      for (const bank of flow[type]) {
        if (bank.status === "closed") continue;
        const posts = stations[type].get(bank.id) ?? [];
        const busy = bank.service && bank.service.finishesAt !== null;
        for (const post of posts) show(post, busy);
      }
    }
    for (const flight of staffedFlights) {
      const post = stations.gates[flight.gate];
      if (post) show(post, flow.boarding[flight.gate].scanUntil > now);
    }
    return actors;
  }

  const terminalPaths = {
    queueRows, queueSpacing, bridgePath, boardingPath, boardingExit: bridgePath, arrivalPath, gatePoint, loungeSeats, sharedSeats, cafeSeats,
    concessions, decorations,
    cafeDoorX, cafeLabel, restaurantLabels, entrance, airsideExit, screenedWalkingMap: screened,
    restroomStalls,
    restroomLabel: restroomStalls[0] ? [restroomStalls[0].position[0], floor + 2.6, restroomStalls[0].position[2]] : null,
    drawnWalls: layout.drawnWalls, walkingMap,
    concourseLeft, concourseRight, corridorZ: layout.corridorZ, terminalBackZ, terminalFrontZ, buildingLeft, buildingRight,
    checkIn: checkInQueue,
    security: securityQueue
  };

  function drawSecurityBag(moving, tray, mesh, person, now) {
    const {from, beltX, lane, startAt, placedAt, scannedAt, pickupAt} = person.securityBag;
    const {surfaceY, entryZ, exitZ} = securityBelt;
    const trayHeight = .05;
    const beltPoint = z => {
      const [px, pz] = lane ? stationPoint(lane, beltX, z) : [beltX, z];
      return [px, surfaceY + trayHeight, pz];
    };
    const angle = (lane?.turn ?? 0) * Math.PI / 2;
    const loading = now < placedAt;
    const pickingUp = now >= pickupAt - .22;
    const progress = loading ? (now - startAt) / (placedAt - startAt)
      : pickingUp ? Math.min(1, (now - pickupAt + .22) / .22)
        : Math.min(1, (now - placedAt) / (scannedAt - placedAt));
    let position;
    if (loading || pickingUp) {
      const start = loading ? from : beltPoint(exitZ);
      const end = loading ? beltPoint(entryZ) : carryOnPosition(person);
      position = start.map((value, i) => value + (end[i] - value) * progress);
      position[1] += .12 * Math.sin(Math.PI * progress);
    } else {
      position = beltPoint(entryZ + (exitZ - entryZ) * progress);
    }
    const [x, y, z] = position;
    if (!loading && !pickingUp) moving.push({mesh: tray, x, y: surfaceY, z, angle, castShadow: false});
    moving.push({mesh, x, y, z, angle: loading || pickingUp ? person.angle : Math.PI + angle, castShadow: false});
  }

  function restroomSeatPose(outfit, person, now) {
    const visit = person.restroomVisit;
    if (!visit?.sits || visit.leaveAt === null || visit.leaving) return null;
    const timeLeft = visit.leaveAt - now;
    const elapsed = visit.duration - timeLeft;
    const turnTime = .28;
    const sitTime = .48;
    const turn = Math.min(1, Math.max(0, elapsed / turnTime));
    const progress = Math.max(0, Math.min(1, (elapsed - turnTime) / sitTime, timeLeft / sitTime));
    const eased = progress * progress * (3 - 2 * progress);
    const [x, y, z] = person.position.map((value, axis) => value + (visit.stall.seatedPosition[axis] - value) * eased);
    const steps = outfit.restroomSitting;
    const mesh = steps[Math.round(progress * (steps.length - 1))];
    return {mesh, x, y, z, angle: (visit.stall.exitAngle ?? 0) + Math.PI * (1 - turn), castShadow: false};
  }

  function passengerActors(outfits, occupancy, claimedLuggage, securityTray, now) {
    const moving = [];
    for (const {person, flight} of occupancy.visible) {
      const style = person.index * 5 + flight.airline * 3;
      const outfit = outfits[style % outfits.length];
      const walking = person.securityBag ? outfit.screening : outfit;
      const phase = person.distance / .72 % 1;
      const mesh = person.seated ? outfit.seated
        : person.moving ? walking.steps[Math.floor(phase * walking.steps.length)] : walking.idle;
      const [x, y, z] = person.position;
      const pose = {x, y, z, angle: person.angle, castShadow: false};
      moving.push(restroomSeatPose(outfit, person, now) ?? {mesh, ...pose});
      if (person.securityBag) drawSecurityBag(moving, securityTray, outfit.carryOn, person, now);
      if (person.claimedBag !== undefined) moving.push({mesh: claimedLuggage[person.claimedBag], ...pose});
    }
    return moving;
  }

  function terminalScene({includeConnections = true, editing = false} = {}) {
    return [
      {mesh: ground(), castShadow: false},
      ...(includeConnections ? gateConnections(editing) : []),
      ...groundEquipment(),
      ...landscapeScene(),
      ...groundsScene(),
      runway(),
      ...terminal(),
      ...stationScene(),
      {mesh: baggageClaimHall()},
      ...accessDoorScene(),
      ...claimSeatingScene(),
      {mesh: details()},
      ...baggageBeltScene(),
      ...baggageClaim.carousels.map(carousel => {
        const {carousel: geometry = carousel, x, z, angle} = carousel.model ?? {};
        return {mesh: baggageCarousel(geometry), x, z, angle, facilityId: carousel.id, stationId: carousel.id, stationEquipment: true};
      }),
      ...layout.restroomStalls.map(stall => ({mesh: drawRestroomStall(stall), x: stall.x, z: stall.frontZ,
        angle: stall.turn * Math.PI / 2, facilityId: stall.id, stationId: stall.id, stationEquipment: true}))
    ];
  }

  function scene() {
    const fixed = terminalScene();
    const cars = [
      vehicle("#7da5ad"),
      vehicle("#e0e4d6"), vehicle("#bb7e6c"), vehicle("#719692")
    ];
    const serviceVan = vehicle("#e4b260", true);
    const fleet = gates.map(gate => ({mesh: serviceVan, ...localPoint(gate.frame, -8.8, -.4), angle: gate.angle - .24}));
    for (let i = 0; i < 12; i++) {
      if (i % 4 === 2) continue;
      const [x, z] = rotateOffset(-16.1 + i * 2.6, 1.8, parking.turn);
      fleet.push({mesh: cars[i % cars.length], x: parking.x + x, y: streetLevel, z: parking.z + z,
        angle: Math.PI + (parking.turn ?? 0) * Math.PI / 2});
    }
    const traffic = Array.from({length: 5}, (_, i) => {
      const direction = i < 3 ? 1 : -1;
      const [dx, dz] = rotateOffset(direction, 0, road.turn);
      return {mesh: cars[i % cars.length], ...localPoint(road, 0, direction > 0 ? -1.65 : 1.45), y: streetLevel,
        angle: (direction + (road.turn ?? 0)) * Math.PI / 2, dx, dz, offset: i * 22, span: road.width};
    });
    const outfits = ["#b66e5e", "#4b807e", "#c9a354", "#ece1ce", "#556e89", "#81936c", "#906d81"]
      .map((tint, i) => {
        const skin = ["#e5b896", "#bb8462", "#d19d7c", "#99684f"][i % 4];
        const walking = withBag => ({idle: traveler(tint, skin, 0, withBag), steps: Array.from({length: 8}, (_, phase) =>
          traveler(tint, skin, Math.sin(phase * Math.PI / 4) * .15, withBag))});
        const screening = walking(false);
        const restroomSitting = [screening.idle, ...Array.from({length: 4}, (_, frame) =>
          seatedTraveler(tint, skin, (frame + 1) / 4, false))];
        return {...walking(true), screening, seated: seatedTraveler(tint, skin), restroomSitting, carryOn: carryOn(new Mesh(), tint)};
      });
    const highlight = new Mesh().path([[-10.7, 5.45], [-10.7, -11.3], [-8.8, -15],
      [8.8, -15], [10.7, -11.3], [10.7, 5.45]], .23, .05, "#b6e0b3");
    const securityHighlight = new Mesh().ring(0, .036, 0, .31, .31, .018, "#89c995", 10);
    const securityTray = new Mesh().box(0, 0, 0, .62, .05, .56, "#b2c9c3");
    const luggage = baggageColors.map(suitcase);
    return {fixed: [...fixed, ...fleet], traffic, outfits, staff: staffStations(), highlight, securityHighlight, securityTray, luggage,
      claimedLuggage: baggageColors.map(claimedSuitcase), baggageLoader: baggageLoader(), baggageTrain: baggageTrain()};
  }

  return {gates, aircraft, scene, terminalScene, gateConnections, passengerActors, staffActors, carryOnPosition, terminalPaths, floor, runwayX, runwayZ, taxiwayZ, westLinkX, eastLinkX,
    airfieldTurn, apronJoint, airfieldPose, runwayName, holdingPosition, movedAlong,
    mapBounds: airfieldTurn % 2 || road.turn % 2 || movedAlong || layout.placements.runway || layout.placements.taxiway || layout.grounds.length
      ? airportLayouts.airportBounds(layout) : null,
    luggageFromDesk, luggageToAircraft,
    baggageClaim, baggageColors};
}
