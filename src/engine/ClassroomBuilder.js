// Builds the complete immersive 3D school classroom around the hero fighting bench.
import * as THREE from 'three';
import {
  createDeskWoodTextures,
  createBoardTexture,
  createNotebookTexture,
  createFloorTexture,
  createSkyTexture,
} from './Textures.js';

export const ARENA = {
  width: 1.72,
  depth: 1.08,
  thickness: 0.048,
  topY: 0.78,
};

export class ClassroomBuilder {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'classroom_root';
    this.scene.add(this.root);

    this.fans = [];
    this.dustPoints = null;
    this.sunLight = null;
    this.hemiLight = null;
    this.ambientLight = null;
    this.lampLights = [];
    this.clockMinute = null;
    this.clockHour = null;
    this.heroDeskMesh = null;
    this.scenarioMeshes = [];
  }

  clear() {
    while (this.root.children.length > 0) {
      const child = this.root.children[0];
      this.root.remove(child);
    }
    this.fans = [];
    this.lampLights = [];
    this.dustPoints = null;
    this.sunLight = null;
    this.hemiLight = null;
    this.ambientLight = null;
    this.clockMinute = null;
    this.clockHour = null;
    this.heroDeskMesh = null;
  }

  build(scenario, quality = 'high') {
    this.clear();
    const p = scenario.palette;

    // Scene background & atmospheric fog
    this.scene.background = new THREE.Color(p.fogColor);
    this.scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity ?? 0.02);

    // Lighting
    this.ambientLight = new THREE.AmbientLight(p.ambientColor, p.ambientIntensity);
    this.root.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(p.hemiSky, p.hemiGround, p.hemiIntensity);
    this.root.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(p.sunColor, p.sunIntensity);
    this.sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);
    this.sunLight.castShadow = true;
    const shadowSize = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 22;
    this.sunLight.shadow.camera.left = -4.5;
    this.sunLight.shadow.camera.right = 4.5;
    this.sunLight.shadow.camera.top = 4.5;
    this.sunLight.shadow.camera.bottom = -4.5;
    this.sunLight.shadow.bias = -0.0005;
    this.root.add(this.sunLight);

    // Subtle rim/fill light on the arena so pens gleam beautifully
    const arenaFill = new THREE.PointLight('#fff8eb', 1.4, 5.5, 1.5);
    arenaFill.position.set(-1.1, 2.25, 1.2);
    this.root.add(arenaFill);

    // Build shared wood texture for the hero fighting desk
    const deskTex = createDeskWoodTextures(p.deskBase, p.deskDark, scenario.id.length * 7 + 3);
    const deskTopMat = new THREE.MeshStandardMaterial({
      map: deskTex.map,
      bumpMap: deskTex.bumpMap,
      bumpScale: 0.008,
      roughness: p.deskRoughness ?? 0.5,
      metalness: 0.05,
    });

    const sideWoodMat = new THREE.MeshStandardMaterial({
      color: p.deskDark,
      roughness: 0.65,
      metalness: 0.05,
    });

    const frameMat = new THREE.MeshStandardMaterial({
      color: p.deskFrame,
      roughness: 0.45,
      metalness: 0.65,
    });

    // 1) Room shell (floor, walls, ceiling)
    this.buildRoomShell(p);

    // 2) Hero fighting bench
    this.buildHeroBench(deskTopMat, sideWoodMat, frameMat);

    // 3) Desk props placed off the fighting plane (on lower shelf, floor corners, side mini-stool)
    this.buildArenaProps(p);

    // 4) Windows with sky backdrop & volumetric-style sunbeams
    this.buildWindowsAndSunbeams(p);

    // 5) Blackboard / Whiteboard + Teacher's Desk + Clock + Bulletin Board
    this.buildFrontAndSideWalls(p);

    // 6) Ceiling lamps & spinning fans
    this.buildCeilingFixtures(p);

    // 7) Surrounding classroom rows of desks & chairs
    this.buildSurroundingDesks(sideWoodMat, frameMat, p);

    // 8) Floating sunlit dust motes
    if (quality !== 'low') {
      this.buildDustMotes(p, quality === 'high' ? 180 : 90);
    }
  }

  buildRoomShell(p) {
    const floorTex = createFloorTexture(p.floorColor);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 12),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, metalness: 0.04 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.root.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: p.wallColor, roughness: 0.92, metalness: 0.0 });
    const wainscotMat = new THREE.MeshStandardMaterial({ color: p.wallLowerColor, roughness: 0.85, metalness: 0.02 });
    const roomW = 11.4;
    const roomD = 9.8;
    const roomH = 3.9;

    // Front wall (behind blackboard, z = -roomD/2)
    const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomH), wallMat);
    frontWall.position.set(0, roomH / 2, -roomD / 2);
    frontWall.receiveShadow = true;
    this.root.add(frontWall);

    const frontWain = new THREE.Mesh(new THREE.BoxGeometry(roomW, 1.15, 0.06), wainscotMat);
    frontWain.position.set(0, 0.575, -roomD / 2 + 0.03);
    this.root.add(frontWain);

    // Back wall (behind camera)
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomH), wallMat);
    backWall.position.set(0, roomH / 2, roomD / 2);
    backWall.rotation.y = Math.PI;
    this.root.add(backWall);

    // Right wall (window wall x = +roomW/2) - built around window openings
    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(roomD, roomH), wallMat);
    rightWall.position.set(roomW / 2, roomH / 2, 0);
    rightWall.rotation.y = -Math.PI / 2;
    this.root.add(rightWall);

    const rightWain = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, roomD), wainscotMat);
    rightWain.position.set(roomW / 2 - 0.03, 0.55, 0);
    this.root.add(rightWain);

    // Left wall (bulletin board wall x = -roomW/2)
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(roomD, roomH), wallMat);
    leftWall.position.set(-roomW / 2, roomH / 2, 0);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.receiveShadow = true;
    this.root.add(leftWall);

    const leftWain = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, roomD), wainscotMat);
    leftWain.position.set(-roomW / 2 + 0.03, 0.575, 0);
    this.root.add(leftWain);

    // Ceiling
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({ color: p.ceilingColor, roughness: 0.95 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, roomH, 0);
    this.root.add(ceiling);
  }

  buildHeroBench(deskTopMat, sideWoodMat, frameMat) {
    const group = new THREE.Group();
    group.name = 'hero_fighting_bench';

    const { width, depth, thickness, topY } = ARENA;

    // Main tabletop
    const topGeo = new THREE.BoxGeometry(width, thickness, depth);
    const materials = [
      sideWoodMat,
      sideWoodMat,
      deskTopMat, // +Y fighting surface
      sideWoodMat,
      sideWoodMat,
      sideWoodMat,
    ];
    const tabletop = new THREE.Mesh(topGeo, materials);
    tabletop.position.set(0, topY - thickness / 2, 0);
    tabletop.castShadow = true;
    tabletop.receiveShadow = true;
    group.add(tabletop);
    this.heroDeskMesh = tabletop;

    // Subtle brass corner brackets / rivets on the rim for tactile detail
    const boltMat = new THREE.MeshStandardMaterial({ color: '#c9a96e', roughness: 0.3, metalness: 0.85 });
    const boltGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.006, 12);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bolt = new THREE.Mesh(boltGeo, boltMat);
        bolt.position.set(sx * (width / 2 - 0.055), topY + 0.001, sz * (depth / 2 - 0.055));
        group.add(bolt);
      }
    }

    // Metal under-frame apron
    const apronH = 0.055;
    const apronY = topY - thickness - apronH / 2;
    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, apronH, 0.032), frameMat);
    frontApron.position.set(0, apronY, depth / 2 - 0.08);
    group.add(frontApron);
    const backApron = frontApron.clone();
    backApron.position.z = -(depth / 2 - 0.08);
    group.add(backApron);

    // Lower wooden book-storage shelf (visible from low camera angles)
    const shelfY = topY - 0.21;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(width - 0.22, 0.024, depth - 0.22), sideWoodMat);
    shelf.position.set(0, shelfY, 0);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    group.add(shelf);

    // Four sturdy legs
    const legH = topY - thickness;
    const legGeo = new THREE.BoxGeometry(0.05, legH, 0.05);
    const footGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.022, 12);
    const footMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.9 });

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lx = sx * (width / 2 - 0.09);
        const lz = sz * (depth / 2 - 0.09);
        const leg = new THREE.Mesh(legGeo, frameMat);
        leg.position.set(lx, legH / 2, lz);
        leg.castShadow = true;
        leg.receiveShadow = true;
        group.add(leg);

        const foot = new THREE.Mesh(footGeo, footMat);
        foot.position.set(lx, 0.011, lz);
        group.add(foot);
      }
    }

    // Side crossbars
    const barGeo = new THREE.BoxGeometry(0.03, 0.03, depth - 0.18);
    for (const sx of [-1, 1]) {
      const bar = new THREE.Mesh(barGeo, frameMat);
      bar.position.set(sx * (width / 2 - 0.09), 0.18, 0);
      group.add(bar);
    }

    // Attached bench seats (front & back slightly low so they don't obstruct sightlines)
    const benchSeatMat = sideWoodMat;
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.032, 0.28), benchSeatMat);
    seatBack.position.set(0, 0.44, -(depth / 2 + 0.36));
    seatBack.castShadow = true;
    seatBack.receiveShadow = true;
    group.add(seatBack);

    const benchLegGeo = new THREE.BoxGeometry(0.04, 0.44, 0.04);
    for (const sx of [-1, 1]) {
      const bl = new THREE.Mesh(benchLegGeo, frameMat);
      bl.position.set(sx * (width * 0.42), 0.22, -(depth / 2 + 0.36));
      bl.castShadow = true;
      group.add(bl);
    }

    this.root.add(group);
  }

  buildArenaProps(p) {
    const shelfY = ARENA.topY - 0.21 + 0.012;

    // Stacked textbooks on the lower shelf (never obstructing the fighting tabletop!)
    const bookColors = ['#b91c1c', '#1d4ed8', '#15803d', '#b45309'];
    let curY = shelfY;
    for (let i = 0; i < 3; i++) {
      const bh = 0.038;
      const bw = 0.36 - i * 0.02;
      const bd = 0.24 - i * 0.01;
      const book = new THREE.Group();
      const cover = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        new THREE.MeshStandardMaterial({ color: bookColors[i], roughness: 0.65 })
      );
      const pages = new THREE.Mesh(
        new THREE.BoxGeometry(bw - 0.012, bh - 0.008, bd - 0.012),
        new THREE.MeshStandardMaterial({ color: '#f5f0e1', roughness: 0.9 })
      );
      pages.position.x = 0.008;
      book.add(cover, pages);
      book.position.set(-0.42, curY + bh / 2, 0.05);
      book.rotation.y = (i - 1) * 0.14;
      this.root.add(book);
      curY += bh;
    }

    // Side stool / mini desk on the right holding props in view without blocking gameplay
    const propTableX = 1.48;
    const propTableZ = -0.58;
    const propTopY = 0.62;
    const stoolTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.035, 0.48),
      new THREE.MeshStandardMaterial({ color: p.deskBase, roughness: 0.6 })
    );
    stoolTop.position.set(propTableX, propTopY, propTableZ);
    stoolTop.castShadow = true;
    stoolTop.receiveShadow = true;
    this.root.add(stoolTop);

    const legMat = new THREE.MeshStandardMaterial({ color: p.deskFrame, roughness: 0.5, metalness: 0.6 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.035, propTopY, 0.035), legMat);
        leg.position.set(propTableX + sx * 0.28, propTopY / 2, propTableZ + sz * 0.18);
        this.root.add(leg);
      }
    }

    // Open ruled notebook on the side desk
    const nbTex = createNotebookTexture();
    const notebook = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.012, 0.24),
      new THREE.MeshStandardMaterial({ map: nbTex, roughness: 0.85 })
    );
    notebook.position.set(propTableX - 0.1, propTopY + 0.024, propTableZ + 0.04);
    notebook.rotation.y = -0.22;
    notebook.castShadow = true;
    this.root.add(notebook);

    // Classic yellow pencil resting on the side notebook
    const pencil = new THREE.Group();
    const pBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.5 })
    );
    pBody.rotation.z = Math.PI / 2;
    const pTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.008, 0.026, 6),
      new THREE.MeshStandardMaterial({ color: '#deb887', roughness: 0.7 })
    );
    pTip.rotation.z = -Math.PI / 2;
    pTip.position.x = 0.113;
    const pEraser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0082, 0.0082, 0.022, 12),
      new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.85 })
    );
    pEraser.rotation.z = Math.PI / 2;
    pEraser.position.x = -0.11;
    pencil.add(pBody, pTip, pEraser);
    pencil.position.set(propTableX - 0.06, propTopY + 0.036, propTableZ + 0.08);
    pencil.rotation.y = 0.35;
    this.root.add(pencil);

    // Water bottle on side desk
    const bottle = new THREE.Group();
    const bBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.19, 18),
      new THREE.MeshPhysicalMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.72,
        roughness: 0.12,
        transmission: 0.45,
      })
    );
    bBody.position.y = 0.095;
    bBody.castShadow = true;
    const bCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.024, 0.032, 16),
      new THREE.MeshStandardMaterial({ color: '#0369a1', roughness: 0.35 })
    );
    bCap.position.y = 0.205;
    bottle.add(bBody, bCap);
    bottle.position.set(propTableX + 0.2, propTopY + 0.018, propTableZ - 0.1);
    this.root.add(bottle);

    // School backpack leaning against the hero desk leg on the left floor
    const bag = new THREE.Group();
    const bagMat = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.82 });
    const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.18), bagMat);
    bagBody.position.y = 0.2;
    bagBody.castShadow = true;
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.16, 0.06),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.75 })
    );
    pocket.position.set(0, 0.13, 0.11);
    bag.add(bagBody, pocket);
    bag.position.set(-1.12, 0, -0.2);
    bag.rotation.set(-0.18, 0.55, 0.08);
    this.root.add(bag);

    // Tiny metal eraser & ruler sitting on the lower shelf
    const ruler = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.008, 0.045),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.75, roughness: 0.25 })
    );
    ruler.position.set(0.36, shelfY + 0.006, 0.12);
    ruler.rotation.y = -0.35;
    this.root.add(ruler);
  }

  buildWindowsAndSunbeams(p) {
    const skyTex = createSkyTexture(p.skyTop, p.skyBottom);
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    const frameMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.65 });

    const windowPositions = [-2.4, 0.2, 2.8];
    const xPos = 5.66;

    for (const wz of windowPositions) {
      const win = new THREE.Group();
      // Bright sky glass
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.85), skyMat);
      glass.rotation.y = -Math.PI / 2;
      glass.position.x = 0.01;
      win.add(glass);

      // Outer frame
      const hBarTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.88), frameMat);
      hBarTop.position.set(-0.02, 0.94, 0);
      const hBarBot = hBarTop.clone();
      hBarBot.position.y = -0.94;
      const vBarL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.94, 0.08), frameMat);
      vBarL.position.set(-0.02, 0, -0.9);
      const vBarR = vBarL.clone();
      vBarR.position.z = 0.9;
      // Mullion crossbars
      const midV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.88, 0.05), frameMat);
      midV.position.set(-0.02, 0, 0);
      const midH = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 1.86), frameMat);
      midH.position.set(-0.02, 0.12, 0);

      win.add(hBarTop, hBarBot, vBarL, vBarR, midV, midH);
      win.position.set(xPos, 2.15, wz);
      this.root.add(win);

      // Soft angled sunbeam cone pouring into the classroom
      const beamMat = new THREE.MeshBasicMaterial({
        color: p.sunColor,
        transparent: true,
        opacity: p.lampGlow > 0.8 ? 0.035 : 0.075,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beamGeo = new THREE.ConeGeometry(1.15, 6.4, 4, 1, true);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(xPos - 2.4, 1.55, wz);
      beam.rotation.z = 1.18;
      beam.rotation.y = 0.12;
      this.root.add(beam);
    }
  }

  buildFrontAndSideWalls(p) {
    // Blackboard / Whiteboard on front wall
    const boardTex = createBoardTexture(p.boardBg, p.boardType, p.boardLines);
    const boardW = 4.6;
    const boardH = 2.05;
    const boardZ = -4.83;

    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(boardW, boardH),
      new THREE.MeshStandardMaterial({
        map: boardTex,
        roughness: p.boardType === 'whiteboard' ? 0.18 : 0.88,
        metalness: p.boardType === 'whiteboard' ? 0.08 : 0.0,
      })
    );
    board.position.set(0, 2.05, boardZ);
    board.receiveShadow = true;
    this.root.add(board);

    // Frame around board
    const fMat = new THREE.MeshStandardMaterial({ color: p.boardFrame, roughness: 0.55 });
    const fThick = 0.09;
    const topF = new THREE.Mesh(new THREE.BoxGeometry(boardW + fThick * 2, fThick, 0.08), fMat);
    topF.position.set(0, 2.05 + boardH / 2 + fThick / 2, boardZ);
    const botF = new THREE.Mesh(new THREE.BoxGeometry(boardW + fThick * 2, 0.08, 0.18), fMat);
    botF.position.set(0, 2.05 - boardH / 2 - 0.04, boardZ + 0.05);
    const leftF = new THREE.Mesh(new THREE.BoxGeometry(fThick, boardH, 0.08), fMat);
    leftF.position.set(-boardW / 2 - fThick / 2, 2.05, boardZ);
    const rightF = leftF.clone();
    rightF.position.x = boardW / 2 + fThick / 2;
    this.root.add(topF, botF, leftF, rightF);

    // Wooden duster & chalk sticks on ledge
    const duster = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.06, 0.07),
      new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.7 })
    );
    duster.position.set(-0.9, 1.03, boardZ + 0.08);
    this.root.add(duster);

    // Analog wall clock above the blackboard
    const clock = new THREE.Group();
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.05, 24),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.5 })
    );
    rim.rotation.x = Math.PI / 2;
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.21, 24),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 })
    );
    face.position.z = 0.028;
    const minHand = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 0.16, 0.01),
      new THREE.MeshStandardMaterial({ color: '#0f172a' })
    );
    minHand.geometry.translate(0, 0.07, 0);
    minHand.position.z = 0.036;
    const hrHand = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.11, 0.01),
      new THREE.MeshStandardMaterial({ color: '#dc2626' })
    );
    hrHand.geometry.translate(0, 0.045, 0);
    hrHand.position.z = 0.038;
    clock.add(rim, face, minHand, hrHand);
    clock.position.set(0, 3.45, -4.83);
    this.root.add(clock);
    this.clockMinute = minHand;
    this.clockHour = hrHand;

    // Teacher's desk far ahead in front of board
    const tdGroup = new THREE.Group();
    const tdMat = new THREE.MeshStandardMaterial({ color: p.deskDark, roughness: 0.62 });
    const tdTop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.72), tdMat);
    tdTop.position.y = 0.76;
    tdTop.castShadow = true;
    const tdBody = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.72, 0.62), tdMat);
    tdBody.position.y = 0.36;
    tdBody.castShadow = true;
    tdGroup.add(tdTop, tdBody);
    tdGroup.position.set(-1.35, 0, -3.7);
    this.root.add(tdGroup);

    // Cork bulletin board on the left wall
    const cork = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 1.4, 2.3),
      new THREE.MeshStandardMaterial({ color: '#b5835a', roughness: 0.92 })
    );
    cork.position.set(-5.64, 2.0, -0.5);
    this.root.add(cork);

    const noteColors = ['#fef08a', '#bae6fd', '#fecdd3', '#bbf7d0'];
    for (let i = 0; i < 4; i++) {
      const note = new THREE.Mesh(
        new THREE.PlaneGeometry(0.38, 0.46),
        new THREE.MeshStandardMaterial({ color: noteColors[i], roughness: 0.9 })
      );
      note.rotation.y = Math.PI / 2;
      note.position.set(-5.60, 2.05 + (i % 2 === 0 ? 0.2 : -0.22), -1.25 + i * 0.52);
      this.root.add(note);
    }
  }

  buildCeilingFixtures(p) {
    // Two ceiling fans
    for (const fz of [-1.8, 1.4]) {
      const fan = new THREE.Group();
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.42, 10),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4 })
      );
      rod.position.y = -0.21;
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.5, roughness: 0.35 })
      );
      hub.position.y = -0.44;
      const bladesGroup = new THREE.Group();
      bladesGroup.position.y = -0.44;
      const bladeMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.4 });
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.015, 0.12), bladeMat);
        blade.position.x = 0.52;
        const pivot = new THREE.Group();
        pivot.rotation.y = (b * Math.PI * 2) / 3;
        pivot.add(blade);
        bladesGroup.add(pivot);
      }
      fan.add(rod, hub, bladesGroup);
      fan.position.set(0, 3.88, fz);
      this.root.add(fan);
      this.fans.push(bladesGroup);
    }

    // Overhead glowing lamps / tube fixtures
    const lampMat = new THREE.MeshStandardMaterial({
      color: p.lampColor,
      emissive: new THREE.Color(p.lampColor),
      emissiveIntensity: 0.4 + p.lampGlow * 1.6,
      roughness: 0.25,
    });

    for (const lx of [-2.4, 2.4]) {
      for (const lz of [-2.0, 1.2]) {
        const fixture = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.16), lampMat);
        fixture.position.set(lx, 3.82, lz);
        this.root.add(fixture);

        if (p.lampGlow > 0.55) {
          const pl = new THREE.PointLight(p.lampColor, p.lampGlow * 2.2, 8.5, 1.8);
          pl.position.set(lx, 3.5, lz);
          this.root.add(pl);
          this.lampLights.push(pl);
        }
      }
    }
  }

  buildSurroundingDesks(woodMat, frameMat, p) {
    // Rows of smaller background desks around the room so it feels like a real classroom
    const deskPositions = [
      [-2.75, -1.85], [-2.75, 0.05], [-2.75, 1.95],
      [2.85, -1.85], [2.85, 0.05], [2.85, 1.95],
      [0.0, -2.55],
    ];

    for (const [dx, dz] of deskPositions) {
      const d = new THREE.Group();
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.04, 0.62), woodMat);
      top.position.y = 0.72;
      top.castShadow = true;
      top.receiveShadow = true;
      d.add(top);

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.7, 0.036), frameMat);
          leg.position.set(sx * 0.52, 0.35, sz * 0.24);
          d.add(leg);
        }
      }

      // Matching chair
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.032, 0.4), woodMat);
      seat.position.set(0, 0.42, 0.5);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.03), woodMat);
      back.position.set(0, 0.65, 0.69);
      d.add(seat, back);
      for (const sx of [-1, 1]) {
        const cleg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.03), frameMat);
        cleg.position.set(sx * 0.17, 0.21, 0.34);
        const clegB = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 0.03), frameMat);
        clegB.position.set(sx * 0.17, 0.36, 0.69);
        d.add(cleg, clegB);
      }

      // Random notebook on background desk
      const nb = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.015, 0.18),
        new THREE.MeshStandardMaterial({ color: p.accentUi, roughness: 0.75 })
      );
      nb.position.set((Math.sin(dx * 3) * 0.22), 0.75, 0.02);
      nb.rotation.y = Math.cos(dz * 5) * 0.3;
      d.add(nb);

      d.position.set(dx, 0, dz);
      this.root.add(d);
    }
  }

  buildDustMotes(p, count = 150) {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 8.5;
      positions[i * 3 + 1] = 0.6 + Math.random() * 2.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 6.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: p.sunColor,
      size: 0.026,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.root.add(this.dustPoints);
  }

  update(dt, elapsed) {
    // Gently spin ceiling fans
    for (const blades of this.fans) {
      blades.rotation.y += dt * 1.9;
    }
    // Live wall clock motion
    if (this.clockMinute && this.clockHour) {
      const now = new Date();
      const mins = now.getMinutes() + now.getSeconds() / 60;
      const hrs = (now.getHours() % 12) + mins / 60;
      this.clockMinute.rotation.z = -(mins / 60) * Math.PI * 2;
      this.clockHour.rotation.z = -(hrs / 12) * Math.PI * 2;
    }
    // Drift dust motes in sunlight
    if (this.dustPoints) {
      this.dustPoints.position.y = Math.sin(elapsed * 0.25) * 0.08;
      this.dustPoints.position.x = Math.cos(elapsed * 0.18) * 0.06;
    }
  }
}
