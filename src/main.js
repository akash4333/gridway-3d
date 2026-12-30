import * as THREE from 'three';
import { ROAD_Y, ELEV_Y, TIME_PRESETS, gridToWorld } from './constants.js';
import { LEVELS } from './levels.js';
import { WorldState } from './world.js';
import { GameEngine } from './engine.js';
import { TrafficSimulator } from './traffic.js';
import { sound } from './audio.js';

const STORAGE_KEY = 'gridway_3d_city_v2';
const TIME_ORDER = ['day', 'golden', 'night'];

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveProgress(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function computeDragLine(start, end, horizontalFirst = true) {
  const pts = [];
  const seen = new Set();
  const push = (gx, gz) => {
    const k = `${gx},${gz}`;
    if (seen.has(k)) return;
    seen.add(k);
    pts.push({ gx, gz });
  };
  if (horizontalFirst) {
    const sx = Math.sign(end.gx - start.gx) || 1;
    for (let x = start.gx; x !== end.gx; x += sx) push(x, start.gz);
    push(end.gx, start.gz);
    const sz = Math.sign(end.gz - start.gz) || 1;
    for (let z = start.gz; z !== end.gz; z += sz) push(end.gx, z);
    push(end.gx, end.gz);
  } else {
    const sz = Math.sign(end.gz - start.gz) || 1;
    for (let z = start.gz; z !== end.gz; z += sz) push(start.gx, z);
    push(start.gx, end.gz);
    const sx = Math.sign(end.gx - start.gx) || 1;
    for (let x = start.gx; x !== end.gx; x += sx) push(x, end.gz);
    push(end.gx, end.gz);
  }
  return pts;
}

if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
  }
}

class GridwayApp {
  constructor() {
    this.progress = loadProgress();
    this.currentLevelIndex = 0;
    this.tool = 'road';
    this.interchangeRot = 0;
    this.paused = false;
    this.speedMult = 1;
    this.toastTimer = null;

    this.hoverCell = null;
    this.dragging = false;
    this.dragStart = null;
    this.dragCells = [];
    this.dragHorizFirst = true;
    this.rightDownPos = null;
    this.shiftPanning = false;
    this.lastPanPos = null;
    this.keysHeld = new Set();

    // DOM refs
    this.canvasHost = document.getElementById('canvas-container');
    this.toastBar = document.getElementById('toast-bar');
    this.hudLevelBadge = document.getElementById('hud-level-badge');
    this.hudLevelName = document.getElementById('hud-level-name');
    this.hudFlow = document.getElementById('hud-flow');
    this.hudTargetFlow = document.getElementById('hud-target-flow');
    this.hudHoldFill = document.getElementById('hud-hold-fill');
    this.hudBudget = document.getElementById('hud-budget');
    this.hudCars = document.getElementById('hud-cars');
    this.hudTrips = document.getElementById('hud-trips');
    this.hudTipText = document.getElementById('hud-tip-text');
    this.hudAlert = document.getElementById('hud-alert');
    this.hudAlertText = document.getElementById('hud-alert-text');
    this.btnHeatmap = document.getElementById('btn-heatmap');
    this.btnTime = document.getElementById('btn-time');
    this.btnPause = document.getElementById('btn-pause');
    this.iconPause = document.getElementById('icon-pause');
    this.iconPlay = document.getElementById('icon-play');
    this.btnSpeed = document.getElementById('btn-speed');
    this.btnUndo = document.getElementById('btn-undo');
    this.btnAudio = document.getElementById('btn-audio');
    this.iconSoundOn = document.getElementById('icon-sound-on');
    this.iconSoundOff = document.getElementById('icon-sound-off');
    this.btnRotate = document.getElementById('btn-rotate');
    this.rotateLabel = document.getElementById('rotate-label');

    this.dialogTitle = document.getElementById('dialog-title');
    this.dialogLevels = document.getElementById('dialog-levels');
    this.levelsGrid = document.getElementById('levels-grid');
    this.dialogWin = document.getElementById('dialog-win');
    this.dialogLose = document.getElementById('dialog-lose');
    this.dialogHelp = document.getElementById('dialog-help');

    // Init 3D Engine with live Scenario 1 city
    this.engine = new GameEngine(this.canvasHost);
    this.world = new WorldState(LEVELS[0]);
    this.engine.loadWorld(this.world);
    this.sim = new TrafficSimulator(this.world, this.engine.scene, this.engine.mats, {
      onWin: (stats) => this.handleWin(stats),
      onLose: () => this.handleLose(),
    });

    this.syncTimeBtn();
    this.bindUI();
    this.bindPointer();
    this.bindKeyboard();
    this.syncHUD();
    this.renderLevelsGrid();
    this.dialogTitle.showModal();

    this.lastTs = performance.now();
    this.elapsed = 0;
    this.hudTick = 0;
    requestAnimationFrame((ts) => this.loop(ts));
  }

  loadLevel(index) {
    this.currentLevelIndex = (index + LEVELS.length) % LEVELS.length;
    const lvl = LEVELS[this.currentLevelIndex];
    this.world = new WorldState(lvl);
    this.engine.loadWorld(this.world);
    this.sim.reset(this.world);
    this.paused = false;
    this.dragCells = [];
    this.dragging = false;
    this.syncPauseBtn();
    this.syncTimeBtn();
    this.syncHUD();
    this.renderLevelsGrid();
    this.showToast(`${lvl.tag}: ${lvl.name}`);
  }

  setTool(tool) {
    this.tool = tool;
    this.canvasHost.dataset.tool = tool;
    this.engine.setViewToolMode(tool === 'view');
    this.btnRotate.hidden = tool !== 'interchange';
    this.dragCells = [];
    this.dragging = false;
    for (const btn of document.querySelectorAll('.tool-btn[data-tool]')) {
      const active = btn.dataset.tool === tool;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    this.engine.updatePreview(this.hoverCell, this.tool, this.world, this.interchangeRot, []);
  }

  rotateInterchange() {
    this.interchangeRot = (this.interchangeRot + 1) % 2;
    this.rotateLabel.textContent = this.interchangeRot === 0 ? 'N-S Top' : 'E-W Top';
    this.engine.updatePreview(this.hoverCell, this.tool, this.world, this.interchangeRot, []);
    sound.toggleSignal();
  }

  toggleHeatmap() {
    const next = !this.engine.showHeatmap;
    this.engine.setHeatmap(next);
    this.btnHeatmap.setAttribute('aria-pressed', next ? 'true' : 'false');
    this.showToast(next ? 'Traffic Flow Heatmap ON (Green → Amber → Red)' : 'Traffic Flow Heatmap OFF');
  }

  cycleTimeOfDay() {
    const idx = TIME_ORDER.indexOf(this.engine.timeMode);
    const next = TIME_ORDER[(idx + 1) % TIME_ORDER.length];
    this.engine.setTimeOfDay(next);
    this.syncTimeBtn();
    this.showToast(`Lighting: ${TIME_PRESETS[next].label}`);
  }

  syncTimeBtn() {
    this.btnTime.textContent = TIME_PRESETS[this.engine.timeMode]?.label || 'Day';
  }

  showToast(msg) {
    this.toastBar.textContent = msg;
    this.toastBar.hidden = false;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toastBar.hidden = true; }, 2500);
  }

  syncPauseBtn() {
    this.btnPause.setAttribute('aria-pressed', this.paused ? 'true' : 'false');
    this.btnPause.setAttribute('aria-label', this.paused ? 'Resume simulation' : 'Pause simulation');
    this.iconPause.hidden = this.paused;
    this.iconPlay.hidden = !this.paused;
  }

  syncHUD() {
    const lvl = LEVELS[this.currentLevelIndex];
    this.hudLevelBadge.textContent = lvl.tag;
    this.hudLevelName.textContent = lvl.name;

    const flow = Math.round(this.sim.flowPct);
    this.hudFlow.textContent = `${flow}%`;
    this.hudFlow.classList.toggle('flow-good', flow >= lvl.targetFlow);
    this.hudFlow.classList.toggle('flow-warn', flow >= 50 && flow < lvl.targetFlow);
    this.hudFlow.classList.toggle('flow-bad', flow < 50);

    this.hudTargetFlow.textContent = `${lvl.targetFlow}%`;
    const holdPct = Math.min(100, (this.sim.holdTimer / Math.max(1, this.sim.holdSeconds)) * 100);
    this.hudHoldFill.style.width = `${holdPct.toFixed(1)}%`;

    if (this.sim.holdTimer > 0.2) {
      this.hudTipText.textContent = `Great flow! Hold ≥ ${lvl.targetFlow}% for ${Math.max(0, Math.ceil(this.sim.holdSeconds - this.sim.holdTimer))}s more!`;
    } else {
      this.hudTipText.textContent = lvl.tip;
    }

    this.hudBudget.textContent = `$${this.world.budget}`;
    this.hudBudget.classList.toggle('is-low', this.world.budget < 60);
    this.hudCars.textContent = String(this.sim.counts.cars);
    this.hudTrips.textContent = String(this.sim.tripsCompleted);
    this.btnUndo.disabled = this.world.undoStack.length === 0;

    if (this.sim.activeAlert) {
      this.hudAlertText.textContent = this.sim.activeAlert;
      this.hudAlert.hidden = false;
    } else {
      this.hudAlert.hidden = true;
    }
  }

  renderLevelsGrid() {
    this.levelsGrid.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'level-card' + (idx === this.currentLevelIndex ? ' is-current' : '');
      const stars = this.progress[lvl.id] || 0;
      const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      card.innerHTML = `
        <div class="level-card-top">
          <span class="level-card-num">${lvl.tag}</span>
          <span class="level-card-stars">${starStr}</span>
        </div>
        <div class="level-card-title">${lvl.name}</div>
        <div class="level-card-desc">${lvl.desc}</div>
        <div class="level-card-meta">Goal: ${lvl.targetFlow}% flow · $${lvl.budget}</div>
      `;
      card.addEventListener('click', () => {
        this.loadLevel(idx);
        if (this.dialogLevels.open) this.dialogLevels.close();
        if (this.dialogTitle.open) this.dialogTitle.close();
      });
      this.levelsGrid.appendChild(card);
    });
  }

  handleWin(stats) {
    const lvl = LEVELS[this.currentLevelIndex];
    const prev = this.progress[lvl.id] || 0;
    if (stats.stars > prev) {
      this.progress[lvl.id] = stats.stars;
      saveProgress(this.progress);
      this.renderLevelsGrid();
    }
    document.getElementById('win-subtitle').textContent = `${lvl.name} is moving smoothly at ${stats.flow}% flow!`;
    document.getElementById('win-flow').textContent = `${stats.flow}%`;
    document.getElementById('win-trips').textContent = String(stats.trips);
    document.getElementById('win-budget').textContent = `$${stats.budget}`;
    const starsRow = document.getElementById('win-stars');
    starsRow.innerHTML = '';
    for (let i = 1; i <= 3; i++) {
      const s = document.createElement('span');
      s.textContent = '★';
      s.className = i <= stats.stars ? 'star-earned' : 'star-empty';
      starsRow.appendChild(s);
    }
    document.getElementById('btn-next-level').textContent = this.currentLevelIndex < LEVELS.length - 1 ? 'Next Scenario' : 'Replay Scenario 1';
    this.dialogWin.showModal();
  }

  handleLose() {
    this.dialogLose.showModal();
  }

  bindUI() {
    for (const btn of document.querySelectorAll('.tool-btn[data-tool]')) {
      btn.addEventListener('click', () => { sound.ensure(); this.setTool(btn.dataset.tool); });
    }
    this.btnRotate.addEventListener('click', () => this.rotateInterchange());
    this.btnHeatmap.addEventListener('click', () => this.toggleHeatmap());
    this.btnTime.addEventListener('click', () => this.cycleTimeOfDay());

    document.getElementById('btn-levels').addEventListener('click', () => {
      this.renderLevelsGrid();
      this.dialogLevels.showModal();
    });
    this.btnPause.addEventListener('click', () => {
      this.paused = !this.paused;
      this.syncPauseBtn();
    });
    this.btnSpeed.addEventListener('click', () => {
      this.speedMult = this.speedMult === 1 ? 2 : 1;
      this.btnSpeed.textContent = `${this.speedMult}×`;
      this.btnSpeed.setAttribute('aria-pressed', this.speedMult === 2 ? 'true' : 'false');
    });
    this.btnUndo.addEventListener('click', () => {
      if (this.world.undo()) {
        this.engine.rebuildRoads(this.world);
        this.sim.rebuildGraph();
        this.syncHUD();
        sound.demolish();
        this.showToast('Undid last action');
      }
    });
    document.getElementById('btn-camera').addEventListener('click', () => {
      this.engine.resetCamera(LEVELS[this.currentLevelIndex]);
    });
    this.btnAudio.addEventListener('click', () => {
      const muted = sound.toggleMute();
      this.btnAudio.setAttribute('aria-pressed', muted ? 'true' : 'false');
      this.iconSoundOn.hidden = muted;
      this.iconSoundOff.hidden = !muted;
    });
    document.getElementById('btn-restart').addEventListener('click', () => this.loadLevel(this.currentLevelIndex));
    document.getElementById('btn-help').addEventListener('click', () => this.dialogHelp.showModal());

    document.getElementById('btn-play-start').addEventListener('click', () => {
      sound.ensure();
      this.dialogTitle.close();
      this.showToast(LEVELS[this.currentLevelIndex].tip);
    });
    document.getElementById('btn-open-levels-from-title').addEventListener('click', () => {
      sound.ensure();
      this.dialogTitle.close();
      this.renderLevelsGrid();
      this.dialogLevels.showModal();
    });

    document.getElementById('btn-next-level').addEventListener('click', () => {
      this.dialogWin.close();
      this.loadLevel(this.currentLevelIndex + 1);
    });
    document.getElementById('btn-replay-win').addEventListener('click', () => {
      this.dialogWin.close();
      this.loadLevel(this.currentLevelIndex);
    });
    document.getElementById('btn-levels-win').addEventListener('click', () => {
      this.dialogWin.close();
      this.dialogLevels.showModal();
    });
    document.getElementById('btn-retry-lose').addEventListener('click', () => {
      this.dialogLose.close();
      this.loadLevel(this.currentLevelIndex);
    });
    document.getElementById('btn-keep-editing').addEventListener('click', () => {
      this.dialogLose.close();
      this.sim.ignoreFail = true;
      this.sim.status = 'playing';
      this.paused = true;
      this.syncPauseBtn();
      this.showToast('Sandbox mode — redesign the grid then hit Play!');
    });
  }

  bindPointer() {
    const dom = this.engine.renderer.domElement;

    dom.addEventListener('pointerdown', (e) => {
      sound.ensure();
      if (e.button === 2) {
        this.rightDownPos = { x: e.clientX, y: e.clientY };
        return;
      }
      if (e.button !== 0) return;
      if (e.shiftKey) {
        this.shiftPanning = true;
        this.lastPanPos = { x: e.clientX, y: e.clientY };
        return;
      }
      if (this.tool === 'view') return;

      const cell = this.engine.screenToGrid(e.clientX, e.clientY, this.world);
      if (!cell) return;
      this.hoverCell = cell;

      if (this.tool === 'roundabout' || this.tool === 'interchange') {
        const res = this.world.placePrefab(this.tool, cell.gx, cell.gz, this.interchangeRot);
        if (res.ok) {
          this.engine.rebuildRoads(this.world);
          this.sim.rebuildGraph();
          const wp = gridToWorld(cell.gx, cell.gz, this.world.width, this.world.height);
          this.engine.spawnBurst(wp.x, ROAD_Y + 0.6, wp.z, 0x38bdf8, 16);
          sound.buildPrefab();
          this.showToast(`Built ${this.tool === 'roundabout' ? 'Roundabout' : '3D Interchange'} (-$${res.cost})`);
          this.syncHUD();
        } else if (!res.silent) {
          sound.error();
          this.showToast(res.reason);
        }
        return;
      }

      if (this.tool === 'signal') {
        const res = this.world.toggleSignal(cell.gx, cell.gz);
        if (res.ok) {
          this.engine.rebuildRoads(this.world);
          this.sim.rebuildGraph();
          sound.toggleSignal();
          this.showToast(res.removed ? 'Signal removed (+refund)' : 'Traffic signal installed');
          this.syncHUD();
        } else {
          sound.error();
          this.showToast(res.reason);
        }
        return;
      }

      this.dragging = true;
      this.dragStart = { gx: cell.gx, gz: cell.gz };
      this.dragCells = [{ gx: cell.gx, gz: cell.gz }];
      this.engine.updatePreview(this.hoverCell, this.tool, this.world, this.interchangeRot, this.dragCells);
    });

    dom.addEventListener('pointermove', (e) => {
      if (this.shiftPanning && this.lastPanPos) {
        const dx = e.clientX - this.lastPanPos.x;
        const dy = e.clientY - this.lastPanPos.y;
        this.lastPanPos = { x: e.clientX, y: e.clientY };
        this.panCameraByScreenDelta(dx, dy);
        return;
      }
      const cell = this.engine.screenToGrid(e.clientX, e.clientY, this.world);
      this.hoverCell = cell;
      if (this.dragging && this.dragStart && cell) {
        const adx = Math.abs(cell.gx - this.dragStart.gx);
        const adz = Math.abs(cell.gz - this.dragStart.gz);
        if (adx === 1 && adz === 0) this.dragHorizFirst = true;
        else if (adz === 1 && adx === 0) this.dragHorizFirst = false;
        this.dragCells = computeDragLine(this.dragStart, cell, this.dragHorizFirst);
      }
      this.engine.updatePreview(this.hoverCell, this.tool, this.world, this.interchangeRot, this.dragCells);
    });

    const commitDrag = () => {
      if (this.shiftPanning) { this.shiftPanning = false; this.lastPanPos = null; }
      if (!this.dragging) return;
      this.dragging = false;
      const list = this.dragCells.slice();
      this.dragCells = [];
      this.dragStart = null;
      if (list.length === 0) return;

      let changed = 0;
      let totalCost = 0;
      let totalRefund = 0;
      let lastErr = null;
      let recordedUndo = false;
      const ensureUndo = () => { if (!recordedUndo) { this.world.pushUndo(); recordedUndo = true; } };

      for (const pt of list) {
        let res;
        ensureUndo();
        if (this.tool === 'road') res = this.world.placeRoad(pt.gx, pt.gz, false);
        else if (this.tool === 'avenue') res = this.world.placeAvenue(pt.gx, pt.gz, false);
        else if (this.tool === 'highway') res = this.world.placeHighway(pt.gx, pt.gz, false);
        else if (this.tool === 'bridge') res = this.world.placeBridge(pt.gx, pt.gz, false, false);
        else if (this.tool === 'delete') res = this.world.deleteAt(pt.gx, pt.gz, false);

        if (res && res.ok) {
          changed++;
          totalCost += res.cost || 0;
          totalRefund += res.refund || 0;
          const wp = gridToWorld(pt.gx, pt.gz, this.world.width, this.world.height);
          this.engine.spawnBurst(wp.x, this.tool === 'bridge' ? ELEV_Y : ROAD_Y + 0.3, wp.z, this.tool === 'delete' ? 0xf87171 : 0xe2e8f0, 5);
        } else if (res && !res.silent) {
          lastErr = res.reason;
        }
      }

      if (changed > 0) {
        this.engine.rebuildRoads(this.world);
        this.sim.rebuildGraph();
        if (this.tool === 'delete') {
          sound.demolish();
          this.showToast(`Bulldozed ${changed} tile${changed > 1 ? 's' : ''} (+$${totalRefund})`);
        } else if (this.tool === 'bridge') {
          sound.buildBridge();
          if (totalCost > 0) this.showToast(`Built ${changed} bridge span${changed > 1 ? 's' : ''} (-$${totalCost})`);
        } else if (this.tool === 'highway' || this.tool === 'avenue') {
          sound.buildHighway();
        } else {
          sound.buildRoad();
        }
      } else {
        if (recordedUndo) this.world.undoStack.pop();
        if (lastErr) { sound.error(); this.showToast(lastErr); }
      }
      this.syncHUD();
      this.engine.updatePreview(this.hoverCell, this.tool, this.world, this.interchangeRot, []);
    };

    dom.addEventListener('pointerup', (e) => {
      if (e.button === 2 && this.rightDownPos) {
        const dist = Math.hypot(e.clientX - this.rightDownPos.x, e.clientY - this.rightDownPos.y);
        this.rightDownPos = null;
        if (dist < 6) {
          const cell = this.engine.screenToGrid(e.clientX, e.clientY, this.world);
          if (cell) {
            const res = this.world.deleteAt(cell.gx, cell.gz, true);
            if (res.ok) {
              this.engine.rebuildRoads(this.world);
              this.sim.rebuildGraph();
              const wp = gridToWorld(cell.gx, cell.gz, this.world.width, this.world.height);
              this.engine.spawnBurst(wp.x, ROAD_Y + 0.4, wp.z, 0xf87171, 9);
              sound.demolish();
              this.showToast(`Bulldozed ${res.kind} (+$${res.refund})`);
              this.syncHUD();
            }
          }
        }
        return;
      }
      commitDrag();
    });

    window.addEventListener('pointerup', commitDrag);
    dom.addEventListener('pointerleave', () => {
      this.hoverCell = null;
      if (!this.dragging) this.engine.updatePreview(null, this.tool, this.world, this.interchangeRot, []);
    });
  }

  panCameraByScreenDelta(dx, dy) {
    const cam = this.engine.camera;
    const ctrl = this.engine.controls;
    const panSpeed = cam.position.distanceTo(ctrl.target) * 0.0014;
    const forward = new THREE.Vector3();
    cam.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    cam.position.addScaledVector(right, -dx * panSpeed);
    cam.position.addScaledVector(forward, dy * panSpeed);
    ctrl.target.addScaledVector(right, -dx * panSpeed);
    ctrl.target.addScaledVector(forward, dy * panSpeed);
  }

  bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (document.querySelector('dialog[open]')) return;
      const k = e.key.toLowerCase();
      this.keysHeld.add(k);

      if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); this.btnUndo.click(); return; }
      if (k === '1') this.setTool('road');
      else if (k === '2') this.setTool('avenue');
      else if (k === '3') this.setTool('highway');
      else if (k === '4') this.setTool('bridge');
      else if (k === '5') this.setTool('roundabout');
      else if (k === '6') this.setTool('interchange');
      else if (k === '7') this.setTool('signal');
      else if (k === 'x' || k === 'backspace' || k === 'delete') this.setTool('delete');
      else if (k === 'v') this.setTool('view');
      else if (k === 'h') this.toggleHeatmap();
      else if (k === 't') this.cycleTimeOfDay();
      else if (k === 'r' && this.tool === 'interchange') this.rotateInterchange();
      else if (k === ' ') { e.preventDefault(); this.paused = !this.paused; this.syncPauseBtn(); }
      else if (k === 'f') this.btnSpeed.click();
      else if (k === 'z') this.btnUndo.click();
      else if (k === 'c') this.engine.resetCamera(LEVELS[this.currentLevelIndex]);
      else if (k === 'l') { this.renderLevelsGrid(); this.dialogLevels.showModal(); }
    });
    window.addEventListener('keyup', (e) => this.keysHeld.delete(e.key.toLowerCase()));
  }

  applyKeyboardPan(dt) {
    let px = 0;
    let py = 0;
    if (this.keysHeld.has('arrowleft') || this.keysHeld.has('a')) px += 1;
    if (this.keysHeld.has('arrowright') || this.keysHeld.has('d')) px -= 1;
    if (this.keysHeld.has('arrowup') || this.keysHeld.has('w')) py += 1;
    if (this.keysHeld.has('arrowdown') || this.keysHeld.has('s')) py -= 1;
    if (px !== 0 || py !== 0) this.panCameraByScreenDelta(px * 480 * dt, py * 480 * dt);
  }

  loop(ts) {
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    this.elapsed += dt;
    this.applyKeyboardPan(dt);
    this.sim.step(dt, this.speedMult, this.paused);
    this.engine.updateVisuals(this.elapsed, dt, this.world, this.sim);
    this.engine.render();

    this.hudTick += dt;
    if (this.hudTick >= 0.14) { this.hudTick = 0; this.syncHUD(); }
    requestAnimationFrame((next) => this.loop(next));
  }
}

new GridwayApp();
