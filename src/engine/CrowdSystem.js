// Animated 3D classroom crowd system: seated students + standing spectators
// reacting dynamically to aiming, attacks, clashes, knockouts, victory, and defeat.
import * as THREE from 'three';

const SKIN_TONES = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
const HAIR_COLORS = ['#1c1917', '#3f2e21', '#27272a', '#5c3a21', '#0f172a'];
const UNIFORM_SHIRTS = ['#f8fafc', '#e0f2fe', '#fef9c3', '#f1f5f9'];
const SWEATER_VESTS = ['#1e3a8a', '#7f1d1d', '#14532d', '#334155', '#4c1d95'];

function createStudentMesh(idx, seated = false) {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: SKIN_TONES[idx % SKIN_TONES.length],
    roughness: 0.72,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: HAIR_COLORS[(idx * 3) % HAIR_COLORS.length],
    roughness: 0.85,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: UNIFORM_SHIRTS[(idx * 2) % UNIFORM_SHIRTS.length],
    roughness: 0.78,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: SWEATER_VESTS[idx % SWEATER_VESTS.length],
    roughness: 0.82,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.88,
  });

  const hipY = seated ? 0.46 : 0.78;

  // Legs
  const legGeo = new THREE.CylinderGeometry(0.068, 0.056, seated ? 0.42 : 0.76, 10);
  if (seated) {
    for (const sx of [-1, 1]) {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.065, 0.36, 10), pantsMat);
      thigh.rotation.x = Math.PI / 2;
      thigh.position.set(sx * 0.1, hipY + 0.04, 0.16);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.42, 10), pantsMat);
      shin.position.set(sx * 0.1, 0.23, 0.32);
      group.add(thigh, shin);
    }
  } else {
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, pantsMat);
      leg.position.set(sx * 0.1, hipY / 2, 0);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  // Torso pivot for lean / cheer bounce
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = hipY;
  group.add(bodyPivot);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.2), idx % 2 === 0 ? vestMat : shirtMat);
  torso.position.y = 0.24;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Subtle school tie
  const tie = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, 0.24, 0.02),
    new THREE.MeshStandardMaterial({ color: idx % 3 === 0 ? '#dc2626' : '#1d4ed8', roughness: 0.7 })
  );
  tie.position.set(0, 0.26, 0.105);
  bodyPivot.add(tie);

  // Articulated arms
  const armGeo = new THREE.CylinderGeometry(0.05, 0.042, 0.38, 8);
  armGeo.translate(0, -0.17, 0);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.21, 0.41, 0);
  const laMesh = new THREE.Mesh(armGeo, shirtMat);
  const laHand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), skinMat);
  laHand.position.y = -0.35;
  leftArm.add(laMesh, laHand);
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.21, 0.41, 0);
  const raMesh = new THREE.Mesh(armGeo, shirtMat);
  const raHand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), skinMat);
  raHand.position.y = -0.35;
  rightArm.add(raMesh, raHand);
  bodyPivot.add(rightArm);

  // Head pivot for tracking the pen
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.56, 0);
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skinMat);
  head.castShadow = true;
  headPivot.add(head);

  // Hair cap
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hair.position.y = 0.025;
  hair.rotation.x = -0.18;
  headPivot.add(hair);

  // Eyes facing +Z
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), eyeMat);
    eye.position.set(sx * 0.052, 0.01, 0.132);
    headPivot.add(eye);
  }

  return {
    root: group,
    bodyPivot,
    headPivot,
    leftArm,
    rightArm,
    baseY: 0,
    phase: idx * 1.13 + Math.random() * 2,
    seated,
    reaction: 'idle', // 'idle' | 'watch' | 'attack' | 'cheer' | 'victory' | 'sad'
    reactionTimer: 0,
  };
}

export class CrowdSystem {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'classroom_crowd';
    this.scene.add(this.group);
    this.students = [];
    this.globalMood = 'idle';
    this.moodTimer = 0;
    this.nextRandomCheer = 5 + Math.random() * 6;
  }

  clear() {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.students = [];
  }

  populate(count = 12) {
    this.clear();

    // Standing spectators gathered excitedly behind and beside the fighting bench!
    const spectatorSpots = [
      [-1.18, -1.05, 0.75],
      [-0.55, -1.32, 0.3],
      [0.25, -1.38, -0.18],
      [0.95, -1.18, -0.68],
      [-1.48, -0.25, 1.38],
      [1.42, 0.38, -1.65],
    ];

    // Seated students at surrounding desks
    const seatedSpots = [
      [-2.75, -1.32, 0.85],
      [-2.75, 0.58, 1.3],
      [2.85, -1.32, -0.85],
      [2.85, 0.58, -1.25],
      [0.0, -2.02, 0.0],
      [-2.75, 2.48, 1.65],
    ];

    let idx = 0;
    for (const [x, z, rotY] of spectatorSpots) {
      if (idx >= count) break;
      const st = createStudentMesh(idx, false);
      st.root.position.set(x, 0, z);
      st.root.rotation.y = rotY;
      this.group.add(st.root);
      this.students.push(st);
      idx++;
    }

    for (const [x, z, rotY] of seatedSpots) {
      if (idx >= count) break;
      const st = createStudentMesh(idx, true);
      st.root.position.set(x, 0, z);
      st.root.rotation.y = rotY;
      this.group.add(st.root);
      this.students.push(st);
      idx++;
    }
  }

  triggerReaction(mood, duration = 2.0) {
    this.globalMood = mood;
    this.moodTimer = duration;
    for (const s of this.students) {
      // Stagger reactions slightly for natural organic crowd feel
      s.reaction = mood;
      s.reactionTimer = duration * (0.75 + Math.random() * 0.45);
    }
  }

  update(dt, elapsed, targetPos = null) {
    if (this.moodTimer > 0) {
      this.moodTimer -= dt;
      if (this.moodTimer <= 0) this.globalMood = 'idle';
    }

    // Occasional spontaneous student excitement
    this.nextRandomCheer -= dt;
    if (this.nextRandomCheer <= 0 && this.globalMood === 'idle' && this.students.length > 0) {
      const pick = this.students[Math.floor(Math.random() * this.students.length)];
      pick.reaction = 'attack';
      pick.reactionTimer = 1.1;
      this.nextRandomCheer = 6 + Math.random() * 7;
    }

    for (const s of this.students) {
      if (s.reactionTimer > 0) {
        s.reactionTimer -= dt;
        if (s.reactionTimer <= 0) s.reaction = 'idle';
      }

      const t = elapsed + s.phase;

      // Subtle head tracking toward the active pen on the desk
      if (targetPos) {
        const dx = targetPos.x - s.root.position.x;
        const dz = targetPos.z - s.root.position.z;
        const targetWorldYaw = Math.atan2(dx, dz);
        let relYaw = targetWorldYaw - s.root.rotation.y;
        while (relYaw > Math.PI) relYaw -= Math.PI * 2;
        while (relYaw < -Math.PI) relYaw += Math.PI * 2;
        const clampedYaw = Math.max(-0.65, Math.min(0.65, relYaw));
        s.headPivot.rotation.y = THREE.MathUtils.lerp(s.headPivot.rotation.y, clampedYaw, dt * 4);
        s.headPivot.rotation.x = THREE.MathUtils.lerp(s.headPivot.rotation.x, 0.24, dt * 3);
      }

      // Apply animated pose based on reaction state
      if (s.reaction === 'victory' || s.reaction === 'cheer') {
        const bounce = Math.abs(Math.sin(t * 9.5)) * (s.seated ? 0.06 : 0.14);
        s.root.position.y = s.baseY + bounce;
        const armWave = Math.sin(t * 14) * 0.35;
        s.leftArm.rotation.x = THREE.MathUtils.lerp(s.leftArm.rotation.x, -2.55 + armWave, dt * 10);
        s.rightArm.rotation.x = THREE.MathUtils.lerp(s.rightArm.rotation.x, -2.55 - armWave, dt * 10);
        s.leftArm.rotation.z = -0.3;
        s.rightArm.rotation.z = 0.3;
        s.bodyPivot.rotation.x = Math.sin(t * 7) * 0.08;
      } else if (s.reaction === 'attack') {
        s.root.position.y = s.baseY + Math.abs(Math.sin(t * 7)) * (s.seated ? 0.02 : 0.05);
        s.leftArm.rotation.x = THREE.MathUtils.lerp(s.leftArm.rotation.x, -1.6 + Math.sin(t * 10) * 0.25, dt * 8);
        s.rightArm.rotation.x = THREE.MathUtils.lerp(s.rightArm.rotation.x, -1.3 + Math.cos(t * 10) * 0.25, dt * 8);
        s.bodyPivot.rotation.x = 0.16;
      } else if (s.reaction === 'sad') {
        s.root.position.y = s.baseY;
        s.leftArm.rotation.x = THREE.MathUtils.lerp(s.leftArm.rotation.x, -0.3, dt * 5);
        s.rightArm.rotation.x = THREE.MathUtils.lerp(s.rightArm.rotation.x, -0.3, dt * 5);
        s.bodyPivot.rotation.x = THREE.MathUtils.lerp(s.bodyPivot.rotation.x, 0.26, dt * 4);
      } else {
        // Calm idle watching/breathing
        s.root.position.y = s.baseY;
        const breathe = Math.sin(t * 2.1) * 0.025;
        s.bodyPivot.rotation.x = THREE.MathUtils.lerp(s.bodyPivot.rotation.x, 0.06 + breathe, dt * 3);
        const armRest = s.seated ? -0.65 : -0.12;
        s.leftArm.rotation.x = THREE.MathUtils.lerp(s.leftArm.rotation.x, armRest + Math.sin(t * 1.8) * 0.05, dt * 4);
        s.rightArm.rotation.x = THREE.MathUtils.lerp(s.rightArm.rotation.x, armRest - Math.sin(t * 1.8) * 0.05, dt * 4);
        s.leftArm.rotation.z = 0;
        s.rightArm.rotation.z = 0;
      }
    }
  }
}
