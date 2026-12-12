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
  const entranceZ = 29, corridorZ = 27.77;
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
  const carouselX = starter.baggageClaim.carousels[0].x;
  const insetTerminal = {
    ...starter.terminal, right: 50.25, securityEndX: 12.55
  };
  const wallClearance = queueWidth / 2 + .23;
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
    "extra-seating-1": {type: "seating", label: "Shared bench", price: 4500},
    "extra-seating-2": {type: "seating", label: "Shared bench", price: 4500},
    "extra-cafe-1": {type: "cafe", label: "Café table", price: 3500},
    "extra-cafe-2": {type: "cafe", label: "Café table", price: 3500},
    "retail-kiosk": {type: "shop", label: "Retail kiosk", price: 18000},
    "extra-restrooms": {type: "toilets", label: "Two-stall restroom", price: 24000}
  };
  const repeatableAdditions = {
    plant: {label: "Potted plant", price: 650}, tree: {label: "Tree", price: 900}
  };
  const capacityIds = {gate: "A03", carousel: "carousel-2", checkIn: "check-in-3", security: "security-3"};
  const gateLayoutsForSeats = {standard: "Standard seating", compact: "Compact seating", open: "Open gate"};
  // Local bounds measured from the aircraft centreline. Stand markings stay full size.
  const gateLounges = {
    standard: {left: -9.45, right: 9.45, benches: [-7.32, 1.28, 4.17, 7.06]},
    compact: {left: -7.65, right: 6.05, benches: [1.28, 4.17]},
    open: {left: -7.65, right: .95, benches: []}
  };
  const cafeLayouts = {
    standard: {width: 19.5, tables: 5, counterWidth: 8},
    compact: {width: 9.2, tables: 3, counterWidth: 5}
  };
  const cafeOrigin = {x: -25, z: 22.9};
  const planted = /^(plant|tree)-new-[1-9]\d{0,3}$/;
  const drawn = /^partition-[1-9]\d{0,3}$/;
  const sceneryId = /^(plant|tree|light)-[a-z\d-]+$/;
  const fixedAirfield = {
    tower: {label: "ATC tower", x: -45.5, z: 1.4, width: 6.4, depth: 6.4, rotations: 4},
    road: {label: "Access road", x: 0, z: 36.2, width: 104, depth: 7.8},
    parking: {label: "Car park", x: -26.5, z: 46, width: 39, depth: 11.5, rotations: 4}
  };
  const wallLabels = {
    "wall-west": "West exterior wall", "wall-east": "East exterior wall",
    "wall-front": "Entrance wall", "wall-back": "Gate-side exterior wall",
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

  // Queue geometry is authored facing the entrance. Map it to the bank's placed pose.
  function stationPoint(bank, x, z) {
    if (!bank.turn) return [x, z];
    const point = localPoint(bank, x - bank.x, z - bank.baseZ);
    return [point.x, point.z];
  }

  function makeCafe(placements, tables) {
    const {x, z, turn = 0, seating = "standard", removed} = placements.cafe ?? cafeOrigin;
    const spec = cafeLayouts[seating];
    const cafe = {id: "cafe", x, z, turn, seating, removed, width: spec.width, depth: 7.7,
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

  function landscape(layout, fixed) {
    const {terminal, airfield, baggageClaim, placements, baseline} = layout;
    const {front, back, right} = terminal;
    const buildingRight = Math.max(right, baggageClaim.outerX);
    const street = fixed.road.z - 36.2;
    const ornaments = [
      ...(!layout.cafe.removed || placements["plant-cafe"] ? [{id: "plant-cafe",
        ...localPoint(layout.cafe, layout.cafe.width / 2 - .55, 3.2), scale: 1.3}] : []),
      {id: "plant-west-entrance", x: -34.5, z: 26.95, scale: 1.3},
      {id: "plant-east-entrance", x: -12.8, z: 26.95, scale: 1.3},
      ...(!baggageClaim.leftX ? [{id: "plant-arrivals-entry", x: right - .6, z: front - .66, scale: 1.1}] : []),
      {id: "plant-concourse", x: right - 1.15, z: back + .8, scale: 1.2},
      {id: "plant-arrivals", x: buildingRight - 1, z: front - 1, scale: 1.25},
      ...layout.gates.flatMap(({id, x, seating}) => [9.7, 14.1].flatMap((z, index) => {
        const plantId = `plant-${id.toLowerCase()}-${index + 1}`;
        if (seating !== "standard" && !placements[plantId]) return [];
        return [{id: plantId, x: x - 8.15, z, scale: 1.3}];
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
      ({id: `tree-road-${index + 1}`, x: x + fixed.road.x, z: 30.9 + street, scale: .72}));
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
      const besidePavement = (Math.abs(z - airfield.runwayZ) > 8.5 || Math.abs(x) > 52) &&
        (Math.abs(z - fixed.road.z) > 4.8 || Math.abs(x - fixed.road.x) > fixed.road.width / 2 + 1) &&
        (Math.abs(z - fixed.parking.z) > (fixed.parking.turn % 2 ? fixed.parking.width : fixed.parking.depth) / 2 + 1 ||
          Math.abs(x - fixed.parking.x) > (fixed.parking.turn % 2 ? fixed.parking.depth : fixed.parking.width) / 2 + 1);
      if (placements[id] || (outside && besideBuilding && besidePavement)) {
        trees.push({id, x, z, scale});
      }
    }
    ornaments.push(...trees.map(item => ({type: "tree", label: "Tree", ...item})));
    ornaments.push(...[airfield.apronLeft + .5, -13, 13, airfield.apronRight - .5].map((x, index) =>
      ({id: `light-apron-${index + 1}`, type: "light", label: "Apron light", x, z: 7.45, height: 5.2, dual: true})));
    ornaments.push(...[-41, -20, 0, 20, 41].map((x, index) =>
      ({id: `light-road-${index + 1}`, type: "light", label: "Streetlight", x: x + fixed.road.x, z: 39.9 + street, height: 2.9})));
    for (const [id, position] of Object.entries(placements)) {
      if (!planted.test(id)) continue;
      const type = id.startsWith("tree-") ? "tree" : "plant";
      ornaments.push({id, type, label: repeatableAdditions[type].label, scale: 1, ...position});
    }
    return ornaments.filter(item => !placements[item.id]?.removed).map(item => ({...item, ...placements[item.id]}));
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
  const upgrades = {
    gate: {
      name: "Third gate · A03", price: 140000, description: "Handle a third aircraft at the terminal.",
      site: {id: "east-concourse", name: "East end of the concourse", note: "The concourse extends east with shared seating, a corner toilet lobby and a larger baggage claim hall."}
    },
    carousel: {
      name: "Second baggage carousel", price: 115000, description: "Handle two baggage claims at once.",
      site: {id: "near-exit", name: "Near arrivals exit", x: carouselX, z: 25.05},
      legacySite: {id: "near-belt", name: "Near Carousel 1", x: carouselX, z: 24.35}
    },
    security: {
      name: "Third security lane", price: 120000, description: "Add a screening lane you can staff when queues build.",
      site: {id: "west", name: "Beside the café", bankXs: [middleLaneX, rightLaneX, leftLaneX]},
      legacySite: {id: "middle", name: "Between the lanes", bankXs: [leftLaneX, rightLaneX, middleLaneX]}
    },
    checkIn: {
      name: "Third check-in desk", price: 110000, description: "Add a desk with its own queue and baggage belt.",
      site: {id: "middle", name: "Between the desks", bankXs: [leftDeskX, rightDeskX, middleDeskX],
        note: "Desk 2 shifts toward baggage claim to make room."},
      legacySite: {id: "near-security", name: "Near security", bankXs: [middleDeskX, rightDeskX, leftDeskX]}
    }
  };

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
    const expanded = gate && gateLayouts[gateLayoutRevision];
    const extension = gate && !expanded ? regional.terminal.right - terminal.right : 0;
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
    const screening = placements["wall-screening"]?.z ?? security.checkpointZ;
    const screeningShift = screening - security.checkpointZ;
    const frontShift = front - terminal.front;
    const publicWall = placements["wall-public"]?.z ?? 27.35 + frontShift;
    const screenedWall = placements["wall-screened"]?.z ?? Math.max(17.85, 18.15 + Math.min(0, screeningShift));
    const terminalBounds = {...terminal, left: west, front, back, right: outerRight === terminal.right ? east : terminal.right};
    const checkInBanks = checkIn.banks.filter(available).map(bank => {
      const position = placements[bank.id] ?? {x: bank.x, z: checkIn.deskZ + screeningShift};
      return {...bank, x: position.x, z: position.z, turn: position.turn ?? 0, baseZ: position.z, deskZ: position.z, front: checkIn.front + position.z - checkIn.deskZ};
    });
    const units = Object.entries(layoutAdditions).filter(([id]) => placements[id] && !placements[id].removed).map(([id, item]) =>
      ({...item, id, ...placements[id]}));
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
    const gates = layout.gates.filter(available).map(gate => {
      const entry = {seating: "standard", ...located(gate)};
      const lounge = gateLounges[entry.seating];
      // Leave side aisles beside the turned boarding queue and a route to the fixed bridge.
      return {...entry, lounge: entry.turn ? {...lounge, benches: lounge.benches.map(dx => dx < 0 ? -7.98 : dx + .35)} : lounge};
    });
    const claimLeft = baggageClaim.leftX ?? terminal.right;
    const claimSeating = baggageClaim.benchRows.flatMap(({z, direction, centers = [claimLeft + 6.45]}, row) =>
      centers.map((x, column) => located({id: `claim-seats-${row + 1}-${column + 1}`, x, z, direction})));
    for (const id of claimSeatIds) {
      if (placements[id] && !claimSeating.some(seat => seat.id === id)) claimSeating.push({id, direction: -1, ...placements[id]});
    }
    const assets = Object.fromEntries(Object.entries(fixedAirfield).map(([id, asset]) => [id, located({
      ...asset, id, z: asset.z + (id === "tower" ? 0 : frontShift)
    })]));
    if (!placements.parking) assets.parking.z += assets.road.z - (fixedAirfield.road.z + frontShift);
    const cafe = makeCafe(placements, layout.cafeTables);
    const layoutWithAssets = {...layout,
      placements,
      baseline: {left: terminal.left, right: outerRight, back: terminal.back, front: terminal.front, runway: airfield.runwayZ},
      terminal: terminalBounds,
      entranceZ: entranceZ + frontShift, corridorZ: Math.max(corridorZ + frontShift, publicWall + .35),
      walls: {publicWall, screenedWall},
      airfield: {...airfield, runwayZ: placements.runway?.z ?? airfield.runwayZ, taxiwayZ: placements.taxiway?.z ?? airfield.taxiwayZ,
        westLinkX: placements["taxi-link-west"]?.x ?? -45, eastLinkX: placements["taxi-link-east"]?.x ?? 45,
        apronLeft: Math.min(airfield.apronLeft, ...gates.map(({x}) => x - 11.5)),
        apronRight: Math.max(airfield.apronRight, ...gates.map(({x}) => x + 11.5))},
      gates,
      baggageClaim: {...baggageClaim, outerX: east, carousels: baggageClaim.carousels.filter(available).map(located),
        seating: claimSeating.filter(available)},
      security: {...security, checkpointZ: screening, front: security.front + screeningShift, exitZ: security.exitZ + screeningShift,
        screenedWall,
        belt: {...security.belt, entryZ: security.belt.entryZ + screeningShift, exitZ: security.belt.exitZ + screeningShift},
        banks: security.banks.filter(available).map(bank => {
          const {x, z, turn = 0} = placements[bank.id] ?? bank;
          const lane = {...bank, x, z: turn ? z : screening, baseZ: screening, turn};
          // Sideways scanners discharge beside the portal. Reversed lanes need a return aisle.
          const exitX = turn === 2 ? x - 2.05 : localPoint(lane, security.belt.offsetX + .9, security.exitZ - security.checkpointZ).x;
          return {...lane, exitX};
        })},
      checkIn: {...checkIn, deskZ: checkIn.deskZ + screeningShift, front: checkIn.front + screeningShift,
        sortingZ: checkIn.sortingZ + screeningShift, banks: checkInBanks},
      sharedBenches: [...layout.sharedBenches.map((bench, i) => {
        const item = {...bench, id: bench.id ?? `shared-bench-${i + 1}`};
        const position = placements[item.id];
        return position ? {...item, ...position, aisleX: position.x - 1.65} : item;
      }), ...units.filter(item => item.type === "seating")].filter(available),
      cafe,
      cafeTables: [...cafe.tables, ...units.filter(item => item.type === "cafe")],
      shops: units.filter(item => item.type === "shop"),
      restrooms,
      restroomUnits,
      restroomStalls,
      assets,
      drawnWalls: Object.entries(placements).filter(([id, position]) => drawn.test(id) && !position.removed)
        .map(([id, position]) => ({id, ...position}))
    };
    return {...layoutWithAssets, landscape: landscape(layoutWithAssets, assets)};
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
    const {terminal, baseline, walls, security, checkIn, baggageClaim, airfield} = layout;
    const screeningRight = terminal.securityEndX ?? terminal.right;
    const centerX = (terminal.left + baggageClaim.outerX) / 2, centerZ = (terminal.back + terminal.front) / 2;
    const interiorX = (terminal.cafeBoundaryX + screeningRight) / 2;
    const exteriorWidth = baggageClaim.outerX - terminal.left, exteriorDepth = terminal.front - terminal.back;
    const interiorWidth = screeningRight - terminal.cafeBoundaryX;
    const item = (id, type, label, x, z, width, depth, offsetZ = 0, offsetX = 0) =>
      ({id, type, label, x, z, width, depth, offsetX, offsetZ});
    const wall = (id, axis, x, z, width, depth) => ({...item(id, "wall", wallLabels[id], x, z, width, depth), axis});
    const rotated = (entry, turn, rotations) => ({...entry, ...sizeAfterRotation(entry, turn), turn, rotations});
    return [
      ...stations(layout).map(station => {
        const group = station.type === "checkIn" ? checkIn : security;
        const tail = group.front - (group.deskZ ?? group.checkpointZ) + queueDepth + .18;
        const before = station.type === "checkIn" ? .615 : 1.95;
        const area = item(station.id, station.type, station.label, station.x, station.z,
          Math.max(group.width + .32, station.type === "security" ? 3.35 : 2.15), tail + before, (tail - before) / 2);
        if (station.type === "security" && !station.turn) area.axis = "x";
        return rotated(area, station.turn, 4);
      }),
      ...layout.gates.map(({id, x, seating, turn = 0, lounge: {left, right}}) => ({
        ...item(id, "gate", `Gate ${id}`, x, airfield.standZ, right - left, turn ? 7.5 : 6.5, (turn ? 12.1 : 11.6) - airfield.standZ, (left + right) / 2),
        stand: item(id, "stand", "Aircraft stand", x, airfield.standZ, 21.4, 22, .7),
        axis: "x", ground: true, seating, turn, rotations: 4})),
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
      ...layout.shops.map(({id, x, z, label, turn = 0}) => rotated(item(id, "shop", label, x, z, 3.6, 2.85), turn, 4)),
      ...layout.restroomUnits.map(({id, x, frontZ, direction = 1, roomSize, roomCount, turn = direction === 1 ? 0 : 2, label = "Restroom block"}) =>
        ({...rotated(item(id, "toilets", label, x, frontZ, roomSize * roomCount + .25, roomSize + .45, -(roomSize - .3) / 2), turn, 4), hidden: true})),
      ...layout.restroomStalls.map(({id, blockId, label, x, frontZ, turn, roomSize}) =>
        ({...rotated(item(id, "stall", label, x, frontZ, roomSize, roomSize, -roomSize / 2), turn, 4), blockId, roomSize})),
      wall("wall-west", "x", terminal.left, centerZ, .9, exteriorDepth),
      wall("wall-east", "x", baggageClaim.outerX, centerZ, .9, exteriorDepth),
      wall("wall-front", "z", centerX, terminal.front, exteriorWidth, .9),
      wall("wall-back", "z", centerX, terminal.back, exteriorWidth, .9),
      wall("wall-screening", "z", interiorX, security.checkpointZ, interiorWidth, .65),
      ...(!layout.placements["wall-screened"]?.removed ? [wall("wall-screened", "z", interiorX, walls.screenedWall, interiorWidth, .65)] : []),
      {...item("runway", "runway", "Runway 09 / 27", 0, airfield.runwayZ, 102, 15.5), axis: "z", ground: true, originZ: baseline.runway},
      {...item("taxiway", "taxiway", "Main taxiway", 0, airfield.taxiwayZ, 99, 6.7), axis: "z", ground: true},
      ...[["west", airfield.westLinkX], ["east", airfield.eastLinkX]].map(([side, x]) => ({...item("taxi-link-" + side,
        "taxiLink", `${side === "west" ? "West" : "East"} runway link`, x, (airfield.runwayZ + airfield.taxiwayZ) / 2,
        9, airfield.taxiwayZ - airfield.runwayZ - 2.6), axis: "x", ground: true})),
      ...Object.values(layout.assets).map(({id, label, x, z, width, depth, rotations, turn = 0}) =>
        ({...rotated(item(id, id, label, x, z, width, depth), turn, rotations), ground: true})),
      ...layout.landscape.map(({id, type, label, x, z, scale = 1, turn = 0}) => {
        const size = type === "light" ? .7 : scale * 1.25;
        return {...item(id, type, label, x, z, size, size), ground: type !== "plant", turn, rotations: 4};
      }),
      ...layout.drawnWalls.map(({id, x, z, endX, endZ}) => ({...item(id, "partition", "Drawn wall", (x + endX) / 2, (z + endZ) / 2,
        Math.max(.36, Math.abs(endX - x)), Math.max(.36, Math.abs(endZ - z))), rotations: 4, start: {x, z}, end: {x: endX, z: endZ}}))
    ];
  }

  function placementArea(item, layout) {
    const {id, type, x, z, width, depth, offsetX, offsetZ} = item;
    const {terminal, baseline, walls, security, baggageClaim} = layout;
    const claimLeft = baggageClaim.leftX ?? baggageClaim.doorX ?? terminal.right;
    const zAt = (back, front) => ({left: x, right: x, back, front, originZ: z, margin: 1.1});
    const xAt = (left, right, margin = .85) => ({left, right, back: z, front: z, originZ: z, margin});
    switch (id) {
      case "wall-west": return {...xAt(baseline.left - 9, baseline.left), originX: baseline.left};
      case "wall-east": return {...xAt(baseline.right, baseline.right + 12), originX: baseline.right};
      case "wall-front": return {...zAt(baseline.front, baseline.front + 11), originZ: baseline.front};
      case "wall-back": return {...zAt(baseline.back - 3, baseline.back), originZ: baseline.back};
      case "wall-public": return {...zAt(25.35, terminal.front - 1.05), originZ: 27.35};
      case "wall-screening": return {...zAt(19.7, 22.7), originZ: starter.security.checkpointZ};
      case "wall-screened": return {...zAt(17.85, 20.45), originZ: 18.15};
      case "runway": return zAt(baseline.runway - 8, baseline.runway + 5);
      case "taxiway": return {...zAt(-32, -20.8), originZ: layout.airfield.taxiwayZ};
      case "taxi-link-west": return {...xAt(-47, -34, 2), originX: -45};
      case "taxi-link-east": return {...xAt(Math.max(34, ...layout.gates.map(({x}) => x + 7)), 47, 2), originX: 45};
      case "road": return {left: -9, right: 9, back: terminal.front + 5.7, front: terminal.front + 13, originZ: 36.2, margin: 1};
    }
    if (type === "security" || type === "checkIn") {
      const left = terminal.cafeBoundaryX + wallClearance + (type === "checkIn" ? deskAislePadding : 0);
      const right = Math.min(terminal.securityEndX ?? terminal.right, insetTerminal.securityEndX) - wallClearance;
      if (item.turn) {
        const reversed = item.turn === 2;
        const side = reversed ? .9 : .65;
        const back = security.checkpointZ + (reversed ? .75 : .35) + depth / 2 - offsetZ;
        const front = walls.publicWall - depth / 2 - offsetZ - .35;
        return {left: terminal.cafeBoundaryX + side + width / 2 - offsetX,
          right: Math.min(terminal.securityEndX ?? terminal.right, insetTerminal.securityEndX) - side - width / 2 - offsetX,
          back, front, originZ: back, margin: front - back < .5 ? 1 : .45};
      }
      if (type === "security") return xAt(left, right, .75);
      const back = security.checkpointZ + .55;
      return {left, right, back, front: walls.publicWall - (starter.checkIn.front - starter.checkIn.deskZ + queueDepth + .27),
        originZ: back, margin: .25};
    }
    if (type === "gate") return xAt(Math.max(-34.8, terminal.left + width / 2 - offsetX + .3),
      Math.min(36, terminal.right - width / 2 - offsetX - .3), 3);
    const horizontal = (left, right) => [left + width / 2 - offsetX, right - width / 2 - offsetX];
    const vertical = (back, front) => [back + depth / 2 - offsetZ, front - depth / 2 - offsetZ];
    let limits;
    if (type === "tree" || type === "light" || type === "tower") limits = [-77, 77, -70, 70];
    else if (type === "parking") limits = [-72, 72, layout.assets.road.z + 4, 94];
    else if (type === "partition") limits = [terminal.left + .55, baggageClaim.outerX - .55, terminal.back + .55, terminal.front - .55];
    else if (type === "plant") limits = [terminal.left + .25, baggageClaim.outerX - .25, terminal.back + .17, terminal.front - .2];
    else if (type === "carousel") limits = [claimLeft + .24, baggageClaim.outerX - .65, (baggageClaim.backZ ?? terminal.back) + .5, terminal.front - .6];
    else if (type === "claimSeats") limits = [claimLeft + .15, baggageClaim.outerX - .4,
      (baggageClaim.backZ ?? (item.turn % 2 ? layout.restrooms.dividerZ : terminal.back)) + .5, terminal.front - .02];
    else if (type === "cafeUnit") limits = [terminal.left + .6, terminal.cafeBoundaryX - 1, 18.85, terminal.front - .5];
    else if (type === "cafe") limits = [terminal.left + .35, terminal.cafeBoundaryX - .65, 18.8, terminal.front - .3];
    else if (type === "stall") limits = [terminal.left + .65, Math.max(terminal.right, baggageClaim.outerX) - .2, terminal.back + .2, 16.6];
    else limits = [terminal.left + .65, terminal.right - .65, terminal.back + .35,
      layout.seatingNook && type === "seating" ? terminal.front - .55 : 16.85];
    const [left, right] = horizontal(...limits.slice(0, 2));
    const [back, front] = vertical(...limits.slice(2));
    if (type === "cafeUnit") {
      return {left, right, back, front, originX: cafeOrigin.x, originZ: item.turn % 2 ? back : cafeOrigin.z,
        margin: front - back < .5 ? 1 : .35};
    }
    // The delivery chute extends past the passenger-facing end of the belt.
    if (type === "carousel" && item.turn % 2) {
      const chute = 1.1;
      const near = baggageClaim.backZ ?? layout.restrooms.dividerZ;
      return {left, right, back: near + depth / 2 + (item.turn === 1 ? chute : .12), front: front - (item.turn === 3 ? chute : 0),
        originZ: 19.3, margin: .35};
    }
    const carouselLeft = item.turn === 2 ? Math.max(left, claimLeft + 2.15) : left;
    return {left: type === "carousel" ? carouselLeft : left, right: type === "carousel" && item.turn !== 2 ? Math.min(right, baggageClaim.outerX - 8.7) : right,
      back, front, originX: type === "stall" ? x : undefined,
      originZ: type === "stall" ? z : type === "carousel" ? 19.3 : 0, margin: .35};
  }

  const fits = ({x, z}, {left, right, back, front}) => x >= left - 1e-8 && x <= right + 1e-8 && z >= back - 1e-8 && z <= front + 1e-8;

  function movePlacement(layout, item, position) {
    if (item.type === "partition" && position.endX === undefined) {
      const [dx, dz] = rotateOffset(item.end.x - item.x, item.end.z - item.z, position.turn);
      const {x, z} = position;
      position = {x: x - dx, z: z - dz, endX: x + dx, endZ: z + dz};
    }
    const result = {...layout.placements, [item.id]: {...layout.placements[item.id], ...position}};
    if (item.id === "wall-screening") {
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

  function enclosedByWalls(walls) {
    const connections = new Map();
    function root(point) {
      while (connections.has(point)) point = connections.get(point);
      return point;
    }
    for (const {x, z, endX, endZ} of walls) {
      const a = root(x + "," + z), b = root(endX + "," + endZ);
      if (a === b) return true;
      connections.set(a, b);
    }
    return false;
  }

  // Reserve an unobstructed strip from each bank to the entrance and screening wall.
  function stationSpan(item) {
    return !item.turn ? stationSpacing : item.width + (item.turn === 2 ? 1.6 : 1.2);
  }

  function placementProblem(layout, {legacyCafe = false} = {}) {
    const {placements, walls, security, terminal} = layout;
    const items = planningItems(layout);
    const placed = item => Boolean(placements[item.id] || (item.parent && placements[item.parent]) || (item.blockId && placements[item.blockId]));
    const sorted = items.filter(({type}) => type === "security" || type === "checkIn")
      .sort((a, b) => a.x + a.offsetX - b.x - b.offsetX);
    if (!layout.checkIn.banks.length || !security.banks.length || !layout.gates.length || !layout.baggageClaim.carousels.length) {
      return "Keep at least one check-in desk, screening lane, gate, and baggage carousel in service.";
    }
    if (layout.airfield.taxiwayZ - layout.airfield.runwayZ < 17) return "Leave room for the links between the runway and taxiway.";
    if (layout.assets.parking.z - (layout.assets.parking.turn % 2 ? layout.assets.parking.width : layout.assets.parking.depth) / 2 < layout.assets.road.z + 4) {
      return "Keep the car park clear of the access road.";
    }
    if (Math.abs(layout.assets.parking.x - layout.assets.road.x) > layout.assets.road.width / 2 - 2) {
      return "Keep the car park within reach of the access road.";
    }
    if (walls.publicWall < security.front + queueDepth + .27 || walls.publicWall > terminal.front - 1.04) {
      return "Leave a walking aisle before the security queues. Move the wall before security or extend the entrance wall.";
    }
    if (walls.screenedWall > security.exitZ - .24 || walls.screenedWall < 17.85) {
      return "Leave room between the screening lanes and the wall after security, with a clear walk to the gates.";
    }
    if (enclosedByWalls(layout.drawnWalls)) return "Leave an opening so passengers can get around these walls.";
    for (const [index, station] of sorted.entries()) {
      const {type, x, label} = station;
      if (!fits(station, placementArea(station, layout))) {
        if (station.turn) return label + " needs space for its queue and aisle between screening and the entrance.";
        return label + (type === "security" ? " must sit on the screening wall." : " must fit in the check-in area.");
      }
      const previous = sorted[index - 1];
      if (previous && x + station.offsetX - previous.x - previous.offsetX < (stationSpan(previous) + stationSpan(station)) / 2 - 1e-8) {
        return "Leave room for the queues and walking aisle between " + previous.label.toLowerCase() +
          " and " + label.toLowerCase() + ".";
      }
    }
    const gates = items.filter(({type}) => type === "gate").sort((a, b) => a.x - b.x);
    for (const [index, gate] of gates.entries()) {
      if (!fits(gate, placementArea(gate, layout))) return gate.label + " needs room for its boarding lounge and access to the taxiway.";
      if (index && gate.x - gates[index - 1].x < 22) return "Leave 22 m between gates for aircraft clearance.";
    }
    const terminalFootprint = {x: (terminal.left + layout.baggageClaim.outerX) / 2, z: (terminal.back + terminal.front) / 2,
      width: layout.baggageClaim.outerX - terminal.left, depth: terminal.front - terminal.back, offsetX: 0, offsetZ: 0};
    for (const item of items) {
      if (!placed(item) || ["security", "checkIn", "gate"].includes(item.type)) continue;
      if (!fits(item, placementArea(item, layout))) {
        if (item.type === "cafeUnit" && item.depth > terminal.front - 19.35) {
          return "Extend the entrance wall or choose the compact café for this orientation.";
        }
        return item.label + (item.type === "carousel" ? " needs room for its belt and passenger access in baggage claim."
          : item.type === "wall" || item.type === "runway" ? " is outside its construction area."
            : " must fit in its passenger area with access to a walking aisle.");
      }
      if (["tower", "tree", "light"].includes(item.type)) {
        const pavement = items.filter(({type}) => ["runway", "taxiway", "road", "parking", "gate"].includes(type));
        if (overlaps(item, terminalFootprint, .4) || pavement.some(surface => overlaps(item, surface.stand ?? surface, .3))) {
          return `Keep ${item.label.toLowerCase()} clear of the terminal and active pavement.`;
        }
      }
      if (item.type === "partition") {
        if (Math.min(item.width, item.depth) > .36 || Math.max(item.width, item.depth) < 1) return "Draw a straight wall at least 1 m long.";
        const routes = [
          {x: terminalFootprint.x, z: 17.05, width: terminalFootprint.width, depth: 2.1, offsetX: 0, offsetZ: 0},
          {x: 0, z: layout.corridorZ, width: 24, depth: 1, offsetX: 0, offsetZ: 0},
          {x: 0, z: security.checkpointZ, width: 25, depth: .45, offsetX: 0, offsetZ: 0}
        ];
        if (routes.some(route => overlaps(item, route, .15))) return "Keep the main walking aisles and the screening boundary clear.";
      }
      if (item.type === "stall" && (placements[item.id] || item.blockId === "extra-restrooms")) {
        const bounds = restroomLobbyBounds(terminal, layout.baggageClaim, layout.restrooms);
        const touchesLobby = bounds && item.x + item.offsetX + item.width / 2 > bounds.left - .15 &&
          item.x + item.offsetX - item.width / 2 < bounds.right + .15 && item.z + item.offsetZ - item.depth / 2 < bounds.front + .15;
        const outsideConcourse = item.x + item.offsetX + item.width / 2 > terminal.right - .65;
        if ((touchesLobby || outsideConcourse) && !inRestroomLobby({...item, frontZ: item.z}, terminal, layout.baggageClaim, layout.restrooms)) {
          return `${item.label} needs a clear door into the concourse or restroom lobby.`;
        }
      }
      if (item.type === "seating" && item.z + item.depth / 2 > 16.85) {
        const nook = layout.seatingNook;
        const nearNook = nook && Math.abs(item.x - nook.x) < 4.1 && Math.abs(item.z - nook.z) <= 2.6;
        const hasAisle = nook && Math.abs(item.x - nook.x) > 2.1;
        if (!nearNook || !hasAisle) return "Place shared seating beside a clear aisle in the screened concourse or seating nook.";
      }
      if (item.type === "claimSeats" && Math.abs(item.x - layout.baggageClaim.exitX) < item.width / 2 + .8) {
        return "Leave the arrivals aisle to the exit clear of seats.";
      }
      if (item.type === "carousel" && Math.abs(item.x + item.offsetX - layout.baggageClaim.exitX) < item.width / 2 + .45) {
        return "Leave the arrivals aisle to the exit clear of the carousel.";
      }
    }
    const cafe = layout.cafe;
    if (!legacyCafe && !cafe.removed) {
      const counter = {...localPoint(cafe, cafe.counterX, -2.83), ...sizeAfterRotation({width: cafe.counterWidth, depth: .98}, cafe.turn)};
      const divider = {...localPoint(cafe, 0, -3.85), ...sizeAfterRotation({width: cafe.width, depth: .28}, cafe.turn)};
      const conflict = items.find(item => ["partition", "plant", "cafe"].includes(item.type)
        && (placements.cafe || placed(item)) && (overlaps(item, counter, .1) || overlaps(item, divider, .1)));
      if (conflict) return "Leave the café counter and divider clear of " + conflict.label.toLowerCase() + ".";
    }
    const furniture = items.filter(({type}) => ["seating", "cafe", "shop", "stall", "carousel", "claimSeats", "plant", "partition"].includes(type));
    for (const [index, item] of furniture.entries()) {
      for (const other of furniture.slice(index + 1)) {
        const connected = item.start && other.start && [item.start, item.end].some(a =>
          [other.start, other.end].some(b => a.x === b.x && a.z === b.z));
        if (connected) continue;
        const adjacentStalls = item.blockId && item.blockId === other.blockId;
        if (item.type === "claimSeats" && other.id.startsWith("plant-" + item.id + "-") && !placed(other)) continue;
        if (!(placed(item) || placed(other)) || !overlaps(item, other, adjacentStalls ? -1e-8 : .12)) continue;
        return `Leave space between ${item.label.toLowerCase()} and ${other.label.toLowerCase()}.`;
      }
      if (!placed(item) || !["seating", "shop", "stall"].includes(item.type)) continue;
      const gate = gates.find(gate => overlaps(item, gate, .12));
      if (gate) return `Keep ${gate.label.toLowerCase()}'s boarding lounge clear.`;
    }
    for (const obstacle of furniture.filter(({type, id}) => (type === "partition" || type === "plant") && placements[id])) {
      if (sorted.some(station => {
        const area = station.turn ? {...station, width: stationSpan(station), depth: walls.publicWall - security.checkpointZ,
          offsetZ: (security.checkpointZ + walls.publicWall) / 2 - station.z} : station;
        return overlaps(obstacle, area, .15);
      })) return "Keep the check-in and screening queues clear.";
      if (gates.some(gate => overlaps(obstacle, gate, .15))) {
        return "Keep the boarding areas clear.";
      }
    }
    for (const stall of furniture.filter(({type}) => type === "stall")) {
      const entry = {...stall, ...sizeAfterRotation({width: 1.15, depth: .78, offsetZ: .46}, stall.turn)};
      if (placed(stall) && (entry.x + entry.offsetX - entry.width / 2 < terminal.left + .2 ||
          entry.z + entry.offsetZ - entry.depth / 2 < terminal.back + .2)) return "Leave room for the restroom door.";
      if (furniture.some(item => item !== stall && (placed(stall) || placed(item)) && overlaps(entry, item, .05))) {
        return `Leave space in front of ${stall.label.toLowerCase()}'s door.`;
      }
    }
    for (const gate of gates.filter(({id}) => placements[id])) {
      const obstruction = furniture.find(item => ["seating", "shop", "stall"].includes(item.type) && overlaps(item, gate, .12));
      if (obstruction) return `Move ${obstruction.label.toLowerCase()} to make room for ${gate.label.toLowerCase()}'s boarding lounge.`;
    }
    return "";
  }

  function readPlacements(purchased, saved) {
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return undefined;
    const ids = new Set([...planningItems(withUpgrades(purchased)).map(({id}) => id), ...Object.keys(layoutAdditions), ...claimSeatIds]);
    ids.add("wall-public"); // Older layouts used the entrance partition to set the walking aisle.
    if (Object.hasOwn(saved, "extra-restrooms")) [0, 1].forEach(index => ids.add(stallId("extra-restrooms", index)));
    const placements = {};
    for (const [id, position] of Object.entries(saved)) {
      if (!ids.has(id) && !sceneryId.test(id) && !drawn.test(id)) continue;
      if (!Number.isFinite(position?.x) || !Number.isFinite(position.z)) return undefined;
      placements[id] = {x: position.x, z: position.z};
      if (position.removed === true && !["runway", "taxiway", "taxi-link-west", "taxi-link-east", "road", "tower", "parking"].includes(id) &&
          (!id.startsWith("wall-") || id === "wall-screened")) {
        placements[id].removed = true;
      }
      if (Number.isInteger(position.turn) && position.turn >= 0 && position.turn < 4) placements[id].turn = position.turn;
      if (Object.hasOwn(id === "cafe" ? cafeLayouts : gateLayoutsForSeats, position.seating)) placements[id].seating = position.seating;
      if (drawn.test(id)) {
        if (!Number.isFinite(position.endX) || !Number.isFinite(position.endZ)) return undefined;
        placements[id].endX = position.endX;
        placements[id].endZ = position.endZ;
      }
    }
    if (!Object.keys(placements).length) return undefined;
    // The fixed counter had no collision checks. Restore those drafts intact and flag
    // any overlap in the editor before applying the next change.
    const layout = withUpgrades(purchased, {placements});
    return placementProblem(layout, {legacyCafe: !placements.cafe}) ? undefined : placements;
  }

  function placementsForUpgrade(purchased, placements, type) {
    if (!placements) return placements;
    if (type === "gate") {
      const base = withUpgrades(purchased);
      const original = withUpgrades({...purchased, gate: undefined});
      const result = {...placements};
      if (result["wall-east"]) result["wall-east"] = {x: base.baseline.right + Math.max(0, result["wall-east"].x - starter.baggageClaim.outerX), z: 0};
      for (const {id, x, z} of base.baggageClaim.carousels) {
        if (!result[id]) continue;
        const previous = original.baggageClaim.carousels.find(carousel => carousel.id === id);
        result[id] = {...result[id], x: result[id].x + x - previous.x, z: result[id].z + z - previous.z};
      }
      for (const {id, x, z} of base.baggageClaim.seating) {
        if (!result[id]) continue;
        const previous = original.baggageClaim.seating.find(seat => seat.id === id);
        if (previous) result[id] = {...result[id], x: result[id].x + x - previous.x, z: result[id].z + z - previous.z};
      }
      for (const id of claimSeatIds) {
        if (result[id] && !base.baggageClaim.seating.some(seat => seat.id === id)) {
          result[id] = {...result[id], x: result[id].x + base.baggageClaim.leftX - starter.terminal.right};
        }
      }
      return placementProblem(withUpgrades(purchased, {placements: result})) ? null : result;
    }
    if (type === "carousel") {
      const layout = withUpgrades(purchased, {placements});
      if (!placementProblem(layout)) return placements;
      return findAvailablePlacement(purchased, placements, "carousel-2");
    }
    const id = type === "checkIn" ? "check-in-3" : "security-3";
    const layout = withUpgrades(purchased, {placements});
    if (!placementProblem(layout)) return placements;
    const added = planningItems(layout).find(item => item.id === id);
    const {left, right} = placementArea(added, layout);
    // The nearest available point is the preferred site or an edge of the free space between stations.
    const neighbours = planningItems(layout).filter(item => item.type === "checkIn" || item.type === "security");
    const positions = [added.x, left, right, ...neighbours.flatMap(bank => {
      const spacing = (stationSpan(bank) + stationSpacing) / 2;
      const center = bank.x + bank.offsetX;
      return [center - spacing, center + spacing];
    })];
    positions.sort((a, b) => Math.abs(a - added.x) - Math.abs(b - added.x));
    for (const x of positions) {
      const candidate = {...placements, [added.id]: {x, z: added.z}};
      if (!placementProblem(withUpgrades(purchased, {placements: candidate}))) return candidate;
    }
    return null;
  }

  function findAvailablePlacement(upgrades, placements, id) {
    const provisional = {...placements, [id]: placements[id] ?? {x: 0, z: 0}};
    const layout = withUpgrades(upgrades, {placements: provisional});
    const item = planningItems(layout).find(item => item.id === id);
    const {left, right, back, front, originZ} = placementArea(item, layout);
    const originX = starter.checkIn.banks[0].x;
    for (let xIndex = Math.ceil((left - originX) / .6); xIndex <= Math.floor((right - originX) / .6); xIndex++) {
      for (let zIndex = Math.ceil((back - originZ) / .5); zIndex <= Math.floor((front - originZ) / .5); zIndex++) {
        const candidate = {...placements, [id]: {x: Number((originX + xIndex * .6).toFixed(2)), z: Number((originZ + zIndex * .5).toFixed(2))}};
        if (!placementProblem(withUpgrades(upgrades, {placements: candidate}))) return candidate;
      }
    }
    return null;
  }

  function constructionCost(applied, draft) {
    const area = layout => (layout.baggageClaim.outerX - layout.terminal.left) * (layout.terminal.front - layout.terminal.back);
    const existingFootprint = {...applied.placements};
    if (draft.upgrades.gate && !applied.upgrades.gate && existingFootprint["wall-east"]) {
      const extension = existingFootprint["wall-east"].x - applied.layout.baseline.right;
      existingFootprint["wall-east"] = {...existingFootprint["wall-east"], x: draft.layout.baseline.right + extension};
    }
    const expansion = Math.max(0, area(draft.layout) - area(withUpgrades(draft.upgrades, {placements: existingFootprint}))) * 220;
    const purchases = Object.keys(draft.upgrades).reduce((cost, type) => {
      const id = capacityIds[type];
      const rebuilt = applied.placements[id]?.removed && !draft.placements[id]?.removed;
      return cost + (!applied.upgrades[type] || rebuilt ? upgrades[type].price : 0);
    }, 0);
    const amenities = Object.entries(layoutAdditions).reduce((cost, [id, item]) =>
      cost + (draft.placements[id] && !draft.placements[id].removed && (!applied.placements[id] || applied.placements[id].removed) ? item.price : 0), 0);
    const landscaping = Object.entries(draft.placements).reduce((cost, [id, position]) =>
      cost + (planted.test(id) && !position.removed && (!applied.placements[id] || applied.placements[id].removed)
        ? repeatableAdditions[id.split("-")[0]].price : 0), 0);
    const partitions = draft.layout.drawnWalls.reduce((cost, wall) => {
      const old = applied.placements[wall.id];
      if (old && !old.removed && old.x === wall.x && old.z === wall.z && old.endX === wall.endX && old.endZ === wall.endZ) return cost;
      return cost + Math.round(Math.hypot(wall.endX - wall.x, wall.endZ - wall.z) * 180);
    }, 0);
    const previousItems = planningItems(applied.layout);
    const structural = ["wall-screening", "wall-screened", "runway", "taxiway", "taxi-link-west", "taxi-link-east", "road"].reduce((cost, id) => {
      const previous = previousItems.find(item => item.id === id);
      const rates = {runway: 18000, taxiway: 9000, road: 5000, "taxi-link-west": 4000, "taxi-link-east": 4000};
      const moved = previous && draft.placements[id] && !draft.placements[id].removed &&
        ((id !== "taxi-link-west" && id !== "taxi-link-east" && Math.abs(draft.placements[id].z - previous.z) > 1e-8) ||
          (["road", "taxi-link-west", "taxi-link-east"].includes(id) && Math.abs(draft.placements[id].x - previous.x) > 1e-8));
      return cost + (moved ? rates[id] ?? 2500 : 0);
    }, 0);
    return Math.round(expansion + purchases + amenities + landscaping + partitions + structural);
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

  return {regional, starter, upgrades, upgradeSite, withUpgrades, currentGateLayoutRevision,
    queueRows, queueSpacing,
    placementProblem, readPlacements, placementsForUpgrade, planningItems, placementArea, movePlacement, constructionCost,
    findAvailablePlacement, layoutAdditions, repeatableAdditions, capacityIds, gateLayoutsForSeats, gateLounges, cafeLayouts, cafePoint: localPoint, localPoint, stationPoint, rotateOffset,
    deskExit, screeningApproach, screeningExit};
})();
