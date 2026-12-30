import * as THREE from 'three';
import {
  CELL,
  HALF,
  GROUND_Y,
  ROAD_Y,
  ELEV_Y,
  WATER_Y,
  RIVERBED_Y,
  ROAD_WIDTH,
  AVENUE_WIDTH,
  HWY_WIDTH,
  BRIDGE_DECK_THICKNESS,
  RB_RING_R,
  RB_INNER_R,
  RB_OUTER_R,
  DIR,
  DX,
  DZ,
  RIGHT_X,
  RIGHT_Z,
  CAR_PALETTES,
  gridToWorld,
} from './constants.js';
import { elevSurfaceY } from './graph.js';

function hashRand(seed) {
  let s = seed >>> 0;
  s = ((s ^ (s >>> 16)) * 0x45d9f3b) >>> 0;
  s = ((s ^ (s >>> 16)) * 0x45d9f3b) >>> 0;
  s = (s ^ (s >>> 16)) >>> 0;
  return s / 4294967296;
}

// Procedural lit window facade texture (looks crisp in Day, warm glowing in Golden & Night!)
function makeWindowTexture(cols, rows, baseHex, litHex, unlitHex) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const cw = 256 / cols;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const n = hashRand((r * 73856093) ^ (c * 19349663) ^ cols);
      const lit = n > 0.54;
      ctx.fillStyle = lit ? litHex : unlitHex;
      ctx.fillRect(c * cw + cw * 0.18, r * rh + rh * 0.24, cw * 0.64, rh * 0.52);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeAsphaltTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#c4cad2';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2400; i++) {
    const v = 175 + Math.floor(Math.random() * 58);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeGrassTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#ddebd1';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1100; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(35,72,28,0.07)';
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 4, 4);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createMaterials() {
  const asphaltTex = makeAsphaltTexture();
  const grassTex = makeGrassTexture();

  const glassTowerTex = makeWindowTexture(8, 14, '#243a54', '#ffd89c', '#18283b');
  const glassTowerEm = makeWindowTexture(8, 14, '#000000', '#ffd080', '#000000');

  const officeTex = makeWindowTexture(6, 8, '#cfd7df', '#ffe6b3', '#364d66');
  const officeEm = makeWindowTexture(6, 8, '#000000', '#ffdc96', '#000000');

  const aptTex = makeWindowTexture(5, 6, '#c7b8a8', '#ffd996', '#333b45');
  const aptEm = makeWindowTexture(5, 6, '#000000', '#ffcc7a', '#000000');

  return {
    asphalt: new THREE.MeshStandardMaterial({ color: 0x333a45, map: asphaltTex, roughness: 0.9, metalness: 0.04 }),
    asphaltAve: new THREE.MeshStandardMaterial({ color: 0x2c333e, map: asphaltTex, roughness: 0.88, metalness: 0.05 }),
    asphaltHwy: new THREE.MeshStandardMaterial({ color: 0x262d36, map: asphaltTex, roughness: 0.85, metalness: 0.08 }),
    sidewalk: new THREE.MeshStandardMaterial({ color: 0xd0d4da, roughness: 0.92 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xd6dbe0, roughness: 0.88 }),
    concreteDark: new THREE.MeshStandardMaterial({ color: 0x9aa3af, roughness: 0.9 }),
    plaza: new THREE.MeshStandardMaterial({ color: 0xc9cdd3, roughness: 0.9 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.36, metalness: 0.65 }),
    steelArch: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32, metalness: 0.45 }),
    signGreen: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 }),
    lineWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 }),
    lineYellow: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.66 }),
    grass: new THREE.MeshStandardMaterial({ color: 0x6ea65e, map: grassTex, roughness: 0.97 }),
    grassAlt: new THREE.MeshStandardMaterial({ color: 0x659b56, map: grassTex, roughness: 0.97 }),
    hill: new THREE.MeshStandardMaterial({ color: 0x5c9150, map: grassTex, roughness: 0.98 }),
    park: new THREE.MeshStandardMaterial({ color: 0x5ea95f, map: grassTex, roughness: 0.93 }),
    earth: new THREE.MeshStandardMaterial({ color: 0x7a6a58, roughness: 0.98 }),
    cliff: new THREE.MeshStandardMaterial({ color: 0x737b85, roughness: 0.95 }),
    sand: new THREE.MeshStandardMaterial({ color: 0xcab897, roughness: 0.96 }),
    water: new THREE.MeshStandardMaterial({
      color: 0x2c83b8,
      roughness: 0.14,
      metalness: 0.18,
      transparent: true,
      opacity: 0.87,
    }),
    riverbed: new THREE.MeshStandardMaterial({ color: 0x2a5469, roughness: 1.0 }),
    treeTrunk: new THREE.MeshStandardMaterial({ color: 0x6b4730, roughness: 0.95 }),
    treeLeafA: new THREE.MeshStandardMaterial({ color: 0x3a7d44, roughness: 0.88 }),
    treeLeafB: new THREE.MeshStandardMaterial({ color: 0x4f9448, roughness: 0.88 }),
    treePine: new THREE.MeshStandardMaterial({ color: 0x265e43, roughness: 0.9 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x78808a, roughness: 0.94, flatShading: true }),
    // Illuminated urban facade materials (emissiveIntensity driven by Day/Golden/Night preset!)
    skyscraperA: new THREE.MeshStandardMaterial({
      map: glassTowerTex,
      emissiveMap: glassTowerEm,
      emissive: 0xffd28a,
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.55,
    }),
    skyscraperB: new THREE.MeshStandardMaterial({
      color: 0xaec8e0,
      map: glassTowerTex,
      emissiveMap: glassTowerEm,
      emissive: 0xffe0a8,
      emissiveIntensity: 0.4,
      roughness: 0.22,
      metalness: 0.62,
    }),
    office: new THREE.MeshStandardMaterial({
      map: officeTex,
      emissiveMap: officeEm,
      emissive: 0xffd996,
      emissiveIntensity: 0.35,
      roughness: 0.48,
      metalness: 0.24,
    }),
    apt: new THREE.MeshStandardMaterial({
      map: aptTex,
      emissiveMap: aptEm,
      emissive: 0xffcc7a,
      emissiveIntensity: 0.32,
      roughness: 0.78,
    }),
    aptBrick: new THREE.MeshStandardMaterial({
      color: 0xc27d63,
      map: aptTex,
      emissiveMap: aptEm,
      emissive: 0xffcf82,
      emissiveIntensity: 0.32,
      roughness: 0.85,
    }),
    wallCream: new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.86 }),
    wallSlate: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72 }),
    roofTerracotta: new THREE.MeshStandardMaterial({ color: 0x9c4a3b, roughness: 0.85 }),
    roofSlate: new THREE.MeshStandardMaterial({ color: 0x3b4858, roughness: 0.78 }),
    indMetal: new THREE.MeshStandardMaterial({ color: 0x8b95a1, roughness: 0.62, metalness: 0.38 }),
    indRust: new THREE.MeshStandardMaterial({ color: 0xa45b3e, roughness: 0.78 }),
    craneYellow: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.48, metalness: 0.25 }),
    stadiumPitch: new THREE.MeshStandardMaterial({ color: 0x2e9a4d, roughness: 0.9 }),
    darkGlass: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.18, metalness: 0.55 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.92 }),
    headlight: new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffe89c,
      emissiveIntensity: 0.85,
    }),
    lampBulb: new THREE.MeshStandardMaterial({
      color: 0xfff2cc,
      emissive: 0xffcf70,
      emissiveIntensity: 0.2,
    }),
    signalHousing: new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.6, metalness: 0.35 }),
    cloud: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.98, transparent: true, opacity: 0.86 }),
    horizonCity: new THREE.MeshStandardMaterial({ color: 0x8fa1b5, roughness: 0.92 }),
  };
}

// Gradient Sky Dome shader matching Time of Day
export function buildSkyDome() {
  const geo = new THREE.SphereGeometry(220, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x5ca4e8) },
      bottomColor: { value: new THREE.Color(0xdcebf8) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t = clamp(pow(max(h, 0.0), 0.55), 0.0, 1.0);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

export function buildAtmosphereGroup(mats) {
  const g = new THREE.Group();

  // Drifting soft low-poly cloud clusters
  const clouds = [];
  for (let i = 0; i < 11; i++) {
    const cGrp = new THREE.Group();
    const puffs = 2 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(7 + p * 2.2, 2.2 + (p % 2), 5 + (i % 2) * 2),
        mats.cloud
      );
      m.position.set(p * 3.8 - 3, (p % 2) * 0.9, (p % 2) * 1.6);
      cGrp.add(m);
    }
    const y = 26 + (i % 4) * 5;
    cGrp.position.set((i - 5) * 22, y, -58 + (i % 5) * 28);
    cGrp.userData.speed = 0.65 + (i % 4) * 0.25;
    g.add(cGrp);
    clouds.push(cGrp);
  }

  // Subtle distant skyline silhouettes around the perimeter so world feels huge like Cities: Skylines
  const ringR = 72;
  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * Math.PI * 2;
    const h = 5 + hashRand(i * 97 + 13) * 18;
    const w = 5 + hashRand(i * 53 + 7) * 6;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mats.horizonCity);
    b.position.set(Math.cos(ang) * (ringR + (i % 3) * 8), -2 + h / 2, Math.sin(ang) * (ringR + (i % 3) * 8));
    g.add(b);
  }

  g.userData.clouds = clouds;
  return g;
}

export function buildTerrainGroup(world, mats) {
  const group = new THREE.Group();
  const wWorld = world.width * CELL;
  const hWorld = world.height * CELL;

  // Vast surrounding mainland apron + earth skirt
  const baseGeo = new THREE.BoxGeometry(wWorld + 2.4, 2.4, hWorld + 2.4);
  const baseMesh = new THREE.Mesh(baseGeo, mats.earth);
  baseMesh.position.set(0, -1.7, 0);
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Outer cliff border trim strips (4 sides so recessed river water shines clearly!)
  const borderT = 0.8;
  const borderH = 0.62;
  const nsGeo = new THREE.BoxGeometry(wWorld + borderT * 2, borderH, borderT);
  const ewGeo = new THREE.BoxGeometry(borderT, borderH, hWorld);
  const bY = -0.34;
  const rims = [
    [nsGeo, 0, bY, -hWorld / 2 - borderT / 2],
    [nsGeo, 0, bY, hWorld / 2 + borderT / 2],
    [ewGeo, -wWorld / 2 - borderT / 2, bY, 0],
    [ewGeo, wWorld / 2 + borderT / 2, bY, 0],
  ];
  for (const [geo, x, y, z] of rims) {
    const r = new THREE.Mesh(geo, mats.cliff);
    r.position.set(x, y, z);
    r.receiveShadow = true;
    group.add(r);
  }

  const tileGeo = new THREE.BoxGeometry(CELL + 0.01, 0.6, CELL + 0.01);
  const bedGeo = new THREE.BoxGeometry(CELL + 0.02, 0.2, CELL + 0.02);
  const waterGeo = new THREE.PlaneGeometry(CELL + 0.04, CELL + 0.04, 2, 2);
  waterGeo.rotateX(-Math.PI / 2);

  const waterMeshes = [];
  const boats = [];

  for (let gz = 0; gz < world.height; gz++) {
    for (let gx = 0; gx < world.width; gx++) {
      const c = world.get(gx, gz);
      const pos = gridToWorld(gx, gz, world.width, world.height);

      if (c.terrain === 'water') {
        const bed = new THREE.Mesh(bedGeo, mats.riverbed);
        bed.position.set(pos.x, RIVERBED_Y, pos.z);
        bed.receiveShadow = true;
        group.add(bed);

        const water = new THREE.Mesh(waterGeo, mats.water);
        water.position.set(pos.x, WATER_Y, pos.z);
        water.userData.baseY = WATER_Y;
        water.userData.phase = gx * 0.55 + gz * 0.42;
        water.receiveShadow = true;
        group.add(water);
        waterMeshes.push(water);

        // Occasional tiny river boat / barge for living waterfront!
        if (hashRand(c.treeSeed) > 0.91 && !c.elevated) {
          const boat = makeRiverBoat(mats);
          boat.position.set(pos.x, WATER_Y + 0.04, pos.z);
          boat.userData.baseZ = pos.z;
          boat.userData.baseX = pos.x;
          boat.userData.phase = hashRand(c.treeSeed + 19) * Math.PI * 2;
          group.add(boat);
          boats.push(boat);
        }

        // Retaining embankments along adjacent land
        for (let d = 0; d < 4; d++) {
          const n = world.get(gx + DX[d], gz + DZ[d]);
          if (n && n.terrain !== 'water') {
            const bank = new THREE.Mesh(
              new THREE.BoxGeometry(
                d === DIR.N || d === DIR.S ? CELL : 0.34,
                0.76,
                d === DIR.E || d === DIR.W ? CELL : 0.34
              ),
              mats.sand
            );
            bank.position.set(pos.x + DX[d] * (HALF - 0.12), -0.34, pos.z + DZ[d] * (HALF - 0.12));
            bank.receiveShadow = true;
            group.add(bank);
          }
        }
      } else {
        const checker = (gx + gz) % 2 === 0;
        let mat = checker ? mats.grass : mats.grassAlt;
        if (c.terrain === 'park') mat = mats.park;
        else if (c.terrain === 'plaza') mat = mats.plaza;
        else if (c.terrain === 'hill') mat = mats.hill;

        const tile = new THREE.Mesh(tileGeo, mat);
        tile.position.set(pos.x, GROUND_Y - 0.3, pos.z);
        tile.receiveShadow = true;
        group.add(tile);

        // Sculpted grassy hill mound on scenic edges
        if (c.terrain === 'hill' && !c.ground) {
          const mound = new THREE.Mesh(
            new THREE.CylinderGeometry(1.4, 2.35, c.elevation || 1.2, 7),
            mats.hill
          );
          mound.position.set(pos.x, (c.elevation || 1.2) / 2 - 0.1, pos.z);
          mound.castShadow = true;
          mound.receiveShadow = true;
          group.add(mound);
        }

        if (c.terrain === 'park' && !c.ground) {
          const pond = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.15, 0.08, 18), mats.water);
          pond.position.set(pos.x, GROUND_Y + 0.02, pos.z);
          group.add(pond);
          const rim = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.11, 6, 20), mats.concrete);
          rim.rotation.x = Math.PI / 2;
          rim.position.set(pos.x, GROUND_Y + 0.05, pos.z);
          group.add(rim);
        }

        if (c.terrain === 'rock') {
          addRockCluster(group, pos.x, pos.z, c.treeSeed, mats);
        }
      }
    }
  }

  // Subtle architectural grid lines (very faint so the city looks organic, not graph paper!)
  const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08 });
  const pts = [];
  for (let gx = 0; gx <= world.width; gx++) {
    const x = (gx - world.width / 2) * CELL;
    pts.push(x, ROAD_Y - 0.05, -hWorld / 2, x, ROAD_Y - 0.05, hWorld / 2);
  }
  for (let gz = 0; gz <= world.height; gz++) {
    const z = (gz - world.height / 2) * CELL;
    pts.push(-wWorld / 2, ROAD_Y - 0.05, z, wWorld / 2, ROAD_Y - 0.05, z);
  }
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  group.add(new THREE.LineSegments(gridGeo, lineMat));

  group.userData.waterMeshes = waterMeshes;
  group.userData.boats = boats;
  return group;
}

function makeRiverBoat(mats) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 1.45), mats.wallSlate);
  hull.position.y = 0.08;
  hull.castShadow = true;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.56), mats.wallCream);
  cabin.position.set(0, 0.28, -0.25);
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.62), mats.indRust);
  cargo.position.set(0, 0.25, 0.34);
  g.add(hull, cabin, cargo);
  return g;
}

function addRockCluster(parent, wx, wz, seed, mats) {
  const count = 2 + (seed % 2);
  for (let i = 0; i < count; i++) {
    const r = 0.72 + hashRand(seed + i * 17) * 0.68;
    const h = 0.75 + hashRand(seed + i * 31) * 1.15;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mats.rock);
    rock.scale.set(1.0, h / r, 0.9);
    rock.position.set(
      wx + (hashRand(seed + i * 43) - 0.5) * 1.5,
      GROUND_Y + h * 0.42,
      wz + (hashRand(seed + i * 59) - 0.5) * 1.5
    );
    rock.rotation.set(hashRand(seed + i * 7) * 0.3, hashRand(seed + i * 11) * Math.PI, 0);
    rock.castShadow = true;
    rock.receiveShadow = true;
    parent.add(rock);
  }
}

export function buildDecorGroup(world, mats) {
  const group = new THREE.Group();
  for (let gz = 0; gz < world.height; gz++) {
    for (let gx = 0; gx < world.width; gx++) {
      const c = world.get(gx, gz);
      if (c.terrain === 'water' || c.terrain === 'rock' || c.terrain === 'plaza') continue;
      if (c.ground || c.elevated || c.prefabId) continue;

      const r = hashRand(c.treeSeed);
      const isPark = c.terrain === 'park';
      const isHill = c.terrain === 'hill';
      const chance = isPark ? 0.95 : isHill ? 0.85 : 0.48;
      if (r > chance) continue;

      const pos = gridToWorld(gx, gz, world.width, world.height);
      const numTrees = isPark ? 4 : isHill ? 3 : r < 0.2 ? 3 : 2;
      const baseY = isHill ? (c.elevation || 1.1) * 0.75 : GROUND_Y;
      for (let i = 0; i < numTrees; i++) {
        const ox = (hashRand(c.treeSeed + i * 71) - 0.5) * (CELL - 1.0);
        const oz = (hashRand(c.treeSeed + i * 97) - 0.5) * (CELL - 1.0);
        const scale = 0.65 + hashRand(c.treeSeed + i * 131) * 0.58;
        const pine = hashRand(c.treeSeed + i * 29) > 0.46;
        const tree = makeTree(pine, mats);
        tree.position.set(pos.x + ox, baseY, pos.z + oz);
        tree.scale.setScalar(scale);
        tree.rotation.y = hashRand(c.treeSeed + i * 53) * Math.PI * 2;
        group.add(tree);
      }
    }
  }
  return group;
}

function makeTree(pine, mats) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.76, 6), mats.treeTrunk);
  trunk.position.y = 0.38;
  trunk.castShadow = true;
  g.add(trunk);

  if (pine) {
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.15, 7), mats.treePine);
    c1.position.y = 1.05;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.92, 7), mats.treeLeafA);
    c2.position.y = 1.65;
    c2.castShadow = true;
    g.add(c1, c2);
  } else {
    const f1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 0), mats.treeLeafA);
    f1.position.y = 1.12;
    f1.castShadow = true;
    const f2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), mats.treeLeafB);
    f2.position.set(0.24, 1.38, 0.14);
    f2.castShadow = true;
    g.add(f1, f2);
  }
  return g;
}

// Rich architectural city buildings — skyscrapers, offices, apartments, houses, factories, stadium, port, hospital
export function buildBuildingsGroup(world, mats) {
  const group = new THREE.Group();
  const beacons = [];
  const cranes = [];

  for (const b of world.buildings) {
    const pos = gridToWorld(b.gx, b.gz, world.width, world.height);
    const seed = (b.gx * 73856093) ^ (b.gz * 19349663) ^ (b.id * 991);
    const bGrp = new THREE.Group();
    bGrp.position.set(pos.x, GROUND_Y, pos.z);

    // Sidewalk lot foundation
    const lot = new THREE.Mesh(new THREE.BoxGeometry(CELL - 0.16, 0.12, CELL - 0.16), mats.sidewalk);
    lot.position.y = 0.06;
    lot.receiveShadow = true;
    bGrp.add(lot);

    const facedBox = (side, roof) => [side, side, roof, roof, side, side];

    if (b.kind === 'skyscraper') {
      const h = b.height || (5.6 + hashRand(seed) * 3.2);
      const mat = hashRand(seed + 7) > 0.45 ? mats.skyscraperA : mats.skyscraperB;
      const podium = new THREE.Mesh(new THREE.BoxGeometry(3.15, 1.1, 3.15), mats.concrete);
      podium.position.y = 0.65;
      podium.castShadow = true;
      podium.receiveShadow = true;
      bGrp.add(podium);

      const tower = new THREE.Mesh(new THREE.BoxGeometry(2.35, h, 2.35), facedBox(mat, mats.roofSlate));
      tower.position.y = 1.1 + h / 2;
      tower.castShadow = true;
      tower.receiveShadow = true;
      bGrp.add(tower);

      const tier = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.15, 1.62), facedBox(mat, mats.roofSlate));
      tier.position.y = 1.1 + h + 0.56;
      tier.castShadow = true;
      bGrp.add(tier);

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, 1.45, 6), mats.steel);
      spire.position.y = 1.1 + h + 1.82;
      bGrp.add(spire);

      // Blinking aviation red beacon atop tall skyscrapers
      const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), beaconMat);
      beacon.position.y = 1.1 + h + 2.55;
      beacon.userData.phase = b.id * 0.9;
      bGrp.add(beacon);
      beacons.push(beacon);
    } else if (b.kind === 'office') {
      const h = b.height || (3.2 + hashRand(seed) * 1.9);
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, h, 2.55), facedBox(mats.office, mats.concreteDark));
      body.position.y = 0.1 + h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      bGrp.add(body);

      const roofRim = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.22, 2.67), mats.concreteDark);
      roofRim.position.y = 0.1 + h + 0.05;
      bGrp.add(roofRim);

      const ac = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.36, 0.72), mats.concrete);
      ac.position.set(0.45, 0.1 + h + 0.28, -0.3);
      bGrp.add(ac);
    } else if (b.kind === 'apt') {
      const h = 1.9 + hashRand(seed) * 1.6;
      const mat = hashRand(seed + 19) > 0.5 ? mats.apt : mats.aptBrick;
      const block = new THREE.Mesh(new THREE.BoxGeometry(2.5, h, 2.2), facedBox(mat, mats.roofSlate));
      block.position.set(0, 0.1 + h / 2, 0);
      block.castShadow = true;
      block.receiveShadow = true;
      bGrp.add(block);

      const wt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.55, 8), mats.roofSlate);
      wt.position.set(-0.6, 0.1 + h + 0.35, -0.35);
      bGrp.add(wt);

      const yardTree = makeTree(false, mats);
      yardTree.scale.setScalar(0.5);
      yardTree.position.set(1.2, 0.1, 1.15);
      bGrp.add(yardTree);
    } else if (b.kind === 'house') {
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(CELL - 0.35, 0.05, CELL - 0.35), mats.park);
      lawn.position.y = 0.13;
      bGrp.add(lawn);

      const h1 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.9, 1.35), mats.wallCream);
      h1.position.set(-0.55, 0.58, -0.35);
      h1.castShadow = true;
      const r1 = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.72, 4), mats.roofTerracotta);
      r1.rotation.y = Math.PI / 4;
      r1.position.set(-0.55, 1.38, -0.35);
      r1.castShadow = true;

      const h2 = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.75, 1.1), mats.wallCream);
      h2.position.set(0.75, 0.5, 0.55);
      h2.castShadow = true;
      const r2 = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.58, 4), mats.roofSlate);
      r2.rotation.y = Math.PI / 4;
      r2.position.set(0.75, 1.16, 0.55);
      r2.castShadow = true;
      const t = makeTree(false, mats);
      t.scale.setScalar(0.45);
      t.position.set(-1.1, 0.12, 1.05);
      bGrp.add(h1, r1, h2, r2, t);
    } else if (b.kind === 'shop') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 2.5), facedBox(mats.apt, mats.concreteDark));
      base.position.y = 0.78;
      base.castShadow = true;
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(2.75, 0.14, 0.55),
        hashRand(seed) > 0.5 ? mats.indRust : mats.craneYellow
      );
      awning.position.set(0, 0.78, 1.42);
      bGrp.add(base, awning);
    } else if (b.kind === 'factory') {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.45, 2.2), mats.indMetal);
      hall.position.set(0, 0.84, 0.25);
      hall.castShadow = true;
      bGrp.add(hall);
      const stack1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3.1, 8), mats.indRust);
      stack1.position.set(-0.85, 1.65, -0.9);
      stack1.castShadow = true;
      const stack2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 2.45, 8), mats.concreteDark);
      stack2.position.set(-0.15, 1.32, -0.9);
      stack2.castShadow = true;
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.05, 12), mats.concrete);
      silo.position.set(0.95, 1.12, -0.65);
      silo.castShadow = true;
      bGrp.add(stack1, stack2, silo);
    } else if (b.kind === 'warehouse') {
      const shed = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.25, 2.5), mats.concrete);
      shed.position.y = 0.74;
      shed.castShadow = true;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.18, 2.58), mats.wallSlate);
      roof.position.y = 1.42;
      bGrp.add(shed, roof);
    } else if (b.kind === 'hospital') {
      const podium = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.1, 2.8), mats.wallCream);
      podium.position.y = 0.66;
      podium.castShadow = true;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.2, 1.6), facedBox(mats.office, mats.concrete));
      tower.position.set(0, 2.2, -0.3);
      tower.castShadow = true;
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, 0.1), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      crossV.position.set(0, 3.1, 0.56);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.28, 0.1), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      crossH.position.set(0, 3.1, 0.56);
      bGrp.add(podium, tower, crossV, crossH);
    } else if (b.kind === 'stadium') {
      // Grand City Stadium with illuminated emerald pitch & 4 floodlight towers!
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.65, 1.55, 24), mats.concrete);
      bowl.scale.set(1.18, 1, 0.92);
      bowl.position.y = 0.88;
      bowl.castShadow = true;
      bowl.receiveShadow = true;
      bGrp.add(bowl);

      const canopy = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.42, 8, 28), mats.steelArch);
      canopy.rotation.x = Math.PI / 2;
      canopy.scale.set(1.18, 0.92, 0.6);
      canopy.position.y = 1.68;
      canopy.castShadow = true;
      bGrp.add(canopy);

      const pitch = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.1, 24), mats.stadiumPitch);
      pitch.scale.set(1.15, 1, 0.85);
      pitch.position.y = 1.15;
      bGrp.add(pitch);

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.6, 6), mats.steel);
          mast.position.set(sx * 3.1, 1.85, sz * 2.4);
          const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 0.22), mats.headlight);
          bulb.position.set(sx * 3.1, 3.7, sz * 2.4);
          bGrp.add(mast, bulb);
        }
      }
    } else if (b.kind === 'port') {
      // Shipping Container Yard & Gantry Crane
      const cColors = [0xdc2626, 0x0d9488, 0x2563eb, 0xf59e0b];
      for (let i = 0; i < 4; i++) {
        const cont = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 0.56, 0.68),
          new THREE.MeshStandardMaterial({ color: cColors[i], roughness: 0.62 })
        );
        cont.position.set(i < 2 ? -0.75 : 0.75, 0.4 + (i % 2) * 0.58, -0.45);
        cont.castShadow = true;
        bGrp.add(cont);
      }
      const craneGrp = new THREE.Group();
      const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.6, 0.2), mats.craneYellow);
      leg1.position.set(-0.7, 1.85, 0.85);
      const leg2 = leg1.clone();
      leg2.position.x = 0.7;
      const boom = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 0.32), mats.craneYellow);
      boom.position.set(0.35, 3.7, 0.85);
      boom.castShadow = true;
      craneGrp.add(leg1, leg2, boom);
      craneGrp.userData.phase = b.id * 1.4;
      bGrp.add(craneGrp);
      cranes.push(craneGrp);
    }

    group.add(bGrp);
  }

  group.userData.beacons = beacons;
  group.userData.cranes = cranes;
  return group;
}

export function buildRoadsGroup(world, mats) {
  const group = new THREE.Group();
  const signalMeshes = new Map();
  const lampBulbs = [];

  for (let gz = 0; gz < world.height; gz++) {
    for (let gx = 0; gx < world.width; gx++) {
      const c = world.get(gx, gz);
      if (c.ground && !c.building && !c.prefabId) {
        const mask = world.getGroundDirMask(gx, gz);
        const g = buildFlatTile(mask, c.ground, mats, (gx + gz) % 2 === 0, lampBulbs);
        const pos = gridToWorld(gx, gz, world.width, world.height);
        g.position.set(pos.x, ROAD_Y, pos.z);
        group.add(g);

        if (c.hasSignal) {
          const sig = buildTrafficSignal(mats);
          sig.position.set(pos.x, ROAD_Y, pos.z);
          group.add(sig);
          signalMeshes.set(`${gx},${gz}`, sig.userData.lights);
        }
      }

      if (c.elevated) {
        const eMask = world.getElevDirMask(gx, gz);
        const rampMask = world.getElevRampMask(gx, gz);
        const isHwy = c.elevated === 'highway_bridge';
        const bg = buildElevatedTile(c, eMask, rampMask, isHwy, mats);
        const pos = gridToWorld(gx, gz, world.width, world.height);
        bg.position.set(pos.x, 0, pos.z);
        group.add(bg);
      }
    }
  }

  for (const pf of world.prefabs.values()) {
    const center = gridToWorld(pf.cx, pf.cz, world.width, world.height);
    if (pf.type === 'roundabout') {
      const rb = buildRoundaboutMesh(mats, lampBulbs);
      rb.position.set(center.x, ROAD_Y, center.z);
      group.add(rb);
    } else if (pf.type === 'interchange') {
      const ic = buildInterchangeMesh(pf.rot || 0, mats);
      ic.position.set(center.x, ROAD_Y, center.z);
      group.add(ic);
    }
  }

  group.userData.signalMeshes = signalMeshes;
  group.userData.lampBulbs = lampBulbs;
  return group;
}

function addStreetLamp(parent, x, z, mats, lampBulbs) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.35, 5), mats.steel);
  pole.position.set(x, 0.68, z);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), mats.lampBulb);
  bulb.position.set(x, 1.38, z);
  parent.add(pole, bulb);
  lampBulbs.push(bulb);
}

function buildFlatTile(mask, type, mats, addLamp, lampBulbs) {
  const g = new THREE.Group();
  const isHwy = type === 'highway';
  const isAve = type === 'avenue';
  const rw = isHwy ? HWY_WIDTH : isAve ? AVENUE_WIDTH : ROAD_WIDTH;
  const roadMat = isHwy ? mats.asphaltHwy : isAve ? mats.asphaltAve : mats.asphalt;
  const h = 0.08;
  const baseW = isHwy ? rw + 0.34 : rw + 0.62;

  const hubBase = new THREE.Mesh(new THREE.BoxGeometry(baseW, h - 0.01, baseW), mats.sidewalk);
  hubBase.position.y = -h / 2 - 0.005;
  hubBase.receiveShadow = true;
  g.add(hubBase);

  const center = new THREE.Mesh(new THREE.BoxGeometry(rw, h, rw), roadMat);
  center.position.y = -h / 2;
  center.receiveShadow = true;
  g.add(center);

  let armCount = 0;
  for (let d = 0; d < 4; d++) {
    if ((mask & (1 << d)) === 0) continue;
    armCount++;
    const isNS = d === DIR.N || d === DIR.S;
    const armLen = HALF - rw / 2 + 0.06;
    const dist = rw / 2 + armLen / 2 - 0.03;

    const armBase = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? baseW : armLen, h - 0.01, isNS ? armLen : baseW),
      mats.sidewalk
    );
    armBase.position.set(DX[d] * dist, -h / 2 - 0.005, DZ[d] * dist);
    armBase.receiveShadow = true;
    g.add(armBase);

    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? rw : armLen, h, isNS ? armLen : rw),
      roadMat
    );
    arm.position.set(DX[d] * dist, -h / 2, DZ[d] * dist);
    arm.receiveShadow = true;
    g.add(arm);

    const mark = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? (isHwy ? 0.14 : 0.1) : armLen * 0.62, 0.02, isNS ? armLen * 0.62 : (isHwy ? 0.14 : 0.1)),
      isHwy || isAve ? mats.lineYellow : mats.lineWhite
    );
    mark.position.set(DX[d] * dist, 0.014, DZ[d] * dist);
    g.add(mark);

    if (isHwy || isAve) {
      for (const side of [-1, 1]) {
        const edge = new THREE.Mesh(
          new THREE.BoxGeometry(isNS ? 0.07 : armLen, 0.02, isNS ? armLen : 0.07),
          mats.lineWhite
        );
        edge.position.set(
          DX[d] * dist + RIGHT_X[d] * side * (rw * 0.44),
          0.014,
          DZ[d] * dist + RIGHT_Z[d] * side * (rw * 0.44)
        );
        g.add(edge);
      }
    }
  }

  const nsOnly = mask === ((1 << DIR.N) | (1 << DIR.S));
  const ewOnly = mask === ((1 << DIR.E) | (1 << DIR.W));
  if (nsOnly || ewOnly) {
    const isNS = nsOnly;
    if (isHwy) {
      for (const side of [-1, 1]) {
        const yStripe = new THREE.Mesh(
          new THREE.BoxGeometry(isNS ? 0.08 : CELL - 0.06, 0.025, isNS ? CELL - 0.06 : 0.08),
          mats.lineYellow
        );
        yStripe.position.set(isNS ? side * 0.2 : 0, 0.016, isNS ? 0 : side * 0.2);
        g.add(yStripe);
      }
      const barrier = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? 0.12 : CELL - 0.2, 0.2, isNS ? CELL - 0.2 : 0.12),
        mats.concrete
      );
      barrier.position.y = 0.1;
      barrier.castShadow = true;
      g.add(barrier);
    } else if (isAve) {
      // Boulevard green planted median with small streetlamps!
      const median = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? 0.26 : CELL - 0.5, 0.1, isNS ? CELL - 0.5 : 0.26),
        mats.park
      );
      median.position.y = 0.05;
      g.add(median);
      if (addLamp) {
        addStreetLamp(g, 0, 0, mats, lampBulbs);
      }
    } else {
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? 0.1 : 1.0, 0.02, isNS ? 1.0 : 0.1),
        mats.lineWhite
      );
      dash.position.y = 0.014;
      g.add(dash);
      if (addLamp) {
        const lx = isNS ? rw / 2 + 0.2 : 0;
        const lz = isNS ? 0 : rw / 2 + 0.2;
        addStreetLamp(g, lx, lz, mats, lampBulbs);
      }
    }
  }

  // Crosswalks on 3-way & 4-way urban intersections
  if (armCount >= 3 && !isHwy) {
    for (let d = 0; d < 4; d++) {
      if ((mask & (1 << d)) === 0) continue;
      const isNS = d === DIR.N || d === DIR.S;
      const cwDist = rw / 2 + 0.2;
      for (let s = -2; s <= 2; s++) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(isNS ? 0.2 : 0.38, 0.024, isNS ? 0.38 : 0.2),
          mats.lineWhite
        );
        stripe.position.set(
          DX[d] * cwDist + RIGHT_X[d] * s * 0.42,
          0.014,
          DZ[d] * cwDist + RIGHT_Z[d] * s * 0.42
        );
        g.add(stripe);
      }
    }
  }

  return g;
}

function buildSlopedDeckMesh(x0, x1, z0, z1, cell, rampMask, segX, segZ, thickness, mat) {
  const geo = new THREE.BoxGeometry(x1 - x0, thickness, z1 - z0, segX, 1, segZ);
  const pos = geo.attributes.position;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i) + cx;
    const ly = pos.getY(i);
    const lz = pos.getZ(i) + cz;
    const surfY = elevSurfaceY(cell, rampMask, lx, lz);
    const topOff = ly > 0 ? 0 : -thickness;
    pos.setXYZ(i, lx, surfY + topOff, lz);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildElevatedTile(cell, mask, rampMask, isHwy, mats) {
  const g = new THREE.Group();
  const rw = isHwy ? HWY_WIDTH : ROAD_WIDTH + 0.16;
  const deckW = rw + 0.42;
  const roadMat = isHwy ? mats.asphaltHwy : mats.asphalt;
  const isOverRoad = Boolean(cell.ground);
  const isWater = cell.terrain === 'water';

  const hasN = (mask & (1 << DIR.N)) !== 0;
  const hasS = (mask & (1 << DIR.S)) !== 0;
  const hasE = (mask & (1 << DIR.E)) !== 0;
  const hasW = (mask & (1 << DIR.W)) !== 0;
  const centerY = elevSurfaceY(cell, rampMask, 0, 0);

  if (rampMask) {
    if (hasN || hasS) {
      const z0 = hasN ? -HALF : -deckW / 2;
      const z1 = hasS ? HALF : deckW / 2;
      g.add(buildSlopedDeckMesh(-deckW / 2, deckW / 2, z0, z1, cell, rampMask, 2, 8, BRIDGE_DECK_THICKNESS, mats.concrete));
      const asphaltNS = buildSlopedDeckMesh(-rw / 2, rw / 2, z0, z1, cell, rampMask, 1, 8, 0.05, roadMat);
      asphaltNS.position.y += 0.038;
      g.add(asphaltNS);
    }
    if (hasE || hasW || (!hasN && !hasS)) {
      const x0 = hasW ? -HALF : -deckW / 2;
      const x1 = hasE ? HALF : deckW / 2;
      g.add(buildSlopedDeckMesh(x0, x1, -deckW / 2, deckW / 2, cell, rampMask, 8, 2, BRIDGE_DECK_THICKNESS, mats.concrete));
      const asphaltEW = buildSlopedDeckMesh(x0, x1, -rw / 2, rw / 2, cell, rampMask, 8, 1, 0.05, roadMat);
      asphaltEW.position.y += 0.038;
      g.add(asphaltEW);
    }
    const isNS = (hasN || hasS) && !(hasE || hasW);
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.5) / 4 - 0.5;
      const px = isNS ? 0 : t * CELL;
      const pz = isNS ? t * CELL : 0;
      const py = elevSurfaceY(cell, rampMask, px, pz) + 0.068;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? 0.12 : 0.65, 0.02, isNS ? 0.65 : 0.12),
        isHwy ? mats.lineYellow : mats.lineWhite
      );
      stripe.position.set(px, py, pz);
      g.add(stripe);
    }
  } else {
    const cSlab = new THREE.Mesh(new THREE.BoxGeometry(deckW, BRIDGE_DECK_THICKNESS, deckW), mats.concrete);
    cSlab.position.y = ELEV_Y - BRIDGE_DECK_THICKNESS / 2;
    cSlab.castShadow = true;
    cSlab.receiveShadow = true;
    g.add(cSlab);

    const cTop = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.05, rw), roadMat);
    cTop.position.y = ELEV_Y + 0.015;
    cTop.receiveShadow = true;
    g.add(cTop);

    for (let d = 0; d < 4; d++) {
      if ((mask & (1 << d)) === 0) continue;
      const isNS = d === DIR.N || d === DIR.S;
      const armLen = HALF - deckW / 2 + 0.06;
      const dist = deckW / 2 + armLen / 2 - 0.03;

      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? deckW : armLen, BRIDGE_DECK_THICKNESS, isNS ? armLen : deckW),
        mats.concrete
      );
      slab.position.set(DX[d] * dist, ELEV_Y - BRIDGE_DECK_THICKNESS / 2, DZ[d] * dist);
      slab.castShadow = true;
      g.add(slab);

      const asphalt = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? rw : armLen + 0.4, 0.05, isNS ? armLen + 0.4 : rw),
        roadMat
      );
      asphalt.position.set(DX[d] * dist, ELEV_Y + 0.015, DZ[d] * dist);
      g.add(asphalt);

      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? (isHwy ? 0.16 : 0.1) : 1.0, 0.025, isNS ? 1.0 : (isHwy ? 0.16 : 0.1)),
        isHwy ? mats.lineYellow : mats.lineWhite
      );
      dash.position.set(DX[d] * 1.15, ELEV_Y + 0.045, DZ[d] * 1.15);
      g.add(dash);
    }

    for (let d = 0; d < 4; d++) {
      if ((mask & (1 << d)) !== 0) continue;
      const isNS = d === DIR.N || d === DIR.S;
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? deckW + 0.06 : 0.18, 0.42, isNS ? 0.18 : deckW + 0.06),
        mats.concreteDark
      );
      rail.position.set(DX[d] * (deckW / 2 - 0.09), ELEV_Y + 0.21, DZ[d] * (deckW / 2 - 0.09));
      rail.castShadow = true;
      g.add(rail);
    }
  }

  const pierBottom = isWater ? RIVERBED_Y : GROUND_Y - 0.1;
  const pierH = Math.max(0.4, centerY - BRIDGE_DECK_THICKNESS - pierBottom);
  if (isOverRoad) {
    const isEWBridge = hasE || hasW;
    for (const s of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.45, pierH, 0.45), mats.concreteDark);
      pier.position.set(isEWBridge ? 0 : s * 1.75, pierBottom + pierH / 2, isEWBridge ? s * 1.75 : 0);
      pier.castShadow = true;
      g.add(pier);
    }
  } else if (pierH > 0.55) {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, pierH, 8), mats.concreteDark);
    pier.position.set(0, pierBottom + pierH / 2, 0);
    pier.castShadow = true;
    g.add(pier);
  }

  if (isWater && (hasE || hasW || hasN || hasS)) {
    const isNS = (hasN || hasS) && !(hasE || hasW);
    for (const s of [-1, 1]) {
      const archCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(isNS ? s * (deckW / 2 - 0.08) : -HALF, ELEV_Y + 0.1, isNS ? -HALF : s * (deckW / 2 - 0.08)),
        new THREE.Vector3(isNS ? s * (deckW / 2 - 0.08) : 0, ELEV_Y + 2.35, isNS ? 0 : s * (deckW / 2 - 0.08)),
        new THREE.Vector3(isNS ? s * (deckW / 2 - 0.08) : HALF, ELEV_Y + 0.1, isNS ? HALF : s * (deckW / 2 - 0.08))
      );
      const arch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 16, 0.11, 6, false), mats.steelArch);
      arch.castShadow = true;
      g.add(arch);
      for (const t of [0.25, 0.5, 0.75]) {
        const pt = archCurve.getPoint(t);
        const cableH = pt.y - ELEV_Y;
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, cableH, 5), mats.steel);
        cable.position.set(pt.x, ELEV_Y + cableH / 2, pt.z);
        g.add(cable);
      }
    }
  }

  return g;
}

export function buildRoundaboutMesh(mats, lampBulbs = []) {
  const g = new THREE.Group();
  const size = CELL * 3;

  const lawn = new THREE.Mesh(new THREE.BoxGeometry(size - 0.04, 0.04, size - 0.04), mats.park);
  lawn.position.y = -0.045;
  lawn.receiveShadow = true;
  g.add(lawn);

  const outerCurb = new THREE.Mesh(new THREE.RingGeometry(RB_INNER_R - 0.18, RB_OUTER_R + 0.25, 48), mats.sidewalk);
  outerCurb.rotation.x = -Math.PI / 2;
  outerCurb.position.y = -0.008;
  g.add(outerCurb);

  const asphaltRing = new THREE.Mesh(new THREE.RingGeometry(RB_INNER_R, RB_OUTER_R, 48), mats.asphaltAve);
  asphaltRing.rotation.x = -Math.PI / 2;
  asphaltRing.position.y = 0.006;
  asphaltRing.receiveShadow = true;
  g.add(asphaltRing);

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.09), mats.lineWhite);
    d.position.set(Math.cos(a) * RB_RING_R, 0.015, Math.sin(a) * RB_RING_R);
    d.rotation.y = -a + Math.PI / 2;
    g.add(d);
  }

  for (let d = 0; d < 4; d++) {
    const isNS = d === DIR.N || d === DIR.S;
    const armLen = 3.0;
    const dist = HALF * 3 - armLen / 2;
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? ROAD_WIDTH + 0.54 : armLen, 0.07, isNS ? armLen : ROAD_WIDTH + 0.54),
      mats.sidewalk
    );
    base.position.set(DX[d] * dist, -0.04, DZ[d] * dist);
    g.add(base);
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? ROAD_WIDTH : armLen, 0.08, isNS ? armLen : ROAD_WIDTH),
      mats.asphaltAve
    );
    arm.position.set(DX[d] * dist, -0.036, DZ[d] * dist);
    arm.receiveShadow = true;
    g.add(arm);
    const line = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? 0.1 : 1.1, 0.022, isNS ? 1.1 : 0.1),
      mats.lineYellow
    );
    line.position.set(DX[d] * (HALF * 3 - 0.72), 0.015, DZ[d] * (HALF * 3 - 0.72));
    g.add(line);
  }

  const islandCurb = new THREE.Mesh(new THREE.CylinderGeometry(RB_INNER_R + 0.02, RB_INNER_R + 0.1, 0.28, 36), mats.concrete);
  islandCurb.position.y = 0.12;
  islandCurb.castShadow = true;
  g.add(islandCurb);

  const islandGrass = new THREE.Mesh(new THREE.CylinderGeometry(RB_INNER_R - 0.18, RB_INNER_R - 0.14, 0.32, 32), mats.park);
  islandGrass.position.y = 0.13;
  g.add(islandGrass);

  const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 0.24, 24), mats.concrete);
  basin.position.y = 0.36;
  g.add(basin);

  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.26, 20), mats.water);
  water.position.y = 0.37;
  g.add(water);

  const sculpture = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.1, 10, 24), mats.steelArch);
  sculpture.position.y = 0.96;
  sculpture.castShadow = true;
  g.add(sculpture);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bush = makeTree(false, mats);
      bush.scale.setScalar(0.68);
      bush.position.set(sx * 4.55, 0, sz * 4.55);
      g.add(bush);
      addStreetLamp(g, sx * 3.85, sz * 3.85, mats, lampBulbs);
    }
  }
  return g;
}

export function buildInterchangeMesh(rot, mats) {
  const g = new THREE.Group();
  const size = CELL * 3;
  const overIsNS = (rot || 0) % 2 === 0;

  const pad = new THREE.Mesh(new THREE.BoxGeometry(size - 0.04, 0.04, size - 0.04), mats.grassAlt);
  pad.position.y = -0.045;
  pad.receiveShadow = true;
  g.add(pad);

  const cornerPairs = [
    [DIR.N, DIR.E],
    [DIR.E, DIR.S],
    [DIR.S, DIR.W],
    [DIR.W, DIR.N],
  ];
  for (const [dFrom, dTo] of cornerPairs) {
    const p0 = new THREE.Vector3(DX[dFrom] * (HALF * 3), 0.02, DZ[dFrom] * (HALF * 3));
    const p3 = new THREE.Vector3(DX[dTo] * (HALF * 3), 0.02, DZ[dTo] * (HALF * 3));
    const p1 = new THREE.Vector3(p0.x - DX[dFrom] * 2.5, 0.02, p0.z - DZ[dFrom] * 2.5);
    const p2 = new THREE.Vector3(p3.x - DX[dTo] * 2.5, 0.02, p3.z - DZ[dTo] * 2.5);
    const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3);
    g.add(buildRibbonAlongCurve(curve, 1.92, 0.015, mats.concrete, 18));
    g.add(buildRibbonAlongCurve(curve, 1.65, 0.036, mats.asphaltHwy, 18));
  }

  const lowLen = size + 0.06;
  const lowBase = new THREE.Mesh(
    new THREE.BoxGeometry(overIsNS ? lowLen : ROAD_WIDTH + 0.52, 0.07, overIsNS ? ROAD_WIDTH + 0.52 : lowLen),
    mats.concrete
  );
  lowBase.position.y = -0.035;
  g.add(lowBase);
  const lowDeck = new THREE.Mesh(
    new THREE.BoxGeometry(overIsNS ? lowLen : ROAD_WIDTH + 0.2, 0.08, overIsNS ? ROAD_WIDTH + 0.2 : lowLen),
    mats.asphaltHwy
  );
  lowDeck.position.y = -0.025;
  g.add(lowDeck);
  const lowYellow = new THREE.Mesh(
    new THREE.BoxGeometry(overIsNS ? lowLen - 0.3 : 0.14, 0.02, overIsNS ? 0.14 : lowLen - 0.3),
    mats.lineYellow
  );
  lowYellow.position.y = 0.02;
  g.add(lowYellow);

  // Overhead green highway gantry sign for instant Cities: Skylines realism!
  const gantryX = overIsNS ? 3.5 : 0;
  const gantryZ = overIsNS ? 0 : 3.5;
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(overIsNS ? 0.14 : 2.3, 0.62, overIsNS ? 2.3 : 0.14), mats.signGreen);
  signBoard.position.set(gantryX, 1.85, gantryZ);
  g.add(signBoard);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.9, 6), mats.steel);
    leg.position.set(overIsNS ? gantryX : s * 1.5, 0.95, overIsNS ? s * 1.5 : gantryZ);
    g.add(leg);
  }

  const steps = 24;
  const overPts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const coord = (t * 2 - 1) * (HALF * 3);
    const u = Math.min(1, Math.abs(coord) / (HALF * 3));
    const c = Math.cos(u * Math.PI * 0.5);
    const y = (ELEV_Y - ROAD_Y) * c * c;
    overPts.push(new THREE.Vector3(overIsNS ? 0 : coord, y, overIsNS ? coord : 0));
  }
  const overCurve = new THREE.CatmullRomCurve3(overPts);
  g.add(buildRibbonAlongCurve(overCurve, ROAD_WIDTH + 0.68, -0.02, mats.concrete, 28, 0.3));
  g.add(buildRibbonAlongCurve(overCurve, ROAD_WIDTH + 0.2, 0.036, mats.asphaltHwy, 28, 0.04));
  g.add(buildRibbonAlongCurve(overCurve, 0.15, 0.056, mats.lineYellow, 28, 0.02));

  for (const s of [-1, 1]) {
    const sidePts = overPts.map((p) =>
      new THREE.Vector3(
        p.x + (overIsNS ? s * ((ROAD_WIDTH + 0.55) / 2) : 0),
        p.y + 0.2,
        p.z + (overIsNS ? 0 : s * ((ROAD_WIDTH + 0.55) / 2))
      )
    );
    g.add(buildRibbonAlongCurve(new THREE.CatmullRomCurve3(sidePts), 0.16, 0, mats.concreteDark, 24, 0.36));
  }

  for (const s of [-1, 1]) {
    for (const along of [-2.4, 2.4]) {
      const px = overIsNS ? s * 1.35 : along;
      const pz = overIsNS ? along : s * 1.35;
      const u = Math.min(1, Math.abs(along) / (HALF * 3));
      const h = (ELEV_Y - ROAD_Y) * Math.pow(Math.cos(u * Math.PI * 0.5), 2);
      if (h > 0.4) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, h, 8), mats.concreteDark);
        pier.position.set(px, h / 2 - 0.1, pz);
        pier.castShadow = true;
        g.add(pier);
      }
    }
  }
  return g;
}

function buildRibbonAlongCurve(curve, width, yOffset, mat, segments = 20, thickness = 0) {
  const pts = curve.getPoints(segments);
  const hw = width / 2;
  const positions = [];
  const indices = [];

  if (thickness <= 0) {
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const tan = curve.getTangent(i / segments);
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      positions.push(
        p.x - right.x * hw, p.y + yOffset, p.z - right.z * hw,
        p.x + right.x * hw, p.y + yOffset, p.z + right.z * hw
      );
      if (i < pts.length - 1) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    return m;
  }

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const tan = curve.getTangent(i / segments);
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const topY = p.y + yOffset;
    const botY = topY - thickness;
    positions.push(
      p.x - right.x * hw, topY, p.z - right.z * hw,
      p.x + right.x * hw, topY, p.z + right.z * hw,
      p.x - right.x * hw, botY, p.z - right.z * hw,
      p.x + right.x * hw, botY, p.z + right.z * hw
    );
    if (i < pts.length - 1) {
      const a = i * 4;
      const b = a + 4;
      indices.push(a + 0, a + 1, b + 0, a + 1, b + 1, b + 0);
      indices.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
      indices.push(a + 0, b + 0, a + 2, a + 2, b + 0, b + 2);
      indices.push(a + 1, a + 3, b + 1, a + 3, b + 3, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function buildTrafficSignal(mats) {
  const g = new THREE.Group();
  const lights = { ns: [], ew: [] };

  const corners = [
    { x: 1.58, z: -1.58, axis: 'ns' },
    { x: 1.58, z: 1.58, axis: 'ew' },
  ];
  for (const pc of corners) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.05, 6), mats.signalHousing);
    post.position.set(pc.x, 1.02, pc.z);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.66, 0.26), mats.signalHousing);
    head.position.set(pc.x, 2.15, pc.z);
    const redMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const ambMat = new THREE.MeshBasicMaterial({ color: 0x451a03 });
    const grnMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const rLamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), redMat);
    rLamp.position.set(pc.x, 2.34, pc.z);
    const aLamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), ambMat);
    aLamp.position.set(pc.x, 2.15, pc.z);
    const gLamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), grnMat);
    gLamp.position.set(pc.x, 1.96, pc.z);
    g.add(post, head, rLamp, aLamp, gLamp);
    lights[pc.axis].push({ redMat, ambMat, grnMat });
  }

  const nsCapMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const ewCapMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const nsCap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.16), nsCapMat);
  nsCap.position.set(0, 2.45, 1.55);
  const ewCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.45), ewCapMat);
  ewCap.position.set(1.55, 2.45, 0);
  g.add(nsCap, ewCap);

  lights.nsCap = nsCapMat;
  lights.ewCap = ewCapMat;
  g.userData.lights = lights;
  return g;
}

// Detailed realistic fleet: Sedan, SUV, Yellow Taxi, Van, City Bus, Semi-Truck, Ambulance!
export function createVehicleMesh(type, mats) {
  const g = new THREE.Group();
  const palette = CAR_PALETTES[type] || CAR_PALETTES.sedan;
  const colorHex = palette[Math.floor(Math.random() * palette.length)];
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.34, metalness: 0.25 });
  const brakeMat = new THREE.MeshBasicMaterial({ color: 0x5c1111 });

  let len = 1.22;
  let wid = 0.62;
  let bodyH = 0.28;
  let cabH = 0.24;
  let cabLen = 0.62;
  let cabZ = -0.06;

  if (type === 'suv') {
    len = 1.3; wid = 0.68; bodyH = 0.34; cabH = 0.28; cabLen = 0.84;
  } else if (type === 'van') {
    len = 1.44; wid = 0.66; bodyH = 0.46; cabH = 0.26; cabLen = 1.18;
  } else if (type === 'bus') {
    len = 2.15; wid = 0.72; bodyH = 0.56; cabH = 0.3; cabLen = 1.98; cabZ = 0;
  } else if (type === 'truck') {
    // Semi-truck tractor + white cargo trailer!
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.5, 0.58), bodyMat);
    cab.position.set(0, 0.39, 0.72);
    cab.castShadow = true;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.34), mats.darkGlass);
    glass.position.set(0, 0.54, 0.82);
    const trailer = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.68, 1.56), mats.wallCream);
    trailer.position.set(0, 0.48, -0.35);
    trailer.castShadow = true;
    g.add(cab, glass, trailer);
    for (const sx of [-1, 1]) {
      for (const sz of [-0.85, -0.35, 0.75]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 8), mats.tire);
        w.rotation.z = Math.PI / 2;
        w.position.set(sx * 0.36, 0.13, sz);
        g.add(w);
      }
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.04), mats.headlight);
      hl.position.set(sx * 0.22, 0.28, 1.02);
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.04), brakeMat);
      bl.position.set(sx * 0.24, 0.26, -1.14);
      g.add(hl, bl);
    }
    g.userData.brakeMat = brakeMat;
    return g;
  } else if (type === 'ambulance') {
    len = 1.55; wid = 0.68; bodyH = 0.52; cabH = 0.22; cabLen = 1.32;
  }

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(wid, bodyH, len), bodyMat);
  chassis.position.y = 0.14 + bodyH / 2;
  chassis.castShadow = true;
  g.add(chassis);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(wid - 0.07, cabH, cabLen),
    type === 'van' || type === 'bus' || type === 'ambulance' ? mats.wallCream : mats.darkGlass
  );
  cabin.position.set(0, 0.14 + bodyH + cabH / 2 - 0.02, cabZ);
  cabin.castShadow = true;
  g.add(cabin);

  if (type === 'taxi') {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.16), mats.lineYellow);
    sign.position.set(0, 0.72, -0.05);
    g.add(sign);
  }
  if (type === 'ambulance') {
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.16), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
    barR.position.set(-0.14, 0.92, 0.22);
    const barB = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.16), new THREE.MeshBasicMaterial({ color: 0x2563eb }));
    barB.position.set(0.14, 0.92, 0.22);
    g.add(barR, barB);
    g.userData.siren = { r: barR.material, b: barB.material };
  }

  const wheelGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.1, 8);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeo, mats.tire);
      wheel.position.set(sx * (wid / 2 + 0.01), 0.13, sz * (len * 0.32));
      g.add(wheel);
    }
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.04), mats.headlight);
    hl.position.set(sx * (wid * 0.3), 0.28, len / 2 + 0.01);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.04), brakeMat);
    bl.position.set(sx * (wid * 0.3), 0.28, -len / 2 - 0.01);
    g.add(hl, bl);
  }

  g.userData.brakeMat = brakeMat;
  return g;
}

// Cities: Skylines Traffic Heatmap overlay planes
export function buildHeatmapGroup(world) {
  const group = new THREE.Group();
  const tiles = new Map(); // cellKey -> MeshBasicMaterial

  const makeTile = (key, x, y, z, size) => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    group.add(m);
    tiles.set(key, mat);
  };

  for (let gz = 0; gz < world.height; gz++) {
    for (let gx = 0; gx < world.width; gx++) {
      const c = world.get(gx, gz);
      const pos = gridToWorld(gx, gz, world.width, world.height);
      if (c.ground && !c.building && !c.prefabId) {
        makeTile(`g:${gx},${gz}`, pos.x, ROAD_Y + 0.12, pos.z, CELL - 0.25);
      }
      if (c.elevated) {
        makeTile(`e:${gx},${gz}`, pos.x, ELEV_Y + 0.15, pos.z, CELL - 0.25);
      }
    }
  }
  for (const pf of world.prefabs.values()) {
    const pos = gridToWorld(pf.cx, pf.cz, world.width, world.height);
    makeTile(`pf:${pf.id}`, pos.x, ROAD_Y + 0.22, pos.z, CELL * 3 - 0.5);
  }

  group.visible = false;
  group.userData.tiles = tiles;
  return group;
}
