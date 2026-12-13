"use strict";

(() => {
  const $ = selector => document.querySelector(selector);
  const mobileLayout = window.matchMedia("(max-width: 760px), (pointer: coarse) and (max-height: 500px)");
  const game = $(".game");
  const currency = new Intl.NumberFormat("en-US", {style: "currency", currency: "USD", maximumFractionDigits: 0});
  const startingCash = 60000;
  const startingAircraft = [{gate: 0, gateId: "A01", aircraft: {airline: 0}}];
  const saveNamespace = document.documentElement.dataset.saveNamespace;
  const progressKey = "airport-ops-opening-v1" + (saveNamespace ? "-" + saveNamespace : "");
  const debugSkipDay = $("#debug-skip-day");
  const debugEnabled = saveNamespace === "preview" || ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
  const autosaveInterval = 10;
  const baseOperatingRate = 8;
  const staffingRates = {checkIn: 10, security: 15};
  const counterNames = {checkIn: "Check-in station", security: "Security lane"};
  const counterStatus = {open: "Open", closing: "Closing", closed: "Closed"};
  const handlingCost = 2000;
  const baseFlightRevenue = 3800;
  const passengerFare = 41;
  const missedPassengerCredit = 75;
  const startMinutes = 8 * 60 + 42;
  const secondsPerMinute = 3.4;
  const curfewMinutes = 19 * 60;
  const curfewAt = (curfewMinutes - startMinutes) * secondsPerMinute;
  const curfewWarningMinutes = 30;
  const curfewUrgentMinutes = 10;
  const fastForwardSpeed = 4;
  const scheduleVariationMinutes = 6;
  const boardingLeadMinutes = 40;
  const largeFlightBoardingLeadMinutes = 45;
  const largeFlightCapacity = 110;
  const earliestPassengerArrival = 70;
  const latestPassengerArrival = 40;
  const lateNoticeMinutes = 12;
  const takeoffWarningMinutes = 10;
  const pushbackWarningMinutes = 5;
  const flightReminderSeconds = 9;
  const departureGraceMinutes = 5;
  const finePerLateMinute = 75;
  const severeDelayMinutes = 30;
  const finePerSevereLateMinute = 125;
  const baggageWaitGraceMinutes = 25;
  const baggageCreditGraceMinutes = 5;
  const baggageCreditPerPassengerMinute = 10;
  const baggageDelaysPerSatisfactionPoint = 15;
  const maxBaggageSatisfactionLoss = 6;
  const satisfactionWindow = 3;
  const taxiSpeed = 4;
  const pushbackSpeed = 2.5;
  const taxiSeparation = 24;
  const planeIcon = '<svg class="icon" aria-hidden="true"><use href="#plane"/></svg>';
  const airlines = [
    {code: "PL", name: "Pacific Link", symbol: "#197f79", ui: "#8fd8ca"},
    {code: "SA", name: "Southern Arc", symbol: "#bd6d43", ui: "#efb08b"},
    {code: "PA", name: "Pacific Atlas", symbol: "#5674a7", ui: "#a4bfe9"},
    {code: "NR", name: "Northreach", symbol: "#8b698c", ui: "#d3a9d3"},
    {code: "KA", name: "Kōwhai Air", symbol: "#a38b36", ui: "#e1ce84"}
  ];
  const routes = [
    ["Melbourne", 96], ["Brisbane", 90], ["Auckland", 110],
    ["Hobart", 86], ["Adelaide", 102], ["Wellington", 94]
  ];
  // Times are minutes after opening. Overnight aircraft operate the first departures.
  const scheduleSlots = [
    [0, 0, 214, 4, 74], [1, 1, 507, 10, 119], [2, 2, 318, 86, 155],
    // Closer turnarounds build from late morning through the mid-afternoon peak.
    [3, 3, 126, 129, 193], [5, 1, 201, 159, 223], [0, 2, 216, 188, 253],
    [1, 3, 509, 222, 286], [2, 0, 320, 255, 321], [3, 1, 128, 290, 356],
    [4, 2, 437, 324, 391], [5, 3, 203, 360, 428], [0, 0, 218, 399, 469]
  ];
  const timetablePatterns = [
    {name: "Standard day", offsets: {}},
    {name: "Lunchtime rush", offsets: {216: -16, 509: -16, 320: -16}},
    {name: "Late-afternoon rush", offsets: {437: 18, 203: 18}}
  ];
  const overnightArrivalCounts = [2, 1, 0, 1];
  const overnightArrivalSlots = [[5, 0, 702, 28], [4, 2, 704, 14]];
  const routeContracts = {
    christchurch: {airline: 0, destination: "Christchurch", passengers: 72, incomingPassengers: 43,
      services: [{number: 642, arrivalMinute: 118, takeoffMinute: 175}]},
    canberra: {airline: 4, destination: "Canberra", passengers: 88, incomingPassengers: 54,
      services: [{number: 604, arrivalMinute: 336, takeoffMinute: 402}, {number: 606, arrivalMinute: 433, takeoffMinute: 499}]},
    "gold-coast": {airline: 2, destination: "Gold Coast", passengers: 92, incomingPassengers: 56,
      services: [{number: 712, arrivalMinute: 409, takeoffMinute: 477}, {number: 714, arrivalMinute: 481, takeoffMinute: 548}]},
    sydney: {airline: 1, destination: "Sydney", passengers: 100, incomingPassengers: 61,
      services: [{number: 246, arrivalMinute: 353, takeoffMinute: 419}]},
    queenstown: {airline: 4, destination: "Queenstown", passengers: 82, incomingPassengers: 48, minSatisfaction: 90, departurePremium: 750,
      services: [{number: 648, arrivalMinute: 174, takeoffMinute: 234}, {number: 650, arrivalMinute: 263, takeoffMinute: 323}]},
    cairns: {airline: 3, destination: "Cairns", passengers: 94, incomingPassengers: 57,
      services: [{number: 536, arrivalMinute: 135, takeoffMinute: 199}, {number: 538, arrivalMinute: 374, takeoffMinute: 440}]},
    perth: {airline: 1, destination: "Perth", passengers: 112, incomingPassengers: 70,
      services: [{number: 284, arrivalMinute: 228, takeoffMinute: 302}, {number: 286, arrivalMinute: 456, takeoffMinute: 533}]}
  };

  function timetablePattern(day) {
    return timetablePatterns[(day - 1) % timetablePatterns.length];
  }

  function createTimetable(day, overnightAircraft, random, contracts) {
    const {offsets} = timetablePattern(day);
    const departures = scheduleSlots.map(([route, airline, number, arrivalMinute, takeoffMinute], index) => {
      const [destination, passengers] = routes[route];
      const overnight = overnightAircraft[index];
      const aircraft = overnight?.aircraft ?? {airline};
      // Offset arrival and takeoff together to preserve each flight's turnaround time.
      const variation = index < 2 ? 0 : Math.floor(random() * (2 * scheduleVariationMinutes + 1)) - scheduleVariationMinutes;
      const offset = (offsets[number] ?? 0) + variation;
      const arrivalAt = overnight ? null : (arrivalMinute + offset) * secondsPerMinute;
      const departureMinute = takeoffMinute + offset;
      const lead = passengers >= largeFlightCapacity ? largeFlightBoardingLeadMinutes : boardingLeadMinutes;
      const boardingAt = Math.max(0, departureMinute - lead) * secondsPerMinute;
      const takeoffAt = departureMinute * secondsPerMinute;
      return {id: airlines[airline].code + number, destination, airline, aircraft,
        openingGate: overnight?.gate ?? null, passengers, arrivalAt, boardingAt, takeoffAt};
    });
    for (const contract of contracts) {
      const {airline, destination, passengers, incomingPassengers, services} = routeContracts[contract];
      const lead = passengers >= largeFlightCapacity ? largeFlightBoardingLeadMinutes : boardingLeadMinutes;
      departures.push(...services.map(({number, arrivalMinute, takeoffMinute}) => ({
        id: airlines[airline].code + number, destination, airline, aircraft: {airline}, contract,
        openingGate: null, passengers, incomingPassengers, arrivalAt: arrivalMinute * secondsPerMinute,
        boardingAt: (takeoffMinute - lead) * secondsPerMinute, takeoffAt: takeoffMinute * secondsPerMinute})));
    }
    departures.sort((a, b) => a.takeoffAt - b.takeoffAt);
    const finalTakeoff = departures.at(-1).takeoffAt;
    const count = overnightArrivalCounts[(day - 1) % overnightArrivalCounts.length];
    const eveningArrivals = overnightArrivalSlots.slice(0, count).map(([route, airline, number, lead]) => {
      const [destination, passengers] = routes[route];
      return {id: airlines[airline].code + number, destination, airline, aircraft: {airline},
        openingGate: null, passengers, arrivalAt: finalTakeoff - lead * secondsPerMinute, boardingAt: null, takeoffAt: null};
    });
    return [...departures, ...eveningArrivals];
  }

  function lateArrivalTimes(takeoffAt, random) {
    if (random() >= .25) return [];
    const count = 1 + Math.floor(random() * 8);
    return Array.from({length: count}, () => {
      const timing = random();
      const [earliest, latest] = timing < .7 ? [-26, -12] : timing < .9 ? [-12, -1] : [0, 7];
      const first = Math.max(earliest, -takeoffAt / secondsPerMinute);
      return takeoffAt + (first + (latest - first) * random()) * secondsPerMinute;
    }).sort((a, b) => a - b);
  }

  function makeFlight(plan, index, random) {
    const {arrivalAt, takeoffAt, openingGate: gate} = plan;
    const stage = gate === null ? "scheduled" : "parked";
    const incomingPassengers = arrivalAt === null ? 0 : plan.incomingPassengers ?? Math.round(plan.passengers * (.55 + index * 3 % 5 * .04));
    const passengers = isOvernightArrival(plan) ? 0 : plan.passengers;
    let manifest = [];
    if (passengers) {
      const lateTimes = lateArrivalTimes(takeoffAt, random);
      const firstArrival = gate !== null && index === 0 ? 0 : Math.max(0, takeoffAt - earliestPassengerArrival * secondsPerMinute);
      const lastArrival = Math.max(0, takeoffAt - latestPassengerArrival * secondsPerMinute);
      manifest = passengerFlow.manifest(passengers, firstArrival, lastArrival, lateTimes);
      for (const person of manifest) person.flightId = plan.id;
    }
    return {...plan, passengers, stage, gate, carousel: null, manifest, incomingPassengers};
  }

  function newShiftSeed() {
    return Math.floor(Math.random() * 2 ** 32);
  }

  function shiftRandom(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
  }

  function createShift(day, overnightAircraft, openingCash = startingCash, seed = newShiftSeed(), contracts = []) {
    const random = shiftRandom(seed);
    const timetable = createTimetable(day, overnightAircraft, random, contracts);
    const departureCount = timetable.filter(plan => !isOvernightArrival(plan)).length;
    // Each contracted service has its own random sequence so signing a route preserves the base flight manifests.
    let baseIndex = 0;
    const flights = timetable.map(plan => plan.contract ? makeFlight(plan, 0, shiftRandom(seed ^ Math.floor(plan.takeoffAt)))
      : makeFlight(plan, baseIndex++, random));
    return {day, openingCash, cash: openingCash, now: 0, playTime: 0, speed: 1, paused: false, closedAtCurfew: false,
      missedPassengers: 0, delayMinutes: 0, staffingCosts: {checkIn: 0, security: 0},
      timetable, departureCount, flights,
      results: [], selected: overnightAircraft.length ? timetable[0].id : null,
      view: "flights", terminalFocus: null, gateFromMap: null,
      movements: new Map(), taxiQueue: [], nextDeparture: null, luggage: baggage.create(baggageWaitGraceMinutes * secondsPerMinute)};
  }

  // Queues, movements and baggage share objects with the flight manifests. Save those references together.
  function encodeShift(shift) {
    const objects = [];
    const indices = new Map();
    function encode(value) {
      if (value === undefined) return [-1];
      if (value === Infinity) return [-2];
      if (value === -Infinity) return [-3];
      if (Number.isNaN(value)) return [-4];
      if (value === null || typeof value !== "object") return value;
      if (!indices.has(value)) {
        indices.set(value, objects.length);
        objects.push(value);
      }
      return [indices.get(value)];
    }
    encode(shift);
    const nodes = [];
    for (const object of objects) {
      if (Array.isArray(object)) nodes.push(["array", object.map(encode)]);
      else if (object instanceof Map) nodes.push(["map", Array.from(object, ([key, value]) => [encode(key), encode(value)])]);
      else nodes.push(["object", Object.entries(object).map(([key, value]) => [key, encode(value)])]);
    }
    return {version: 1, layoutRevision: gateLayoutRevision, legacySortingBelt, nodes};
  }

  function decodeShift(saved, day, openingCash, completed = false) {
    if (saved?.version !== 1 || !Array.isArray(saved.nodes)) return null;
    try {
      const objects = saved.nodes.map(([type]) => {
        if (type === "array") return [];
        if (type === "map") return new Map();
        if (type === "object") return {};
        throw new Error("Unknown shift save node");
      });
      const specialValues = [undefined, Infinity, -Infinity, NaN];
      function decode(value) {
        if (!Array.isArray(value)) return value;
        const [index] = value;
        if (!Number.isInteger(index) || index < -specialValues.length || index >= objects.length) {
          throw new Error("Invalid shift save reference");
        }
        return index < 0 ? specialValues[-index - 1] : objects[index];
      }
      saved.nodes.forEach(([type, entries], index) => {
        const object = objects[index];
        if (type === "array") {
          for (const entry of entries) object.push(decode(entry));
        } else if (type === "map") {
          for (const [key, value] of entries) object.set(decode(key), decode(value));
        } else {
          for (const [key, value] of entries) {
            Object.defineProperty(object, key, {value: decode(value), writable: true, enumerable: true, configurable: true});
          }
        }
      });
      const {state, flow} = objects[0];
      if (state?.day !== day || state.openingCash !== openingCash || !Number.isFinite(state.now) ||
          state.now < 0 || state.now > curfewAt || typeof state.paused !== "boolean" ||
          !Array.isArray(state.flights) || !Array.isArray(state.results) || !(state.movements instanceof Map) ||
          !(state.luggage?.nextFeedAt instanceof Map) || !Array.isArray(state.luggage.claims) || !Array.isArray(flow?.boarding) ||
          !(flow.claimSpots instanceof Map)) return null;
      // Completed saves can include bags still on a carousel if they were saved before claims had to finish.
      if (completed ? !state.paused || !flightsResolved(state)
        : state.closedAtCurfew || state.now === curfewAt || readyToFinishShift(state)) return null;
      return {state, flow, layoutRevision: saved.layoutRevision ?? 1, legacySortingBelt: saved.legacySortingBelt !== false};
    } catch {
      return null;
    }
  }

  function decodeOpening(saved) {
    if (!saved) return null;
    const {day, cash, seed, parked, upgrades} = saved;
    if (!Number.isSafeInteger(day) || day < 1 || !Number.isSafeInteger(cash) ||
        !Number.isInteger(seed) || seed < 0 || seed >= 2 ** 32 || !Array.isArray(parked)) return null;
    const purchased = Object.fromEntries(Object.keys(airportLayouts.upgrades).flatMap(type =>
      airportLayouts.upgradeSite(type, upgrades?.[type]) ? [[type, upgrades[type]]] : []));
    const placements = airportLayouts.readPlacements(purchased, saved.placements);
    const savedGates = airportLayouts.withUpgrades(purchased, {placements}).gates;
    const overnightAircraft = parked.map(({gate: gateName, airline: code}) => ({
      gate: savedGates.findIndex(({id}) => id === gateName),
      gateId: gateName,
      aircraft: {airline: airlines.findIndex(({code: airlineCode}) => airlineCode === code)}
    }));
    if (overnightAircraft.some(({gate, aircraft}) => gate < 0 || aircraft.airline < 0) ||
        new Set(overnightAircraft.map(({gate}) => gate)).size !== overnightAircraft.length) return null;
    const contracts = Array.isArray(saved.contracts) ? Object.keys(routeContracts).filter(id => saved.contracts.includes(id))
      : saved.contractActive === true ? ["canberra"] : [];
    const satisfactionHistory = Array.isArray(saved.satisfactionHistory)
      ? saved.satisfactionHistory.filter(score => Number.isInteger(score) && score >= 0 && score <= 100).slice(-satisfactionWindow) : [];
    return {day, cash, seed, overnightAircraft, upgrades: purchased, placements, contracts, satisfactionHistory};
  }

  let savedOpeningText = null;
  function loadOpening() {
    try {
      savedOpeningText = window.localStorage.getItem(progressKey);
      const saved = JSON.parse(savedOpeningText);
      const opening = decodeOpening(saved);
      if (!opening) return null;
      const previousOpening = decodeOpening(saved.completed?.opening);
      if (previousOpening?.day === opening.day - 1) {
        const shift = decodeShift(saved.completed.shift, previousOpening.day, previousOpening.cash, true);
        if (shift) return {...previousOpening, shift, nextOpening: opening};
      }
      return {...opening, shift: decodeShift(saved.shift, opening.day, opening.cash)};
    } catch {
      return null;
    }
  }

  function encodeOpening({day, cash, seed, overnightAircraft, upgrades, placements, contracts = [], satisfactionHistory = []}) {
    const parked = overnightAircraft.map(({gate, gateId, aircraft}) => ({gate: gateId ?? gates[gate].name, airline: airlines[aircraft.airline].code}));
    return {day, cash, seed, parked, upgrades, placements, contracts, satisfactionHistory};
  }

  function saveOpening(opening, activeShift, completed) {
    try {
      const storage = window.localStorage;
      // A shift in an older tab must not overwrite progress saved since it opened.
      if (storage.getItem(progressKey) !== savedOpeningText) return false;
      const shift = activeShift && encodeShift(activeShift);
      const checkpoint = JSON.stringify({...encodeOpening(opening), shift, completed});
      storage.setItem(progressKey, checkpoint);
      savedOpeningText = checkpoint;
      return true;
    } catch {
      return false;
    }
  }

  function newGameOpening() {
    return {day: 1, cash: startingCash, seed: newShiftSeed(), overnightAircraft: startingAircraft, upgrades: {},
      placements: airportLayouts.newGamePlacements(), contracts: [], satisfactionHistory: []};
  }

  const savedOpening = loadOpening();
  const {shift: restoredShift, nextOpening: restoredNextOpening, ...opening} = savedOpening ?? newGameOpening();
  let currentOpening = opening;
  let purchasedUpgrades = opening.upgrades;
  // Passengers and bags in a saved shift may already be walking routes through the original A03 layout.
  const {currentGateLayoutRevision} = airportLayouts;
  let gateLayoutRevision = purchasedUpgrades.gate && restoredShift ? restoredShift.layoutRevision : currentGateLayoutRevision;
  // Bags already in transit keep the belt geometry used by their saved routes until the shift ends.
  let legacySortingBelt = restoredShift?.legacySortingBelt ?? false;
  let airport = createAirport(airportLayouts.withUpgrades(purchasedUpgrades, {gateLayoutRevision, placements: opening.placements}),
    {legacySortingBelt});
  let passengerFlow = createPassengerFlow(airport);
  let baggage = createBaggage(airport, baggageCreditGraceMinutes * secondsPerMinute);
  let gates = airport.gates;
  const {floor} = airport;
  const holdingPosition = {...airport.holdingPosition};
  let state = restoredShift?.state ?? createShift(opening.day, opening.overnightAircraft, opening.cash, opening.seed, opening.contracts);
  let nextOpening = restoredNextOpening ?? null;
  let openingSaved = Boolean(nextOpening);
  let lastAutosave = state.playTime;
  let saveWarning = false;
  let resettingProgress = false;
  let mapAction = null;
  const statusText = {
    scheduled: "Expected",
    parked: "At gate", deplaning: "Deplaning", boarding: "Boarding", closing: "Boarding closed", ready: "Ready", holding: "Holding",
    reserved: "Gate reserved", inbound: "Taxiing in", outbound: "Departing", overnight: "Parked overnight"
  };
  let flow = passengerFlow.create(restoredShift?.flow);
  let completedCheckpoint;
  let occupancy = passengerFlow.snapshot(state.flights, flow);
  let occupancyDirty = false;
  if (nextOpening && nextOpening.satisfactionHistory.length === 0) {
    nextOpening = {...nextOpening, satisfactionHistory: [closingSatisfaction()]};
  }

  function saveShift() {
    lastAutosave = state.playTime;
    if (resettingProgress || shiftComplete()) return;
    const saved = saveOpening(currentOpening, {state, flow});
    if (!saved && !saveWarning) announce("Progress could not be saved. Check browser storage and keep this tab open.");
    saveWarning = !saved;
  }

  let renderer, scene;
  let planes, counterMarkers;
  try {
    renderer = world.createRenderer($("#scene"));
    scene = airport.scene();
    planes = airlines.map(airline => airport.aircraft(airline.symbol));
    counterMarkers = buildCounterMarkers();
  } catch (error) {
    console.error(error);
    $("#map-error").hidden = false;
  }

  function buildCounterMarkers() {
    const {checkIn, security} = airport.terminalPaths;
    return {checkIn: queueEntranceMarkers(checkIn), security: queueEntranceMarkers(security)};
  }

  function queueEntranceMarkers({width, front}) {
    const {queueRows, queueSpacing} = airport.terminalPaths;
    const z = front + (queueRows - 1) * queueSpacing + .48;
    const y = floor + .035;
    const paint = "#f9f2e1";
    const pad = color => new world.Mesh().rect(0, y, z, width - .12, 1.25, color);
    const open = pad("#377e57")
      .line([0, z + .39], [0, z - .37], .2, y + .003, paint)
      .path([[-.62, z + .08], [0, z - .37], [.62, z + .08]], .2, y + .003, paint);
    const closing = pad("#a4722f").rect(0, y + .003, z, 1.32, .24, paint);
    const closed = pad("#8c4a46")
      .box(0, floor + .46, z, width, .30, .19, "#c35f54")
      .box(-width / 2, floor, z, .14, .79, .19, "#536b6c")
      .box(width / 2, floor, z, .14, .79, .19, "#536b6c");
    for (const fraction of [-.36, -.12, .12, .36]) {
      closed.box(width * fraction, floor + .46, z, width * .10, .30, .20, paint);
    }
    return {open, closing, closed};
  }

  function createLabel(text, x, y, z, section) {
    const staffing = Object.hasOwn(staffingRates, section);
    const claim = section === "baggageClaim";
    const shortcut = staffing || claim;
    const label = document.createElement(shortcut ? "button" : "span");
    label.className = "map-note";
    let content = label;
    if (shortcut) {
      label.type = "button";
      label.classList.add("map-shortcut");
      content = document.createElement("span");
      content.className = "map-chip";
      label.append(content);
    }
    content.textContent = text;
    const count = section ? addMapCount(content) : null;
    if (staffing) {
      label.dataset.staffingType = section;
      label.setAttribute("aria-controls", "staffing-" + section);
      label.title = "Open " + text.toLowerCase() + " staffing controls";
      label.addEventListener("click", () => revealStaffing(section));
    }
    if (claim) {
      const name = document.createElement("span");
      name.className = "claim-map-name";
      name.textContent = text;
      const shortName = document.createElement("span");
      shortName.className = "claim-map-short-name";
      shortName.textContent = "BAGS";
      content.replaceChildren(name, shortName, count);
      label.setAttribute("aria-controls", "baggage-claim");
      label.addEventListener("click", () => revealBaggageClaim(true));
    }
    $("#map-labels").append(label);
    return {element: label, x, y, z, count, section, decorative: !shortcut};
  }
  function addMapCount(label) {
    const count = document.createElement("span");
    count.className = "map-count";
    label.append(count);
    return count;
  }
  function makeMapPin({desk, name}, gate) {
    const button = document.createElement("button");
    button.className = "map-gate";
    button.type = "button";
    button.innerHTML = '<span class="map-chip"><i aria-hidden="true"></i><span><span class="map-gate-info">' + name +
      '</span><span class="map-late-time" hidden></span></span></span>';
    const count = addMapCount(button.querySelector(".map-gate-info"));
    const late = button.querySelector(".map-late-time");
    button.addEventListener("click", () => {
      const flight = flightAtGate(gate);
      const arrivals = state.flights.filter(item => item.stage === "holding");
      const arrival = arrivals.find(item => item.id === state.selected) || arrivals[0];
      selectFromMap(flight?.id || arrival?.id || "gate-" + gate, flight ? null : gate);
    });
    if (renderer) $("#map-labels").append(button);
    return {element: button, x: desk.x, y: 3.15, z: desk.z, count, late};
  }
  let mapPins = gates.map(makeMapPin);
  function buildMapSigns() {
    if (!renderer) return [];
    const {entrance, airsideExit, restroomLabel, sharedSeats, security, checkIn} = airport.terminalPaths;
    const entryLabel = airportLayouts.accessDoorPoint(entrance, 0, 3.25);
    const exitLabel = airportLayouts.accessDoorPoint(airsideExit, 0, 3.45);
    const runwayLabel = airport.airfieldPose(airport.runwayX - 22, airport.runwayZ - 9.4, 0);
    return [
      createLabel("ENTRANCE", entryLabel.x, 1.1, entryLabel.z, "entrance"),
      createLabel("ARRIVALS EXIT", exitLabel.x, 1.2, exitLabel.z),
      createLabel("BAGGAGE CLAIM", ...airport.baggageClaim.label, "baggageClaim"),
      ...(airport.terminalPaths.cafeLabel ? [{...createLabel("CAFÉ", ...airport.terminalPaths.cafeLabel, "cafe"), venueId: "cafe"}] : []),
      ...airport.terminalPaths.restaurantLabels.map(({id, x, z, label}) => ({
        ...createLabel(label.toUpperCase(), x, 2.3, z, "cafe"), venueId: id
      })),
      ...(sharedSeats.length ? [createLabel("SHARED SEATS", sharedSeats[0].position[0], 1, sharedSeats[0].position[2], "sharedSeats")] : []),
      ...(restroomLabel ? [createLabel("TOILETS", ...restroomLabel)] : []),
      createLabel("SECURITY", bankCenter("security"), 2.75, bankCenter("security", "z"), "security"),
      createLabel("CHECK-IN", bankCenter("checkIn"), 4.6, bankCenter("checkIn", "deskZ"), "checkIn"),
      createLabel("DEPARTURES", 1.7, 1.65, 15.55, "concourse"),
      createLabel("RWY " + airport.runwayName, runwayLabel.x, .05, runwayLabel.z)
    ];
  }
  let mapSigns = buildMapSigns();
  function bankCenter(type, coordinate = "x") {
    const {banks} = airport.terminalPaths[type];
    return banks.reduce((sum, bank) => sum + bank[coordinate], 0) / banks.length;
  }
  const holdingPin = $("#map-holding");
  const holdingPinRoute = holdingPin.querySelector(".holding-route");
  const holdingPinSchedule = holdingPin.querySelector(".holding-time");
  const holdingPinTime = holdingPinSchedule.querySelector("time");
  const holdingPinLate = holdingPin.querySelector(".map-late-time");
  const holdingPinCount = holdingPin.querySelector(".holding-count");
  const holdingPinPosition = {element: holdingPin, x: holdingPosition.x, y: 6.4, z: holdingPosition.z};
  const holdingStatus = $("#arrival-holding-status");
  const holdingStatusCount = $("#holding-status-count");
  const holdingStatusDetail = $("#holding-status-detail");
  holdingPin.addEventListener("click", () => {
    const flight = flightAtHoldingPoint();
    if (flight) selectFromMap(flight.id);
  });
  holdingStatus.addEventListener("click", () => {
    const flight = state.flights.find(({id, stage}) => stage === "holding" && id === holdingStatus.dataset.flight);
    if (flight) selectFromMap(flight.id);
  });
  buildLoungeCounts();
  function buildLoungeCounts() {
    $("#lounge-counts").innerHTML = gates.map(({name}) => stat(name, 0)).join("");
  }

  function announce(message) {
    $("#event").textContent = message;
  }

  function select(id, gateFromMap = null) {
    mapAction = null;
    state.selected = id;
    state.gateFromMap = gateFromMap;
    state.view = "flights";
    state.terminalFocus = null;
    paint();
    requestDraw = true;
  }

  function showMobileView(view) {
    mapAction = null;
    game.dataset.mobileView = view;
    $("#show-map").setAttribute("aria-pressed", String(view === "map"));
    $("#show-operations").setAttribute("aria-pressed", String(view === "operations"));
    requestDraw = true;
  }

  function openOperationsFromMap(kind, target) {
    if (!mobileLayout.matches) return;
    showMobileView("operations");
    mapAction = {kind, target};
  }

  function returnToMapAfter(kind, target) {
    if (!mobileLayout.matches || mapAction?.kind !== kind || mapAction.target !== target) return;
    showMobileView("map");
    $("#show-map").focus({preventScroll: true});
  }

  function revealFlight(focus = true) {
    const entry = flightElements.get(state.selected);
    (entry?.card ?? flightDetail).scrollIntoView({block: "nearest"});
    if (mobileLayout.matches && entry) {
      const preferred = gateOptions[state.gateFromMap]?.button;
      const gateChoice = gatePicker.hidden ? null
        : preferred && !preferred.disabled ? preferred : gatePicker.querySelector("button:enabled");
      const action = gateChoice ?? flightDetail.querySelector(":is(#flight-action, #close-boarding):not([hidden]):enabled");
      if (action) {
        (gateChoice ? gatePicker : action).scrollIntoView({block: "nearest"});
        if (focus) action.focus({preventScroll: true});
        return;
      }
    }
    if (focus) (entry?.button ?? $("#stand-title")).focus({preventScroll: true});
  }

  function selectFromMap(id, stand = null) {
    if (shiftComplete()) return;
    select(id, stand);
    openOperationsFromMap("flight", id);
    revealFlight(mobileLayout.matches);
  }

  function notifyTab(view, terminalFocus = null) {
    mapAction = null;
    state.gateFromMap = null;
    if (state.view !== view || state.terminalFocus !== terminalFocus) $(".panel-body").scrollTop = 0;
    state.view = view;
    state.terminalFocus = terminalFocus;
    paint();
  }

  function revealStaffing(type) {
    notifyTab("terminal", type);
    openOperationsFromMap("staffing", type);
    $("#terminal-view").scrollIntoView({block: "start", inline: "nearest"});
    const panel = $("#staffing-" + type);
    const action = mobileLayout.matches ? panel.querySelector("button:enabled") : null;
    if (action) action.parentElement.scrollIntoView({block: "nearest"});
    (action ?? panel.querySelector("h3")).focus({preventScroll: true});
  }

  function revealBaggageClaim(fromMap = false) {
    notifyTab("terminal", "claim");
    if (fromMap) openOperationsFromMap("claim");
    else if (mobileLayout.matches) showMobileView("operations");
    $("#baggage-claim").scrollIntoView({block: "start", inline: "nearest"});
    const choice = mobileLayout.matches ? $("#claim-flights button:enabled") : null;
    if (choice) choice.parentElement.scrollIntoView({block: "nearest"});
    (choice ?? $("#baggage-claim-title")).focus({preventScroll: true});
  }

  function flightAtGate(gate) {
    return state.flights.find(flight => {
      if (flight.gate !== gate) return false;
      if (flight.stage !== "outbound") return true;
      const movement = state.movements.get(flight);
      return movementElapsed(movement) < movement.pushbackEnd;
    });
  }

  function isArriving({stage}) {
    return stage === "scheduled" || stage === "holding" || stage === "reserved" || stage === "inbound";
  }

  function isOvernightArrival({takeoffAt}) {
    return takeoffAt === null;
  }

  function parkedAircraft() {
    return state.flights.filter(flight => flight.gate !== null && !isArriving(flight) && flight.stage !== "outbound")
      .map(({gate, aircraft}) => ({gate, gateId: gates[gate].name, aircraft})).sort((a, b) => a.gate - b.gate);
  }

  function holdingFlights() {
    return state.flights.filter(({stage}) => stage === "holding" || stage === "reserved");
  }

  function flightAtHoldingPoint(waiting = holdingFlights()) {
    if (!waiting.length) return null;
    for (const movement of state.movements.values()) {
      if (movement.flight.stage !== "inbound") continue;
      const {x, z} = positionAlongPath(movement);
      if (Math.hypot(x - holdingPosition.x, z - holdingPosition.z) < taxiSeparation) return null;
    }
    return waiting.find(flight => flight.id === state.selected) || waiting[0];
  }

  function movementElapsed({start, duration}) {
    return Math.min(duration, state.now - start);
  }

  function departureOnRunway(flight) {
    const movement = state.movements.get(flight);
    return movement && movementElapsed(movement) >= movement.runwayEntry;
  }

  function flightsResolved(shift) {
    return shift.results.length === shift.departureCount &&
      (shift.closedAtCurfew || shift.flights.every(flight => !isOvernightArrival(flight) || flight.stage === "overnight"));
  }

  function readyToFinishShift(shift) {
    return flightsResolved(shift) && shift.luggage.claims.length === 0;
  }

  function shiftComplete() {
    return nextOpening !== null;
  }

  function availableGate() {
    return gates.findIndex((_, index) => !flightAtGate(index));
  }

  function selectedGate() {
    const flight = state.flights.find(item => item.id === state.selected);
    if (flight?.stage === "outbound" && flightAtGate(flight.gate) !== flight) return -1;
    if (flight?.gate != null) return flight.gate;
    const {gateFromMap} = state;
    if (flight?.stage === "holding" && gateFromMap !== null && !flightAtGate(gateFromMap)) return gateFromMap;
    return state.selected?.startsWith("gate-") ? Number(state.selected.slice(5)) : -1;
  }

  const flightElements = new Map();
  const flightDetail = $("#flight-detail");
  const detailContent = $("#detail-content");
  const delayNotice = $("#departure-delay-notice");
  const gatePicker = $("#gate-picker");
  const gatePickerLegend = gatePicker.querySelector("legend");

  let gateOptions = buildGateOptions();
  function buildGateOptions() {
    const list = $("#gate-options");
    list.replaceChildren();
    return gates.map(makeGateOption);
  }
  function makeGateOption({name}, index) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "gate-choice";
    button.innerHTML = "<small></small><strong></strong>";
    button.querySelector("strong").textContent = name;
    button.addEventListener("click", () => assignGate(index));
    $("#gate-options").append(button);
    return {button, name, label: button.querySelector("small")};
  }

  function paintGatePicker(flight, gate) {
    gatePicker.hidden = flight?.stage !== "holding";
    if (gatePicker.hidden) return;
    const title = gate < 0 ? "Assign a gate" : "Gate " + gates[gate].name + " selected on map";
    if (gatePickerLegend.textContent !== title) gatePickerLegend.textContent = title;
    gateOptions.forEach(({button, name, label}, index) => {
      const occupant = flightAtGate(index);
      button.disabled = Boolean(occupant);
      button.toggleAttribute("data-map-selected", gate === index);
      const status = !occupant ? "Assign"
        : occupant.stage === "reserved" || occupant.stage === "inbound" ? "Reserved" : "Occupied";
      label.textContent = status;
      button.setAttribute("aria-label", occupant ? name + " " + status : "Assign " + name);
    });
  }

  function clockMinutes(seconds) {
    return startMinutes + Math.floor(seconds / secondsPerMinute + 1e-9);
  }

  function operatingDay(minutes = clockMinutes(state.now)) {
    return state.day + Math.floor(minutes / 1440);
  }

  function formatDay(day) {
    return "Day " + String(day).padStart(2, "0");
  }

  function formatTime(minutes) {
    return [Math.floor(minutes / 60) % 24, minutes % 60].map(num => String(num).padStart(2, "0")).join(":");
  }

  function paintBoardingTime(container, flight) {
    container.hidden = flight?.stage !== "parked";
    if (container.hidden) return;
    const time = container.querySelector("time");
    time.dateTime = formatTime(clockMinutes(flight.boardingAt));
    time.textContent = time.dateTime;
    const open = boardingOpen(flight);
    container.toggleAttribute("data-open", open);
    container.querySelector(".boarding-label").textContent = open ? "Boarding open" : "Boarding time";
  }

  function boardingOpen(flight) {
    return flight.stage === "parked" && state.now >= flight.boardingAt;
  }

  function takeoffSchedule(flight) {
    if (!flight || isOvernightArrival(flight)) return null;
    const movement = state.movements.get(flight);
    if (movement && movementElapsed(movement) >= movement.liftoff) return null;

    const scheduledMinute = clockMinutes(flight.takeoffAt);
    const remaining = scheduledMinute - clockMinutes(state.now);
    const time = formatTime(scheduledMinute);
    if (remaining < 0) return {time, urgency: "late", lateMinutes: -remaining, message: -remaining + " min late"};
    if (remaining === 0) return {time, urgency: "due", message: "Due now"};
    if (remaining <= takeoffWarningMinutes) return {time, urgency: "due", message: remaining + " min to go"};
    return {time, urgency: "", message: ""};
  }

  function paintTakeoffTime(container, alert, flight, card) {
    const schedule = takeoffSchedule(flight);
    container.hidden = !schedule;
    alert.hidden = !schedule?.message;
    card.dataset.takeoff = schedule?.urgency || "";
    if (!schedule) return;
    const time = container.querySelector("time");
    time.dateTime = schedule.time;
    time.textContent = schedule.time;
    alert.textContent = schedule.message;
  }

  function paintMapDelay(button, label, schedule) {
    const message = schedule?.urgency === "late" ? schedule.message : "";
    button.dataset.takeoff = message ? "late" : "";
    label.hidden = !message;
    if (label.textContent !== message) label.textContent = message;
    return message ? ", " + message : "";
  }

  function flightStatus(flight) {
    if (flight === state.nextDeparture) return "Takeoff queued";
    if (flight.stage === "outbound" && departureOnRunway(flight)) return "Taking off";
    return statusText[flight.stage];
  }

  function scheduleTime(seconds) {
    const time = formatTime(clockMinutes(seconds));
    return '<time datetime="' + time + '">' + time + '</time>';
  }

  function buildScheduleRows() {
    const {timetable} = state;
    const rows = timetable.map(({id, airline, destination, arrivalAt, boardingAt, takeoffAt}) => {
      const row = document.createElement("tr");
      const arrival = arrivalAt === null ? '<span class="schedule-initial">Overnight</span>' : scheduleTime(arrivalAt);
      const name = takeoffAt === null ? "From " + destination : destination;
      const boarding = boardingAt === null ? "—" : scheduleTime(boardingAt);
      const takeoff = takeoffAt === null ? '<span class="schedule-initial">Overnight</span>' : scheduleTime(takeoffAt);
      row.innerHTML = '<th scope="row"><button type="button" class="schedule-flight">' + name +
        '</button><span class="schedule-destination" hidden>' + name + '</span><span class="schedule-id">' +
        id + '<span class="schedule-gate"></span></span><span class="schedule-airline"></span></th><td>' + arrival + '</td><td>' + boarding +
        '</td><td>' + takeoff + '<span class="schedule-status"></span></td>';
      const button = row.querySelector("button");
      row.querySelector(".schedule-airline").textContent = airlines[airline].name;
      button.setAttribute("aria-label", "Open " + name + " " + id + " on flight board");
      button.addEventListener("click", () => {
        const flight = state.flights.find(item => item.id === id);
        if (!flight) return;
        if (flight.stage === "scheduled") $("#upcoming").open = true;
        select(id);
        revealFlight();
      });
      return {id, row, button, destinationLabel: row.querySelector(".schedule-destination"),
        gateLabel: row.querySelector(".schedule-gate"), status: row.querySelector(".schedule-status")};
    });
    $("#schedule-rows").replaceChildren(...rows.map(({row}) => row));
    $("#schedule-hours").textContent = "Curfew " + formatTime(curfewMinutes);
    return rows;
  }

  let scheduleRows = buildScheduleRows();

  function paintSchedule() {
    const active = new Map(state.flights.map(flight => [flight.id, flight]));
    const results = new Map(state.results.map(result => [result.id, result]));
    for (const {id, row, button, destinationLabel, gateLabel, status} of scheduleRows) {
      const result = results.get(id);
      const flight = result ? null : active.get(id);
      const cancelled = result?.takeoff === null;
      const gate = flight && gates[flight.gate];
      button.hidden = !flight;
      destinationLabel.hidden = Boolean(flight);
      gateLabel.textContent = gate ? " · " + gate.name : "";
      row.dataset.stage = flight?.stage ?? (cancelled ? "cancelled" : "departed");
      row.dataset.late = result && result.takeoff > result.due ? "true" : "false";
      const unparked = state.closedAtCurfew && flight && isOvernightArrival(flight) && isArriving(flight);
      status.textContent = unparked ? "Unparked at curfew" : cancelled ? "Cancelled at curfew"
        : result ? "Left " + formatTime(result.takeoff) : flightStatus(flight);
      status.hidden = flight?.stage === "scheduled" && !unparked;
    }
  }

  function paintFlightProgress(progress, flight) {
    if (isOvernightArrival(flight)) {
      progress.hidden = true;
      return;
    }
    const {entrance, checkIn, security, gate, gateQueue, boarded, boarding, missed, outside} = occupancy.byFlight.get(flight.id);
    const turnaround = isArriving(flight) || flight.stage === "deplaning";
    progress.hidden = flight.stage === "scheduled" && outside === flight.passengers;
    progress.querySelector(".flight-progress-caption").hidden = !turnaround;
    progress.querySelector(".flight-load b").textContent = turnaround ? flight.passengers : boarded + " / " + flight.passengers;
    progress.querySelector(".flight-load-unit").textContent = turnaround ? "passengers" : "boarded";
    progress.querySelector(".flight-progress-track").hidden = turnaround;
    progress.querySelector(".flight-progress-track span").style.width = boarded / flight.passengers * 100 + "%";
    const stages = [[entrance, "waiting at entrance"], [checkIn, "at check-in"], [security, "at security"], [gate + gateQueue, "at gate"],
      [boarding, "walking to aircraft"], [outside, "yet to arrive"], [missed, "empty seats"]];
    const lateWaiting = notifiedLatePassengers(flight);
    const late = lateWaiting ? '<span class="flight-late-passengers">' + latePassengerLabel(lateWaiting) + '</span>' : '';
    progress.querySelector(".flight-stages").innerHTML = stages.filter(([count]) => count > 0)
      .map(([count, label]) => '<span><b>' + count + '</b> ' + label + '</span>').join("") + late;
  }

  function notifiedLatePassengers(flight) {
    if (flight.stage !== "boarding") return 0;
    const {regularUnboarded, lateOutside, lateAtEntrance, lateInTerminal} = occupancy.byFlight.get(flight.id);
    if (regularUnboarded) return 0;
    const taxiToLiftoff = outboundRoutes[flight.gate]?.liftoff ?? 0;
    const notice = Math.max(lateNoticeMinutes * secondsPerMinute, taxiToLiftoff + 4 * secondsPerMinute);
    if (state.now < flight.takeoffAt - notice) return 0;
    return lateOutside + lateAtEntrance + lateInTerminal;
  }

  function latePassengerLabel(count) {
    return count + (count === 1 ? " late passenger" : " late passengers");
  }

  function paintFlightAlert(id, flight, message, additional) {
    const alert = $(id);
    alert.hidden = !flight;
    if (!flight) {
      delete alert.dataset.flight;
      return false;
    }
    const label = additional ? message + " · +" + additional + (additional === 1 ? " flight" : " flights") : message;
    if (alert.textContent !== label) alert.textContent = label;
    const changed = alert.dataset.flight !== flight.id;
    alert.dataset.flight = flight.id;
    return changed;
  }

  function reminderActive(flight, field) {
    const started = flight[field] ??= state.playTime;
    return state.playTime - started < flightReminderSeconds;
  }

  function paintLateAlert(complete) {
    const flights = complete ? [] : state.flights.filter(notifiedLatePassengers);
    const flight = flights.at(-1);
    const message = flight && flight.id + " · " + latePassengerLabel(notifiedLatePassengers(flight));
    if (paintFlightAlert("#late-flight-alert", flight, message, flights.length - 1)) {
      announce(message + ". Open the flight to review boarding.");
    }
  }

  function paintBoardingAlert(complete) {
    const flights = complete ? [] : state.flights.filter(flight =>
      boardingOpen(flight) && reminderActive(flight, "boardingReminderAt"));
    const flight = flights[0];
    const label = flight && "Boarding open · " + flight.id + " · " + gates[flight.gate].name;
    if (paintFlightAlert("#boarding-open-alert", flight, label, flights.length - 1)) {
      announce(flight.id + " can start boarding at " + gates[flight.gate].name + ".");
    }
  }

  function paintArrivalAlert(complete) {
    const arrivals = complete ? [] : state.flights.filter(flight => flight.stage === "holding")
      .sort((a, b) => a.arrivalAt - b.arrivalAt);
    const gatesFull = arrivals.length > 0 && availableGate() < 0;
    const actionable = gatesFull ? [] : arrivals.filter(flight =>
      flight.waitedForGate && reminderActive(flight, "gateReminderAt"));
    const next = arrivals[0];
    holdingStatus.hidden = !next;
    holdingStatus.toggleAttribute("data-gates-full", gatesFull);
    if (next) {
      const count = arrivals.length + (arrivals.length === 1 ? " arrival holding" : " arrivals holding");
      const detail = next.id + (gatesFull ? " · Gates full" : " · Gate available");
      if (holdingStatusCount.textContent !== count) holdingStatusCount.textContent = count;
      if (holdingStatusDetail.textContent !== detail) holdingStatusDetail.textContent = detail;
      holdingStatus.dataset.flight = next.id;
    } else {
      delete holdingStatus.dataset.flight;
    }
    const flight = actionable[0];
    paintFlightAlert("#arrival-alert", flight, flight && flight.id + " · Choose a gate", actionable.length - 1);
  }

  function onTimePushbackAt(flight) {
    return flight.takeoffAt - outboundRoutes[flight.gate].liftoff;
  }

  function pushbackMinutesRemaining(flight) {
    return Math.ceil((onTimePushbackAt(flight) - state.now) / secondsPerMinute - 1e-9);
  }

  function paintDepartureAlert(complete) {
    const warningHorizon = state.now + pushbackWarningMinutes * secondsPerMinute;
    const flights = complete || state.nextDeparture ? [] : state.flights.filter(flight =>
      flight.stage === "ready" && onTimePushbackAt(flight) <= warningHorizon && fitsCurfew(outboundMovement(flight)) &&
      (pushbackMinutesRemaining(flight) >= 0 || reminderActive(flight, "overdueReminderAt")))
      .sort((a, b) => onTimePushbackAt(a) - onTimePushbackAt(b));
    const flight = flights[0];
    let label;
    if (flight) {
      const minutes = pushbackMinutesRemaining(flight);
      const timing = minutes > 0 ? minutes + " min to leave the gate"
        : minutes === 0 ? "Leave the gate now" : "Late leaving the gate";
      label = timing + " · " + flight.id;
    }
    paintFlightAlert("#departure-alert", flight, label, flights.length - 1);
  }

  function paintFlights() {
    const flightList = $("#flight-list");
    const upcomingList = $("#upcoming-list");
    const upcoming = state.flights.filter(flight => flight.stage === "scheduled").sort((a, b) => a.arrivalAt - b.arrivalAt);
    $("#upcoming").hidden = upcoming.length === 0;
    $("#upcoming-count").textContent = upcoming.length;
    $("#upcoming-next").textContent = upcoming.length ? "Next at " + formatTime(clockMinutes(upcoming[0].arrivalAt)) : "";
    const active = new Set(state.flights.map(flight => flight.id));
    for (const [id, {card, progress}] of flightElements) {
      if (!active.has(id)) {
        if (flightDetail.parentNode === card) $("#flight-view").append(flightDetail);
        progress.remove();
        card.remove();
        flightElements.delete(id);
      }
    }
    for (const flight of [...state.flights.filter(flight => flight.stage !== "scheduled"), ...upcoming]) {
      let entry = flightElements.get(flight.id);
      if (!entry) {
        const card = document.createElement("div");
        card.className = "flight-card";
        const button = document.createElement("button");
        button.type = "button";
        button.className = "flight";
        button.style.setProperty("--livery", airlines[flight.airline].ui);
        button.innerHTML = '<span class="airline-mark">' + planeIcon + '</span>' +
          '<span class="flight-name"><strong></strong><small></small>' +
          '<span class="flight-arrival" hidden>Aircraft due <time></time></span>' +
          '<span class="flight-takeoff" hidden>Takeoff <time></time></span></span>' +
          '<span class="flight-state">' +
          '<span class="flight-status"></span>' +
          '<span class="flight-boarding" hidden><span class="boarding-label"></span><time></time></span>' +
          '<span class="takeoff-alert" hidden></span></span>' +
          '<span class="flight-chevron" aria-hidden="true"></span>' +
          '<span class="flight-progress"><span class="flight-load"><strong class="flight-progress-caption" hidden>Next departure</strong>' +
          '<span><b></b> <span class="flight-load-unit"></span></span>' +
          '<span class="flight-progress-track" aria-hidden="true"><span></span></span></span>' +
          '<span class="flight-stages"></span></span>';
        button.addEventListener("click", () => {
          const expanded = state.selected === flight.id;
          select(expanded ? null : flight.id);
          if (!expanded && mobileLayout.matches) revealFlight(false);
        });
        card.append(button);
        entry = {card, button, progress: button.querySelector(".flight-progress")};
        flightElements.set(flight.id, entry);
      }
      const {card, button, progress} = entry;
      const expected = flight.stage === "scheduled";
      const list = expected ? upcomingList : flightList;
      if (card.parentNode !== list) list.append(card);
      const expanded = flight.id === state.selected;
      card.classList.toggle("expanded", expanded);
      // Keep live passenger rows below the controls while this card is expanded.
      if (expanded && progress.parentNode !== flightDetail) detailContent.before(progress);
      if (!expanded && progress.parentNode !== button) button.append(progress);
      button.setAttribute("aria-expanded", String(expanded));
      if (expanded) button.setAttribute("aria-controls", flightDetail.id);
      else button.removeAttribute("aria-controls");
      const arriving = isArriving(flight);
      const gate = gates[flight.gate];
      button.querySelector("strong").textContent = isOvernightArrival(flight) ? "From " + flight.destination
        : arriving ? "To " + flight.destination : flight.destination;
      button.querySelector("small").textContent = gate ? flight.id + " · " + gate.name : flight.id;
      paintArrivalTime(button.querySelector(".flight-arrival"), flight);
      const badge = button.querySelector(".flight-status");
      const boarding = button.querySelector(".flight-boarding");
      paintBoardingTime(boarding, flight);
      paintTakeoffTime(button.querySelector(".flight-takeoff"), button.querySelector(".takeoff-alert"), flight, button);
      badge.hidden = !boarding.hidden;
      badge.dataset.stage = flight === state.nextDeparture ? "queued" : flight.stage;
      badge.textContent = flightStatus(flight);
      paintFlightProgress(progress, flight);
    }
    $("#flight-view").querySelector(".empty-board").hidden = shiftComplete() || upcoming.length !== state.flights.length;
    const occupied = gates.filter((_, index) => flightAtGate(index)).length;
    $("#gate-count").textContent = occupied + " / " + gates.length + " gates in use";
    const moving = [...state.movements.keys()];
    const onRunway = moving.find(departureOnRunway);
    $("#airfield-label").textContent = onRunway || !moving.length ? "Runway 09 / 27" : "Taxiway";
    $("#airfield-status").textContent = onRunway ? onRunway.id + " taking off"
      : moving.length > 1 ? moving.length + " aircraft taxiing"
      : moving.length ? moving[0].id + (moving[0].stage === "inbound" ? " taxiing in" : " taxiing out") : "Available";
    const {nextDeparture} = state;
    $("#next-slot").textContent = nextDeparture?.id ?? "Open";
    $("#next-slot").classList.toggle("reserved-slot", Boolean(nextDeparture));
  }

  function paintArrivalTime(container, flight) {
    container.hidden = flight?.stage !== "scheduled";
    if (!container.hidden) {
      const time = container.querySelector("time");
      time.dateTime = formatTime(clockMinutes(flight.arrivalAt));
      time.textContent = time.dateTime;
    }
  }

  function stat(label, value) {
    return '<div class="detail-stat"><span>' + label + '</span><b>' + value + '</b></div>';
  }

  function departureFine(lateMinutes) {
    const standardMinutes = Math.max(0, Math.min(lateMinutes, severeDelayMinutes) - departureGraceMinutes);
    const severeMinutes = Math.max(0, lateMinutes - severeDelayMinutes);
    return standardMinutes * finePerLateMinute + severeMinutes * finePerSevereLateMinute;
  }

  function paintDetail() {
    const flight = state.flights.find(item => item.id === state.selected);
    const gate = selectedGate();
    const action = $("#flight-action");
    const close = $("#close-boarding");
    const upgrade = $("#flight-upgrade");
    const lateNotice = $("#late-passengers");
    const host = flightElements.get(flight?.id)?.card ?? $("#flight-view");
    if (flightDetail.parentNode !== host) host.append(flightDetail);
    paintGatePicker(flight, gate);
    close.hidden = upgrade.hidden = lateNotice.hidden = delayNotice.hidden = true;
    flightDetail.hidden = !flight && gate < 0;
    if (flightDetail.hidden) return;
    $("#stand-heading").hidden = Boolean(flight);
    $("#flight-airline").hidden = !flight;
    action.hidden = !flight || ["holding", "boarding", "deplaning", "scheduled", "overnight"].includes(flight.stage);
    if (!flight) {
      $("#stand-name").textContent = "Gate " + gates[gate].name;
      $("#detail-content").innerHTML = '<p class="detail-copy">This gate can receive the next arrival.</p>';
      return;
    }
    const {stage, passengers, id} = flight;
    $("#flight-airline").textContent = airlines[flight.airline].name;
    const counts = occupancy.byFlight.get(id);
    const arriving = isArriving(flight);
    if (stage === "scheduled" || stage === "holding") {
      $("#detail-content").innerHTML = stage === "holding" ? '<p class="detail-copy">Aircraft holding for a gate.</p>' : "";
    } else if (stage === "reserved") {
      $("#detail-content").innerHTML = '<p class="detail-copy">Gate ' + gates[flight.gate].name +
        ' is reserved. Taxi-in starts when the taxiway clears.</p>';
    } else if (stage === "inbound") {
      $("#detail-content").innerHTML = '<p class="detail-copy">Taxiing to gate ' + gates[flight.gate].name + '.</p>';
    } else if (stage === "deplaning") {
      const {remaining, onBridge} = flight.deplaning;
      const carousel = airport.baggageClaim.carousels.find(({id}) => id === flight.carousel);
      $("#detail-content").innerHTML = '<h3 class="flight-passenger-heading">Arriving passengers</h3><div class="flow-stats">' +
        stat("Still aboard", remaining) + stat("On jet bridge", onBridge) +
        stat("Baggage claim", carousel ? "Carousel " + carousel.number : "Awaiting carousel") + '</div>';
    } else if (stage === "overnight") {
      $("#detail-content").innerHTML = '<p class="detail-copy">Stays at ' + gates[flight.gate].name + ' for tomorrow’s departures.</p>';
    } else if (stage === "outbound") {
      $("#detail-content").innerHTML = departureOnRunway(flight)
        ? '<p class="detail-copy">Taking off from runway 09.</p>'
        : '<p class="detail-copy">Aircraft cleared for runway 09.</p>';
    } else {
      const {outside, entrance, boarded, boarding, gateQueue, gate: lounge, missed, checkIn, security} = counts;
      const elsewhere = passengers - outside - entrance - missed - boarded - lounge - gateQueue - boarding - checkIn - security;
      $("#detail-content").innerHTML = '<div class="flow-stats">' + (entrance ? stat("Waiting at entrance", entrance) : "") +
        (checkIn ? stat("At check-in", checkIn) : "") +
        (security ? stat("At security", security) : "") + stat("In lounge", lounge) +
        stat("In boarding line", gateQueue) + stat("Walking to aircraft", boarding) +
        (elsewhere ? stat("Elsewhere in terminal", elsewhere) : "") +
        (outside ? stat("Yet to arrive", outside) : "") + (missed ? stat("Empty seats", missed) : "") + '</div>';
    }
    if (arriving && !isOvernightArrival(flight)) {
      $("#detail-content").insertAdjacentHTML("beforeend", '<div class="flow-stats">' +
        stat("Passengers past entrance", (passengers - counts.outside - counts.entrance) + " / " + passengers) +
        (counts.entrance ? stat("Waiting at entrance", counts.entrance) : "") + '</div>');
    }
    const {lateOutside, lateAtEntrance, lateInTerminal} = counts;
    const lateWaiting = notifiedLatePassengers(flight);
    const schedule = takeoffSchedule(flight);
    delayNotice.hidden = !lateWaiting && !schedule?.urgency;
    if (!delayNotice.hidden) {
      const lateMinutes = schedule?.lateMinutes ?? 0;
      const fine = departureFine(lateMinutes);
      const rate = currency.format(lateMinutes >= severeDelayMinutes ? finePerSevereLateMinute : finePerLateMinute) + "/min";
      delayNotice.textContent = "Late fine · " + (fine ? currency.format(fine) + " so far (+" + rate + ")"
        : rate + " after " + departureGraceMinutes + " min late");
    }
    if (lateWaiting) {
      lateNotice.hidden = false;
      lateNotice.innerHTML = (lateOutside ? stat("Late passengers yet to arrive", lateOutside) : "") +
        (lateAtEntrance ? stat("Late passengers waiting at entrance", lateAtEntrance) : "") +
        (lateInTerminal ? stat("Late passengers in terminal", lateInTerminal) : "");
    }
    const waiting = passengers - counts.boarded - counts.boarding - counts.missed;
    const nextDeparture = state.nextDeparture;
    const beforeBoarding = stage === "parked" && !boardingOpen(flight);
    const departure = stage === "ready" ? outboundMovement(flight) : null;
    const pastLastCall = departure && !fitsCurfew(departure);
    const readyAction = pastLastCall ? "Too late for curfew"
      : flight === nextDeparture ? "Release next takeoff slot"
      : nextDeparture ? "Take " + nextDeparture.id + "’s runway slot"
      : departure && !canStartTaxi(departure) ? "Reserve next takeoff slot"
      : "Clear for departure";
    const labels = {
      parked: beforeBoarding ? "Boarding opens at " + formatTime(clockMinutes(flight.boardingAt)) : "Start boarding",
      closing: "Finishing boarding",
      ready: readyAction,
      reserved: "Waiting for taxi clearance",
      inbound: "Taxiing to gate", outbound: "Departure in progress"
    };
    action.textContent = labels[stage] ?? "";
    action.disabled = beforeBoarding || pastLastCall || (stage !== "parked" && stage !== "ready");
    close.hidden = stage !== "boarding" || waiting === 0;
    if (!close.hidden) {
      close.textContent = "Close boarding · " + waiting + (waiting === 1 ? " empty seat" : " empty seats");
      const credits = flightPassengerCredits(flight, state.now, ({zone}) => zone !== "boarded" && zone !== "boarding");
      if (credits) $("#detail-content").insertAdjacentHTML("beforeend", '<div class="flow-stats">' +
        stat("Credits if boarding closes now", currency.format(credits)) + '</div>');
    }
    upgrade.hidden = counts.security === 0 || flow.security.every(bank => bank.status === "open");
    if (!upgrade.hidden) paintOpenStaffing(upgrade, "security", counterNames.security.toLowerCase());
  }

  function formatHourlyRate(perMinute) {
    return currency.format(perMinute * 60) + "/hr";
  }

  function paintOpenStaffing(button, type, unit) {
    const action = passengerFlow.nextCounterToOpen(flow, type)?.status === "closing" ? "Reopen" : "Open";
    if (button.dataset.action === action) return;
    button.dataset.action = action;
    button.innerHTML = action + " " + unit + (action === "Open"
      ? ' <span class="staffing-action-rate">+' + formatHourlyRate(staffingRates[type]) + "</span>" : "");
  }

  function paintStaffing(type) {
    const panel = $("#staffing-" + type);
    panel.hidden = state.terminalFocus !== null && state.terminalFocus !== type;
    const banks = flow[type];
    const indicators = panel.querySelector(".staffing-lanes").children;
    banks.forEach((bank, index) => {
      const indicator = indicators[index];
      if (indicator.dataset.status === bank.status) return;
      indicator.dataset.status = bank.status;
      indicator.querySelector("strong").textContent = counterStatus[bank.status];
    });
    const open = banks.filter(bank => bank.status === "open").length;
    const closing = banks.filter(bank => bank.status === "closing").length;
    panel.querySelector(".staffing-count").textContent = open + " / " + banks.length + " open" +
      (closing ? " · " + closing + " closing" : "");
    const openButton = panel.querySelector('[data-staffing="open"]');
    paintOpenStaffing(openButton, type, counterNames[type].toLowerCase());
    openButton.disabled = shiftComplete() || open === banks.length;
    panel.querySelector('[data-staffing="close"]').disabled = shiftComplete() || open === 1;
  }

  function activeStaffingRate(type) {
    const extraStaffed = flow[type].filter(bank => bank.status !== "closed").length - 1;
    return extraStaffed * staffingRates[type];
  }

  function staffingCost(type) {
    return Math.round(state.staffingCosts[type]);
  }

  function baseOperatingCost() {
    return Math.round(state.now * baseOperatingRate / secondsPerMinute);
  }

  function baggageServiceCredits() {
    return Math.round((state.luggage.claimStats.creditWaitSeconds ?? 0) / secondsPerMinute * baggageCreditPerPassengerMinute);
  }

  function flightPassengerCredits(flight, resolvedAt, missed = ({zone}) => zone !== "boarded") {
    const checkInCutoff = Math.max(0, flight.takeoffAt - latestPassengerArrival * secondsPerMinute);
    // Arrivals waiting outside a full terminal still have their original arrival time.
    const presentBy = Math.min(resolvedAt, checkInCutoff);
    return flight.manifest.filter(person => person.arrivalAt <= presentBy && missed(person)).length * missedPassengerCredit;
  }

  function passengerServiceCredits() {
    return state.results.reduce((total, flight) => total + (flight.passengerCredits ?? 0), 0);
  }

  function concessionReport() {
    return passengerFlow.concessionReport(flow, state.now, secondsPerMinute);
  }

  function treasuryBalance(concessions = concessionReport()) {
    return state.cash + concessions.sales - concessions.costs
      - baseOperatingCost() - staffingCost("checkIn") - staffingCost("security")
      - baggageServiceCredits() - passengerServiceCredits();
  }

  function paintBaggageClaim({carousels, waiting, canPrioritise, claimPriority}, complete) {
    $("#carousel-status").innerHTML = carousels.map(({number, flight}) =>
      stat("Carousel " + number, flight?.id ?? "Available")).join("");
    $("#claim-queue").hidden = waiting.length === 0;
    $("#claim-instruction").textContent = complete ? "Shift ended with baggage waiting for a carousel."
      : canPrioritise ? "Ready flights get the next free carousel. You can change who goes first."
        : "Flights get a carousel automatically when their bags are ready.";
    const options = waiting.map(({flight, bags, readyAt}, index) => {
      const ready = readyAt !== undefined;
      const prioritised = claimPriority === flight.id;
      const status = !ready ? "Sorting bags" : prioritised ? "Prioritised · next for carousel"
        : index === 0 ? "Next for carousel" : "Ready for carousel";
      const action = !complete && ready && (prioritised || (canPrioritise && index > 0))
        ? '<button type="button" class="secondary" data-claim-flight="' + flight.id + '" aria-label="' +
          (prioritised ? "Clear priority for " + flight.id : "Prioritise " + flight.id + " for the next carousel") + '">' +
          (prioritised ? "Clear priority" : "Prioritise next") + '</button>' : "";
      return '<div class="claim-flight"' + (prioritised ? ' data-priority=""' : "") + '><strong>' +
        flight.id + ' · ' + flight.destination + '</strong><small>' + status + ' · ' + bags.length + ' bags</small>' + action + '</div>';
    }).join("");
    const flights = $("#claim-flights");
    if (flights.innerHTML !== options) {
      const focused = flights.contains(document.activeElement) ? document.activeElement.dataset.claimFlight : null;
      flights.innerHTML = options;
      if (focused) {
        const button = flights.querySelector('[data-claim-flight="' + focused + '"]');
        (button ?? $("#baggage-claim-title")).focus({preventScroll: true});
      }
    }
  }

  function passengerSatisfaction(dispatched) {
    const base = Math.min(100, 84 + dispatched * 2 -
      Math.floor((occupancy.security.length - 38) / 16) - Math.ceil(state.missedPassengers / 5) - Math.floor(state.delayMinutes / 5));
    const baggageLoss = Math.min(maxBaggageSatisfactionLoss,
      Math.ceil(state.luggage.claimStats.delayedPassengers / baggageDelaysPerSatisfactionPoint));
    const amenities = passengerFlow.amenityReport(flow)?.points ?? 0;
    return Math.max(55, Math.min(100, base - baggageLoss + amenities));
  }

  function closingSatisfaction() {
    return passengerSatisfaction(state.results.filter(({takeoff}) => takeoff !== null).length);
  }

  function averageScreenedWalk() {
    const {distance, passengers} = flow.screenedWalk ?? {};
    return passengers ? Math.round(distance / passengers) + " m" : "";
  }

  function averageSatisfaction(scores) {
    return scores.reduce((sum, score) => sum + score, 0) / scores.length;
  }

  function satisfactionProgress(scores, average) {
    const progress = scores.length < satisfactionWindow ? " · " + scores.length + "/" + satisfactionWindow + " shifts" : "";
    return Number(average.toFixed(1)) + "%" + progress;
  }

  function refreshOccupancy() {
    occupancy = passengerFlow.snapshot(state.flights, flow);
    occupancyDirty = false;
    requestDraw = true;
  }

  function paint() {
    if (occupancyDirty) refreshOccupancy();
    const minutes = clockMinutes(state.now);
    const time = formatTime(minutes);
    const dispatched = state.results.filter(({takeoff}) => takeoff !== null).length;
    const staffingSpent = staffingCost("checkIn") + staffingCost("security");
    $("#cash").textContent = currency.format(nextOpening?.cash ?? treasuryBalance());
    $("#passengers").textContent = occupancy.total;
    $("#satisfaction").textContent = passengerSatisfaction(dispatched) + "%";
    $(".clock-day").textContent = formatDay(operatingDay(minutes)).toUpperCase();
    $("#clock").textContent = time;
    $("#clock").setAttribute("datetime", time);
    const complete = shiftComplete();
    const remaining = curfewMinutes - minutes;
    const warnCurfew = !complete && remaining <= curfewWarningMinutes;
    const clock = $(".clock");
    if (warnCurfew) clock.dataset.curfew = remaining <= curfewUrgentMinutes ? "urgent" : "soon";
    else delete clock.dataset.curfew;
    const countdown = $("#curfew-countdown");
    countdown.hidden = !warnCurfew;
    if (warnCurfew) countdown.textContent = "Curfew in " + remaining + " min";
    $("#run-label").textContent = state.closedAtCurfew ? "Curfew" : complete ? "Complete" : state.paused ? "Paused" : "Running";
    $("#run-label").classList.toggle("paused", state.closedAtCurfew || (state.paused && !complete));
    $("#pause-icon").setAttribute("href", state.paused ? "#play" : "#pause");
    $("#pause-toggle").setAttribute("aria-label", state.paused ? "Resume simulation" : "Pause simulation");
    $("#pause-toggle").disabled = complete;
    const fastForward = $("#fast-forward-toggle");
    fastForward.disabled = complete;
    fastForward.setAttribute("aria-pressed", String(!complete && state.speed === fastForwardSpeed));
    debugSkipDay.disabled = complete;
    const terminalOpen = state.view === "terminal";
    const scheduleOpen = state.view === "schedule";
    const flightsOpen = state.view === "flights";
    const claimOpen = terminalOpen && state.terminalFocus === "claim";
    const claimBoard = baggage.claimBoard(state.luggage, state.now);
    const creditsAccruing = !complete && claimBoard.creditsAccruing;
    const baggageCredits = currency.format(baggageServiceCredits());
    const claimAlert = $("#claim-alert");
    claimAlert.hidden = claimOpen || !creditsAccruing;
    if (!claimAlert.hidden) {
      const label = "Baggage credits · " + baggageCredits;
      if (claimAlert.textContent !== label) claimAlert.textContent = label;
    }
    $(".objective").hidden = !flightsOpen && !complete;
    $("#terminal-tab").setAttribute("aria-pressed", String(terminalOpen));
    $("#schedule-tab").setAttribute("aria-pressed", String(scheduleOpen));
    $("#flights-tab").setAttribute("aria-pressed", String(flightsOpen));
    $("#terminal-view").hidden = !terminalOpen;
    $("#schedule-view").hidden = !scheduleOpen;
    $("#flight-view").hidden = !flightsOpen || complete;
    paintFlights();
    paintDetail();
    paintArrivalAlert(complete);
    paintBoardingAlert(complete);
    paintDepartureAlert(complete);
    paintLateAlert(complete);
    if (scheduleOpen) paintSchedule();
    if (terminalOpen) {
      $("#terminal-title").textContent = claimOpen ? "Terminal" : "Staffing";
      $("#terminal-overview").hidden = claimOpen;
      $("#all-staffing").hidden = state.terminalFocus === null;
      $("#show-baggage").hidden = claimOpen;
      $("#show-baggage").toggleAttribute("data-action-needed", creditsAccruing);
      $("#base-operating-hourly").textContent = formatHourlyRate(baseOperatingRate);
      $("#staffing-hourly").textContent = formatHourlyRate(complete ? 0 : activeStaffingRate("checkIn") + activeStaffingRate("security"));
      $("#staffing-spent").textContent = currency.format(staffingSpent);
      $("#check-in-count").textContent = occupancy.checkIn.length - occupancy.processing.checkIn;
      $("#check-in-processing").textContent = occupancy.processing.checkIn;
      $("#landside-count").textContent = occupancy.landside.length;
      $("#security-count").textContent = occupancy.security.length - occupancy.processing.security;
      $("#security-processing").textContent = occupancy.processing.security;
      $("#screened-walk").textContent = averageScreenedWalk() || "—";
      $("#concourse-count").textContent = occupancy.concourse.length;
      $("#shared-seats-count").textContent = occupancy.sharedSeats.length;
      $("#cafe-count").textContent = occupancy.cafe.length;
      $("#boarding-count").textContent = occupancy.boarding.length;
      $("#deplaning-count").textContent = occupancy.deplaning.length;
      $("#arrivals-exit-count").textContent = occupancy.arrivalsExit.length;
      $("#exiting-count").textContent = occupancy.exiting.length;
      paintStaffing("checkIn");
      paintStaffing("security");
      $("#claim-service-credits").textContent = baggageCredits;
      paintBaggageClaim(claimBoard, complete);
      $("#lounge-counts").querySelectorAll("b").forEach((count, index) => {
        count.textContent = occupancy.gates[index].length;
      });
    }
    const overnightCount = state.timetable.length - state.departureCount;
    const parked = state.flights.filter(flight => flight.stage === "overnight").length;
    const departuresComplete = !complete && dispatched === state.departureCount;
    const parking = departuresComplete && parked < overnightCount;
    const finishingClaims = departuresComplete && !parking;
    const goal = parking ? overnightCount : state.departureCount;
    const progress = parking ? parked : dispatched;
    const goalBar = $("#goal-bar");
    goalBar.parentNode.hidden = finishingClaims;
    goalBar.style.width = progress / goal * 100 + "%";
    const claims = state.luggage.claims.length;
    $("#goal-count").textContent = finishingClaims
      ? claims + (claims === 1 ? " claim" : " claims")
      : progress + " / " + goal;
    $("#objective-title").textContent = state.closedAtCurfew ? "Curfew reached"
      : complete ? "Operating day complete" : parking ? "Park overnight arrivals"
        : finishingClaims ? "Finishing baggage claim"
          : "Dispatch " + goal + " flights";
    $("#between-shifts").hidden = !complete;
    if (nextOpening) $("#continue-shift").textContent = "Start " + formatDay(nextOpening.day);

    const gate = selectedGate();
    mapPins.forEach(({element, count, late}, index) => {
      const flight = flightAtGate(index);
      const waiting = occupancy.gates[index].length;
      const schedule = complete || flight?.stage === "inbound" ? null : takeoffSchedule(flight);
      const delay = paintMapDelay(element, late, schedule);
      count.textContent = waiting;
      element.disabled = complete;
      element.dataset.state = flight?.stage || "free";
      element.setAttribute("aria-pressed", String(gate === index));
      element.setAttribute("aria-label", "Gate " + gates[index].name + ", " +
        (flight ? flightStatus(flight) : "available") + ", " + waiting + " waiting" + delay);
    });
    const waiting = holdingFlights();
    const holding = complete ? null : flightAtHoldingPoint(waiting);
    if (holding) {
      const route = holding.id + (isOvernightArrival(holding) ? " from " : " to ") + holding.destination;
      const schedule = takeoffSchedule(holding);
      const delay = paintMapDelay(holdingPin, holdingPinLate, schedule);
      holdingPinRoute.textContent = route;
      holdingPinSchedule.hidden = !schedule || Boolean(delay);
      holdingPinTime.dateTime = schedule?.time ?? "";
      holdingPinTime.textContent = schedule?.time ?? "";
      holdingPin.setAttribute("aria-pressed", String(holding.id === state.selected));
      holdingPinCount.hidden = waiting.length === 1;
      holdingPinCount.textContent = waiting.length;
      holdingPin.setAttribute("aria-label", waiting.length + " awaiting taxi-in. " + route +
        (schedule ? ". Takeoff at " + schedule.time + delay : ". Parks overnight."));
    }
    for (const {element, count, section, venueId} of mapSigns) {
      if (section === "baggageClaim") {
        const queued = claimBoard.waiting.length;
        element.toggleAttribute("data-action-needed", creditsAccruing);
        element.setAttribute("aria-label", queued ? "Baggage claim, " + queued + (queued === 1 ? " flight queued" : " flights queued")
          : "Baggage claim");
        count.hidden = queued === 0;
        count.textContent = queued;
      } else if (section === "entrance") {
        count.hidden = flow.entrance.length === 0;
        count.textContent = flow.entrance.length;
      } else if (section === "cafe") {
        count.textContent = occupancy.cafe.filter(({person}) => (person.spot?.venueId ?? "cafe") === venueId).length;
      } else if (count) {
        count.textContent = occupancy[section].length;
      }
    }
  }

  function timedTaxiPath(route) {
    let elapsed = 0;
    return route.map(([x, z, angle, speed = taxiSpeed], index) => {
      if (index > 0) {
        const [previousX, previousZ] = route[index - 1];
        elapsed += Math.hypot(x - previousX, z - previousZ) / speed;
      }
      return [elapsed, x, z, angle];
    });
  }

  // Clip the corners so aircraft turn at junctions and stay straight on long taxi lanes.
  function perimeterRoute(points, startAngle, endAngle, pushback = false) {
    const route = [[...points[0], startAngle]];
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1], [nextX, nextZ] = points[i];
      const dx = nextX - x, dz = nextZ - z, length = Math.hypot(dx, dz);
      if (!length) continue;
      const reversing = pushback && i === 1;
      const angle = reversing ? startAngle : Math.atan2(dx, dz);
      const inset = Math.min(4 / length, .35);
      if (!reversing) route.push([x + dx * inset, z + dz * inset, angle]);
      if (i === points.length - 1) route.push([nextX, nextZ, endAngle]);
      else route.push([nextX - dx * inset, nextZ - dz * inset, angle, reversing ? pushbackSpeed : taxiSpeed]);
    }
    return route;
  }

  let outboundRoutes = gates.map(outboundRoute);
  function apronPath({x, z, taxiPath}) {
    const route = taxiPath.length ? [...taxiPath] : [[x, z], [x, z - 10.25], [x, airport.taxiwayZ]];
    if (airport.apronJoint) route.push(airport.apronJoint);
    return route;
  }

  function outboundRoute(gate) {
    const {x, z, angle, taxiPath} = gate;
    const {runwayX, runwayZ, taxiwayZ, westLinkX, airfieldTurn, airfieldPose, movedAlong} = airport;
    const rerouted = airfieldTurn || movedAlong;
    const halfTurn = Math.PI / 2;
    const takeoff = (x, z, angle) => {
      const pose = airfieldPose(x, z, angle);
      return [pose.x, pose.z, pose.angle];
    };
    const runwayLink = takeoff(westLinkX, runwayZ + 3.8, Math.PI);
    const apron = taxiPath.length || rerouted
      ? perimeterRoute([...(rerouted ? apronPath(gate) : taxiPath), takeoff(westLinkX, taxiwayZ, 0).slice(0, 2),
        runwayLink.slice(0, 2)], angle, runwayLink[2], true)
      : [[x, z, 0], [x, z - 10.25, 0, pushbackSpeed], [x - 2.1, taxiwayZ + 1.2, -halfTurn, pushbackSpeed],
        [westLinkX + 5.3, taxiwayZ, -halfTurn], [westLinkX, taxiwayZ - 2.3, -2.3], [westLinkX, runwayZ + 3.8, Math.PI]];
    const path = timedTaxiPath([...apron, takeoff(westLinkX + 4.6, runwayZ, halfTurn)]);
    const pushbackEnd = path[taxiPath.length || rerouted ? 1 : 2][0];
    const runwayEntry = path.at(-1)[0];
    const liftoff = runwayEntry + 6.72;
    const duration = liftoff + 2.4;
    path.push(
      [runwayEntry + 2.76, ...takeoff(runwayX - 17.4, runwayZ, halfTurn)], [runwayEntry + 4.8, ...takeoff(runwayX + 12, runwayZ, halfTurn)],
      [liftoff, ...takeoff(runwayX + 42, runwayZ, halfTurn)], [duration, ...takeoff(runwayX + 86, runwayZ, halfTurn), 16, .23]
    );
    return {duration, path, pushbackEnd, runwayEntry, liftoff};
  }

  let inboundRoutes = gates.map(inboundRoute);
  function inboundRoute(gate) {
    const {x, z, angle, taxiPath} = gate;
    const {taxiwayZ} = airport;
    const start = [holdingPosition.x, holdingPosition.z];
    const rerouted = airport.airfieldTurn || airport.movedAlong;
    const path = timedTaxiPath(taxiPath.length || rerouted
      ? perimeterRoute([start, ...(rerouted ? apronPath(gate) : taxiPath).slice().reverse()], holdingPosition.angle, angle)
      : [[...start, holdingPosition.angle], [x + 6, taxiwayZ, holdingPosition.angle],
        [x + 1.8, taxiwayZ + 2, -.77], [x, z - 12.25, 0], [x, z, 0]]);
    return {duration: path.at(-1)[0], path};
  }

  function outboundMovement(flight) {
    return {flight, start: state.now, ...outboundRoutes[flight.gate]};
  }

  function fitsCurfew({start, liftoff}) {
    return start + liftoff <= curfewAt;
  }

  function positionAlongPath(movement, elapsed = movementElapsed(movement)) {
    const {path} = movement;
    const end = path.findIndex((point, i) => i > 0 && point[0] >= elapsed);
    const a = path[end - 1], b = path[end];
    const t = (elapsed - a[0]) / (b[0] - a[0]);
    const mix = index => (a[index] || 0) + ((b[index] || 0) - (a[index] || 0)) * t;
    const arc = Math.atan2(Math.sin(b[3] - a[3]), Math.cos(b[3] - a[3]));
    return {x: mix(1), z: mix(2), angle: a[3] + arc * t, y: mix(4), pitch: mix(5)};
  }

  function pathsConflict(candidate, active) {
    const start = candidate.start - active.start;
    const candidateDeparts = candidate.runwayEntry !== undefined;
    const activeDeparts = active.runwayEntry !== undefined;
    const mixedTraffic = candidateDeparts !== activeDeparts;
    // Arrivals stay on the taxiway. A departure only shares pavement with them before it enters the runway.
    const candidateEnd = mixedTraffic && candidateDeparts ? candidate.runwayEntry : candidate.duration;
    const activeEnd = mixedTraffic && activeDeparts ? active.runwayEntry : active.duration;
    const duration = Math.min(candidateEnd, activeEnd - start);
    if (duration <= 0) return false;

    const times = [duration];
    for (const [elapsed] of candidate.path) {
      if (elapsed > 0 && elapsed < duration) times.push(elapsed);
    }
    for (const [elapsed] of active.path) {
      const relative = elapsed - start;
      if (relative > 0 && relative < duration) times.push(relative);
    }
    times.sort((a, b) => a - b);

    // Between waypoints both aircraft move in straight lines, so check their closest approach in each interval.
    const first = positionAlongPath(candidate, 0);
    let other = positionAlongPath(active, start);
    let x = first.x - other.x;
    let z = first.z - other.z;
    for (const time of times) {
      const point = positionAlongPath(candidate, time);
      other = positionAlongPath(active, Math.min(active.duration, start + time));
      const nextX = point.x - other.x;
      const nextZ = point.z - other.z;
      const dx = nextX - x;
      const dz = nextZ - z;
      const distanceSquared = dx * dx + dz * dz;
      const closest = distanceSquared ? Math.max(0, Math.min(1, -(x * dx + z * dz) / distanceSquared)) : 0;
      if (Math.hypot(x + dx * closest, z + dz * closest) < taxiSeparation) return true;
      x = nextX;
      z = nextZ;
    }
    return false;
  }

  function canStartTaxi(candidate) {
    for (const active of state.movements.values()) {
      if (candidate.runwayEntry !== undefined && active.runwayEntry !== undefined &&
        candidate.start + candidate.runwayEntry < active.start + active.duration) return false;
      if (pathsConflict(candidate, active)) return false;
    }
    return true;
  }

  function aircraftPosition(flight) {
    if (flight.stage === "holding" || flight.stage === "reserved") return holdingPosition;
    const movement = state.movements.get(flight);
    if (movement) return positionAlongPath(movement);
    const {x, z, angle} = gates[flight.gate];
    return {x, z, angle};
  }

  function startTaxi(movement) {
    const {flight, runwayEntry} = movement;
    state.movements.set(flight, movement);
    if (runwayEntry !== undefined) {
      state.nextDeparture = null;
      flight.stage = "outbound";
      announce(flight.id + " cleared for departure.");
    } else {
      flight.stage = "inbound";
      announce(flight.id + " taxiing to " + gates[flight.gate].name + ".");
    }
  }

  function releaseTaxiIn() {
    for (const [index, flight] of state.taxiQueue.entries()) {
      const movement = {flight, start: state.now, ...inboundRoutes[flight.gate]};
      if (!canStartTaxi(movement)) continue;
      state.taxiQueue.splice(index, 1);
      startTaxi(movement);
      return;
    }
  }

  function command() {
    if (shiftComplete()) return;
    const flight = state.flights.find(item => item.id === state.selected);
    if (!flight || $("#flight-action").disabled) return;
    if (flight.stage === "parked") {
      if (!boardingOpen(flight)) return;
      flight.stage = "boarding";
      announce("Boarding started at " + gates[flight.gate].name + ".");
    } else if (flight.stage === "ready") {
      if (state.nextDeparture === flight) {
        state.nextDeparture = null;
        announce(flight.id + " released the next takeoff slot.");
      } else {
        const movement = outboundMovement(flight);
        if (!fitsCurfew(movement)) {
          paint();
          return;
        }
        if (canStartTaxi(movement)) {
          startTaxi(movement);
        } else {
          state.nextDeparture = flight;
          announce(flight.id + " has the next takeoff slot.");
        }
      }
    } else {
      return;
    }
    returnToMapAfter("flight", flight.id);
    paint();
    saveShift();
  }

  function assignGate(gate) {
    if (shiftComplete() || flightAtGate(gate)) return;
    const flight = state.flights.find(item => item.id === state.selected && item.stage === "holding");
    if (!flight) return;
    state.gateFromMap = null;
    flight.gate = gate;
    flight.stage = "reserved";
    state.taxiQueue.push(flight);
    releaseTaxiIn();
    if (flight.stage === "reserved") {
      announce(gates[gate].name + " reserved for " + flight.id + ".");
    }
    returnToMapAfter("flight", flight.id);
    paint();
    if (!mobileLayout.matches || game.dataset.mobileView === "operations") revealFlight();
    saveShift();
  }

  function closeSelectedBoarding() {
    if (shiftComplete()) return;
    const flight = state.flights.find(item => item.id === state.selected);
    if (flight?.stage !== "boarding" || $("#close-boarding").hidden) return;
    const missed = passengerFlow.closeBoarding(flight, flow);
    state.missedPassengers += missed;
    flight.stage = flight.manifest.some(person => person.zone === "boarding") ? "closing" : "ready";
    occupancyDirty = true;
    announce(flight.id + " boarding closed. " + missed + " missed the flight.");
    returnToMapAfter("flight", flight.id);
    paint();
    saveShift();
  }

  function departureRevenue(boarded, premium = 0) {
    return baseFlightRevenue + boarded * passengerFare + premium;
  }

  function finishDeparture({flight, start, liftoff}) {
    const boarded = flight.manifest.filter(person => person.zone === "boarded").length;
    const revenue = departureRevenue(boarded, routeContracts[flight.contract]?.departurePremium);
    const liftoffMinute = clockMinutes(start + liftoff);
    const due = clockMinutes(flight.takeoffAt);
    const lateMinutes = Math.max(0, liftoffMinute - due);
    const fine = departureFine(lateMinutes);
    const passengerCredits = flightPassengerCredits(flight, start + liftoff);
    const net = revenue - handlingCost - fine;
    state.delayMinutes += lateMinutes;
    state.cash += net;
    state.results.push({id: flight.id, destination: flight.destination, due, takeoff: liftoffMinute,
      missed: flight.passengers - boarded, revenue, fine, passengerCredits});
    state.movements.delete(flight);
    state.flights = state.flights.filter(item => item !== flight);
    if (state.selected === flight.id) state.selected = state.flights[0]?.id || "gate-" + flight.gate;
    const charges = [fine && currency.format(fine) + " late fine",
      passengerCredits && currency.format(passengerCredits) + " missed passenger credits"].filter(Boolean);
    const chargeMessage = charges.length ? " (" + charges.join(", ") + ")" : "";
    announce(flight.id + " airborne with " + boarded + " passengers. " +
      currency.format(net - passengerCredits) + " net" + chargeMessage + ".");
  }

  function saveBetweenShifts(opening) {
    try {
      completedCheckpoint ??= {opening: encodeOpening(currentOpening), shift: encodeShift({state, flow})};
      return saveOpening(opening, undefined, completedCheckpoint);
    } catch {
      return false;
    }
  }

  function finishShift() {
    refreshOccupancy();
    const satisfactionHistory = [...currentOpening.satisfactionHistory, closingSatisfaction()].slice(-satisfactionWindow);
    nextOpening = {day: state.day + 1, cash: treasuryBalance(), seed: newShiftSeed(), overnightAircraft: parkedAircraft(),
      upgrades: purchasedUpgrades, placements: currentOpening.placements, contracts: currentOpening.contracts, satisfactionHistory};
    mapAction = null;
    state.paused = true;
    openingSaved = saveBetweenShifts(nextOpening);
    announce(state.closedAtCurfew ? "Curfew reached. Your shift report is ready."
      : "Operating day complete. Your shift report is ready.");
    paint();
    showShiftReport();
  }

  function closeAtCurfew(creditThrough = state.now) {
    for (const movement of state.movements.values()) {
      if (movement.flight.stage === "outbound" && fitsCurfew(movement)) finishDeparture(movement);
    }
    state.closedAtCurfew = !readyToFinishShift(state);
    for (const flight of state.flights) {
      if (isOvernightArrival(flight)) continue;
      const alreadyMissed = flight.manifest.filter(person => person.zone === "missed").length;
      state.missedPassengers += flight.passengers - alreadyMissed;
      state.results.push({id: flight.id, destination: flight.destination, due: clockMinutes(flight.takeoffAt),
        takeoff: null, missed: flight.passengers, revenue: 0, fine: 0,
        passengerCredits: flightPassengerCredits(flight, creditThrough, () => true)});
    }
    // Freeze grounded aircraft and passengers in place for the end-of-day view.
    state.selected = null;
    state.nextDeparture = null;
    finishShift();
  }

  function advanceShift(simDelta) {
    simDelta = Math.min(simDelta, curfewAt - state.now);
    state.now += simDelta;
    for (const type of Object.keys(staffingRates)) {
      state.staffingCosts[type] += activeStaffingRate(type) * simDelta / secondsPerMinute;
    }
    const changed = passengerFlow.advance(state.flights, flow, state.now, simDelta,
      flight => {
        flight.stage = "ready";
        announce(flight.id + " is ready for departure.");
      },
      flight => {
        const overnight = isOvernightArrival(flight);
        flight.stage = overnight ? "overnight" : "parked";
        announce(flight.id + (overnight ? " parked overnight at " : " finished deplaning at ") + gates[flight.gate].name + ".");
      }, (person, deskZ, deskX) => {
        const flight = state.flights.find(item => item.id === person.flightId);
        baggage.checkedIn(state.luggage, flight, person, state.now, deskZ, deskX);
      });
    if (changed) recordCapacityQueues();
    occupancyDirty ||= changed;
    baggage.advance(state.luggage, state.now, simDelta);
    for (const [flight, movement] of state.movements) {
      if (movementElapsed(movement) < movement.duration) continue;
      occupancyDirty = true;
      if (flight.stage === "inbound") {
        state.movements.delete(flight);
        flight.stage = "deplaning";
        passengerFlow.startDeplaning(flight, state.now, baggage.arrived(state.luggage, flight));
        announce(flight.id + " deplaning at " + gates[flight.gate].name + ".");
      } else {
        finishDeparture(movement);
      }
    }
    if (readyToFinishShift(state)) {
      finishShift();
      return;
    }
    if (state.now >= curfewAt) {
      closeAtCurfew();
      return;
    }
    if (state.nextDeparture) {
      const movement = outboundMovement(state.nextDeparture);
      if (!fitsCurfew(movement)) state.nextDeparture = null;
      else if (canStartTaxi(movement)) startTaxi(movement);
    }
    releaseTaxiIn();
    const gatesFull = availableGate() < 0;
    for (const flight of state.flights) {
      if (flight.stage === "scheduled" && state.now >= flight.arrivalAt) {
        flight.stage = "holding";
        occupancyDirty = true;
        announce(flight.id + " awaiting a gate assignment.");
      }
      if (gatesFull && flight.stage === "holding") {
        flight.waitedForGate = true;
        delete flight.gateReminderAt;
      }
    }
  }

  function update(dt) {
    if (state.paused || document.hidden || resetDialog.open) return;
    state.playTime += dt;
    let remaining = dt * state.speed;
    // Keep queue processing and walking on small steps at accelerated speeds.
    while (remaining > 0 && !shiftComplete()) {
      const step = Math.min(remaining, .05);
      advanceShift(step);
      remaining -= step;
    }
  }

  const report = $("#shift-report");
  const startNextDay = $("#restart-shift");
  const capacity = $("#report-capacity");
  const capacityButtons = [...capacity.querySelectorAll("button[data-capacity]")];
  const tomorrowDialog = $("#tomorrow-schedule");
  const resetDialog = $("#reset-dialog");
  const resetError = $("#reset-error");

  function registerPlanningDialog(dialog, dismissButton) {
    const closeLabel = dismissButton.getAttribute("aria-label");
    let opener = null;
    dismissButton.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      if (report.contains(opener)) showShiftReport();
      opener?.focus({preventScroll: true});
      opener = null;
    });
    return button => {
      opener = button ?? null;
      const fromReport = report.contains(opener);
      dismissButton.textContent = fromReport ? "← Back" : "×";
      dismissButton.toggleAttribute("data-back", fromReport);
      dismissButton.setAttribute("aria-label", fromReport ? "Back to shift report" : closeLabel);
      if (fromReport) report.close();
      dialog.showModal();
    };
  }

  const openTomorrowDialog = registerPlanningDialog(tomorrowDialog, $("#close-tomorrow"));

  $("#reset-progress").addEventListener("click", () => {
    resetError.textContent = "";
    resetDialog.showModal();
  });
  $("#confirm-reset").addEventListener("click", () => {
    // A new checkpoint also prevents tabs from the previous run from saving over the reset.
    if (!saveOpening(newGameOpening())) {
      resetError.textContent = "Couldn’t reset progress. Reload the game and try again. Make sure browser storage is available.";
      return;
    }
    resettingProgress = true;
    window.location.reload();
  });

  function showTomorrowSchedule(previewRoute = null, opener) {
    if (!nextOpening || tomorrowDialog.open) return;
    const {day, seed, overnightAircraft, contracts} = nextOpening;
    const proposed = previewRoute && !contracts.includes(previewRoute) ? previewRoute : null;
    const included = proposed ? [...contracts, proposed] : contracts;
    const timetable = createTimetable(day, overnightAircraft, shiftRandom(seed), included);
    $("#tomorrow-day").textContent = formatDay(day) + " · " + timetablePattern(day).name;
    const note = $("#tomorrow-note");
    note.hidden = !proposed;
    note.textContent = proposed ? "Includes the proposed " + routeContracts[proposed].destination + " route." : "";
    $("#tomorrow-rows").innerHTML = timetable.map(flight => {
      const {id, destination, arrivalAt, boardingAt, takeoffAt, contract} = flight;
      const overnight = isOvernightArrival(flight);
      const isProposed = proposed !== null && contract === proposed;
      const arrival = arrivalAt === null ? '<span class="schedule-initial">Overnight</span>' : scheduleTime(arrivalAt);
      const takeoff = overnight ? '<span class="schedule-initial">Parks</span>' : scheduleTime(takeoffAt);
      return '<tr' + (isProposed ? ' data-proposed' : '') + '><th scope="row">' + (overnight ? 'From ' : '') + destination +
        '<span class="schedule-id">' + id + (isProposed ? ' · Proposed' : '') + '</span></th><td>' + arrival + '</td><td>' +
        (boardingAt === null ? '—' : scheduleTime(boardingAt)) + '</td><td>' + takeoff + '</td></tr>';
    }).join("");
    $("#tomorrow-schedule .report-body").scrollTop = 0;
    openTomorrowDialog(opener);
  }

  $("#view-tomorrow").addEventListener("click", event => showTomorrowSchedule(null, event.currentTarget));
  $("#report-tomorrow").addEventListener("click", event => showTomorrowSchedule(null, event.currentTarget));

  function recordCapacityQueues() {
    const peaks = state.capacityQueuePeaks ??= {};
    for (const type of ["security", "checkIn"]) {
      const banks = flow[type];
      if (!banks.length || banks.some(bank => bank.status !== "open")) continue;
      const waiting = banks.reduce((total, bank) =>
        total + bank.lines.reduce((sum, line) => sum + line.people.length, 0), 0);
      peaks[type] = Math.max(peaks[type] ?? 0, waiting);
    }
  }

  function paintCapacitySuggestions(carouselWait) {
    capacity.hidden = !renderer;
    if (!renderer) return;
    const [queue] = ["security", "checkIn"].map(type => {
      const peak = state.capacityQueuePeaks?.[type] ?? 0;
      const staffed = flow[type].length;
      return {type, peak, perStation: staffed ? peak / staffed : 0};
    }).filter(queue => queue.perStation >= 4).sort((a, b) => b.perStation - a.perStation);
    const suggested = queue?.type ?? (carouselWait > 0 ? "carousel" : null);
    const note = $("#report-capacity-note");
    const station = queue?.type === "security" ? "security" : "check-in";
    note.hidden = !suggested;
    note.textContent = queue ? queue.peak + " passengers queued at " + station + " at peak, with every station staffed."
      : suggested ? "Passengers waited a combined " + carouselWait + " minutes for a free carousel." : "";
    for (const button of capacityButtons) {
      const type = button.dataset.capacity;
      const site = terminalPlanner.capacityOption(nextOpening, type);
      const facility = type === "gate" && site ? "Gate " + site.id : button.dataset.facility;
      button.textContent = (site && !site.issue ? "Place " : "Make room for ") + facility;
      const recommended = type === suggested;
      button.classList.toggle("primary", recommended);
      button.classList.toggle("secondary", !recommended);
      if (recommended) button.setAttribute("aria-describedby", note.id);
      else button.removeAttribute("aria-describedby");
    }
  }

  function paintConcessions(venues) {
    $("#report-concessions").hidden = !venues.length;
    const body = $("#report-concession-venues");
    body.replaceChildren();
    for (const {label, visits, purchases, sales, costs} of venues) {
      const row = body.insertRow();
      const name = document.createElement("th");
      name.scope = "row";
      name.textContent = label;
      const count = document.createElement("span");
      count.textContent = visits + (visits === 1 ? " visit" : " visits");
      name.append(count);
      row.append(name);
      for (const value of [purchases, currency.format(sales), currency.format(costs), currency.format(sales - costs)]) {
        row.insertCell().textContent = value;
      }
      row.lastElementChild.toggleAttribute("data-loss", sales < costs);
    }
  }

  function paintAmenities() {
    const amenities = passengerFlow.amenityReport(flow);
    $("#report-amenities").hidden = !amenities;
    if (!amenities) return;
    const {seating, dining, shopping, restroomGuests, restroomRequests, decor, points} = amenities;
    $("#report-amenity-stats").innerHTML =
      stat("Satisfaction contribution", (points > 0 ? "+" : "") + points + (Math.abs(points) === 1 ? " point" : " points")) +
      stat("Passengers who found seating", seating) +
      stat("Restroom requests served", restroomGuests + " / " + restroomRequests) +
      stat("Passengers who used dining", dining) +
      stat("Passengers who browsed shops", shopping) +
      stat("Passengers who saw décor", decor);
  }

  function showShiftReport() {
    if (!nextOpening) return;
    const results = state.results.slice().sort((a, b) => a.due - b.due);
    const departed = results.filter(({takeoff}) => takeoff !== null);
    const cancelled = results.length - departed.length;
    const onTime = departed.filter(({due, takeoff}) => takeoff <= due).length;
    const revenue = results.reduce((total, flight) => total + flight.revenue, 0);
    const fines = results.reduce((total, flight) => total + flight.fine, 0);
    const handling = departed.length * handlingCost;
    const checkIn = staffingCost("checkIn");
    const security = staffingCost("security");
    const closure = $("#report-closure");
    closure.hidden = !state.closedAtCurfew;
    closure.textContent = formatTime(curfewMinutes) + " curfew" + (cancelled ? " · " + cancelled +
      (cancelled === 1 ? " departure cancelled" : " departures cancelled") : "");
    $("#report-on-time").textContent = onTime + " / " + results.length;
    $("#report-missed").textContent = results.reduce((total, flight) => total + flight.missed, 0);
    const concessions = concessionReport();
    const closingCash = treasuryBalance(concessions);
    const profit = closingCash - state.openingCash;
    const profitValue = $("#report-profit");
    profitValue.textContent = currency.format(profit);
    profitValue.toggleAttribute("data-loss", profit < 0);
    $("#report-delays").innerHTML = stat("Total departure delay", state.delayMinutes + " min") +
      stat("Final passenger satisfaction", nextOpening.satisfactionHistory.at(-1) + "%");
    paintAmenities();
    const walk = averageScreenedWalk();
    if (walk) $("#report-delays").innerHTML += stat("Avg. walk from entrance through security", walk);
    const overnightArrivals = state.flights.filter(isOvernightArrival);
    const arrivalSummary = $("#report-overnight-arrivals");
    arrivalSummary.hidden = overnightArrivals.length === 0;
    arrivalSummary.innerHTML = stat("Overnight arrivals parked",
      overnightArrivals.filter(flight => !isArriving(flight)).length + " / " + overnightArrivals.length);
    const overnightGates = parkedAircraft().map(({gate}) => gates[gate].name);
    $("#report-overnight").textContent = overnightGates.length
      ? "Overnight parking at " + overnightGates.join(", ") + "."
      : "Gates clear overnight.";
    const {delayedPassengers, fullBeltWaitSeconds, unassignedBeltWaitSeconds} = state.luggage.claimStats;
    const carouselWait = Math.round(fullBeltWaitSeconds / secondsPerMinute);
    paintCapacitySuggestions(carouselWait);
    const {waiting} = baggage.claimBoard(state.luggage);
    const claims = state.luggage.claims;
    const outstandingBags = claims.reduce((total, {bags}) => total + bags.filter(bag => !bag.claimed && !bag.cancelled).length, 0);
    $("#report-baggage-waits").innerHTML = stat("Passengers who waited over " + baggageWaitGraceMinutes + " min for bags", delayedPassengers) +
      stat("Waiting for a free carousel", carouselWait + " passenger-min") +
      (unassignedBeltWaitSeconds ? stat("Carousel free, awaiting assignment", Math.round(unassignedBeltWaitSeconds / secondsPerMinute) + " passenger-min") : "") +
      (waiting.length ? stat("Flights without a carousel", waiting.length) : "") +
      (claims.length ? stat("Flights with unfinished baggage claims", claims.length) +
        stat("Bags outstanding at shift end", outstandingBags) : "");
    $("#report-finances").innerHTML = stat("Opening treasury", currency.format(state.openingCash)) +
      stat("Flight revenue", currency.format(revenue)) +
      (concessions.venues.length ? stat("Concession sales", currency.format(concessions.sales)) +
        stat("Concession operating costs", currency.format(0 - concessions.costs)) : "") +
      stat("Ground handling", currency.format(-handling)) + stat("Base operating costs", currency.format(0 - baseOperatingCost())) +
      stat("Extra check-in staffing", currency.format(0 - checkIn)) +
      stat("Extra security staffing", currency.format(0 - security)) + stat("Late takeoff fines", currency.format(0 - fines)) +
      stat("Baggage service credits", currency.format(0 - baggageServiceCredits())) +
      stat("Missed passenger credits", currency.format(0 - passengerServiceCredits())) +
      stat("Closing treasury", currency.format(closingCash));
    paintConcessions(concessions.venues);
    $("#report-flights").innerHTML = results.map(({id, destination, due, takeoff, missed, fine}) => {
      const fineLabel = fine ? " · " + currency.format(fine) + " fine" : "";
      const lateLabel = takeoff > due ? '<span class="report-late">+' + (takeoff - due) + ' min' + fineLabel + '</span>' : "";
      const outcome = takeoff === null ? '<span class="report-cancelled">Cancelled</span>' : formatTime(takeoff) + lateLabel;
      return '<tr><th scope="row">' + id + '<span>' + destination + '</span></th><td>' + formatTime(due) +
        '</td><td>' + outcome + '</td><td>' + missed + '</td></tr>';
    }).join("");
    const nextDay = formatDay(nextOpening.day);
    startNextDay.textContent = "Start " + nextDay;
    $("#report-save-status").textContent = openingSaved ? "Saved in this browser. Reopening returns to this report."
      : "Progress could not be saved. Keep this tab open to carry on.";
    if (!report.open) report.showModal();
  }

  const canvas = $("#scene");
  const plannerPanel = $("#terminal-planner");
  const terminalPlanner = createTerminalPlanner(plannerPanel, canvas, renderer, ({placements, upgrades, cost}) => {
    if (!nextOpening || (cost > 0 && cost > nextOpening.cash)) return false;
    const nextGates = airportLayouts.withUpgrades(upgrades, {placements}).gates;
    const overnightAircraft = nextOpening.overnightAircraft.map(aircraft => {
      const gateId = aircraft.gateId ?? gates[aircraft.gate].name;
      return {...aircraft, gateId, gate: nextGates.findIndex(({id}) => id === gateId)};
    });
    if (overnightAircraft.some(({gate}) => gate < 0)) return false;
    const opening = {...nextOpening, overnightAircraft, placements, upgrades, cash: nextOpening.cash - cost};
    if (!saveBetweenShifts(opening)) return false;
    nextOpening = opening;
    openingSaved = true;
    return true;
  }, () => { requestDraw = true; });
  let plannerOpener, previousMapView;
  function closePlanner() {
    terminalPlanner.close();
    game.removeAttribute("data-layout-mode");
    Object.assign(renderer.view, previousMapView.camera);
    showMobileView(previousMapView.mobile);
    $("#reset-view").setAttribute("aria-label", "Fit airport in view");
    if (report.contains(plannerOpener)) showShiftReport();
    (plannerOpener.hidden ? $("#report-planner") : plannerOpener).focus({preventScroll: true});
  }
  $("#close-planner").addEventListener("click", () => terminalPlanner.requestClose(closePlanner));
  function openPlanner(opener) {
    if (!nextOpening || !plannerPanel.hidden || !renderer) return;
    plannerOpener = opener;
    previousMapView = {camera: {...renderer.view}, mobile: game.dataset.mobileView};
    game.setAttribute("data-layout-mode", "");
    canvas.removeAttribute("data-aircraft-hover");
    if (report.open) report.close();
    showMobileView("map");
    terminalPlanner.load(nextOpening, formatDay(nextOpening.day));
    $("#reset-view").setAttribute("aria-label", "Fit layout in view");
    terminalPlanner.focusTerminal();
    const type = opener.dataset.capacity;
    if (type) terminalPlanner.guideCapacity(nextOpening, type);
    else $("#planner-title").focus({preventScroll: true});
  }
  for (const button of [$("#view-planner"), $("#report-planner"), ...capacityButtons]) {
    button.disabled = !renderer;
    if (!renderer) button.title = "The map could not start";
    button.addEventListener("click", () => openPlanner(button));
  }

  function paintPlanningLock(button, reason, message) {
    button.disabled = Boolean(message);
    reason.hidden = !message;
    reason.textContent = message;
  }

  const contractDialog = $("#airline-contracts");
  const openContractDialog = registerPlanningDialog(contractDialog, $("#close-contracts"));
  const contractAction = $("#contract-action");
  const contractOffers = $("#contract-offers");
  const contractDetail = $("#contract-detail");
  const contractStatusLabels = {confirmed: "Active", available: "Available", locked: "Locked"};
  let selectedContract = null;

  function contractOfferStatus(id, average) {
    if (nextOpening.contracts.includes(id)) return "confirmed";
    const {minSatisfaction} = routeContracts[id];
    const eligible = minSatisfaction === undefined ||
      (nextOpening.satisfactionHistory.length >= satisfactionWindow && average >= minSatisfaction);
    return eligible ? "available" : "locked";
  }

  function paintContract() {
    const {contracts, satisfactionHistory} = nextOpening;
    const average = averageSatisfaction(satisfactionHistory);
    const extraFlights = contracts.reduce((total, id) => total + routeContracts[id].services.length, 0);
    $("#contract-opening").textContent = formatDay(nextOpening.day) + " · " + (scheduleSlots.length + extraFlights) + " departures";
    contractOffers.hidden = selectedContract !== null;
    contractDetail.hidden = selectedContract === null;
    $("#contract-actions").hidden = selectedContract === null;
    if (!selectedContract) {
      contractOffers.innerHTML = Object.entries(routeContracts).map(([id, {airline, destination, services}]) => {
        const status = contractOfferStatus(id, average);
        return '<button type="button" class="upgrade-offer" data-contract="' + id +
          '" data-offer-status="' + status + '"><span class="detail-stat"><strong>' + destination +
          '</strong><b class="offer-badge"><span class="offer-badge-icon" aria-hidden="true"></span>' +
          contractStatusLabels[status] + '</b></span><span class="detail-copy">' +
          airlines[airline].name + " · " + services.length + (services.length === 1 ? " daily flight" : " daily flights") +
          '</span></button>';
      }).join("");
      return;
    }
    const {airline, destination, incomingPassengers, passengers, services, minSatisfaction, departurePremium = 0} = routeContracts[selectedContract];
    const {code, name} = airlines[airline];
    const status = contractOfferStatus(selectedContract, average);
    const active = status === "confirmed";
    const locked = status === "locked";
    contractDetail.dataset.offerStatus = status;
    $("#contract-route").textContent = destination;
    $("#contract-airline").textContent = name;
    $("#contract-status").textContent = active ? "Active next shift" : contractStatusLabels[status];
    const requirement = $("#contract-requirement");
    requirement.hidden = minSatisfaction === undefined;
    if (!requirement.hidden) {
      requirement.innerHTML = stat("Rolling satisfaction average", satisfactionProgress(satisfactionHistory, average)) +
        (active ? "" : stat("Required average (last " + satisfactionWindow + " shifts)", minSatisfaction + "%"));
    }
    $("#contract-services").innerHTML = services.map(({number, arrivalMinute, takeoffMinute}) =>
      '<tr><th scope="row">' + code + number + '</th><td>' + scheduleTime(arrivalMinute * secondsPerMinute) +
      '</td><td>' + scheduleTime(takeoffMinute * secondsPerMinute) + '</td></tr>').join("");
    const count = services.length;
    const bagsIn = count * Math.round(incomingPassengers * .60);
    const bagsOut = count * Math.round(passengers * .58);
    $("#contract-traffic").innerHTML = stat("Arriving passengers per day", count * incomingPassengers) +
      stat("Departure seats per day", count * passengers) +
      stat("Estimated bags in / out", bagsIn + " / " + bagsOut) +
      (departurePremium ? stat("Premium per completed departure", currency.format(departurePremium)) : "") +
      stat("Daily net at full boarding", currency.format(count * (departureRevenue(passengers, departurePremium) - handlingCost)));
    contractAction.textContent = active ? "End contract" : "Sign route contract";
    let lockMessage = "";
    if (locked) {
      const remaining = satisfactionWindow - satisfactionHistory.length;
      lockMessage = remaining > 0
        ? "Complete " + remaining + (remaining === 1 ? " more shift" : " more shifts") + " to meet the three-shift requirement."
        : "Your rolling average is below the signing requirement.";
    }
    paintPlanningLock(contractAction, $("#contract-lock-reason"), lockMessage);
  }

  function openContracts(event) {
    if (!nextOpening || contractDialog.open) return;
    selectedContract = null;
    $("#contract-note").textContent = "";
    paintContract();
    openContractDialog(event.currentTarget);
  }

  function setRouteContract(id, active) {
    if (!nextOpening || !Object.hasOwn(routeContracts, id) || nextOpening.contracts.includes(id) === active) return false;
    if (active && contractOfferStatus(id, averageSatisfaction(nextOpening.satisfactionHistory)) === "locked") return false;
    const contracts = active ? [...nextOpening.contracts, id] : nextOpening.contracts.filter(route => route !== id);
    const opening = {...nextOpening, contracts};
    if (!saveBetweenShifts(opening)) return false;
    nextOpening = opening;
    openingSaved = true;
    return true;
  }

  $("#view-contracts").addEventListener("click", openContracts);
  $("#report-contracts").addEventListener("click", openContracts);
  $("#preview-contract-schedule").addEventListener("click", event => showTomorrowSchedule(selectedContract, event.currentTarget));
  contractOffers.addEventListener("click", event => {
    const choice = event.target.closest("button[data-contract]");
    if (!choice) return;
    selectedContract = choice.dataset.contract;
    $("#contract-note").textContent = "";
    paintContract();
    $("#contract-route").focus();
  });
  $("#back-to-contracts").addEventListener("click", () => {
    const previous = selectedContract;
    selectedContract = null;
    $("#contract-note").textContent = "";
    paintContract();
    contractOffers.querySelector('[data-contract="' + previous + '"]').focus();
  });
  contractAction.addEventListener("click", () => {
    if (!nextOpening || !selectedContract || contractAction.disabled) return;
    const signed = !nextOpening.contracts.includes(selectedContract);
    const note = $("#contract-note");
    if (!setRouteContract(selectedContract, signed)) {
      note.textContent = "The contract change could not be saved. Check browser storage and try again.";
      return;
    }
    paintContract();
    const {destination} = routeContracts[selectedContract];
    note.textContent = destination + (signed ? " added from " : " removed from ") + formatDay(nextOpening.day) + ".";
  });

  const aircraftSelection = $("#aircraft-selection");
  const aircraftDelayPins = new Map();
  const mapOverlays = [$(".map-heading"), $(".map-controls"), holdingStatus];
  function showAircraftSelection(aircraft) {
    if (!aircraft) {
      aircraftSelection.hidden = true;
      return;
    }
    const {left, top, right, bottom} = renderer.projectBounds(aircraft);
    aircraftSelection.hidden = right <= 0 || bottom <= 0 ||
      left >= renderer.view.width || top >= renderer.view.height;
    if (aircraftSelection.hidden) return;
    const padding = 6;
    aircraftSelection.style.left = (left - padding) + "px";
    aircraftSelection.style.top = (top - padding) + "px";
    aircraftSelection.style.width = (right - left + padding * 2) + "px";
    aircraftSelection.style.height = (bottom - top + padding * 2) + "px";
  }

  function drawAircraftDelays(aircraft) {
    const active = new Set();
    const labels = [];
    for (const object of aircraft) {
      const {flight} = object;
      const movement = state.movements.get(flight);
      if (!movement || (flight.stage === "outbound" && movementElapsed(movement) < movement.pushbackEnd)) continue;
      const schedule = takeoffSchedule(flight);
      if (schedule?.urgency !== "late") continue;

      active.add(flight.id);
      let pin = aircraftDelayPins.get(flight.id);
      if (!pin) {
        pin = document.createElement("button");
        pin.type = "button";
        pin.className = "map-gate map-aircraft-delay";
        pin.dataset.takeoff = "late";
        pin.innerHTML = '<span class="map-chip"></span>';
        pin.addEventListener("click", () => selectFromMap(flight.id));
        $("#map-labels").append(pin);
        aircraftDelayPins.set(flight.id, pin);
      }
      const text = flight.id + " · " + schedule.message;
      if (pin.textContent !== text) pin.firstElementChild.textContent = text;
      pin.setAttribute("aria-pressed", String(flight.id === state.selected));
      const {left, right, top} = renderer.projectBounds(object);
      const x = (left + right) / 2;
      pin.hidden = x < 18 || x > renderer.view.width - 18 || top < 30 || top > renderer.view.height;
      labels.push({element: pin, left: Math.max(70, Math.min(renderer.view.width - 70, x)), top: top - 6});
    }
    for (const [id, pin] of aircraftDelayPins) {
      if (active.has(id)) continue;
      pin.remove();
      aircraftDelayPins.delete(id);
    }
    return labels;
  }

  function placeMapLabels(labels) {
    const {width, height} = renderer.view;
    const gap = mobileLayout.matches ? 2 : 6;
    // In landscape there is more room beside the terminal than above it.
    const verticalWeight = height < 320 && width > height * 2 ? 2 : 1;
    const occupied = mapOverlays.filter(element => !element.hidden).map(element => ({
      left: element.offsetLeft, top: element.offsetTop,
      right: element.offsetLeft + element.offsetWidth, bottom: element.offsetTop + element.offsetHeight
    }));
    const visible = labels.filter(({element}) => !element.hidden)
      .sort((a, b) => Number(Boolean(a.decorative)) - Number(Boolean(b.decorative)))
      .map(({element, left, top, decorative}) => {
        const w = element.offsetWidth, h = element.offsetHeight;
        return {element, x: left - w / 2, y: top - (element.classList.contains("map-gate") ? h : h / 2), w, h, decorative};
      });
    for (const {element, x, y, w, h, decorative} of visible) {
      // Try the anchor and the edges of occupied space, closest to the anchor first.
      const xs = decorative ? [x] : [x, ...occupied.flatMap(box => [box.left - w - gap, box.right + gap])];
      const ys = decorative ? [y] : [y, ...occupied.flatMap(box => [box.top - h - gap, box.bottom + gap])];
      let best = null;
      let distance = Infinity;
      for (const candidateX of xs) {
        const left = Math.max(gap, Math.min(width - w - gap, candidateX));
        for (const candidateY of ys) {
          const top = Math.max(gap, Math.min(height - h - gap, candidateY));
          const d = (left - x) ** 2 + verticalWeight * (top - y) ** 2;
          if (d >= distance || left + w > width - gap || top + h > height - gap) continue;
          if (occupied.some(box => left < box.right + gap && left + w > box.left - gap &&
              top < box.bottom + gap && top + h > box.top - gap)) continue;
          best = {left, top, right: left + w, bottom: top + h};
          distance = d;
        }
        if (distance === 0) break;
      }
      if (!best) {
        element.hidden = true;
        continue;
      }
      occupied.push(best);
      element.style.left = best.left + "px";
      element.style.top = best.top + "px";
    }
  }

  function positionMapLabels(holding, movingLabels) {
    const mobile = mobileLayout.matches;
    const {width, height} = renderer.view;
    const labels = [holdingPinPosition, ...mapPins, ...mapSigns].map(({x, y, z, element, decorative, section}) => {
      const [left, top] = renderer.project(x, y, z);
      if (section === "entrance" && flow.entrance.length) decorative = false;
      element.hidden = left < 18 || top < 19 || left > width - 18 || top > height - 18 ||
        (decorative && (mobile || width < 520)) ||
        (element === holdingPin && (shiftComplete() || !holding || (!mobile && (left < 90 || left > width - 90))));
      return {element, decorative, left, top};
    }).concat(movingLabels);
    placeMapLabels(labels);
  }

  function draw() {
    if (!renderer || (mobileLayout.matches && game.dataset.mobileView === "operations")) return;
    if (!plannerPanel.hidden) {
      terminalPlanner.draw();
      return;
    }
    // The map may have been hidden behind Operations when the viewport changed.
    const {view} = renderer;
    if (view.width !== canvas.clientWidth || view.height !== canvas.clientHeight) {
      if (isFitted(view)) fit();
      else if (view.zoom > maxMapZoom()) zoom(1);
    }
    const holding = flightAtHoldingPoint();
    const aircraft = state.flights.filter(flight => !isArriving(flight) || flight.stage === "inbound" || flight === holding)
      .map(flight => ({mesh: planes[flight.aircraft.airline], ...aircraftPosition(flight), flightId: flight.id, flight}));
    const moving = aircraft.slice();
    const selectedAircraft = aircraft.find(object => object.flightId === state.selected);
    const carTravel = state.now * 2.4;
    for (const vehicle of scene.traffic) {
      const distance = (vehicle.offset + carTravel) % vehicle.span - vehicle.span / 2;
      moving.push({...vehicle, x: vehicle.x + distance * vehicle.dx, z: vehicle.z + distance * vehicle.dz});
    }
    const people = airport.passengerActors(scene.outfits, occupancy, scene.claimedLuggage, scene.securityTray, state.now);
    if (!shiftComplete()) {
      const staffedFlights = state.flights.filter(flight => boardingOpen(flight) ||
        ["deplaning", "boarding", "closing"].includes(flight.stage));
      people.push(...airport.staffActors(scene.staff, flow, staffedFlights, state.now));
    }
    for (const {person, flight} of occupancy.security) {
      if (flight.id !== state.selected) continue;
      const [x, y, z] = person.position;
      moving.push({mesh: scene.securityHighlight, x, y, z, castShadow: false});
    }
    for (const type of Object.keys(counterMarkers)) {
      for (const bank of flow[type]) {
        const [x, z] = airportLayouts.stationPoint(bank, bank.x, bank.front - airport.terminalPaths[type].front);
        moving.push({mesh: counterMarkers[type][bank.status], x, z, angle: (bank.turn ?? 0) * Math.PI / 2,
          castShadow: bank.status === "closed"});
      }
    }
    const gate = gates[selectedGate()];
    if (gate) moving.push({mesh: scene.highlight, x: gate.frame.x, z: gate.frame.z, angle: gate.angle, castShadow: false});
    const luggage = baggage.actors(state.luggage, scene.luggage, scene.baggageLoader, scene.baggageTrain, state.now);
    renderer.render([...scene.fixed, ...moving, ...people, ...luggage], undefined, scene.fixed.length);
    showAircraftSelection(selectedAircraft);
    positionMapLabels(holding, drawAircraftDelays(shiftComplete() ? [] : aircraft));
  }

  function togglePause() {
    if (shiftComplete()) return;
    state.paused = !state.paused;
    paint();
    saveShift();
  }

  $("#flights-tab").addEventListener("click", () => notifyTab("flights"));
  $("#schedule-tab").addEventListener("click", () => notifyTab("schedule"));
  $("#terminal-tab").addEventListener("click", () => notifyTab("terminal"));
  $("#claim-alert").addEventListener("click", () => revealBaggageClaim());
  $("#show-baggage").addEventListener("click", () => revealBaggageClaim());
  $("#claim-flights").addEventListener("click", event => {
    const button = event.target.closest("[data-claim-flight]");
    if (!button || shiftComplete()) return;
    const {claimFlight} = button.dataset;
    if (!baggage.toggleClaimPriority(state.luggage, claimFlight)) return;
    announce(state.luggage.claimPriority === claimFlight ? claimFlight + " prioritised for the next carousel."
      : "Carousel priority cleared for " + claimFlight + ".");
    returnToMapAfter("claim");
    paint();
    saveShift();
  });
  $("#all-staffing").addEventListener("click", () => {
    notifyTab("terminal");
    $("#terminal-title").focus();
  });
  for (const alert of $("#flight-alerts").querySelectorAll('[title="Open flight"]')) {
    alert.addEventListener("click", () => {
      const id = alert.dataset.flight;
      if (!id) return;
      select(id);
      if (mobileLayout.matches) showMobileView("operations");
      revealFlight();
    });
  }
  $("#show-map").addEventListener("click", () => showMobileView("map"));
  $("#show-operations").addEventListener("click", () => showMobileView("operations"));
  mobileLayout.addEventListener("change", () => { mapAction = null; });
  $("#flight-action").addEventListener("click", command);
  $("#close-boarding").addEventListener("click", closeSelectedBoarding);
  $("#pause-toggle").addEventListener("click", togglePause);
  $("#view-report").addEventListener("click", showShiftReport);
  $("#close-report").addEventListener("click", () => report.close());
  function beginNextDay() {
    if (!nextOpening) return;
    const {day, cash, seed, overnightAircraft, upgrades, placements, contracts} = nextOpening;
    const layoutChanged = purchasedUpgrades !== upgrades || currentOpening.placements !== placements ||
      gateLayoutRevision !== currentGateLayoutRevision || legacySortingBelt;
    openingSaved = saveOpening(nextOpening);
    completedCheckpoint = undefined;
    currentOpening = nextOpening;
    nextOpening = null;
    if (layoutChanged) {
      purchasedUpgrades = upgrades;
      gateLayoutRevision = currentGateLayoutRevision;
      legacySortingBelt = false;
      airport = createAirport(airportLayouts.withUpgrades(purchasedUpgrades, {placements}));
      const gatesChanged = gates.length !== airport.gates.length || gates.some((gate, index) => gate.id !== airport.gates[index].id);
      gates = airport.gates;
      Object.assign(holdingPosition, airport.holdingPosition);
      holdingPinPosition.x = holdingPosition.x;
      holdingPinPosition.z = holdingPosition.z;
      outboundRoutes = gates.map(outboundRoute);
      inboundRoutes = gates.map(inboundRoute);
      if (gatesChanged) {
        gateOptions = buildGateOptions();
        buildLoungeCounts();
      }
      if (renderer) mapPins.forEach(({element}) => element.remove());
      mapPins = gates.map(makeMapPin);
      passengerFlow = createPassengerFlow(airport);
      baggage = createBaggage(airport, baggageCreditGraceMinutes * secondsPerMinute);
      if (renderer) {
        scene = airport.scene();
        counterMarkers = buildCounterMarkers();
      }
      mapSigns.forEach(({element}) => element.remove());
      mapSigns = buildMapSigns();
    }
    state = createShift(day, overnightAircraft, cash, seed, contracts);
    lastAutosave = state.playTime;
    saveWarning = false;
    scheduleRows = buildScheduleRows();
    flow = passengerFlow.create();
    buildStaffingIndicators();
    occupancyDirty = true;
    $("#upcoming").open = false;
    report.close();
    $(".panel-body").scrollTop = 0;
    showMobileView("map");
    fit();
    announce(!openingSaved ? "Progress could not be saved. Keep this tab open to carry on."
      : overnightAircraft.length ? "Terminal open. Overnight aircraft are at their gates."
        : "Terminal open. Awaiting the first aircraft.");
    paint();
    (mobileLayout.matches ? $("#show-operations") : $("#flights-tab")).focus({preventScroll: true});
  }
  startNextDay.addEventListener("click", beginNextDay);
  $("#continue-shift").addEventListener("click", beginNextDay);
  report.addEventListener("close", () => {
    if (!shiftComplete() || report.open || !plannerPanel.hidden || contractDialog.open || tomorrowDialog.open) return;
    if (mobileLayout.matches) showMobileView("operations");
    $("#view-report").focus();
  });
  function changeStaffing(type, action, fromFlight = false) {
    if (shiftComplete()) return;
    const bank = action === "open" ? passengerFlow.openCounter(flow, type) : passengerFlow.closeCounter(flow, type);
    if (!bank) return;
    const label = counterNames[type] + " " + (flow[type].indexOf(bank) + 1);
    announce(label + (bank.status === "closing" ? " will close after its queue clears." : " is now " + bank.status + "."));
    occupancyDirty = true;
    if (fromFlight) returnToMapAfter("flight", state.selected);
    else returnToMapAfter("staffing", type);
    paint();
    saveShift();
  }
  function buildStaffingIndicators() {
    for (const type of Object.keys(staffingRates)) {
      $("#staffing-" + type + " .staffing-lanes").innerHTML = flow[type].map((_, index) =>
        "<li><span>" + (type === "checkIn" ? "Station " : "Lane ") + (index + 1) + "</span><strong></strong></li>").join("");
    }
  }

  buildStaffingIndicators();
  for (const type of Object.keys(staffingRates)) {
    const panel = $("#staffing-" + type);
    for (const action of ["open", "close"]) {
      panel.querySelector('[data-staffing="' + action + '"]').addEventListener("click", () => changeStaffing(type, action));
    }
  }
  const flightUpgrade = $("#flight-upgrade");
  flightUpgrade.addEventListener("click", () => changeStaffing("security", "open", true));
  $("#fast-forward-toggle").addEventListener("click", () => {
    state.speed = state.speed === fastForwardSpeed ? 1 : fastForwardSpeed;
    paint();
    saveShift();
  });
  debugSkipDay.hidden = !debugEnabled;
  debugSkipDay.addEventListener("click", () => {
    if (!debugEnabled || shiftComplete()) return;
    const creditThrough = state.now;
    state.now = curfewAt;
    closeAtCurfew(creditThrough);
  });
  function zoom(factor, anchor) {
    if (!renderer) return;
    const {view} = renderer;
    const next = Math.max(.65, Math.min(maxMapZoom(), view.zoom * factor));
    if (next === view.zoom) return;
    const [x, y] = anchor ?? [view.width / 2, view.height / 2];
    const multiplier = next / view.zoom - 1;
    view.x += (view.width * .495 + view.x - x) * multiplier;
    view.y += (view.height * .51 + view.y - y) * multiplier;
    view.zoom = next;
    requestDraw = true;
  }
  function maxMapZoom() {
    if (!plannerPanel.hidden) return 11;
    return mobileLayout.matches ? 5.2 : 2.7;
  }
  function mapFitZoom() {
    return mobileLayout.matches && window.innerHeight > window.innerWidth ? 1.82 : 1;
  }
  function fit() {
    if (!plannerPanel.hidden) terminalPlanner.fit();
    else if (renderer) {
      renderer.fit(airport.mapBounds, fittedZoom);
      fittedView = {...renderer.view};
    }
    requestDraw = true;
  }
  function isFitted(view) {
    return view?.zoom === fittedView.zoom && view.x === fittedView.x && view.y === fittedView.y && view.turn === fittedView.turn;
  }
  function turnCamera(step) {
    if (!renderer || (mobileLayout.matches && game.dataset.mobileView === "operations")) return;
    const editing = !plannerPanel.hidden;
    const airportView = editing ? previousMapView.camera : renderer.view;
    const wasFitted = isFitted(airportView);
    renderer.turnCamera(step);
    if (editing) {
      renderer.turnCamera(step, airportView);
      terminalPlanner.cameraTurned();
    }
    if (wasFitted) fittedView = {...airportView};
    canvas.removeAttribute("data-aircraft-hover");
    requestDraw = true;
  }
  $("#zoom-in").addEventListener("click", () => zoom(1.22));
  $("#zoom-out").addEventListener("click", () => zoom(1 / 1.22));
  for (const [id, step] of [["rotate-view-left", -1], ["rotate-view-right", 1]]) {
    const button = $("#" + id);
    button.disabled = !renderer;
    button.addEventListener("click", () => turnCamera(step));
  }
  $("#reset-view").addEventListener("click", fit);
  if (renderer) {
    const pointers = new Map();
    const dragThreshold = point => point.touch && !plannerPanel.hidden ? 10 : 6;
    const touchOffsets = [[8, 0], [-8, 0], [0, 8], [0, -8]];
    let tapOrigin = null;

    function mapPoint(event) {
      const rect = canvas.getBoundingClientRect();
      return {x: event.clientX - rect.left, y: event.clientY - rect.top};
    }

    function aircraftAt({x, y}, touch) {
      const hit = renderer.pickAircraft(x, y);
      if (hit || !touch) return hit;
      for (const [dx, dy] of touchOffsets) {
        const nearby = renderer.pickAircraft(x + dx, y + dy);
        if (nearby) return nearby;
      }
      return null;
    }

    function pan(dx, dy, pointer) {
      const {view} = renderer;
      const range = Math.max(1.5, view.zoom * .55);
      view.x = Math.max(-view.width * range, Math.min(view.width * range, view.x + dx));
      view.y = Math.max(-view.height * range, Math.min(view.height * range, view.y + dy));
      if (!plannerPanel.hidden) terminalPlanner.pan(pointer);
      requestDraw = true;
    }

    canvas.addEventListener("wheel", event => {
      event.preventDefault();
      const {x, y} = mapPoint(event);
      zoom(Math.exp(-Math.max(-72, Math.min(72, event.deltaY)) * .003), [x, y]);
    }, {passive: false});
    $("#map").addEventListener("pointerdown", event => {
      const touch = event.pointerType === "touch";
      // The label hit areas cover much of the terminal on a phone. Let the
      // canvas handle the gesture and activate the shortcut only for a tap.
      const shortcut = touch && event.target.closest(".map-labels button");
      if (event.target !== canvas && !shortcut) return;
      const panOnly = event.button === 1 && !plannerPanel.hidden;
      if ((!panOnly && event.button !== 0) || pointers.size >= 2 ||
        (pointers.size && (!touch || !pointers.values().next().value.touch))) return;
      const point = {...mapPoint(event), touch};
      pointers.set(event.pointerId, point);
      tapOrigin = !panOnly && pointers.size === 1 ? {...point, shortcut,
        flightId: !touch && plannerPanel.hidden ? aircraftAt(point, false) : null} : null;
      if (!plannerPanel.hidden) {
        if (tapOrigin) tapOrigin.wing = terminalPlanner.beginWingDrag(point);
        else terminalPlanner.cancelWingDrag();
      }
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", event => {
      const point = pointers.get(event.pointerId);
      const next = mapPoint(event);
      if (!point) {
        if (!pointers.size && event.pointerType !== "touch") {
          if (!plannerPanel.hidden) terminalPlanner.hover(next);
          else if (event.pointerType === "mouse") canvas.toggleAttribute("data-aircraft-hover", Boolean(aircraftAt(next, false)));
        }
        return;
      }
      const dx = next.x - point.x, dy = next.y - point.y;
      if (pointers.size === 2) {
        const [first, second] = pointers.values();
        const other = point === first ? second : first;
        const distance = Math.hypot(point.x - other.x, point.y - other.y);
        const nextDistance = Math.hypot(next.x - other.x, next.y - other.y);
        if (distance > 0 && nextDistance > 0) {
          zoom(nextDistance / distance, [(point.x + other.x) / 2, (point.y + other.y) / 2]);
        }
        pan(dx / 2, dy / 2);
      } else {
        if (tapOrigin && Math.hypot(dx, dy) < dragThreshold(tapOrigin)) return;
        // Only a drag starting on the selected wall in Add wing mode draws floor.
        if (tapOrigin?.wing) {
          tapOrigin.drewWing = true;
          terminalPlanner.dragWing(next);
        } else {
          tapOrigin = null;
          pan(dx, dy, next);
        }
      }
      Object.assign(point, next);
    });
    canvas.addEventListener("pointerup", event => {
      if (!pointers.delete(event.pointerId)) return;
      const origin = tapOrigin;
      tapOrigin = null;
      if (!origin) return;
      const point = mapPoint(event);
      const moved = Math.hypot(point.x - origin.x, point.y - origin.y) >= dragThreshold(origin);
      if (origin.wing && (origin.drewWing || moved)) {
        terminalPlanner.endWingDrag(point);
        return;
      }
      if (moved) return;
      if (origin.shortcut) {
        origin.shortcut.click();
        return;
      }
      if (!plannerPanel.hidden) {
        terminalPlanner.tap(point, origin.touch);
        return;
      }
      const flightId = origin.touch ? aircraftAt(point, true) : origin.flightId;
      if (state.flights.some(flight => flight.id === flightId)) selectFromMap(flightId);
    });
    function cancelPointer(event) {
      if (pointers.delete(event.pointerId)) {
        if (tapOrigin?.wing) terminalPlanner.cancelWingDrag();
        tapOrigin = null;
      }
    }
    canvas.addEventListener("pointercancel", cancelPointer);
    canvas.addEventListener("lostpointercapture", cancelPointer);
    canvas.addEventListener("pointerleave", event => {
      if (!plannerPanel.hidden) terminalPlanner.clearHover(event.pointerType === "touch");
      canvas.removeAttribute("data-aircraft-hover");
    });
  }
  window.addEventListener("keydown", event => {
    if (report.open || contractDialog.open || tomorrowDialog.open || resetDialog.open ||
        event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    if (!plannerPanel.hidden && event.key === "Escape") {
      if ($("#planner-discard").open) return;
      event.preventDefault();
      if (!terminalPlanner.cancelPlacement()) terminalPlanner.requestClose(closePlanner);
      return;
    }
    if (!plannerPanel.hidden && event.code === "Space") return;
    if (event.code === "Space" && !["BUTTON", "INPUT", "TEXTAREA"].includes(event.target.tagName)) {
      event.preventDefault();
      togglePause();
    }
    if (event.key === "+" || event.key === "=") zoom(1.22);
    if (event.key === "-") zoom(1 / 1.22);
    if (event.key === "0") fit();
    const key = event.key.toLowerCase();
    if (!$("#planner-discard").open && !event.target.isContentEditable &&
        !["INPUT", "SELECT", "TEXTAREA"].includes(event.target.tagName) && (key === "q" || key === "e")) {
      event.preventDefault();
      turnCamera(key === "q" ? -1 : 1);
    }
  });
  let fittedZoom = mapFitZoom();
  let fittedView = {x: 0, y: 0, zoom: fittedZoom, turn: 0};
  let requestDraw = true;
  let lastFrame = performance.now(), lastPaint = 0, lastDraw = 0;
  window.addEventListener("resize", () => {
    fittedZoom = mapFitZoom();
    requestDraw = true;
  });
  function frame(timestamp) {
    update(Math.max(0, Math.min(.15, (timestamp - lastFrame) / 1000)));
    lastFrame = timestamp;
    if (state.playTime - lastAutosave >= autosaveInterval) saveShift();
    const drawDue = requestDraw || (!shiftComplete() && !state.paused && timestamp - lastDraw >= 32);
    if ((drawDue || !renderer) && (occupancyDirty || (!state.paused && timestamp - lastPaint > 160))) {
      paint();
      lastPaint = timestamp;
    }
    if (drawDue) {
      draw();
      lastDraw = timestamp;
      requestDraw = false;
    }
    requestAnimationFrame(frame);
  }
  // Updating the scene once on paused commands keeps gate highlights and the checkpoint in sync.
  document.addEventListener("click", () => { requestDraw = true; });
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveShift(); });
  window.addEventListener("pagehide", saveShift);
  $("#objective-curfew").textContent = "Operating day · Curfew " + formatTime(curfewMinutes);
  $("#claim-credit-rule").textContent = currency.format(baggageCreditPerPassengerMinute) + " per passenger-minute after " +
    baggageCreditGraceMinutes + " min waiting for a free carousel once the bag is ready.";
  if (restoredNextOpening) announce(formatDay(state.day) + " shift report restored.");
  else if (restoredShift) announce(formatDay(state.day) + " restored at " + formatTime(clockMinutes(state.now)) + ".");
  else if (savedOpening) announce(formatDay(savedOpening.day) + " restored at opening.");
  fit();
  paint();
  if (restoredNextOpening) showShiftReport();
  requestAnimationFrame(frame);
})();
