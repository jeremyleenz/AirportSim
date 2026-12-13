"use strict";

const airportLayouts = (() => {
  const regional = {
    airfield: {runwayZ: -46, taxiwayZ: -23.2, standZ: -4.75, apronLeft: -42.5, apronRight: 42.5},
    terminal: {floor: .78, left: -37.95, right: 37.95, back: 8.18, front: 28.91, cafeBoundaryX: -13.1, cafeDoorX: -14.48},
    gates: [{id: "A01", x: -25}, {id: "A02", x: 0}, {id: "A03", x: 25}],
    checkIn: {
      front: 22.14, width: 4.95, deskZ: 21.25, sortingZ: 20.14, beltDescent: [15.6, 8.1],
      transfer: [39.2, .22, 6.15],
      banks: [
        {id: "check-in-1", x: 18, deskOffsets: [-2.2, 1.23]},
        {id: "check-in-2", x: 25.2, deskOffsets: [-2.54, .89]},
        {id: "check-in-3", x: 32.5, deskOffsets: [-2.98, .45]}
      ]
    },
    security: {
      front: 23.25, width: 4.3, checkpointZ: 20.7, portalOffsetX: 1.05, portalWidth: .88, exitZ: 19.10,
      belt: {offsetX: -.75, surfaceHeight: .615, entryZ: 22.61, exitZ: 19.44},
      banks: [{id: "security-1", x: -7.2}, {id: "security-2", x: -.7}, {id: "security-3", x: 5.8}]
    },
    baggageClaim: {
      side: "west", outerX: -52.4, doorZ: 17.7, doorWidth: 2.5, exitX: -39.8, exitWidth: 1.65,
      benchRows: [{z: 15.32, direction: 1}, {z: 21.67, direction: -1}],
      standingRows: [16.22, 16.77, 18.6, 19.14, 19.68, 20.22],
      carousels: [
        {id: "carousel-1", number: 1, x: -50.6, z: 25.05},
        {id: "carousel-2", number: 2, x: -50.6, z: 12.35}
      ]
    },
    sharedBenches: [-12.5, 12.5].flatMap((x, side) => [9.75, 11.75, 13.75].map((z, row) =>
      ({id: "shared-bench-" + (side * 3 + row + 1), x, z}))),
    cafeTables: [-30.8, -27.2, -23.6, -20.0, -16.8].map((x, index) =>
      ({id: "cafe-table-" + (index + 1), x, z: x < -25 ? 24.25 : 23.35}))
  };
  const stationSpacing = 3.6;
  const queueWidth = 2.95;
  const queueRows = 9, queueSpacing = .47;
  const corridorZ = 27.77;
  const deskAislePadding = .35;
  const [leftLaneX, middleLaneX, rightLaneX] = [-2, -1, 0].map(offset => -3.15 + offset * stationSpacing);
  const [leftDeskX, middleDeskX, rightDeskX] = [0, 1, 2].map(offset => 3.45 + offset * stationSpacing);
  const starter = {
    ...regional,
    airfield: {...regional.airfield, apronRight: 26.5},
    terminal: {...regional.terminal, right: 12.75},
    gates: regional.gates.slice(0, 2),
    checkIn: {
      ...regional.checkIn,
      width: queueWidth,
      beltDescent: [19.75, 18.45],
      transfer: [13.65, .22, 6.15],
      banks: [{id: "check-in-1", x: leftDeskX, deskOffsets: [0]}, {id: "check-in-2", x: middleDeskX, deskOffsets: [0]}]
    },
    security: {
      ...regional.security,
      width: queueWidth,
      banks: [{id: "security-1", x: middleLaneX}, {id: "security-2", x: rightLaneX}]
    },
    baggageClaim: {
      ...regional.baggageClaim,
      side: "east", outerX: 25.05, exitX: 14.1,
      benchRows: [{z: 24.35, direction: 1}, {z: 26.6, direction: -1}],
      standingRows: [15.45, 15.9, 16.4, 22.35, 22.8, 23.25],
      carousels: [{...regional.baggageClaim.carousels[0], x: 15.35, z: 19.3}]
    },
    restrooms: {id: "concourse-restrooms", x: 19, frontZ: 11.42, roomSize: 2.85, roomCount: 4,
      aisleX: 11.2, approachZ: 17.7, doorZ: 12.7, doorWidth: 1.55, dividerZ: 14.8},
    sharedBenches: regional.sharedBenches.map(bench =>
      bench.x > 0 ? {...bench, x: -12.5} : {...bench, x: -36, aisleX: -34.42})
  };

  // New openings use ordinary planner placements so the starting terminal can be rebuilt in play.
  function newGamePlacements() {
    return {
      "wall-west": {x: -31.35, z: 18},
      "wall-east": {x: 26.05, z: 18},
      "wall-front": {x: 0, z: 28.71},
      "terminal-entrance": {x: 0, z: 28.71, edgeId: "wall-front", width: 4.8},
      "arrivals-exit": {x: 14.5, z: 28.71, edgeId: "wall-front", width: 2.25},
      "wall-screening": {x: 0, z: 18.8},
      "check-in-1": {x: 3.45, z: 20.55},
      "check-in-2": {x: 7.05, z: 20.55},
      "security-1": {x: -6.75, z: 18.8},
      "security-2": {x: -3.15, z: 18.8},
      A01: {x: -23.35, z: -4.75, edgeId: "wall-back", seating: "compact"},
      A02: {x: 0, z: -4.75, edgeId: "wall-back", seating: "compact"},
      "carousel-1": {x: 15.4, z: 19.3},
      "claim-seats-1-1": {x: 20.55, z: 25.8},
      "claim-seats-2-1": {x: 19.2, z: 26.6, removed: true},
      "concourse-restrooms-stall-1": {x: 14.725, z: 11.42, removed: true},
      "concourse-restrooms-stall-4": {x: 23.275, z: 11.42, removed: true},
      cafe: {x: -24, z: 20.4, seating: "compact", removed: true, purchasable: true},
      "shared-bench-1": {x: -25.8, z: 27.26, turn: 2},
      "shared-bench-2": {x: -21.9, z: 27.26, turn: 2},
      "shared-bench-3": {x: -36, z: 13.75, removed: true},
      "shared-bench-4": {x: -12.45, z: 9.45},
      "shared-bench-5": {x: -12.45, z: 11.6},
      "shared-bench-6": {x: -12.45, z: 13.55},
      "lobby-bench": {x: 21.25, z: 14.08, removed: true},
      "plant-west-entrance": {x: -29.85, z: 27.26},
      "plant-arrivals": {x: 24.95, z: 16},
      "plant-toilets-1": {x: 23.6, z: 14.08, removed: true},
      "plant-concourse": {x: 11.25, z: 9.35},
      "unit-planter-1": {x: -18.7, z: 27.26, turn: 2},
      "floor-1": {x: -30.55, z: 24.31, endX: -17.3, endZ: 28.41, material: "carpet"},
      "floor-2": {x: -12.85, z: 26.34, endX: 12.5, endZ: 28.46, material: "tile"},
      "floor-3": {x: 13.02, z: 15.07, endX: 25.87, endZ: 28.43, material: "tile"},
      "floor-4": {x: -16.35, z: 8.39, endX: -8.55, endZ: 14.45, material: "carpet"}
    };
  }
  const carouselX = starter.baggageClaim.carousels[0].x;
  const insetTerminal = {
    ...starter.terminal, right: 50.25, securityEndX: 12.55
  };
  const stationLabels = {checkIn: "Check-in desk", security: "Security lane"};
  const toiletsBesideCheckIn = {
    ...starter.restrooms, x: 18.35, frontZ: 25.95, roomSize: 2.45, direction: -1,
    aisleX: 18.35, doorZ: 24.95
  };
  const insetClaim = {
    ...starter.baggageClaim, outerX: insetTerminal.right, leftX: 24.2, backZ: 19.6, doorX: 35.6, doorZ: 19.6,
    approachZ: 17.7, exitX: 35.6, aisleZ: 21.3,
    benchRows: [{z: 27.55, direction: -1, centers: [29.75, 44.15]}],
    standingRows: [20.3, 20.8],
    label: [42.3, 1.1, 20.3],
    carousels: [{...starter.baggageClaim.carousels[0], x: 25.8, z: 23.65}]
  };
  const sharedBenchesBetweenGates = [9.55, 11.25, 12.95, 14.65].map(z => ({x: 12.5, z, aisleX: 14.65}));
  const seatingNook = {x: 18.55, z: 24.8};
  const nookBenches = [23.35, 26.55].flatMap(z => [
    {x: 16.25, z, aisleX: 14.6}, {x: 21.1, z, aisleX: 22.95}
  ]);
  const cornerRestroomLobby = {
    ...starter.restrooms, lobbyLeft: regional.terminal.right, lobbyRight: insetTerminal.right,
    x: (regional.terminal.right + insetTerminal.right) / 2, aisleX: regional.terminal.right - 1.55
  };
  const concourseWithToiletLobby = {
    terminal: insetTerminal,
    restrooms: {...toiletsBesideCheckIn, lobbyEntryZ: starter.security.checkpointZ},
    baggageClaim: insetClaim,
    sharedBenches: sharedBenchesBetweenGates
  };
  const currentGateLayoutRevision = 5;
  const layoutAdditions = {
    "extra-seating-1": {type: "seating", label: "Shared bench", price: 3300},
    "extra-seating-2": {type: "seating", label: "Shared bench", price: 3300},
    "extra-cafe-1": {type: "cafe", label: "Café table", price: 3500},
    "extra-cafe-2": {type: "cafe", label: "Café table", price: 3500},
    "retail-kiosk": {type: "shop", label: "Retail kiosk", price: 7500},
    "extra-restrooms": {type: "toilets", label: "Two-stall restroom", price: 13000}
  };
  const repeatableAdditions = {
    plant: {label: "Potted plant", price: 650}, tree: {label: "Tree", price: 900},
    light: {label: "Streetlight", price: 1400}
  };
  const capacityIds = {gate: "A03", carousel: "carousel-2", checkIn: "check-in-3", security: "security-3"};
  const additionalGateId = /^A(?:0[4-9]|[1-9]\d+)$/;
  const gateLayoutsForSeats = {standard: "Standard seating", compact: "Compact seating", open: "Open gate"};
  // Local bounds measured from the aircraft centreline. Stand markings stay full size.
  const gateLounges = {
    standard: {left: -9.45, right: 9.45, benches: [-7.32, 1.28, 4.17, 7.06]},
    compact: {left: -7.65, right: 6.05, benches: [1.28, 4.17]},
    open: {left: -7.65, right: .95, benches: []}
  };
  const cafeLayouts = {
    standard: {width: 19.5, depth: 7.7, tables: 5, counterWidth: 8, price: 13000},
    compact: {width: 9.2, depth: 7.7, tables: 3, counterWidth: 5, price: 9000}
  };
  const diningTables = (columns, rows) => rows.flatMap(z => columns.map(x => ({x, z})));
  const restaurantLayouts = {
    standard: {width: cafeLayouts.standard.width, depth: cafeLayouts.standard.depth, price: 19500,
      tables: diningTables([-6.65, -2.25, 2.25, 6.65], [-.65, 1.92]),
      counter: {x: 0, z: -2.84, width: 14.6, depth: 1.42}},
    compact: {width: cafeLayouts.compact.width, depth: cafeLayouts.compact.depth, price: 13000,
      tables: diningTables([-2.55, 2.55], [-.65, 1.92]),
      counter: {x: 0, z: -2.84, width: 7.6, depth: 1.42}}
  };
  const originalRestaurant = {width: 10.2, depth: 7.2, price: 38000,
    tables: diningTables([-2.85, 2.85], [-.7, 1.6]),
    counter: {x: 0, z: -2.62, width: 8.7, depth: 1.42}};
  const shopFootprints = {
    shop: {width: 5.4, depth: 3.9},
    gifts: {width: 6.4, depth: 4.6},
    books: {width: 7.2, depth: 5.2}
  };
  const compactShop = {width: 3.6, depth: 2.85};
  const furnitureTypes = new Set(["fixture", "seating", "cafe", "shop", "restaurant", "stall", "carousel", "claimSeats", "plant"]);
  const cafeOrigin = {x: -25, z: 22.9};
  const planted = /^(plant|tree|light)-new-[1-9]\d{0,3}$/;
  const doorId = /^door-[1-9]\d*$/;
  const floorId = /^floor-[1-9]\d*$/;
  const finishes = {
    oak: {label: "Oak", color: "#c69868", seam: "#a67a51", price: 55},
    tile: {label: "Tile", color: "#e3e5de", seam: "#b2bfba", price: 35},
    carpet: {label: "Carpet", color: "#619795", seam: "#568886", price: 25}
  };
  const drawn = /^partition-[1-9]\d{0,3}$/;
  const sceneryId = /^(plant|tree|light)-[a-z\d-]+$/;
  const fixedAirfield = {
    tower: {label: "ATC tower", x: -45.5, z: 1.4, width: 6.4, depth: 6.4, rotations: 4},
    road: {label: "Access road", x: 0, z: 36.2, width: 104, depth: 7.8, rotations: 4},
    parking: {label: "Car park", x: -26.5, z: 46, width: 39, depth: 11.5, rotations: 4}
  };
  const wallLabels = {
    "wall-west": "West exterior wall", "wall-east": "East exterior wall",
    "wall-front": "Front exterior wall", "wall-back": "Back exterior wall",
    "wall-public": "Wall before security", "wall-screening": "Screening wall", "wall-screened": "Wall after security"
  };
  const queueDepth = (queueRows - 1) * queueSpacing;
  const claimSeatIds = [1, 2].flatMap(row => [1, 2].map(column => `claim-seats-${row}-${column}`));
  const stallId = (blockId, index) => `${blockId}-stall-${index + 1}`;

  function rotateOffset(x, z, angle = 0) {
    const turn = (angle + 4) % 4;
    if (turn === 1) return [z, -x];
    if (turn === 2) return [-x, -z];
    if (turn === 3) return [-z, x];
    return [x, z];
  }

  function sizeAfterRotation({width, depth, offsetX = 0, offsetZ = 0}, angle) {
    const [x, z] = rotateOffset(offsetX, offsetZ, angle);
    return {width: angle % 2 ? depth : width, depth: angle % 2 ? width : depth, offsetX: x, offsetZ: z};
  }

  function localPoint(origin, dx, dz) {
    const [x, z] = rotateOffset(dx, dz, origin.turn);
    return {x: origin.x + x, z: origin.z + z};
  }

  const exteriorIds = ["wall-back", "wall-west", "wall-front", "wall-east"];
  const wingId = /^wing-[1-9]\d*$/;
  const wingSides = ["back", "west", "front", "east"];
  const outward = turn => turn < 2 ? -1 : 1;
  const rectArea = ({left, right, back, front}) => (right - left) * (front - back);
  function rectEdges(rect, id) {
    return [rect.back, rect.left, rect.front, rect.right].map((fixed, turn) => ({
      id: id ? id + "-" + wingSides[turn] : exteriorIds[turn], wing: id,
      fixed, turn, axis: turn % 2 ? "x" : "z",
      from: turn % 2 ? rect.back : rect.left, to: turn % 2 ? rect.front : rect.right,
    }));
  }

  function uncoveredFloor(rect, occupied) {
    if (intersectionArea(rect, occupied) <= 1e-8) return [rect];
    const left = Math.max(rect.left, occupied.left), right = Math.min(rect.right, occupied.right);
    return [{...rect, right: left}, {...rect, left: right},
      {...rect, left, right, front: Math.min(rect.front, occupied.back)},
      {...rect, left, right, back: Math.max(rect.back, occupied.front)}].filter(part => rectArea(part) > 1e-8);
  }

  function exposeEdges(edges, rectangles) {
    for (const [index, edge] of edges.entries()) {
      const owner = Math.floor(index / 4);
      const sign = outward(edge.turn);
      const across = edge.axis === "x" ? ["left", "right"] : ["back", "front"];
      const along = edge.axis === "x" ? ["back", "front"] : ["left", "right"];
      const [inside, outside] = sign > 0 ? across : [...across].reverse();
      const covered = rectangles.flatMap((rect, id) => {
        if (id === owner || (rect[inside] - edge.fixed) * sign > 1e-8) return [];
        const reach = (rect[outside] - edge.fixed) * sign;
        // A crossing rectangle hides the wall. On a shared exterior line, the earlier rectangle owns the overlap.
        return reach > 1e-8 || (id < owner && reach >= -1e-8) ? [[rect[along[0]], rect[along[1]]]] : [];
      }).sort((a, b) => a[0] - b[0]);
      edge.spans = [];
      let start = edge.from;
      for (const [from, to] of covered) {
        if (to <= start || from >= edge.to) continue;
        if (start < from - 1e-8) edge.spans.push([start, from]);
        start = Math.max(start, to);
      }
      if (start < edge.to - 1e-8) edge.spans.push([start, edge.to]);
    }
  }

  function wingGeometry(core, placements) {
    const footprint = [core], edges = rectEdges(core);
    const wings = [];
    const pending = Object.entries(placements).filter(([id]) => wingId.test(id));
    while (pending.length) {
      const index = pending.findIndex(([, spec]) => edges.some(edge => edge.id === spec.parent));
      if (index < 0) return {footprint, edges, wings, issue: "Attach each wing to a connected exterior wall."};
      const [[id, spec]] = pending.splice(index, 1);
      const {fixed, turn, axis} = edges.find(edge => edge.id === spec.parent);
      const supports = edges.filter(edge => edge.turn === turn && Math.abs(edge.fixed - fixed) <= 1e-8)
        .sort((a, b) => a.from - b.from);
      let connected = 0, coveredTo = spec.from;
      for (const edge of supports) {
        const end = Math.min(edge.to, spec.to);
        connected += Math.max(0, end - Math.max(coveredTo, edge.from));
        coveredTo = Math.max(coveredTo, end);
      }
      if (spec.wallResize && connected <= 1e-8) {
        return {footprint, edges, wings, issue: "Keep the expanded floor connected to the terminal."};
      }
      if (!spec.wallResize && connected < 4 - 1e-8) {
        return {footprint, edges, wings, issue: "Keep at least 4 m of the new floor connected to the terminal."};
      }
      if (!spec.wallResize && spec.depth < 3 - 1e-8) {
        return {footprint, edges, wings, issue: "A wing needs 4 m of wall and at least 3 m of depth."};
      }
      if (spec.depth <= 1e-8) return {footprint, edges, wings, issue: "Choose how far to extend the wall."};
      const sign = outward(turn);
      const anchor = spec.anchor ?? fixed;
      const base = sign > 0 ? Math.min(anchor, fixed) : Math.max(anchor, fixed);
      const tip = anchor + sign * spec.depth;
      const [low, high] = [Math.min(base, tip), Math.max(base, tip)];
      const rect = axis === "x" ? {left: low, right: high, back: spec.from, front: spec.to}
        : {left: spec.from, right: spec.to, back: low, front: high};
      if (rect.left < -72 - 1e-8 || rect.right > 72 + 1e-8 || rect.back < -35 - 1e-8 || rect.front > 62 + 1e-8) {
        return {footprint, edges, wings, issue: "Keep the wing inside the construction area."};
      }
      if (spec.anchor === undefined && footprint.some(other => intersectionArea(rect, other) > 1e-8)) {
        return {footprint, edges, wings, issue: "Wings cannot overlap existing terminal floor."};
      }
      wings.push({id, spec, turn, rect});
      if (spec.anchor === undefined) footprint.push(rect);
      else footprint.push(...footprint.reduce((pieces, existing) => pieces.flatMap(piece => uncoveredFloor(piece, existing)), [rect]));
      const sides = rectEdges(rect, id);
      if (spec.wallResize) sides[turn].extensionOf = spec.parent;
      edges.push(...sides);
    }
    exposeEdges(edges, [core, ...wings.map(wing => wing.rect)]);
    return {footprint, edges, wings, issue: ""};
  }

  // Keep construction records and saved gate anchors intact. The visible
  // perimeter combines neighbouring edges that lie on the same straight line.
  function exteriorPerimeter(exterior) {
    const perimeter = [];
    for (const edge of exterior) {
      if (!edge.spans.length) continue;
      const touching = spans => spans.some(([a, b]) =>
        edge.spans.some(([c, d]) => a <= d + 1e-8 && c <= b + 1e-8));
      const joined = perimeter.filter(wall => wall.turn === edge.turn && Math.abs(wall.fixed - edge.fixed) <= 1e-8 &&
        touching(wall.spans));
      const parts = [...joined.flatMap(wall => wall.parts), edge];
      parts.sort((a, b) => exterior.indexOf(a) - exterior.indexOf(b));
      const spans = [];
      for (const [from, to] of parts.flatMap(part => part.spans).sort((a, b) => a[0] - b[0])) {
        if (spans.length && from <= spans.at(-1)[1] + 1e-8) spans.at(-1)[1] = Math.max(spans.at(-1)[1], to);
        else spans.push([from, to]);
      }
      for (const wall of joined) perimeter.splice(perimeter.indexOf(wall), 1);
      perimeter.push({...parts[0], wing: parts.length === 1 ? edge.wing : undefined,
        parts, spans, from: spans[0][0], to: spans.at(-1)[1]});
    }
    return perimeter;
  }

  function perimeterWall(layout, id) {
    return layout.perimeter.find(wall => wall.parts.some(edge => edge.id === id));
  }

  function resizedExteriorWall(layout, original, coordinate) {
    const ids = new Set(original.parts.flatMap(part => part.extensionOf ? [part.id, part.extensionOf] : [part.id]));
    return layout.perimeter.find(wall => wall.turn === original.turn && Math.abs(wall.fixed - coordinate) < 1e-8 &&
      wall.parts.some(part => ids.has(part.id) || ids.has(part.extensionOf)));
  }

  function exteriorOwner(wall, along) {
    return wall.parts?.find(edge => edge.spans.some(([from, to]) => along >= from - 1e-8 && along <= to + 1e-8)) ?? wall;
  }

  function intersectionArea(a, b) {
    return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
      Math.max(0, Math.min(a.front, b.front) - Math.max(a.back, b.back));
  }

  function inFootprint(footprint, x, z) {
    return footprint.some(rect => fits({x, z}, rect));
  }

  function rectInFootprint(footprint, rect) {
    return footprint.reduce((sum, part) => sum + intersectionArea(part, rect), 0) >= rectArea(rect) - 1e-7;
  }

  function boundsOf({x, z, width, depth, offsetX = 0, offsetZ = 0}, margin = 0) {
    return {left: x + offsetX - width / 2 - margin, right: x + offsetX + width / 2 + margin,
      back: z + offsetZ - depth / 2 - margin, front: z + offsetZ + depth / 2 + margin};
  }

  function assetBounds(asset, margin = 0) {
    return boundsOf({...asset, ...sizeAfterRotation(asset, asset.turn)}, margin);
  }

  function sideRoadDriveway(road, parking) {
    const street = assetBounds(road), lot = assetBounds(parking);
    const [left, right] = parking.x < road.x ? [lot.right, street.left] : [street.right, lot.left];
    return {left, right, back: parking.z - 2, front: parking.z + 2};
  }

  function carouselChute(belt) {
    return {...localPoint({...belt, x: belt.x + belt.offsetX}, 4.46, -.55),
      ...sizeAfterRotation({width: 1.34, depth: .82}, belt.turn)};
  }

  function floorContains(layout, item, margin = 0) {
    return rectInFootprint(layout.footprint, boundsOf(item, margin));
  }

  function footprintBounds(footprint) {
    return {
      left: Math.min(...footprint.map(rect => rect.left)), right: Math.max(...footprint.map(rect => rect.right)),
      back: Math.min(...footprint.map(rect => rect.back)), front: Math.max(...footprint.map(rect => rect.front)),
    };
  }

  // Return the interval along a line segment that lies inside a rectangle.
  function segmentInterval(a, b, rect) {
    let begin = 0, end = 1;
    for (const [axis, low, high] of [[0, rect.left, rect.right], [2, rect.back, rect.front]]) {
      const delta = b[axis] - a[axis];
      if (!delta) {
        if (a[axis] < low || a[axis] > high) return null;
        continue;
      }
      const u = (low - a[axis]) / delta, v = (high - a[axis]) / delta;
      begin = Math.max(begin, Math.min(u, v));
      end = Math.min(end, Math.max(u, v));
      if (begin > end) return null;
    }
    return [begin, end];
  }

  function segmentOnFloor(footprint, a, b) {
    let covered = 0;
    const intervals = footprint.map(rect => segmentInterval(a, b, rect)).filter(Boolean).sort((a, b) => a[0] - b[0]);
    for (const [begin, end] of intervals) {
      if (begin > covered + 1e-8) return false;
      covered = Math.max(covered, end);
    }
    return covered >= 1 - 1e-8;
  }

  function gateWall(layout, gate) {
    const id = gate.edgeId || exteriorIds[gate.turn];
    const wall = perimeterWall(layout, id);
    if (wall) return wall;
    // An extension can lose its visible edge when the main wall reaches the same line.
    const edge = layout.exterior.find(edge => edge.id === id);
    if (!edge) return undefined;
    const along = edge.axis === "x" ? gate.z : gate.x;
    return layout.perimeter.find(wall => wall.turn === edge.turn && Math.abs(wall.fixed - edge.fixed) < 1e-8 &&
      wall.spans.some(([from, to]) => along >= from && along <= to));
  }

  function gateAtEdge(edge, along) {
    const {fixed, turn, id} = exteriorOwner(edge, along);
    const normal = fixed + outward(turn) * gateReach;
    return turn % 2 ? {x: normal, z: along, turn, edgeId: id}
      : {x: along, z: normal, turn, edgeId: id};
  }

  const accessDoorSpecs = {
    "terminal-entrance": {label: "Terminal entrance", width: 3.6},
    "arrivals-exit": {label: "Arrivals exit", width: 1.65}
  };
  const accessApproachLength = 1.75;
  const accessDoorWidths = {min: 1.2, max: 144, step: .6};

  function accessDoorAtEdge(edge, along) {
    const {fixed, id: edgeId, turn} = exteriorOwner(edge, along);
    return {...(turn % 2 ? {x: fixed, z: along} : {x: along, z: fixed}), edgeId};
  }

  function accessDoorPoint(door, along = 0, outside = 0) {
    return localPoint({...door, turn: (door.turn + 2) % 4}, along, outside);
  }

  function accessDoorMullions(width) {
    // Keep a clear bay on the centreline for arrivals using the exit.
    const bays = 2 * Math.max(0, Math.ceil((width / 4.5 - 1) / 2)) + 1;
    return Array.from({length: bays - 1}, (_, index) => width * ((index + 1) / bays - .5));
  }

  function accessDoorApproach(door) {
    return boundsOf({...accessDoorPoint(door, 0, accessApproachLength / 2),
      ...sizeAfterRotation({width: door.width, depth: accessApproachLength}, door.turn)});
  }

  function accessDoorGaps(layout, wallId) {
    return layout.accessDoors.filter(door => door.wallId === wallId)
      .map(door => [door.along - door.width / 2, door.along + door.width / 2]);
  }

  function wallSpanSections(spans, gaps) {
    const cuts = gaps.slice().sort((a, b) => a[0] - b[0]);
    return spans.flatMap(([first, end]) => {
      const sections = [];
      let start = first;
      for (const [gap, next] of cuts) {
        const stop = Math.min(gap, end);
        if (stop > start) sections.push([start, stop]);
        start = Math.max(start, next);
      }
      if (end > start) sections.push([start, end]);
      return sections;
    });
  }

  function terminalAccessDoors(layout) {
    return Object.entries(accessDoorSpecs).map(([id, spec]) => {
      const placement = layout.placements[id]?.edgeId ? layout.placements[id] : undefined;
      const edgeId = placement?.edgeId ?? "wall-front";
      const edge = layout.exterior.find(edge => edge.id === edgeId);
      const turn = edge?.turn ?? 2;
      const along = placement ? placement[turn % 2 ? "z" : "x"] : id === "terminal-entrance" ? 0 : layout.baggageClaim.exitX;
      const pose = edge ? accessDoorAtEdge(edge, along) : placement;
      const wall = edge && layout.perimeter.find(wall => wall.turn === turn && wall.fixed === edge.fixed &&
        wall.spans.some(([from, to]) => along >= from - 1e-8 && along <= to + 1e-8));
      const width = placement?.width ?? (id === "terminal-entrance" && !placement ? 18 : spec.width);
      return {...pose, id, edgeId, label: spec.label, width, turn, along, wallId: wall?.id, custom: Boolean(placement)};
    });
  }

  function wingAirfield(airfield, extensions, gates, placements) {
    const limit = Math.min(
      ...extensions.filter(rect => rect.left < 50 && rect.right > -50).map(rect => rect.back - 5),
      ...gates.filter(gate => gate.edgeId && !gate.turn && gate.edgeId !== "wall-back").map(({z}) => z - 18.45)
    );
    const shift = Math.min(0, limit - airfield.taxiwayZ);
    const taxiwayZ = Math.min(limit, placements.taxiway?.z ?? airfield.taxiwayZ + shift);
    const runwayZ = placements.runway?.z === undefined ? airfield.runwayZ + shift
      : Math.min(placements.runway.z, limit - (airfield.taxiwayZ - airfield.runwayZ));
    return {taxiwayZ, runwayZ, shift, limit};
  }

  // Keep the original coordinates as the airfield's construction grid and save format.
  function airfieldPoint(airfield, x, z) {
    const {turn, frame} = airfield;
    if (frame) return localPoint(frame, x, z - frame.referenceZ);
    return {x: turn === 2 ? -x : x, z};
  }

  function airfieldStructures(airfield) {
    const {turn, runwayX, runwayZ, taxiwayX, taxiwayZ, taxiway, westLinkX, eastLinkX} = airfield;
    const structure = (id, type, label, x, z, width, depth) => ({
      id, type, label, ...airfieldPoint(airfield, x, z), ...sizeAfterRotation({width, depth}, turn),
      local: {x, z}, ground: true, turn, rotations: 4,
    });
    const main = structure("taxiway", "taxiway", "Main taxiway", taxiwayX, taxiwayZ, taxiway.width, taxiway.depth);
    main.offsetX = taxiway.x - main.x;
    main.offsetZ = taxiway.z - main.z;
    main.placementFootprint = sizeAfterRotation({width: taxiway.length, depth: taxiway.depth}, turn);
    return [
      structure("runway", "runway", turn % 2 ? "Runway 18 / 36" : "Runway 09 / 27", runwayX, runwayZ, 102, 15.5),
      main,
      ...[["west", westLinkX], ["east", eastLinkX]].map(([side, x]) => ({...structure("taxi-link-" + side, "taxiLink",
        turn % 2 ? ((side === "west") === (turn === 1) ? "South runway link" : "North runway link")
          : ((side === "west") === (turn !== 2) ? "West runway link" : "East runway link"),
        x, (runwayZ + taxiwayZ) / 2, 9, Math.max(0, taxiwayZ - runwayZ)), axis: turn % 2 ? "z" : "x"})),
    ];
  }

  function rotateAirfield({placements, airfield, baseline}) {
    const turn = (airfield.turn + 1) % 4;
    return {...placements, runway: {x: airfield.runwayX, z: placements.runway?.z ?? baseline.runway, turn}};
  }

  function airportBounds({footprint, airfield, assets, grounds}) {
    return footprintBounds([...footprint, ...airfieldStructures(airfield).map(item => boundsOf(item)),
      ...Object.values(assets).map(asset => assetBounds(asset)), ...grounds.map(item => assetBounds(item))]);
  }

  // Each edge uses the same local gate. Positive local Z always points indoors.
  const gateDoor = -4.7, gateDepth = 6.67, gateDesk = {x: -6.12, z: 9.28};
  const gateBack = starter.terminal.back, gateReach = gateBack - starter.airfield.standZ;
  function gatePosition({left, back, front}, east, turn, along) {
    if (turn === 1) return {x: left - gateReach, z: along, turn};
    if (turn === 2) return {x: along, z: front + gateReach, turn};
    if (turn === 3) return {x: east + gateReach, z: along, turn};
    return {x: along, z: back - gateReach, turn};
  }

  function nearestGateEdge({terminal, baggageClaim}, {x, z}) {
    const distances = [z - terminal.back, x - terminal.left, terminal.front - z, baggageClaim.outerX - x];
    return distances.indexOf(Math.min(...distances));
  }

  // Run a perimeter lane outside the stands, on the same side as the gate.
  const apronDepth = 27, aircraftClearance = 11;
  function apronRoute({x, z, turn}, {left, front, right}, {taxiwayZ, westLinkX, eastLinkX}) {
    if (!turn) {
      // The standard rear approach turns west from the holding point and exits toward the west runway link.
      const directJoin = x - 2.1 <= westLinkX + 5.3 || x + 6 >= eastLinkX - 1;
      return directJoin ? [[x, z], [x, taxiwayZ]] : [];
    }
    const west = turn === 1 || (turn === 2 && x < 0);
    const lane = west ? left - apronDepth : right + apronDepth;
    const points = [[x, z]];
    if (turn === 2) points.push([x, front + apronDepth], [lane, front + apronDepth]);
    else points.push([lane, z]);
    return [...points, [lane, taxiwayZ]];
  }

  function taxiwayPavement(airfield, taxiwayX, junctions, stripeStart, stripeEnd) {
    const {taxiwayZ, westLinkX, eastLinkX, runwayX} = airfield;
    const length = 99;
    const left = Math.min(taxiwayX - length / 2, westLinkX - 4.5, ...junctions.map(({x, before}) => x - before));
    const right = Math.max(taxiwayX + length / 2, eastLinkX + 4.5, ...junctions.map(({x, after}) => x + after));
    return {...airfieldPoint(airfield, (left + right) / 2, taxiwayZ), length, width: right - left, depth: 6.7,
      stripeLeft: Math.min(taxiwayX + stripeStart, westLinkX + (runwayX - westLinkX) * .17, ...junctions.map(({x}) => x)),
      stripeRight: Math.max(taxiwayX + stripeEnd, eastLinkX + (runwayX - eastLinkX) * .17, ...junctions.map(({x}) => x))};
  }

  function taxiClearance({taxiPath, turn}) {
    // Reserve the separate perimeter lanes. Rear stands already use the main apron.
    if (!turn) return [];
    return taxiPath.slice(1).map(([x, z], i) => {
      const [startX, startZ] = taxiPath[i];
      return {x: (startX + x) / 2, z: (startZ + z) / 2, offsetX: 0, offsetZ: 0,
        width: Math.abs(startX - x) + 2 * aircraftClearance, depth: Math.abs(startZ - z) + 2 * aircraftClearance};
    });
  }

  function rearTaxiClearance(gates, taxiwayZ) {
    return gates.filter(gate => !gate.turn).map(({x, z}) => ({
      x, z: (z + taxiwayZ) / 2, width: 2 * aircraftClearance, depth: Math.abs(z - taxiwayZ), offsetX: 0, offsetZ: 0
    }));
  }

  function gateBlock(entry, terminal, east, taxiway, exterior, footprint) {
    const {seating} = entry;
    const lounge = gateLounges[seating];
    const edge = exterior.find(edge => edge.id === entry.edgeId);
    const turn = edge?.turn ?? entry.turn;
    const along = turn % 2 ? entry.z : entry.x;
    const stand = edge ? gateAtEdge(edge, along) : gatePosition(terminal, east, turn, along);
    const frame = {...localPoint(stand, 0, -starter.airfield.standZ), turn};
    const airportBounds = footprint.length > 1 ? footprintBounds(footprint) : {...terminal, right: east};
    return {...entry, ...stand, frame, lounge, taxiPath: apronRoute(stand, airportBounds, taxiway),
      desk: localPoint(frame, gateDesk.x, gateDesk.z)};
  }

  function gateFootprint({x, z, turn, lounge: {left, right}}) {
    return {x, z, ...sizeAfterRotation({width: right - left, depth: gateDepth,
      offsetX: (left + right) / 2, offsetZ: gateReach + gateDepth / 2}, turn)};
  }

  function aircraftStand({x, z, turn}) {
    return {x, z, ...sizeAfterRotation({width: 21.4, depth: 22, offsetZ: .7}, turn)};
  }

  // Queue geometry is authored facing the entrance. Map it to the bank's placed pose.
  function stationPoint(bank, x, z) {
    if (!bank.turn) return [x, z + ((bank.z ?? 0) - (bank.baseZ ?? 0))];
    const point = localPoint(bank, x - bank.x, z - bank.baseZ);
    return [point.x, point.z];
  }

  function makeCafe(placements, tables) {
    const {x, z, turn = 0, seating = "standard", removed, purchasable} = placements.cafe ?? cafeOrigin;
    const spec = cafeLayouts[seating];
    const cafe = {id: "cafe", x, z, turn, seating, removed, purchasable, width: spec.width, depth: spec.depth,
      counterWidth: spec.counterWidth, counterX: -spec.width / 2 + spec.counterWidth / 2 + 1.55};
    // Old saves store table coordinates in the original café's world frame.
    cafe.tables = removed ? [] : tables.slice(0, spec.tables).flatMap((table, index) => {
      const saved = placements[table.id];
      if (saved?.removed) return [];
      const original = saved ?? table;
      const local = seating === "compact" ? {x: [-2.3, 0, 2.3][index], z: 1.1}
        : {x: original.x - cafeOrigin.x, z: original.z - cafeOrigin.z};
      return [{id: table.id, ...localPoint(cafe, local.x, local.z), parent: cafe.id,
        turn: (turn + (seating === "compact" ? 0 : original.turn ?? 0)) % 4}];
    });
    return cafe;
  }

  function shopFixtures({width, depth, variant}) {
    return {
      shelves: [
        {x: 0, z: -depth / 2 + .52, width: width - .6, depth: .8},
        {x: -width / 2 + .48, z: .25, width: .7, depth: depth - 1.8}
      ],
      display: variant === "shop" ? null : {x: -.55, z: -.36, width: 1.34, depth: .74},
      counter: {x: width / 2 - .83, z: depth / 2 - 1.12, width: 1.1, depth: 1.62}
    };
  }

  function venueEntry(unit) {
    return localPoint(unit, 0, unit.depth / 2 - .34);
  }

  function landscape(layout, fixed) {
    const {terminal, airfield, baggageClaim, placements, baseline} = layout;
    const {front, back, right} = terminal;
    const buildingRight = Math.max(right, baggageClaim.outerX);
    const street = fixed.road.z - 36.2;
    const roadBounds = assetBounds(fixed.road, 1);
    const parkingBounds = assetBounds(fixed.parking, 1);
    const driveway = fixed.road.turn % 2 ? sideRoadDriveway(fixed.road, fixed.parking) : null;
    const roadSide = fixed.road.x < (terminal.left + buildingRight) / 2 ? 1 : -1;
    const roadside = (x, z) => {
      const road = fixed.road;
      if (!(road.turn % 2)) return {x: x + road.x, z: z + street};
      // Keep the street furniture on the building side of a side-on road.
      return {x: road.x - (z - 36.2) * roadSide, z: road.z + x};
    };
    const ornaments = [
      ...(!layout.cafe.removed || placements["plant-cafe"] ? [{id: "plant-cafe",
        ...localPoint(layout.cafe, layout.cafe.width / 2 - .55, 3.2), scale: 1.3}] : []),
      {id: "plant-west-entrance", x: -34.5, z: 26.95, scale: 1.3},
      // Leave the queue ends open for new stations. Restore any explicitly saved plants.
      ...[{id: "plant-east-entrance", scale: 1.3}, {id: "plant-arrivals-entry", scale: 1.1}]
        .filter(({id}) => placements[id]),
      {id: "plant-concourse", x: right - 1.15, z: back + .8, scale: 1.2},
      {id: "plant-arrivals", x: buildingRight - 1, z: front - 1, scale: 1.25},
      ...layout.gates.flatMap(({id, frame, seating}) => [9.7, 14.1].flatMap((z, index) => {
        const plantId = `plant-${id.toLowerCase()}-${index + 1}`;
        if (seating !== "standard" && !placements[plantId]) return [];
        return [{id: plantId, ...localPoint(frame, -8.15, z), scale: 1.3}];
      })),
      ...baggageClaim.seating.flatMap(seat => [{id: `plant-${seat.id}-left`, ...localPoint(seat, -4.05, 0), scale: 1.35},
        {id: `plant-${seat.id}-right`, ...localPoint(seat, 3.95, 0), scale: .95}]),
      ...(layout.restrooms ? [1.45, 6.15].map((offset, index) => ({id: `plant-toilets-${index + 1}`,
        x: (layout.restrooms.lobbyRight ?? baggageClaim.outerX) - offset, z: layout.restrooms.dividerZ - .72, scale: 1.05})) : []),
      ...(layout.seatingNook ? [-1, 1].map((side, index) => ({id: `plant-nook-${index + 1}`,
        x: layout.seatingNook.x + side * 5.12, z: layout.seatingNook.z - side * 2.25, scale: 1.15})) : []),
      ...(baggageClaim.leftX ? [{id: "plant-arrivals-back", x: buildingRight - 1, z: baggageClaim.backZ + 1, scale: 1.25}] : [])
    ].map(item => ({type: "plant", label: "Potted plant", ...item}));
    const trees = [-36.7, -33, -24, -7, 5, buildingRight - 1.8].map((x, index) =>
      ({id: `tree-road-${index + 1}`, ...roadside(x, 30.9), scale: .72}));
    [9, 16, 23, 30, 37].forEach((x, index) => trees.push({id: `tree-parking-${index + 1}`, x, z: 45.8 + street, scale: .9}));
    let seed = 561;
    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (let i = 0; i < 120; i++) {
      const x = -63 + random() * 126, z = -60 + random() * 116, scale = .62 + random() * .89;
      const id = `tree-border-${i + 1}`;
      const outside = (z < baseline.runway - 8.5 && (x > 8 || x < -32)) || (z > 42 && (x < -47 || x > -4)) ||
        (x < -53 && z > -25) || (x > 48 && z < 29 && z > -18);
      const besideBuilding = x < terminal.left - 1 || x > buildingRight + 1 || z > front + 1 || z < back - 1;
      const besidePavement = !fits({x, z}, roadBounds) && !fits({x, z}, parkingBounds);
      if (placements[id] || (outside && besideBuilding && besidePavement)) {
        trees.push({id, x, z, scale});
      }
    }
    ornaments.push(...trees.map(item => ({type: "tree", label: "Tree", ...item})));
    ornaments.push(...[airfield.apronLeft + .5, -13, 13, airfield.apronRight - .5].map((x, index) =>
      ({id: `light-apron-${index + 1}`, type: "light", label: "Apron light", x, z: back - .76, height: 5.2, dual: true})));
    ornaments.push(...[-41, -20, 0, 20, 41].map((x, index) => {
      const farSide = roadside(x, 40.8);
      const nearSide = fits(farSide, parkingBounds);
      const direction = fixed.road.turn % 2 ? (roadSide === 1 ? 1 : 3) : 2;
      return {id: `light-road-${index + 1}`, type: "light", label: "Streetlight",
        ...(nearSide ? roadside(x, 31.6) : farSide), height: 2.9, turn: (direction + (nearSide ? 2 : 0)) % 4};
    }));
    for (const [id, position] of Object.entries(placements)) {
      if (!planted.test(id)) continue;
      const type = id.split("-")[0];
      ornaments.push({id, type, label: repeatableAdditions[type].label, scale: 1, height: 2.9, ...position});
    }
    const pavement = [...layout.gates.map(aircraftStand), ...layout.gates.flatMap(taxiClearance), ...rearTaxiClearance(layout.gates, airfield.taxiwayZ),
      ...airfieldStructures(airfield), ...(airfield.apronLane ? [airfield.apronLane] : [])];
    const doorApproaches = layout.accessDoors.map(accessDoorApproach);
    return ornaments.filter(item => {
      if (placements[item.id]) return !placements[item.id].removed;
      if (item.type === "plant") return true;
      const size = item.type === "light" ? .7 : item.scale * 1.25;
      if (doorApproaches.some(approach => intersectionArea(approach, boundsOf({...item, width: size, depth: size})) > 1e-8)) return false;
      if (layout.wings.some(({rect}) => fits(item, rect))) return false;
      if (driveway && (inFootprint(layout.footprint, item.x, item.z) || fits(item, roadBounds) && !item.id.startsWith("light-road-") ||
          fits(item, driveway))) return false;
      return !pavement.some(surface => overlaps(surface, {...item, width: 1, depth: 1, offsetX: 0, offsetZ: 0}, .25));
    }).map(item => ({...item, ...placements[item.id]}));
  }
  const gateLayouts = {
    2: {
      terminal: insetTerminal, restrooms: toiletsBesideCheckIn, baggageClaim: insetClaim,
      sharedBenches: [40, 44.3].flatMap(x => [10.65, 13.15].map(z => ({x, z, aisleX: x - 1.85})))
    },
    3: {
      terminal: {...insetTerminal, securityEndX: 14.1},
      restrooms: cornerRestroomLobby,
      baggageClaim: {...insetClaim, leftX: 14.1, benchRows: [{z: 27.55, direction: -1, centers: [19.5, 29.75, 44.15]}]},
      sharedBenches: sharedBenchesBetweenGates
    },
    4: concourseWithToiletLobby,
    [currentGateLayoutRevision]: {
      ...concourseWithToiletLobby,
      restrooms: cornerRestroomLobby,
      seatingNook,
      baggageClaim: {...insetClaim, singleCarouselBenchRows: [{z: 23.3, direction: 1, centers: [44.15]}]},
      sharedBenches: [...sharedBenchesBetweenGates, ...nookBenches]
    }
  };
  const expandedClaimCarousel = {x: 38.75, z: 23.65};
  // Keep the original site IDs and geometry for airports saved before player placement.
  const upgrades = {
    gate: {
      name: "Gate A03", price: 140000,
      site: {id: "east-concourse"}
    },
    carousel: {
      price: 85000,
      site: {id: "near-exit", x: carouselX, z: 25.05},
      legacySite: {id: "near-belt", x: carouselX, z: 24.35}
    },
    security: {
      price: 80000,
      site: {id: "west", bankXs: [middleLaneX, rightLaneX, leftLaneX]},
      legacySite: {id: "middle", bankXs: [leftLaneX, rightLaneX, middleLaneX]}
    },
    checkIn: {
      price: 65000,
      site: {id: "middle", bankXs: [leftDeskX, rightDeskX, middleDeskX]},
      legacySite: {id: "near-security", bankXs: [middleDeskX, rightDeskX, leftDeskX]}
    }
  };

  // Catalogue placements have stable IDs independent of the preset upgrade sites.
  const equipment = {
    checkIn: {label: "Check-in desk", price: upgrades.checkIn.price},
    security: {label: "Security lane", price: upgrades.security.price},
    carousel: {label: "Baggage carousel", price: upgrades.carousel.price},
    seating: layoutAdditions["extra-seating-1"], cafe: layoutAdditions["extra-cafe-1"],
    shop: layoutAdditions["retail-kiosk"], stall: {label: "Restroom stall", price: 7000},
    wideStall: {type: "stall", label: "Wide toilet stall", price: 9000, roomSize: 3.2},
    gifts: {type: "shop", label: "Gift shop", price: 5000},
    books: {type: "shop", label: "Bookshop", price: 7000},
    restaurant: {label: "Restaurant", price: restaurantLayouts.standard.price},
    chair: {type: "fixture", label: "Single seat", price: 1250, width: .9, depth: .95, approach: .72},
    chargingLounge: {type: "fixture", category: "seating", label: "Charging lounge · Standard", price: 7800,
      width: 5.4, depth: 1.6, approach: 1.12, seats: [-1.95, -.65, .65, 1.95]},
    compactCharging: {type: "fixture", category: "seating", label: "Charging lounge · Compact", price: 4200,
      width: 3, depth: 1.6, approach: 1.12, seats: [-.65, .65]},
    quietPod: {type: "fixture", category: "seating", label: "Quiet seating pod", price: 5600,
      width: 3, depth: 2.2, approach: 1.43, seats: [-.74, .74]},
    playArea: {type: "fixture", label: "Family play area", price: 6400, width: 5.4, depth: 4, decor: true},
    basin: {type: "fixture", label: "Washbasin", price: 1800, width: 1.2, depth: .8, approach: .78},
    dryer: {type: "fixture", label: "Hand dryer", price: 950, width: .7, depth: .5, approach: .62},
    sign: {type: "fixture", label: "Direction sign", price: 700, width: 1.85, depth: .52},
    wcSign: {type: "fixture", label: "Toilet sign", price: 700, width: 1.2, depth: .52},
    planter: {type: "fixture", label: "Flower box", price: 1200, width: 2.2, depth: .86},
    sculpture: {type: "fixture", label: "Sculpture", price: 3600, width: 1.5, depth: 1.5},
    bin: {type: "fixture", label: "Recycling bin", price: 500, width: .8, depth: .8, approach: .64},
    canopy: {type: "grounds", label: "Kerbside canopy", price: 4500, width: 6, depth: 3, height: 2.8},
    outdoorBench: {type: "grounds", label: "Outdoor bench", price: 1450, width: 3, depth: 1.2, height: .9},
    paving: {type: "grounds", label: "Pedestrian paving", price: 450, width: 3, depth: 3, surface: true},
    raisedBed: {type: "grounds", label: "Raised planting bed", price: 2100, width: 4.2, depth: 2, height: .95, decor: true},
    treeGrove: {type: "grounds", label: "Tree grove", price: 2800, width: 5.4, depth: 4, height: 2.7, decor: true},
    fountain: {type: "grounds", label: "Courtyard fountain", price: 5200, width: 4.2, depth: 4.2, height: 1.7, decor: true},
    cartBay: {type: "grounds", label: "Baggage-cart staging bay", price: 3800, width: 6, depth: 3.5, height: 1.3},
    serviceShed: {type: "grounds", label: "Airside service shed", price: 8900, width: 6, depth: 4.5, height: 3.2}
  };
  const builtUnit = new RegExp("^unit-(" + Object.keys(equipment).join("|") + ")-[1-9][0-9]*$");
  function catalogueUnit(id) {
    const type = builtUnit.exec(id)?.[1];
    return type && {type, variant: type, ...equipment[type]};
  }

  function upgradeSite(type, id) {
    const {site, legacySite} = upgrades[type];
    return [site, legacySite].find(placement => placement && placement.id === id);
  }

  function arrangeBanks(banks, added, positions) {
    return [...banks, added].map((bank, index) => ({...bank, x: positions[index]}));
  }

  function withUpgrades(purchased, {gateLayoutRevision = currentGateLayoutRevision, placements} = {}) {
    const gate = upgradeSite("gate", purchased.gate);
    const carousel = upgradeSite("carousel", purchased.carousel);
    const lane = upgradeSite("security", purchased.security);
    const desk = upgradeSite("checkIn", purchased.checkIn);
    const {baggageClaim, security, checkIn, restrooms, terminal, airfield} = starter;
    const preset = gate && !placements?.A03?.standalone;
    const expanded = preset && gateLayouts[gateLayoutRevision];
    const extension = preset && !expanded ? regional.terminal.right - terminal.right : 0;
    const claim = expanded ? expanded.baggageClaim : baggageClaim;
    const carousels = carousel ? [...claim.carousels,
      {id: "carousel-2", number: 2, ...(expanded ? expandedClaimCarousel : {x: carousel.x, z: carousel.z})}]
      : claim.carousels;
    const layout = {
      ...starter,
      gates: gate ? regional.gates : starter.gates,
      airfield: gate ? {...airfield, apronRight: regional.airfield.apronRight} : airfield,
      terminal: expanded ? expanded.terminal : extension ? {...terminal, right: terminal.right + extension} : terminal,
      seatingNook: expanded?.seatingNook,
      restrooms: expanded ? expanded.restrooms
        : extension ? {...restrooms, x: restrooms.x + extension, aisleX: restrooms.aisleX + extension} : restrooms,
      sharedBenches: expanded ? [...starter.sharedBenches, ...expanded.sharedBenches] : starter.sharedBenches,
      baggageClaim: {
        ...claim,
        outerX: claim.outerX + extension,
        exitX: claim.exitX + extension,
        carousels: extension ? carousels.map(belt => ({...belt, x: belt.x + extension})) : carousels,
        benchRows: carousel
          ? (expanded ? claim.benchRows : [{z: 28.18, direction: -1}])
          : [...claim.benchRows, ...(claim.singleCarouselBenchRows ?? [])],
        standingRows: carousel && !expanded ? claim.standingRows.slice(0, 3) : claim.standingRows
      },
      security: lane ? {
        ...security,
        banks: arrangeBanks(security.banks, {id: "security-3"}, lane.bankXs)
      } : security,
      checkIn: {
        ...checkIn,
        transfer: extension ? [checkIn.transfer[0] + extension, ...checkIn.transfer.slice(1)] : checkIn.transfer,
        banks: desk ? arrangeBanks(checkIn.banks, {id: "check-in-3", deskOffsets: [0]}, desk.bankXs) : checkIn.banks
      }
    };
    return customize(layout, placements ?? {});
  }

  function customize(layout, placements) {
    const {terminal, airfield, baggageClaim, security, checkIn, restrooms} = layout;
    const located = item => placements[item.id] ? {...item, ...placements[item.id]} : item;
    const available = ({id}) => !placements[id]?.removed;
    const outerRight = Math.max(terminal.right, baggageClaim.outerX);
    const east = placements["wall-east"]?.x ?? outerRight;
    const front = placements["wall-front"]?.z ?? terminal.front;
    const west = placements["wall-west"]?.x ?? terminal.left;
    const back = placements["wall-back"]?.z ?? terminal.back;
    // Legacy saves moved every station with a single wall coordinate.
    const wallLevel = (wall, fallback) => wall?.removed || wall?.endX !== undefined ? wall.baseZ ?? fallback : wall?.z ?? fallback;
    const screening = wallLevel(placements["wall-screening"], security.checkpointZ);
    const screeningShift = screening - security.checkpointZ;
    const frontShift = front - terminal.front, backShift = back - terminal.back;
    const publicWall = placements["wall-public"]?.z ?? 27.35 + frontShift;
    // Only older layouts with an explicitly placed rear partition need an exit aisle.
    const rearPartition = placements["wall-screened"];
    const screenedWall = rearPartition && !rearPartition.removed && rearPartition.endX === undefined ? rearPartition.z : undefined;
    const terminalBounds = {...terminal, left: west, front, back, right: outerRight === terminal.right ? east : terminal.right};
    const units = Object.entries(placements).flatMap(([id, position]) => {
      const spec = catalogueUnit(id) ?? layoutAdditions[id];
      return spec && !position.removed ? [{...spec, id, ...position}] : [];
    });
    const extra = type => units.filter(item => item.type === type);
    const desks = extra("checkIn").map(({id}) => ({id, deskOffsets: [0]}));
    const belts = extra("carousel").map(({id}, index) => ({id, number: baggageClaim.carousels.length + index + 1}));
    const checkInBanks = [...checkIn.banks, ...desks].filter(available).map(bank => {
      const position = placements[bank.id] ?? {x: bank.x, z: checkIn.deskZ + screeningShift};
      return {...bank, x: position.x, z: position.z, turn: position.turn ?? 0, baseZ: position.z, deskZ: position.z, front: checkIn.front + position.z - checkIn.deskZ};
    });
    const restroomPosition = restrooms && placements[restrooms.id];
    const restroomUnit = (unit, position, approachZ = 17.7) => {
      const turn = position.turn ?? (unit.direction === -1 ? 2 : 0);
      return {...unit, turn, x: position.x, frontZ: position.z, aisleX: position.x, approachZ,
        doorZ: position.z + .72};
    };
    const restroomUnits = [restrooms && (restroomPosition ? restroomUnit(restrooms, restroomPosition) : restrooms),
      ...units.filter(item => item.type === "toilets").map(item => restroomUnit({...item, roomSize: 2.45, roomCount: 2}, item))].filter(Boolean);
    const restroomStalls = restroomUnits.flatMap(unit => Array.from({length: unit.roomCount}, (_, index) => {
      const {id: blockId, roomSize, direction = 1} = unit;
      const id = stallId(blockId, index);
      const placement = placements[id];
      const turn = placement?.turn ?? (placement ? 0 : unit.turn ?? (direction === -1 ? 2 : 0));
      const door = placement ?? localPoint({x: unit.x, z: unit.frontZ, turn}, (index + .5 - unit.roomCount / 2) * roomSize, 0);
      const label = blockId === "extra-restrooms" ? `Additional stall ${index + 1}` : `Restroom stall ${index + 1}`;
      const stall = {id, blockId, label, roomSize, turn, x: door.x, frontZ: door.z,
        aisleX: unit.aisleX, approachZ: unit.approachZ, doorZ: unit.doorZ};
      if (!placement && !unit.turn) return stall;
      const outside = localPoint({...door, turn}, 0, .72);
      const inLobby = inRestroomLobby(stall, terminalBounds, {...baggageClaim, outerX: east}, restrooms);
      const aisleX = turn === 2 ? door.x - roomSize / 2 - .45 : outside.x;
      return {...stall, aisleX: inLobby ? restrooms.aisleX : aisleX, approachZ: 17.7,
        doorZ: inLobby ? restrooms.doorZ : outside.z, outside, aisleTurnX: aisleX};
    })).filter(available);
    for (const {id, label, x, z, turn = 0, roomSize = 2.45} of extra("stall")) {
      const outside = localPoint({x, z, turn}, 0, .72);
      const aisleX = turn === 2 ? x - 1.68 : outside.x;
      restroomStalls.push({id, label, x, frontZ: z, turn, roomSize, outside, aisleX, aisleTurnX: aisleX,
        approachZ: 17.7, doorZ: outside.z});
    }
    const runway = airfield.runwayZ + backShift;
    const core = {left: west, right: east, back, front};
    const proposed = wingGeometry(core, placements);
    const geometry = proposed.issue ? wingGeometry(core, {}) : proposed;
    const {footprint, edges: exterior, wings} = geometry;
    const perimeter = exteriorPerimeter(exterior);
    const additionalGates = Object.keys(placements).filter(id => additionalGateId.test(id))
      .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))).map(id => ({id}));
    const gateEntries = [...layout.gates, ...additionalGates].filter(available)
      .map(gate => ({seating: "standard", turn: 0, ...located(gate)}));
    const originalTaxiway = airfield.taxiwayZ + backShift;
    const runwayX = placements.runway?.x ?? 0;
    // Older taxiway saves stored the centre of the paved area, which could stretch to a new gate.
    const taxiwayX = placements.taxiway?.longitudinal ? placements.taxiway.x : 0;
    const westLinkX = runwayX + (placements["taxi-link-west"]?.x ?? -45);
    const eastLinkX = runwayX + (placements["taxi-link-east"]?.x ?? 45);
    const links = {westLinkX, eastLinkX};
    const positions = gateEntries.map(entry => gateBlock(entry, terminalBounds, east, {taxiwayZ: originalTaxiway, ...links}, exterior, footprint));
    const extensions = footprint.slice(1);
    const {taxiwayZ, runwayZ, limit, shift: wingAirfieldShift} = wingAirfield(
      {taxiwayZ: originalTaxiway, runwayZ: runway}, extensions, positions, placements);
    const gates = gateEntries.map(entry => gateBlock(entry, terminalBounds, east, {taxiwayZ, ...links}, exterior, footprint));
    const rearGateXs = gates.filter(gate => !gate.turn).map(gate => gate.x);
    const airfieldTurn = placements.runway?.turn ?? 0;
    const laneEnds = gates.filter(gate => gate.turn).map(gate => gate.taxiPath.at(-1)[0]);
    const junctions = [...rearGateXs.map(x => ({x, before: 12.35, after: 9.35})),
      ...laneEnds.map(x => ({x, before: 3.7, after: 3.7}))];
    const bounds = footprintBounds(footprint);
    const westAirfield = airfieldTurn === 1;
    const apronLeft = Math.min(-49.5, ...junctions.map(({x, before}) => x - before));
    const apronRight = Math.max(49.5, ...junctions.map(({x, after}) => x + after));
    const apronEndX = westAirfield ? Math.min(apronLeft, bounds.left - 12) : Math.max(apronRight, bounds.right + 12);
    const frame = airfieldTurn % 2 ? {x: apronEndX + (westAirfield ? -15 : 15), z: Math.min(0, originalTaxiway + wingAirfieldShift + 34),
      turn: airfieldTurn, referenceZ: originalTaxiway} : null;
    const apronJoint = frame && [airfieldPoint({frame}, 0, taxiwayZ).x, taxiwayZ];
    const apronJoinX = frame && (taxiwayZ - frame.z) * (westAirfield ? -1 : 1);
    const laneEndsX = apronJoint && [Math.min(apronLeft, apronJoint[0]), Math.max(apronRight, apronJoint[0])];
    const apronLane = laneEndsX && {x: (laneEndsX[0] + laneEndsX[1]) / 2, z: taxiwayZ,
      width: laneEndsX[1] - laneEndsX[0], depth: 6.7, offsetX: 0, offsetZ: 0,
      stripeLeft: Math.min(-37.4, apronJoint[0], ...rearGateXs), stripeRight: Math.max(37.4, apronJoint[0], ...rearGateXs)};
    const airfieldGeometry = {...airfield, ...links, backShift, runwayX, runwayZ, taxiwayX, taxiwayZ, turn: airfieldTurn,
      frame, apronJoint, apronJoinX, apronLane, limit, standZ: airfield.standZ + backShift,
      apronLeft: Math.min(airfield.apronLeft, ...rearGateXs.map(x => x - 11.5)),
      apronRight: Math.max(airfield.apronRight, ...rearGateXs.map(x => x + 11.5))};
    const mainJunctions = frame ? [{x: apronJoinX, before: 3.35, after: 3.35}]
      : airfieldTurn === 2 ? junctions.map(({x, before, after}) => ({x: -x, before: after, after: before})) : junctions;
    airfieldGeometry.taxiway = taxiwayPavement(airfieldGeometry, taxiwayX, mainJunctions, frame ? -47 : -37.4, frame ? 47 : 37.4);
    const claimLeft = baggageClaim.leftX ?? terminal.right;
    const claimSeating = baggageClaim.benchRows.flatMap(({z, direction, centers = [claimLeft + 6.45]}, row) =>
      centers.map((x, column) => located({id: `claim-seats-${row + 1}-${column + 1}`, x, z, direction})));
    for (const id of claimSeatIds) {
      if (placements[id] && !claimSeating.some(seat => seat.id === id)) claimSeating.push({id, direction: -1, ...placements[id]});
    }
    const assets = Object.fromEntries(Object.entries(fixedAirfield).map(([id, asset]) => [id, located({
      ...asset, id, z: asset.z + (id === "tower" ? backShift : frontShift)
    })]));
    // Like an expanded terminal, an apron sets the default kerb back. Never move a custom road.
    if (!placements.road && gates.some(gate => gate.turn === 2)) assets.road.z = front + apronDepth + aircraftClearance + 4;
    if (!placements.parking) assets.parking.z += assets.road.z - (fixedAirfield.road.z + frontShift);
    let wingRoadShift = 0;
    if (extensions.length && !(assets.road.turn % 2)) {
      const road = assets.road;
      const kerb = Math.max(road.z, ...extensions.filter(rect =>
        rect.front > front && rect.left < road.x + road.width / 2 && rect.right > road.x - road.width / 2)
        .map(rect => rect.front + road.depth / 2 + 1.8));
      const apron = gates.some(gate => gate.turn === 2) ? footprintBounds(footprint).front + apronDepth + aircraftClearance + road.depth / 2 : road.z;
      wingRoadShift = Math.max(kerb, apron) - road.z;
      road.z += wingRoadShift;
      assets.parking.z += wingRoadShift;
    }
    const cafe = makeCafe(placements, layout.cafeTables);
    const layoutWithAssets = {...layout,
      placements, footprint, exterior, perimeter, wings, wingProblem: proposed.issue, wingRoadShift, wingAirfieldShift,
      baseline: {left: terminal.left, right: outerRight, back: terminal.back, front: terminal.front, runway},
      terminal: terminalBounds,
      corridorZ: Math.max(corridorZ + frontShift, publicWall + .35),
      walls: {publicWall, screenedWall},
      airfield: airfieldGeometry,
      gates,
      baggageClaim: {...baggageClaim, outerX: east, carousels: [...baggageClaim.carousels, ...belts].filter(available).map(located),
        seating: claimSeating.filter(available)},
      security: {...security, checkpointZ: screening, front: security.front + screeningShift, exitZ: security.exitZ + screeningShift,
        screenedWall, useExitAisle: screenedWall !== undefined,
        belt: {...security.belt, entryZ: security.belt.entryZ + screeningShift, exitZ: security.belt.exitZ + screeningShift},
        banks: [...security.banks, ...extra("security")].filter(available).map(bank => {
          const {x, z, turn = 0} = placements[bank.id] ?? bank;
          const lane = {...bank, x, z: z ?? screening, baseZ: screening, turn};
          // Sideways scanners discharge beside the portal. Reversed lanes need a return aisle.
          const exitX = turn === 2 ? x - 2.05 : localPoint(lane, security.belt.offsetX + .9, security.exitZ - security.checkpointZ).x;
          return {...lane, exitX};
        })},
      checkIn: {...checkIn, deskZ: checkIn.deskZ + screeningShift, front: checkIn.front + screeningShift,
        sortingZ: checkIn.sortingZ + screeningShift, banks: checkInBanks,
        transfer: [checkIn.transfer[0], checkIn.transfer[1], checkIn.transfer[2] + backShift]},
      sharedBenches: [...layout.sharedBenches.map((bench, i) => {
        const item = {...bench, id: bench.id ?? `shared-bench-${i + 1}`};
        const position = placements[item.id];
        return position ? {...item, ...position, aisleX: position.x - 1.65} : item;
      }), ...units.filter(item => item.type === "seating"),
      ...(restrooms && restrooms.direction !== -1 ? [located({id: "lobby-bench",
        x: (restrooms.lobbyRight ?? east) - 3.8, z: restrooms.dividerZ - .72, turn: 2})] : [])].filter(available),
      cafe,
      cafeTables: [...cafe.tables, ...units.filter(item => item.type === "cafe")],
      shops: extra("shop").map(shop => ({...shop, variant: shop.variant ?? "shop",
        ...(shop.walkIn ? shopFootprints[shop.variant ?? "shop"] : compactShop)})),
      restaurants: extra("restaurant").map(restaurant => ({...restaurant,
        ...(restaurantLayouts[restaurant.seating] ?? originalRestaurant)})),
      fixtures: extra("fixture"),
      grounds: extra("grounds"),
      restrooms,
      restroomUnits,
      restroomStalls,
      assets,
      drawnWalls: Object.entries(placements).filter(([id, position]) => drawn.test(id) && !position.removed)
        .map(([id, position]) => ({id, ...position}))
    };
    const interiorWalls = partitions(layoutWithAssets);
    const doors = [], floors = [];
    for (const [id, position] of Object.entries(placements)) {
      if (position.removed) continue;
      if (floorId.test(id)) floors.push({id, ...position});
      if (!doorId.test(id)) continue;
      const wall = interiorWalls.find(w => w.id === position.wallId);
      if (wall) doors.push({id, ...doorPosition(wall, position.fraction)});
    }
    const solidWalls = interiorWalls.flatMap(wall => wallSections(wall, layoutWithAssets.security, doors));
    const withDoors = {...layoutWithAssets, accessDoors: terminalAccessDoors(layoutWithAssets)};
    return {...withDoors, interiorWalls, solidWalls, doors, floors, landscape: landscape(withDoors, assets)};
  }

  // The initial room dividers are editable segments, just like player-built walls.
  const dividerId = /^wall-(screening|screened|security-west|security-east|claim-[1-4]|lobby-[1-4])$/;

  function partitions({placements, drawnWalls, terminal, security, baggageClaim: claim, restrooms, walls}) {
    const {back, front, right, cafeBoundaryX: west, securityEndX: east = right} = terminal;
    const {checkpointZ: z} = security;
    const segments = [];
    function add(id, label, x, z, endX, endZ, screen = false) {
      const saved = placements[id];
      if (saved?.removed) return;
      const custom = saved?.endX !== undefined;
      const original = {x, z, endX, endZ};
      segments.push({id, label, screen, custom, original, ...(custom ? saved : original)});
    }
    add("wall-screening", wallLabels["wall-screening"], west, z, east, z, true);
    if (placements["wall-screened"]) {
      add("wall-screened", wallLabels["wall-screened"], west, walls.screenedWall, east, walls.screenedWall, true);
    }
    add("wall-security-west", "Security side wall", west, z, west, front, true);
    if (terminal.securityEndX !== undefined && east !== claim.leftX && restrooms?.lobbyEntryZ === undefined) {
      add("wall-security-east", "Security side wall", east, z, east, front, true);
    }
    const left = claim.leftX ?? right;
    const aisle = claim.doorWidth / 2;
    if (claim.leftX !== undefined) {
      add("wall-claim-1", "Arrivals wall", left, claim.backZ, claim.doorX - aisle, claim.backZ);
      add("wall-claim-2", "Arrivals wall", claim.doorX + aisle, claim.backZ, claim.outerX, claim.backZ);
      add("wall-claim-3", "Arrivals wall", left, claim.backZ, left, front);
    } else {
      add("wall-claim-1", "Arrivals wall", left, restrooms.dividerZ, left, claim.doorZ - aisle);
      add("wall-claim-2", "Arrivals wall", left, claim.doorZ + aisle, left, front);
    }
    if (restrooms && restrooms.direction !== -1) {
      const {lobbyLeft = left, lobbyRight = claim.outerX, dividerZ, doorZ, doorWidth} = restrooms;
      add("wall-lobby-1", "Restroom wall", lobbyLeft, back, lobbyLeft, doorZ - doorWidth / 2);
      add("wall-lobby-2", "Restroom wall", lobbyLeft, doorZ + doorWidth / 2, lobbyLeft, dividerZ);
      add("wall-lobby-3", "Restroom wall", lobbyLeft, dividerZ, lobbyRight, dividerZ);
    }
    return [...segments, ...drawnWalls.map(wall => ({...wall, label: "Drawn wall", custom: true}))];
  }

  // Store doors relative to their parent so a redraw, turn or resize keeps the opening attached.
  function doorPosition(wall, fraction) {
    const {x, z, endX, endZ} = wall;
    return {wallId: wall.id, fraction, x: x + fraction * (endX - x), z: z + fraction * (endZ - z), turn: x === endX ? 1 : 0};
  }

  function nearestDoor(layout, point) {
    let best, distance = 1.5;
    for (const wall of layout.interiorWalls) {
      const dx = wall.endX - wall.x, dz = wall.endZ - wall.z;
      const length = Math.hypot(dx, dz);
      if (length < 2) continue;
      const along = ((point.x - wall.x) * dx + (point.z - wall.z) * dz) / length;
      const door = doorPosition(wall, Math.max(1, Math.min(length - 1, Math.round(along * 2) / 2)) / length);
      const d = Math.hypot(door.x - point.x, door.z - point.z);
      if (d < distance) { best = door; distance = d; }
    }
    return best;
  }

  function wingFromRoom(layout, start, end) {
    const drawnRoom = {left: Math.min(start.x, end.x), right: Math.max(start.x, end.x),
      back: Math.min(start.z, end.z), front: Math.max(start.z, end.z)};
    if (rectInFootprint(layout.footprint, drawnRoom)) return null;
    for (const edge of layout.perimeter) {
      const {axis, turn, fixed, spans} = edge;
      const normal = axis === "x" ? ["left", "right"] : ["back", "front"];
      const along = axis === "x" ? ["back", "front"] : ["left", "right"];
      const [from, to] = along.map(key => drawnRoom[key]);
      if (!spans.some(([a, b]) => from >= a - 1e-8 && to <= b + 1e-8)) continue;
      if (drawnRoom[normal[0]] > fixed + 1e-8 || drawnRoom[normal[1]] < fixed - 1e-8) continue;
      const outer = normal[turn < 2 ? 0 : 1];
      const depth = (drawnRoom[outer] - fixed) * outward(turn);
      if (depth <= 1e-8 || !rectInFootprint(layout.footprint, {...drawnRoom, [outer]: fixed})) continue;
      return {parent: exteriorOwner(edge, (from + to) / 2).id, from, to, depth};
    }
    return null;
  }

  function wingFromWall(layout, start, end, axis) {
    const startInside = inFootprint(layout.footprint, start.x, start.z);
    const endInside = inFootprint(layout.footprint, end.x, end.z);
    if (!startInside && endInside) [start, end] = [end, start];
    else if (!startInside) return null;
    const along = axis === "x" ? "z" : "x";
    const alongStart = start[along];
    const alignedEnd = {...end, [along]: alongStart};
    if (inFootprint(layout.footprint, alignedEnd.x, alignedEnd.z)) return null;
    const outwardSign = Math.sign(end[axis] - start[axis]);
    // Use the first perimeter crossed by the straight wall.
    const edges = layout.perimeter.filter(edge => edge.axis === axis && outward(edge.turn) === outwardSign &&
      (edge.fixed - start[axis]) * outwardSign >= -1e-8 && (end[axis] - edge.fixed) * outwardSign > 1e-8)
      .sort((a, b) => Math.abs(a.fixed - start[axis]) - Math.abs(b.fixed - start[axis]));
    for (const edge of edges) {
      const span = edge.spans.find(([from, to]) => alongStart >= from - 1e-8 && alongStart <= to + 1e-8);
      if (!span) continue;
      const [low, high] = span;
      const aimed = snapWingCoordinate(end[along], 0, .5, low, high);
      let side = Math.sign(aimed - alongStart) || 1;
      // A perpendicular stroke uses 4 m of width. Start it on the other
      // side if the chosen side would overshoot a corner.
      if (Math.abs(aimed - alongStart) < 4 && (alongStart + side * 4 < low || alongStart + side * 4 > high)) side *= -1;
      const alongEnd = Math.max(low, Math.min(high, alongStart + side * Math.max(4, Math.abs(aimed - alongStart))));
      return {parent: exteriorOwner(edge, (alongStart + alongEnd) / 2).id, from: Math.min(alongStart, alongEnd), to: Math.max(alongStart, alongEnd),
        depth: (end[axis] - edge.fixed) * outwardSign};
    }
    return null;
  }

  function drawRoom(layout, start, end, material) {
    const x = Math.min(start.x, end.x), z = Math.min(start.z, end.z);
    const endX = Math.max(start.x, end.x), endZ = Math.max(start.z, end.z);
    if (!rectInFootprint(layout.footprint, {left: x, right: endX, back: z, front: endZ}))
      return {issue: "Keep the whole rectangle inside the terminal."};
    const min = material ? .5 : 2;
    if (endX - x < min || endZ - z < min) return {issue: "Choose corners at least " + min + " m apart on each axis."};
    const placements = {...layout.placements};
    function add(prefix, position) {
      let i = 1;
      while (placements[prefix + i]) i++;
      placements[prefix + i] = position;
    }
    if (material) {
      for (const patch of layout.floors) {
        if (x >= patch.endX || endX <= patch.x || z >= patch.endZ || endZ <= patch.z) continue;
        if (x > patch.x || z > patch.z || endX < patch.endX || endZ < patch.endZ)
          return {issue: "Cover the whole finish or lift it first."};
        delete placements[patch.id];
      }
      add("floor-", {x, z, endX, endZ, material});
    } else {
      // Reuse shared sides of adjacent rooms and the existing terminal shell.
      function side(horizontal, fixed, from, to) {
        const same = layout.interiorWalls.filter(wall => horizontal ? wall.z === fixed && wall.endZ === fixed
          : wall.x === fixed && wall.endX === fixed);
        const spans = same.map(wall => (horizontal ? [wall.x, wall.endX] : [wall.z, wall.endZ]).sort((a, b) => a - b));
        for (const edge of layout.exterior) {
          if (edge.axis === (horizontal ? "z" : "x") && edge.fixed === fixed) spans.push(...edge.spans);
        }
        for (const [low, high] of spans.sort((a,b) => a[0]-b[0]).concat([[to,to]])) {
          if (low > from) add("partition-", horizontal ? {x: from, z: fixed, endX: Math.min(to, low), endZ: fixed}
            : {x: fixed, z: from, endX: fixed, endZ: Math.min(to, low)});
          from = Math.max(from, high);
          if (from >= to) break;
        }
      }
      for (const edge of [z, endZ]) side(true, edge, x, endX);
      for (const edge of [x, endX]) side(false, edge, z, endZ);
      if (Object.keys(placements).length === Object.keys(layout.placements).length) return {issue: "These walls are already in place."};
    }
    return {placements};
  }

  function screeningOpenings({x, z, endZ}, lane, security) {
    const horizontal = z === endZ;
    const across = horizontal ? lane.z - z : lane.x - x;
    if (horizontal !== !(lane.turn % 2) || Math.abs(across) >= .32) return [];
    const along = horizontal ? lane.x : lane.z;
    const sign = lane.turn === 0 || lane.turn === 3 ? 1 : -1;
    const portal = along + sign * security.portalOffsetX, belt = along + sign * security.belt.offsetX;
    return [[portal - security.portalWidth / 2, portal + security.portalWidth / 2], [belt - .56, belt + .56]];
  }

  function wallCrossesLane(wall, lane, security) {
    const [start, end] = wall.z === wall.endZ ? [wall.x, wall.endX] : [wall.z, wall.endZ];
    const low = Math.min(start, end), high = Math.max(start, end);
    return screeningOpenings(wall, lane, security).some(([from, to]) => from < high && to > low);
  }

  function attachedScreeningLanes(layout, {start, end}) {
    const wall = {...start, endX: end.x, endZ: end.z};
    return layout.security.banks.filter(lane => wallCrossesLane(wall, lane, layout.security));
  }

  // Use the same openings for rendering, placement checks and walking routes.
  function wallSections(wall, security, doors) {
    const {id, x, z, endX, endZ, custom} = wall;
    const horizontal = z === endZ;
    const gaps = doors.filter(door => door.wallId === id).map(door => {
      const along = horizontal ? door.x : door.z;
      return [along - .8, along + .8];
    });
    for (const lane of security.banks) {
      const openings = screeningOpenings(wall, lane, security);
      if (openings.length) gaps.push(...openings);
      else if (!custom && (id === "wall-screened" || id === "wall-screening")) {
        gaps.push([lane.exitX - .64, lane.exitX + .64]);
      }
    }
    let start = horizontal ? Math.min(x, endX) : Math.min(z, endZ);
    const finish = horizontal ? Math.max(x, endX) : Math.max(z, endZ);
    const sections = [];
    function append(end) {
      if (end > start) sections.push({id, ...(horizontal ? {x: start, z, endX: end, endZ: z} : {x, z: start, endX: x, endZ: end})});
    }
    for (const [a, b] of gaps.sort((a, b) => a[0] - b[0])) {
      append(Math.min(a, finish));
      start = Math.max(start, b);
    }
    append(finish);
    return sections;
  }

  function restroomLobbyBounds(terminal, claim, lobby) {
    if (!lobby || lobby.direction === -1) return null;
    return {left: lobby.lobbyLeft ?? terminal.right, right: lobby.lobbyRight ?? claim.outerX,
      back: terminal.back, front: lobby.dividerZ};
  }

  function inRestroomLobby({x, frontZ, roomSize, turn}, terminal, claim, lobby) {
    const bounds = restroomLobbyBounds(terminal, claim, lobby);
    const center = localPoint({x, z: frontZ, turn}, 0, -roomSize / 2);
    const entry = localPoint({x, z: frontZ, turn}, 0, .85);
    return bounds && center.x - roomSize / 2 >= bounds.left + .2 && center.x + roomSize / 2 <= bounds.right - .2 &&
      center.z - roomSize / 2 >= bounds.back + .2 && center.z + roomSize / 2 <= Math.min(lobby.doorZ - .35, bounds.front - .95) &&
      entry.x > bounds.left && entry.x < bounds.right && entry.z > bounds.back + .2;
  }

  function stations(layout) {
    return Object.entries(stationLabels).flatMap(([type, label]) => {
      const group = layout[type];
      return group.banks.slice().sort((a, b) => a.x - b.x).map((bank, index) => ({
        id: bank.id, x: bank.x, turn: bank.turn ?? 0, type, label: label + " " + (index + 1),
        z: bank.z ?? group.deskZ ?? group.checkpointZ
      }));
    });
  }

  function planningItems(layout) {
    const {security, checkIn, baggageClaim, airfield, baseline} = layout;
    const item = (id, type, label, x, z, width, depth, offsetZ = 0, offsetX = 0) =>
      ({id, type, label, x, z, width, depth, offsetX, offsetZ});
    const wall = edge => {
      const {id, axis, fixed, from, to, spans} = edge;
      const middle = (from + to) / 2, horizontal = axis === "z";
      return {...item(id, "wall", wallLabels[id] ?? wallLabels[exteriorIds[edge.turn]], horizontal ? middle : fixed,
        horizontal ? fixed : middle, horizontal ? to - from : .9, horizontal ? .9 : to - from),
        ...edge, spans};
    };
    const rotated = (entry, turn, rotations) => ({...entry, ...sizeAfterRotation(entry, turn), turn, rotations});
    return [
      ...stations(layout).map(station => {
        const group = station.type === "checkIn" ? checkIn : security;
        const tail = group.front - (group.deskZ ?? group.checkpointZ) + queueDepth + .18;
        const before = station.type === "checkIn" ? .615 : 1.95;
        const area = item(station.id, station.type, station.label, station.x, station.z,
          Math.max(group.width + .32, station.type === "security" ? 3.35 : 2.15), tail + before, (tail - before) / 2);
        return rotated(area, station.turn, 4);
      }),
      ...layout.gates.map(gate => ({
        id: gate.id, type: "gate", label: "Gate " + gate.id, ...gateFootprint(gate),
        stand: {id: gate.id, type: "stand", label: "Aircraft stand", ...aircraftStand(gate)},
        axis: gate.turn % 2 ? "z" : "x", ground: true, seating: gate.seating, turn: gate.turn, edgeId: gate.edgeId, rotations: 4})),
      ...baggageClaim.carousels.map(({id, number, x, z, turn = 0}) =>
        ({...rotated(item(id, "carousel", `Carousel ${number}`, x, z, 8.05, 4.45), turn, 4), offsetX: 3.275})),
      ...baggageClaim.seating.map(({id, x, z, turn = 0}, index) => rotated(
        item(id, "claimSeats", `Baggage claim seating ${index + 1}`, x, z, 8.28, 1.42), turn, 4)),
      ...layout.sharedBenches.map(({id, x, z, turn = 0}, index) => rotated(item(id, "seating", `Shared bench ${index + 1}`, x, z, 2.65, 1.25), turn, 4)),
      ...(!layout.cafe.removed ? [{...rotated(item("cafe", "cafeUnit", "Café", layout.cafe.x, layout.cafe.z,
        layout.cafe.width, layout.cafe.depth), layout.cafe.turn, 4), seating: layout.cafe.seating}] : []),
      ...layout.cafeTables.map(({id, x, z, turn = 0, parent}, index) => ({
        ...rotated(item(id, "cafe", `Café table ${index + 1}`, x, z, 1.5, 2.65), turn, 4), hidden: Boolean(parent), parent
      })),
      ...layout.fixtures.map(({id, label, variant, approach, x, z, width, depth, turn = 0}) =>
        ({...rotated(item(id, "fixture", label, x, z, width, depth), turn, 4), variant, approach})),
      ...layout.grounds.map(({id, label, variant, surface, height, x, z, width, depth, turn = 0}) =>
        ({...rotated(item(id, "grounds", label, x, z, width, depth), turn, 4), variant, surface, height, ground: true})),
      ...[...layout.shops, ...layout.restaurants].map(({id, type, x, z, label, width, depth, turn = 0, walkIn, seating}) =>
        ({...rotated(item(id, type, label, x, z, width, depth), turn, 4), walkIn, seating})),
      ...layout.restroomUnits.map(({id, x, frontZ, direction = 1, roomSize, roomCount, turn = direction === 1 ? 0 : 2, label = "Restroom block"}) =>
        ({...rotated(item(id, "toilets", label, x, frontZ, roomSize * roomCount + .25, roomSize + .45, -(roomSize - .3) / 2), turn, 4), hidden: true})),
      ...layout.restroomStalls.map(({id, blockId, label, x, frontZ, turn, roomSize}) =>
        ({...rotated(item(id, "stall", label, x, frontZ, roomSize, roomSize, -roomSize / 2), turn, 4), blockId, roomSize})),
      ...layout.perimeter.map(wall),
      ...layout.accessDoors.map(({id, label, x, z, width, turn, edgeId}) =>
        ({...rotated(item(id, "accessDoor", label, x, z, width, .85), turn), edgeId, openingWidth: width})),
      ...airfieldStructures(airfield),
      ...Object.values(layout.assets).map(({id, label, x, z, width, depth, rotations, turn = 0}) =>
        ({...rotated(item(id, id, label, x, z, width, depth), turn, rotations), ground: true})),
      ...layout.landscape.map(({id, type, label, x, z, scale = 1, turn = 0}) => {
        const size = type === "light" ? .7 : scale * 1.25;
        return {...item(id, type, label, x, z, size, size), ground: type !== "plant", turn, rotations: 4};
      }),
      ...layout.doors.map(({id, x, z, turn}) => rotated(item(id, "door", "Door", x, z, 1.8, .6), turn)),
      ...layout.interiorWalls.map(({id, label, x, z, endX, endZ, screen, custom, original}) => ({screen, custom, original, ...item(id, "partition", label, (x + endX) / 2, (z + endZ) / 2,
        Math.max(.36, Math.abs(endX - x)), Math.max(.36, Math.abs(endZ - z))), rotations: 4, start: {x, z}, end: {x: endX, z: endZ}}))
    ];
  }

  function snapWingCoordinate(value, origin, step, min, max, walls = []) {
    const target = Math.max(min, Math.min(max, value));
    const aligned = [min, max, ...walls].filter(wall => wall >= min && wall <= max &&
      Math.abs(wall - target) <= step / 2);
    if (aligned.length) return aligned.sort((a, b) => Math.abs(a - target) - Math.abs(b - target))[0];
    const grid = origin + Math.round((target - origin) / step) * step;
    return Math.max(min, Math.min(max, Number(grid.toFixed(5))));
  }

  function placementArea(item, layout) {
    const {id, type, x, z, width, depth, offsetX, offsetZ} = item;
    const {terminal, baseline, security, baggageClaim} = layout;
    const zAt = (back, front) => ({left: x, right: x, back, front, originZ: z, margin: 1.1});
    const xAt = (left, right, margin = .85) => ({left, right, back: z, front: z, originZ: z, margin});
    const {backShift} = layout.airfield;
    if (item.parts?.length > 1) {
      const areas = item.parts.map(edge => placementArea({...item, ...edge, parts: undefined}, layout));
      return {
        left: Math.max(...areas.map(area => area.left)), right: Math.min(...areas.map(area => area.right)),
        back: Math.max(...areas.map(area => area.back)), front: Math.min(...areas.map(area => area.front)),
      };
    }
    if (item.wing) {
      const wing = layout.wings.find(({id}) => id === item.wing);
      const {rect, turn, spec} = wing, sign = outward(item.turn);
      const dimension = item.axis === "x" ? [rect.left, rect.right] : [rect.back, rect.front];
      const sideWall = item.turn % 2 !== turn % 2;
      const join = item.turn === (turn + 2) % 4;
      const minWidth = spec.wallResize ? Math.min(.5, dimension[1] - dimension[0]) : 4;
      const minDepth = spec.wallResize ? 0 : 3;
      const minSize = sideWall ? minWidth : minDepth;
      const bounds = item.axis === "x" ? [-72, 72] : [-35, 62];
      if (sign < 0) bounds[1] = Math.min(bounds[1], join ? item.fixed : dimension[1] - minSize);
      else bounds[0] = Math.max(bounds[0], join ? item.fixed : dimension[0] + minSize);
      return item.axis === "x" ? xAt(...bounds) : zAt(...bounds);
    }
    if (item.local) {
      const {airfield, wingAirfieldShift} = layout;
      if (type === "taxiLink") {
        const range = id === "taxi-link-west" ? [-47, -34] : [34, 47];
        const points = range.map(offset => airfieldPoint(airfield, airfield.runwayX + offset, item.local.z));
        const [low, high] = points.map(point => point[item.axis]).sort((a, b) => a - b);
        return item.axis === "x" ? {...xAt(low, high, 2), originX: x} : {...zAt(low, high), originZ: z};
      }
      const rearLimit = Math.min(-20.8 + backShift, airfield.limit);
      const back = (id === "runway" ? baseline.runway : starter.airfield.taxiwayZ + backShift) - 42 + wingAirfieldShift;
      const front = id === "runway" ? Math.min(rearLimit - 17, airfield.limit - 22.8) : rearLimit;
      const points = [airfieldPoint(airfield, -72, back), airfieldPoint(airfield, 72, front)];
      const [left, right] = points.map(point => point.x).sort((a, b) => a - b);
      const [near, far] = points.map(point => point.z).sort((a, b) => a - b);
      return {left, right, back: near, front: far, originX: x, originZ: z, margin: 2};
    }
    switch (id) {
      case "wall-west": return {...xAt(-72, -10), originX: baseline.left};
      case "wall-east": return {...xAt(baggageClaim.exitX + 1.5, 72), originX: baseline.right};
      case "wall-front": return {...zAt(18.8, 62), originZ: baseline.front};
      case "wall-back": return {...zAt(baseline.back - 33, baseline.back), originZ: baseline.back};
      case "wall-public": return {...zAt(25.35, terminal.front - 1.05), originZ: 27.35};
      case "road": return item.turn % 2
        ? {left: -77, right: 77, back: terminal.front - 36, front: terminal.front + 46, originZ: 36.2, margin: 1}
        : {left: -9, right: 9, back: terminal.front + 5.7, front: Math.max(terminal.front + 46, layout.assets.road.z + 24), originZ: 36.2, margin: 1};
    }
    if (type === "gate") {
      if (item.turn % 2) return {...zAt(terminal.back + depth / 2 - offsetZ + .3,
        terminal.front - depth / 2 - offsetZ - .3), originZ: terminal.back};
      return xAt(terminal.left + width / 2 - offsetX + .3, baggageClaim.outerX - width / 2 - offsetX - .3);
    }
    const horizontal = (left, right) => [left + width / 2 - offsetX, right - width / 2 - offsetX];
    const vertical = (back, front) => [back + depth / 2 - offsetZ, front - depth / 2 - offsetZ];
    let limits;
    if (["tree", "light", "tower", "grounds"].includes(type)) {
      const road = assetBounds(layout.assets.road);
      limits = [Math.min(-77, road.left - 5), Math.max(77, road.right + 5),
        Math.min(-70 + backShift, road.back - 5), Math.max(70, road.front + 11)];
    }
    else if (type === "parking") limits = layout.assets.road.turn % 2
      ? [-93, 93, terminal.front, Math.max(94, layout.assets.road.z + 58)]
      : [-72, 72, layout.assets.road.z + 4, Math.max(94, layout.assets.road.z + 58)];
    else {
      const pad = type === "partition" ? 0 : .15;
      const {left, right, back, front} = footprintBounds(layout.footprint);
      limits = [left + pad, right - pad, back + pad, front - pad];
    }
    const [left, right] = horizontal(...limits.slice(0, 2));
    const [back, front] = vertical(...limits.slice(2));
    const originZ = type === "security" ? security.checkpointZ : type === "checkIn" ? layout.checkIn.deskZ
      : type === "carousel" ? 19.3 : type === "cafeUnit" ? cafeOrigin.z : type === "stall" ? z : 0;
    return {left, right, back, front, originX: type === "cafeUnit" ? cafeOrigin.x : type === "stall" ? x : undefined,
      originZ, margin: .45};
  }

  const fits = ({x, z}, {left, right, back, front}) => x >= left - 1e-8 && x <= right + 1e-8 && z >= back - 1e-8 && z <= front + 1e-8;

  function followEdge(segment, axis, previous, next) {
    const end = axis === "x" ? "endX" : "endZ";
    if (segment[axis] === segment[end]) return segment;
    for (const key of [axis, end]) {
      if (Math.abs(segment[key] - previous) <= .24) return {...segment, [key]: next};
    }
    return segment;
  }

  function partitionAxis(item, part) {
    const horizontal = item.start.z === item.end.z;
    return (part === "center" ? !horizontal : horizontal) ? "x" : "z";
  }

  // End handles change length. Sliding the middle stretches only dividers
  // that actually terminate on this segment, including T junctions.
  function resizePartition(layout, item, part, value) {
    const axis = partitionAxis(item, part), cross = axis === "x" ? "z" : "x";
    const endKey = axis === "x" ? "endX" : "endZ";
    const {start, end} = item;
    const slide = part === "center";
    const origin = slide ? start[axis] : item[part][axis];
    const bounds = footprintBounds(layout.footprint);
    let low = axis === "x" ? bounds.left : bounds.back;
    let high = axis === "x" ? bounds.right : bounds.front;
    const joints = [];
    const near = Math.min(start[cross], end[cross]), far = Math.max(start[cross], end[cross]);
    if (!slide) {
      const fixed = part === "start" ? end[axis] : start[axis];
      if (origin < fixed) high = fixed - 1;
      else low = fixed + 1;
    }
    const snaps = [low, high];
    for (const wall of layout.interiorWalls) {
      if (wall.id === item.id) continue;
      const across = cross === "x" ? wall.endX : wall.endZ;
      if (wall[axis] === wall[endKey]) {
        if (Math.min(wall[cross], across) <= far && Math.max(wall[cross], across) >= near) snaps.push(wall[axis]);
        continue;
      }
      if (wall[cross] < near - .24 || wall[cross] > far + .24) continue;
      const a = Math.min(wall[axis], wall[endKey]), b = Math.max(wall[axis], wall[endKey]);
      if (slide && (Math.abs(origin - a) <= .24 || Math.abs(origin - b) <= .24)) {
        joints.push(wall);
        if (Math.abs(origin - a) <= .24) high = Math.min(high, b - 1);
        else low = Math.max(low, a + 1);
      } else if (!slide && Math.abs(wall[cross] - near) < 1e-8) {
        if (a >= origin) high = Math.min(high, a);
        if (b <= origin) low = Math.max(low, b);
      }
    }
    let coordinate = origin + Math.round((value - origin) * 2) / 2;
    if (!slide && Math.abs(value - origin) > .24) {
      const close = snaps.filter(snap => Math.abs(snap - value) <= .24);
      if (close.length) coordinate = close.sort((a, b) => Math.abs(a - value) - Math.abs(b - value))[0];
    }
    coordinate = Math.max(low, Math.min(high, coordinate));
    if (Math.abs(coordinate - origin) < 1e-8) return {placements: layout.placements, coordinate};
    const segment = {...start, endX: end.x, endZ: end.z};
    if (part !== "end") segment[axis] = coordinate;
    if (part !== "start") segment[endKey] = coordinate;
    const placements = movePlacement(layout, item, segment);
    for (const wall of joints) {
      const {x, z, endX, endZ} = wall;
      const joined = followEdge({x, z, endX, endZ}, axis, origin, coordinate);
      if (wall.id === "wall-screening") joined.baseZ = layout.security.checkpointZ;
      placements[wall.id] = joined;
    }
    // Keep each doorway at the same distance along the floor when an end moves.
    // A door on the wall being slid travels sideways with that wall.
    const stretched = new Set(joints.map(wall => wall.id));
    if (!slide) stretched.add(item.id);
    for (const door of layout.doors) {
      if (!stretched.has(door.wallId)) continue;
      const wall = placements[door.wallId];
      const along = wall.x === wall.endX ? "z" : "x";
      const finish = along === "x" ? wall.endX : wall.endZ;
      const length = finish - wall[along];
      const fraction = (door[along] - wall[along]) / length;
      if (fraction * Math.abs(length) < .999 || (1 - fraction) * Math.abs(length) < .999) {
        return {placements, coordinate, issue: "Leave 1 m from the door centre to each wall end."};
      }
      placements[door.id] = {...placements[door.id], fraction};
    }
    return {placements, coordinate};
  }

  function moveScreeningLanes(layout, item, position, turn, placements, attachmentIds) {
    const {start, end} = item;
    const [spanX, spanZ] = rotateOffset(end.x - start.x, end.z - start.z, turn);
    const {x, z, endX, endZ} = position;
    const rigid = Math.abs(Math.abs(endX - x) - Math.abs(spanX)) < 1e-8 &&
      Math.abs(Math.abs(endZ - z) - Math.abs(spanZ)) < 1e-8;
    const horizontal = start.z === end.z;
    if (!rigid && (turn || horizontal !== (z === endZ))) return;
    // A parallel redraw can shift the wall and trim an end in the same edit.
    const centerX = rigid || !horizontal ? (x + endX) / 2 : item.x;
    const centerZ = rigid || horizontal ? (z + endZ) / 2 : item.z;
    if (!turn && Math.abs(centerX - item.x) < 1e-8 && Math.abs(centerZ - item.z) < 1e-8) return;
    const lanes = attachmentIds ? layout.security.banks.filter(lane => attachmentIds.has(lane.id)) : attachedScreeningLanes(layout, item);
    for (const lane of lanes) {
      const [dx, dz] = rotateOffset(lane.x - item.x, lane.z - item.z, turn);
      const moved = {x: centerX + dx, z: centerZ + dz, turn: (lane.turn + turn) % 4};
      if (rigid || wallCrossesLane(position, moved, layout.security)) placements[lane.id] = {...placements[lane.id], ...moved};
    }
  }

  function movePlacement(layout, item, position, {attachmentIds} = {}) {
    if (item.local) {
      const {turn, runwayX} = layout.airfield;
      const dx = position.x - item.x, dz = position.z - item.z;
      const [localX, localZ] = turn % 2 ? rotateOffset(dx, dz, 4 - turn) : [turn === 2 ? -dx : dx, dz];
      const positionX = item.local.x + localX;
      const positionZ = item.local.z + localZ;
      const placement = item.type === "taxiLink" ? {x: positionX - runwayX, z: item.local.z}
        : {x: positionX, z: positionZ};
      if (item.type === "taxiway") placement.longitudinal = true;
      return {...layout.placements, [item.id]: {...layout.placements[item.id],
        ...placement}};
    }
    if (item.parts?.length > 1) {
      let placements = layout.placements;
      for (const edge of item.parts) {
        // Each rectangle keeps its own attachment coordinates in the save.
        placements = movePlacement({...layout, placements}, {...item, ...edge, parts: undefined}, position);
      }
      return placements;
    }
    if (item.wing) {
      const wing = layout.wings.find(({id}) => id === item.wing);
      const coordinate = position[item.axis];
      const side = item.axis === "x" ? "z" : "x";
      const depth = (coordinate - item.fixed) * outward(item.turn);
      const placements = {...layout.placements};
      const gates = layout.gates.filter(gate => gate.edgeId === item.id);
      if (item.turn === (wing.turn + 2) % 4) {
        // The join stays fixed. Extend only its exposed spans into the empty corner.
        if (depth <= 1e-8) return layout.placements;
        let number = 1;
        for (const [from, to] of item.spans) {
          while (placements["wing-" + number]) number++;
          const id = "wing-" + number;
          placements[id] = {parent: item.id, from, to, depth, wallResize: true};
          for (const gate of gates.filter(gate => gate[side] >= from && gate[side] <= to)) {
            placements[gate.id] = {...placements[gate.id], edgeId: id + "-" + wingSides[item.turn]};
          }
          for (const door of layout.accessDoors.filter(door => door.edgeId === item.id && door.along >= from && door.along <= to)) {
            placements[door.id] = {...placements[door.id], x: door.x, z: door.z, edgeId: id + "-" + wingSides[item.turn]};
          }
        }
      } else {
        const revised = {...placements[item.wing]};
        if (item.turn === wing.turn) revised.depth += depth;
        else revised[outward(item.turn) < 0 ? "from" : "to"] = coordinate;
        if (item.extensionOf && revised.depth <= 1e-8) {
          delete placements[item.wing];
          for (const gate of gates) placements[gate.id] = {...placements[gate.id], edgeId: item.extensionOf};
          for (const door of layout.accessDoors.filter(door => door.edgeId === item.id)) {
            placements[door.id] = {...placements[door.id], edgeId: item.extensionOf};
          }
        } else placements[item.wing] = revised;
      }
      for (const wall of layout.interiorWalls) {
        if (!wall.custom) continue;
        const a = wall[side], b = side === "x" ? wall.endX : wall.endZ;
        if (item.spans.some(([from, to]) => a === b && a >= from && a <= to)) {
          placements[wall.id] = followEdge(placements[wall.id], item.axis, item.fixed, coordinate);
        }
      }
      return placements;
    }
    const legacyShift = item.id === "wall-screening" && !item.custom && position.endX === undefined && position.turn === undefined;
    const turn = position.endX === undefined ? position.turn ?? 0 : 0;
    if (!legacyShift && item.type === "partition" && position.endX === undefined) {
      const [dx, dz] = rotateOffset(item.end.x - item.x, item.end.z - item.z, position.turn);
      const {x, z} = position;
      position = {x: x - dx, z: z - dz, endX: x + dx, endZ: z + dz};
    }
    if (item.id === "parking" && layout.wingRoadShift) position = {...position, z: position.z - layout.wingRoadShift};
    const result = {...layout.placements, [item.id]: {...layout.placements[item.id], ...position}};
    if (item.type === "partition" && position.removed) {
      for (const door of layout.doors) if (door.wallId === item.id) delete result[door.id];
    } else if (item.type === "partition" && !legacyShift) {
      moveScreeningLanes(layout, item, position, turn, result, attachmentIds);
    }
    // Preset assets derive their positions from the shell. Translate explicit placements
    // by the same amount, preserving the player's offsets and the applied layout.
    if (item.type === "wall") {
      const delta = position[item.axis] - item[item.axis];
      // Growing the main shell fills the space beside existing extensions. Keep their outer edges in place.
      for (const {id, spec} of layout.wings) {
        if (result[id].anchor !== undefined) continue;
        const parent = layout.exterior.find(edge => edge.id === spec.parent);
        result[id] = {...result[id], anchor: parent.fixed};
      }
      // Keep perpendicular dividers joined to the perimeter, including custom checkpoints.
      for (const wall of layout.interiorWalls) {
        if (wall.custom) result[wall.id] = followEdge(result[wall.id], item.axis, item[item.axis], position[item.axis]);
      }
      const attached = item.id === "wall-front" ? ["road", "parking"] :
        item.id === "wall-back" ? ["runway", "taxiway", "tower", "taxi-link-east", "taxi-link-west"] : [];
      for (const id of attached) {
        if (result[id]) result[id] = {...result[id], z: result[id].z + delta};
      }
      for (const gate of layout.gates) {
        if (["wall-back", "wall-west", "wall-front", "wall-east"][gate.turn] !== item.id || !result[gate.id]) continue;
        result[gate.id] = {...result[gate.id], [item.axis]: gate[item.axis] + delta};
      }
    }
    if (!legacyShift && item.id === "wall-screening") result[item.id].baseZ = layout.security.checkpointZ;
    if (legacyShift) {
      const shift = position.z - layout.security.checkpointZ;
      for (const {id, x, z, turn, deskZ} of [...layout.checkIn.banks, ...layout.security.banks]) {
        if (turn || deskZ !== undefined || result[id]) result[id] = {...result[id], x, z: z + shift};
      }
    }
    return result;
  }

  function overlaps(a, b, clearance) {
    return Math.abs(a.x + a.offsetX - b.x - b.offsetX) < (a.width + b.width) / 2 + clearance &&
      Math.abs(a.z + a.offsetZ - b.z - b.offsetZ) < (a.depth + b.depth) / 2 + clearance;
  }

  function groundsObstructions(item) {
    if (item.variant !== "canopy") return [boundsOf(item)];
    return [-2.77, 2.77].flatMap(x => [-1.27, 1.27].map(z =>
      boundsOf({...localPoint(item, x, z), width: .36, depth: .36})));
  }

  // Compile one visibility graph for the floor. Draft validation and passengers
  // use identical wall openings, conveyor footprints and queue approaches.
  function walkingMap(layout, {screeningClosed = false} = {}) {
    const {terminal: {floor}, footprint} = layout;
    const point = (x, z) => [x, floor, z];
    const walls = layout.solidWalls.map(({x, z, endX, endZ}) => [Math.min(x, endX) - .24, Math.max(x, endX) + .24,
      Math.min(z, endZ) - .24, Math.max(z, endZ) + .24]);
    function block(origin, dx, dz, width, depth) {
      const {x, z} = localPoint(origin, dx, dz);
      if (origin.turn % 2) [width, depth] = [depth, width];
      walls.push([x - width / 2, x + width / 2, z - depth / 2, z + depth / 2]);
    }
    for (const door of layout.accessDoors) {
      for (const along of accessDoorMullions(door.width)) block(door, along, 0, .26, .38);
    }
    for (const {frame, lounge} of layout.gates) {
      block(frame, gateDesk.x, gateDesk.z, 1.75, 1.05);
      // Block only the bench backs, leaving seat positions reachable.
      for (const dx of lounge.benches) {
        block(frame, dx, 10, 2.52, .23);
        block(frame, dx, 13.05, 2.52, .23);
      }
    }
    for (const fixture of layout.fixtures) {
      // Leave seat centres open so a passenger can sit down and get up.
      if (fixture.variant === "chair") block(fixture, 0, -.3, .85, .14);
      else if (fixture.seats) {
        block(fixture, 0, -fixture.depth / 2 + .19, fixture.width, .3);
        if (fixture.variant === "quietPod") {
          for (const side of [-1, 1]) block(fixture, side * 1.4, -.17, .2, 1.73);
        }
      } else block(fixture, 0, 0, fixture.width, fixture.depth);
    }
    for (const shop of layout.shops) {
      if (shop.walkIn) {
        const {shelves, display, counter} = shopFixtures(shop);
        for (const {x, z, width, depth} of [...shelves, counter, ...(display ? [display] : [])]) block(shop, x, z, width, depth);
      } else if (shop.variant !== "shop") block(shop, 0, -.38, 3.3, 1.55);
    }
    for (const restaurant of layout.restaurants) {
      const {x, z, width, depth} = restaurant.counter;
      block(restaurant, x, z, width, depth);
      for (const table of restaurant.tables) {
        block(restaurant, table.x, table.z, 1.12, .84);
        for (const side of [-1, 1]) block(restaurant, table.x + side * 1.19, table.z, .14, .59);
      }
    }
    for (const belt of layout.baggageClaim.carousels) block({...belt, x: belt.x + 3.275}, 0, 0, 8.05, 1.9);
    if (!layout.cafe.removed) {
      block(layout.cafe, 0, -3.85, layout.cafe.width, .5);
      block(layout.cafe, layout.cafe.counterX, -2.83, layout.cafe.counterWidth, 1.2);
    }
    for (const type of ["security", "checkIn"]) {
      const group = layout[type];
      for (const bank of group.banks) {
        const near = group.front - (group.deskZ ?? group.checkpointZ);
        block(bank, 0, near + queueDepth / 2 + .12, group.width + .12, queueDepth + .14);
        if (type === "checkIn") block(bank, 0, 0, 1.8, .94);
        else {
          block(bank, group.belt.offsetX, .32, 1.25, 3.78);
          // For the public-side search, close only the actual scanner passage.
          if (screeningClosed) block(bank, group.portalOffsetX, 0, group.portalWidth, .8);
        }
      }
    }
    const contains = ([x, , z]) => inFootprint(footprint, x, z);
    const open = position => {
      const [x, , z] = position;
      return contains(position) && !walls.some(([l, r, b, f]) => x >= l && x <= r && z >= b && z <= f);
    };
    const corners = walls.flatMap(([l, r, b, f]) => [l - .025, r + .025]
      .flatMap(x => [b - .025, f + .025].map(z => point(x, z)))).filter(open);
    if (footprint.length > 1) {
      // Visibility graph routes need a vertex on each inward corner of the shell.
      for (const {left, right, back, front} of footprint) {
        for (const x of [left, right]) for (const z of [back, front]) {
          for (const dx of [-.025, .025]) for (const dz of [-.025, .025]) {
            const node = point(x + dx, z + dz);
            if (open(node)) corners.push(node);
          }
        }
      }
    }
    const distance = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
    const links = [];
    function clearWalk(a, b) {
      if (a[1] < floor || b[1] < floor) return true;
      if (footprint.length > 1 && inFootprint(footprint, a[0], a[2]) && inFootprint(footprint, b[0], b[2]) &&
          !segmentOnFloor(footprint, a, b)) return false;
      const dx = b[0] - a[0], dz = b[2] - a[2];
      for (const box of walls) {
        if (a[0] < box[0] && b[0] < box[0] || a[0] > box[1] && b[0] > box[1] ||
            a[2] < box[2] && b[2] < box[2] || a[2] > box[3] && b[2] > box[3]) continue;
        if (!dx || !dz) return false;
        const enterX = (box[dx > 0 ? 0 : 1] - a[0]) / dx, exitX = (box[dx > 0 ? 1 : 0] - a[0]) / dx;
        const enterZ = (box[dz > 0 ? 2 : 3] - a[2]) / dz, exitZ = (box[dz > 0 ? 3 : 2] - a[2]) / dz;
        if (enterX <= exitZ && enterZ <= exitX) return false;
      }
      return true;
    }
    // A planner inspection visits many destinations from one entrance. Keep
    // its shortest paths to every corner, then connect just the last leg.
    function routesFrom(start) {
      let tree;
      return end => {
        if (clearWalk(start, end)) return [end];
        tree ??= search(start);
        const {costs, via} = tree;
        let best = Infinity, last = -1;
        for (let i = 0; i < corners.length; i++) {
          const cost = costs[i] + distance(corners[i], end);
          if (cost < best && clearWalk(corners[i], end)) {
            best = cost;
            last = i;
          }
        }
        if (last < 0) return [];
        const path = [end];
        for (let i = last; i < corners.length; i = via[i]) path.push(corners[i]);
        return path.reverse();
      };
    }
    function route(start, end) {
      if (clearWalk(start, end)) return [end];
      return search(start, end);
    }
    function search(start, end) {
      const nodes = [...corners, start, end];
      const target = nodes.length - 1;
      const costs = new Array(nodes.length).fill(Infinity);
      const via = new Array(nodes.length).fill(-1);
      const remaining = new Set(nodes.keys());
      costs[target - 1] = 0;
      while (remaining.size) {
        let from = -1, shortest = Infinity;
        for (const index of remaining) {
          if (costs[index] < shortest) { from = index; shortest = costs[index]; }
        }
        if (from < 0) break;
        if (from === target) break;
        remaining.delete(from);
        const source = nodes[from];
        function visit(to) {
          const next = shortest + distance(source, nodes[to]);
          if (next >= costs[to]) return;
          costs[to] = next;
          via[to] = from;
        }
        if (end && clearWalk(source, end)) visit(target);
        const neighbours = () => corners.flatMap((corner, i) => i !== from && clearWalk(source, corner) ? [i] : []);
        const edges = from < corners.length ? links[from] ??= neighbours() : neighbours();
        for (const to of edges) if (remaining.has(to)) visit(to);
      }
      if (!end) return {costs, via};
      const path = [];
      for (let i = target; via[i] >= 0; i = via[i]) path.push(nodes[i]);
      return path.reverse();
    }
    // Check every open part of the public threshold for a way around screening.
    function publicEntrances() {
      const [door] = layout.accessDoors;
      const along = door.turn % 2 ? "z" : "x";
      const fixed = door[door.turn % 2 ? "x" : "z"];
      const half = door.width / 2;
      const cuts = [door[along] - half, door[along] + half];
      for (const [left, right, back, front] of walls) {
        const [near, far, low, high] = along === "x" ? [back, front, left, right] : [left, right, back, front];
        if (near > fixed || far < fixed) continue;
        for (const at of [low, high]) if (Math.abs(at - door[along]) < half) cuts.push(at);
      }
      cuts.sort((a, b) => a - b);
      return cuts.slice(1).map((at, i) => {
        const middle = (cuts[i] + at) / 2;
        return along === "x" ? point(middle, fixed) : point(fixed, middle);
      }).filter(open);
    }
    function entranceLanes() {
      const [door] = layout.accessDoors;
      const lanes = [-1 / 3, -1 / 9, 1 / 9, 1 / 3].map(offset => accessDoorPoint(door, door.width * offset))
        .map(({x, z}) => point(x, z)).filter(open);
      return lanes.length ? lanes : publicEntrances();
    }
    return {contains, open, route, routesFrom, point, publicEntrances, entranceLanes, direct: clearWalk};
  }

  function securityProblem(layout, onBypass) {
    const {route, point, publicEntrances, open} = walkingMap(layout, {screeningClosed: true});
    const entrances = publicEntrances();
    if (!entrances.length) return "Leave a way in through the terminal entrance.";
    const destinations = layout.gates.map(gate => {
      const door = localPoint(gate, gateDoor, gateReach + .4);
      return {id: gate.id, door: point(door.x, door.z)};
    });
    // Search the same walkable floor without crossing a scanner, regardless of
    // which walls are original, drawn by the player, or part of a different room.
    for (const {door, id} of destinations) {
      for (const entrance of entrances) {
        const path = route(entrance, door);
        if (!path.length) continue;
        onBypass?.([entrance, ...path]);
        return "Passengers can reach " + id + " without screening. Block the red route with a wall or scanner.";
      }
    }
    // A backwards lane can look sealed but only lets passengers cross from the gate side.
    const {security} = layout;
    const exits = [];
    for (const lane of security.banks) {
      const tail = localPoint(lane, 0, security.front - security.checkpointZ + queueDepth + .6);
      const entry = point(tail.x, tail.z);
      if (!open(entry) || !entrances.some(start => route(start, entry).length)) continue;
      const exit = localPoint(lane, security.belt.offsetX + .9, security.exitZ - security.checkpointZ);
      exits.push(point(exit.x, exit.z));
    }
    for (const {door, id} of destinations) {
      if (!exits.some(exit => route(exit, door).length)) {
        return "Face a screening lane from the public entrance toward " + id + " and keep its exit clear.";
      }
    }
    const checkInTails = layout.checkIn.banks.map(desk => {
      const {x, z} = stationQueueTail(layout, desk, "checkIn");
      return point(x, z);
    });
    if (entrances.some(start => !checkInTails.some(tail => open(tail) && route(start, tail).length))) {
      return "Leave a clear public route from the terminal entrance to check-in.";
    }
    return "";
  }

  function accessTargets(layout, items, {point}) {
    const exit = layout.accessDoors[1];
    const targets = [{label: "Arrivals exit",
      access: point(exit.x, exit.z)}];
    for (const item of items) {
      const {type, id, label, x, z} = item;
      const local = (dx, dz) => {
        const at = localPoint(item, dx, dz);
        return point(at.x, at.z);
      };
      let access;
      if (type === "gate") access = local(gateDoor, gateReach + .4);
      if (type === "security" || type === "checkIn") {
        const group = layout[type];
        access = local(0, group.front - (group.deskZ ?? group.checkpointZ) + queueDepth + .6);
        if (type === "security") targets.push({label: label + " exit",
          access: local(.15, -1.6), issue: "Leave an opening after " + label.toLowerCase() + "."});
      }
      if (type === "stall") access = local(0, .68);
      if (type === "carousel") {
        access = local(0, 1.2);
        access[0] += 3.275;
      }
      if (item.walkIn || type === "restaurant") {
        const venue = [...layout.shops, ...layout.restaurants].find(venue => venue.id === id);
        const entry = venueEntry(venue);
        access = point(entry.x, entry.z);
      } else if (type === "shop") access = local(0, /^unit-(books|gifts)-/.test(id) ? 1.5 : 0);
      if (type === "fixture" && item.approach) access = local(0, item.approach);
      if (["seating", "claimSeats", "cafe", "cafeUnit"].includes(type)) access = point(x, z);
      if (access) targets.push({type, label, access});
    }
    return targets;
  }

  function entryPoint(layout, map) {
    return map.entranceLanes()[0];
  }

  function accessProblem(layout, items) {
    const map = walkingMap(layout);
    const entrance = entryPoint(layout, map);
    if (!entrance) return "Leave a way in through the terminal entrance.";
    const route = map.routesFrom(entrance);
    const [exit, ...targets] = accessTargets(layout, items, map);
    if (!targets.some(({type, access}) => type === "checkIn" && map.open(access) && route(access).length)) {
      return "Leave a route from the terminal entrance to check-in.";
    }
    if (!map.open(exit.access)) return "Leave the arrivals exit clear so passengers can leave the terminal.";
    const toExit = map.routesFrom(exit.access);
    for (const {label, access} of targets.filter(({type}) => type === "gate" || type === "carousel")) {
      if (map.open(access) && !toExit(access).length) {
        return "Leave an opening so passengers can reach the arrivals exit from " + label.toLowerCase() + ".";
      }
    }
    for (const {label, access, issue} of [exit, ...targets]) {
      if (!map.open(access) || !route(access).length)
        return issue ?? "Leave an opening so passengers can reach " + label.toLowerCase() + ".";
    }
    return "";
  }

  function placementProblem(layout, {legacyCafe = false, draft = false, restoring = false, onBypass} = {}) {
    const {placements, security, terminal, airfield} = layout;
    if (layout.wingProblem) return layout.wingProblem;
    const items = planningItems(layout);
    for (const door of layout.accessDoors) {
      const wall = layout.perimeter.find(edge => edge.id === door.wallId);
      const half = door.width / 2 + (door.custom ? .15 : 0);
      if (!wall?.spans.some(([from, to]) => door.along - half >= from - 1e-8 && door.along + half <= to + 1e-8)) {
        return door.custom ? "Narrow the " + door.label.toLowerCase() + " or choose a longer, clear exterior wall."
          : "Leave the main entrance and arrivals exit on the exterior wall. Move the door to make room.";
      }
    }
    const extensions = layout.footprint.slice(1);
    for (const rect of extensions) {
      const tower = items.find(item => item.id === "tower");
      if (intersectionArea(rect, boundsOf(tower, .4)) > 1e-8) return "Move the ATC tower clear of the new wing.";
    }
    const placed = item => Boolean(item.custom || placements[item.id] || (item.parent && placements[item.parent]) || (item.blockId && placements[item.blockId]));
    const wingLayout = layout.wings.length > 0;
    const sorted = items.filter(({type}) => type === "security" || type === "checkIn")
      .sort((a, b) => a.x + a.offsetX - b.x - b.offsetX);
    if (!draft) {
      const missing = [[layout.checkIn.banks, "check-in desk"], [security.banks, "security lane"],
        [layout.gates, "gate"], [layout.baggageClaim.carousels, "baggage carousel"]].filter(([units]) => !units.length);
      if (missing.length) return "Add at least one " + missing.map(([, label]) => label).join(", ") + " before applying.";
    }
    if (airfield.taxiwayZ - airfield.runwayZ < 17) return "Leave room for the links between the runway and taxiway.";
    const {road, parking} = layout.assets;
    const sidewaysRoad = road.turn % 2;
    const roadBounds = assetBounds(road);
    const parkingBounds = assetBounds(parking);
    const driveway = sidewaysRoad ? sideRoadDriveway(road, parking) : null;
    if (sidewaysRoad && layout.footprint.some(rect => intersectionArea(rect, assetBounds(road, .4)) > 1e-8)) {
      return "Move the access road clear of the terminal.";
    }
    if (sidewaysRoad ? intersectionArea(assetBounds(road, .1), parkingBounds) > 1e-8 : parkingBounds.back < road.z + 4) {
      return "Keep the car park clear of the access road.";
    }
    if (sidewaysRoad ? driveway.back < roadBounds.back || driveway.front > roadBounds.front ||
      layout.footprint.some(rect => intersectionArea(rect, driveway) > 1e-8) : Math.abs(parking.x - road.x) > road.width / 2 - 2) {
      return "Keep the car park within reach of the access road.";
    }
    if (sidewaysRoad && (roadBounds.back > terminal.front + 2 || roadBounds.front < terminal.front + 6)) {
      return "Keep the access road within reach of the terminal entrance.";
    }
    const airfieldItems = items.filter(item => item.local);
    const runway = airfieldItems.find(item => item.type === "runway");
    if (airfield.apronLane) airfieldItems.push(airfield.apronLane);
    const airfieldPavement = airfieldItems.map(item => boundsOf(item, .1));
    if (layout.footprint.some(rect => airfieldPavement.some(pavement => intersectionArea(rect, pavement) > 1e-8))) {
      return "Keep the runway and taxiways clear of the terminal.";
    }
    const crossing = [road, parking, layout.assets.tower].find(asset =>
      airfieldPavement.some(pavement => intersectionArea(pavement, assetBounds(asset)) > 1e-8));
    if (crossing) return "Move the " + crossing.label.toLowerCase() + " clear of the runway and taxiways.";
    for (const [index, station] of sorted.entries()) {
      const group = layout[station.type];
      const tail = localPoint(station, 0, group.front - (group.deskZ ?? group.checkpointZ) + queueDepth + .6);
      if (!fits(station, placementArea(station, layout)) || !floorContains(layout, {...tail, width: .76, depth: .76}) || !floorContains(layout, station, .15)) {
        return station.label + " needs space for its queue and walking aisle inside the terminal.";
      }
      for (const other of sorted.slice(index + 1)) {
        if (overlaps(station, other, .23)) {
          return "Leave room for the queues and walking aisle between " + station.label.toLowerCase() +
            " and " + other.label.toLowerCase() + ".";
        }
      }
    }
    const gates = items.filter(({type}) => type === "gate").sort((a, b) => a.x - b.x);
    const accessOpenings = layout.accessDoors.map(door => ({...door,
      ...sizeAfterRotation({width: door.custom ? door.width : door.id === "arrivals-exit" ? 1.5 : door.width, depth: 1.6}, door.turn)}));
    if (overlaps(...accessOpenings, .15)) return "Leave space between the terminal entrance and arrivals exit.";
    for (const [index, gate] of gates.entries()) {
      if (wingLayout || gate.edgeId) {
        const edge = gateWall(layout, gate);
        const bounds = boundsOf(gate);
        const along = edge?.axis === "x" ? [bounds.back, bounds.front] : [bounds.left, bounds.right];
        if (!edge?.spans.some(([from, to]) => along[0] >= from + .3 - 1e-8 && along[1] <= to - .3 + 1e-8) ||
            !floorContains(layout, gate)) return gate.label + " needs a clear exterior wall and room for its lounge.";
        if (layout.footprint.some(rect => intersectionArea(rect, boundsOf(gate.stand, .2)) > 1e-8)) {
          return "Keep " + gate.label + "'s aircraft stand clear of the terminal.";
        }
      } else if (!fits(gate, placementArea(gate, layout))) return gate.label + " needs a longer wall. Try a smaller lounge.";
      for (const other of gates.slice(index + 1)) {
        if (overlaps(gate.stand, other.stand, .6)) return "Leave 22 m between gates for aircraft clearance.";
        if (overlaps(gate, other, .12)) return "Keep gate lounges clear of each other.";
      }
      const door = accessOpenings.find(opening => overlaps(gate, opening, 0));
      if (door) return "Leave the " + door.label.toLowerCase() + " clear.";
      if (gate.turn === 2) {
        if (!sidewaysRoad && roadBounds.back < terminal.front + apronDepth + aircraftClearance) {
          return "Move the access road farther out to clear the aircraft stand and taxi lane.";
        }
      }
      const conflict = items.find(item => ["tower", "road", "parking", "runway", "taxiway", "taxiLink"].includes(item.type) &&
        overlaps(gate.stand, item, .3));
      if (conflict) return "Move the " + conflict.label.toLowerCase() + " clear of the aircraft stand.";
    }
    const taxiLanes = [...layout.gates.flatMap(taxiClearance), ...rearTaxiClearance(layout.gates, airfield.taxiwayZ)];
    if (extensions.some(rect => taxiLanes.some(lane => intersectionArea(rect, boundsOf(lane)) > 1e-8))) {
      return "Keep the wing clear of aircraft taxi routes.";
    }
    if (taxiLanes.some(lane => overlaps(lane, runway, 0))) return "Keep the runway clear of the gate taxi routes.";
    const obstacle = items.find(item => ["tower", "tree", "light", "parking", "road"].includes(item.type) &&
      taxiLanes.some(lane => overlaps(lane, item, 0)));
    if (obstacle) return "Move the " + obstacle.label.toLowerCase() + " clear of the gate taxi lane.";
    const pavement = [...airfieldItems, ...items.filter(({type}) => ["road", "parking", "gate"].includes(type))];
    const grounds = items.filter(({type}) => type === "grounds");
    const scenery = items.filter(({type}) => ["tower", "tree", "light"].includes(type));
    for (const [index, item] of grounds.entries()) {
      const area = boundsOf(item);
      if (layout.footprint.some(rect => intersectionArea(rect, area) > 1e-8) ||
          pavement.some(surface => intersectionArea(area, boundsOf(surface.stand ?? surface, .04)) > 1e-8) ||
          taxiLanes.some(lane => overlaps(item, lane, .04)) || driveway && intersectionArea(driveway, area) > 1e-8) {
        return `Keep the ${item.label.toLowerCase()} clear of the terminal, roads and aircraft routes.`;
      }
      const colliders = grounds.slice(index + 1).filter(other => item.surface === other.surface);
      if (!item.surface) colliders.push(...scenery);
      const conflict = colliders.find(other => {
        if (item.variant === "canopy" && other.height < 2.4) {
          return groundsObstructions(item).some(post => intersectionArea(post, boundsOf(other)) > 1e-8);
        }
        if (other.variant === "canopy" && item.height < 2.4) {
          return groundsObstructions(other).some(post => intersectionArea(post, area) > 1e-8);
        }
        return intersectionArea(area, boundsOf(other)) > 1e-8;
      });
      if (conflict) return `Leave space between the ${item.label.toLowerCase()} and ${conflict.label.toLowerCase()}.`;
      if (item.surface) continue;
      const obstacles = groundsObstructions(item);
      const door = layout.accessDoors.find(door => obstacles.some(rect => intersectionArea(rect, accessDoorApproach(door)) > 1e-8));
      if (door) return `Leave space outside the ${door.label.toLowerCase()} for passengers.`;
    }
    const shrinking = terminal.left > layout.baseline.left || terminal.front < layout.baseline.front ||
      layout.baggageClaim.outerX < layout.baseline.right;
    for (const item of items) {
      if (["security", "checkIn", "gate", "accessDoor"].includes(item.type)) continue;
      if (!placed(item) && (!shrinking || item.ground || item.type === "wall" || item.type === "toilets")) continue;
      const indoors = !item.ground && item.type !== "wall";
      const fitted = indoors && wingLayout ? (item.type === "partition"
        ? segmentOnFloor(layout.footprint, [item.start.x, 0, item.start.z], [item.end.x, 0, item.end.z])
        : floorContains(layout, item)) : fits(item, placementArea(item, layout));
      if (!fitted) {
        if (item.type === "cafeUnit" && item.turn % 2 && item.seating === "standard") {
          return "Extend the entrance wall or choose the compact café for this orientation.";
        }
        return item.label + (item.type === "carousel" ? " needs room for its belt and passenger access inside the terminal."
          : item.type === "wall" || item.type === "runway" ? " is outside its construction area."
            : item.ground ? " is outside the airport grounds." : " must fit inside the terminal.");
      }
      if (["tower", "tree", "light"].includes(item.type)) {
        const area = boundsOf(item, .4);
        if (layout.footprint.some(rect => intersectionArea(rect, area) > 1e-8) ||
            pavement.some(surface => overlaps(item, surface.stand ?? surface, .3)) ||
            driveway && intersectionArea(driveway, area) > 1e-8) {
          return `Keep ${item.label.toLowerCase()} clear of the terminal and active pavement.`;
        }
      }
      if (item.type === "partition" && placed(item)) {
        if ((item.start.x !== item.end.x && item.start.z !== item.end.z) || Math.max(item.width, item.depth) < 1) return "Draw a straight wall at least 1 m long.";
      }
    }
    const cafe = layout.cafe;
    if (!legacyCafe && !cafe.removed) {
      const counter = {...localPoint(cafe, cafe.counterX, -2.83), ...sizeAfterRotation({width: cafe.counterWidth, depth: .98}, cafe.turn)};
      const divider = {...localPoint(cafe, 0, -3.85), ...sizeAfterRotation({width: cafe.width, depth: .28}, cafe.turn)};
      const conflict = items.find(item => (furnitureTypes.has(item.type) || ["partition", "checkIn", "security", "gate"].includes(item.type))
        && (placements.cafe || placed(item)) && (overlaps(item, counter, .1) || overlaps(item, divider, .1)));
      if (conflict?.type === "gate") return conflict.label + " overlaps the café. Move it or choose a smaller lounge.";
      if (conflict) return "Leave the café counter and divider clear of " + conflict.label.toLowerCase() + ".";
    }
    for (const belt of items.filter(item => item.type === "carousel")) {
      const chute = carouselChute(belt);
      if (!floorContains(layout, chute)) {
        return "Keep the carousel delivery chute inside the terminal.";
      }
      const conflict = items.find(item => item !== belt && (placed(item) || placed(belt)) && !item.ground &&
        !["wall", "toilets", "cafeUnit", "accessDoor"].includes(item.type) && overlaps(chute, item, .04));
      if (conflict) return "Keep the carousel delivery chute clear of " + conflict.label.toLowerCase() + ".";
    }
    const furniture = items.filter(({type}) => furnitureTypes.has(type));
    const cafeUnit = items.find(item => item.type === "cafeUnit");
    if (cafeUnit && furniture.some(item => (item.walkIn || item.type === "restaurant") && overlaps(item, cafeUnit, .1))) {
      return "Leave space between the café and neighbouring shops or restaurants.";
    }
    for (const [index, item] of furniture.entries()) {
      for (const other of furniture.slice(index + 1)) {
        const adjacentStalls = item.blockId && item.blockId === other.blockId;
        if (item.type === "claimSeats" && other.id.startsWith("plant-" + item.id + "-") && !placed(other)) continue;
        if (!(placed(item) || placed(other)) || !overlaps(item, other, adjacentStalls ? -1e-8 : .12)) continue;
        return `Leave space between ${item.label.toLowerCase()} and ${other.label.toLowerCase()}.`;
      }
    }
    for (const obstacle of furniture) {
      for (const station of sorted) {
        if (!(placed(obstacle) || placed(station))) continue;
        if (overlaps(obstacle, station, .15)) return "Keep the check-in and screening queues clear.";
        if (station.type === "security" && station.turn && security.useExitAisle && station.z >= security.checkpointZ - .01 &&
            placements["wall-screening"]?.endX === undefined && !placements["wall-screening"]?.removed) {
          const lane = security.banks.find(bank => bank.id === station.id);
          const path = {x: lane.exitX, z: lane.z, width: .8, depth: Math.abs(lane.z - security.checkpointZ),
            offsetX: 0, offsetZ: (security.checkpointZ - lane.z) / 2};
          if (lane.exitX >= terminal.cafeBoundaryX && lane.exitX <= (terminal.securityEndX ?? terminal.right) && overlaps(obstacle, path, .1)) {
            return "Keep the check-in and screening queues clear.";
          }
        }
      }
      if (placed(obstacle)) {
        const gate = gates.find(gate => overlaps(obstacle, gate, .12));
        if (gate) return `Keep ${gate.label.toLowerCase()}'s boarding lounge clear.`;
      }
    }
    const dividers = items.filter(item => item.start);
    for (const patch of layout.floors) {
      if (!(patch.x < patch.endX && patch.z < patch.endZ && Object.hasOwn(finishes, patch.material) &&
          rectInFootprint(layout.footprint, {left: patch.x, right: patch.endX, back: patch.z, front: patch.endZ})))
        return "Keep flooring inside the terminal. Lift the finish before shrinking this edge.";
    }
    for (const door of items.filter(item => item.type === "door")) {
      const parent = layout.doors.find(d => d.id === door.id).wallId;
      const wall = dividers.find(item => item.id === parent);
      if (Math.hypot(door.x - wall.start.x, door.z - wall.start.z) < .999 ||
          Math.hypot(door.x - wall.end.x, door.z - wall.end.z) < .999) return "Leave 1 m from the door centre to each wall end.";
      const opening = {...door, width: 1.8, depth: 1.8};
      const blocked = [...dividers, ...sorted, ...furniture, ...gates, ...items.filter(item => item.type === "door")]
        .some(item => item !== door && item !== wall && overlaps(opening, item, .05));
      if (blocked) return "Keep both sides of the door clear of walls, queues and equipment.";
    }
    for (const [index, opening] of accessOpenings.entries()) {
      const {id, label, custom} = opening;
      if ((custom || id === "arrivals-exit") && [...furniture, ...sorted, ...dividers].some(item =>
          (custom || placed(item)) && overlaps(item, opening, item.type === "partition" && custom ? .03 : .1))) {
        return "Leave the " + label.toLowerCase() + " clear.";
      }
      if (!custom) continue;
      const approach = accessDoorApproach(layout.accessDoors[index]);
      const obstructions = [...airfieldPavement, roadBounds, parkingBounds, ...taxiLanes.map(lane => boundsOf(lane)),
        ...gates.map(gate => boundsOf(gate.stand)), ...items.filter(item => ["tower", "tree", "light"].includes(item.type)).map(item => boundsOf(item))];
      if ([...layout.footprint, ...obstructions].some(rect => intersectionArea(rect, approach) > 1e-8)) {
        return "Leave space outside the " + label.toLowerCase() + " for passengers.";
      }
    }
    for (const divider of dividers) {
      const horizontal = divider.start.z === divider.end.z;
      for (const object of [...furniture, ...sorted, ...gates]) {
        if (!(placed(divider) || placed(object)) || !overlaps(divider, object, 0)) continue;
        if (object.type === "security" && horizontal === !(object.turn % 2) &&
            Math.abs(horizontal ? object.z - divider.z : object.x - divider.x) < .32) continue;
        if (object.type === "checkIn" && !overlaps(divider, object, -.27)) continue;
        if (object.type === "plant" && !placed(object) && !overlaps(divider, object, -.35)) continue;
        // Some starter furniture already touches the original divider's
        // clearance margin. Trimming that wall doesn't create a new collision.
        if (divider.original && !placed(object)) {
          const {x, z, endX, endZ} = divider.original;
          const sameLine = horizontal ? z === endZ && z === divider.z : x === endX && x === divider.x;
          if (sameLine && overlaps({...divider, x: (x + endX) / 2, z: (z + endZ) / 2,
            width: Math.max(.36, Math.abs(endX - x)), depth: Math.max(.36, Math.abs(endZ - z))}, object, 0)) continue;
        }
        return `Leave space between ${divider.label.toLowerCase()} and ${object.label.toLowerCase()}.`;
      }
    }
    for (const gate of gates) {
      if (sorted.some(item => overlaps(item, gate, .12))) return `Keep ${gate.label}'s boarding lounge clear.`;
    }
    for (const fixture of layout.fixtures.filter(item => item.approach)) {
      const approach = {...localPoint(fixture, 0, fixture.approach),
        ...sizeAfterRotation({width: fixture.seats ? fixture.width : .4, depth: .4}, fixture.turn)};
      if ([...furniture, ...sorted, ...dividers].some(item => item.id !== fixture.id && overlaps(approach, item, 0)))
        return "Keep the front of the " + fixture.label.toLowerCase() + " clear.";
    }
    for (const stall of furniture.filter(({type}) => type === "stall")) {
      const entry = {...stall, ...sizeAfterRotation({width: 1.15, depth: .78, offsetZ: .46}, stall.turn)};
      if (placed(stall) && (wingLayout ? !floorContains(layout, entry, .2) :
          entry.x + entry.offsetX - entry.width / 2 < terminal.left + .2 ||
          entry.z + entry.offsetZ - entry.depth / 2 < terminal.back + .2)) return "Leave room for the restroom door.";
      if ([...furniture, ...dividers, ...sorted].some(item => item !== stall && (placed(stall) || placed(item)) && overlaps(entry, item, .05))) {
        return `Leave space in front of ${stall.label.toLowerCase()}'s door.`;
      }
    }
    for (const gate of gates.filter(({id}) => placements[id])) {
      const obstruction = furniture.find(item => item.type !== "plant" && overlaps(item, gate, .12));
      if (obstruction) return `Move ${obstruction.label.toLowerCase()} to make room for ${gate.label.toLowerCase()}'s boarding lounge.`;
    }
    if (draft) return "";
    // Keep pre-separation saves editable. New drafts must pass both checks before applying.
    return accessProblem(layout, items) || (restoring ? "" : securityProblem(layout, onBypass));
  }

  function readPlacements(purchased, saved) {
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return undefined;
    const preset = saved.A03?.standalone ? {placements: {A03: {x: 25, z: starter.airfield.standZ, standalone: true}}} : {};
    const ids = new Set([...planningItems(withUpgrades(purchased, preset)).map(({id}) => id), ...Object.keys(layoutAdditions), ...claimSeatIds]);
    ids.add("wall-public"); // Older layouts used the entrance partition to set the walking aisle.
    if (Object.hasOwn(saved, "extra-restrooms")) [0, 1].forEach(index => ids.add(stallId("extra-restrooms", index)));
    const placements = {};
    for (const [id, position] of Object.entries(saved)) {
      if (wingId.test(id)) {
        if (typeof position?.parent !== "string" || ![position.from, position.to, position.depth].every(Number.isFinite)) return undefined;
        const {parent, from, to, depth} = position;
        placements[id] = {parent, from, to, depth};
        if (position.wallResize === true) placements[id].wallResize = true;
        if (Number.isFinite(position.anchor)) placements[id].anchor = position.anchor;
        continue;
      }
      if (!ids.has(id) && !additionalGateId.test(id) && !builtUnit.test(id) && !dividerId.test(id) &&
          !sceneryId.test(id) && !drawn.test(id) && !doorId.test(id) && !floorId.test(id)) continue;
      if (!Number.isFinite(position?.x) || !Number.isFinite(position.z)) return undefined;
      placements[id] = {x: position.x, z: position.z};
      if (Object.hasOwn(accessDoorSpecs, id)) {
        if (typeof position.edgeId !== "string") return undefined;
        placements[id].edgeId = position.edgeId;
        if (position.width !== undefined) {
          if (!Number.isFinite(position.width) || position.width < accessDoorWidths.min || position.width > accessDoorWidths.max) return undefined;
          placements[id].width = position.width;
        }
        continue;
      }
      const type = catalogueUnit(id)?.type;
      if (id === "cafe" && position.purchasable === true) placements[id].purchasable = true;
      if (position.walkIn === true && (id === "retail-kiosk" || type === "shop")) placements[id].walkIn = true;
      if (id === "taxiway" && position.longitudinal === true) placements[id].longitudinal = true;
      if (id === "A03" && position.standalone === true) placements[id].standalone = true;
      if (position.removed === true && !["runway", "taxiway", "taxi-link-west", "taxi-link-east", "road", "tower", "parking"].includes(id) &&
          (!id.startsWith("wall-") || dividerId.test(id))) {
        placements[id].removed = true;
      }
      if (Number.isInteger(position.turn) && position.turn >= 0 && position.turn < 4) placements[id].turn = position.turn;
      // Before gates could change walls, only the desk rotated on the original apron.
      if ((/^A0[1-3]$/.test(id) || additionalGateId.test(id)) && typeof position.edgeId === "string") placements[id].edgeId = position.edgeId;
      if (/^A0[1-3]$/.test(id) && !position.edgeId && position.z === starter.airfield.standZ && position.turn) placements[id].turn = 0;
      const sizes = id === "cafe" ? cafeLayouts : type === "restaurant" ? restaurantLayouts : gateLayoutsForSeats;
      if (Object.hasOwn(sizes, position.seating)) placements[id].seating = position.seating;
      if (doorId.test(id)) {
        if (typeof position.wallId !== "string" || !(position.fraction > 0 && position.fraction < 1) ||
            !Number.isFinite(position.fraction)) return undefined;
        Object.assign(placements[id], {wallId: position.wallId, fraction: position.fraction});
      }
      if (floorId.test(id)) {
        if (!Object.hasOwn(finishes, position.material)) return undefined;
        placements[id].material = position.material;
      }
      if (floorId.test(id) || drawn.test(id) || (dividerId.test(id) && position.endX !== undefined)) {
        if (id === "wall-screening" && Number.isFinite(position.baseZ)) placements[id].baseZ = position.baseZ;
        if (!Number.isFinite(position.endX) || !Number.isFinite(position.endZ)) return undefined;
        placements[id].endX = position.endX;
        placements[id].endZ = position.endZ;
      }
    }
    if (!Object.keys(placements).length) return undefined;
    // The fixed counter had no collision checks. Restore those drafts intact and flag
    // any overlap in the editor before applying the next change.
    const layout = withUpgrades(purchased, {placements});
    return placementProblem(layout, {legacyCafe: !placements.cafe, restoring: true}) ? undefined : placements;
  }

  function capacityBuild(layout, purchased, type) {
    const old = layout.placements;
    if (type === "gate") {
      const first = capacityIds.gate;
      const pose = {x: 25, z: starter.airfield.standZ};
      if (!purchased.gate || old[first]?.removed) {
        const gate = purchased.gate ? {...old[first], removed: false} : {...pose, standalone: true};
        return {id: first, upgrades: {...purchased, gate: upgrades.gate.site.id}, placements: {...old, [first]: gate}};
      }
      let number = 4;
      const idAt = number => "A" + String(number).padStart(2, "0");
      while (old[idAt(number)] && !old[idAt(number)].removed) number++;
      const id = idAt(number);
      return {id, upgrades: purchased, placements: {...old, [id]: {...(old[id] ?? pose), removed: false}}};
    }
    let number = 1;
    const prefix = "unit-" + type + "-";
    while (old[prefix + number] && !old[prefix + number].removed) number++;
    const id = prefix + number;
    return {id, upgrades: purchased, placements: {...old, [id]: {x: 0, z: 14}}};
  }

  function gateSpanLimits(edge, [from, to], seating) {
    const shape = gateFootprint({turn: edge.turn, lounge: gateLounges[seating]});
    const half = (edge.axis === "x" ? shape.depth : shape.width) / 2;
    const offset = edge.axis === "x" ? shape.offsetZ : shape.offsetX;
    return {low: from + half - offset + .3, high: to - half - offset - .3, offset};
  }

  function carouselInClaim(layout, belt) {
    const {terminal, baggageClaim: claim} = layout;
    const left = claim.side === "east" ? claim.leftX ?? terminal.right : claim.outerX;
    const right = claim.side === "east" ? claim.outerX : terminal.left;
    const back = claim.backZ ?? terminal.back;
    const area = boundsOf(belt);
    return area.left >= left - 1e-8 && area.right <= right + 1e-8 &&
      area.back >= back - 1e-8 && area.front <= terminal.front + 1e-8;
  }

  function stationQueueTail(layout, station, type) {
    const group = layout[type];
    return localPoint(station, 0, group.front - (group.deskZ ?? group.checkpointZ) + queueDepth + .6);
  }

  function capacityAccessIssue(layout, item, peer) {
    const {type, turn} = item;
    const map = walkingMap(layout, {screeningClosed: true});
    const local = (dx, dz) => {
      const at = localPoint(item, dx, dz);
      return map.point(at.x, at.z);
    };
    const canReach = (from, to) => map.open(from) && map.open(to) && map.route(from, to).length > 0;
    if (type === "carousel") {
      const approach = belt => {
        const access = localPoint(belt, 0, 1.2);
        return map.point(access.x + belt.offsetX, access.z);
      };
      const from = approach(peer), to = approach(item);
      const route = map.open(from) && map.open(to) ? map.route(from, to) : [];
      let length = 0, last = from;
      for (const step of route) {
        length += Math.hypot(step[0] - last[0], step[2] - last[2]);
        last = step;
      }
      return route.length && length <= Math.hypot(to[0] - from[0], to[2] - from[2]) + 4
        ? "" : "Keep a direct walkway between the carousels in the arrivals area.";
    }
    const group = layout[type];
    const queuePoint = (station, type) => {
      const {x, z} = stationQueueTail(layout, station, type);
      return map.point(x, z);
    };
    const tail = queuePoint(item, type);
    const entries = map.publicEntrances();
    const publicAccess = point => entries.some(entry => canReach(entry, point));
    if (type === "checkIn") {
      const side = turn === 2 || turn === 3 ? 1 : -1;
      const exit = local(side * (group.width / 2 + deskAislePadding), .57);
      const reachesScreening = layout.security.banks.some(lane => canReach(exit, queuePoint(lane, "security")));
      return publicAccess(tail) && publicAccess(exit) && reachesScreening
        ? "" : "Keep the check-in queue on the public side, with a clear walk from the desk to screening.";
    }
    if (!layout.interiorWalls.some(wall => wallCrossesLane(wall, item, group))) {
      return "Line up the new lane with the screening wall.";
    }
    const exit = local(group.belt.offsetX + .9, group.exitZ - group.checkpointZ);
    const reachesGate = layout.gates.some(gate => {
      const door = localPoint(gate, gateDoor, gateReach + .4);
      return canReach(exit, map.point(door.x, door.z));
    });
    return publicAccess(tail) && !publicAccess(exit) && reachesGate
      ? "" : "Face the queue toward the public side and leave a clear exit toward the gates.";
  }

  // Follow existing rows and operating areas. Manual placement is available throughout the terminal.
  function capacitySite(layout, purchased, type, onWall) {
    const build = capacityBuild(layout, purchased, type);
    if (!build) return null;
    const {id, upgrades, placements} = build;
    const itemAt = layout => planningItems(layout).find(item => item.id === id);
    const tryPose = (position, wall, peer, issueBeforePlacement) => {
      const placed = {...placements, [id]: {...placements[id], ...position}};
      const candidate = withUpgrades(upgrades, {placements: placed});
      const item = itemAt(candidate);
      const issue = issueBeforePlacement || placementProblem(candidate) || (peer && capacityAccessIssue(candidate, item, peer)) || "";
      return {id, item, access: type === "carousel" ? carouselChute(item) : undefined,
        placements: placed, upgrades, layout: candidate, issue, wall};
    };
    let blocked;
    if (type === "gate") {
      const seating = placements[id].seating ?? "standard";
      const gateWalls = new Set(layout.gates.map(gate => gateWall(layout, gate)?.id));
      const walls = [...layout.perimeter].filter(wall => wall.turn !== 2 || gateWalls.has(wall.id));
      walls.sort((a, b) => Number(gateWalls.has(b.id)) - Number(gateWalls.has(a.id)) || a.turn - b.turn);
      for (const wall of onWall ? [onWall] : walls) {
        const neighbours = layout.gates.filter(gate => gateWall(layout, gate)?.id === wall.id);
        for (const span of wall.spans) {
          const {low, high} = gateSpanLimits(wall, span, seating);
          const midpoint = (low + high) / 2;
          const sideways = wall.axis === "x";
          const step = sideways ? .5 : .6;
          const origin = wall.turn % 2 === (placements[id].turn ?? 0) % 2 ? placements[id][sideways ? "z" : "x"] : midpoint;
          const first = Math.ceil((low - origin) / step - 1e-8), last = Math.floor((high - origin) / step + 1e-8);
          const middle = Math.round((first + last) / 2);
          const positions = first <= last ? [origin + middle * step] : [midpoint];
          for (let offset = 1; middle - offset >= first || middle + offset <= last; offset++) {
            if (middle - offset >= first) positions.push(origin + (middle - offset) * step);
            if (middle + offset <= last) positions.push(origin + (middle + offset) * step);
          }
          if (neighbours.length) {
            const distance = at => Math.min(...neighbours.map(gate => Math.abs(gate[sideways ? "z" : "x"] - at)));
            positions.sort((a, b) => distance(a) - distance(b));
          }
          for (const along of positions) {
            const site = tryPose(gateAtEdge(wall, along), wall);
            if (!site.issue) return site;
            blocked ??= site;
          }
        }
      }
      return blocked;
    }

    const item = itemAt(withUpgrades(upgrades, {placements}));
    const existing = planningItems(layout);
    const peers = existing.filter(item => item.type === type);
    const stations = existing.filter(item => item.type === "security" || item.type === "checkIn");
    const furniture = existing.filter(item => furnitureTypes.has(item.type));
    const partitions = type === "carousel" ? existing.filter(item => item.type === "partition") : [];
    const candidates = [];
    for (const peer of peers) {
      const {turn} = peer;
      const pose = {...item, ...sizeAfterRotation(item, turn), turn};
      if (type === "carousel") Object.assign(pose, {offsetX: item.offsetX, offsetZ: item.offsetZ});
      const {originZ} = placementArea(pose, layout);
      const originX = starter.checkIn.banks[0].x;
      const row = turn % 2 ? "z" : "x";
      for (const axis of type === "carousel" ? ["x", "z"] : [row]) {
        const span = axis === "x" ? "width" : "depth";
        const step = axis === "x" ? .6 : .5;
        const spacing = (peer[span] + pose[span]) / 2 + (type === "carousel" ? .12 : .23);
        for (const sign of [-1, 1]) {
          for (let index = Math.ceil(spacing / step); index <= Math.ceil(spacing / step) + 5; index++) {
            const center = {...peer, [axis]: peer[axis] + sign * index * step};
            const x = axis === "x" ? Number((originX + Math.round((center.x - originX) / .6) * .6).toFixed(3)) : peer.x;
            const z = axis === "z" ? Number((originZ + Math.round((center.z - originZ) / .5) * .5).toFixed(3)) : peer.z;
            const target = {...pose, x, z};
            const distance = Math.hypot(x - peer.x, z - peer.z);
            const {left, right, back, front} = boundsOf(target);
            if (left < -72 || right > 72 || back < -35 || front > 62) continue;
            const outsideClaim = type === "carousel" && carouselInClaim(layout, peer) && !carouselInClaim(layout, target);
            const needsFloor = !floorContains(layout, target);
            const occupied = stations.filter(station => overlaps(target, station, type === "carousel" ? .15 : .23)).length +
              furniture.filter(object => overlaps(target, object, type === "carousel" ? .12 : .15)).length +
              partitions.filter(wall => overlaps(target, wall, 0)).length;
            candidates.push({x, z, turn, peer, distance, outsideClaim, needsFloor, occupied});
          }
        }
      }
    }
    candidates.sort((a, b) => a.distance - b.distance);
    for (const {x, z, turn, peer, occupied, outsideClaim, needsFloor} of candidates) {
      if (occupied || outsideClaim || needsFloor) continue;
      const site = tryPose({x, z, turn}, null, peer);
      if (!site.issue) return site;
      blocked ??= site;
    }
    if (blocked) return blocked;
    const guide = candidates.sort((a, b) => a.occupied - b.occupied || Number(a.outsideClaim) - Number(b.outsideClaim) ||
      a.distance - b.distance)[0];
    if (!guide) return null;
    const {x, z, turn, peer, outsideClaim} = guide;
    return tryPose({x, z, turn}, null, peer, outsideClaim ? "Expand the arrivals area beside the existing carousel." : "");
  }

  function capacityGateExpansion(layout, purchased) {
    for (const id of ["wall-west", "wall-east"]) {
      const wall = planningItems(layout).find(item => item.id === id);
      if (!wall) continue;
      const {left, right} = placementArea(wall, layout);
      const direction = id === "wall-west" ? -1 : 1;
      const limit = direction < 0 ? left : right;
      const available = (limit - wall.x) * direction;
      for (let step = 3.6; available > 0; step += 3.6) {
        const distance = Math.min(step, available);
        const x = Number((wall.x + direction * distance).toFixed(3));
        const expanded = withUpgrades(purchased, {placements: movePlacement(layout, wall, {x, z: wall.z})});
        if (!expanded.wingProblem) {
          // A wider end can make room on the long apron wall as well as on the end itself.
          for (const edgeId of [id, "wall-back"]) {
            const edge = perimeterWall(expanded, edgeId);
            const site = edge && capacitySite(expanded, purchased, "gate", edge);
            if (site && !site.issue) return {site, wall, distance};
          }
        }
        if (distance >= available) break;
      }
    }
    return null;
  }

  function newlyCoveredArea(rect, existing) {
    return Math.max(0, rectArea(rect) - existing.reduce((sum, part) => sum + intersectionArea(rect, part), 0));
  }

  function visibleFinishes(layout) {
    const visible = [];
    // Later patches are rendered on top. Each visible rectangle is counted once.
    for (let i = layout.floors.length - 1; i >= 0; i--) {
      const {x, z, endX, endZ, material} = layout.floors[i];
      const rect = {left: x, right: endX, back: z, front: endZ, material};
      visible.push(...visible.reduce((pieces, covered) => pieces.flatMap(part => uncoveredFloor(part, covered)), [rect]));
    }
    return visible;
  }

  function constructionCost(applied, draft) {
    const existingFootprint = {...applied.placements};
    if (draft.placements.A03?.standalone) existingFootprint.A03 = draft.placements.A03;
    else if (draft.upgrades.gate && !applied.upgrades.gate && existingFootprint["wall-east"]) {
      const extension = existingFootprint["wall-east"].x - applied.layout.baseline.right;
      existingFootprint["wall-east"] = {...existingFootprint["wall-east"], x: draft.layout.baseline.right + extension};
    }
    const existingFloor = withUpgrades(draft.upgrades, {placements: existingFootprint}).footprint;
    const expansion = draft.layout.footprint.reduce((cost, part) => cost + newlyCoveredArea(part, existingFloor) * 220, 0);
    const additionalGates = draft.layout.gates.filter(({id}) => additionalGateId.test(id) &&
      !applied.layout.gates.some(gate => gate.id === id)).length;
    const purchases = Object.keys(draft.upgrades).reduce((cost, type) => {
      const id = capacityIds[type];
      const rebuilt = applied.placements[id]?.removed && !draft.placements[id]?.removed;
      return cost + (!applied.upgrades[type] || rebuilt ? upgrades[type].price : 0);
    }, additionalGates * upgrades.gate.price);
    const amenities = Object.entries(draft.placements).reduce((cost, [id, position]) => {
      const item = catalogueUnit(id) ?? layoutAdditions[id];
      if (!item || position.removed) return cost;
      const old = applied.placements[id];
      if (item.type === "restaurant") {
        const price = (restaurantLayouts[position.seating] ?? restaurantLayouts.compact).price;
        const previous = old && !old.removed ? (restaurantLayouts[old.seating] ?? originalRestaurant).price : 0;
        return cost + Math.max(0, price - previous);
      }
      return cost + (!old || old.removed ? item.price : 0);
    }, 0);
    const {cafe} = draft.layout;
    const previousCafe = applied.layout.cafe;
    const cafeCost = cafe.purchasable && !cafe.removed ? Math.max(0,
      cafeLayouts[cafe.seating].price - (previousCafe.removed ? 0 : cafeLayouts[previousCafe.seating].price)) : 0;
    const landscaping = Object.entries(draft.placements).reduce((cost, [id, position]) =>
      cost + (planted.test(id) && !position.removed && (!applied.placements[id] || applied.placements[id].removed)
        ? repeatableAdditions[id.split("-")[0]].price : 0), 0);
    // Charge for new lengths on a wall that stays on the same line, or
    // a wall that slides sideways to resize a room.
    const length = wall => Math.hypot(wall.endX - wall.x, wall.endZ - wall.z);
    const partitions = draft.layout.interiorWalls.reduce((cost, wall) => {
      if (!wall.custom) return cost;
      const old = applied.layout.interiorWalls.find(previous => previous.id === wall.id);
      let reused = 0;
      if (old && (old.z === old.endZ) === (wall.z === wall.endZ)) {
        const horizontal = wall.z === wall.endZ;
        const span = segment => (horizontal ? [segment.x, segment.endX] : [segment.z, segment.endZ]).sort((a, b) => a - b);
        const [from, to] = span(wall), [oldFrom, oldTo] = span(old);
        const sameLine = horizontal ? wall.z === old.z : wall.x === old.x;
        if (sameLine) reused = Math.max(0, Math.min(to, oldTo) - Math.max(from, oldFrom));
        else if (from === oldFrom && to === oldTo) reused = length(old);
      }
      // Existing starter dividers never had a construction charge for moving.
      if (old && !old.custom && !drawn.test(wall.id)) reused = Math.max(reused, length(old));
      const added = length(wall) - reused;
      return cost + Math.round(Math.max(0, added) * 180);
    }, 0);
    const previousItems = planningItems(applied.layout);
    const nextItems = planningItems(draft.layout);
    const structural = ["wall-screening", "wall-screened", "runway", "taxiway", "taxi-link-west", "taxi-link-east", "road"].reduce((cost, id) => {
      const previous = previousItems.find(item => item.id === id);
      const next = nextItems.find(item => item.id === id);
      const rates = {runway: 18000, taxiway: 9000, road: 5000, "taxi-link-west": 4000, "taxi-link-east": 4000};
      // The floor price covers following the wall. Only charge separately for an independent move.
      const edge = id === "road" ? "front" : ["runway", "taxiway"].includes(id) ? "back" : null;
      const shift = edge ? draft.layout.terminal[edge] - applied.layout.terminal[edge] : 0;
      const position = draft.placements[id];
      const previousPosition = applied.placements[id];
      const link = previous?.type === "taxiLink";
      const previousX = (previous?.local ?? previous)?.x - (link ? applied.layout.airfield.runwayX : 0);
      const previousZ = previousPosition?.z ?? (previous?.local ?? previous)?.z;
      const actualZ = (next?.local ?? next)?.z;
      const xCanMove = link || id === "road" || id === "runway" || (id === "taxiway" && position?.longitudinal);
      const moved = previous && position && position.endX === undefined && !position.removed &&
        ((["runway", "road"].includes(id) && (position.turn ?? 0) !== (previous.turn ?? 0)) ||
          (!link && Math.abs(position.z - previousZ - shift) > 1e-8 &&
            Math.abs(actualZ - (previous.local ?? previous).z) > 1e-8) ||
          (xCanMove && Math.abs(position.x - previousX) > 1e-8));
      return cost + (moved ? rates[id] ?? 2500 : 0);
    }, 0);
    const doors = draft.layout.doors.filter(door => !applied.layout.doors.some(old => old.id === door.id)).length * 900;
    const previousFinishes = visibleFinishes(applied.layout);
    const floors = visibleFinishes(draft.layout).reduce((sum, patch) =>
      sum + newlyCoveredArea(patch, previousFinishes.filter(old => old.material === patch.material)) * finishes[patch.material].price, 0);
    return Math.round(doors + floors + expansion + purchases + amenities + cafeCost + landscaping + partitions + structural);
  }

  function deskExit(x, z, width, walkingAisle = corridorZ) {
    const aisleX = x - width / 2 - deskAislePadding;
    return [[aisleX, z + .57], [aisleX, walkingAisle]];
  }

  function screeningApproach(x, front, {portalOffsetX, checkpointZ}, laneX) {
    return [[laneX, front - .19], [x + portalOffsetX, front - .19], [x + portalOffsetX, checkpointZ + .55]];
  }

  function screeningExit(x, {portalOffsetX, checkpointZ, exitZ, belt}) {
    return [[x + portalOffsetX, checkpointZ - .48], [x + belt.offsetX + .9, exitZ]];
  }

  return {regional, starter, newGamePlacements, upgrades, upgradeSite, withUpgrades, currentGateLayoutRevision,
    queueRows, queueSpacing, gateDoor, gateDesk, nearestGateEdge, gatePosition, gateFootprint, gateBack,
    perimeterWall, resizedExteriorWall, exteriorOwner, wingFromRoom, wingFromWall, snapWingCoordinate, partitionAxis, resizePartition, attachedScreeningLanes, segmentOnFloor, footprintBounds, gateWall, gateAtEdge,
    accessDoorAtEdge, accessDoorPoint, accessDoorWidths, accessDoorMullions, accessDoorGaps, wallSpanSections, accessApproachLength,
    drawRoom, nearestDoor, finishes, walkingMap, placementProblem, readPlacements, planningItems, placementArea, movePlacement, constructionCost,
    equipment, layoutAdditions, repeatableAdditions, capacityIds, capacityBuild, capacitySite, capacityGateExpansion, gateSpanLimits, gateLayoutsForSeats, gateLounges, cafeLayouts, cafePoint: localPoint, localPoint, stationPoint, rotateOffset, assetBounds,
    deskExit, screeningApproach, screeningExit, airfieldPoint, rotateAirfield, airportBounds, sideRoadDriveway,
    restaurantLayouts, shopFixtures, venueEntry};
})();
