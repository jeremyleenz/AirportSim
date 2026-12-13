"use strict";

function createBaggage(airport, carouselCreditGrace) {
  const beltSpeed = 5;
  const tugSpeed = 7;
  const bagsPerTrailer = 6;
  const inboundBagsPerTrailer = 3 * bagsPerTrailer;
  const firstInboundLoad = 10;
  const batchSize = 2 * bagsPerTrailer;
  const batchWait = 3.5;
  const trailerSpacing = 2.18;
  const handlerSpeed = 3.6;
  const loaderBeltSpeed = 2.2;
  const loaderTravelTime = 1.1;
  const loaderStandby = .75;
  const claimSpeed = 2.5;
  const sortingDelay = 2.6;
  const {carousels} = airport.baggageClaim;
  const carouselRoutes = new Map(carousels.map(({id, loop, feed}) => [id, {loop: timedPath(loop, 0, claimSpeed), feed}]));
  const atGate = new Set(["deplaning", "parked", "boarding", "closing", "ready", "overnight"]);
  const loaderRoutes = airport.gates.map((_, gate) => {
    const [transfer, foot, hatch] = airport.luggageToAircraft(gate);
    const dx = hatch[0] - foot[0], dz = hatch[2] - foot[2];
    return {transfer, foot, hatch, dx, dz, angle: Math.atan2(dx, dz), length: Math.hypot(dx, dz)};
  });
  const tugRoutes = loaderRoutes.map(({transfer, foot}, index) => {
    const [sortingX, , returnZ] = transfer;
    const z = returnZ - 1.25;
    const x = foot[0] - 1.05;
    const depot = [sortingX - 2.7, 0, z];
    const gate = airport.gates[index];
    if (gate.turn) {
      // Wrap around the building instead of taking the tug through the terminal.
      const {buildingLeft, buildingRight, terminalFrontZ} = airport.terminalPaths;
      const lane = gate.taxiPath.at(-1)[0] < buildingLeft ? buildingLeft - 3 : buildingRight + 3;
      const approach = [depot, [lane, 0, z]];
      if (gate.turn === 2) approach.push([lane, 0, terminalFrontZ + 3], [x, 0, terminalFrontZ + 3]);
      else approach.push([lane, 0, foot[2]]);
      const route = timedPath([...approach, [x, 0, foot[2]], ...approach.slice().reverse()], 0, tugSpeed);
      route.arrival = route[approach.length].time;
      route.depotTime = route.at(-1).time;
      return route;
    }
    return timedPath([depot, [x, 0, z], [x - 2.1, 0, z], [x - 3.25, 0, z + .68],
      [x - 2.1, 0, returnZ], [sortingX + 1.1, 0, returnZ], [sortingX + 2, 0, z + .75],
      [sortingX + 1.9, 0, z], depot], 0, tugSpeed);
  });

  function create(claimWaitGrace = Infinity) {
    return {items: [], arrivals: [], claims: [], claimBags: [], nextFeedAt: new Map(), trip: null,
      claimPriority: null, claimWaitGrace, claimStats: {delayedPassengers: 0, fullBeltWaitSeconds: 0, creditWaitSeconds: 0},
      loaders: loaderRoutes.map(() => ({docked: 0, stayUntil: 0, direction: 0, offset: 0}))};
  }

  function timedPath(points, start, speed, finalSpeed = speed) {
    const path = [{point: points[0], time: start}];
    for (let i = 1; i < points.length; i++) {
      const [x, y, z] = points[i];
      const [oldX, oldY, oldZ] = points[i - 1];
      const duration = Math.hypot(x - oldX, y - oldY, z - oldZ) / (i === points.length - 1 ? finalSpeed : speed);
      path.push({point: points[i], time: path.at(-1).time + duration});
    }
    return path;
  }

  function poseOnPath(path, now) {
    const next = path.findIndex(waypoint => waypoint.time > now);
    const index = next < 0 ? path.length - 1 : Math.max(1, next);
    const {point: [x, y, z], time} = path[index - 1];
    const {point: [toX, toY, toZ], time: end} = path[index];
    const t = Math.min(1, (now - time) / (end - time));
    return {x: x + (toX - x) * t, y: y + (toY - y) * t, z: z + (toZ - z) * t,
      angle: Math.atan2(toX - x, toZ - z)};
  }

  function trailerPose(path, time, trailer) {
    return poseOnPath(path, time - (trailer + 1) * trailerSpacing / tugSpeed);
  }

  function bagSlot(pose, index) {
    const slot = index % bagsPerTrailer;
    const x = (slot % 2 - .5) * .48;
    const y = .42 + Math.floor(index / bagsPerTrailer) * .34;
    const z = (Math.floor(slot / 2) - 1) * .52;
    const c = Math.cos(pose.angle), s = Math.sin(pose.angle);
    return [pose.x + x * c + z * s, y, pose.z - x * s + z * c];
  }

  function checkedIn(animation, flight, person, now, deskZ, deskX = person.position[0]) {
    if (person.index * 37 % 100 >= 58) return;
    animation.items.push({flight, person, path: timedPath(airport.luggageFromDesk(deskX, deskZ), now, beltSpeed), loading: false});
  }

  function arrived(animation, flight) {
    const count = Math.round(flight.incomingPassengers * (.55 + Math.random() * .1));
    const colors = airport.baggageColors.length;
    const indices = Array.from({length: flight.incomingPassengers}, (_, index) => index);
    const byPassenger = new Map();
    for (let i = 0; i < count; i++) {
      const j = i + Math.floor(Math.random() * (indices.length - i));
      [indices[i], indices[j]] = [indices[j], indices[i]];
      byPassenger.set(indices[i], {color: Math.floor(Math.random() * colors), flight});
    }
    if (count) {
      const bags = [...byPassenger.values()];
      animation.arrivals.push({flight, bags: [...bags], firstTrip: true});
      animation.claims.push({flight, bags});
    }
    return byPassenger;
  }

  function waitingClaims({claims, claimPriority}) {
    return claims.filter(({flight}) => flight.carousel === null).sort((a, b) =>
      Number(b.flight.id === claimPriority) - Number(a.flight.id === claimPriority) ||
      (a.readyAt ?? Infinity) - (b.readyAt ?? Infinity) || 0);
  }

  function claimBoard(animation, now = -Infinity) {
    const assigned = carousels.map(({id, number}) =>
      ({id, number, flight: animation.claims.find(({flight}) => flight.carousel === id)?.flight}));
    const waiting = waitingClaims(animation);
    const canPrioritise = assigned.every(({flight}) => flight) && waiting.filter(({readyAt}) => readyAt !== undefined).length > 1;
    const creditsAccruing = waiting.some(({bags}) => bags.some(bag => creditsAccrueFor(bag, now)));
    return {carousels: assigned, waiting, canPrioritise, claimPriority: animation.claimPriority, creditsAccruing};
  }

  function toggleClaimPriority(animation, id) {
    if (animation.claimPriority === id) {
      animation.claimPriority = null;
      return true;
    }
    const {waiting, canPrioritise} = claimBoard(animation);
    if (!canPrioritise || !waiting.some(({flight, readyAt}) => flight.id === id && readyAt !== undefined)) return false;
    animation.claimPriority = id;
    return true;
  }

  function assignCarousels(animation, now) {
    for (const claim of animation.claims) {
      if (claim.flight.carousel !== null || claim.readyAt !== undefined) continue;
      const readyAt = claim.bags.reduce((earliest, bag) => pending(bag) ? Math.min(earliest, readyForBeltAt(bag)) : earliest, Infinity);
      if (readyAt <= now) claim.readyAt = readyAt;
    }
    const ready = waitingClaims(animation).filter(({readyAt}) => readyAt !== undefined);
    if (!ready.some(({flight}) => flight.id === animation.claimPriority)) animation.claimPriority = null;
    for (const {id} of carousels) {
      if (animation.claims.some(({flight}) => flight.carousel === id)) continue;
      const claim = ready.shift();
      if (!claim) break;
      claim.flight.carousel = id;
      if (animation.claimPriority === claim.flight.id) animation.claimPriority = null;
    }
  }

  function isActive(bag, now) {
    return bag.person.zone !== "missed" && bag.flight.stage !== "outbound" &&
      (!bag.loading || now < bag.path.at(-1).time);
  }

  function trackCarry(crew, from, to, putDownAt) {
    const backAt = putDownAt + to.time - from.time;
    crew.transfers.push({from, to, putDownAt, backAt});
    crew.freeAt = backAt + .12;
  }

  function dispatch(animation, now) {
    const waiting = animation.items.filter(bag => !bag.loading &&
      now >= bag.path.at(-1).time && atGate.has(bag.flight.stage));
    const first = waiting[0];
    if (!first) return;
    const bags = waiting.filter(bag => bag.flight === first.flight).slice(0, batchSize);
    if (bags.length < batchSize && now < first.path.at(-1).time + batchWait) return;

    const {gate} = first.flight;
    const route = tugRoutes[gate];
    const arrival = route.arrival ?? route[1].time;
    const {foot, hatch} = loaderRoutes[gate];
    const crews = [0, 1].map(index => ({trailer: trailerPose(route, arrival, index), transfers: [], freeAt: now + arrival + .2}));
    let nextBeltAt = now + arrival;
    for (let slotIndex = 0; slotIndex < bagsPerTrailer; slotIndex++) {
      for (const [index, crew] of crews.entries()) {
        const bag = bags[index * bagsPerTrailer + slotIndex];
        if (!bag) continue;
        const slot = bagSlot(crew.trailer, slotIndex);
        const pickup = [slot[0], .56, crew.trailer.z - 1.28];
        const placement = [foot[0] + .34 + index * .11, foot[1] + .06, foot[2] + .30 + index * .28];
        const path = timedPath([slot, pickup, placement, foot, hatch], 0, handlerSpeed, loaderBeltSpeed);
        const start = Math.max(crew.freeAt, nextBeltAt - path.at(-2).time);
        for (const step of path) step.time += start;
        const [, pickedUp, carried, onBelt] = path;
        trackCarry(crew, pickedUp, carried, onBelt.time);
        nextBeltAt = onBelt.time + .36;
        bag.path = path;
        bag.loading = true;
      }
    }
    const returnAt = Math.max(...crews.map(crew => crew.freeAt));
    animation.trip = {bags, crews, route, start: now, arrival, returnAt, finish: returnAt + route.at(-1).time - arrival};
  }

  function collect(animation, flight, bags, now) {
    const {gate} = flight;
    const route = tugRoutes[gate];
    const arrival = route.arrival ?? route[1].time;
    const {transfer, foot, hatch} = loaderRoutes[gate];
    const crews = [[], []];
    bags.forEach((bag, index) => {
      const trailerIndex = Math.floor(index / inboundBagsPerTrailer);
      const trailer = trailerPose(route, arrival, trailerIndex);
      const slot = bagSlot(trailer, index % inboundBagsPerTrailer);
      const [onAircraft, offBelt, stowed] = timedPath([hatch, foot, slot], now + arrival + .35 + index * .31, loaderBeltSpeed, 4.5);
      // Fit the staff animation into the existing transfer so carousel timing stays intact.
      const handoff = (fraction, height) => ({point: [foot[0] + (slot[0] - foot[0]) * fraction, height,
        foot[2] + (slot[2] - foot[2]) * fraction], time: offBelt.time + (stowed.time - offBelt.time) * fraction});
      const pickup = handoff(.24, .55);
      const placement = handoff(.82, .58);
      bag.loadPath = [onAircraft, offBelt, pickup, placement, stowed];
      const handlers = crews[trailerIndex];
      let handler = handlers.find(({freeAt}) => pickup.time >= freeAt);
      if (!handler) {
        handler = {transfers: []};
        handlers.push(handler);
      }
      trackCarry(handler, pickup, placement, stowed.time);
    });
    const returnAt = Math.max(...bags.map(bag => bag.loadPath.at(-1).time)) + .35;
    const depotTime = route.depotTime ?? route[5].time;
    const depotAt = returnAt + depotTime - arrival;
    let leaveDepotAt = depotAt;
    // Unload the top of each stack before moving the cases underneath it.
    for (let index = bags.length - 1; index >= 0; index--) {
      const bag = bags[index];
      const trailer = trailerPose(route, depotTime, Math.floor(index / inboundBagsPerTrailer));
      const slot = bagSlot(trailer, index % inboundBagsPerTrailer);
      const unloadAt = depotAt + (bags.length - 1 - index) * .37;
      bag.transferPath = timedPath([slot, transfer], unloadAt, 4.5);
      leaveDepotAt = Math.max(leaveDepotAt, bag.transferPath.at(-1).time + .28);
      animation.claimBags.push(bag);
    }
    animation.trip = {flight, bags, crews: crews.flat(), route, start: now, arrival, returnAt, depotAt, leaveDepotAt,
      finish: leaveDepotAt + route.at(-1).time - depotTime};
  }

  function readyForBeltAt(bag) {
    return bag.transferPath ? bag.transferPath.at(-1).time + sortingDelay : Infinity;
  }

  function pending(bag) {
    return !bag.claimed && !bag.cancelled;
  }

  function creditsAccrueFor(bag, now) {
    return pending(bag) && bag.claimWaitAt !== undefined && now >= readyForBeltAt(bag) &&
      bag.carouselWaitSeconds > carouselCreditGrace;
  }

  function measureClaimWaits(animation, now, dt) {
    const {claims, claimStats, claimWaitGrace} = animation;
    const beltsFull = claims.filter(({flight}) => flight.carousel !== null).length === carousels.length;
    for (const {flight, bags} of claims) {
      for (const bag of bags) {
        if (bag.claimWaitAt === undefined) continue;
        if (!bag.longWait && now - bag.claimWaitAt > claimWaitGrace) {
          bag.longWait = true;
          claimStats.delayedPassengers++;
        }
        if (beltsFull && flight.carousel === null && pending(bag)) {
          const blockedSince = Math.max(now - dt, bag.claimWaitAt, readyForBeltAt(bag));
          const blocked = Math.max(0, now - blockedSince);
          if (blocked > 0) {
            claimStats.fullBeltWaitSeconds += blocked;
            bag.carouselWaitSeconds = (bag.carouselWaitSeconds ?? 0) + blocked;
            // Charge only time in this step so loading an older shift never rebills past waits.
            const billable = Math.max(0, Math.min(blocked, bag.carouselWaitSeconds - carouselCreditGrace));
            claimStats.creditWaitSeconds = (claimStats.creditWaitSeconds ?? 0) + billable;
          }
        }
        if (bag.claimed || bag.cancelled) delete bag.claimWaitAt;
      }
    }
  }

  function advanceClaim(animation, now, dt) {
    for (const bag of animation.claimBags) {
      if (!bag.feedPath || bag.claimed || bag.cancelled) continue;
      const sinceFeed = now - bag.feedPath.at(-1).time;
      if (sinceFeed < 0) continue;
      if (sinceFeed > 55) {
        bag.cancelled = true;
        continue;
      }
      const {loop} = carouselRoutes.get(bag.flight.carousel);
      bag.claimPose = poseOnPath(loop, sinceFeed % loop.at(-1).time);
    }
    measureClaimWaits(animation, now, dt);
    animation.claimBags = animation.claimBags.filter(pending);
    animation.claims = animation.claims.filter(({bags}) => bags.some(pending));
    assignCarousels(animation, now);
    for (const bag of animation.claimBags) {
      const {carousel} = bag.flight;
      if (carousel === null || bag.feedPath) continue;
      const feedAt = Math.max(now, readyForBeltAt(bag), animation.nextFeedAt.get(carousel) ?? 0);
      bag.feedPath = timedPath(carouselRoutes.get(carousel).feed, feedAt, claimSpeed);
      animation.nextFeedAt.set(carousel, feedAt + .37);
    }
  }

  function advance(animation, now, dt) {
    const items = animation.items;
    for (let i = items.length - 1; i >= 0; i--) {
      if (!isActive(items[i], now)) items.splice(i, 1);
    }
    if (animation.trip && now >= animation.trip.finish) animation.trip = null;
    for (let i = animation.arrivals.length - 1; i >= 0; i--) {
      const arrival = animation.arrivals[i];
      if (atGate.has(arrival.flight.stage)) continue;
      for (const bag of arrival.bags) bag.cancelled = true;
      animation.arrivals.splice(i, 1);
    }
    if (!animation.trip) {
      // Unload an initial batch from each arrival before returning for the rest.
      const next = animation.arrivals.findIndex(arrival => arrival.firstTrip);
      const [arrival] = animation.arrivals.splice(Math.max(0, next), 1);
      if (arrival) {
        const capacity = arrival.firstTrip ? firstInboundLoad : 2 * inboundBagsPerTrailer;
        const bags = arrival.bags.splice(0, capacity);
        collect(animation, arrival.flight, bags, now);
        if (arrival.bags.length) {
          arrival.firstTrip = false;
          animation.arrivals.push(arrival);
        }
      } else {
        dispatch(animation, now);
      }
    }

    for (const loader of animation.loaders) loader.direction = 0;
    const trip = animation.trip;
    if (trip?.flight) {
      const loader = animation.loaders[trip.flight.gate];
      for (const bag of trip.bags) {
        const [hatch, foot] = bag.loadPath;
        if (!atGate.has(trip.flight.stage) && now < foot.time) bag.cancelled = true;
        if (bag.cancelled || now < hatch.time - 1.5 || now >= foot.time) continue;
        loader.stayUntil = now + loaderStandby;
        if (now >= hatch.time) loader.direction = -1;
      }
    }
    for (const bag of items) {
      if (!bag.loading || now < bag.path[0].time - 1.5) continue;
      const loader = animation.loaders[bag.flight.gate];
      loader.stayUntil = now + loaderStandby;
      if (now >= bag.path.at(-2).time) loader.direction = 1;
    }
    for (const loader of animation.loaders) {
      const delta = (now < loader.stayUntil ? dt : -dt) / loaderTravelTime;
      loader.docked = Math.max(0, Math.min(1, loader.docked + delta));
      loader.offset = (1 + loader.offset + dt * .88 * loader.direction) % 1;
    }
    advanceClaim(animation, now, dt);
  }

  function drawLoaders(animation, meshes, moving) {
    for (const [gate, loader] of animation.loaders.entries()) {
      const {foot, hatch, dx, dz, length, angle} = loaderRoutes[gate];
      const ease = loader.docked * loader.docked * (3 - 2 * loader.docked);
      const retreat = 3.6 * (1 - ease) / length;
      const x = foot[0] - dx * retreat, z = foot[2] - dz * retreat;
      moving.push({mesh: meshes.truck, x, z, angle});
      for (let i = 0; i < 13; i++) {
        const t = (i / 13 + loader.offset) % 1;
        moving.push({mesh: meshes.roller, x: x + dx * t, y: foot[1] + (hatch[1] - foot[1]) * t - .01,
          z: z + dz * t, angle, castShadow: false});
      }
    }
  }

  function drawTrain(trip, meshes, suitcases, now, moving) {
    const path = trip?.route ?? tugRoutes[0];
    let time = 0;
    if (trip) {
      time = Math.min(now - trip.start, trip.arrival) + Math.max(0, now - trip.returnAt);
      if (trip.flight) time -= Math.max(0, Math.min(now, trip.leaveDepotAt) - trip.depotAt);
    }
    moving.push({mesh: meshes.tug, ...poseOnPath(path, time)});
    const trailers = [0, 1].map(index => trailerPose(path, time, index));
    for (const trailer of trailers) moving.push({mesh: meshes.trailer, ...trailer});
    const capacity = trip?.flight ? inboundBagsPerTrailer : bagsPerTrailer;
    trip?.bags.forEach((bag, index) => {
      const onTrailer = trip.flight
        ? !bag.cancelled && now >= bag.loadPath.at(-1).time && now < bag.transferPath[0].time
        : isActive(bag, now) && now < bag.path[0].time;
      if (!onTrailer) return;
      const trailer = trailers[Math.floor(index / capacity)];
      const [x, y, z] = bagSlot(trailer, index % capacity);
      const color = trip.flight ? bag.color : bag.person.index % suitcases.length;
      moving.push({mesh: suitcases[color], x, y, z, angle: trailer.angle, castShadow: false});
    });
  }

  function drawRampCrew(trip, meshes, now, moving) {
    if (!trip?.crews || now < trip.start + trip.arrival || now >= trip.returnAt) return;
    for (const {transfers} of trip.crews) {
      if (!transfers.length) continue;
      const {from, to, putDownAt, backAt} = transfers.find(transfer => now < transfer.backAt) ?? transfers.at(-1);
      if (trip.flight && (now < from.time - .12 || now >= backAt)) continue;
      const returning = now >= putDownAt;
      const carryTime = returning ? to.time - (now - putDownAt) : now;
      const pose = poseOnPath([from, to], Math.max(from.time, Math.min(to.time, carryTime)));
      const walking = now >= from.time && (now < to.time || returning && now < backAt);
      const sidestep = trip.flight && returning ? .63 * Math.sin(Math.PI * (now - putDownAt) / (backAt - putDownAt)) : 0;
      const x = pose.x - Math.sin(pose.angle) * .40 + Math.cos(pose.angle) * sidestep;
      const z = pose.z - Math.cos(pose.angle) * .40 - Math.sin(pose.angle) * sidestep;
      const angle = pose.angle + (now >= from.time && !returning ? 0 : Math.PI);
      moving.push({mesh: meshes.crew[walking ? Math.floor(now * 10) % 2 : 0], x, z, angle});
    }
  }

  function actors(animation, suitcases, loaders, train, now) {
    const moving = [];
    drawLoaders(animation, loaders, moving);
    drawTrain(animation.trip, train, suitcases, now, moving);
    drawRampCrew(animation.trip, loaders, now, moving);
    for (const bag of animation.items) {
      if (!isActive(bag, now) || now < bag.path[0].time || now >= bag.path.at(-1).time) continue;
      moving.push({mesh: suitcases[bag.person.index % suitcases.length], ...poseOnPath(bag.path, now), castShadow: false});
    }
    for (const bag of animation.claimBags) {
      if (bag.cancelled || bag.claimed) continue;
      const path = [bag.loadPath, bag.transferPath, bag.feedPath]
        .find(path => path && now >= path[0].time && now < path.at(-1).time);
      const pose = path ? poseOnPath(path, now) : bag.claimPose;
      if (pose) moving.push({mesh: suitcases[bag.color], ...pose, castShadow: false});
    }
    return moving;
  }

  return {create, checkedIn, arrived, claimBoard, toggleClaimPriority, advance, actors};
}
