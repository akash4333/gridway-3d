import * as THREE from 'three';
import {
  HALF,
  ROAD_Y,
  ELEV_Y,
  LANE_OFFSET,
  HWY_LANE_OFFSET,
  RB_RING_R,
  DIR,
  DX,
  DZ,
  OPP,
  RIGHT_X,
  RIGHT_Z,
  SPEED_LIMIT,
  gridToWorld,
} from './constants.js';

function nodeId(layer, gx, gz, dir, io) {
  return `${layer}:${gx},${gz}:${dir}:${io}`;
}

function laneOffsetForType(type) {
  if (type === 'highway' || type === 'highway_bridge') return HWY_LANE_OFFSET;
  return LANE_OFFSET;
}

function portalPos(gx, gz, dir, io, y, offset, world) {
  const center = gridToWorld(gx, gz, world.width, world.height);
  const bx = center.x + DX[dir] * HALF;
  const bz = center.z + DZ[dir] * HALF;
  const moveDir = io === 'o' ? dir : OPP[dir];
  return new THREE.Vector3(
    bx + RIGHT_X[moveDir] * offset,
    y,
    bz + RIGHT_Z[moveDir] * offset
  );
}

function makeSegmentCurve(points) {
  const clean = [points[0].clone()];
  for (let i = 1; i < points.length; i++) {
    if (points[i].distanceToSquared(clean[clean.length - 1]) > 1e-6) {
      clean.push(points[i].clone());
    }
  }
  if (clean.length === 1) clean.push(clean[0].clone().add(new THREE.Vector3(0.01, 0, 0)));
  const cumLen = [0];
  let total = 0;
  for (let i = 1; i < clean.length; i++) {
    total += clean[i].distanceTo(clean[i - 1]);
    cumLen.push(total);
  }
  return { points: clean, cumLen, length: Math.max(0.05, total) };
}

function sampleQuad(p0, p1, p2, steps = 10) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    pts.push(
      new THREE.Vector3(
        mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
        mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
        mt * mt * p0.z + 2 * mt * t * p1.z + t * t * p2.z
      )
    );
  }
  return pts;
}

function sampleCubic(p0, p1, p2, p3, steps = 14) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    pts.push(
      new THREE.Vector3(
        mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
        mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y,
        mt * mt * mt * p0.z + 3 * mt * mt * t * p1.z + 3 * mt * t * t * p2.z + t * t * t * p3.z
      )
    );
  }
  return pts;
}

export function samplePolyline(seg, dist) {
  const d = Math.max(0, Math.min(seg.length, dist));
  const { points, cumLen } = seg;
  let lo = 0;
  let hi = cumLen.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cumLen[mid] <= d) lo = mid;
    else hi = mid;
  }
  const span = Math.max(1e-5, cumLen[lo + 1] - cumLen[lo]);
  const t = (d - cumLen[lo]) / span;
  const a = points[lo];
  const b = points[lo + 1];
  const pos = new THREE.Vector3().lerpVectors(a, b, t);
  const tangent = new THREE.Vector3().subVectors(b, a).normalize();
  return { pos, tangent };
}

export function elevSurfaceY(cell, rampMask, localX, localZ) {
  if (!rampMask) return ELEV_Y;
  let minFactor = 1.0;
  for (let d = 0; d < 4; d++) {
    if ((rampMask & (1 << d)) === 0) continue;
    const proj = (localX * DX[d] + localZ * DZ[d]) / HALF;
    const s = Math.max(0, Math.min(1, (proj + 0.85) / 1.85));
    const smooth = s * s * (3 - 2 * s);
    const f = 1 - smooth;
    if (f < minFactor) minFactor = f;
  }
  return ROAD_Y + (ELEV_Y - ROAD_Y) * minFactor;
}

export class RoadGraph {
  constructor(world) {
    this.world = world;
    this.adj = new Map();
    this.homeSpawns = new Map(); // buildingId -> spawnEdge[]
    this.destNodes = new Map(); // buildingId -> Set<nodeId>
    this.edges = [];
    this.build();
  }

  addEdge(edge) {
    if (!this.adj.has(edge.from)) this.adj.set(edge.from, []);
    this.adj.get(edge.from).push(edge);
    this.edges.push(edge);
  }

  build() {
    const w = this.world;

    for (let gz = 0; gz < w.height; gz++) {
      for (let gx = 0; gx < w.width; gx++) {
        const c = w.get(gx, gz);
        if (c.building) {
          if (c.building.isTrafficNode) this.buildBuildingEdges(c);
        } else if (c.ground && !c.prefabId) {
          this.buildNormalCellEdges(c, 'g', c.ground, ROAD_Y, 0);
        }
        if (c.elevated) {
          const rampMask = w.getElevRampMask(gx, gz);
          this.buildNormalCellEdges(c, 'e', c.elevated, ELEV_Y, rampMask);
        }
      }
    }

    for (const pf of w.prefabs.values()) {
      if (pf.type === 'roundabout') this.buildRoundaboutEdges(pf);
      else if (pf.type === 'interchange') this.buildInterchangeEdges(pf);
    }

    for (let gz = 0; gz < w.height; gz++) {
      for (let gx = 0; gx < w.width; gx++) {
        const c = w.get(gx, gz);
        if (c.building && !c.building.isTrafficNode) continue;
        for (let d = 0; d < 4; d++) {
          const nx = gx + DX[d];
          const nz = gz + DZ[d];
          const n = w.get(nx, nz);
          if (!n) continue;
          if (n.building && !n.building.isTrafficNode) continue;
          const od = OPP[d];

          if (c.ground && n.ground && w.canGroundConnect(gx, gz, d)) {
            const fromLayer = c.prefabId ? 'p' : 'g';
            const toLayer = n.prefabId ? 'p' : 'g';
            const offA = laneOffsetForType(c.ground);
            const offB = laneOffsetForType(n.ground);
            const p0 = portalPos(gx, gz, d, 'o', ROAD_Y, offA, w);
            const p1 = portalPos(nx, nz, od, 'i', ROAD_Y, offB, w);
            const curve = makeSegmentCurve([p0, p1]);
            this.addEdge({
              from: nodeId(fromLayer, gx, gz, d, 'o'),
              to: nodeId(toLayer, nx, nz, od, 'i'),
              curve,
              cost: curve.length * 0.45,
              speed: Math.min(SPEED_LIMIT[c.ground] || 5.4, SPEED_LIMIT[n.ground] || 5.4),
              kind: 'link',
              cellKey: `${gx},${gz}`,
              lockKey: null,
            });
          }

          if (c.elevated && n.elevated) {
            const offA = laneOffsetForType(c.elevated);
            const offB = laneOffsetForType(n.elevated);
            const p0 = portalPos(gx, gz, d, 'o', ELEV_Y, offA, w);
            const p1 = portalPos(nx, nz, od, 'i', ELEV_Y, offB, w);
            const curve = makeSegmentCurve([p0, p1]);
            this.addEdge({
              from: nodeId('e', gx, gz, d, 'o'),
              to: nodeId('e', nx, nz, od, 'i'),
              curve,
              cost: curve.length * 0.42,
              speed: SPEED_LIMIT[c.elevated] || 6.8,
              kind: 'link',
              cellKey: `e:${gx},${gz}`,
              lockKey: null,
            });
          }

          if (c.elevated && n.ground && w.isElevRampSide(gx, gz, d)) {
            const toLayer = n.prefabId ? 'p' : 'g';
            const offA = laneOffsetForType(c.elevated);
            const offB = laneOffsetForType(n.ground);
            const p0 = portalPos(gx, gz, d, 'o', ROAD_Y, offA, w);
            const p1 = portalPos(nx, nz, od, 'i', ROAD_Y, offB, w);
            const curve = makeSegmentCurve([p0, p1]);
            this.addEdge({
              from: nodeId('e', gx, gz, d, 'o'),
              to: nodeId(toLayer, nx, nz, od, 'i'),
              curve,
              cost: curve.length * 0.55,
              speed: SPEED_LIMIT.ramp,
              kind: 'link',
              cellKey: `e:${gx},${gz}`,
              lockKey: null,
            });

            const rp0 = portalPos(nx, nz, od, 'o', ROAD_Y, offB, w);
            const rp1 = portalPos(gx, gz, d, 'i', ROAD_Y, offA, w);
            const rCurve = makeSegmentCurve([rp0, rp1]);
            this.addEdge({
              from: nodeId(toLayer, nx, nz, od, 'o'),
              to: nodeId('e', gx, gz, d, 'i'),
              curve: rCurve,
              cost: rCurve.length * 0.55,
              speed: SPEED_LIMIT.ramp,
              kind: 'link',
              cellKey: `${nx},${nz}`,
              lockKey: null,
            });
          }
        }
      }
    }
  }

  buildBuildingEdges(c) {
    const w = this.world;
    const b = c.building;
    const center = gridToWorld(c.gx, c.gz, w.width, w.height);
    const destSet = new Set();
    const spawnEdges = [];

    for (let d = 0; d < 4; d++) {
      if (!w.canGroundConnect(c.gx, c.gz, d)) continue;
      const n = w.get(c.gx + DX[d], c.gz + DZ[d]);
      if (n && n.building) continue;
      const inN = nodeId('g', c.gx, c.gz, d, 'i');
      const outN = nodeId('g', c.gx, c.gz, d, 'o');
      const pOut = portalPos(c.gx, c.gz, d, 'o', ROAD_Y, LANE_OFFSET, w);
      const pIn = portalPos(c.gx, c.gz, d, 'i', ROAD_Y, LANE_OFFSET, w);
      const midOut = new THREE.Vector3(
        center.x + RIGHT_X[d] * LANE_OFFSET * 0.45,
        ROAD_Y,
        center.z + RIGHT_Z[d] * LANE_OFFSET * 0.45
      );
      const midIn = new THREE.Vector3(
        center.x + RIGHT_X[OPP[d]] * LANE_OFFSET * 0.45,
        ROAD_Y,
        center.z + RIGHT_Z[OPP[d]] * LANE_OFFSET * 0.45
      );

      const spawnSeg = {
        from: `spawn:${b.id}:${d}`,
        to: outN,
        curve: makeSegmentCurve([midOut, pOut]),
        cost: 2.0,
        speed: SPEED_LIMIT.building,
        kind: 'spawn',
        cellKey: `${c.gx},${c.gz}`,
        lockKey: null,
      };
      this.addEdge(spawnSeg);
      spawnEdges.push(spawnSeg);

      const arriveNode = `dest:${b.id}:${d}`;
      this.addEdge({
        from: inN,
        to: arriveNode,
        curve: makeSegmentCurve([pIn, midIn]),
        cost: 2.0,
        speed: SPEED_LIMIT.building,
        kind: 'dest',
        buildingId: b.id,
        cellKey: `${c.gx},${c.gz}`,
        lockKey: null,
      });
      destSet.add(arriveNode);
    }

    if (b.role === 'origin' || b.role === 'both') this.homeSpawns.set(b.id, spawnEdges);
    if (b.role === 'dest' || b.role === 'both') this.destNodes.set(b.id, destSet);
  }

  buildNormalCellEdges(c, layer, type, baseY, rampMask) {
    const w = this.world;
    const center = gridToWorld(c.gx, c.gz, w.width, w.height);
    const offset = laneOffsetForType(type);
    const mask = layer === 'g' ? w.getGroundDirMask(c.gx, c.gz) : w.getElevDirMask(c.gx, c.gz);
    const dirs = [];
    for (let d = 0; d < 4; d++) {
      if ((mask & (1 << d)) !== 0) dirs.push(d);
    }
    const isJunction = layer === 'g' && dirs.length >= 3;
    const speed = SPEED_LIMIT[type] || 5.4;
    const costMult =
      type === 'highway' || type === 'highway_bridge'
        ? 0.44
        : type === 'avenue' || type === 'bridge'
        ? 0.72
        : 1.05;

    const ptY = (wx, wz) =>
      layer === 'e' ? elevSurfaceY(c, rampMask, wx - center.x, wz - center.z) : baseY;

    for (const dIn of dirs) {
      const pStart = portalPos(c.gx, c.gz, dIn, 'i', baseY, offset, w);
      pStart.y = ptY(pStart.x, pStart.z);

      for (const dOut of dirs) {
        if (dOut === dIn) {
          if (dirs.length > 1) continue;
          const pEnd = portalPos(c.gx, c.gz, dOut, 'o', baseY, offset, w);
          pEnd.y = ptY(pEnd.x, pEnd.z);
          const mid = new THREE.Vector3(
            center.x + DX[OPP[dIn]] * 0.4,
            ptY(center.x, center.z),
            center.z + DZ[OPP[dIn]] * 0.4
          );
          const curve = makeSegmentCurve(sampleQuad(pStart, mid, pEnd, 10));
          this.addEdge({
            from: nodeId(layer, c.gx, c.gz, dIn, 'i'),
            to: nodeId(layer, c.gx, c.gz, dOut, 'o'),
            curve,
            cost: curve.length * costMult + 3.0,
            speed: speed * 0.65,
            kind: 'uturn',
            cellKey: `${layer}:${c.gx},${c.gz}`,
            lockKey: null,
          });
          continue;
        }

        const pEnd = portalPos(c.gx, c.gz, dOut, 'o', baseY, offset, w);
        pEnd.y = ptY(pEnd.x, pEnd.z);
        const straight = OPP[dIn] === dOut;
        let pts;
        if (straight) {
          pts = [];
          for (let i = 0; i <= 8; i++) {
            const t = i / 8;
            const lx = THREE.MathUtils.lerp(pStart.x, pEnd.x, t);
            const lz = THREE.MathUtils.lerp(pStart.z, pEnd.z, t);
            pts.push(new THREE.Vector3(lx, ptY(lx, lz), lz));
          }
        } else {
          const ctrl = new THREE.Vector3(center.x, baseY, center.z);
          if (dIn === DIR.N || dIn === DIR.S) {
            ctrl.x = pStart.x;
            ctrl.z = pEnd.z;
          } else {
            ctrl.x = pEnd.x;
            ctrl.z = pStart.z;
          }
          ctrl.y = ptY(ctrl.x, ctrl.z);
          pts = sampleQuad(pStart, ctrl, pEnd, 10).map((p) => {
            p.y = ptY(p.x, p.z);
            return p;
          });
        }

        const curve = makeSegmentCurve(pts);
        const junctionPenalty = isJunction ? (c.hasSignal ? 2.4 : 4.5) : 0;
        const turnPenalty = straight ? 0 : 0.7;
        const travelAxis = dIn === DIR.N || dIn === DIR.S ? 'NS' : 'EW';

        this.addEdge({
          from: nodeId(layer, c.gx, c.gz, dIn, 'i'),
          to: nodeId(layer, c.gx, c.gz, dOut, 'o'),
          curve,
          cost: curve.length * costMult + junctionPenalty + turnPenalty,
          speed: straight ? speed : speed * 0.78,
          kind: isJunction ? 'junction' : 'road',
          signalCell: isJunction && c.hasSignal ? `${c.gx},${c.gz}` : null,
          signalAxis: travelAxis,
          cellKey: `${layer}:${c.gx},${c.gz}`,
          lockKey: isJunction ? `j:${c.gx},${c.gz}` : null,
          gx: c.gx,
          gz: c.gz,
          isElev: layer === 'e',
        });
      }
    }
  }

  buildRoundaboutEdges(pf) {
    const w = this.world;
    const center = gridToWorld(pf.cx, pf.cz, w.width, w.height);
    const armCells = [
      { d: DIR.N, gx: pf.cx, gz: pf.cz - 1 },
      { d: DIR.E, gx: pf.cx + 1, gz: pf.cz },
      { d: DIR.S, gx: pf.cx, gz: pf.cz + 1 },
      { d: DIR.W, gx: pf.cx - 1, gz: pf.cz },
    ];
    const ringOrder = [DIR.E, DIR.N, DIR.W, DIR.S];
    const armAngle = { [DIR.E]: 0, [DIR.N]: -Math.PI / 2, [DIR.W]: Math.PI, [DIR.S]: Math.PI / 2 };
    const ringPt = (angle, r = RB_RING_R) =>
      new THREE.Vector3(center.x + Math.cos(angle) * r, ROAD_Y, center.z + Math.sin(angle) * r);

    for (const arm of armCells) {
      const pIn = portalPos(arm.gx, arm.gz, arm.d, 'i', ROAD_Y, LANE_OFFSET, w);
      const pOut = portalPos(arm.gx, arm.gz, arm.d, 'o', ROAD_Y, LANE_OFFSET, w);
      const a0 = armAngle[arm.d];
      const entryAngle = a0 - 0.18;
      const exitAngle = a0 + 0.18;
      const pRingIn = ringPt(entryAngle);
      const pRingOut = ringPt(exitAngle);

      const ctrlIn = new THREE.Vector3(
        (pIn.x + pRingIn.x) * 0.5 + RIGHT_X[OPP[arm.d]] * 0.18,
        ROAD_Y,
        (pIn.z + pRingIn.z) * 0.5 + RIGHT_Z[OPP[arm.d]] * 0.18
      );
      const cIn = makeSegmentCurve(sampleQuad(pIn, ctrlIn, pRingIn, 8));
      this.addEdge({
        from: nodeId('p', arm.gx, arm.gz, arm.d, 'i'),
        to: `rb:${pf.id}:in:${arm.d}`,
        curve: cIn,
        cost: cIn.length * 0.65 + 0.3,
        speed: SPEED_LIMIT.roundabout,
        kind: 'rb_enter',
        cellKey: `pf:${pf.id}`,
        lockKey: `rb:${pf.id}:${arm.d}`,
      });

      const ctrlOut = new THREE.Vector3(
        (pOut.x + pRingOut.x) * 0.5 + RIGHT_X[arm.d] * 0.18,
        ROAD_Y,
        (pOut.z + pRingOut.z) * 0.5 + RIGHT_Z[arm.d] * 0.18
      );
      const cOut = makeSegmentCurve(sampleQuad(pRingOut, ctrlOut, pOut, 8));
      this.addEdge({
        from: `rb:${pf.id}:out:${arm.d}`,
        to: nodeId('p', arm.gx, arm.gz, arm.d, 'o'),
        curve: cOut,
        cost: cOut.length * 0.65,
        speed: SPEED_LIMIT.roundabout,
        kind: 'rb_exit',
        cellKey: `pf:${pf.id}`,
        lockKey: null,
      });

      const hopPts = [];
      for (let i = 0; i <= 4; i++) hopPts.push(ringPt(THREE.MathUtils.lerp(exitAngle, entryAngle, i / 4)));
      const cHop = makeSegmentCurve(hopPts);
      this.addEdge({
        from: `rb:${pf.id}:out:${arm.d}`,
        to: `rb:${pf.id}:in:${arm.d}`,
        curve: cHop,
        cost: cHop.length * 0.52,
        speed: SPEED_LIMIT.roundabout * 1.08,
        kind: 'rb_ring',
        cellKey: `pf:${pf.id}`,
        lockKey: `rb:${pf.id}:${arm.d}`,
      });
    }

    for (let i = 0; i < 4; i++) {
      const fromD = ringOrder[i];
      const toD = ringOrder[(i + 1) % 4];
      const aFrom = armAngle[fromD] - 0.18;
      let aTo = armAngle[toD] + 0.18;
      while (aTo > aFrom) aTo -= Math.PI * 2;
      const pts = [];
      for (let s = 0; s <= 10; s++) pts.push(ringPt(THREE.MathUtils.lerp(aFrom, aTo, s / 10)));
      const arc = makeSegmentCurve(pts);
      this.addEdge({
        from: `rb:${pf.id}:in:${fromD}`,
        to: `rb:${pf.id}:out:${toD}`,
        curve: arc,
        cost: arc.length * 0.6,
        speed: SPEED_LIMIT.roundabout * 1.08,
        kind: 'rb_ring',
        cellKey: `pf:${pf.id}`,
        lockKey: `rb:${pf.id}:arc:${fromD}`,
      });
    }
  }

  buildInterchangeEdges(pf) {
    const w = this.world;
    const center = gridToWorld(pf.cx, pf.cz, w.width, w.height);
    const armCells = {
      [DIR.N]: { d: DIR.N, gx: pf.cx, gz: pf.cz - 1 },
      [DIR.E]: { d: DIR.E, gx: pf.cx + 1, gz: pf.cz },
      [DIR.S]: { d: DIR.S, gx: pf.cx, gz: pf.cz + 1 },
      [DIR.W]: { d: DIR.W, gx: pf.cx - 1, gz: pf.cz },
    };
    const overIsNS = (pf.rot || 0) % 2 === 0;
    const overY = (pos) => {
      const dist = overIsNS ? Math.abs(pos.z - center.z) : Math.abs(pos.x - center.x);
      const t = Math.max(0, Math.min(1, dist / (HALF * 3)));
      const c = Math.cos(t * Math.PI * 0.5);
      return ROAD_Y + (ELEV_Y - ROAD_Y) * c * c;
    };

    const connectStraight = (dA, dB, isOver) => {
      const a = armCells[dA];
      const b = armCells[dB];
      const p0 = portalPos(a.gx, a.gz, dA, 'i', ROAD_Y, LANE_OFFSET, w);
      const p1 = portalPos(b.gx, b.gz, dB, 'o', ROAD_Y, LANE_OFFSET, w);
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const p = new THREE.Vector3(
          THREE.MathUtils.lerp(p0.x, p1.x, t),
          ROAD_Y,
          THREE.MathUtils.lerp(p0.z, p1.z, t)
        );
        if (isOver) p.y = overY(p);
        pts.push(p);
      }
      const curve = makeSegmentCurve(pts);
      this.addEdge({
        from: nodeId('p', a.gx, a.gz, dA, 'i'),
        to: nodeId('p', b.gx, b.gz, dB, 'o'),
        curve,
        cost: curve.length * 0.36,
        speed: SPEED_LIMIT.interchange,
        kind: 'interchange_through',
        cellKey: `pf:${pf.id}`,
        lockKey: null,
      });
    };

    connectStraight(DIR.E, DIR.W, !overIsNS);
    connectStraight(DIR.W, DIR.E, !overIsNS);
    connectStraight(DIR.N, DIR.S, overIsNS);
    connectStraight(DIR.S, DIR.N, overIsNS);

    const pairs = [
      [DIR.N, DIR.E],
      [DIR.E, DIR.S],
      [DIR.S, DIR.W],
      [DIR.W, DIR.N],
    ];
    for (const [d1, d2] of pairs) {
      const addRamp = (dFrom, dTo) => {
        const a = armCells[dFrom];
        const b = armCells[dTo];
        const p0 = portalPos(a.gx, a.gz, dFrom, 'i', ROAD_Y, LANE_OFFSET, w);
        const p3 = portalPos(b.gx, b.gz, dTo, 'o', ROAD_Y, LANE_OFFSET, w);
        const inDir = OPP[dFrom];
        const outDir = dTo;
        const p1 = new THREE.Vector3(p0.x + DX[inDir] * 2.4, ROAD_Y, p0.z + DZ[inDir] * 2.4);
        const p2 = new THREE.Vector3(p3.x - DX[outDir] * 2.4, ROAD_Y, p3.z - DZ[outDir] * 2.4);
        const pts = sampleCubic(p0, p1, p2, p3, 14);
        const curve = makeSegmentCurve(pts);
        this.addEdge({
          from: nodeId('p', a.gx, a.gz, dFrom, 'i'),
          to: nodeId('p', b.gx, b.gz, dTo, 'o'),
          curve,
          cost: curve.length * 0.48,
          speed: SPEED_LIMIT.interchange * 0.82,
          kind: 'interchange_ramp',
          cellKey: `pf:${pf.id}`,
          lockKey: null,
        });
      };
      addRamp(d1, d2);
      addRamp(d2, d1);
    }
  }

  // Natural city routing: route from spawnEdge to a specific destination building ID (or set)
  findRouteToBuilding(spawnEdge, targetBuildingId, congestionMap) {
    const destSet = this.destNodes.get(targetBuildingId);
    if (!destSet || destSet.size === 0) return null;
    return this._dijkstra(spawnEdge, destSet, congestionMap);
  }

  findRouteFromNodeToAny(startNode, excludeId, congestionMap) {
    const destSet = new Set();
    for (const [bId, nodes] of this.destNodes.entries()) {
      if (bId === excludeId) continue;
      for (const n of nodes) destSet.add(n);
    }
    if (destSet.size === 0) return null;
    return this._dijkstraNode(startNode, destSet, congestionMap);
  }

  _dijkstra(spawnEdge, destSet, congestionMap) {
    const edges = this._dijkstraNode(spawnEdge.to, destSet, congestionMap);
    if (!edges) return null;
    edges.unshift(spawnEdge);
    return edges;
  }

  _dijkstraNode(startNode, destSet, congestionMap) {
    const dist = new Map();
    const prev = new Map();
    const visited = new Set();
    const open = [{ node: startNode, cost: 0 }];
    dist.set(startNode, 0);

    let bestDest = null;
    while (open.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < open.length; i++) {
        if (open[i].cost < open[bestIdx].cost) bestIdx = i;
      }
      const cur = open.splice(bestIdx, 1)[0];
      if (visited.has(cur.node)) continue;
      visited.add(cur.node);

      if (destSet.has(cur.node)) {
        bestDest = cur.node;
        break;
      }

      const outs = this.adj.get(cur.node);
      if (!outs) continue;
      for (const edge of outs) {
        if (visited.has(edge.to)) continue;
        const cong = congestionMap ? (congestionMap.get(edge.cellKey) || 0) * 1.1 : 0;
        const nextCost = cur.cost + edge.cost + cong;
        if (nextCost < (dist.get(edge.to) ?? Infinity)) {
          dist.set(edge.to, nextCost);
          prev.set(edge.to, { parent: cur.node, edge });
          open.push({ node: edge.to, cost: nextCost });
        }
      }
    }

    if (!bestDest) return null;
    const edges = [];
    let cur = bestDest;
    while (cur !== startNode) {
      const step = prev.get(cur);
      if (!step) break;
      edges.push(step.edge);
      cur = step.parent;
    }
    edges.reverse();
    return edges;
  }
}
