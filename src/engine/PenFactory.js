// Detailed procedural 3D pen builder covering all 12 pens and 7 categories.
// Every pen aligns along the local X axis: tip at +length/2, tail/clicker at -length/2.
import * as THREE from 'three';
import { getResolvedPenModel } from '../data/pens.js';

export function buildPenMesh(penData, skinId = 'default', options = {}) {
  const m = getResolvedPenModel(penData, skinId);
  const scale = options.scale ?? 1;
  const len = m.length * scale;
  const r = m.radius * scale;
  const root = new THREE.Group();
  root.name = `pen_${penData.id}`;

  const style = m.style || 'hex';
  const radialSegs = style === 'hex' || style === 'transparent_hex' ? 6 : 24;

  // Main barrel material
  const barrelMat = m.transparent
    ? new THREE.MeshPhysicalMaterial({
        color: m.bodyColor,
        roughness: m.roughness ?? 0.08,
        metalness: 0.05,
        transmission: 0.72,
        transparent: true,
        opacity: 0.62,
        ior: 1.49,
        thickness: r * 2.5,
      })
    : new THREE.MeshStandardMaterial({
        color: m.bodyColor,
        roughness: m.roughness ?? 0.3,
        metalness: m.metalness ?? 0.15,
      });

  const gripMat = new THREE.MeshStandardMaterial({
    color: m.gripColor || '#1e293b',
    roughness: style === 'executive' || style === 'fountain' ? 0.28 : 0.78,
    metalness: style === 'metallic' ? 0.7 : 0.1,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: m.metalColor || '#e2e8f0',
    roughness: 0.2,
    metalness: 0.92,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: m.accentColor || '#ffffff',
    roughness: style === 'plasma' ? 0.18 : 0.25,
    metalness: style === 'plasma' ? 0.4 : 0.55,
    ...(m.emissive
      ? { emissive: new THREE.Color(m.emissive), emissiveIntensity: m.emissiveIntensity ?? 1.4 }
      : {}),
  });

  // 1) Barrel body
  const barrelLen = len * 0.62;
  const barrelGeo = new THREE.CylinderGeometry(r * 0.98, r, barrelLen, radialSegs);
  barrelGeo.rotateZ(-Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, barrelMat);
  barrel.position.x = -len * 0.06;
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  root.add(barrel);

  // Transparent pen inner ink tube!
  if (m.transparent) {
    const tubeGeo = new THREE.CylinderGeometry(r * 0.28, r * 0.28, len * 0.72, 12);
    tubeGeo.rotateZ(-Math.PI / 2);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: m.inkColor || '#0284c7',
      roughness: 0.35,
      metalness: 0.1,
    });
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    tube.position.x = -len * 0.02;
    root.add(tube);

    // Clear inner refill sleeve
    const sleeveGeo = new THREE.CylinderGeometry(r * 0.36, r * 0.36, len * 0.18, 12);
    sleeveGeo.rotateZ(-Math.PI / 2);
    const sleeve = new THREE.Mesh(sleeveGeo, new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.2, transparent: true, opacity: 0.5 }));
    sleeve.position.x = -len * 0.25;
    root.add(sleeve);
  }

  // 2) Grip section near tip
  const gripLen = len * 0.18;
  const gripGeo = new THREE.CylinderGeometry(r * 0.88, r * 1.03, gripLen, style === 'hex' ? 6 : 20);
  gripGeo.rotateZ(-Math.PI / 2);
  const grip = new THREE.Mesh(gripGeo, gripMat);
  grip.position.x = len * 0.28;
  grip.castShadow = true;
  grip.receiveShadow = true;
  root.add(grip);

  // Ribbed rings for ribbed / gel / executive pens
  if (style === 'ribbed' || style === 'smooth_gel' || style === 'metallic') {
    const ringCount = style === 'ribbed' ? 5 : 3;
    for (let i = 0; i < ringCount; i++) {
      const ringGeo = new THREE.TorusGeometry(r * 0.99, r * 0.1, 8, 20);
      ringGeo.rotateY(Math.PI / 2);
      const ring = new THREE.Mesh(ringGeo, i % 2 === 0 ? accentMat : metalMat);
      ring.position.x = len * (0.22 + i * (0.12 / ringCount));
      root.add(ring);
    }
  }

  // Executive / Royal Gold decorative bands
  if (style === 'executive' || style === 'fountain') {
    for (const bx of [-len * 0.28, len * 0.18, len * 0.34]) {
      const bandGeo = new THREE.CylinderGeometry(r * 1.06, r * 1.06, len * 0.025, 24);
      bandGeo.rotateZ(-Math.PI / 2);
      const band = new THREE.Mesh(bandGeo, metalMat);
      band.position.x = bx;
      root.add(band);
    }
  }

  // Plasma glowing energy core rings & side strips
  if (style === 'plasma') {
    for (const px of [-len * 0.22, -len * 0.05, len * 0.12, len * 0.26]) {
      const glowRing = new THREE.TorusGeometry(r * 1.06, r * 0.13, 10, 24);
      glowRing.rotateY(Math.PI / 2);
      const mGlow = new THREE.Mesh(glowRing, accentMat);
      mGlow.position.x = px;
      root.add(mGlow);
    }
    const stripGeo = new THREE.BoxGeometry(len * 0.5, r * 0.28, r * 2.08);
    const strip = new THREE.Mesh(stripGeo, accentMat);
    strip.position.x = -len * 0.04;
    root.add(strip);
  }

  // 3) Tip cone / nib
  if (style === 'fountain') {
    // Sculpted gold fountain nib!
    const collarGeo = new THREE.CylinderGeometry(r * 0.78, r * 0.88, len * 0.04, 20);
    collarGeo.rotateZ(-Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, metalMat);
    collar.position.x = len * 0.38;
    root.add(collar);

    const nibGeo = new THREE.ConeGeometry(r * 0.65, len * 0.14, 4);
    nibGeo.rotateZ(-Math.PI / 2);
    nibGeo.scale(1, 0.32, 1.05);
    const nib = new THREE.Mesh(nibGeo, metalMat);
    nib.position.x = len * 0.46;
    nib.castShadow = true;
    root.add(nib);

    // Fountain ink breather hole dot
    const dotGeo = new THREE.SphereGeometry(r * 0.12, 8, 8);
    const dot = new THREE.Mesh(dotGeo, new THREE.MeshStandardMaterial({ color: '#111827' }));
    dot.position.set(len * 0.445, r * 0.12, 0);
    root.add(dot);
  } else {
    const coneLen = len * 0.12;
    const coneGeo = new THREE.ConeGeometry(r * 0.88, coneLen, radialSegs === 6 ? 6 : 20);
    coneGeo.rotateZ(-Math.PI / 2);
    const cone = new THREE.Mesh(coneGeo, style === 'hex' ? metalMat : new THREE.MeshStandardMaterial({ color: m.tipColor || '#cbd5e1', metalness: 0.82, roughness: 0.25 }));
    cone.position.x = len * 0.43;
    cone.castShadow = true;
    root.add(cone);

    // Tiny ballpoint tip bead
    const tipGeo = new THREE.SphereGeometry(r * 0.19, 10, 10);
    const tip = new THREE.Mesh(tipGeo, style === 'plasma' ? accentMat : metalMat);
    tip.position.x = len * 0.49;
    root.add(tip);
  }

  // 4) Rear cap / clicker finial
  const capLen = len * 0.16;
  const capGeo = new THREE.CylinderGeometry(r * 1.01, r * 0.96, capLen, radialSegs);
  capGeo.rotateZ(-Math.PI / 2);
  const capMat = style === 'hex' ? gripMat : (style === 'transparent' || style === 'transparent_hex' ? accentMat : metalMat);
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.x = -len * 0.4;
  cap.castShadow = true;
  root.add(cap);

  // Clicker button
  const btnGeo = new THREE.CylinderGeometry(r * 0.56, r * 0.62, len * 0.06, 16);
  btnGeo.rotateZ(-Math.PI / 2);
  const btn = new THREE.Mesh(btnGeo, style === 'plasma' ? accentMat : metalMat);
  btn.position.x = -len * 0.5;
  btn.castShadow = true;
  root.add(btn);

  // 5) Pocket clip mounted on the top (+Y) of the rear barrel
  const clipLen = len * 0.28;
  const clipGeo = new THREE.BoxGeometry(clipLen, r * 0.18, r * 0.42);
  const clip = new THREE.Mesh(clipGeo, style === 'hex' ? gripMat : metalMat);
  clip.position.set(-len * 0.26, r * 1.24, 0);
  clip.castShadow = true;
  root.add(clip);

  // Clip riser
  const riserGeo = new THREE.BoxGeometry(r * 0.35, r * 0.36, r * 0.42);
  const riser = new THREE.Mesh(riserGeo, style === 'hex' ? gripMat : metalMat);
  riser.position.set(-len * 0.38, r * 1.08, 0);
  root.add(riser);

  // Highlight ring for easy player/enemy identification (subtle bottom glow strip if requested)
  if (options.teamColor) {
    const teamRingGeo = new THREE.TorusGeometry(r * 1.15, r * 0.1, 8, 24);
    teamRingGeo.rotateY(Math.PI / 2);
    const teamRing = new THREE.Mesh(
      teamRingGeo,
      new THREE.MeshBasicMaterial({ color: options.teamColor, transparent: true, opacity: 0.9 })
    );
    teamRing.position.x = -len * 0.08;
    root.add(teamRing);
  }

  return root;
}
