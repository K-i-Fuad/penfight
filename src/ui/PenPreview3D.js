// Heritage Stationery Boutique 3D Showcase for the Pen Shop & Collection.
// Features PMREM RoomEnvironment reflections, polished walnut & brushed-brass
// two-cradle display stand over a matte forest-velvet tray, drag-to-orbit,
// and smooth weighted swap animations.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildPenMesh } from '../engine/PenFactory.js';

function createWalnutTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3b2416';
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * 256;
    const dark = i % 3 === 0;
    ctx.strokeStyle = dark ? 'rgba(20,10,5,0.28)' : 'rgba(130,84,48,0.16)';
    ctx.lineWidth = 1 + (i % 3) * 0.7;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 24) {
      const yy = y + Math.sin(x * 0.015 + i * 0.4) * 3;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVelvetTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#152520';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const alpha = Math.random() * 0.08;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

export class PenPreview3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();

    const w = canvas.clientWidth || 720;
    const h = canvas.clientHeight || 420;
    this.camera = new THREE.PerspectiveCamera(27, w / h, 0.05, 14);
    this.camera.position.set(0.06, 0.28, 1.06);
    this.camera.lookAt(0, -0.02, 0);

    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    // Realistic environment reflections for metallic, lacquer, gold nib & transparent acrylic pens
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;

    // Boutique gallery lighting rig
    this.scene.add(new THREE.HemisphereLight('#fff5e0', '#2b1d12', 0.55));

    const key = new THREE.DirectionalLight('#ffefd0', 2.8);
    key.position.set(1.6, 2.9, 2.1);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 8;
    const d = 0.85;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0004;
    this.scene.add(key);

    // Warm rim spotlight from behind-right to trace barrel curves and gold trim
    const rim = new THREE.DirectionalLight('#ffd794', 1.35);
    rim.position.set(-2.0, 1.6, -1.7);
    this.scene.add(rim);

    // Cool subtle side bounce for contrast on dark lacquer barrels
    const fill = new THREE.DirectionalLight('#b5cde6', 0.7);
    fill.position.set(-1.9, 0.8, 1.6);
    this.scene.add(fill);

    // Build shared display group so dragging orbits the hero pen nicely
    this.displayGroup = new THREE.Group();
    this.scene.add(this.displayGroup);

    const walnutTex = createWalnutTexture();
    const walnutMat = new THREE.MeshStandardMaterial({
      map: walnutTex,
      roughness: 0.36,
      metalness: 0.08,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#cfa04a',
      roughness: 0.24,
      metalness: 0.9,
    });
    const velvetTex = createVelvetTexture();
    const velvetMat = new THREE.MeshStandardMaterial({
      map: velvetTex,
      roughness: 0.96,
      metalness: 0.0,
    });

    // Velvet-lined showcase tray inside glass display counter
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.025, 0.58), velvetMat);
    tray.position.y = -0.17;
    tray.receiveShadow = true;
    this.displayGroup.add(tray);

    // Thin brass border inlay framing the velvet tray
    const frameW = 1.22;
    const frameD = 0.62;
    const frameH = 0.036;
    const railThick = 0.022;
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameH, railThick), walnutMat);
    frontRail.position.set(0, -0.162, frameD / 2 - railThick / 2);
    const backRail = frontRail.clone();
    backRail.position.z = -(frameD / 2 - railThick / 2);
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(railThick, frameH, frameD), walnutMat);
    leftRail.position.set(-(frameW / 2 - railThick / 2), -0.162, 0);
    const rightRail = leftRail.clone();
    rightRail.position.x = frameW / 2 - railThick / 2;
    this.displayGroup.add(frontRail, backRail, leftRail, rightRail);

    // Polished walnut plinth base beneath the two brass cradles
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.032, 0.16), walnutMat);
    plinth.position.y = -0.142;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.displayGroup.add(plinth);

    const plinthTrim = new THREE.Mesh(new THREE.BoxGeometry(0.632, 0.006, 0.172), brassMat);
    plinthTrim.position.y = -0.155;
    this.displayGroup.add(plinthTrim);

    // Two sculpted brushed-brass pen cradles supporting the barrel cleanly
    for (const cx of [-0.19, 0.19]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.016, 0.11, 16), brassMat);
      stem.position.set(cx, -0.078, 0);
      stem.castShadow = true;
      const saddle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 10, 20, Math.PI), brassMat);
      saddle.rotation.y = Math.PI / 2;
      saddle.rotation.z = Math.PI;
      saddle.position.set(cx, -0.018, 0);
      saddle.castShadow = true;
      this.displayGroup.add(stem, saddle);
    }

    // Pen pivot centered right above the brass cradles
    this.pivot = new THREE.Group();
    this.pivot.position.y = -0.014;
    this.displayGroup.add(this.pivot);

    this.activeMesh = null;
    this.rafId = null;
    this.angle = -0.28;
    this.targetPitch = 0.08;
    this.userDragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.swapProgress = 1;
    this.idleDelay = 0;

    this.bindInteraction();
    this.startLoop();
  }

  bindInteraction() {
    this._onDown = (e) => {
      this.userDragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.idleDelay = 2.0;
      this.canvas.setPointerCapture?.(e.pointerId);
    };
    this._onMove = (e) => {
      if (!this.userDragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.angle += dx * 0.012;
      this.targetPitch = Math.max(-0.22, Math.min(0.45, this.targetPitch + dy * 0.005));
      this.idleDelay = 2.2;
    };
    this._onUp = () => {
      this.userDragging = false;
    };
    this._onResize = () => this.resize();

    this.canvas.addEventListener('pointerdown', this._onDown);
    window.addEventListener('pointermove', this._onMove);
    window.addEventListener('pointerup', this._onUp);
    window.addEventListener('resize', this._onResize);
  }

  setPen(penData, skinId = 'default') {
    if (this.activeMesh) {
      this.pivot.remove(this.activeMesh);
      this.activeMesh = null;
    }
    this.activeMesh = buildPenMesh(penData, skinId, { scale: 1.54 });
    this.activeMesh.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = true;
    });
    this.pivot.add(this.activeMesh);

    // Weighted drop-in settle onto the brass cradles
    this.swapProgress = 0;
    this.idleDelay = 0.8;
  }

  resize() {
    const w = this.canvas.clientWidth || 720;
    const h = this.canvas.clientHeight || 420;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  startLoop() {
    let last = performance.now();
    const tick = () => {
      this.rafId = requestAnimationFrame(tick);
      if (!this.canvas.isConnected) return;
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (this.swapProgress < 1) {
        this.swapProgress = Math.min(1, this.swapProgress + dt * 3.4);
      }
      const ease = 1 - Math.pow(1 - this.swapProgress, 3);

      if (!this.userDragging) {
        if (this.idleDelay > 0) this.idleDelay -= dt;
        else this.angle += dt * 0.24;
      }

      // Gently orbit the whole walnut-and-velvet display tray with the pen resting in its cradles
      this.displayGroup.rotation.y = Math.sin(this.angle) * 0.36;
      this.displayGroup.rotation.x = THREE.MathUtils.lerp(this.displayGroup.rotation.x, this.targetPitch, dt * 6);

      // Subtle settle bounce when switching pens
      this.pivot.position.y = -0.014 + (1 - ease) * 0.075;
      this.pivot.rotation.x = Math.sin(now * 0.0009) * 0.03;

      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  dispose() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener('pointerdown', this._onDown);
    window.removeEventListener('pointermove', this._onMove);
    window.removeEventListener('pointerup', this._onUp);
    window.removeEventListener('resize', this._onResize);
    this.envRT?.dispose();
    this.pmrem?.dispose();
    this.renderer.dispose();
  }
}
