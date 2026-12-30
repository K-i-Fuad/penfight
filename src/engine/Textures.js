// Procedural high-resolution PBR CanvasTexture generators for classroom surfaces.
import * as THREE from 'three';

function hash(n) {
  const x = Math.sin(n) * 43758.5453123;
  return x - Math.floor(x);
}

export function createDeskWoodTextures(baseHex = '#a96e3d', darkHex = '#6f4221', seed = 1) {
  const w = 1024;
  const h = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Subtle horizontal wood planks
  const plankCount = 4;
  const plankH = h / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    const toneShift = (hash(seed * 13 + p * 7) - 0.5) * 18;
    ctx.fillStyle = toneShift > 0 ? `rgba(255,240,210,${toneShift / 255})` : `rgba(30,15,5,${-toneShift / 255})`;
    ctx.fillRect(0, y0, w, plankH);

    // Grain fibers
    for (let i = 0; i < 110; i++) {
      const y = y0 + hash(seed * 91 + p * 100 + i * 3) * plankH;
      const alpha = 0.04 + hash(i * 17 + p * 31) * 0.14;
      ctx.strokeStyle = i % 3 === 0 ? darkHex : 'rgba(255, 224, 180, 0.25)';
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 0.6 + hash(i * 11) * 1.8;
      ctx.beginPath();
      const waveAmp = 1.5 + hash(i * 5 + p) * 3.5;
      const waveFreq = 0.004 + hash(i * 9) * 0.008;
      const phase = hash(i * 23 + p) * Math.PI * 2;
      for (let x = 0; x <= w; x += 24) {
        const yy = y + Math.sin(x * waveFreq + phase) * waveAmp;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();

      bCtx.strokeStyle = i % 2 === 0 ? 'rgba(90,90,90,0.22)' : 'rgba(165,165,165,0.18)';
      bCtx.lineWidth = 1;
      bCtx.beginPath();
      bCtx.moveTo(0, y);
      bCtx.lineTo(w, y);
      bCtx.stroke();
    }
    ctx.globalAlpha = 1;

    // Plank seam
    if (p > 0) {
      ctx.fillStyle = 'rgba(25,12,5,0.38)';
      ctx.fillRect(0, y0 - 1, w, 2);
      bCtx.fillStyle = '#202020';
      bCtx.fillRect(0, y0 - 1.5, w, 3);
    }
  }

  // Wood knots
  for (let k = 0; k < 5; k++) {
    const kx = 90 + hash(seed * 33 + k * 17) * (w - 180);
    const ky = 50 + hash(seed * 41 + k * 29) * (h - 100);
    const rx = 16 + hash(k * 7) * 20;
    const ry = 6 + hash(k * 11) * 7;
    const grad = ctx.createRadialGradient(kx, ky, 1, kx, ky, rx);
    grad.addColorStop(0, 'rgba(40,20,8,0.55)');
    grad.addColorStop(0.55, 'rgba(60,32,14,0.22)');
    grad.addColorStop(1, 'rgba(60,32,14,0)');
    ctx.fillStyle = grad;
    ctx.save();
    ctx.translate(kx, ky);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Authentic school-desk scratches & faint ink marks
  for (let s = 0; s < 55; s++) {
    const sx = hash(seed * 7 + s * 19) * w;
    const sy = hash(seed * 11 + s * 23) * h;
    const len = 10 + hash(s * 13) * 55;
    const ang = (hash(s * 29) - 0.5) * 0.9;
    ctx.strokeStyle = s % 4 === 0 ? 'rgba(255,238,205,0.22)' : 'rgba(38,20,8,0.18)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctx.stroke();

    bCtx.strokeStyle = 'rgba(45,45,45,0.45)';
    bCtx.lineWidth = 0.8;
    bCtx.beginPath();
    bCtx.moveTo(sx, sy);
    bCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    bCtx.stroke();
  }

  // Faint arena center line carved/drawn with pencil!
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(w / 2, 24);
  ctx.lineTo(w / 2, h - 24);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Subtle blue ink doodle in one corner
  ctx.save();
  ctx.strokeStyle = 'rgba(30, 58, 138, 0.14)';
  ctx.lineWidth = 1.6;
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillStyle = 'rgba(30, 58, 138, 0.13)';
  ctx.fillText('A+  Pen Fight', 42, h - 38);
  ctx.beginPath();
  ctx.moveTo(w - 150, 48);
  ctx.lineTo(w - 110, 44);
  ctx.lineTo(w - 130, 74);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Soft edge vignette on the tabletop
  const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, w * 0.62);
  vig.addColorStop(0, 'rgba(255,255,255,0.06)');
  vig.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

export function createBoardTexture(bgHex = '#1f4433', boardType = 'chalk', lines = []) {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  // Dust / smudge patches
  for (let i = 0; i < 40; i++) {
    const x = hash(i * 19 + 5) * w;
    const y = hash(i * 31 + 3) * h;
    const r = 40 + hash(i * 13) * 140;
    const grad = ctx.createRadialGradient(x, y, 5, x, y, r);
    if (boardType === 'whiteboard') {
      grad.addColorStop(0, 'rgba(148,163,184,0.10)');
      grad.addColorStop(1, 'rgba(148,163,184,0)');
    } else {
      grad.addColorStop(0, 'rgba(240,248,242,0.075)');
      grad.addColorStop(1, 'rgba(240,248,242,0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // Faint border lines
  ctx.strokeStyle = boardType === 'whiteboard' ? 'rgba(51,65,85,0.16)' : 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  // Board writing
  const textColor = boardType === 'whiteboard' ? '#1e293b' : '#eef7f0';
  const accentColor = boardType === 'whiteboard' ? '#2563eb' : '#fde68a';

  if (lines[0]) {
    ctx.fillStyle = accentColor;
    ctx.font = 'bold 52px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lines[0], w / 2, 118);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = textColor;
  ctx.font = '34px Georgia, serif';
  for (let i = 1; i < lines.length; i++) {
    ctx.globalAlpha = i === lines.length - 1 ? 0.95 : 0.78;
    if (i === lines.length - 1) {
      ctx.fillStyle = boardType === 'whiteboard' ? '#dc2626' : '#fca5a5';
      ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
    }
    ctx.fillText(lines[i], 78, 175 + i * 74);
  }
  ctx.globalAlpha = 1;

  // Quick chalk triangle diagram on the right
  ctx.strokeStyle = boardType === 'whiteboard' ? 'rgba(37,99,235,0.5)' : 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(740, 390);
  ctx.lineTo(930, 390);
  ctx.lineTo(740, 220);
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createNotebookTexture() {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#faf6ee';
  ctx.fillRect(0, 0, w, h);

  // Center fold shadow
  const fold = ctx.createLinearGradient(w / 2 - 22, 0, w / 2 + 22, 0);
  fold.addColorStop(0, 'rgba(0,0,0,0)');
  fold.addColorStop(0.5, 'rgba(0,0,0,0.18)');
  fold.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fold;
  ctx.fillRect(w / 2 - 22, 0, 44, h);

  // Ruled lines
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.45)';
  ctx.lineWidth = 1.5;
  for (let y = 44; y < h - 20; y += 22) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(w - 16, y);
    ctx.stroke();
  }

  // Red margins
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, 0);
  ctx.lineTo(56, h);
  ctx.moveTo(w / 2 + 34, 0);
  ctx.lineTo(w / 2 + 34, h);
  ctx.stroke();

  // Handwritten doodles
  ctx.fillStyle = 'rgba(30, 58, 138, 0.65)';
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText('Notes: Ch. 5', 66, 62);
  ctx.fillText('Score: 1 - 0', w / 2 + 48, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFloorTexture(baseHex = '#8d735b') {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  const grid = 4;
  const tile = w / grid;
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const shade = (hash(gx * 17 + gy * 31) - 0.5) * 18;
      ctx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 255})` : `rgba(0,0,0,${-shade / 255})`;
      ctx.fillRect(gx * tile + 1, gy * tile + 1, tile - 2, tile - 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx * tile, gy * tile, tile, tile);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 5);
  return tex;
}

export function createSkyTexture(topHex = '#60a5fa', bottomHex = '#fef3c7') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.75, bottomHex);
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
