import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  CELL,
  GROUND_Y,
  ROAD_Y,
  ELEV_Y,
  TIME_PRESETS,
  gridToWorld,
  worldToGrid,
  inBounds,
} from './constants.js';
import {
  createMaterials,
  buildSkyDome,
  buildAtmosphereGroup,
  buildTerrainGroup,
  buildDecorGroup,
  buildBuildingsGroup,
  buildRoadsGroup,
  buildHeatmapGroup,
} from './meshes.js';

export class GameEngine {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xe6ad8a, 68, 195);

    this.camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.5,
      360
    );
    this.camera.position.set(-16, 36, 40);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    container.appendChild(this.renderer.domElement);

    // Dynamic lighting rig (controlled by Day / Golden / Night presets)
    this.hemi = new THREE.HemisphereLight(0xf4f9ff, 0x6e8c5b, 0.92);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff3dc, 1.48);
    this.sun.position.set(38, 56, 28);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 175;
    const sBound = 54;
    this.sun.shadow.camera.left = -sBound;
    this.sun.shadow.camera.right = sBound;
    this.sun.shadow.camera.top = sBound;
    this.sun.shadow.camera.bottom = -sBound;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun);

    this.rim = new THREE.DirectionalLight(0x99ccff, 0.36);
    this.rim.position.set(-34, 20, -28);
    this.scene.add(this.rim);

    // Horizon ocean base
    const seaGeo = new THREE.PlaneGeometry(520, 520);
    seaGeo.rotateX(-Math.PI / 2);
    this.seaMat = new THREE.MeshBasicMaterial({ color: 0xb6cde0 });
    const sea = new THREE.Mesh(seaGeo, this.seaMat);
    sea.position.y = -2.95;
    this.scene.add(sea);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minPolarAngle = 0.18;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 110;
    this.controls.mouseButtons = {
      LEFT: null,
      MIDDLE: THREE.MOUSE.ROTATE,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    this.renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

    this.mats = createMaterials();
    this.skyDome = buildSkyDome();
    this.scene.add(this.skyDome);
    this.atmosphere = buildAtmosphereGroup(this.mats);
    this.clouds = this.atmosphere.userData.clouds || [];
    this.scene.add(this.atmosphere);

    this.terrainGroup = null;
    this.decorGroup = null;
    this.buildingsGroup = null;
    this.roadsGroup = null;
    this.heatmapGroup = null;
    this.waterMeshes = [];
    this.boats = [];
    this.beacons = [];
    this.cranes = [];
    this.signalMeshes = new Map();
    this.heatTiles = new Map();
    this.showHeatmap = false;
    this.timeMode = 'golden';

    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -GROUND_Y);
    this.pointerNdc = new THREE.Vector2();

    this.previewGroup = new THREE.Group();
    this.scene.add(this.previewGroup);
    this.buildPreviewVisuals();

    this.particles = [];
    this.particleGeo = new THREE.SphereGeometry(0.18, 6, 6);
    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);

    this.onResize = () => {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', this.onResize);
    this.setTimeOfDay('golden');
  }

  setTimeOfDay(mode) {
    const p = TIME_PRESETS[mode] || TIME_PRESETS.golden;
    this.timeMode = mode;
    this.skyDome.material.uniforms.topColor.value.setHex(p.skyTop);
    this.skyDome.material.uniforms.bottomColor.value.setHex(p.skyHorizon);
    this.scene.fog.color.setHex(p.fogColor);
    this.scene.fog.near = p.fogNear;
    this.scene.fog.far = p.fogFar;
    this.seaMat.color.setHex(p.fogColor);

    this.hemi.color.setHex(p.hemiSky);
    this.hemi.groundColor.setHex(p.hemiGround);
    this.hemi.intensity = p.hemiInt;

    this.sun.color.setHex(p.sunColor);
    this.sun.intensity = p.sunInt;
    this.sun.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);

    this.rim.color.setHex(p.rimColor);
    this.rim.intensity = p.rimInt;
    this.renderer.toneMappingExposure = p.exposure;

    this.mats.skyscraperA.emissiveIntensity = p.windowEmissive;
    this.mats.skyscraperB.emissiveIntensity = p.windowEmissive;
    this.mats.office.emissiveIntensity = p.windowEmissive * 0.85;
    this.mats.apt.emissiveIntensity = p.windowEmissive * 0.9;
    this.mats.aptBrick.emissiveIntensity = p.windowEmissive * 0.9;
    this.mats.lampBulb.emissiveIntensity = p.lampOn ? 1.45 : 0.15;
    this.mats.headlight.emissiveIntensity = p.headlightInt;
    this.mats.water.color.setHex(p.waterColor);
    this.mats.horizonCity.color.setHex(mode === 'night' ? 0x1e2c45 : mode === 'golden' ? 0x7a768a : 0x8ea4b8);
    this.mats.cloud.opacity = mode === 'night' ? 0.25 : 0.86;
  }

  setHeatmap(enabled) {
    this.showHeatmap = enabled;
    if (this.heatmapGroup) this.heatmapGroup.visible = enabled;
  }

  buildPreviewVisuals() {
    this.ghostMatOk = new THREE.MeshBasicMaterial({ color: 0x0d9488, transparent: true, opacity: 0.44, depthWrite: false });
    this.ghostMatBad = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.44, depthWrite: false });
    this.ghostMatDel = new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.5, depthWrite: false });

    this.singleCursor = new THREE.Mesh(new THREE.BoxGeometry(CELL - 0.14, 0.24, CELL - 0.14), this.ghostMatOk);
    this.singleCursor.visible = false;
    this.previewGroup.add(this.singleCursor);

    this.prefabCursor = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.BoxGeometry(CELL * 3 - 0.22, 0.24, CELL * 3 - 0.22), this.ghostMatOk);
    this.prefabCursor.add(pad);
    this.prefabCursorPad = pad;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.28, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.22;
    this.prefabCursor.add(ring);
    this.prefabCursorRing = ring;

    const barEW = new THREE.Mesh(new THREE.BoxGeometry(CELL * 2.9, 0.18, 2.2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 }));
    barEW.position.y = 0.24;
    const barNS = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, CELL * 2.9), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 }));
    barNS.position.y = 0.24;
    this.prefabCursor.add(barEW, barNS);
    this.prefabBarEW = barEW;
    this.prefabBarNS = barNS;
    this.prefabCursor.visible = false;
    this.previewGroup.add(this.prefabCursor);

    this.dragPathGroup = new THREE.Group();
    this.previewGroup.add(this.dragPathGroup);
  }

  setViewToolMode(isViewMode) {
    this.controls.mouseButtons.LEFT = isViewMode ? THREE.MOUSE.ROTATE : null;
  }

  loadWorld(world) {
    if (this.terrainGroup) this.scene.remove(this.terrainGroup);
    if (this.decorGroup) this.scene.remove(this.decorGroup);
    if (this.buildingsGroup) this.scene.remove(this.buildingsGroup);
    if (this.roadsGroup) this.scene.remove(this.roadsGroup);
    if (this.heatmapGroup) this.scene.remove(this.heatmapGroup);

    this.terrainGroup = buildTerrainGroup(world, this.mats);
    this.waterMeshes = this.terrainGroup.userData.waterMeshes || [];
    this.boats = this.terrainGroup.userData.boats || [];
    this.scene.add(this.terrainGroup);

    this.buildingsGroup = buildBuildingsGroup(world, this.mats);
    this.beacons = this.buildingsGroup.userData.beacons || [];
    this.cranes = this.buildingsGroup.userData.cranes || [];
    this.scene.add(this.buildingsGroup);

    this.roadsGroup = buildRoadsGroup(world, this.mats);
    this.signalMeshes = this.roadsGroup.userData.signalMeshes || new Map();
    this.scene.add(this.roadsGroup);

    this.heatmapGroup = buildHeatmapGroup(world);
    this.heatTiles = this.heatmapGroup.userData.tiles || new Map();
    this.heatmapGroup.visible = this.showHeatmap;
    this.scene.add(this.heatmapGroup);

    this.decorGroup = buildDecorGroup(world, this.mats);
    this.scene.add(this.decorGroup);

    if (world.level.defaultTime) this.setTimeOfDay(world.level.defaultTime);
    this.resetCamera(world.level);
  }

  rebuildRoads(world) {
    if (this.roadsGroup) this.scene.remove(this.roadsGroup);
    if (this.decorGroup) this.scene.remove(this.decorGroup);
    if (this.heatmapGroup) this.scene.remove(this.heatmapGroup);

    this.roadsGroup = buildRoadsGroup(world, this.mats);
    this.signalMeshes = this.roadsGroup.userData.signalMeshes || new Map();
    this.scene.add(this.roadsGroup);

    this.heatmapGroup = buildHeatmapGroup(world);
    this.heatTiles = this.heatmapGroup.userData.tiles || new Map();
    this.heatmapGroup.visible = this.showHeatmap;
    this.scene.add(this.heatmapGroup);

    this.decorGroup = buildDecorGroup(world, this.mats);
    this.scene.add(this.decorGroup);
  }

  resetCamera(level) {
    const camCfg = level?.camera || { pos: [-16, 36, 40], target: [0, 0, 1.5] };
    this.camera.position.set(camCfg.pos[0], camCfg.pos[1], camCfg.pos[2]);
    this.controls.target.set(camCfg.target[0], camCfg.target[1], camCfg.target[2]);
    this.controls.update();
  }

  screenToGrid(clientX, clientY, world) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hit)) return null;
    const { gx, gz } = worldToGrid(hit.x, hit.z, world.width, world.height);
    if (!inBounds(gx, gz, world.width, world.height)) return null;
    return { gx, gz, worldPos: hit };
  }

  updatePreview(hoverCell, tool, world, rot = 0, dragCells = []) {
    this.singleCursor.visible = false;
    this.prefabCursor.visible = false;
    while (this.dragPathGroup.children.length > 0) this.dragPathGroup.remove(this.dragPathGroup.children[0]);
    if (!hoverCell || tool === 'view') return;

    if (dragCells.length > 0 && ['road', 'avenue', 'highway', 'bridge', 'delete'].includes(tool)) {
      const mat = tool === 'delete' ? this.ghostMatDel : this.ghostMatOk;
      const y = tool === 'bridge' ? ELEV_Y + 0.16 : ROAD_Y + 0.16;
      for (const pt of dragCells) {
        const wp = gridToWorld(pt.gx, pt.gz, world.width, world.height);
        const m = new THREE.Mesh(new THREE.BoxGeometry(CELL - 0.3, 0.18, CELL - 0.3), mat);
        m.position.set(wp.x, y, wp.z);
        this.dragPathGroup.add(m);
      }
      return;
    }

    const wp = gridToWorld(hoverCell.gx, hoverCell.gz, world.width, world.height);
    if (tool === 'roundabout' || tool === 'interchange') {
      const check = world.canPlacePrefab(tool, hoverCell.gx, hoverCell.gz);
      this.prefabCursor.visible = true;
      this.prefabCursor.position.set(wp.x, ROAD_Y + 0.16, wp.z);
      this.prefabCursorPad.material = check.ok ? this.ghostMatOk : this.ghostMatBad;
      this.prefabCursorRing.visible = tool === 'roundabout';
      const isIC = tool === 'interchange';
      this.prefabBarEW.visible = isIC;
      this.prefabBarNS.visible = isIC;
      if (isIC) {
        const overIsNS = rot % 2 === 0;
        this.prefabBarNS.position.y = overIsNS ? 0.9 : 0.22;
        this.prefabBarEW.position.y = overIsNS ? 0.22 : 0.9;
      }
      return;
    }

    this.singleCursor.visible = true;
    this.singleCursor.position.set(wp.x, tool === 'bridge' ? ELEV_Y + 0.12 : ROAD_Y + 0.12, wp.z);
    if (tool === 'delete') this.singleCursor.material = this.ghostMatDel;
    else if (tool === 'signal') {
      const c = world.get(hoverCell.gx, hoverCell.gz);
      const mask = c ? world.getGroundDirMask(c.gx, c.gz) : 0;
      const deg = ((mask & 1) !== 0) + ((mask & 2) !== 0) + ((mask & 4) !== 0) + ((mask & 8) !== 0);
      this.singleCursor.material = c && c.ground && !c.prefabId && deg >= 3 ? this.ghostMatOk : this.ghostMatBad;
    } else this.singleCursor.material = this.ghostMatOk;
  }

  spawnBurst(wx, wy, wz, colorHex = 0xe2e8f0, count = 8) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(wx, wy, wz);
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 1.4 + Math.random() * 2.4;
      this.particleGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 1.8 + Math.random() * 2.8,
        vz: Math.sin(ang) * spd,
        life: 0.42 + Math.random() * 0.22,
        age: 0,
      });
    }
  }

  updateVisuals(time, dt, world, sim) {
    // Drifting clouds
    for (const c of this.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 130) c.position.x = -130;
    }

    // River ripples & boats
    for (const wm of this.waterMeshes) {
      wm.position.y = wm.userData.baseY + Math.sin(time * 1.8 + wm.userData.phase) * 0.04;
    }
    for (const boat of this.boats) {
      boat.position.z = boat.userData.baseZ + Math.sin(time * 0.35 + boat.userData.phase) * 1.1;
      boat.rotation.z = Math.sin(time * 1.8 + boat.userData.phase) * 0.04;
    }

    // Skyscraper beacons & port gantry crane sway
    for (const b of this.beacons) {
      b.visible = Math.sin(time * 3.0 + b.userData.phase) > 0.2;
    }
    for (const cr of this.cranes) {
      cr.rotation.y = Math.sin(time * 0.45 + cr.userData.phase) * 0.28;
    }

    // Traffic Lights
    for (const [key, lights] of this.signalMeshes.entries()) {
      const st = sim.signalStates.get(key) || 'NS';
      const nsColor = st === 'NS' ? 0x22c55e : st === 'NS_A' ? 0xf59e0b : 0xef4444;
      const ewColor = st === 'EW' ? 0x22c55e : st === 'EW_A' ? 0xf59e0b : 0xef4444;
      lights.nsCap.color.setHex(nsColor);
      lights.ewCap.color.setHex(ewColor);
      for (const l of lights.ns) {
        l.redMat.color.setHex(nsColor === 0xef4444 ? 0xef4444 : 0x3b1212);
        l.ambMat.color.setHex(nsColor === 0xf59e0b ? 0xf59e0b : 0x3b2606);
        l.grnMat.color.setHex(nsColor === 0x22c55e ? 0x22c55e : 0x0b361a);
      }
      for (const l of lights.ew) {
        l.redMat.color.setHex(ewColor === 0xef4444 ? 0xef4444 : 0x3b1212);
        l.ambMat.color.setHex(ewColor === 0xf59e0b ? 0xf59e0b : 0x3b2606);
        l.grnMat.color.setHex(ewColor === 0x22c55e ? 0x22c55e : 0x0b361a);
      }
    }

    // Cities: Skylines Traffic Heatmap coloring (Emerald -> Amber -> Crimson)
    if (this.showHeatmap) {
      for (const [key, mat] of this.heatTiles.entries()) {
        const heat = sim.cellHeat.get(key);
        if (heat === undefined) {
          mat.color.setHex(0x10b981);
          mat.opacity = 0.24;
        } else if (heat < 0.35) {
          mat.color.setHex(0x10b981);
          mat.opacity = 0.42;
        } else if (heat < 0.68) {
          mat.color.setHex(0xf59e0b);
          mat.opacity = 0.56;
        } else {
          mat.color.setHex(0xef4444);
          mat.opacity = 0.68;
        }
      }
    }

    // Particles
    const alive = [];
    for (const p of this.particles) {
      p.age += dt;
      if (p.age >= p.life) {
        this.particleGroup.remove(p.mesh);
        p.mesh.material.dispose();
        continue;
      }
      p.vy -= 9.0 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const k = 1 - p.age / p.life;
      p.mesh.scale.setScalar(k);
      p.mesh.material.opacity = k * 0.85;
      alive.push(p);
    }
    this.particles = alive;
    this.controls.update();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
