import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createBrickFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#b9583e';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle brick courses
  ctx.fillStyle = '#a44830';
  for (let y = 0; y < 512; y += 16) {
    ctx.fillRect(0, y, 512, 2);
    const offset = (y / 16) % 2 === 0 ? 0 : 16;
    for (let x = offset; x < 512; x += 32) {
      ctx.fillRect(x, y, 2, 16);
    }
  }

  // Horizontal concrete floor bands
  ctx.fillStyle = '#e7e2da';
  [0, 170, 340].forEach((y) => {
    ctx.fillRect(0, y, 512, 16);
  });

  // Recessed glass window bays
  for (let row = 0; row < 3; row++) {
    const wy = row * 170 + 36;
    for (let col = 0; col < 6; col++) {
      const wx = 26 + col * 82;
      ctx.fillStyle = '#e7e2da';
      ctx.fillRect(wx - 4, wy - 4, 52, 98);
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(wx, wy, 44, 90);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.32)';
      ctx.fillRect(wx + 4, wy + 4, 16, 82);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createModernWhiteFacadeTexture(
  maxAnisotropy: number,
  accentColor = '#2563eb'
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#eef2f6';
  ctx.fillRect(0, 0, 512, 512);

  // Horizontal spandrel bands
  ctx.fillStyle = '#cbd5e1';
  [0, 170, 340].forEach((y) => {
    ctx.fillRect(0, y, 512, 20);
  });
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 20, 512, 5);
  ctx.fillRect(0, 190, 512, 5);
  ctx.fillRect(0, 360, 512, 5);

  // Ribbon glass windows
  for (let row = 0; row < 3; row++) {
    const wy = row * 170 + 42;
    for (let col = 0; col < 5; col++) {
      const wx = 24 + col * 96;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(wx - 3, wy - 3, 76, 94);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(wx, wy, 70, 88);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.38)';
      ctx.fillRect(wx + 4, wy + 4, 24, 80);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGrassGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#4e7c3e';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle mowed lawn stripes
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(0, i * 32, 512, 32);
  }

  // Organic grain
  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    ctx.fillStyle = i % 3 === 0 ? '#5c8d49' : '#436c34';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPlaygroundTurfTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 640);
  // Running track surround
  ctx.fillStyle = '#b4533c';
  ctx.fillRect(0, 0, 1024, 640);

  // Track lane ovals
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 3;
  for (let lane = 0; lane < 4; lane++) {
    const pad = 28 + lane * 18;
    ctx.beginPath();
    ctx.roundRect(pad, pad, 1024 - pad * 2, 640 - pad * 2, 200 - lane * 14);
    ctx.stroke();
  }

  // Inner turf pitch
  ctx.fillStyle = '#2e7d32';
  ctx.beginPath();
  ctx.roundRect(110, 108, 804, 424, 130);
  ctx.fill();

  // Mowed stripes on pitch
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(110, 108, 804, 424, 130);
  ctx.clip();
  for (let x = 110; x < 914; x += 48) {
    ctx.fillStyle = ((x - 110) / 48) % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(x, 108, 48, 424);
  }
  ctx.restore();

  // Pitch markings
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.strokeRect(180, 150, 664, 340);
  ctx.beginPath();
  ctx.moveTo(512, 150);
  ctx.lineTo(512, 490);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(512, 320, 56, 0, Math.PI * 2);
  ctx.stroke();

  // Penalty boxes
  ctx.strokeRect(180, 235, 76, 170);
  ctx.strokeRect(768, 235, 76, 170);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#475569';
  for (let i = 0; i < 600; i++) {
    ctx.fillRect((i * 47) % 256, (i * 89) % 256, 2, 2);
  }
  // Dashed centerline
  ctx.fillStyle = '#e2e8f0';
  for (let y = 8; y < 256; y += 36) {
    ctx.fillRect(125, y, 6, 18);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}
