"use strict";

function createTerminalPlanner(panel, canvas, renderer, save, requestRender) {
  const {starter, withUpgrades, planningItems, placementArea, placementProblem, movePlacement, constructionCost, partitionAxis, resizePartition,
    upgrades: capacityUpgrades, equipment, layoutAdditions, repeatableAdditions, capacityIds, gateLayoutsForSeats, gateLounges,
    cafeLayouts, restaurantLayouts, accessDoorAtEdge, accessDoorWidths, accessDoorGaps, wallSpanSections, rotateOffset} = airportLayouts;
  const {Mesh} = world;
  const control = id => panel.querySelector("#planner-" + id);
  const inspector = control("inspector"), catalogue = control("catalogue"), gateLayouts = control("gate-layouts");
  const keep = control("keep"), securityWarning = control("security-warning");
  const resizeHandles = [...panel.querySelectorAll(".planner-resize")];
  const expand = control("expand"), shrink = control("shrink"), addWing = control("add-wing");
  const doorWidth = control("door-width");
  const cancel = control("cancel-placement"), feedback = control("feedback"), apply = control("apply"), undo = control("undo");
  const structure = control("structure"), finishes = control("finishes");
  let material = "oak";
  const copyButton = control("copy");
  const moveButton = control("move"), rotateButton = control("rotate"), removeButton = control("remove");
  const tray = control("tray"), buildButton = control("build"), categories = control("categories");
  const tip = control("tip"), pin = control("pin"), redo = control("redo");
  const capacityPanel = control("capacity-goal");
  const capacityPlace = control("capacity-place"), capacityShow = control("capacity-show");
  const capacityManual = control("capacity-manual");
  const capacityNames = {gate: "Gate", security: "Security lane", checkIn: "Check-in desk", carousel: "Baggage carousel"};
  const capacityCache = new WeakMap();
  let capacityGoal;
  const discard = control("discard"), terminalButton = document.getElementById("planner-terminal");
  let activeIds;
  let category = "terminal", demolish, future, draftCost, selectionPoint;
  const currency = new Intl.NumberFormat("en-US", {style: "currency", currency: "USD", maximumFractionDigits: 0});
  const metres = new Intl.NumberFormat("en-US", {maximumFractionDigits: 2});
  const gridOriginX = starter.checkIn.banks[0].x;
  const gridStepX = .6, gridStepZ = .5;
  const {floor} = starter.terminal;
  const lift = .9;
  const protectedTypes = new Set(["wall", "accessDoor", "runway", "taxiway", "taxiLink", "road", "parking", "tower"]);
  const orientationHints = {
    gate: "Move to any exterior wall · Rotate to change sides", wall: "Drag the arrow or choose Resize",
    partition: "Drag either end to resize · Drag the middle to shift",
    accessDoor: "Select again to move along an exterior wall · Drag to pan",
    restaurant: "Serves screened passengers",
    taxiway: "Rotate to turn the runway, taxiway and links together",
    taxiLink: "Rotate to turn the runway, taxiway and links together",
    runway: "Rotate to turn the runway, taxiway and links together"
  };
  const protectedItem = item => protectedTypes.has(item.type);
  const draftProblem = layout => placementProblem(layout, {draft: true});
  const thumbnails = new Map();
  let budget, parked, applied, draft, history, selected, selectedId;
  let placedItems, drawnDraft, airportObjects, sceneObjects, focus;
  let grab, pending, wallTool, wallPreview, dropPreview, lastPointer, catalogueKey;

  function plan(upgrades, placements = {}) {
    return {upgrades, placements, layout: withUpgrades(upgrades, {placements})};
  }

  function load(opening, dayLabel) {
    category = "terminal";
    budget = opening.cash;
    applied = plan(opening.upgrades, opening.placements);
    draft = applied;
    capacityGoal = null;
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
    canvas.setAttribute("aria-keyshortcuts", "Space ArrowLeft ArrowRight ArrowUp ArrowDown Q E R D Delete B W X Escape Control+Z Control+Shift+Z");
    paint();
  }

  function frame(x, z, width, depth, y = floor) {
    const vw = Math.max(1, canvas.clientWidth), vh = Math.max(1, canvas.clientHeight);
    renderer.view.zoom = Math.min(vw / width, vh / depth) / Math.min(vw / 151, vh / 89);
    focus = [x, y, z];
    requestRender();
  }

  function fit(layout = draft.layout) {
    renderer.fit(airportLayouts.airportBounds(layout));
    focus = undefined;
    requestRender();
  }

  function focusTerminal() {
    const terminal = airportLayouts.footprintBounds(draft.layout.footprint);
    const width = terminal.right - terminal.left;
    const depth = terminal.front - terminal.back;
    frame((terminal.left + terminal.right) / 2, (terminal.front + terminal.back) / 2,
      (width + depth) * .86, (width + depth) * .51 + 12);
  }

  function revealKeyboardSelection() {
    if (!selected) return;
    selectionPoint = null;
    const {x, z, offsetX, offsetZ, ground} = selected;
    const center = [x + offsetX, ground ? 0 : floor, z + offsetZ];
    const [px, py] = renderer.project(...center);
    if (px < 30 || px > renderer.view.width - 30 || py < 90 || py > renderer.view.height - 150) focus = center;
  }

  function footprint(item, color) {
    const {offsetX, offsetZ, width, depth, ground} = item;
    const left = offsetX - width / 2, right = offsetX + width / 2;
    const back = offsetZ - depth / 2, front = offsetZ + depth / 2;
    const height = ground && !item.stand ? .067 : floor + .091;
    const mesh = new Mesh();
    return color ? mesh.path([[left, back], [right, back], [right, front], [left, front], [left, back]], .14, height, color)
      : mesh.rect(offsetX, height, offsetZ, width, depth, "#ffffff");
  }

  function bypassGuide(path) {
    const points = path.map(([x, , z]) => [x, z]);
    const red = "#e84138", border = "#fff0dc";
    const mesh = new Mesh().path(points, .5, floor + .10, border).path(points, .29, floor + .12, red);
    for (const [x, z] of [points[0], points.at(-1)]) {
      mesh.ring(x, floor + .13, z, .65, .65, .02, border);
      mesh.ring(x, floor + .16, z, .48, .48, .02, red);
    }
    return {mesh, guide: true, castShadow: false};
  }

  function draw() {
    // Build at most one new scene per frame, even with high-frequency pointer events.
    if ((wallTool?.resize || wallTool?.replacement || wallTool?.kind === "door" || wallPreview?.wing && !wallPreview.issue) &&
        wallPreview?.candidate && !wallPreview.candidate.layout.wingProblem) {
      wallPreview.objects ??= createAirport(wallPreview.candidate.layout).terminalScene({editing: true});
    }
    const airfieldPlacement = grab && !grab.airfieldPreview && selected.local && dropPreview?.candidate && !dropPreview.issue;
    if (grab && dropPreview?.candidate && !dropPreview.issue && (airfieldPlacement || ["road", "parking"].includes(selected.type))) {
      const {layout} = dropPreview.candidate;
      if (!dropPreview.objects) {
        dropPreview.objects = createAirport(layout).terminalScene({editing: true});
        if (airfieldPlacement) {
          const item = planningItems(layout).find(item => item.id === selected.id);
          dropPreview.guide = {mesh: footprint({...item, ...item.placementFootprint}, "#ffb74a"),
            x: item.x, z: item.z, castShadow: false, guide: true};
        } else dropPreview.objects = dropPreview.objects.filter(model => model.stationId !== selected.id);
      }
    }
    const placingDoor = grab && selected.type === "accessDoor" && dropPreview;
    if (placingDoor?.candidate && !placingDoor.issue) {
      placingDoor.objects ??= createAirport(placingDoor.candidate.layout).terminalScene({editing: true});
    }
    const objects = [...(wallPreview?.objects ?? grab?.airfieldPreview ?? dropPreview?.objects ?? (placingDoor ? airportObjects : sceneObjects))];
    if (capacityGoal && !grab) {
      const site = capacityGoal.expansion?.site ?? capacityGoal.site;
      if (site?.item) {
        const color = capacityGoal.site?.issue ? "#ffcf75" : "#62eeb1";
        for (const area of [site.item, site.access, site.item.stand && {...site.item.stand, ground: true}].filter(Boolean)) {
          objects.push({mesh: footprint(area, color), x: area.x, z: area.z, guide: true, castShadow: false});
        }
      }
    }
    if (draft.bypass) objects.push(draft.bypass);
    if (airfieldPlacement) objects.push(dropPreview.guide);
    else if (placingDoor) {
      const {x, z, outline} = placingDoor;
      if (outline) objects.push({mesh: outline, x, z, castShadow: false, guide: true});
    } else if (grab && dropPreview) {
      const {x, z, dx, dz, outline} = dropPreview;
      if (!dropPreview.outside) objects.push({mesh: outline, x, z, castShadow: false, guide: true});
      if (dropPreview.standOutline) objects.push({mesh: dropPreview.standOutline, x, z, castShadow: false, guide: true});
      for (const model of grab.models) {
        objects.push({...model, stationId: undefined, x: (model.x ?? 0) + dx, y: (model.y ?? 0) + lift,
          z: (model.z ?? 0) + dz, guide: true});
      }
    }
    if (["wall", "partition"].includes(selected?.type) && (!inspector.hidden || wallTool?.resize)) {
      const item = wallPreview?.edge ?? selected;
      const color = wallPreview?.issue ? "#ff7267" : "#62eeb1";
      const mesh = new Mesh();
      if (item.spans) {
        for (const [from, to] of item.spans) {
          const a = item.axis === "z" ? [from, item.z] : [item.x, from];
          const b = item.axis === "z" ? [to, item.z] : [item.x, to];
          mesh.line(a, b, .3, wallTop(item), color);
        }
      } else {
        mesh.line([item.start.x, item.start.z], [item.end.x, item.end.z], .3, wallTop(item), color);
      }
      objects.push({mesh, guide: true, castShadow: false});
    } else if (wallPreview?.rectangle) {
      const {start: a, end: b, issue} = wallPreview;
      const mesh = new Mesh().path([[a.x,a.z],[a.x,b.z],[b.x,b.z],[b.x,a.z],[a.x,a.z]], .21, floor + .1,
        issue ? "#ff7267" : "#62eeb1");
      if (!issue && wallTool.kind === "floor") mesh.rect((a.x+b.x)/2, floor + .06, (a.z+b.z)/2,
        Math.abs(a.x-b.x), Math.abs(a.z-b.z), airportLayouts.finishes[material].color);
      objects.push({mesh, castShadow: false, guide: true});
    } else if (wallPreview?.start) {
      const {start, end, issue} = wallPreview;
      const color = issue ? "#d0604d" : "#ffb74a";
      const mesh = start.x === end.x && start.z === end.z ? new Mesh().rect(start.x, floor + .1, start.z, .5, .5, color)
        : new Mesh().line([start.x, start.z], [end.x, end.z], .27, floor + .11, color);
      objects.push({mesh, castShadow: false, guide: true});
    }
    renderer.render(objects, focus);
    focus = undefined;
    if (["wall", "partition"].includes(selected?.type) && (!inspector.hidden || wallTool?.resize)) {
      positionHandles(wallPreview?.edge ?? selected);
    } else if (!inspector.hidden) positionPin();
  }

  function nextNumber(prefix) {
    let index = 1;
    while (draft.placements[prefix + index] && !draft.placements[prefix + index].removed) index++;
    return prefix + index;
  }

  function removedEquipment() {
    return planningItems(withUpgrades(draft.upgrades)).filter(item => draft.placements[item.id]?.removed &&
      ["security", "checkIn", "gate", "carousel", "claimSeats", "seating", "stall"].includes(item.type) &&
      item.id !== capacityIds.gate);
  }

  function additionOptions() {
    if (category === "infrastructure") {
      return placedItems.filter(item => item.ground && protectedItem(item)).map(item => [item.id, {label: item.label, price: 0}]);
    }
    const types = new Set();
    const amenities = Object.entries(layoutAdditions).filter(([id, item]) => {
      if (item.type === "cafe" || (draft.placements[id] && !draft.placements[id].removed) || types.has(item.type)) return false;
      types.add(item.type);
      return true;
    });
    const restores = removedEquipment().map(item => [item.id, {label: item.label, price: 0}]);
    const {cafe} = draft.layout;
    if (cafe.removed) {
      const price = cafe.purchasable && applied.layout.cafe.removed ? cafeLayouts.compact.price : 0;
      amenities.unshift(["cafe", {label: cafe.purchasable ? "Café · Compact" : "Café", price}]);
    }
    const offers = Object.entries(equipment).filter(([type]) => type !== "cafe" && !types.has(type))
      .flatMap(([type, offer]) => type === "restaurant" ? [
        ["unit-restaurant", {...offer, label: "Restaurant · Standard"}],
        ["unit-restaurant-compact", {label: "Restaurant · Compact", price: restaurantLayouts.compact.price}],
      ] : [["unit-" + type, offer]]);
    const {id} = airportLayouts.capacityBuild(draft.layout, draft.upgrades, "gate");
    const gate = ["gate", {label: "Gate " + id, price: applied.layout.gates.some(gate => gate.id === id) ? 0 : capacityUpgrades.gate.price}];
    return [...restores, ...offers, gate, ...amenities, ...Object.entries(repeatableAdditions)];
  }

  function belongsTo(model, id, layout) {
    if (model.stationId === id) return true;
    if (layout.placements[model.stationId]) return false;
    return id === "cafe" && model.stationId === "plant-cafe" ||
      (id.startsWith("claim-seats-") || /^A\d+$/.test(id)) && model.stationId?.startsWith("plant-" + id.toLowerCase() + "-");
  }

  function modelsFrom(plan, id, attached) {
    return createAirport(plan.layout).terminalScene({editing: true}).filter(model => model.stationEquipment &&
      (belongsTo(model, id, plan.layout) || attached?.has(model.stationId) ||
        (id === "extra-restrooms" && model.stationId?.startsWith(id + "-stall-"))));
  }

  function prospectiveBuild(key) {
    const old = draft.placements;
    if (old[key]?.removed && removedEquipment().some(item => item.id === key)) {
      return {id: key, plan: plan(draft.upgrades, {...old, [key]: {...old[key], removed: false}}), key};
    }
    const compactRestaurant = key === "unit-restaurant-compact";
    const type = compactRestaurant ? "restaurant" : key.replace(/^unit-/, "");
    if (Object.hasOwn(capacityNames, type)) {
      const {id, upgrades, placements} = airportLayouts.capacityBuild(draft.layout, draft.upgrades, type);
      return {id, plan: plan(upgrades, placements), key};
    }
    const id = key.startsWith("unit-") ? nextNumber("unit-" + type + "-")
      : Object.hasOwn(repeatableAdditions, key) ? nextNumber(key + "-new-") : key;
    const locations = {...old, [id]: {x: 0, z: key === "tree" || equipment[type]?.type === "grounds" ? 49 : 14}};
    if (type === "restaurant") locations[id].seating = compactRestaurant ? "compact" : "standard";
    if ((layoutAdditions[key] ?? equipment[type])?.type === "shop") locations[id].walkIn = true;
    if (id === "cafe") locations.cafe = {...old.cafe, removed: false,
      seating: old.cafe?.purchasable ? "compact" : old.cafe?.seating};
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
      const build = category === "infrastructure" ? {id: key, plan: draft} : prospectiveBuild(key);
      const items = build && planningItems(build.plan.layout);
      const item = items?.find(item => item.id === build.id);
      const models = item && modelsFrom(build.plan, build.id);
      if (!models?.length || !source.previewRenderer) return null;
      const preview = source.previewRenderer;
      const width = Math.max(6, item.width + item.depth + (item.stand ? 22 : 1.6));
      preview.view.zoom = 141 / width;
      const level = item.type === "grounds" ? (models[0].y ?? 0) + (item.height ?? .4) / 2
        : item.type === "light" ? 1.45 : item.type === "tree" ? 1.1 : item.ground ? .8 : floor + .75;
      const center = item.stand ? airportLayouts.localPoint(item, 0, 10) : {x: item.x + item.offsetX, z: item.z + item.offsetZ};
      preview.render(models, [center.x, level, center.z]);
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
    const restores = new Map(removedEquipment().map(item => [item.id, item.type]));
    const options = additionOptions().filter(([id]) => {
      if (category === "infrastructure") return true;
      const type = restores.get(id) ?? id.replace(/^unit-/, "");
      const group = equipment[type]?.category ?? (Object.hasOwn(capacityUpgrades, type) ? "terminal"
        : equipment[type]?.type === "grounds" || ["tree", "light"].includes(type) ? "grounds"
        : ["chair", "seating", "claimSeats", "extra-seating-1", "extra-seating-2"].includes(type) ? "seating"
        : Object.hasOwn(repeatableAdditions, type) || ["sign", "wcSign", "planter", "sculpture", "bin"].includes(type) ? "scenery" : "amenities");
      return category === group;
    });
    for (const button of categories.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.category === category));
    }
    const key = category + options.map(([id, {label, price}]) => [id, label, price].join("/")).join("|");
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
        amount.textContent = category === "infrastructure" ? "Locate" : currency.format(price);
        button.append(image, name, amount);
        return button;
      }));
      if (!options.length) catalogue.textContent = "All items in this category have been built.";
      catalogue.scrollLeft = 0;
    }
    options.forEach(([, {price}], index) => {
      const tile = catalogue.children[index];
      if (category === "infrastructure") {
        tile.title = "Select and centre on the map";
        return;
      }
      const short = price + draftCost - budget;
      tile.lastChild.toggleAttribute("data-invalid", short > 0);
      tile.title = short > 0 ? "Preview only · " + currency.format(short) + " over budget" : "Place on the map";
    });
  }

  function wallTop(item) {
    if (item.type === "partition") return floor + (item.screen ? .78 : 1.19);
    return floor + exteriorWallHeight(item.turn, true, renderer.view.turn) + .04;
  }

  function positionHandles(item) {
    const exterior = item.type === "wall";
    const height = wallTop(item);
    for (const handle of resizeHandles) {
      const part = handle.dataset.part;
      if (exterior !== (part === "exterior") || wallTool?.resize && wallTool.part !== part) {
        handle.hidden = true;
        continue;
      }
      const axis = exterior ? item.axis : partitionAxis(item, part);
      let {x, z} = item[part] ?? item;
      if (exterior) {
        const along = axis === "x" ? "z" : "x";
        const anchor = selectionPoint?.[along] ?? (item.from + item.to) / 2;
        const [from, to] = closestWallSpan(item, anchor);
        const at = anchor >= from && anchor <= to ? anchor : (from + to) / 2;
        if (axis === "x") z = at;
        else x = at;
      }
      const [left, top] = renderer.project(x, height, z);
      const [dx, dy] = renderer.project(x + (axis === "x" ? 1 : 0), height, z + (axis === "z" ? 1 : 0));
      // At low zoom, keep the handles on a short wall from overlapping.
      let offset = 0;
      if (part === "start" || part === "end") {
        const other = part === "start" ? item.end : item.start;
        const [otherX, otherY] = renderer.project(other.x, height, other.z);
        offset = Math.max(0, 86 - Math.hypot(left - otherX, top - otherY)) / 2;
        if (item[part][axis] < other[axis]) offset = -offset;
      }
      const angle = Math.atan2(dy - top, dx - left);
      handle.hidden = false;
      handle.style.left = left + Math.cos(angle) * offset + "px";
      handle.style.top = top + Math.sin(angle) * offset + "px";
      handle.querySelector("svg").style.transform = "rotate(" + angle + "rad)";
    }
  }

  function closestWallSpan(edge, along) {
    const distance = ([from, to]) => Math.max(0, from - along, along - to);
    return edge.spans.reduce((closest, span) => distance(span) < distance(closest) ? span : closest, edge.spans[0]);
  }

  function positionPin() {
    const {x, z, offsetX, offsetZ, ground} = selected;
    const anchor = selectionPoint ?? {x: x + offsetX, z: z + offsetZ};
    const [px, py] = renderer.project(anchor.x, ground ? 0 : floor, anchor.z);
    const {width} = renderer.view;
    const top = panel.querySelector("header").offsetHeight + 8;
    const tools = panel.querySelector(".planner-bottom");
    const bottom = tools.offsetLeft >= width ? renderer.view.height : tools.offsetTop - 9;
    pin.hidden = px < 0 || px > width || py < top || py > bottom;
    pin.style.left = px + "px";
    pin.style.top = py + "px";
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
      const airport = createAirport(draft.layout);
      draft.cafeTableIds ??= new Set(airport.terminalPaths.cafeSeats.map(seat => seat.tableId).filter(Boolean));
      placedItems = planningItems(draft.layout).filter(item => !item.hidden);
      activeIds = new Set(placedItems.map(item => item.id));
      const pickups = placedItems.flatMap(item => {
        if (item.spans) return wallSpanSections(item.spans, accessDoorGaps(draft.layout, item.id)).map(([from, to]) => {
          const horizontal = item.axis === "z";
          const mesh = new Mesh().rect(horizontal ? (from + to) / 2 : item.x, floor + .091,
            horizontal ? item.z : (from + to) / 2, horizontal ? to - from : .9, horizontal ? .9 : to - from, "#ffffff");
          return {mesh, stationId: item.id, pickOnly: true};
        });
        return (item.stand ? [item, item.stand] : [item]).map(area =>
          ({mesh: footprint(area), x: item.x, z: item.z, stationId: item.id, pickOnly: true}));
      });
      airportObjects = [...airport.terminalScene({editing: true}), ...pickups];
      drawnDraft = draft;
    }
    selected = pending?.item ?? grab?.item ?? placedItems.find(item => item.id === selectedId);
    sceneObjects = grab && !pending ? airportObjects.filter(object =>
      !belongsTo(object, selectedId, draft.layout) && !grab.attached?.has(object.stationId)) : airportObjects;
    canvas.toggleAttribute("data-placing", Boolean(grab || wallTool));
    canvas.removeAttribute("data-station-hover");
    const busy = Boolean(grab || wallTool || demolish);
    structure.hidden = !wallTool?.kind || wallTool.kind === "wing" || !!wallTool.replacement;
    finishes.hidden = structure.hidden || wallTool?.kind !== "floor";
    for (const button of structure.querySelectorAll("[data-tool]")) button.setAttribute("aria-pressed", String(wallTool?.kind === button.dataset.tool));
    for (const button of finishes.children) {
      button.setAttribute("aria-pressed", String(material === button.dataset.finish));
      const spec = airportLayouts.finishes[button.dataset.finish];
      if (spec) button.style.setProperty("--finish", spec.color);
    }
    cancel.hidden = !busy;
    control("clear").hidden = !demolish;
    const continuing = wallTool?.continuing || pending?.continuing || demolish;
    cancel.lastChild.textContent = continuing ? "Finish" : "Cancel";
    cancel.title = continuing ? "Finish (Esc)" : "Cancel (Esc)";
    cancel.querySelector("use").setAttribute("href", continuing ? "#tool-check" : "#tool-close");
    tip.hidden = pin.hidden = true;
    inspector.hidden = !selected || busy || !tray.hidden;
    control("selection").textContent = selected?.label ?? "";
    const exterior = selected?.type === "wall", redraw = selected?.type === "partition", accessDoor = selected?.type === "accessDoor";
    if (!wallTool?.resize && (inspector.hidden || !exterior && !redraw)) hideResizeHandles();
    doorWidth.hidden = !accessDoor || inspector.hidden;
    if (!doorWidth.hidden) doorWidth.textContent = "Opening width " + metres.format(selected.openingWidth) + " m";
    shrink.hidden = expand.hidden = (!exterior && !accessDoor) || inspector.hidden;
    addWing.hidden = !exterior || inspector.hidden;
    if (!addWing.hidden) addWing.disabled = !selected.spans.some(([from, to]) => to - from >= 4);
    control("wing-actions").hidden = inspector.hidden || !selected?.wing || Boolean(draft.placements[selected.wing]?.wallResize);
    if (!expand.hidden) {
      const step = accessDoor ? accessDoorWidths.step : selected.axis === "x" ? gridStepX : gridStepZ;
      const narrower = accessDoor ? Math.min(step, selected.openingWidth - accessDoorWidths.min) : step;
      const wider = accessDoor ? Math.min(step, accessDoorWidths.max - selected.openingWidth) : step;
      shrink.disabled = narrower <= 1e-8;
      expand.disabled = wider <= 1e-8;
      shrink.textContent = shrink.disabled ? "Narrower" : "− " + metres.format(narrower) + " m";
      expand.textContent = expand.disabled ? "Wider" : "+ " + metres.format(wider) + " m";
      shrink.title = accessDoor ? "Narrow opening" : "Shrink terminal by one step";
      expand.title = accessDoor ? "Widen opening" : "Expand terminal by one step";
      shrink.setAttribute("aria-label", shrink.title);
      expand.setAttribute("aria-label", expand.title);
    }
    moveButton.querySelector("span").textContent = moveButton.title = exterior ? "Resize" : redraw ? "Redraw" : "Move";
    moveButton.querySelector("use").setAttribute("href", redraw ? "#tool-edit" : "#tool-move");
    moveButton.hidden = inspector.hidden;
    rotateButton.hidden = !selected?.rotations || (inspector.hidden && !grab);
    copyButton.hidden = inspector.hidden || !copyKey(selected);
    // Keep Rotate in its column when Move and Copy give way to placement actions.
    rotateButton.parentElement.classList.toggle("can-copy", !copyButton.hidden || Boolean(grab?.copyable));
    removeButton.disabled = Boolean(selected && protectedItem(selected));
    removeButton.hidden = inspector.hidden || (removeButton.disabled && !selected.rotations);
    removeButton.title = removeButton.disabled ? selected.label + " must stay in the airport." : "Remove (Delete)";
    const isCafe = selected?.type === "cafeUnit";
    const isRestaurant = selected?.type === "restaurant";
    gateLayouts.hidden = (!isCafe && !isRestaurant && selected?.type !== "gate") || inspector.hidden;
    keep.hidden = !grab || !selected?.rotations || (!!pending && selected.type !== "gate");
    keep.textContent = grab?.airfieldPreview ? "Confirm turn" : selected?.type === "gate" ? "Place gate" : "Keep position";
    keep.title = grab?.airfieldPreview ? "Confirm airfield rotation (Enter)" : selected?.type === "gate"
      ? "Place on this wall (Enter)" : "Confirm rotation at the original location (Enter)";
    keep.disabled = !grab?.plan || Boolean(draftProblem(grab.plan.layout));
    for (const [id, pressed] of [["select", !busy && tray.hidden], ["build", !tray.hidden || !!pending],
      ["draw-wall", !!wallTool], ["demolish", demolish]]) {
      control(id).setAttribute("aria-pressed", String(pressed));
    }
    if (!gateLayouts.hidden) {
      gateLayouts.setAttribute("aria-label", isRestaurant ? "Restaurant size" : isCafe ? "Café size" : "Gate waiting area");
      const layouts = isCafe || isRestaurant ? {standard: "Standard", compact: "Compact"} : gateLayoutsForSeats;
      gateLayouts.replaceChildren(...Object.entries(layouts).map(([id, label]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.seating = id;
        const restaurant = restaurantLayouts[id];
        const lounge = gateLounges[id];
        const width = isRestaurant ? restaurant.width : isCafe ? cafeLayouts[id].width : lounge.right - lounge.left;
        const seats = isRestaurant ? restaurant.tables.length * 2 : isCafe ? starter.cafeTables.slice(0, cafeLayouts[id].tables)
          .filter(table => !draft.placements[table.id]?.removed).length * 2 : lounge.benches.length * 6;
        button.append(label.split(" ")[0]);
        const size = document.createElement("small");
        const depth = isRestaurant ? restaurant.depth : isCafe ? cafeLayouts[id].depth : null;
        const dimensions = width.toFixed(1) + (depth ? " × " + depth.toFixed(1) : "") + " m";
        size.textContent = dimensions + " · " + seats + " seats";
        button.append(size);
        button.title = label + " · " + size.textContent;
        button.setAttribute("aria-pressed", String(selected.seating === id));
        return button;
      }));
    }
    const issue = draft.issue ??= placementProblem(draft.layout, {
      onBypass(path) { draft.bypass = bypassGuide(path); }
    });
    // Keep the problem visible even while removal and wall drawing show their own instructions.
    securityWarning.hidden = !draft.bypass;
    securityWarning.textContent = draft.bypass ? issue : "";
    apply.title = issue || "Apply layout for the next shift";
    draftCost = constructionCost(applied, draft);
    paintCatalogue();
    const shortfall = draftCost > 0 ? Math.max(0, draftCost - budget) : 0;
    undo.disabled = !history.length;
    redo.disabled = !future.length;
    apply.disabled = Boolean((!continuing && (grab || wallTool?.start || wallTool?.resize || wallTool?.kind === "wing")) || issue || shortfall) || draft === applied;
    control("cost").textContent = currency.format(draftCost);
    control("budget").textContent = currency.format(budget - draftCost);
    control("budget").toggleAttribute("data-invalid", Boolean(shortfall));
    control("funds").hidden = !shortfall;
    control("funds").textContent = shortfall ? currency.format(shortfall) + " over budget. Undo or remove an item." : "";
    paintCapacityGoal(busy);
    const hint = wallTool?.resize ? (["exterior", "center"].includes(wallTool.part)
      ? "Choose where the wall should go" : "Choose where the wall should end")
      : wallTool?.kind === "wing" ? (wallTool.start ? "Choose the opposite corner outside the wall"
        : "Drag from an exterior wall or tap two corners · $220/m²")
      : grab ? placementHint()
      : wallTool?.kind === "door" ? "Choose a wall for the door · $900"
      : wallTool?.kind === "floor" && material === "lift" ? "Tap a finish to lift it"
      : wallTool?.kind === "room" || wallTool?.kind === "floor" ? (wallTool.start ? "Choose the opposite corner" :
        (wallTool.kind === "room" ? "Choose the first corner · Draw across an exterior wall to add a wing"
          : "Choose the first corner · $" + airportLayouts.finishes[material].price + "/m²"))
      : wallTool ? (wallTool.start ? "Choose the end point" : "Choose the start point · Draw outward to add a wing")
      : demolish ? "Select items to remove"
      : exterior && capacityGoal?.expansion?.wall.id === selected.id ? ""
      : selected?.type === "cafe" ? (draft.cafeTableIds.has(selected.id) ? "Café seating" : "Shared seating") + " · Select again to pick up"
      : selected ? orientationHints[selected.type] ?? "Select again to pick up · Drag to pan"
      : tray.hidden ? "Select an item · Drag anywhere to pan" : "";
    const blocking = !draft.bypass && !busy && issue;
    setMessage(message || blocking || hint, rejected || Boolean(!message && blocking));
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
    handleDrag = null;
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
    if (id && id === capacityGoal?.site?.id && !candidate.placements[id]?.removed) capacityGoal = null;
    abandonTool();
    paint(message);
  }

  function candidateAt(position) {
    const base = pending?.plan ?? grab?.plan ?? draft;
    if (selected.type === "partition") position = {turn: 0, ...position};
    return plan(base.upgrades, movePlacement(base.layout, selected, position, {attachmentIds: grab?.attached}));
  }

  function placementHint() {
    if (selected.type === "gate") return "Point at any exterior wall · Drag to pan";
    if (selected.type === "accessDoor") return "Place " + selected.label.toLowerCase() + " on an exterior wall · Drag to pan";
    return "Place " + selected.label.toLowerCase() + " · Drag to pan";
  }

  function distanceToSpan(target, {edge, span: [from, to]}) {
    const along = target[edge.axis === "x" ? "z" : "x"];
    return Math.hypot(target[edge.axis] - edge.fixed, Math.max(0, from - along, along - to));
  }

  function gateTarget(point, turn) {
    const layout = pending?.plan.layout ?? draft.layout;
    const original = grab.original;
    const edges = layout.perimeter.flatMap(edge => edge.spans.map(span => ({edge, span})));
    if (turn !== undefined) {
      const sameSide = edges.filter(({edge}) => edge.turn === turn);
      if (sameSide.length && !point) point = {x: original.x, z: original.z};
      if (sameSide.length) edges.splice(0, edges.length, ...sameSide);
    }
    const target = point ?? original;
    const {edge, span} = edges.sort((a, b) => distanceToSpan(target, a) - distanceToSpan(target, b))[0];
    const side = edge.turn % 2;
    const axis = side ? "z" : "x";
    const {low, high, offset} = airportLayouts.gateSpanLimits(edge, span, original.seating);
    // Preserve the position along the wall when turning to another edge with the same alignment.
    const sameAxis = original.turn % 2 === side;
    const origin = sameAxis ? original[axis] : (low + high) / 2;
    let along = origin;
    if (point && turn === undefined) {
      const grabOffset = grab.anchor && edge.id === airportLayouts.gateWall(layout, original)?.id
        ? grab.anchor[axis] - original[axis] : offset;
      along = point[axis] - grabOffset;
    }
    return airportLayouts.gateAtEdge(edge, low <= high
      ? snap(along, origin, side ? gridStepZ : gridStepX, low, high) : (low + high) / 2);
  }

  function previewGate({x, z, turn, edgeId}) {
    const original = grab.original;
    const base = pending?.plan.layout ?? draft.layout;
    const originalEdge = original.edgeId ?? airportLayouts.gateWall(base, original)?.id;
    edgeId ??= originalEdge;
    if (dropPreview?.edgeId === edgeId && dropPreview?.turn === turn && dropPreview.x === x && dropPreview.z === z) return;
    const unchanged = !pending && turn === original.turn && x === original.x && z === original.z && edgeId === originalEdge;
    const candidate = unchanged ? draft : candidateAt({x, z, turn, edgeId});
    const item = planningItems(candidate.layout).find(item => item.id === selected.id);
    const issue = draftProblem(candidate.layout);
    const color = issue ? "#d0604d" : "#ffb74a";
    // Reuse the meshes while sliding on the same wall. On a turn, refresh the apron and kerb too.
    const airport = createAirport(candidate.layout);
    if (grab.pose?.turn !== turn || grab.pose?.edgeId !== edgeId) {
      const objects = airport.terminalScene({includeConnections: false});
      grab.models = objects.filter(model => belongsTo(model, item.id, candidate.layout));
      grab.background = objects.filter(model => !belongsTo(model, item.id, candidate.layout));
      grab.pose = {x, z, turn, edgeId};
    }
    sceneObjects = [...grab.background, ...airport.gateConnections(true)];
    dropPreview = {x, z, turn, edgeId, dx: x - grab.pose.x, dz: z - grab.pose.z, candidate, issue,
      price: issue || previewPrice(candidate), outline: footprint(item, color), standOutline: footprint(item.stand, color)};
    keep.disabled = !!issue;
    setMessage(issue || placementHint(), !!issue);
    requestRender();
  }

  function accessDoorTarget(position) {
    const edges = draft.layout.perimeter.flatMap(edge => edge.spans.map(span => ({edge, span})));
    const nearest = edges.sort((a, b) => distanceToSpan(position, a) - distanceToSpan(position, b))[0];
    if (!nearest || distanceToSpan(position, nearest) > 3.5) return null;
    const {edge, span: [from, to]} = nearest;
    const axis = edge.axis === "x" ? "z" : "x";
    if (edge.parts.some(part => part.id === selected.edgeId) && Math.abs(position[axis] - selected[axis]) < .25) {
      return {x: selected.x, z: selected.z, edgeId: selected.edgeId};
    }
    const half = selected.openingWidth / 2 + .15;
    const along = to - from < 2 * half ? (from + to) / 2 : snap(position[axis], 0, .5, from + half, to - half);
    return {...accessDoorAtEdge(edge, along), width: selected.openingWidth};
  }

  function previewAccessDoor(position) {
    const target = accessDoorTarget(position);
    if (!target) {
      const issue = "Point at an exterior wall.";
      dropPreview = {issue, price: issue};
      setMessage(issue, true);
      requestRender();
      return;
    }
    const {x, z, edgeId} = target;
    if (dropPreview?.x === x && dropPreview.z === z && dropPreview.edgeId === edgeId) return;
    const unchanged = x === selected.x && z === selected.z && edgeId === selected.edgeId;
    const candidate = unchanged ? draft : candidateAt(target);
    const issue = draftProblem(candidate.layout);
    const item = planningItems(candidate.layout).find(item => item.id === selected.id);
    dropPreview = {x, z, edgeId, candidate, issue, price: issue || previewPrice(candidate),
      outline: footprint(item, issue ? "#d0604d" : "#ffb74a")};
    setMessage(issue || placementHint(), !!issue);
    requestRender();
  }

  function updatePointer(point, panning = false) {
    lastPointer = point;
    if (grab.airfieldPreview) return;
    const {height, anchor, outlines} = grab;
    const position = projectPoint(point, height);
    if (selected.type === "gate") {
      previewGate(gateTarget(position));
      if (!panning) showTip(point, dropPreview.price, !!dropPreview.issue);
      return;
    }
    if (selected.type === "accessDoor") {
      previewAccessDoor(position);
      if (!panning) showTip(point, dropPreview.price, !!dropPreview.issue);
      return;
    }
    const lifted = projectPoint(point, height + lift);
    const targetX = pending ? position.x - selected.offsetX : selected.x + position.x - anchor.x;
    const targetZ = pending ? position.z - selected.offsetZ : selected.z + position.z - anchor.z;
    const pose = pending ? {dx: lifted.x - selected.x - selected.offsetX, dz: lifted.z - selected.z - selected.offsetZ} :
      {dx: lifted.x - anchor.x, dz: lifted.z - anchor.z};
    const {left, right, back, front, originX = gridOriginX, originZ, margin} = placementArea(selected, pending?.plan.layout ?? draft.layout);
    const fixedAxis = Boolean(selected.axis);
    if (fixedAxis && selected.axis === "z") pose.dx = 0;
    if (fixedAxis && selected.axis === "x") pose.dz = 0;
    const outside = (!(fixedAxis && selected.axis === "z") && (targetX < left - margin || targetX > right + margin)) ||
      (!(fixedAxis && selected.axis === "x") && (targetZ < back - margin || targetZ > front + margin));
    // Drawing and moving a divider must land on the same half-metre grid.
    const divider = selected.type === "partition";
    const x = snap(targetX, divider ? 0 : originX, divider ? .5 : gridStepX, left, right);
    const z = snap(targetZ, divider ? 0 : originZ, gridStepZ, back, front);
    if (feedback.hasAttribute("data-invalid")) {
      setMessage(placementHint());
    }
    if (!dropPreview || dropPreview.x !== x || dropPreview.z !== z || dropPreview.outside !== outside) {
      const unchanged = !pending && !grab.plan && Math.abs(x - selected.x) < 1e-8 && Math.abs(z - selected.z) < 1e-8;
      const candidate = !outside && (unchanged ? draft : candidateAt({x, z}));
      const issue = outside ? selected.ground ? "Place within the airport grounds." : "Keep the whole item inside the terminal."
        : draftProblem(candidate.layout);
      const key = issue ? "blocked" : "available";
      outlines[key] ??= footprint({...selected, ...selected.placementFootprint}, issue ? "#d0604d" : "#ffb74a");
      dropPreview = {x, z, outside, issue, candidate, price: issue || previewPrice(candidate), outline: outlines[key]};
    }
    Object.assign(dropPreview, pose);
    if (!panning) showTip(point, dropPreview.price, !!dropPreview.issue);
    requestRender();
  }

  function pickAt({x, y}, touch) {
    const hit = renderer.pickStation(x, y);
    if (activeIds.has(hit)) return hit;
    if (!touch) return null;
    for (const [dx, dy] of [[8, 0], [-8, 0], [0, 8], [0, -8], [7, 7], [7, -7], [-7, 7], [-7, -7]]) {
      const nearby = renderer.pickStation(x + dx, y + dy);
      if (activeIds.has(nearby)) return nearby;
    }
    return null;
  }

  function beginMove(id, point) {
    const item = placedItems.find(item => item.id === id);
    if (!item) return false;
    if (item.type === "door") {
      startWall(item, "door");
      return true;
    }
    if (item.type === "wall") {
      startResize();
      return true;
    }
    const height = item.ground ? 0 : floor;
    abandonTool();
    selectedId = id;
    const {layout} = draft;
    const attached = item.type === "partition" ? new Set([
      ...airportLayouts.attachedScreeningLanes(layout, item).map(lane => lane.id),
      ...layout.doors.filter(door => door.wallId === id).map(door => door.id),
    ]) : undefined;
    const models = airportObjects.filter(object => object.stationEquipment &&
      (belongsTo(object, id, layout) || attached?.has(object.stationId)));
    const {offsetX, offsetZ} = item.placementFootprint ?? item;
    grab = {original: item, copyable: copyKey(item), height, attached,
      anchor: point ? projectPoint(point, height) : {x: item.x + offsetX, z: item.z + offsetZ}, models, outlines: {}};
    paint();
    if (point && item.type !== "gate") updatePointer(point);
    else previewAtOrigin();
    return true;
  }

  function copyKey(item) {
    if (!item) return;
    if (item.id.startsWith("unit-")) return item.id.replace(/-\d+$/, "");
    if (Object.hasOwn(equipment, item.type)) return "unit-" + item.type;
    if (Object.hasOwn(repeatableAdditions, item.type)) return item.type;
    if (item.type === "partition" || item.type === "door") return item.type;
    if (item.type === "gate") return "gate";
  }

  function duplicate() {
    if (copyButton.hidden) return;
    if (selected.type === "door") return startWall(null, "door");
    startBuild(copyKey(selected), false, selected);
  }

  function startBuild(key, continuing = false, copy = null, turn = 0) {
    abandonTool();
    selectedId = null;
    const build = key === "partition" ? {id: nextNumber("partition-"), key, plan: draft} : prospectiveBuild(key);
    if (turn) {
      const pose = {...build.plan.placements[build.id], turn};
      build.plan = plan(build.plan.upgrades, {...build.plan.placements, [build.id]: pose});
    }
    if (copy) {
      const {x, z, turn = 0, seating, start, end} = copy;
      const position = start ? {...start, endX: end.x, endZ: end.z}
        : {...build.plan.placements[build.id], x, z, turn, seating};
      if (copy.type === "gate") position.edgeId = copy.edgeId ?? airportLayouts.gateWall(draft.layout, copy)?.id;
      if (copy.type === "shop" && !copy.walkIn) delete position.walkIn;
      build.plan = plan(build.plan.upgrades, {...draft.placements, [build.id]: position});
    }
    const items = planningItems(build.plan.layout);
    const item = items.find(item => item.id === build.id);
    pending = {...build, item, continuing};
    grab = {original: item, copyable: !!copy, height: item.ground ? 0 : floor, attached: new Set(),
      models: modelsFrom(build.plan, build.id), outlines: {}};
    paint();
    if (copy && item.type === "gate") previewGate(item);
    canvas.focus({preventScroll: true});
  }

  function capacityOption(source, type) {
    let cached = capacityCache.get(source);
    if (!cached) {
      cached = {layout: source.layout ?? withUpgrades(source.upgrades, {placements: source.placements}), sites: new Map()};
      capacityCache.set(source, cached);
    }
    if (!cached.sites.has(type)) cached.sites.set(type, airportLayouts.capacitySite(cached.layout, source.upgrades, type));
    return cached.sites.get(type);
  }

  function paintCapacityGoal(busy) {
    capacityPanel.hidden = !capacityGoal;
    if (!capacityGoal) return;
    const goal = capacityGoal;
    if (goal.draft !== draft) {
      goal.draft = draft;
      goal.site = capacityOption(draft, goal.type);
      goal.expansion = goal.type === "gate" && (!goal.site || goal.site.issue) ? airportLayouts.capacityGateExpansion(draft.layout, draft.upgrades) : null;
    }
    const {site, expansion, type} = goal;
    const ready = site && !site.issue;
    const name = type === "gate" && (site ?? expansion?.site) ? "Gate " + (site ?? expansion.site).id : capacityNames[type];
    control("capacity-name").textContent = name;
    const setup = {
      gate: "Keep room for the lounge and aircraft stand beside the apron.",
      carousel: "Keep the belts together and leave space for the delivery chute.",
      checkIn: "Continue the check-in row and leave queue space on the public side.",
      security: "Leave room along the screening wall for the queue and a clear exit toward the gates.",
    };
    const fit = {gate: "Fits beside the apron.", carousel: "Fits beside the existing carousel.",
      checkIn: "Fits in the check-in row.", security: "Fits along the screening wall."};
    const hint = ready ? fit[type] + " Adding it brings the draft total to " + currency.format(constructionCost(applied, site)) + "."
      : expansion ? "Drag the " + expansion.wall.label.toLowerCase() + " out about " + expansion.distance.toFixed(1) +
        " m for the outlined gate."
      : [site?.issue, setup[type]].filter(Boolean).join(" ");
    const message = control("capacity-hint");
    if (message.textContent !== hint) message.textContent = hint;
    capacityPlace.hidden = !ready;
    capacityPlace.textContent = "Place " + name;
    capacityShow.hidden = !expansion;
    capacityPlace.disabled = capacityShow.disabled = capacityManual.disabled = Boolean(busy);
  }

  function showCapacityArea() {
    const {site, expansion} = capacityGoal;
    const target = expansion?.site ?? site;
    if (!target?.item) return;
    const {item} = target;
    if (expansion) {
      selectedId = expansion.wall.id;
      selectionPoint = {x: expansion.wall.x, z: item.z};
    }
    const x = (item.x + (expansion?.wall.x ?? item.x)) / 2;
    frame(x, item.z, item.stand ? 54 : 40, item.stand ? 43 : 34);
    paint();
    if (expansion) (resizeHandles[0].hidden ? capacityShow : resizeHandles[0]).focus({preventScroll: true});
    else control("capacity-place").focus({preventScroll: true});
  }

  function guideCapacity(opening, type) {
    const site = capacityOption(opening, type);
    capacityGoal = {type, draft, site,
      expansion: type === "gate" && (!site || site.issue) ? airportLayouts.capacityGateExpansion(draft.layout, draft.upgrades) : null};
    paint();
    showCapacityArea();
    if (capacityPlace.hidden && capacityShow.hidden) capacityManual.focus({preventScroll: true});
  }

  capacityShow.addEventListener("click", showCapacityArea);
  capacityPlace.addEventListener("click", () => {
    const {site} = capacityGoal;
    capacityGoal = null;
    commit(site, site.id);
  });
  capacityManual.addEventListener("click", () => {
    const {type} = capacityGoal;
    capacityGoal = null;
    startBuild(type === "gate" ? type : "unit-" + type);
  });
  control("capacity-dismiss").addEventListener("click", () => {
    capacityGoal = null;
    paint();
    canvas.focus({preventScroll: true});
  });

  function drop(point) {
    if (!grab) return;
    if (grab.airfieldPreview) return;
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
    const repeat = pending && !grab.copyable && (Object.hasOwn(repeatableAdditions, pending.key) || pending.key === "unit-chair");
    const next = repeat && pending.key, turn = selected.turn;
    commit(candidate, id);
    if (repeat) startBuild(next, true, null, turn);
  }

  function hideResizeHandles() {
    for (const handle of resizeHandles) handle.hidden = true;
  }

  function startResize(part = "exterior", drag = null) {
    wallTool = {resize: true, part, drag};
    wallPreview = null;
    paint();
    if (!drag) canvas.focus({preventScroll: true});
  }

  function wallCandidate(value) {
    const {axis, x, z} = selected;
    const {left, right, back, front} = placementArea(selected, draft.layout);
    const origin = selected[axis], step = axis === "x" ? gridStepX : gridStepZ;
    const [min, max] = axis === "x" ? [left, right] : [back, front];
    const parallel = draft.layout.perimeter
      .filter(edge => edge.id !== selected.id && edge.turn === selected.turn).map(edge => edge.fixed);
    const coord = draft.layout.wings.length ? airportLayouts.snapWingCoordinate(value, origin, step, min, max, parallel)
      : snap(value, origin, step, min, max);
    if (wallPreview?.coordinate === coord) return wallPreview;
    const candidate = Math.abs(coord - origin) < 1e-8 ? draft : candidateAt({x, z, [axis]: coord});
    const {layout} = candidate;
    const wall = airportLayouts.resizedExteriorWall(layout, selected, coord);
    const edge = !layout.wingProblem && wall ? planningItems(layout).find(item => item.id === wall.id)
      : {...selected, [axis]: coord};
    const size = wingSize(airportLayouts.footprintBounds(layout.footprint));
    return {edge, coordinate: coord, candidate, issue: draftProblem(layout), size, price: previewPrice(candidate)};
  }

  function previewResize(point) {
    const {part, drag} = wallTool;
    const exterior = part === "exterior";
    const axis = exterior ? selected.axis : partitionAxis(selected, part);
    const origin = (selected[part] ?? selected)[axis];
    const value = projectPoint(point, drag && !exterior ? wallTop(selected) : floor)[axis];
    const target = drag ? origin + value - drag.origin : value;
    if (exterior) wallPreview = wallCandidate(target);
    else {
      const {placements, coordinate, issue} = resizePartition(draft.layout, selected, part, target);
      if (wallPreview?.coordinate !== coordinate) {
        const candidate = placements === draft.layout.placements ? draft : plan(draft.upgrades, placements);
        const edge = planningItems(candidate.layout).find(item => item.id === selectedId);
        const size = Math.hypot(edge.end.x - edge.start.x, edge.end.z - edge.start.z).toFixed(1) + " m";
        wallPreview = {candidate, coordinate, edge, size, issue: issue || draftProblem(candidate.layout), price: previewPrice(candidate)};
      }
    }
    const {issue, price, size} = wallPreview;
    const relocation = exterior && relocationHint(wallPreview.candidate);
    setMessage(issue || [size, relocation || price].join(" · "), !!issue);
    showTip(point, issue || size + " · " + price, !!issue);
    requestRender();
  }

  function finishResize({candidate, issue, size, edge}) {
    if (issue || candidate === draft) {
      abandonTool();
      paint(issue, !!issue);
    } else {
      const anchor = selectionPoint;
      const message = selected.type === "wall" ? "Terminal " + size + " · Drag the arrow to resize"
        : "Wall " + size + " · Drag either end to resize";
      commit(candidate, edge.id, message);
      selectionPoint = anchor;
    }
  }

  // Only the explicit handle captures a drag. Dragging the map still pans anywhere.
  let handleDrag;
  function handlePoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {x: event.clientX - rect.left, y: event.clientY - rect.top};
  }
  for (const handle of resizeHandles) {
    const part = handle.dataset.part;
    handle.addEventListener("pointerdown", event => {
      if (event.button !== 0 || handleDrag || wallTool && wallTool.part !== part) return;
      const start = handlePoint(event);
      const axis = part === "exterior" ? selected.axis : partitionAxis(selected, part);
      const height = part === "exterior" ? floor : wallTop(selected);
      handleDrag = {id: event.pointerId, start, origin: projectPoint(start, height)[axis]};
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener("pointermove", event => {
      if (event.pointerId !== handleDrag?.id) return;
      const point = handlePoint(event);
      if (!wallTool?.drag) {
        if (Math.hypot(point.x - handleDrag.start.x, point.y - handleDrag.start.y) < 5) return;
        startResize(part, handleDrag);
      }
      previewResize(point);
    });
    handle.addEventListener("pointerup", event => {
      if (event.pointerId !== handleDrag?.id) return;
      const point = handlePoint(event);
      const {start} = handleDrag;
      const moved = Math.hypot(point.x - start.x, point.y - start.y) >= 5;
      if (!wallTool?.drag && moved) startResize(part, handleDrag);
      handleDrag = null;
      if (wallTool?.drag) {
        previewResize(point);
        finishResize(wallPreview);
      } else startResize(part);
    });
    handle.addEventListener("lostpointercapture", event => {
      if (event.pointerId === handleDrag?.id) {
        abandonTool();
        paint();
      }
    });
    handle.addEventListener("click", event => {
      if (!event.detail && !wallTool) startResize(part);
    });
    handle.addEventListener("keydown", event => {
      if (part === "exterior" || wallTool || !event.key.startsWith("Arrow")) return;
      event.preventDefault();
      event.stopPropagation();
      const delta = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -.5 : .5;
      const axis = partitionAxis(selected, part);
      const {placements, issue} = resizePartition(draft.layout, selected, part, (selected[part] ?? selected)[axis] + delta);
      if (issue || placements === draft.layout.placements) {
        if (issue) setMessage(issue, true);
        return;
      }
      const candidate = plan(draft.upgrades, placements);
      const problem = draftProblem(candidate.layout);
      if (problem) setMessage(problem, true);
      else commit(candidate, selectedId, orientationHints.partition);
    });
  }
  function nudgeWidth(direction) {
    if (selected.type === "accessDoor") {
      const {x, z, edgeId, openingWidth} = selected;
      const {min, max, step} = accessDoorWidths;
      const width = Math.max(min, Math.min(max, Number((openingWidth + direction * step).toFixed(2))));
      if (width === openingWidth) return;
      const candidate = candidateAt({x, z, edgeId, width});
      const issue = draftProblem(candidate.layout);
      if (issue) setMessage(issue, true);
      else commit(candidate);
      return;
    }
    const sign = selected.turn < 2 ? -1 : 1;
    const step = selected.axis === "x" ? gridStepX : gridStepZ;
    finishResize(wallCandidate(selected[selected.axis] + sign * direction * step));
  }
  for (const [button, direction] of [[shrink, -1], [expand, 1]]) {
    button.addEventListener("click", () => {
      nudgeWidth(direction);
      // Updated dimensions can add a row above the button in the landscape panel.
      button.scrollIntoView({block: "nearest", inline: "nearest"});
    });
  }

  function wallPoint(point) {
    const {x, z} = projectPoint(point);
    // The exterior rarely falls exactly on the half-metre drawing grid.
    const {footprint, perimeter} = draft.layout;
    const bounds = airportLayouts.footprintBounds(footprint);
    const align = (value, low, high) => Math.abs(value - low) <= .55 ? low
      : Math.abs(value - high) <= .55 ? high : Math.round(value * 2) / 2;
    const edge = axis => perimeter.find(wall => wall.axis === axis &&
      Math.abs(wall.fixed - (axis === "x" ? x : z)) <= .45 &&
      wall.spans.some(([from, to]) => (axis === "x" ? z : x) >= from - .45 && (axis === "x" ? z : x) <= to + .45));
    return {x: edge("x")?.fixed ?? align(x, bounds.left, bounds.right),
      z: edge("z")?.fixed ?? align(z, bounds.back, bounds.front)};
  }

  function wingSize({left, right, back, front}) {
    return (right - left).toFixed(1) + " × " + (front - back).toFixed(1) + " m";
  }

  function relocationHint(candidate) {
    const previous = draft.layout;
    const current = candidate.layout;
    const changes = [];
    if (current.assets.road.z !== previous.assets.road.z) changes.push("Road and parking shift");
    if (current.airfield.runwayZ !== previous.airfield.runwayZ) changes.push("Runway and taxiway shift");
    return changes.join(" · ");
  }

  function wingAnchor(point) {
    const edge = wallTool.edge;
    const contact = projectPoint(point);
    if (Math.abs(contact[edge.axis] - edge.fixed) > 2 && pickAt(point, point.touch) !== edge.id) return;
    const along = contact[edge.axis === "x" ? "z" : "x"];
    const span = closestWallSpan(edge, along);
    if (span[1] - span[0] < 4) return;
    return {along: airportLayouts.snapWingCoordinate(along, 0, .5, ...span), span};
  }

  function previewWing({parent, from, to, depth}) {
    const edge = draft.layout.exterior.find(edge => edge.id === parent);
    const sign = edge.turn < 2 ? -1 : 1;
    const far = edge.fixed + depth * sign;
    const rect = edge.axis === "x" ? {left: Math.min(far, edge.fixed), right: Math.max(far, edge.fixed), back: from, front: to}
      : {left: from, right: to, back: Math.min(far, edge.fixed), front: Math.max(far, edge.fixed)};
    const preview = {rectangle: true, start: {x: rect.left, z: rect.back}, end: {x: rect.right, z: rect.front}};
    if (to - from < 4 || depth < 3) return {...preview, issue: "A wing needs at least 4 m of wall and 3 m of depth."};
    if (wallPreview?.parent === parent && wallPreview.from === from && wallPreview.to === to && wallPreview.depth === depth) return wallPreview;
    const id = wallTool.kind === "wing" ? wallTool.id : nextNumber("wing-");
    const candidate = plan(draft.upgrades, {...draft.placements, [id]: {parent, from, to, depth}});
    return {...preview, parent, from, to, depth, candidate, issue: draftProblem(candidate.layout),
      wing: id + "-" + ["back", "west", "front", "east"][edge.turn],
      detail: [wingSize(rect), relocationHint(candidate)].filter(Boolean).join(" · ")};
  }

  function wingAt(point) {
    const {start, edge} = wallTool;
    if (!start) return {detail: "Choose the first corner on the wall"};
    const contact = projectPoint(point);
    const along = airportLayouts.snapWingCoordinate(contact[edge.axis === "x" ? "z" : "x"], 0, .5, ...start.span);
    const sign = edge.turn < 2 ? -1 : 1;
    const depth = Math.round((contact[edge.axis] - edge.fixed) * sign * 2) / 2;
    const parent = airportLayouts.exteriorOwner(edge, (along + start.along) / 2).id;
    return previewWing({parent, from: Math.min(along, start.along), to: Math.max(along, start.along), depth});
  }

  control("remove-wing").addEventListener("click", () => {
    const placements = {...draft.placements};
    delete placements[selected.wing];
    const candidate = plan(draft.upgrades, placements);
    const issue = draftProblem(candidate.layout);
    if (issue) {
      setMessage(issue, true);
      return;
    }
    commit(candidate, null, "Wing removed from the draft");
  });

  function finishWing(point) {
    wallPreview = wingAt(point);
    if (wallPreview.issue) {
      setMessage(wallPreview.issue, true);
      requestRender();
      return false;
    }
    commitWing(wallPreview);
    return true;
  }

  function commitWing({candidate, detail, wing}) {
    commit(candidate, airportLayouts.perimeterWall(candidate.layout, wing)?.id ?? null, "Wing added · " + detail);
  }

  function beginWingDrag(point) {
    if (wallTool?.kind !== "wing" || wallTool.start) return false;
    const anchor = wingAnchor(point);
    if (!anchor) return false;
    wallTool.dragAnchor = anchor;
    return true;
  }

  function dragWing(point) {
    if (!wallTool?.dragAnchor) return;
    wallTool.start = wallTool.dragAnchor;
    wallPreview = wingAt(point);
    const {detail, issue, candidate} = wallPreview;
    showTip(point, issue || detail + " · " + previewPrice(candidate), !!issue);
    requestRender();
  }

  function endWingDrag(point) {
    if (!wallTool?.dragAnchor) return;
    wallTool.start = wallTool.dragAnchor;
    wallTool.dragAnchor = null;
    finishWing(point);
  }

  function cancelWingDrag() {
    if (!wallTool?.dragAnchor) return;
    wallTool.start = wallTool.dragAnchor = wallPreview = null;
    paint();
  }

  addWing.addEventListener("click", () => {
    const edge = selected;
    abandonTool();
    wallTool = {kind: "wing", edge, id: nextNumber("wing-"), start: null};
    paint();
    canvas.focus({preventScroll: true});
  });

  function wallAt(point) {
    const end = wallPoint(point);
    const start = wallTool.start ?? end;
    const {replacement, kind} = wallTool;
    if (kind === "door") {
      const door = airportLayouts.nearestDoor(draft.layout, projectPoint(point));
      if (!door) return {issue: "Choose an interior wall at least 2 m long."};
      const candidate = plan(draft.upgrades, {...draft.placements, [wallTool.id]: door});
      return {candidate, issue: draftProblem(candidate.layout), detail: "Door"};
    }
    if (kind === "floor" && material === "lift") {
      const {x, z} = projectPoint(point);
      const patch = draft.layout.floors.find(p => x >= p.x && x <= p.endX && z >= p.z && z <= p.endZ);
      if (!patch) return {issue: "Choose existing flooring."};
      const placements = {...draft.placements};
      delete placements[patch.id];
      return {candidate: plan(draft.upgrades, placements), rectangle: true, start: patch,
        end: {x: patch.endX, z: patch.endZ}, detail: "Lift finish"};
    }
    if (kind === "room" || kind === "floor") {
      if (!wallTool.start) return {start, end, detail: "First corner"};
      if (kind === "room") {
        const wing = airportLayouts.wingFromRoom(draft.layout, start, end);
        if (wing) return previewWing(wing);
      }
      const result = airportLayouts.drawRoom(draft.layout, start, end, kind === "floor" ? material : null);
      const candidate = result.placements && plan(draft.upgrades, result.placements);
      return {start, end, rectangle: true, candidate, issue: result.issue || draftProblem(candidate.layout),
        detail: Math.abs(start.x - end.x).toFixed(1) + " × " + Math.abs(start.z - end.z).toFixed(1) + " m"};
    }
    const alongX = Math.abs(end.x - start.x) >= Math.abs(end.z - start.z);
    if (wallTool.start && !replacement) {
      const wing = airportLayouts.wingFromWall(draft.layout, start, end, alongX ? "x" : "z");
      if (wing) return previewWing(wing);
    }
    if (alongX) end.z = start.z;
    else end.x = start.x;
    if (!wallTool.start) return {start, end};
    if (Math.hypot(end.x - start.x, end.z - start.z) < 1) return {start, end, issue: "Draw a wall at least 1 m long."};
    const position = {...start, endX: end.x, endZ: end.z};
    const candidate = plan(draft.upgrades, replacement ? movePlacement(draft.layout, replacement, position)
      : {...draft.placements, [wallTool.id]: position});
    return {start, end, candidate, issue: draftProblem(candidate.layout)};
  }

  function startWall(replacement, kind = "wall") {
    abandonTool();
    if (!replacement) selectedId = null;
    wallTool = {kind, id: replacement?.id ?? nextNumber(kind === "door" ? "door-" : "partition-"), replacement, start: null};
    paint(replacement && kind === "wall" ? "Choose a new start and end anywhere inside the terminal" : "");
    canvas.focus({preventScroll: true});
  }

  structure.addEventListener("click", event => {
    const {tool, accessDoor} = event.target.dataset;
    if (tool) startWall(null, tool);
    if (accessDoor && beginMove(accessDoor)) canvas.focus({preventScroll: true});
  });
  finishes.addEventListener("click", event => {
    if (!event.target.dataset.finish) return;
    material = event.target.dataset.finish;
    startWall(null, "floor");
  });

  function tap(point, touch) {
    if (demolish) {
      const id = pickAt(point, touch);
      selected = placedItems.find(item => item.id === id);
      if (!selected || protectedItem(selected)) {
        setMessage(selected ? selected.label + " must stay in the airport." : "Select an item to remove.", true);
        return;
      }
      removeSelected();
    } else if (wallTool?.resize) {
      previewResize(point);
      if (!wallPreview.issue) finishResize(wallPreview);
    } else if (wallTool?.kind === "wing") {
      if (wallTool.start) finishWing(point);
      else {
        wallTool.start = wingAnchor({...point, touch});
        wallTool.dragAnchor = null;
        paint(wallTool.start ? "" : "Start on an exposed section of the selected wall", !wallTool.start);
      }
    } else if (wallTool) {
      const {kind} = wallTool;
      if (!wallTool.start && kind !== "door" && !(kind === "floor" && material === "lift")) {
        wallTool.start = wallPoint(point);
        wallPreview = wallAt(point);
        paint();
      } else {
        wallPreview = wallAt(point);
        const {candidate, issue} = wallPreview;
        if (issue) { setMessage(issue, true); requestRender(); }
        else if (wallPreview.wing) commitWing(wallPreview);
        else if (kind !== "wall") {
          const {id, replacement} = wallTool;
          commit(candidate, kind === "door" ? id : null);
          if (!replacement && kind === "room") startWall(null, "door");
          if (kind === "floor") startWall(null, "floor");
        } else {
          const chain = !wallTool.replacement;
          const end = wallPreview.end;
          commit(candidate, wallTool.id, "Wall added to the draft.");
          if (chain) {
            selectedId = null;
            wallTool = {kind: "wall", id: nextNumber("partition-"), start: end, continuing: true};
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

  function clearHover(keepPreview = false) {
    if ((wallPreview && !wallTool?.drag) || (pending && dropPreview && !keepPreview && selected.type !== "gate")) {
      wallPreview = dropPreview = null;
      requestRender();
    }
    tip.hidden = true;
    canvas.removeAttribute("data-station-hover");
  }

  function pan(pointer) {
    clearHover(true);
    // A pinch moves the camera without choosing either finger as a drop target.
    if (grab && pointer) updatePointer(pointer, true);
  }

  function cameraTurned() {
    pan(canvas.matches(":hover") ? lastPointer : null);
  }

  function hover(point) {
    if (grab) updatePointer(point);
    else if (wallTool?.resize) previewResize(point);
    else if (wallTool?.kind === "wing") {
      wallPreview = wingAt(point);
      const {detail, issue, candidate} = wallPreview;
      showTip(point, issue || detail + (candidate ? " · " + previewPrice(candidate) : ""), !!issue);
      requestRender();
    } else if (wallTool) {
      if (feedback.hasAttribute("data-invalid")) setMessage("Choose another position");
      wallPreview = wallAt(point);
      const {start, end, issue, candidate} = wallPreview;
      const detail = wallPreview.detail || (candidate ? Math.hypot(end.x - start.x, end.z - start.z).toFixed(1) + " m" : "Start wall");
      showTip(point, issue || (wallPreview.wing ? "Wing · " : "") + detail + (candidate ? " · " + previewPrice(candidate) : ""), !!issue);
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

  function previewAtOrigin() {
    if (selected.type === "gate") return previewGate(selected);
    if (selected.type === "accessDoor") return previewAccessDoor(selected);
    const candidate = grab.plan ?? draft;
    const issue = draftProblem(candidate.layout);
    const {x, z} = selected;
    dropPreview = {candidate, issue, x, z, dx: 0, dz: 0, outside: false,
      price: issue || previewPrice(candidate), outline: footprint(selected, issue ? "#d0604d" : "#ffb74a")};
    if (issue) setMessage(issue, true);
    requestRender();
  }

  function rotate() {
    if (!selected || wallTool || demolish) return;
    if (!selected.rotations) {
      setMessage(orientationHints[selected.type] ?? selected.label + " has a fixed orientation.");
      return;
    }
    if (!grab && !beginMove(selected.id)) return;
    if (selected.local) {
      const {id} = selected;
      const layout = grab.plan?.layout ?? draft.layout;
      grab.plan = plan(draft.upgrades, airportLayouts.rotateAirfield(layout));
      grab.item = planningItems(grab.plan.layout).find(item => item.id === id);
      grab.airfieldPreview = createAirport(grab.plan.layout).terminalScene({editing: true});
      grab.models = [];
      lastPointer = null;
      const issue = draftProblem(grab.plan.layout);
      paint(issue || "Confirm turn to keep the runway and its connections", !!issue);
      previewAtOrigin();
      fit(grab.plan.layout);
      canvas.focus({preventScroll: true});
      return;
    }
    if (selected.type === "gate") {
      const turn = ((dropPreview?.turn ?? selected.turn) + 1) % 4;
      previewGate(gateTarget(null, turn));
      lastPointer = null;
      tip.hidden = true;
      canvas.focus({preventScroll: true});
      return;
    }
    const turn = ((selected.turn ?? 0) + 1) % 4;
    const {id, x, z, offsetX, offsetZ} = selected;
    // Some units save a door or scanner position. Keep the centre of the whole unit under the cursor.
    const [nextX, nextZ] = selected.type === "carousel" ? [offsetX, offsetZ] : airportLayouts.rotateOffset(offsetX, offsetZ, 1);
    const position = {x: x + offsetX - nextX, z: z + offsetZ - nextZ, turn};
    const source = pending ?? grab;
    const base = source.plan ?? draft;
    source.plan = plan(base.upgrades, movePlacement(base.layout, selected, position, {attachmentIds: grab.attached}));
    source.item = planningItems(source.plan.layout).find(item => item.id === id);
    // The centre stays fixed through a turn, so keep the original grab offset.
    grab.models = modelsFrom(source.plan, id, grab.attached);
    grab.outlines = {};
    dropPreview = null;
    paint();
    if (lastPointer) updatePointer(lastPointer);
    else if (!pending) previewAtOrigin();
    canvas.focus({preventScroll: true});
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
    const issue = draftProblem(candidate.layout);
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
    capacityGoal = null;
    canvas.removeAttribute("data-placing");
    canvas.removeAttribute("data-station-hover");
    canvas.removeAttribute("tabindex");
    canvas.removeAttribute("aria-keyshortcuts");
    panel.hidden = terminalButton.hidden = true;
    drawnDraft = airportObjects = sceneObjects = focus = selected = null;
  }

  moveButton.addEventListener("click", () => {
    if (!selected) return;
    if (selected.type === "partition") startWall(selected);
    else beginMove(selected.id);
  });
  keep.addEventListener("click", () => {
    if (keep.hidden || keep.disabled) return;
    const candidate = selected.type === "gate" ? dropPreview.candidate : grab.plan;
    if (candidate === draft) cancelPlacement();
    else commit(candidate, selected.id);
  });
  copyButton.addEventListener("click", duplicate);
  rotateButton.addEventListener("click", rotate);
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
  control("clear").addEventListener("click", () => {
    const placements = {...draft.placements};
    for (const item of placedItems) {
      if (protectedItem(item) || parked.has(item.id) || item.ground && !item.stand) continue;
      const position = item.start ? {...item.start, endX: item.end.x, endZ: item.end.z} : {x: item.x, z: item.z};
      placements[item.id] = {...placements[item.id], ...position, removed: true};
    }
    for (const patch of draft.layout.floors) delete placements[patch.id];
    if (placements["extra-restrooms"]) placements["extra-restrooms"] = {...placements["extra-restrooms"], removed: true};
    if (placements["wall-screening"]) placements["wall-screening"] = {...placements["wall-screening"], baseZ: draft.layout.security.checkpointZ};
    category = "terminal";
    commit(plan(draft.upgrades, placements), null, "Interior cleared. Undo to restore it or open Build to start again.");
  });
  control("draw-wall").addEventListener("click", () => wallTool ? selectMode() : startWall());
  removeButton.addEventListener("click", removeSelected);
  catalogue.addEventListener("click", event => {
    const button = event.target.closest("[data-build]");
    if (!button) return;
    if (category !== "infrastructure") return startBuild(button.dataset.build);
    abandonTool();
    selectionPoint = null;
    selectedId = button.dataset.build;
    paint();
    const span = selected.width + selected.depth;
    frame(selected.x, selected.z, Math.max(41, span * .9), Math.max(35, span * .62), 0);
    canvas.focus({preventScroll: true});
  });
  gateLayouts.addEventListener("click", event => {
    const button = event.target.closest("[data-seating]");
    if (!button || button.dataset.seating === selected.seating) return;
    const {x, z} = selected;
    const candidate = plan(draft.upgrades, movePlacement(draft.layout, selected, {x, z, seating: button.dataset.seating}));
    const issue = draftProblem(candidate.layout);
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
    if (key === "d" || key === "delete" || key === "r" || key === "b" || key === "w" || key === "x") {
      event.preventDefault();
      if (key === "d") duplicate();
      else if (key === "delete") removeSelected();
      else if (key === "r") rotate();
      else if (key === "b") toggleBuild();
      else if (key === "w") control("draw-wall").click();
      else control("demolish").click();
      return;
    }
    if (event.target !== canvas || demolish || !tray.hidden) return;
    if (event.key === "Enter" && !keep.hidden) {
      event.preventDefault();
      keep.click();
      return;
    }
    if ((event.key === " " || event.key === "Enter") && !grab && !wallTool) {
      event.preventDefault();
      event.stopPropagation();
      const index = placedItems.findIndex(item => item.id === selectedId);
      selectionPoint = null;
      selectedId = placedItems[(index + 1) % placedItems.length]?.id;
      paint();
      revealKeyboardSelection();
      return;
    }
    const moves = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
    if (!selected || !Object.hasOwn(moves, event.key) || grab || wallTool || ["partition", "door"].includes(selected.type)) return;
    event.preventDefault();
    const [stepX, stepZ] = rotateOffset(...moves[event.key], renderer.view.turn);
    const dx = stepX * gridStepX, dz = stepZ * gridStepZ, {x, z} = selected;
    if (selected.type === "accessDoor") {
      const target = accessDoorTarget({x: x + dx, z: z + dz});
      if (!target || target.x === x && target.z === z && target.edgeId === selected.edgeId) return;
      const candidate = candidateAt(target);
      const issue = draftProblem(candidate.layout);
      if (issue) setMessage(issue, true);
      else commit(candidate);
      return;
    }
    const {left, right, back, front} = placementArea(selected, draft.layout);
    const candidate = candidateAt({x: Math.min(right, Math.max(left, x + dx)), z: Math.min(front, Math.max(back, z + dz))});
    const issue = draftProblem(candidate.layout);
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
  return {load, close, requestClose, focusTerminal, capacityOption, guideCapacity, fit, draw, tap, hover, clearHover, pan, cameraTurned, cancelPlacement,
    beginWingDrag, dragWing, endWingDrag, cancelWingDrag};
}
