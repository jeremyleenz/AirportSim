"use strict";

function createTerminalPlanner(panel, canvas, renderer, save, requestRender) {
  const {planningAreas, queueRows, queueSpacing, starter, stations, stationPositions,
    withUpgrades, placementProblem} = airportLayouts;
  const select = panel.querySelector("#planner-facility");
  const cancel = panel.querySelector("#planner-cancel-placement");
  const feedback = panel.querySelector("#planner-feedback");
  const apply = panel.querySelector("#planner-apply");
  const undo = panel.querySelector("#planner-undo");
  const nudgeButtons = Array.from(panel.querySelectorAll(".planner-moves button"));
  const display = new Intl.NumberFormat(undefined, {maximumFractionDigits: 1});
  // The horizontal grid lines up with the starter stations and their 3.6 m queue spacing.
  const gridOriginX = starter.checkIn.banks[0].x;
  const gridStepX = .6, gridStepZ = .5;
  const {floor} = starter.terminal;
  const lift = .9;
  const {Mesh} = world;
  const equipmentSizes = {
    checkIn: [2.15, 1.23],
    security: [3.35, 3.90]
  };
  const stationFootprints = Object.fromEntries(Object.entries(equipmentSizes).map(([type, [width, depth]]) => {
    const {front, width: queueWidth, deskZ, checkpointZ} = starter[type];
    const tail = front - (deskZ ?? checkpointZ) + (queueRows - 1) * queueSpacing + .18;
    const centerZ = (tail - depth / 2) / 2;
    const footprintWidth = Math.max(width, queueWidth + .32);
    const footprintDepth = tail + depth / 2;
    const height = floor + .091;
    const halfWidth = footprintWidth / 2, back = -depth / 2;
    const corners = [[-halfWidth, back], [halfWidth, back], [halfWidth, tail], [-halfWidth, tail], [-halfWidth, back]];
    const outline = color => new Mesh().path(corners, .14, height, color);
    const pickup = new Mesh().rect(0, height, centerZ, footprintWidth, footprintDepth, "#ffffff");
    return [type, {available: outline("#ffb74a"), blocked: outline("#d0604d"), pickup}];
  }));
  let upgrades, applied, draft, history, selected, placing;
  let drawnDraft, airportObjects, sceneObjects, heldMesh, grabbedPosition, heldOffset, dropPreview, focus;

  function load(opening, dayLabel) {
    upgrades = opening.upgrades;
    applied = stationPositions(withUpgrades(upgrades, {placements: opening.placements}));
    draft = applied;
    history = [];
    placing = false;
    select.replaceChildren();
    panel.querySelector("#planner-opening").textContent = "Planning for " + dayLabel;
    panel.querySelector(".planner-keyboard").open = false;
    panel.hidden = false;
    paint();
  }

  function fit() {
    const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
    renderer.view.zoom = Math.min(width / 25, height / 17) / Math.min(width / 151, height / 89);
    focus = [0, floor, 23.3];
  }

  function draw() {
    const objects = [...sceneObjects];
    if (heldMesh) {
      const {x, z, blocked} = dropPreview;
      const mesh = stationFootprints[selected.type][blocked ? "blocked" : "available"];
      objects.push({mesh, x, z, castShadow: false, guide: true});
      objects.push({mesh: heldMesh, ...heldOffset, y: lift, guide: true});
    }
    renderer.render(objects, focus);
    focus = undefined;
  }

  function paint(message = "", rejected = false) {
    const layout = withUpgrades(upgrades, {placements: draft});
    const facilities = stations(layout);
    selected = facilities.find(({id}) => id === select.value);
    select.replaceChildren(new Option("Choose a facility", ""), ...facilities.map(({label, id}) => new Option(label, id)));
    select.value = selected?.id ?? "";
    canvas.toggleAttribute("data-placing", placing);
    canvas.removeAttribute("data-station-hover");
    if (!placing) grabbedPosition = heldOffset = dropPreview = null;
    cancel.hidden = !placing;
    const issue = placementProblem(layout);
    if (drawnDraft !== draft) {
      const pickupAreas = facilities.map(({id, type, x, z}) => ({
        mesh: stationFootprints[type].pickup, x, z, stationId: id, pickOnly: true
      }));
      airportObjects = [...createAirport(layout).terminalScene(), ...pickupAreas];
      drawnDraft = draft;
    }
    heldMesh = placing ? airportObjects.find(object => object.stationEquipment && object.stationId === selected.id).mesh : null;
    sceneObjects = placing ? airportObjects.filter(object => object.stationId !== selected.id) : airportObjects;
    requestRender();
    for (const button of nudgeButtons) button.disabled = !selected || (Boolean(button.dataset.moveZ) && selected.type === "security");
    undo.disabled = history.length === 0;
    apply.disabled = placing || Boolean(issue) || !Object.keys(draft).some(id => draft[id].x !== applied[id].x || draft[id].z !== applied[id].z);
    let position = "";
    if (selected) {
      const {x, z} = selected;
      const across = x === 0 ? "at the entrance centreline" : display.format(Math.abs(x)) + " m " + (x < 0 ? "west" : "east") + " of centre";
      position = across + " · " + display.format(28.91 - z) + " m from the front wall";
    }
    feedback.textContent = message || (placing ? "Holding " + selected.label.toLowerCase() + ". Choose its new position."
      : issue || position);
    feedback.toggleAttribute("data-invalid", rejected || Boolean(issue));
  }

  function withinArea(point) {
    if (!point) return false;
    const {x, z} = point;
    const {left, right, back, front} = planningAreas[selected.type];
    return x >= left && x <= right && z >= back && z <= front;
  }

  function placementIssue(point) {
    const {id, type} = selected;
    if (!withinArea(point)) {
      return type === "security" ? "Set the security lane along the screening wall." : "Set the desk just in front of the screening wall.";
    }
    return placementProblem(withUpgrades(upgrades, {placements: {...draft, [id]: point}}));
  }

  function move(point) {
    const issue = placementIssue(point);
    if (issue) {
      paint(issue, true);
      return;
    }
    const {id} = selected;
    placing = false;
    if (Math.abs(point.x - draft[id].x) > 1e-8 || Math.abs(point.z - draft[id].z) > 1e-8) {
      history.push(draft);
      draft = {...draft, [id]: point};
    }
    paint();
  }

  function floorPosition({x, y}) {
    const [worldX, , worldZ] = renderer.pointOnPlane(x, y, floor);
    return {x: worldX, z: worldZ};
  }

  function snapCoordinate(value, origin, step, min, max, direction = 0) {
    const offset = (value - origin) / step;
    const first = Math.ceil((min - origin) / step);
    const last = Math.floor((max - origin) / step);
    let index = Math.round(offset);
    if (direction > 0) index = Math.floor(offset + 1e-8) + 1;
    if (direction < 0) index = Math.ceil(offset - 1e-8) - 1;
    return Number((origin + Math.max(first, Math.min(last, index)) * step).toFixed(2));
  }

  function cancelPlacement() {
    if (!placing) return false;
    placing = false;
    paint();
    return true;
  }

  select.addEventListener("change", () => {
    placing = false;
    paint();
  });
  cancel.addEventListener("click", () => {
    cancelPlacement();
    panel.querySelector("#planner-title").focus();
  });

  function tap(point, touch) {
    if (placing) drop(point);
    else pickUp(point, touch);
  }

  function pickUp(point, touch = false) {
    if (placing) return true;
    const {x, y} = point;
    let id = renderer.pickStation(x, y);
    if (!id && touch) {
      for (const [dx, dy] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) {
        id = renderer.pickStation(x + dx, y + dy);
        if (id) break;
      }
    }
    if (!id) return false;
    grabbedPosition = floorPosition(point);
    select.value = id;
    placing = true;
    paint();
    updatePointer(point);
    return true;
  }

  function drop(point) {
    if (placing) move(updatePointer(point));
  }

  function updatePointer(point) {
    const floorPoint = floorPosition(point);
    const targetX = selected.x + (floorPoint.x - grabbedPosition.x);
    const targetZ = selected.z + (floorPoint.z - grabbedPosition.z);
    // Project at the lifted model's height so the original grab point stays under the cursor.
    const [heldX, , heldZ] = renderer.pointOnPlane(point.x, point.y, floor + lift);
    heldOffset = {x: heldX - grabbedPosition.x, z: heldZ - grabbedPosition.z};
    const {left, right, back, front} = planningAreas[selected.type];
    const depthMargin = selected.type === "security" ? .75 : .25;
    const outside = targetX < left || targetX > right ||
      targetZ < back - depthMargin || targetZ > front + depthMargin;
    const x = snapCoordinate(targetX, gridOriginX, gridStepX, left, right);
    const z = snapCoordinate(targetZ, back, gridStepZ, back, front);
    const placement = outside ? null : {x, z};
    if (dropPreview?.x !== x || dropPreview.z !== z || dropPreview.outside !== outside) {
      dropPreview = {x, z, outside, blocked: Boolean(placementIssue(placement))};
    }
    requestRender();
    return placement;
  }

  function hover(point) {
    if (placing) {
      if (point) updatePointer(point);
    } else {
      canvas.toggleAttribute("data-station-hover", Boolean(point && renderer.pickStation(point.x, point.y)));
    }
  }

  function close() {
    canvas.removeAttribute("data-placing");
    canvas.removeAttribute("data-station-hover");
    panel.hidden = true;
    drawnDraft = airportObjects = sceneObjects = heldMesh = grabbedPosition = heldOffset = dropPreview = focus = undefined;
  }

  for (const button of nudgeButtons) {
    button.addEventListener("click", () => {
      const {moveX, moveZ} = button.dataset;
      const direction = Number(moveX ?? moveZ);
      const {left, right, back, front} = planningAreas[selected.type];
      const from = draft[select.value];
      const axis = moveX ? "x" : "z";
      const next = moveX ? snapCoordinate(from.x, gridOriginX, gridStepX, left, right, direction)
        : snapCoordinate(from.z, back, gridStepZ, back, front, direction);
      if (direction * (next - from[axis]) > 1e-8) move({...from, [axis]: next});
    });
  }
  undo.addEventListener("click", () => {
    if (history.length) draft = history.pop();
    placing = false;
    paint();
    if (undo.disabled) panel.querySelector("#planner-title").focus();
  });
  apply.addEventListener("click", () => {
    if (apply.disabled) return;
    if (!save(draft)) {
      paint("The layout could not be saved. Check browser storage and try again.");
      return;
    }
    applied = draft;
    history = [];
    placing = false;
    paint("Layout saved for the next shift.");
    panel.querySelector("#planner-title").focus();
  });
  return {load, close, fit, draw, tap, pickUp, drop, hover, cancelPlacement};
}
