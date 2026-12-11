"use strict";

function createTerminalPlanner(panel, canvas, renderer, save, requestRender) {
  const {starter, withUpgrades, planningItems, placementArea, placementProblem, movePlacement, constructionCost,
    upgrades: capacityUpgrades, placementsForUpgrade, layoutAdditions, repeatableAdditions, capacityIds, gateLayoutsForSeats} = airportLayouts;
  const {Mesh} = world;
  const control = id => panel.querySelector("#planner-" + id);
  const inspector = control("inspector"), catalogue = control("catalogue"), gateLayouts = control("gate-layouts");
  const cancel = control("cancel-placement"), feedback = control("feedback"), apply = control("apply"), undo = control("undo");
  const moveButton = control("move"), rotateButton = control("rotate"), removeButton = control("remove");
  const tray = control("tray"), buildButton = control("build"), categories = control("categories");
  const tip = control("tip"), pin = control("pin"), redo = control("redo"), turnButton = control("turn");
  const discard = control("discard"), terminalButton = document.getElementById("planner-terminal");
  let category = "terminal", demolish, future, draftCost, selectionPoint;
  const currency = new Intl.NumberFormat("en-US", {style: "currency", currency: "USD", maximumFractionDigits: 0});
  const gridOriginX = starter.checkIn.banks[0].x;
  const gridStepX = .6, gridStepZ = .5;
  const {floor} = starter.terminal;
  const lift = .9;
  const protectedTypes = new Set(["wall", "runway", "taxiway", "taxiLink", "road", "parking", "tower"]);
  const stationaryAxisTypes = new Set(["runway", "taxiway", "taxiLink"]);
  const protectedItem = item => protectedTypes.has(item.type) && item.id !== "wall-screened";
  const thumbnails = new Map();
  let budget, parked, applied, draft, history, selected, selectedId;
  let placedItems, drawnDraft, airportObjects, sceneObjects, focus;
  let grab, pending, wallTool, wallPreview, dropPreview, lastPointer, catalogueKey;

  function plan(upgrades, placements = {}) {
    return {upgrades, placements, layout: withUpgrades(upgrades, {placements})};
  }

  function load(opening, dayLabel) {
    budget = opening.cash;
    applied = plan(opening.upgrades, opening.placements);
    draft = applied;
    parked = new Set(opening.overnightAircraft.map(({gate, gateId}) => gateId ?? applied.layout.gates[gate]?.id));
    history = [];
    future = [];
    demolish = false;
    tray.hidden = true;
    terminalButton.hidden = false;
    selectedId = null;
    panel.querySelector("#planner-opening").textContent = dayLabel;
    panel.hidden = false;
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-keyshortcuts", "Space ArrowLeft ArrowRight ArrowUp ArrowDown R Delete B W X Escape Control+Z Control+Shift+Z");
    paint();
  }

  function frame(x, z, width, depth, y = floor) {
    const vw = Math.max(1, canvas.clientWidth), vh = Math.max(1, canvas.clientHeight);
    renderer.view.zoom = Math.min(vw / width, vh / depth) / Math.min(vw / 151, vh / 89);
    focus = [x, y, z];
    requestRender();
  }

  function fit() {
    const {terminal, baggageClaim, airfield, assets} = draft.layout;
    const left = Math.min(-52, terminal.left - 4), right = Math.max(52, baggageClaim.outerX + 4);
    const back = airfield.runwayZ - 9;
    const front = Math.max(terminal.front + 5, assets.parking.z + (assets.parking.turn % 2 ? assets.parking.width : assets.parking.depth) / 2 + 4);
    frame((left + right) / 2, (back + front) / 2, right - left + 10, (right - left + front - back) * .46);
  }

  function focusTerminal() {
    const {terminal, baggageClaim} = draft.layout;
    const width = baggageClaim.outerX - terminal.left;
    const depth = terminal.front - terminal.back;
    frame((terminal.left + baggageClaim.outerX) / 2, (terminal.front + terminal.back) / 2,
      (width + depth) * .86, (width + depth) * .51 + 12);
  }

  function focusSelection() {
    if (!selected) return;
    selectionPoint = null;
    const {x, z, offsetX, offsetZ, width, depth, ground} = selected;
    frame(x + offsetX, z + offsetZ, Math.max(24, (width + depth) * .86),
      Math.max(17, (width + depth) * .52), ground ? 0 : floor);
  }

  function footprint(item, color) {
    const {offsetX, offsetZ, width, depth, ground} = item;
    const left = offsetX - width / 2, right = offsetX + width / 2;
    const back = offsetZ - depth / 2, front = offsetZ + depth / 2;
    const height = ground ? .067 : floor + .091;
    const mesh = new Mesh();
    return color ? mesh.path([[left, back], [right, back], [right, front], [left, front], [left, back]], .14, height, color)
      : mesh.rect(offsetX, height, offsetZ, width, depth, "#ffffff");
  }

  function draw() {
    const objects = [...sceneObjects];
    if (grab && dropPreview) {
      const {x, z, dx, dz, outline} = dropPreview;
      if (!dropPreview.outside) objects.push({mesh: outline, x, z, castShadow: false, guide: true});
      for (const model of grab.models) {
        objects.push({...model, stationId: undefined, x: (model.x ?? 0) + dx, y: (model.y ?? 0) + lift,
          z: (model.z ?? 0) + dz, guide: true});
      }
    }
    if (wallPreview) {
      const {start, end, issue} = wallPreview;
      const color = issue ? "#d0604d" : "#ffb74a";
      const mesh = start.x === end.x && start.z === end.z ? new Mesh().rect(start.x, floor + .1, start.z, .5, .5, color)
        : new Mesh().line([start.x, start.z], [end.x, end.z], .27, floor + .11, color);
      objects.push({mesh, castShadow: false, guide: true});
    }
    renderer.render(objects, focus);
    focus = undefined;
    if (!inspector.hidden) positionInspector();
  }

  function nextNumber(prefix) {
    let index = 1;
    while (draft.placements[prefix + index] && !draft.placements[prefix + index].removed) index++;
    return prefix + index;
  }

  function additionOptions() {
    const types = new Set();
    const amenities = Object.entries(layoutAdditions).filter(([id, item]) => {
      if ((draft.placements[id] && !draft.placements[id].removed) || types.has(item.type)) return false;
      types.add(item.type);
      return true;
    });
    return [...Object.entries(capacityUpgrades).filter(([type]) => !draft.upgrades[type] || draft.placements[capacityIds[type]]?.removed)
      .map(([type, offer]) => [type, {label: offer.name, price: applied.upgrades[type] && !applied.placements[capacityIds[type]]?.removed ? 0 : offer.price}]),
    ...amenities, ...Object.entries(repeatableAdditions)];
  }

  function modelsFrom(plan, id) {
    return createAirport(plan.layout).terminalScene().filter(model => model.stationEquipment &&
      (model.stationId === id || (id === "extra-restrooms" && model.stationId?.startsWith(id + "-stall-"))));
  }

  function prospectiveBuild(key) {
    const old = draft.placements;
    if (Object.hasOwn(capacityUpgrades, key)) {
      const id = capacityIds[key];
      const upgrades = {...draft.upgrades, [key]: capacityUpgrades[key].site.id};
      const restored = {...old};
      delete restored[id];
      const locations = draft.upgrades[key] ? restored : placementsForUpgrade(upgrades, restored, key);
      if (locations === null && key === "gate") return null;
      return {id, plan: plan(upgrades, locations ?? restored), key};
    }
    const id = Object.hasOwn(repeatableAdditions, key) ? nextNumber(key + "-new-") : key;
    const locations = {...old, [id]: {x: 0, z: key === "tree" ? 49 : 14}};
    if (id === "extra-restrooms") {
      for (const child of [id + "-stall-1", id + "-stall-2"]) delete locations[child];
    }
    return {id, plan: plan(draft.upgrades, locations), key};
  }

  function finishCataloguePreview(key) {
    if (thumbnails.has(key)) return thumbnails.get(key);
    let source = control("thumbnail-source");
    try {
      if (!source) {
        source = document.createElement("canvas");
        source.id = "planner-thumbnail-source";
        source.className = "planner-thumbnail-source";
        source.setAttribute("aria-hidden", "true");
        panel.append(source);
        source.previewRenderer = world.createRenderer(source);
      }
      const build = prospectiveBuild(key);
      const items = build && planningItems(build.plan.layout);
      const item = items?.find(item => item.id === build.id);
      const models = item && modelsFrom(build.plan, build.id);
      if (!models?.length || !source.previewRenderer) return null;
      const preview = source.previewRenderer;
      const width = Math.max(6, item.width + item.depth + (item.type === "gate" ? 7 : 1.6));
      preview.view.zoom = 141 / width;
      const level = item.ground ? .8 : item.type === "tree" ? 1.1 : floor + .75;
      preview.render(models, [item.x + item.offsetX, level, item.z + item.offsetZ]);
      const image = source.toDataURL("image/png");
      thumbnails.set(key, image);
      return image;
    } catch {
      return null;
    }
  }

  function paintCatalogue() {
    buildButton.setAttribute("aria-expanded", String(!tray.hidden));
    if (tray.hidden) return;
    const options = additionOptions().filter(([id]) => category === (Object.hasOwn(capacityUpgrades, id)
      ? "terminal" : Object.hasOwn(layoutAdditions, id) ? "amenities" : "scenery"));
    for (const button of categories.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.category === category));
    }
    const key = category + options.map(([id, offer]) => id + offer.price).join("|");
    if (key !== catalogueKey) {
      catalogueKey = key;
      catalogue.replaceChildren(...options.map(([id, {label, price}]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "planner-tile";
        button.dataset.build = id;
        const image = document.createElement("img");
        image.alt = "";
        const src = finishCataloguePreview(id);
        if (src) image.src = src;
        const name = document.createElement("strong");
        name.textContent = label;
        const amount = document.createElement("small");
        amount.textContent = currency.format(price);
        button.append(image, name, amount);
        return button;
      }));
      if (!options.length) catalogue.textContent = "All items in this category have been built.";
      catalogue.scrollLeft = 0;
    }
    options.forEach(([, {price}], index) => {
      const tile = catalogue.children[index];
      const short = price + draftCost - budget;
      tile.lastChild.toggleAttribute("data-invalid", short > 0);
      tile.title = short > 0 ? "Preview only · " + currency.format(short) + " over budget" : "Place on the map";
    });
  }

  // Position the actions against the same point on the model as the camera moves.
  function positionInspector() {
    const {x, z, offsetX, offsetZ, ground} = selected;
    const anchor = selectionPoint ?? {x: x + offsetX, z: z + offsetZ};
    const [px, py] = renderer.project(anchor.x, ground ? 0 : floor, anchor.z);
    const {width, height} = renderer.view;
    const top = panel.querySelector("header").offsetHeight + 8;
    const bottom = panel.querySelector(".planner-bottom").offsetTop - 9;
    pin.hidden = px < 0 || px > width || py < top || py > bottom;
    pin.style.left = px + "px";
    pin.style.top = py + "px";
    const w = inspector.offsetWidth, h = inspector.offsetHeight;
    const left = width <= 650 ? (width - w) / 2 : Math.max(8, Math.min(width - w - 8, px - w / 2));
    const above = py - h - 28;
    const y = width <= 650 ? bottom - h : above >= top ? above : py + 24;
    inspector.style.left = left + "px";
    inspector.style.top = Math.max(top, Math.min(y, bottom - h)) + "px";
  }

  function showTip(point, message, invalid = false) {
    tip.hidden = !message;
    if (!message) return;
    if (tip.textContent !== message) tip.textContent = message;
    tip.toggleAttribute("data-invalid", invalid);
    const {width, height} = renderer.view;
    const x = point.x + 19 + tip.offsetWidth > width ? point.x - tip.offsetWidth - 18 : point.x + 19;
    const y = point.y < 100 + tip.offsetHeight ? point.y + 24 : point.y - tip.offsetHeight - 15;
    tip.style.left = Math.max(6, x) + "px";
    tip.style.top = Math.min(height - tip.offsetHeight - 8, y) + "px";
  }

  function previewPrice(candidate) {
    const cost = constructionCost(applied, candidate);
    const change = cost - draftCost;
    return cost > budget && cost > 0 ? currency.format(cost - budget) + " over budget"
      : change ? currency.format(change) : "Free";
  }

  function setMessage(message, rejected = false) {
    feedback.textContent = message;
    feedback.toggleAttribute("data-invalid", rejected);
  }

  function paint(message = "", rejected = false) {
    if (drawnDraft !== draft) {
      placedItems = planningItems(draft.layout).filter(item => !item.hidden);
      const pickups = placedItems.map(item => ({mesh: footprint(item), x: item.x, z: item.z, stationId: item.id, pickOnly: true}));
      airportObjects = [...createAirport(draft.layout).terminalScene(), ...pickups];
      drawnDraft = draft;
    }
    selected = pending?.item ?? grab?.item ?? placedItems.find(item => item.id === selectedId);
    sceneObjects = grab && !pending ? airportObjects.filter(object => object.stationId !== selectedId) : airportObjects;
    canvas.toggleAttribute("data-placing", Boolean(grab || wallTool));
    canvas.removeAttribute("data-station-hover");
    const busy = Boolean(grab || wallTool || demolish);
    cancel.hidden = !busy;
    const continuing = wallTool?.continuing || pending?.continuing || demolish;
    cancel.lastChild.textContent = continuing ? "Finish" : "Cancel";
    cancel.title = continuing ? "Finish (Esc)" : "Cancel (Esc)";
    cancel.querySelector("use").setAttribute("href", continuing ? "#tool-check" : "#tool-close");
    tip.hidden = pin.hidden = true;
    inspector.hidden = !selected || busy || !tray.hidden;
    control("selection").textContent = selected?.label ?? "";
    const redraw = selected?.type === "wall" || selected?.type === "partition";
    moveButton.querySelector("span").textContent = moveButton.title = redraw ? "Redraw" : "Move";
    moveButton.querySelector("use").setAttribute("href", redraw ? "#tool-edit" : "#tool-move");
    rotateButton.hidden = !selected?.rotations;
    turnButton.hidden = !grab || !selected?.rotations;
    removeButton.hidden = !selected || protectedItem(selected);
    gateLayouts.hidden = selected?.type !== "gate" || inspector.hidden;
    for (const [id, pressed] of [["select", !busy && tray.hidden], ["build", !tray.hidden || !!pending],
      ["draw-wall", !!wallTool], ["demolish", demolish]]) {
      control(id).setAttribute("aria-pressed", String(pressed));
    }
    if (!gateLayouts.hidden) {
      gateLayouts.replaceChildren(...Object.entries(gateLayoutsForSeats).map(([id, label]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.title = label;
        button.dataset.seating = id;
        const seats = {standard: 24, compact: 12, open: 0}[id];
        button.textContent = label.split(" ")[0] + " · " + seats;
        button.setAttribute("aria-label", label + " · " + seats + " seats");
        button.setAttribute("aria-pressed", String(selected.seating === id));
        return button;
      }));
    }
    const issue = placementProblem(draft.layout);
    draftCost = constructionCost(applied, draft);
    paintCatalogue();
    const shortfall = draftCost > 0 ? Math.max(0, draftCost - budget) : 0;
    undo.disabled = !history.length;
    redo.disabled = !future.length;
    apply.disabled = Boolean((!continuing && (grab || wallTool?.start)) || issue || shortfall) || draft === applied;
    control("cost").textContent = currency.format(draftCost);
    control("budget").textContent = currency.format(budget - draftCost);
    control("budget").toggleAttribute("data-invalid", Boolean(shortfall));
    control("funds").hidden = !shortfall;
    control("funds").textContent = shortfall ? currency.format(shortfall) + " over budget. Undo or remove an item." : "";
    const hint = wallTool ? (wallTool.start ? "Choose the end point" : "Choose the start point · $180/m")
      : grab ? (pending ? "Place " : "Move ") + selected.label.toLowerCase()
      : demolish ? "Select items to remove" : !selected && tray.hidden ? "Select an item or drag it to move" : "";
    setMessage(message || issue || hint, rejected || Boolean(issue));
    requestRender();
  }

  function projectPoint({x, y}, height = floor) {
    const [worldX, , worldZ] = renderer.pointOnPlane(x, y, height);
    return {x: worldX, z: worldZ};
  }

  function snap(value, origin, step, min, max) {
    if (min >= max) return min;
    const first = Math.ceil((min - origin) / step - 1e-8), last = Math.floor((max - origin) / step + 1e-8);
    if (first > last) return Math.max(min, Math.min(max, value));
    const index = Math.round((value - origin) / step);
    return Number((origin + Math.min(last, Math.max(first, index)) * step).toFixed(3));
  }

  function abandonTool() {
    grab = pending = wallTool = wallPreview = dropPreview = lastPointer = null;
    demolish = false;
    tray.hidden = true;
    tip.hidden = true;
  }

  function commit(candidate, id = selectedId, message = "") {
    history.push(draft);
    future = [];
    selectionPoint = null;
    draft = candidate;
    selectedId = id;
    abandonTool();
    paint(message);
  }

  function candidateAt(position) {
    const base = pending?.plan ?? grab?.plan ?? draft;
    if (pending?.id === "extra-restrooms") {
      const shiftX = position.x - pending.item.x, shiftZ = position.z - pending.item.z;
      const root = base.placements[pending.id];
      return plan(base.upgrades, {...base.placements, [pending.id]: {x: root.x + shiftX, z: root.z + shiftZ}});
    }
    return plan(base.upgrades, movePlacement(base.layout, selected, position));
  }

  function updatePointer(point) {
    lastPointer = point;
    const {height, anchor, outlines} = grab;
    const position = projectPoint(point, height), lifted = projectPoint(point, height + lift);
    const targetX = pending ? position.x : selected.x + position.x - anchor.x;
    const targetZ = pending ? position.z : selected.z + position.z - anchor.z;
    const pose = pending ? {dx: lifted.x - selected.x, dz: lifted.z - selected.z} :
      {dx: lifted.x - anchor.x, dz: lifted.z - anchor.z};
    const {left, right, back, front, originX = gridOriginX, originZ, margin} = placementArea(selected, pending?.plan.layout ?? draft.layout);
    const fixedAxis = stationaryAxisTypes.has(selected.type);
    if (fixedAxis && selected.axis === "z") pose.dx = 0;
    if (fixedAxis && selected.axis === "x") pose.dz = 0;
    const outside = (!(fixedAxis && selected.axis === "z") && (targetX < left - margin || targetX > right + margin)) ||
      (!(fixedAxis && selected.axis === "x") && (targetZ < back - margin || targetZ > front + margin));
    const x = snap(targetX, originX, gridStepX, left, right), z = snap(targetZ, originZ, gridStepZ, back, front);
    if (feedback.hasAttribute("data-invalid")) {
      setMessage((pending ? "Place " : "Move ") + selected.label.toLowerCase());
    }
    if (!dropPreview || dropPreview.x !== x || dropPreview.z !== z || dropPreview.outside !== outside) {
      const unchanged = !pending && !grab.plan && Math.abs(x - selected.x) < 1e-8 && Math.abs(z - selected.z) < 1e-8;
      const candidate = !outside && (unchanged ? draft : candidateAt({x, z}));
      const zones = {plant: "inside the terminal", cafe: "in the café", carousel: "in baggage claim",
        claimSeats: "in baggage claim", security: "along the screening wall", gate: "along the gate side",
        checkIn: "in the check-in area", parking: "beyond the road", seating: "in the departure lounge"};
      const issue = outside ? "Place " + (zones[selected.type] ?? "within the construction area") + "." : placementProblem(candidate.layout);
      const key = issue ? "blocked" : "available";
      outlines[key] ??= footprint(selected, issue ? "#d0604d" : "#ffb74a");
      dropPreview = {x, z, outside, issue, candidate, price: issue || previewPrice(candidate), outline: outlines[key]};
    }
    Object.assign(dropPreview, pose);
    showTip(point, dropPreview.price, !!dropPreview.issue);
    requestRender();
  }

  function pickAt({x, y}, touch) {
    const hit = renderer.pickStation(x, y);
    if (hit || !touch) return hit;
    for (const [dx, dy] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) {
      const nearby = renderer.pickStation(x + dx, y + dy);
      if (nearby) return nearby;
    }
    return null;
  }

  function beginMove(id, point) {
    const item = placedItems.find(item => item.id === id);
    if (!item || item.type === "wall" || item.type === "partition") return false;
    const height = item.ground ? 0 : floor;
    abandonTool();
    selectedId = id;
    const models = airportObjects.filter(object => object.stationEquipment && object.stationId === id);
    grab = {height, anchor: point ? projectPoint(point, height) : {x: item.x, z: item.z}, models, outlines: {}};
    paint();
    if (point) updatePointer(point);
    return true;
  }

  function pickUp(point, touch = false) {
    return !demolish && !wallTool && (Boolean(grab) || beginMove(pickAt(point, touch), point));
  }

  function startBuild(key, continuing = false) {
    abandonTool();
    selectedId = null;
    const build = prospectiveBuild(key);
    if (!build) {
      paint("Make room for the expanded concourse before adding this gate.", true);
      return;
    }
    const items = planningItems(build.plan.layout);
    const item = items.find(item => item.id === build.id);
    pending = {...build, item, continuing};
    grab = {height: item.ground ? 0 : floor, models: modelsFrom(build.plan, build.id), outlines: {}};
    paint();
    canvas.focus({preventScroll: true});
  }

  function drop(point) {
    if (!grab) return;
    updatePointer(point);
    const {candidate, issue} = dropPreview;
    if (issue) {
      setMessage(issue, true);
      return;
    }
    if (candidate === draft) {
      cancelPlacement();
      return;
    }
    const id = pending?.id === "extra-restrooms" ? pending.id + "-stall-1" : selected.id;
    const repeat = pending && Object.hasOwn(repeatableAdditions, pending.key) && pending.key;
    commit(candidate, id);
    if (repeat) startBuild(repeat, true);
  }

  function wallPoint(point) {
    const {x, z} = projectPoint(point);
    return {x: Math.round(x * 2) / 2, z: Math.round(z * 2) / 2};
  }

  function wallAt(point) {
    const end = wallPoint(point);
    const start = wallTool.start ?? end;
    const replacement = wallTool.replacement;
    const alongX = replacement?.type === "wall" ? replacement.axis === "z" : Math.abs(end.x - start.x) >= Math.abs(end.z - start.z);
    if (alongX) end.z = start.z;
    else end.x = start.x;
    if (!wallTool.start || Math.hypot(end.x - start.x, end.z - start.z) < 1) return {start, end, issue: "Draw a wall at least 1 m long."};
    let candidate;
    if (replacement?.type === "wall") {
      const {left, right, back, front, originX = gridOriginX, originZ} = placementArea(replacement, draft.layout);
      const outside = replacement.axis === "x" ? start.x < left - .35 || start.x > right + .35 : start.z < back - .35 || start.z > front + .35;
      if (outside) return {start, end, issue: "Mark the wall within its allowed expansion area."};
      const position = replacement.axis === "x"
        ? {x: snap(start.x, originX, gridStepX, left, right), z: replacement.z}
        : {x: replacement.x, z: snap(start.z, originZ, gridStepZ, back, front)};
      candidate = plan(draft.upgrades, movePlacement(draft.layout, replacement, position));
    } else {
      candidate = plan(draft.upgrades, {...draft.placements, [wallTool.id]: {...start, endX: end.x, endZ: end.z}});
    }
    return {start, end, candidate, issue: placementProblem(candidate.layout)};
  }

  function startWall(replacement) {
    abandonTool();
    if (!replacement) selectedId = null;
    wallTool = {id: replacement?.id ?? nextNumber("partition-"), replacement, start: null};
    paint(replacement?.type === "wall" ? "Mark two points along the new wall line" : "");
    canvas.focus({preventScroll: true});
  }

  function tap(point, touch) {
    if (demolish) {
      const id = pickAt(point, touch);
      selected = placedItems.find(item => item.id === id);
      if (!selected || protectedItem(selected)) {
        setMessage(selected ? selected.label + " must stay in the airport." : "Select an item to remove.", true);
        return;
      }
      removeSelected();
    } else if (wallTool) {
      if (!wallTool.start) {
        wallTool.start = wallPoint(point);
        wallPreview = wallAt(point);
        paint("Choose the end point");
      } else {
        wallPreview = wallAt(point);
        const {candidate, issue} = wallPreview;
        if (issue) { setMessage(issue, true); requestRender(); }
        else {
          const chain = !wallTool.replacement;
          const end = wallPreview.end;
          commit(candidate, wallTool.id, "Wall added to the draft.");
          if (chain) {
            selectedId = null;
            wallTool = {id: nextNumber("partition-"), start: end, continuing: true};
            paint("Continue the wall or finish");
          }
        }
      }
    } else if (grab) {
      drop(point);
    } else {
      const id = pickAt(point, touch);
      if (id && id === selectedId && beginMove(id, point)) return;
      abandonTool();
      selectedId = id;
      const item = placedItems.find(item => item.id === id);
      selectionPoint = item && projectPoint(point, item.ground ? 0 : floor);
      paint();
    }
  }

  function hover(point) {
    if (!point) {
      if (wallPreview || (pending && dropPreview)) {
        wallPreview = dropPreview = null;
        requestRender();
      }
      tip.hidden = true;
      canvas.removeAttribute("data-station-hover");
      return;
    }
    if (grab) updatePointer(point);
    else if (wallTool) {
      if (feedback.hasAttribute("data-invalid")) setMessage("Choose the end point");
      wallPreview = wallAt(point);
      const {start, end, issue, candidate} = wallPreview;
      const length = Math.hypot(end.x - start.x, end.z - start.z);
      showTip(point, !wallTool.start ? "Start wall" : issue ||
        (wallTool.replacement?.type === "wall" ? "Redraw" : length + " m") + " · " + previewPrice(candidate),
        !!wallTool.start && !!issue);
      requestRender();
    } else {
      const id = renderer.pickStation(point.x, point.y);
      const item = placedItems.find(item => item.id === id);
      canvas.toggleAttribute("data-station-hover", Boolean(item));
      const locked = item && demolish && (protectedItem(item) || parked.has(id));
      showTip(point, item && id !== selectedId ? (locked ? "Required · " : demolish ? "Remove " : "") + item.label : "", locked);
    }
  }

  function selectMode() {
    abandonTool();
    selectedId = selectionPoint = null;
    paint();
    canvas.focus({preventScroll: true});
  }

  function cancelPlacement() {
    if (!grab && !wallTool && !demolish && tray.hidden && !selectedId) return false;
    selectMode();
    return true;
  }

  function rotate() {
    if (!selected?.rotations || wallTool || demolish) return;
    const turn = ((selected.turn ?? 0) + (selected.rotations === 2 ? 2 : 1)) % 4;
    const {id, x, z} = selected;
    const base = pending?.plan ?? grab?.plan ?? draft;
    const candidate = plan(base.upgrades, movePlacement(base.layout, selected, {x, z, turn}));
    if (grab) {
      const source = pending ?? grab;
      source.plan = candidate;
      source.item = planningItems(candidate.layout).find(item => item.id === id);
      grab.models = modelsFrom(candidate, id);
      grab.outlines = {};
      dropPreview = null;
      paint();
      if (lastPointer) updatePointer(lastPointer);
      return;
    }
    const issue = placementProblem(candidate.layout);
    if (issue) setMessage(issue, true);
    else commit(candidate, id);
  }

  function removeSelected() {
    if (!selected || grab || wallTool || protectedItem(selected)) return;
    const {id, x, z, start, end} = selected;
    if (parked.has(id)) {
      setMessage("This gate still has an aircraft parked overnight.", true);
      return;
    }
    const position = start ? {...start, endX: end.x, endZ: end.z} : {x, z};
    const placements = movePlacement(draft.layout, selected, {...position, removed: true});
    if (selected.blockId === "extra-restrooms" && draft.layout.restroomStalls.filter(stall => stall.blockId === selected.blockId).length === 1) {
      placements[selected.blockId] = {...placements[selected.blockId], removed: true};
    }
    const candidate = plan(draft.upgrades, placements);
    const issue = placementProblem(candidate.layout);
    if (issue) setMessage(issue, true);
    else {
      const repeat = demolish;
      const label = selected.label;
      commit(candidate, null, label + " removed. Use Undo to restore it.");
      if (repeat) {
        demolish = true;
        paint(label + " removed · Select another");
      }
    }
  }

  function close() {
    abandonTool();
    canvas.removeAttribute("data-placing");
    canvas.removeAttribute("data-station-hover");
    canvas.removeAttribute("tabindex");
    canvas.removeAttribute("aria-keyshortcuts");
    panel.hidden = terminalButton.hidden = true;
    drawnDraft = airportObjects = sceneObjects = focus = selected = null;
  }

  moveButton.addEventListener("click", () => {
    if (!selected) return;
    if (selected.type === "wall" || selected.type === "partition") startWall(selected);
    else beginMove(selected.id);
  });
  rotateButton.addEventListener("click", rotate);
  turnButton.addEventListener("click", rotate);
  terminalButton.addEventListener("click", focusTerminal);
  control("select").addEventListener("click", selectMode);
  control("deselect").addEventListener("click", selectMode);
  control("collapse").addEventListener("click", selectMode);
  function toggleBuild() {
    if (!tray.hidden) return selectMode();
    abandonTool();
    selectedId = null;
    tray.hidden = false;
    paint();
    categories.querySelector('[aria-pressed="true"]').focus({preventScroll: true});
  }
  buildButton.addEventListener("click", toggleBuild);
  categories.addEventListener("click", event => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    category = button.dataset.category;
    paintCatalogue();
  });
  control("demolish").addEventListener("click", () => {
    if (demolish) return selectMode();
    abandonTool();
    selectedId = null;
    demolish = true;
    paint();
    canvas.focus({preventScroll: true});
  });
  control("focus").addEventListener("click", focusSelection);
  control("draw-wall").addEventListener("click", () => wallTool ? selectMode() : startWall());
  removeButton.addEventListener("click", removeSelected);
  catalogue.addEventListener("click", event => {
    const button = event.target.closest("[data-build]");
    if (button) startBuild(button.dataset.build);
  });
  gateLayouts.addEventListener("click", event => {
    const button = event.target.closest("[data-seating]");
    if (!button || button.dataset.seating === selected.seating) return;
    const {x, z} = selected;
    const candidate = plan(draft.upgrades, movePlacement(draft.layout, selected, {x, z, seating: button.dataset.seating}));
    const issue = placementProblem(candidate.layout);
    if (issue) setMessage(issue, true);
    else commit(candidate);
  });
  cancel.addEventListener("click", () => {
    cancelPlacement();
    canvas.focus({preventScroll: true});
  });
  canvas.addEventListener("contextmenu", event => {
    if (panel.hidden) return;
    event.preventDefault();
    cancelPlacement();
  });
  window.addEventListener("keydown", event => {
    if (panel.hidden || discard.open || event.altKey || event.repeat) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
      if (key === "z" || key === "y") {
        event.preventDefault();
        (key === "y" || event.shiftKey ? redo : undo).click();
      }
      return;
    }
    if (key === "delete" || key === "r" || key === "b" || key === "w" || key === "x") {
      event.preventDefault();
      if (key === "delete") removeSelected();
      else if (key === "r") rotate();
      else if (key === "b") toggleBuild();
      else if (key === "w") control("draw-wall").click();
      else control("demolish").click();
      return;
    }
    if (event.target !== canvas || demolish || !tray.hidden) return;
    if ((event.key === " " || event.key === "Enter") && !grab && !wallTool) {
      event.preventDefault();
      event.stopPropagation();
      const index = placedItems.findIndex(item => item.id === selectedId);
      selectionPoint = null;
      selectedId = placedItems[(index + 1) % placedItems.length]?.id;
      paint();
      focusSelection();
      return;
    }
    const moves = {ArrowLeft: [-gridStepX, 0], ArrowRight: [gridStepX, 0], ArrowUp: [0, -gridStepZ], ArrowDown: [0, gridStepZ]};
    if (!selected || !Object.hasOwn(moves, event.key) || grab || wallTool || selected.type === "partition") return;
    event.preventDefault();
    const [dx, dz] = moves[event.key], {x, z} = selected;
    const {left, right, back, front} = placementArea(selected, draft.layout);
    const candidate = candidateAt({x: Math.min(right, Math.max(left, x + dx)), z: Math.min(front, Math.max(back, z + dz))});
    const issue = placementProblem(candidate.layout);
    if (issue) setMessage(issue, true);
    else commit(candidate);
  });
  function restore(from, to) {
    if (!from.length) return;
    abandonTool();
    to.push(draft);
    draft = from.pop();
    selectedId = null;
    paint();
    canvas.focus({preventScroll: true});
  }
  undo.addEventListener("click", () => restore(history, future));
  redo.addEventListener("click", () => restore(future, history));

  function requestClose(closePlanner) {
    if (draft === applied) return closePlanner();
    discard.returnValue = "keep";
    discard.addEventListener("close", () => {
      if (discard.returnValue === "discard") closePlanner();
    }, {once: true});
    discard.showModal();
  }
  apply.addEventListener("click", () => {
    if (apply.disabled) return;
    const cost = draftCost;
    if (!save({placements: draft.placements, upgrades: draft.upgrades, cost})) {
      setMessage("The layout could not be saved. Check browser storage and try again.", true);
      return;
    }
    budget -= cost;
    applied = draft;
    history = [];
    future = [];
    abandonTool();
    selectedId = null;
    paint("Layout saved for the next shift.");
    control("title").focus();
  });
  return {load, close, requestClose, focusTerminal, fit, draw, tap, pickUp, drop, hover, cancelPlacement};
}
