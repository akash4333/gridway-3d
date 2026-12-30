import {
  DIR,
  DX,
  DZ,
  OPP,
  TOOL_COST,
  REFUND_RATIO,
  inBounds,
} from './constants.js';

export class WorldState {
  constructor(scenario) {
    this.level = scenario;
    this.width = scenario.width;
    this.height = scenario.height;
    this.budget = scenario.budget;
    this.version = 0;
    this.nextPrefabId = 1;
    this.prefabs = new Map();
    this.buildings = [];
    this.homes = []; // Active origins (residential, industrial, stadium, port)
    this.dests = []; // Active destinations (commercial, downtown, industrial, port)
    this.undoStack = [];
    this.cells = [];
    this.init(scenario);
  }

  init(scenario) {
    this.level = scenario;
    this.width = scenario.width;
    this.height = scenario.height;
    this.budget = scenario.budget;
    this.prefabs.clear();
    this.buildings = [];
    this.homes = [];
    this.dests = [];
    this.undoStack = [];
    this.nextPrefabId = 1;

    this.cells = Array.from({ length: this.height }, (_, gz) =>
      Array.from({ length: this.width }, (_, gx) => ({
        gx,
        gz,
        terrain: 'grass',
        elevation: 0, // visual hill height for scenery
        ground: null, // null | 'road' | 'avenue' | 'highway' | 'building' | 'roundabout' | 'interchange'
        elevated: null, // null | 'bridge' | 'highway_bridge'
        prefabId: null,
        prefabRole: null,
        prefabDir: null,
        hasSignal: false,
        signalPhaseOffset: 0,
        building: null,
        locked: false,
        costGround: 0,
        costElev: 0,
        treeSeed: ((gx * 73856093) ^ (gz * 19349663) ^ (scenario.id * 83492791)) >>> 0,
      }))
    );

    for (const [gx, gz] of scenario.river || []) {
      const c = this.get(gx, gz);
      if (c) c.terrain = 'water';
    }
    for (const [gx, gz] of scenario.hills || []) {
      const c = this.get(gx, gz);
      if (c && c.terrain !== 'water') {
        c.terrain = 'hill';
        c.elevation = 0.9 + ((c.treeSeed % 100) / 100) * 1.4;
      }
    }
    for (const [gx, gz] of scenario.parks || []) {
      const c = this.get(gx, gz);
      if (c && c.terrain !== 'water') c.terrain = 'park';
    }
    for (const [gx, gz] of scenario.rocks || []) {
      const c = this.get(gx, gz);
      if (c && c.terrain !== 'water') c.terrain = 'rock';
    }
    for (const [gx, gz] of scenario.plazas || []) {
      const c = this.get(gx, gz);
      if (c && c.terrain !== 'water') c.terrain = 'plaza';
    }

    // Place pre-built roads / avenues / highways / bridges BEFORE buildings so buildings know neighbors
    for (const p of scenario.prebuilt || []) {
      const c = this.get(p.gx, p.gz);
      if (!c) continue;
      if (p.ground) {
        if (c.terrain === 'water') {
          c.elevated = p.ground === 'highway' ? 'highway_bridge' : 'bridge';
          c.costElev = p.cost || 0;
        } else {
          c.ground = p.ground;
          c.costGround = p.cost || 0;
        }
      }
      if (p.elevated) {
        c.elevated = p.elevated;
        c.costElev = p.cost || 0;
      }
      if (p.signal) {
        c.hasSignal = true;
        c.signalPhaseOffset = (p.gx + p.gz) * 1.3;
      }
    }

    // Place prefabs (roundabouts / interchanges)
    for (const pf of scenario.prefabs || []) {
      this._placePrefabRaw(pf.type, pf.cx, pf.cz, pf.rot || 0, 0);
    }

    // Place rich city buildings (zoned blocks + landmarks)
    let bId = 1;
    for (const b of scenario.buildings || []) {
      const c = this.get(b.gx, b.gz);
      if (!c || c.terrain === 'water' || c.prefabId) continue;
      // Clear any conflicting road on the building tile itself
      c.ground = 'building';
      c.hasSignal = false;
      const role = b.role || (b.zone === 'res' || b.zone === 'ind' || b.kind === 'stadium' || b.kind === 'port' ? 'both' : 'dest');
      const building = {
        id: bId++,
        gx: b.gx,
        gz: b.gz,
        zone: b.zone || 'com', // 'res' | 'com' | 'ind' | 'civic'
        kind: b.kind || (b.zone === 'res' ? 'apt' : b.zone === 'ind' ? 'factory' : 'office'),
        role, // 'origin' | 'dest' | 'both'
        height: b.height || null,
        rate: b.rate || 1.0,
        locked: b.locked !== false,
        color: b.zone === 'res' ? 'teal' : b.zone === 'ind' ? 'amber' : b.zone === 'civic' ? 'coral' : 'indigo',
        isTrafficNode: b.traffic !== false,
        queue: 0,
        maxQueue: 12,
        delivered: 0,
        spawnCooldown: 0.4 + ((bId * 37) % 10) * 0.14,
        pulse: 0,
        rot: b.rot || 0,
      };
      c.building = building;
      c.locked = building.locked;
      this.buildings.push(building);

      if (building.isTrafficNode) {
        if (role === 'origin' || role === 'both') this.homes.push(building);
        if (role === 'dest' || role === 'both') this.dests.push(building);
      }
    }

    this.version++;
  }

  get(gx, gz) {
    if (!inBounds(gx, gz, this.width, this.height)) return null;
    return this.cells[gz][gx];
  }

  isRoadSurface(type) {
    return type === 'road' || type === 'avenue' || type === 'highway';
  }

  getGroundDirMask(gx, gz) {
    const c = this.get(gx, gz);
    if (!c || !c.ground) return 0;
    let mask = 0;
    for (let d = 0; d < 4; d++) {
      if (this.canGroundConnect(gx, gz, d)) mask |= 1 << d;
    }
    return mask;
  }

  canGroundConnect(gx, gz, d) {
    const c = this.get(gx, gz);
    const n = this.get(gx + DX[d], gz + DZ[d]);
    if (!c || !n || !c.ground) return false;
    if (c.ground === 'building' && n.ground === 'building') return false; // buildings don't connect through each other
    if (c.ground === 'roundabout' || c.ground === 'interchange') {
      if (c.prefabRole !== 'arm' || c.prefabDir !== d) return false;
    }
    if (n.ground) {
      if (n.ground === 'roundabout' || n.ground === 'interchange') {
        return n.prefabRole === 'arm' && n.prefabDir === OPP[d];
      }
      return true;
    }
    if (n.elevated && this.isElevRampSide(n.gx, n.gz, OPP[d])) return true;
    return false;
  }

  isElevRampSide(gx, gz, d) {
    const c = this.get(gx, gz);
    if (!c || !c.elevated || c.ground) return false;
    const n = this.get(gx + DX[d], gz + DZ[d]);
    if (!n || n.elevated || !n.ground) return false;
    if (n.ground === 'roundabout' || n.ground === 'interchange') {
      if (n.prefabRole !== 'arm' || n.prefabDir !== OPP[d]) return false;
    }
    return true;
  }

  getElevDirMask(gx, gz) {
    const c = this.get(gx, gz);
    if (!c || !c.elevated) return 0;
    let mask = 0;
    for (let d = 0; d < 4; d++) {
      const n = this.get(gx + DX[d], gz + DZ[d]);
      if (!n) continue;
      if (n.elevated || this.isElevRampSide(gx, gz, d)) mask |= 1 << d;
    }
    return mask;
  }

  getElevRampMask(gx, gz) {
    const c = this.get(gx, gz);
    if (!c || !c.elevated || c.ground) return 0;
    let mask = 0;
    for (let d = 0; d < 4; d++) {
      if (this.isElevRampSide(gx, gz, d)) mask |= 1 << d;
    }
    return mask;
  }

  pushUndo() {
    const snap = {
      budget: this.budget,
      nextPrefabId: this.nextPrefabId,
      prefabs: Array.from(this.prefabs.entries()).map(([k, v]) => [k, { ...v }]),
      cells: this.cells.map((row) =>
        row.map((c) => ({
          ground: c.building ? 'building' : c.ground,
          elevated: c.elevated,
          prefabId: c.prefabId,
          prefabRole: c.prefabRole,
          prefabDir: c.prefabDir,
          hasSignal: c.hasSignal,
          costGround: c.costGround,
          costElev: c.costElev,
        }))
      ),
    };
    this.undoStack.push(snap);
    if (this.undoStack.length > 40) this.undoStack.shift();
  }

  undo() {
    const snap = this.undoStack.pop();
    if (!snap) return false;
    this.budget = snap.budget;
    this.nextPrefabId = snap.nextPrefabId;
    this.prefabs = new Map(snap.prefabs.map(([k, v]) => [k, { ...v }]));
    for (let gz = 0; gz < this.height; gz++) {
      for (let gx = 0; gx < this.width; gx++) {
        const s = snap.cells[gz][gx];
        const c = this.cells[gz][gx];
        if (c.building) continue;
        c.ground = s.ground;
        c.elevated = s.elevated;
        c.prefabId = s.prefabId;
        c.prefabRole = s.prefabRole;
        c.prefabDir = s.prefabDir;
        c.hasSignal = s.hasSignal;
        c.costGround = s.costGround;
        c.costElev = s.costElev;
      }
    }
    this.version++;
    return true;
  }

  placeRoadType(gx, gz, type, recordUndo = true) {
    const c = this.get(gx, gz);
    if (!c) return { ok: false, reason: 'Out of bounds' };
    if (c.building || c.terrain === 'rock' || c.prefabId) {
      return { ok: false, reason: 'Tile occupied' };
    }
    if (c.terrain === 'water') {
      return this.placeBridge(gx, gz, recordUndo, type === 'highway');
    }
    if (c.ground === type) {
      return { ok: false, reason: `Already ${type}`, silent: true };
    }
    const tierOrder = { road: 1, avenue: 2, highway: 3 };
    const existingRank = c.ground ? tierOrder[c.ground] || 0 : 0;
    const newRank = tierOrder[type] || 1;
    const prevCost = existingRank > 0 ? (TOOL_COST[c.ground] || 0) : 0;
    const rawCost = TOOL_COST[type];
    const cost = newRank > existingRank ? Math.max(5, rawCost - prevCost) : rawCost;

    if (this.budget < cost) return { ok: false, reason: `Need $${cost}` };
    if (recordUndo) this.pushUndo();
    c.ground = type;
    c.terrain = c.terrain === 'hill' ? 'grass' : c.terrain;
    c.costGround = rawCost;
    this.budget -= cost;
    this.version++;
    return { ok: true, cost, kind: type };
  }

  placeRoad(gx, gz, recordUndo = true) {
    return this.placeRoadType(gx, gz, 'road', recordUndo);
  }

  placeAvenue(gx, gz, recordUndo = true) {
    return this.placeRoadType(gx, gz, 'avenue', recordUndo);
  }

  placeHighway(gx, gz, recordUndo = true) {
    return this.placeRoadType(gx, gz, 'highway', recordUndo);
  }

  placeBridge(gx, gz, recordUndo = true, isHighway = false) {
    const c = this.get(gx, gz);
    if (!c) return { ok: false, reason: 'Out of bounds' };
    if (c.building || c.terrain === 'rock' || c.prefabId) {
      return { ok: false, reason: 'Cannot bridge here' };
    }
    const target = isHighway ? 'highway_bridge' : 'bridge';
    if (c.elevated === target) {
      return { ok: false, reason: 'Already bridged', silent: true };
    }
    if (c.elevated === 'highway_bridge' && !isHighway) {
      return { ok: false, reason: 'Already highway bridge', silent: true };
    }
    const upgrading = c.elevated === 'bridge' && isHighway;
    const cost = upgrading ? 20 : isHighway ? TOOL_COST.bridge + 20 : TOOL_COST.bridge;
    if (this.budget < cost) return { ok: false, reason: `Need $${cost}` };
    if (recordUndo) this.pushUndo();
    c.elevated = target;
    c.costElev = (upgrading ? c.costElev : 0) + cost;
    this.budget -= cost;
    this.version++;
    return { ok: true, cost, kind: 'bridge' };
  }

  canPlacePrefab(type, cx, cz) {
    if (cx < 1 || cz < 1 || cx >= this.width - 1 || cz >= this.height - 1) {
      return { ok: false, reason: 'Needs 3×3 space inside map' };
    }
    let refund = 0;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const c = this.get(cx + dx, cz + dz);
        if (!c) return { ok: false, reason: 'Out of bounds' };
        if (c.building) return { ok: false, reason: 'Blocked by building' };
        if (c.terrain === 'water') return { ok: false, reason: 'Cannot build on water' };
        if (c.terrain === 'rock') return { ok: false, reason: 'Blocked by rock' };
        if (c.prefabId) return { ok: false, reason: 'Overlaps another junction' };
        if (c.elevated) return { ok: false, reason: 'Remove bridge deck first' };
        if (c.ground) refund += Math.round((c.costGround || TOOL_COST[c.ground] || 15) * REFUND_RATIO);
        if (c.hasSignal) refund += Math.round(TOOL_COST.signal * REFUND_RATIO);
      }
    }
    const baseCost = TOOL_COST[type];
    const netCost = Math.max(0, baseCost - refund);
    if (this.budget < netCost) {
      return { ok: false, reason: `Need $${netCost}`, netCost, refund };
    }
    return { ok: true, netCost, refund, baseCost };
  }

  _placePrefabRaw(type, cx, cz, rot, cost) {
    const id = this.nextPrefabId++;
    this.prefabs.set(id, { id, type, cx, cz, rot, cost });
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const c = this.get(cx + dx, cz + dz);
        if (!c) continue;
        c.ground = type;
        c.terrain = 'grass';
        c.hasSignal = false;
        c.costGround = 0;
        c.prefabId = id;
        if (dx === 0 && dz === 0) {
          c.prefabRole = 'center';
          c.prefabDir = null;
        } else if (dx === 0 && dz === -1) {
          c.prefabRole = 'arm';
          c.prefabDir = DIR.N;
        } else if (dx === 1 && dz === 0) {
          c.prefabRole = 'arm';
          c.prefabDir = DIR.E;
        } else if (dx === 0 && dz === 1) {
          c.prefabRole = 'arm';
          c.prefabDir = DIR.S;
        } else if (dx === -1 && dz === 0) {
          c.prefabRole = 'arm';
          c.prefabDir = DIR.W;
        } else {
          c.prefabRole = 'corner';
          c.prefabDir = null;
        }
      }
    }
    return id;
  }

  placePrefab(type, cx, cz, rot = 0) {
    const check = this.canPlacePrefab(type, cx, cz);
    if (!check.ok) return check;
    this.pushUndo();
    const id = this._placePrefabRaw(type, cx, cz, rot, check.baseCost);
    this.budget = this.budget + check.refund - check.baseCost;
    this.version++;
    return { ok: true, cost: check.netCost, kind: type, prefabId: id };
  }

  toggleSignal(gx, gz) {
    const c = this.get(gx, gz);
    if (!c) return { ok: false, reason: 'Out of bounds' };
    if (!c.ground || c.building || c.prefabId) {
      return { ok: false, reason: 'Place on a road intersection' };
    }
    const mask = this.getGroundDirMask(gx, gz);
    const count = ((mask & 1) !== 0) + ((mask & 2) !== 0) + ((mask & 4) !== 0) + ((mask & 8) !== 0);
    if (count < 3) {
      return { ok: false, reason: 'Needs 3-way or 4-way intersection' };
    }
    this.pushUndo();
    if (c.hasSignal) {
      c.hasSignal = false;
      this.budget += Math.round(TOOL_COST.signal * REFUND_RATIO);
      this.version++;
      return { ok: true, removed: true, kind: 'signal' };
    }
    if (this.budget < TOOL_COST.signal) {
      this.undoStack.pop();
      return { ok: false, reason: `Need $${TOOL_COST.signal}` };
    }
    c.hasSignal = true;
    c.signalPhaseOffset = (gx + gz) * 1.15;
    this.budget -= TOOL_COST.signal;
    this.version++;
    return { ok: true, removed: false, kind: 'signal' };
  }

  deleteAt(gx, gz, recordUndo = true) {
    const c = this.get(gx, gz);
    if (!c) return { ok: false, reason: 'Out of bounds' };
    if (c.building) return { ok: false, reason: 'Cannot bulldoze city buildings' };

    if (c.prefabId) {
      const pf = this.prefabs.get(c.prefabId);
      if (!pf) return { ok: false, reason: 'Nothing to delete' };
      if (recordUndo) this.pushUndo();
      const refund = Math.round((pf.cost || TOOL_COST[pf.type]) * REFUND_RATIO);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const pc = this.get(pf.cx + dx, pf.cz + dz);
          if (!pc) continue;
          pc.ground = null;
          pc.prefabId = null;
          pc.prefabRole = null;
          pc.prefabDir = null;
          pc.hasSignal = false;
          pc.costGround = 0;
        }
      }
      this.prefabs.delete(pf.id);
      this.budget += refund;
      this.version++;
      return { ok: true, refund, kind: pf.type, cx: pf.cx, cz: pf.cz };
    }

    if (c.elevated) {
      if (recordUndo) this.pushUndo();
      const refund = Math.round((c.costElev || TOOL_COST.bridge) * REFUND_RATIO);
      c.elevated = null;
      c.costElev = 0;
      this.budget += refund;
      this.version++;
      return { ok: true, refund, kind: 'bridge', cx: gx, cz: gz };
    }

    if (c.hasSignal) {
      if (recordUndo) this.pushUndo();
      const refund = Math.round(TOOL_COST.signal * REFUND_RATIO);
      c.hasSignal = false;
      this.budget += refund;
      this.version++;
      return { ok: true, refund, kind: 'signal', cx: gx, cz: gz };
    }

    if (c.ground) {
      if (recordUndo) this.pushUndo();
      const refund = Math.round((c.costGround || TOOL_COST[c.ground] || 15) * REFUND_RATIO);
      c.ground = null;
      c.costGround = 0;
      this.budget += refund;
      this.version++;
      return { ok: true, refund, kind: c.ground, cx: gx, cz: gz };
    }

    return { ok: false, reason: 'Nothing here', silent: true };
  }
}
