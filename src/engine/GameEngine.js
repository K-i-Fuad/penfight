// Core Three.js + Rapier 3D Classroom Pen Fight Game Engine.
import * as THREE from 'three';
import { ARENA, ClassroomBuilder } from './ClassroomBuilder.js';
import { CrowdSystem } from './CrowdSystem.js';
import { PhysicsWorld } from './PhysicsWorld.js';
import { buildPenMesh } from './PenFactory.js';
import { AssetLoader } from './AssetLoader.js';
import { getPenById, getEffectivePenStats } from '../data/pens.js';
import { getScenarioById } from '../data/scenarios.js';
import { getLevelById } from '../data/levels.js';

export class GameEngine {
  constructor(canvas, saveManager, audioManager, callbacks = {}) {
    this.canvas = canvas;
    this.save = saveManager;
    this.audio = audioManager;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    const initW = window.innerWidth;
    const initH = window.innerHeight;
    const initAspect = initW / Math.max(1, initH);
    this.camera = new THREE.PerspectiveCamera(this.computeResponsiveFov(initAspect), initAspect, 0.08, 45);
    this.camera.position.set(0, 2.05, 2.55);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.isMobileViewport = initW <= 900;
    this.renderer.setPixelRatio(this.getOptimalPixelRatio());
    this.renderer.setSize(initW, initH);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.classroom = new ClassroomBuilder(this.scene);
    this.crowd = new CrowdSystem(this.scene);
    this.physics = new PhysicsWorld();
    this.assetLoader = new AssetLoader();

    // Active pen meshes
    this.penMeshes = { player: null, enemy: null };
    this.penStats = { player: null, enemy: null };
    this.penData = { player: null, enemy: null };

    // Aiming visuals (glowing 3D ring, arrow, dotted trajectory line)
    this.aimGroup = new THREE.Group();
    this.aimGroup.visible = false;
    this.scene.add(this.aimGroup);
    this.buildAimVisuals();

    // Active turn indicator ring
    this.turnRing = new THREE.Mesh(
      new THREE.RingGeometry(0.11, 0.14, 32),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    this.turnRing.rotation.x = -Math.PI / 2;
    this.turnRing.visible = false;
    this.scene.add(this.turnRing);

    // Spark / dust impact particles
    this.particles = [];
    this.particleGeo = new THREE.SphereGeometry(0.012, 6, 6);

    // Raycasting for drag-back slingshot aiming
    this.raycaster = new THREE.Raycaster();
    this.aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -ARENA.topY);
    this.pointer = new THREE.Vector2();
    this.isDragging = false;
    this.dragStart = new THREE.Vector3();
    this.dragCurr = new THREE.Vector3();
    this.dragHitPoint = null;
    this.dragPower = 0;

    // Game state machine
    this.mode = 'menu'; // 'menu' | 'player_aim' | 'shot_in_flight' | 'ai_thinking' | 'round_over' | 'match_over' | 'paused'
    this.prevModeBeforePause = null;
    this.turn = 'player';
    this.currentLevel = null;
    this.currentScenario = null;
    this.playerScore = 0;
    this.enemyScore = 0;
    this.roundNumber = 1;
    this.playerKnockouts = 0;
    this.shotElapsed = 0;
    this.settleTimer = 0;
    this.aiTimer = 0;
    this.roundTimer = 0;
    this.clashThisShot = false;
    this.hitstopTimer = 0;

    // Camera animation state
    this.cameraPreset = 'angled'; // 'angled' | 'overhead' | 'low'
    this.camTargetPos = new THREE.Vector3(0, 2.05, 2.55);
    this.camTargetLook = new THREE.Vector3(0, ARENA.topY, 0);
    this.camCurrentLook = new THREE.Vector3(0, ARENA.topY, 0);
    this.shakeAmount = 0;

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.rafId = null;

    this.bindEvents();
  }

  async init() {
    await this.physics.init();
    this.physics.onCollision = (ev) => this.handleCollision(ev);

    const scenario = getScenarioById(this.save.data.selectedScenario);
    this.loadScenario(scenario);
    this.spawnShowroomPens();

    this.lastFrame = performance.now();
    const loop = () => {
      this.rafId = requestAnimationFrame(loop);
      this.tick();
    };
    loop();
  }

  buildAimVisuals() {
    const shaftMat = new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.9 });
    this.aimShaft = new THREE.Mesh(new THREE.BoxGeometry(1, 0.008, 0.024), shaftMat);
    this.aimShaft.position.y = 0.015;
    this.aimGroup.add(this.aimShaft);

    const headGeo = new THREE.ConeGeometry(0.055, 0.12, 4);
    headGeo.rotateZ(-Math.PI / 2);
    this.aimHead = new THREE.Mesh(headGeo, shaftMat);
    this.aimHead.position.y = 0.018;
    this.aimGroup.add(this.aimHead);

    this.aimDots = [];
    const dotGeo = new THREE.SphereGeometry(0.013, 8, 8);
    for (let i = 0; i < 10; i++) {
      const dot = new THREE.Mesh(
        dotGeo,
        new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.78 - i * 0.065 })
      );
      dot.position.y = 0.015;
      dot.visible = false;
      this.aimGroup.add(dot);
      this.aimDots.push(dot);
    }

    // Power pull ring around player pen
    this.aimRing = new THREE.Mesh(
      new THREE.RingGeometry(0.08, 0.105, 32),
      new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    this.aimRing.rotation.x = -Math.PI / 2;
    this.aimRing.position.y = 0.012;
    this.aimGroup.add(this.aimRing);
  }

  loadScenario(scenario) {
    this.currentScenario = scenario;
    const quality = this.save.data.settings.graphicsQuality || 'high';
    this.classroom.build(scenario, quality);
    this.crowd.populate(quality === 'low' ? 6 : 12);
    this.physics.createDeskCollider(scenario.palette.deskFriction, scenario.palette.deskRestitution);
    this.applyGraphicsQuality(quality);
  }

  getOptimalPixelRatio() {
    const raw = window.devicePixelRatio || 1;
    const quality = this.save.data.settings.graphicsQuality || 'high';
    if (quality === 'low') return 1;
    if (quality === 'medium') return Math.min(raw, 1.25);
    // Cap slightly on mobile GPUs for smooth 60fps without sacrificing desktop crispness
    return window.innerWidth <= 900 ? Math.min(raw, 1.5) : Math.min(raw, 2);
  }

  computeResponsiveFov(aspect) {
    // Keep exact desktop vertical FOV (44°) on widescreen; widen modestly on narrow portrait
    // so perspective remains natural without excessive fish-eye distortion.
    if (aspect >= 1.2) return 44;
    const t = Math.max(0, Math.min(1, (1.2 - aspect) / 0.78));
    return 44 + t * 10; // 44° -> 54° on narrow portrait phones
  }

  getArenaDistanceScale(aspect, mode = 'match') {
    // Guarantees the complete wooden fighting desk (width 1.72 m + margin for pens)
    // remains comfortably inside the camera's horizontal frustum on any screen ratio.
    const requiredHalfW = mode === 'menu' ? 1.15 : 1.08;
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfH = Math.tan(vFovRad / 2) * aspect;
    // Desktop 16:9 baseline at angled match view (dist ~2.12 m from look point)
    const baseDist = mode === 'menu' ? 2.38 : 2.16;
    const minDistForWidth = requiredHalfW / Math.max(0.2, tanHalfH);
    if (minDistForWidth <= baseDist * 0.94) return 1.0;
    return Math.min(2.65, minDistForWidth / (baseDist * 0.94));
  }

  applyGraphicsQuality(quality) {
    this.renderer.setPixelRatio(this.getOptimalPixelRatio());
    this.renderer.shadowMap.enabled = quality !== 'low';
  }

  clearPens() {
    for (const key of ['player', 'enemy']) {
      if (this.penMeshes[key]) {
        this.scene.remove(this.penMeshes[key]);
        this.penMeshes[key] = null;
      }
      this.physics.removePen(key);
    }
  }

  spawnShowroomPens() {
    this.clearPens();
    const pData = getPenById(this.save.data.equippedPen);
    const pSkin = this.save.data.equippedSkins[pData.id] || 'default';
    const eData = getPenById('crimson_flow');

    this.penMeshes.player = buildPenMesh(pData, pSkin, { teamColor: '#38bdf8' });
    this.penMeshes.player.position.set(-0.34, ARENA.topY + 0.02, 0.14);
    this.penMeshes.player.rotation.y = 0.35;
    this.scene.add(this.penMeshes.player);

    this.penMeshes.enemy = buildPenMesh(eData, 'default', { teamColor: '#f43f5e' });
    this.penMeshes.enemy.position.set(0.32, ARENA.topY + 0.02, -0.14);
    this.penMeshes.enemy.rotation.y = -2.65;
    this.scene.add(this.penMeshes.enemy);

    this.turnRing.visible = false;
    this.aimGroup.visible = false;
  }

  refreshMenuPen() {
    if (this.mode === 'menu') {
      this.spawnShowroomPens();
    }
  }

  startMatch(levelId, scenarioOverrideId = null) {
    this.audio.unlock();
    this.currentLevel = getLevelById(levelId);
    const scenId = scenarioOverrideId || this.save.data.selectedScenario || this.currentLevel.scenarioId;
    const scenario = getScenarioById(scenId);
    if (!this.currentScenario || this.currentScenario.id !== scenario.id) {
      this.loadScenario(scenario);
    }

    this.playerScore = 0;
    this.enemyScore = 0;
    this.roundNumber = 1;
    this.playerKnockouts = 0;
    this.turn = 'player';

    this.startRound();
    this.callbacks.onMatchState?.(this.getHudSnapshot());
  }

  startRound() {
    this.clearPens();
    this.clashThisShot = false;
    this.settleTimer = 0;
    this.shotElapsed = 0;
    this.isDragging = false;
    this.aimGroup.visible = false;

    const pData = getPenById(this.save.data.equippedPen);
    const pSkin = this.save.data.equippedSkins[pData.id] || 'default';
    const pStats = getEffectivePenStats(pData, this.save.data.penUpgrades);

    const eData = getPenById(this.currentLevel.opponentPenId);
    const eSkin = this.currentLevel.opponentSkinId || 'default';
    const eScale = 0.78 + this.currentLevel.ai.skill * 0.25;
    const eStats = {
      power: Math.min(100, eData.stats.power * eScale),
      stability: Math.min(100, eData.stats.stability * eScale),
      control: Math.min(100, eData.stats.control * eScale),
      weight: Math.min(100, eData.stats.weight * eScale),
    };

    this.penData = { player: pData, enemy: eData };
    this.penStats = { player: pStats, enemy: eStats };

    // Spawn both pens symmetrically equidistant from the center line (x = 0)
    // and aligned exactly parallel to the center line (longitudinal axis along Z).
    this.penMeshes.player = buildPenMesh(pData, pSkin, { teamColor: '#38bdf8' });
    this.scene.add(this.penMeshes.player);
    this.physics.spawnPen('player', {
      position: { x: -0.46, y: ARENA.topY + pData.model.radius + 0.012, z: 0 },
      yaw: Math.PI / 2,
      length: pData.model.length,
      radius: pData.model.radius,
      stats: pStats,
    });

    this.penMeshes.enemy = buildPenMesh(eData, eSkin, { teamColor: '#f43f5e' });
    this.scene.add(this.penMeshes.enemy);
    this.physics.spawnPen('enemy', {
      position: { x: 0.46, y: ARENA.topY + eData.model.radius + 0.012, z: 0 },
      yaw: -Math.PI / 2,
      length: eData.model.length,
      radius: eData.model.radius,
      stats: eStats,
    });

    this.mode = this.turn === 'player' ? 'player_aim' : 'ai_thinking';
    this.aiTimer = this.currentLevel.ai.thinkMs / 1000;
    this.syncMeshesToPhysics();
    this.callbacks.onRoundBanner?.(`ROUND ${this.roundNumber}`, this.turn === 'player' ? 'YOUR TURN' : `${this.currentLevel.opponentName.toUpperCase()}'S TURN`);
    this.callbacks.onMatchState?.(this.getHudSnapshot());
  }

  returnToMenu() {
    this.mode = 'menu';
    this.isDragging = false;
    this.aimGroup.visible = false;
    this.turnRing.visible = false;
    this.spawnShowroomPens();
    this.callbacks.onMatchState?.(this.getHudSnapshot());
  }

  togglePause() {
    if (this.mode === 'paused') {
      this.mode = this.prevModeBeforePause || 'player_aim';
      this.prevModeBeforePause = null;
      return false;
    }
    if (['player_aim', 'shot_in_flight', 'ai_thinking', 'round_over'].includes(this.mode)) {
      this.prevModeBeforePause = this.mode;
      this.mode = 'paused';
      this.isDragging = false;
      this.aimGroup.visible = false;
      return true;
    }
    return false;
  }

  cycleCameraPreset() {
    const order = ['angled', 'overhead', 'low'];
    const idx = order.indexOf(this.cameraPreset);
    this.cameraPreset = order[(idx + 1) % order.length];
    return this.cameraPreset;
  }

  getHudSnapshot() {
    return {
      mode: this.mode,
      turn: this.turn,
      roundNumber: this.roundNumber,
      playerScore: this.playerScore,
      enemyScore: this.enemyScore,
      roundsToWin: this.currentLevel?.roundsToWin || 2,
      opponentName: this.currentLevel?.opponentName || 'Opponent',
      opponentTitle: this.currentLevel?.opponentTitle || '',
      levelName: this.currentLevel?.name || '',
      levelId: this.currentLevel?.id || 1,
      powerPercent: Math.round(this.dragPower * 100),
      playerPenName: this.penData.player?.name || getPenById(this.save.data.equippedPen).name,
      enemyPenName: this.penData.enemy?.name || '',
      cameraPreset: this.cameraPreset,
    };
  }

  handleCollision(ev) {
    if (ev.type === 'pen_clash') {
      this.audio.playPenClash(ev.strength);
      this.spawnSparks(ev.position, '#fde047', 10 + Math.floor(ev.strength * 10));
      if (this.save.data.settings.cameraShake) {
        this.shakeAmount = Math.max(this.shakeAmount, ev.strength * 0.045);
      }
      if (ev.strength > 0.35 && !this.clashThisShot) {
        this.clashThisShot = true;
        this.hitstopTimer = 0.04; // Crisp AAA impact freeze frame!
        this.crowd.triggerReaction('attack', 1.4);
        this.audio.playCrowdOoh();
        this.callbacks.onFloatingText?.(this.projectToScreen(ev.position), ev.strength > 0.72 ? 'SMASH!' : 'CLASH!', '#facc15');
      }
    } else if (ev.type === 'wood_hit') {
      this.audio.playPenWoodHit(ev.strength);
    }
  }

  spawnSparks(pos, color = '#fde047', count = 10) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat.clone());
      m.position.set(pos.x, pos.y + 0.02, pos.z);
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.6 + Math.random() * 1.8;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 0.8 + Math.random() * 1.6,
        vz: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.55,
      });
    }
  }

  projectToScreen(pos) {
    const rect = this.canvas.getBoundingClientRect();
    const v = new THREE.Vector3(pos.x, pos.y + 0.08, pos.z).project(this.camera);
    return {
      x: rect.left + (v.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-v.y * 0.5 + 0.5) * rect.height,
    };
  }

  // ---- Input & Aiming ----
  bindEvents() {
    this._handleResize = () => {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      const aspect = w / h;
      this.isMobileViewport = w <= 900;
      this.camera.aspect = aspect;
      this.camera.fov = this.computeResponsiveFov(aspect);
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(this.getOptimalPixelRatio());
      this.renderer.setSize(w, h);
    };
    this._onResize = () => {
      if (this._resizeRaf) cancelAnimationFrame(this._resizeRaf);
      this._resizeRaf = requestAnimationFrame(() => this._handleResize());
    };
    this._onOrientationChange = () => {
      setTimeout(() => this._handleResize(), 120);
      setTimeout(() => this._handleResize(), 320);
    };
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', this._onOrientationChange);

    const getWorldPoint = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hit = new THREE.Vector3();
      const ok = this.raycaster.ray.intersectPlane(this.aimPlane, hit);
      return ok ? hit : null;
    };

    this._onPointerDown = (e) => {
      if (this.mode !== 'player_aim' || this.turn !== 'player') return;
      if (e.button !== undefined && e.button !== 0) return;
      this.audio.unlock();
      const pt = getWorldPoint(e.clientX, e.clientY);
      if (!pt) return;

      this.isDragging = true;
      this.dragStart.copy(pt);
      this.dragCurr.copy(pt);
      this.dragPower = 0;

      // Project pointer click onto the player pen's longitudinal axis so players
      // can grab and apply force at ANY exact point along the pen (tip, middle, or tail).
      const pTrans = this.physics.getPenTransform('player');
      const pEntry = this.physics.pens.get('player');
      if (pTrans && pEntry) {
        const pCenter = new THREE.Vector3(pTrans.position.x, ARENA.topY, pTrans.position.z);
        const penQuat = new THREE.Quaternion(
          pTrans.quaternion.x,
          pTrans.quaternion.y,
          pTrans.quaternion.z,
          pTrans.quaternion.w
        );
        const penAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(penQuat);
        penAxis.y = 0;
        if (penAxis.lengthSq() > 0.0001) penAxis.normalize();
        else penAxis.set(0, 0, 1);

        const halfLen = (pEntry.length || 0.45) * 0.46;
        const rel = new THREE.Vector3().subVectors(pt, pCenter);
        rel.y = 0;
        const along = rel.dot(penAxis);
        const clampedAlong = THREE.MathUtils.clamp(along, -halfLen, halfLen);
        const closest = pCenter.clone().addScaledVector(penAxis, clampedAlong);
        const perpDist = pt.distanceTo(closest);

        // If clicking on or near the pen body, apply force at that exact contact point.
        // If dragging from far away on the desk, keep aiming cleanly from the pen center.
        if (perpDist < 0.2) {
          this.dragHitPoint = closest;
        } else {
          this.dragHitPoint = pCenter;
        }
      } else {
        this.dragHitPoint = null;
      }
      this.canvas.setPointerCapture?.(e.pointerId);
    };

    this._onPointerMove = (e) => {
      if (!this.isDragging || this.mode !== 'player_aim') return;
      const pt = getWorldPoint(e.clientX, e.clientY);
      if (!pt) return;
      this.dragCurr.copy(pt);
      this.updateAimVisuals();
    };

    this._onPointerUp = () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.aimGroup.visible = false;

      if (this.mode !== 'player_aim') return;
      const pull = new THREE.Vector3().subVectors(this.dragStart, this.dragCurr);
      pull.y = 0;
      const dist = pull.length();
      if (dist < 0.06) {
        this.dragPower = 0;
        this.callbacks.onPowerChange?.(0);
        return;
      }

      const maxPull = 0.62;
      const powerNorm = Math.min(1, dist / maxPull);
      pull.normalize();
      this.executeFlick('player', pull, powerNorm, this.dragHitPoint);
      this.dragPower = 0;
      this.callbacks.onPowerChange?.(0);
    };

    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  updateAimVisuals() {
    const pTrans = this.physics.getPenTransform('player');
    if (!pTrans) return;
    const pull = new THREE.Vector3().subVectors(this.dragStart, this.dragCurr);
    pull.y = 0;
    const dist = pull.length();
    if (dist < 0.04) {
      this.aimGroup.visible = false;
      this.dragPower = 0;
      this.callbacks.onPowerChange?.(0);
      return;
    }

    const maxPull = 0.62;
    const powerNorm = Math.min(1, dist / maxPull);
    this.dragPower = powerNorm;
    this.callbacks.onPowerChange?.(Math.round(powerNorm * 100));

    const dir = pull.clone().normalize();
    const angle = Math.atan2(-dir.z, dir.x);
    const origin = this.dragHitPoint
      ? this.dragHitPoint.clone()
      : new THREE.Vector3(pTrans.position.x, ARENA.topY, pTrans.position.z);
    origin.y = ARENA.topY;

    this.aimGroup.visible = true;
    const arrowLen = 0.16 + powerNorm * 0.48;
    this.aimShaft.scale.set(arrowLen, 1, 1);
    this.aimShaft.position.set(
      origin.x + dir.x * (arrowLen * 0.5 + 0.05),
      ARENA.topY + 0.015,
      origin.z + dir.z * (arrowLen * 0.5 + 0.05)
    );
    this.aimShaft.rotation.y = angle;

    this.aimHead.position.set(
      origin.x + dir.x * (arrowLen + 0.08),
      ARENA.topY + 0.018,
      origin.z + dir.z * (arrowLen + 0.08)
    );
    this.aimHead.rotation.y = angle;

    // Dynamic color ramp: yellow -> amber -> fiery red
    const color = new THREE.Color().setHSL(0.14 - powerNorm * 0.13, 0.95, 0.56);
    this.aimShaft.material.color.copy(color);
    this.aimRing.material.color.copy(color);
    this.aimRing.position.set(origin.x, ARENA.topY + 0.012, origin.z);
    const rScale = 0.8 + powerNorm * 0.75;
    this.aimRing.scale.set(rScale, rScale, 1);

    // Control stat extends dotted trajectory preview!
    const control = this.penStats.player?.control ?? 55;
    const visibleDots = Math.round(4 + (control / 100) * 6);
    for (let i = 0; i < this.aimDots.length; i++) {
      const dot = this.aimDots[i];
      if (i < visibleDots) {
        dot.visible = true;
        const d = arrowLen + 0.16 + i * 0.085;
        dot.position.set(origin.x + dir.x * d, ARENA.topY + 0.014, origin.z + dir.z * d);
      } else {
        dot.visible = false;
      }
    }
  }

  executeFlick(who, dirVec, powerNorm, hitPoint = null) {
    const stats = this.penStats[who] || { power: 50, weight: 50 };
    const entry = this.physics.pens.get(who);
    if (!entry) return;

    // Target contact-point speed along the flick direction.
    // PhysicsWorld.applyFlickAtPoint computes the exact rigid-body effective mass
    // m_eff = 1 / (1/m + (r × n)ᵀ I⁻¹ (r × n)) so:
    // - Center flicks (r=0) convert 100% into straight linear velocity.
    // - Tip/tail flicks naturally pivot around the center of mass (τ = r × J)
    //   with realistic linear/angular coupling and NO artificial spin clamping.
    const maxSpeed = 3.45 + (stats.power / 100) * 2.15;
    const targetSpeed = Math.max(0.45, powerNorm * maxSpeed);

    const wp = hitPoint
      ? { x: hitPoint.x, y: ARENA.topY, z: hitPoint.z }
      : null;

    const flickInfo = this.physics.applyFlickAtPoint(who, dirVec, targetSpeed, wp);
    this.audio.playFlick(powerNorm);
    this.crowd.triggerReaction('attack', 0.95);

    const t = this.physics.getPenTransform(who);
    if (t) {
      this.spawnSparks(flickInfo?.contact || t.position, who === 'player' ? '#38bdf8' : '#fb7185', 6);
    }

    this.mode = 'shot_in_flight';
    this.shotElapsed = 0;
    this.settleTimer = 0;
    this.clashThisShot = false;
    this.callbacks.onMatchState?.(this.getHudSnapshot());
  }

  performAiTurn() {
    const pTrans = this.physics.getPenTransform('player');
    const eTrans = this.physics.getPenTransform('enemy');
    if (!pTrans || !eTrans) return;

    const ai = this.currentLevel.ai;
    const dx = pTrans.position.x - eTrans.position.x;
    const dz = pTrans.position.z - eTrans.position.z;
    const baseAngle = Math.atan2(dz, dx);
    const jitter = (Math.random() - 0.5) * 2 * ai.accuracyJitter;
    const angle = baseAngle + jitter;

    const dir = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).normalize();
    const power = ai.powerMin + Math.random() * (ai.powerMax - ai.powerMin);

    let hitPoint = null;
    if (Math.random() < ai.spinChance) {
      // Aim slightly off-center along enemy pen for a spinning slap shot
      const offset = (Math.random() < 0.5 ? -1 : 1) * 0.14;
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(
        new THREE.Quaternion(eTrans.quaternion.x, eTrans.quaternion.y, eTrans.quaternion.z, eTrans.quaternion.w)
      );
      hitPoint = new THREE.Vector3(eTrans.position.x, ARENA.topY, eTrans.position.z).addScaledVector(right, offset);
    }

    this.executeFlick('enemy', dir, power, hitPoint);
  }

  evaluateShotOutcome() {
    const pFallen = this.physics.isPenFallen('player');
    const eFallen = this.physics.isPenFallen('enemy');

    if (eFallen || pFallen) {
      let winner = 'player';
      if (eFallen && !pFallen) winner = 'player';
      else if (pFallen && !eFallen) winner = 'enemy';
      else {
        // Both fell: active attacker loses self-fall tiebreaker
        winner = this.turn === 'player' ? 'enemy' : 'player';
      }

      this.audio.playKnockoutFall();
      if (winner === 'player') {
        this.playerScore += 1;
        this.playerKnockouts += 1;
        this.audio.playCrowdCheer(1.5);
        this.crowd.triggerReaction('cheer', 2.2);
        this.callbacks.onRoundBanner?.('KNOCKOUT!', 'POINT FOR YOU', '#22c55e');
      } else {
        this.enemyScore += 1;
        this.crowd.triggerReaction('sad', 1.8);
        this.audio.playCrowdOoh();
        this.callbacks.onRoundBanner?.('FELL OFF!', `${this.currentLevel.opponentName.toUpperCase()} SCORES`, '#f43f5e');
      }

      this.mode = 'round_over';
      this.roundTimer = 1.85;
      this.turn = winner; // Winner serves next round
      this.callbacks.onMatchState?.(this.getHudSnapshot());
      return;
    }

    // Nobody fell — switch turns!
    this.turn = this.turn === 'player' ? 'enemy' : 'player';
    this.mode = this.turn === 'player' ? 'player_aim' : 'ai_thinking';
    this.aiTimer = this.currentLevel.ai.thinkMs / 1000;
    this.callbacks.onMatchState?.(this.getHudSnapshot());
  }

  finishRoundOrMatch() {
    const need = this.currentLevel.roundsToWin;
    if (this.playerScore >= need || this.enemyScore >= need) {
      const won = this.playerScore >= need;
      this.mode = 'match_over';
      const baseReward = this.currentLevel.rewardCoins;
      const alreadyDone = this.save.data.completedLevels.includes(this.currentLevel.id);
      const rewardCoins = won
        ? baseReward + (alreadyDone ? 0 : this.currentLevel.firstWinBonus)
        : Math.max(25, Math.round(baseReward * 0.2));

      const result = this.save.recordMatchResult({
        levelId: this.currentLevel.id,
        won,
        knockouts: this.playerKnockouts,
        rewardCoins,
        unlocksScenario: won ? this.currentLevel.unlocksScenario : null,
      });

      if (won) {
        this.audio.playVictoryFanfare();
        this.crowd.triggerReaction('victory', 6.0);
      } else {
        this.audio.playDefeatSting();
        this.crowd.triggerReaction('sad', 3.5);
      }

      this.callbacks.onMatchOver?.({
        won,
        playerScore: this.playerScore,
        enemyScore: this.enemyScore,
        rewardCoins,
        firstWin: result.firstWin,
        unlockedScenario: won && result.firstWin ? this.currentLevel.unlocksScenario : null,
        level: this.currentLevel,
        newlyClaimable: result.newlyClaimable,
      });
      this.callbacks.onMatchState?.(this.getHudSnapshot());
    } else {
      this.roundNumber += 1;
      this.startRound();
    }
  }

  syncMeshesToPhysics() {
    for (const key of ['player', 'enemy']) {
      const mesh = this.penMeshes[key];
      const tr = this.physics.getPenTransform(key);
      if (mesh && tr) {
        mesh.position.set(tr.position.x, tr.position.y, tr.position.z);
        mesh.quaternion.set(tr.quaternion.x, tr.quaternion.y, tr.quaternion.z, tr.quaternion.w);
      }
    }
  }

  updateCamera(dt) {
    const pTrans = this.physics.getPenTransform('player');
    const eTrans = this.physics.getPenTransform('enemy');
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const isPortrait = aspect < 1.05;

    if (this.mode === 'menu') {
      const ang = this.elapsed * 0.16;
      const menuScale = this.getArenaDistanceScale(aspect, 'menu');
      // Keep menu orbit comfortably inside the classroom walls (room half-depth ~4.9m)
      const r = Math.min(4.05, 2.15 * menuScale);
      const camY = ARENA.topY + (1.72 - ARENA.topY) * (isPortrait ? Math.max(1.22, menuScale * 0.96) : 1.0) + Math.sin(ang * 0.7) * 0.12;
      this.camTargetPos.set(Math.sin(ang) * r, camY, Math.cos(ang) * r + 0.15);
      this.camTargetLook.set(0, ARENA.topY + 0.08, -0.08);
    } else if (this.mode === 'match_over') {
      const ang = this.elapsed * 0.38;
      const scale = this.getArenaDistanceScale(aspect, 'match');
      this.camTargetPos.set(Math.sin(ang) * 1.95 * scale, ARENA.topY + 0.77 * Math.max(1, scale * 0.92), Math.cos(ang) * 1.95 * scale);
      this.camTargetLook.set(0, ARENA.topY + 0.05, 0);
    } else {
      const scale = this.getArenaDistanceScale(aspect, 'match');
      if (this.cameraPreset === 'overhead') {
        const yOff = 1.8 * scale;
        const zOff = 0.35 * (isPortrait ? Math.min(1.4, scale) : 1);
        this.camTargetPos.set(0, ARENA.topY + yOff, zOff);
        this.camTargetLook.set(0, ARENA.topY, 0);
      } else if (this.cameraPreset === 'low') {
        const zOff = 1.75 * scale;
        const yOff = 0.66 * (isPortrait ? Math.max(1.25, scale * 1.05) : 1);
        this.camTargetPos.set(-0.22 * (isPortrait ? 0.45 : 1), ARENA.topY + yOff, zOff);
        this.camTargetLook.set(0, ARENA.topY + 0.02, -0.08);
      } else {
        // Default angled arena camera: exact desktop framing at 16:9,
        // automatically elevated & pulled back on portrait so the full desk & both pens stay visible.
        const yOff = 1.1 * (isPortrait ? Math.max(1.28, scale * 1.04) : Math.max(1, scale * 0.96));
        const zOff = 1.82 * scale;
        this.camTargetPos.set(0, ARENA.topY + yOff, zOff);
        this.camTargetLook.set(0, ARENA.topY - (isPortrait ? 0.04 : 0.02), -0.04);
      }

      if (this.mode === 'shot_in_flight' && pTrans && eTrans) {
        const mx = (pTrans.position.x + eTrans.position.x) * 0.25;
        const mz = (pTrans.position.z + eTrans.position.z) * 0.2;
        this.camTargetLook.x = THREE.MathUtils.clamp(mx, -0.35, 0.35);
        this.camTargetLook.z = THREE.MathUtils.clamp(mz, -0.25, 0.25);
      }
    }

    this.camera.position.lerp(this.camTargetPos, 1 - Math.exp(-dt * 4.2));
    this.camCurrentLook.lerp(this.camTargetLook, 1 - Math.exp(-dt * 5.2));

    const look = this.camCurrentLook.clone();
    if (this.shakeAmount > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmount;
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 0.16);
    }
    this.camera.lookAt(look);
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 5.8 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
    }
  }

  tick() {
    const now = performance.now();
    const rawDt = Math.min((now - this.lastFrame) / 1000, 0.05);
    this.lastFrame = now;
    this.elapsed += rawDt;

    if (this.mode !== 'paused') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= rawDt;
      } else if (this.mode === 'shot_in_flight' || this.mode === 'round_over' || this.mode === 'player_aim' || this.mode === 'ai_thinking') {
        this.physics.step(rawDt);
        this.syncMeshesToPhysics();
      }

      if (this.mode === 'shot_in_flight') {
        this.shotElapsed += rawDt;
        const settled = this.physics.areAllPensSettled();
        const immediateFall = this.physics.isPenFallen('player') || this.physics.isPenFallen('enemy');
        if (settled || immediateFall || this.shotElapsed > 3.6) {
          this.settleTimer += rawDt;
          const waitNeeded = immediateFall ? 0.42 : 0.25;
          if (this.settleTimer >= waitNeeded || this.shotElapsed > 4.2) {
            this.evaluateShotOutcome();
          }
        } else {
          this.settleTimer = 0;
        }
      } else if (this.mode === 'ai_thinking') {
        this.aiTimer -= rawDt;
        if (this.aiTimer <= 0) {
          this.performAiTurn();
        }
      } else if (this.mode === 'round_over') {
        this.roundTimer -= rawDt;
        if (this.roundTimer <= 0) {
          this.finishRoundOrMatch();
        }
      }

      // Active turn indicator pulsing ring
      if (this.mode === 'player_aim' || this.mode === 'ai_thinking') {
        const activeId = this.mode === 'player_aim' ? 'player' : 'enemy';
        const tr = this.physics.getPenTransform(activeId);
        if (tr) {
          this.turnRing.visible = true;
          this.turnRing.position.set(tr.position.x, ARENA.topY + 0.008, tr.position.z);
          const s = 1 + Math.sin(this.elapsed * 5) * 0.14;
          this.turnRing.scale.set(s, s, 1);
          this.turnRing.material.color.set(activeId === 'player' ? '#38bdf8' : '#f43f5e');
        }
      } else {
        this.turnRing.visible = false;
      }

      // Menu subtle floating pen gleam
      if (this.mode === 'menu' && this.penMeshes.player && this.penMeshes.enemy) {
        this.penMeshes.player.rotation.y = 0.35 + Math.sin(this.elapsed * 0.6) * 0.06;
        this.penMeshes.enemy.rotation.y = -2.65 + Math.cos(this.elapsed * 0.5) * 0.06;
      }

      this.classroom.update(rawDt, this.elapsed);
      const focusTarget = this.physics.getPenTransform('player')?.position || { x: 0, y: ARENA.topY, z: 0 };
      this.crowd.update(rawDt, this.elapsed, focusTarget);
      this.updateParticles(rawDt);
    }

    this.updateCamera(rawDt);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this._resizeRaf) cancelAnimationFrame(this._resizeRaf);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('orientationchange', this._onOrientationChange);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    this.renderer.dispose();
  }
}
