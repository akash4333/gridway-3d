import * as THREE from 'three';
import { gridToWorld } from './constants.js';
import { RoadGraph, samplePolyline } from './graph.js';
import { createVehicleMesh } from './meshes.js';
import { sound } from './audio.js';

export class TrafficSimulator {
  constructor(world, scene, mats, callbacks = {}) {
    this.world = world;
    this.scene = scene;
    this.mats = mats;
    this.callbacks = callbacks;

    this.vehicleGroup = new THREE.Group();
    this.scene.add(this.vehicleGroup);

    this.vehicles = [];
    this.nextVehicleId = 1;
    this.graph = new RoadGraph(world);
    this.lastWorldVersion = world.version;

    this.simTime = 0;
    this.tripsCompleted = 0;
    this.flowPct = 72; // live Cities: Skylines Traffic Flow %
    this.holdTimer = 0; // seconds held >= targetFlow
    this.targetFlow = world.level.targetFlow || 78;
    this.holdSeconds = world.level.holdSeconds || 10;
    this.gridlockTimer = 0;
    this.status = 'playing';
    this.activeAlert = null;
    this.alertCooldown = 0;
    this.rushActive = false;
    this.ignoreFail = false;

    this.congestionMap = new Map();
    this.cellHeat = new Map(); // cellKey -> 0..1 (0 = green, 1 = red jam)
    this.signalStates = new Map();
    this.counts = { cars: 0, buses: 0, trucks: 0 };

    this.tempDiff = new THREE.Vector3();
    this.seedInitialTraffic(world.level.initialCars || 20);
  }

  reset(world) {
    this.clearVehicles();
    this.world = world;
    this.graph = new RoadGraph(world);
    this.lastWorldVersion = world.version;
    this.simTime = 0;
    this.tripsCompleted = 0;
    this.flowPct = 68;
    this.holdTimer = 0;
    this.targetFlow = world.level.targetFlow || 78;
    this.holdSeconds = world.level.holdSeconds || 10;
    this.gridlockTimer = 0;
    this.status = 'playing';
    this.activeAlert = null;
    this.alertCooldown = 0;
    this.rushActive = false;
    this.ignoreFail = false;
    this.signalStates.clear();
    this.cellHeat.clear();
    this.seedInitialTraffic(world.level.initialCars || 20);
  }

  clearVehicles() {
    for (const v of this.vehicles) {
      this.vehicleGroup.remove(v.mesh);
    }
    this.vehicles = [];
  }

  // Pick a natural destination & vehicle type based on origin district!
  pickTrip(origin) {
    const destCandidates = this.world.dests.filter((d) => d.id !== origin.id);
    if (destCandidates.length === 0) return null;

    let pool = destCandidates;
    if (origin.zone === 'ind') {
      const com = destCandidates.filter((d) => d.zone === 'com' || d.kind === 'port');
      if (com.length) pool = com;
    } else if (origin.zone === 'res') {
      const work = destCandidates.filter((d) => d.zone === 'com' || d.zone === 'civic' || d.zone === 'ind');
      if (work.length) pool = work;
    } else if (origin.kind === 'stadium') {
      const homes = destCandidates.filter((d) => d.zone === 'res' || d.zone === 'com');
      if (homes.length) pool = homes;
    }
    const target = pool[Math.floor(Math.random() * pool.length)];

    let type = 'sedan';
    const r = Math.random();
    if (origin.kind === 'hospital') {
      type = r < 0.65 ? 'ambulance' : 'suv';
    } else if (origin.kind === 'port' || origin.zone === 'ind') {
      type = r < 0.45 ? 'truck' : r < 0.78 ? 'van' : 'suv';
    } else if (origin.kind === 'stadium') {
      type = r < 0.2 ? 'bus' : r < 0.48 ? 'taxi' : r < 0.78 ? 'sedan' : 'suv';
    } else {
      type = r < 0.08 ? 'bus' : r < 0.22 ? 'taxi' : r < 0.32 ? 'van' : r < 0.62 ? 'suv' : 'sedan';
    }
    return { target, type };
  }

  seedInitialTraffic(count) {
    if (this.world.homes.length === 0 || this.world.dests.length === 0) return;
    let attempts = 0;
    let spawned = 0;
    while (spawned < count && attempts < count * 6) {
      attempts++;
      const origin = this.world.homes[Math.floor(Math.random() * this.world.homes.length)];
      const spawnEdges = this.graph.homeSpawns.get(origin.id) || [];
      if (spawnEdges.length === 0) continue;
      const trip = this.pickTrip(origin);
      if (!trip) continue;
      const edge = spawnEdges[Math.floor(Math.random() * spawnEdges.length)];
      const route = this.graph.findRouteToBuilding(edge, trip.target.id, this.congestionMap);
      if (!route || route.length < 4) continue;

      // Distribute vehicles mid-route so the city is immediately ALIVE!
      const segIdx = Math.min(route.length - 2, 1 + Math.floor(Math.random() * (route.length - 2)));
      const seg = route[segIdx];
      const dist = Math.random() * seg.curve.length * 0.85;
      const sp = samplePolyline(seg.curve, dist);
      if (this.vehicles.some((o) => o.pos.distanceTo(sp.pos) < 2.2)) continue;

      const v = this.spawnVehicle(route, trip.type, segIdx, dist);
      v.speed = seg.speed * (0.4 + Math.random() * 0.5);
      spawned++;
    }
  }

  rebuildGraph() {
    this.graph = new RoadGraph(this.world);
    this.lastWorldVersion = this.world.version;

    const alive = [];
    for (const v of this.vehicles) {
      const curEdge = v.route[v.segIndex];
      if (!curEdge) {
        this.vehicleGroup.remove(v.mesh);
        continue;
      }
      const key = curEdge.cellKey || '';
      if (key.startsWith('pf:')) {
        if (!this.world.prefabs.has(Number(key.slice(3)))) {
          this.vehicleGroup.remove(v.mesh);
          continue;
        }
      } else if (key.startsWith('e:')) {
        const [gx, gz] = key.slice(2).split(',').map(Number);
        const c = this.world.get(gx, gz);
        if (!c || !c.elevated) {
          this.vehicleGroup.remove(v.mesh);
          continue;
        }
      } else if (key.includes(',')) {
        const [gx, gz] = key.replace(/^g:/, '').split(',').map(Number);
        const c = this.world.get(gx, gz);
        if (!c || !c.ground) {
          this.vehicleGroup.remove(v.mesh);
          continue;
        }
      }
      v.needsReroute = true;
      alive.push(v);
    }
    this.vehicles = alive;
  }

  updateSignalStates() {
    const cycle = 11.4;
    this.signalStates.clear();
    for (let gz = 0; gz < this.world.height; gz++) {
      for (let gx = 0; gx < this.world.width; gx++) {
        const c = this.world.get(gx, gz);
        if (!c.hasSignal) continue;
        const t = (this.simTime + (c.signalPhaseOffset || 0)) % cycle;
        let state = 'ALL_R';
        if (t < 4.2) state = 'NS';
        else if (t < 5.2) state = 'NS_A';
        else if (t < 5.7) state = 'ALL_R';
        else if (t < 9.9) state = 'EW';
        else if (t < 10.9) state = 'EW_A';
        this.signalStates.set(`${gx},${gz}`, state);
      }
    }
  }

  canPassSignal(edge) {
    if (!edge.signalCell) return true;
    return edge.signalAxis === this.signalStates.get(edge.signalCell);
  }

  step(dt, speedMult = 1, paused = false) {
    if (this.world.version !== this.lastWorldVersion) this.rebuildGraph();
    if (paused || this.status === 'won' || (this.status === 'lost' && !this.ignoreFail)) return;

    const stepDt = Math.min(0.05, dt) * speedMult;
    this.simTime += stepDt;
    this.alertCooldown = Math.max(0, this.alertCooldown - stepDt);
    this.updateSignalStates();

    // Update congestion map & traffic heatmap data
    this.congestionMap.clear();
    const heatSum = new Map();
    const heatCount = new Map();
    for (const v of this.vehicles) {
      const e = v.route[v.segIndex];
      if (!e || !e.cellKey) continue;
      const ratio = Math.max(0, Math.min(1, 1 - v.speed / Math.max(1, e.speed)));
      this.congestionMap.set(e.cellKey, (this.congestionMap.get(e.cellKey) || 0) + (ratio > 0.5 ? 2.4 : 0.6));
      heatSum.set(e.cellKey, (heatSum.get(e.cellKey) || 0) + ratio);
      heatCount.set(e.cellKey, (heatCount.get(e.cellKey) || 0) + 1);
    }
    this.cellHeat.clear();
    for (const [k, sum] of heatSum.entries()) {
      this.cellHeat.set(k, sum / heatCount.get(k));
    }

    // Rush hour surges
    const lvl = this.world.level;
    this.rushActive = Boolean(lvl.rushHour && Math.sin(this.simTime * 0.2) > 0.6 && this.simTime > 10);
    const maxCars = Math.min(68, (lvl.initialCars || 22) + (this.rushActive ? 18 : 10));

    // Spawn new city trips smoothly
    if (this.vehicles.length < maxCars) {
      for (const origin of this.world.homes) {
        origin.spawnCooldown -= stepDt * (origin.rate || 1) * (this.rushActive ? 1.35 : 1.0);
        if (origin.spawnCooldown > 0) continue;
        const spawnEdges = this.graph.homeSpawns.get(origin.id) || [];
        if (spawnEdges.length === 0) {
          origin.spawnCooldown = 1.6;
          continue;
        }
        const trip = this.pickTrip(origin);
        if (!trip) {
          origin.spawnCooldown = 1.2;
          continue;
        }
        const edge = spawnEdges[Math.floor(Math.random() * spawnEdges.length)];
        const route = this.graph.findRouteToBuilding(edge, trip.target.id, this.congestionMap);
        if (route) {
          const sp = samplePolyline(route[0].curve, 0).pos;
          if (!this.vehicles.some((o) => o.pos.distanceTo(sp) < 2.2)) {
            this.spawnVehicle(route, trip.type, 0, 0);
          }
        }
        origin.spawnCooldown = lvl.spawnInterval * (0.75 + Math.random() * 0.85) * Math.max(1.2, this.world.homes.length * 0.14);
        if (this.vehicles.length >= maxCars) break;
      }
    }

    // Track junction locks & roundabout occupancy
    const activeLocks = new Set();
    const rbOccupied = new Set();
    for (const v of this.vehicles) {
      const e = v.route[v.segIndex];
      if (!e) continue;
      if (e.lockKey && v.dist > 0.15 && v.dist < e.curve.length - 0.15) activeLocks.add(e.lockKey);
      if (e.kind === 'rb_ring' && e.cellKey) rbOccupied.add(e.cellKey);
    }

    // Move vehicles & calculate real-time Cities: Skylines Flow %
    let speedRatioSum = 0;
    let buses = 0;
    let trucks = 0;
    const survivors = [];

    for (const v of this.vehicles) {
      const curEdge = v.route[v.segIndex];
      if (!curEdge) {
        this.vehicleGroup.remove(v.mesh);
        continue;
      }

      if (v.needsReroute && v.dist >= curEdge.curve.length - 0.05) {
        v.needsReroute = false;
        const rerouted = this.graph.findRouteFromNodeToAny(curEdge.to, -1, this.congestionMap);
        if (rerouted && rerouted.length > 0) {
          v.route = rerouted;
          v.segIndex = 0;
          v.dist = 0;
        } else {
          this.vehicleGroup.remove(v.mesh);
          continue;
        }
      }

      const activeEdge = v.route[v.segIndex];
      let targetSpeed = activeEdge.speed;
      let shouldYield = false;
      const sample = samplePolyline(activeEdge.curve, v.dist);
      v.pos.copy(sample.pos);
      v.tangent.copy(sample.tangent);

      // Safe headway collision avoidance (respecting vertical elevation!)
      const minGap = v.type === 'bus' || v.type === 'truck' ? 2.55 : 1.95;
      for (const other of this.vehicles) {
        if (other === v) continue;
        if (Math.abs(other.pos.y - v.pos.y) > 0.8) continue;
        this.tempDiff.subVectors(other.pos, v.pos);
        const dSq = this.tempDiff.lengthSq();
        if (dSq > 8.5 || dSq < 0.0001) continue;
        const d = Math.sqrt(dSq);
        if (this.tempDiff.dot(v.tangent) / d > 0.62) {
          const align = other.tangent.dot(v.tangent);
          if (align > 0.32) {
            if (d < minGap) {
              targetSpeed = 0;
              shouldYield = true;
            } else if (d < minGap + 0.9) {
              targetSpeed = Math.min(targetSpeed, other.speed * 0.68);
            }
          } else if (d < minGap - 0.2 && align > -0.35) {
            targetSpeed = 0;
            shouldYield = true;
          }
        }
      }

      const remaining = activeEdge.curve.length - v.dist;
      const nextEdge = v.route[v.segIndex + 1];
      if (nextEdge && remaining < 0.65 && v.waitTime < 2.8) {
        if (nextEdge.signalCell && !this.canPassSignal(nextEdge)) {
          targetSpeed = 0;
          shouldYield = true;
        } else if (nextEdge.kind === 'rb_enter' && rbOccupied.has(nextEdge.cellKey)) {
          const entryPt = nextEdge.curve.points[nextEdge.curve.points.length - 1];
          const conflict = this.vehicles.some((o) => {
            if (o === v) return false;
            const oe = o.route[o.segIndex];
            return oe && oe.kind === 'rb_ring' && o.pos.distanceTo(entryPt) < 2.8;
          });
          if (conflict) {
            targetSpeed = 0;
            shouldYield = true;
          }
        } else if (
          nextEdge.kind === 'junction' &&
          nextEdge.lockKey &&
          activeLocks.has(nextEdge.lockKey) &&
          !nextEdge.signalCell
        ) {
          targetSpeed = 0;
          shouldYield = true;
        }
      }

      if (shouldYield || targetSpeed < 0.7) v.waitTime += stepDt;
      else v.waitTime = Math.max(0, v.waitTime - stepDt * 1.4);

      const accel = targetSpeed > v.speed ? 10.0 : 17.5;
      v.speed += Math.sign(targetSpeed - v.speed) * Math.min(Math.abs(targetSpeed - v.speed), accel * stepDt);

      // Update reactive brake lights
      const brakeMat = v.mesh.userData.brakeMat;
      if (brakeMat) {
        const braking = v.speed < targetSpeed - 0.4 || v.speed < 0.5;
        brakeMat.color.setHex(braking ? 0xff2b2b : 0x551212);
      }

      // Flashing ambulance emergency lightbar!
      const siren = v.mesh.userData.siren;
      if (siren) {
        const flash = Math.sin(this.simTime * 16 + v.id) > 0;
        siren.r.color.setHex(flash ? 0xff2222 : 0x3b0a0a);
        siren.b.color.setHex(flash ? 0x0a1c44 : 0x38bdf8);
      }

      speedRatioSum += Math.min(1.0, v.speed / Math.max(1.0, activeEdge.speed));
      if (v.type === 'bus') buses++;
      if (v.type === 'truck') trucks++;

      v.dist += v.speed * stepDt;
      let arrived = false;
      while (v.route[v.segIndex] && v.dist >= v.route[v.segIndex].curve.length) {
        const finished = v.route[v.segIndex];
        v.dist -= finished.curve.length;
        v.waitTime = 0;
        if (finished.kind === 'dest') {
          this.tripsCompleted++;
          this.world.budget += 4;
          arrived = true;
          break;
        }
        if (v.needsReroute) {
          v.needsReroute = false;
          const rerouted = this.graph.findRouteFromNodeToAny(finished.to, -1, this.congestionMap);
          if (rerouted && rerouted.length > 0) {
            v.route = rerouted;
            v.segIndex = 0;
            v.dist = 0;
          } else {
            arrived = true;
          }
          break;
        }
        v.segIndex++;
        if (v.segIndex >= v.route.length) {
          arrived = true;
          break;
        }
      }

      if (arrived) {
        this.vehicleGroup.remove(v.mesh);
        continue;
      }

      const finalEdge = v.route[v.segIndex];
      const sp = samplePolyline(finalEdge.curve, v.dist);
      v.pos.copy(sp.pos);
      v.tangent.copy(sp.tangent);
      v.mesh.position.copy(sp.pos);
      const yaw = Math.atan2(sp.tangent.x, sp.tangent.z);
      const horiz = Math.hypot(sp.tangent.x, sp.tangent.z) || 1;
      v.mesh.rotation.set(-Math.atan2(sp.tangent.y, horiz), yaw, 0, 'YXZ');

      survivors.push(v);
    }

    this.vehicles = survivors;
    this.counts = { cars: survivors.length, buses, trucks };

    // Smooth Cities: Skylines Traffic Flow %
    const instantFlow = survivors.length > 0 ? (speedRatioSum / survivors.length) * 100 : 88;
    this.flowPct += (instantFlow - this.flowPct) * Math.min(1, stepDt * 1.4);

    // Scenario Victory: Sustain >= targetFlow for holdSeconds!
    if (this.flowPct >= this.targetFlow && survivors.length >= 6) {
      this.holdTimer = Math.min(this.holdSeconds, this.holdTimer + stepDt);
      if (this.holdTimer >= this.holdSeconds && this.status === 'playing') {
        this.status = 'won';
        sound.win();
        const stars = this.flowPct >= this.targetFlow + 10 ? 3 : this.flowPct >= this.targetFlow + 4 ? 2 : 1;
        this.callbacks.onWin?.({
          flow: Math.round(this.flowPct),
          trips: this.tripsCompleted,
          budget: this.world.budget,
          stars,
        });
      }
    } else {
      this.holdTimer = Math.max(0, this.holdTimer - stepDt * 0.45);
    }

    // Alerts
    if (this.flowPct < 45) {
      this.activeAlert = `Severe congestion (${Math.round(this.flowPct)}%) — toggle Heatmap (H) to locate jams!`;
    } else if (this.rushActive) {
      this.activeAlert = 'Rush Hour Surge — heavy commuter & freight volume!';
    } else if (this.holdTimer > 0.5) {
      this.activeAlert = null;
    } else {
      this.activeAlert = null;
    }

    // Gridlock fail only if utterly paralyzed for a long time
    if (!this.ignoreFail && this.simTime > 18 && this.flowPct < 18) {
      this.gridlockTimer += stepDt;
      if (this.gridlockTimer >= 16) {
        this.status = 'lost';
        sound.lose();
        this.callbacks.onLose?.();
      }
    } else {
      this.gridlockTimer = Math.max(0, this.gridlockTimer - stepDt * 1.2);
    }
  }

  spawnVehicle(route, type, segIndex = 0, dist = 0) {
    const mesh = createVehicleMesh(type, this.mats);
    const sp = samplePolyline(route[segIndex].curve, dist);
    mesh.position.copy(sp.pos);
    this.vehicleGroup.add(mesh);
    const v = {
      id: this.nextVehicleId++,
      type,
      mesh,
      route,
      segIndex,
      dist,
      speed: 2.5,
      waitTime: 0,
      needsReroute: false,
      pos: sp.pos.clone(),
      tangent: sp.tangent.clone(),
    };
    this.vehicles.push(v);
    return v;
  }
}
