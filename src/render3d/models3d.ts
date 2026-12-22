import * as THREE from 'three';
import { BLUE_PEGBOARD_WALL } from '../data/frtlabPlan';
import type { CatalogItem } from '../data/types';

export interface SharedTextures {
  floor: THREE.CanvasTexture;
  ceiling: THREE.CanvasTexture;
  rollerBlind: THREE.CanvasTexture;
  venetianBlind: THREE.CanvasTexture;
  birchDoor: THREE.CanvasTexture;
  bluePegboard: THREE.CanvasTexture;
  yellowCabFront: THREE.CanvasTexture;
  purplePillar: THREE.CanvasTexture;
  fibreSeek: THREE.CanvasTexture;
  checkerboard: THREE.CanvasTexture;
  perforatedMetal: THREE.CanvasTexture;
  chillerDisplay: THREE.CanvasTexture;
}

let cachedTextures: SharedTextures | null = null;
const matCache = new Map<string, THREE.MeshStandardMaterial>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toTexture(
  canvas: HTMLCanvasElement,
  repeat?: [number, number],
  anisotropy = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

function createFloorTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#dfe1dc';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle micro-speckle for realistic matte epoxy finish
  for (let i = 0; i < 2400; i++) {
    const x = (i * 97) % 512;
    const y = (i * 211 + Math.floor(i / 5) * 17) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(130,138,136,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }
  // Very faint architectural expansion joint lines
  ctx.strokeStyle = 'rgba(165, 172, 168, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 510, 510);
  return toTexture(c, [1, 1]);
}

function createCeilingTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#f3f4f0';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle mineral fiber texture
  for (let i = 0; i < 1600; i++) {
    const x = (i * 73) % 512;
    const y = (i * 151) % 512;
    ctx.fillStyle = 'rgba(180,186,184,0.16)';
    ctx.fillRect(x, y, 2, 2);
  }
  // Crisp 60x60 T-bar ceiling grid lines (2x2 tiles per repeat)
  ctx.strokeStyle = '#cfd5d7';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(512, 0);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 512);
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.stroke();
  return toTexture(c, [1, 1]);
}

function createRollerBlindTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#969ca4');
  grad.addColorStop(0.5, '#9ea3aa');
  grad.addColorStop(1, '#aaafb6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 512; y += 4) {
    ctx.fillRect(0, y, 256, 1);
  }
  ctx.fillStyle = 'rgba(40,48,56,0.03)';
  for (let x = 0; x < 256; x += 6) {
    ctx.fillRect(x, 0, 1, 512);
  }
  return toTexture(c);
}

function createVenetianBlindTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#dce0e3';
  ctx.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 10) {
    ctx.fillStyle = '#e7ebee';
    ctx.fillRect(0, y, 256, 6);
    ctx.fillStyle = '#b4bcc4';
    ctx.fillRect(0, y + 6, 256, 2);
    ctx.fillStyle = '#9aa3ac';
    ctx.fillRect(0, y + 8, 256, 2);
  }
  // Vertical ladder tapes
  ctx.fillStyle = 'rgba(130,138,146,0.55)';
  ctx.fillRect(58, 0, 4, 512);
  ctx.fillRect(194, 0, 4, 512);
  return toTexture(c, [1, 1]);
}

function createBirchDoorTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 1024);
  ctx.fillStyle = '#d9c89f';
  ctx.fillRect(0, 0, 512, 1024);
  for (let x = 0; x < 512; x += 3) {
    const v = Math.sin(x * 0.14) * 0.5 + Math.cos(x * 0.05) * 0.5;
    ctx.fillStyle = v > 0 ? 'rgba(255,248,228,0.12)' : 'rgba(145,120,76,0.10)';
    ctx.fillRect(x, 0, 2, 1024);
  }
  // Subtle perimeter molding frame
  ctx.strokeStyle = 'rgba(140,118,78,0.38)';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 476, 988);
  return toTexture(c);
}

function createBluePegboardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(2048, 1024);
  // Vibrant luminous royal/cobalt blue painted steel pegboard wall (matching t134.jpg!)
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, '#346fd8');
  grad.addColorStop(0.45, '#2c64cc');
  grad.addColorStop(1, '#2558ba');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 1024);

  // Subtle glossy overhead ceiling-LED sheen strips on the painted metal (like t134.jpg!)
  const sheenCenters = [320, 760, 1180, 1580, 1880];
  for (const scx of sheenCenters) {
    const sg = ctx.createRadialGradient(scx, 220, 15, scx, 220, 220);
    sg.addColorStop(0, 'rgba(220, 238, 255, 0.24)');
    sg.addColorStop(0.45, 'rgba(170, 210, 255, 0.10)');
    sg.addColorStop(1, 'rgba(170, 210, 255, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(scx - 220, 20, 440, 420);
  }

  // Subtle vertical panel seams (10 panels across 690 cm)
  const panelCount = 10;
  const pw = 2048 / panelCount;
  for (let i = 1; i < panelCount; i++) {
    const x = Math.round(i * pw);
    ctx.fillStyle = 'rgba(14, 42, 106, 0.36)';
    ctx.fillRect(x - 2, 0, 3, 1024);
    ctx.fillStyle = 'rgba(155, 202, 255, 0.26)';
    ctx.fillRect(x + 1, 0, 2, 1024);
  }

  // Regular perforated pegboard holes across the entire blue wall
  ctx.fillStyle = 'rgba(14, 42, 102, 0.52)';
  for (let y = 18; y < 1008; y += 16) {
    for (let x = 14; x < 2036; x += 16) {
      // Skip hole dots over the top center signboard region
      if (y < 168 && x > 565 && x < 1485) continue;
      ctx.fillRect(x, y, 4, 4);
    }
  }

  // Flanking top square fascia plates (as seen in reference t134.jpg)
  const drawPlate = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = 'rgba(12, 34, 88, 0.30)';
    ctx.fillRect(x + 6, y + 8, w, h);
    ctx.fillStyle = '#3671db';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(165, 210, 255, 0.42)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  };
  drawPlate(310, 14, 175, 130);
  drawPlate(1555, 14, 180, 130);

  // Top center raised signboard: 「未来科创工坊」
  const bx = 576;
  const by = 14;
  const bw = 896;
  const bh = 148;
  ctx.fillStyle = 'rgba(10, 28, 76, 0.42)';
  ctx.fillRect(bx + 8, by + 10, bw, bh);
  const signGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
  signGrad.addColorStop(0, '#3c79e3');
  signGrad.addColorStop(1, '#316bd4');
  ctx.fillStyle = signGrad;
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = 'rgba(175, 218, 255, 0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(bx + 2, by + 2, bw - 4, bh - 4);

  // Large crisp bold white calligraphy text「未来科创工坊」
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(10, 30, 82, 0.42)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 4;
  ctx.font = '700 118px "KaiTi", "STKaiti", "FangSong", "PingFang SC", "Microsoft YaHei", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = ['未', '来', '科', '创', '工', '坊'];
  const startX = bx + 98;
  const stepX = (bw - 196) / (chars.length - 1);
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, startX + idx * stepX, by + bh * 0.54);
  });
  ctx.restore();

  return toTexture(c, undefined, 8);
}

function createYellowCabFrontTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#f0d41a';
  ctx.fillRect(0, 0, 512, 512);

  // Outer door reveal frame
  ctx.strokeStyle = '#c9ac0c';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 484, 484);

  // Center double-door vertical gap
  ctx.fillStyle = '#807010';
  ctx.fillRect(253, 20, 6, 472);

  // Top controller & status indicators (matches t082.jpg)
  ctx.fillStyle = '#20262b';
  ctx.fillRect(36, 30, 32, 34);
  ctx.fillStyle = '#262b30';
  ctx.fillRect(108, 36, 26, 22);
  ctx.fillStyle = '#1b1f23';
  ctx.beginPath();
  ctx.arc(215, 46, 7, 0, Math.PI * 2);
  ctx.arc(290, 46, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38a169';
  ctx.fillRect(42, 38, 20, 12);

  // Left door: white warning placard with orange hazard triangle
  ctx.fillStyle = '#f5f6f7';
  ctx.fillRect(72, 118, 134, 152);
  ctx.strokeStyle = '#d4d8dc';
  ctx.lineWidth = 3;
  ctx.strokeRect(72, 118, 134, 152);

  ctx.fillStyle = '#d85c28';
  ctx.beginPath();
  ctx.moveTo(139, 136);
  ctx.lineTo(186, 232);
  ctx.lineTo(92, 232);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff5ea';
  ctx.fillRect(134, 170, 10, 32);
  ctx.fillRect(134, 210, 10, 10);

  ctx.fillStyle = '#c84b20';
  ctx.fillRect(88, 246, 102, 10);

  // Lower yellow lightning warning triangle on left door
  ctx.strokeStyle = '#363218';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(139, 326);
  ctx.lineTo(174, 388);
  ctx.lineTo(104, 388);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#2b2814';
  ctx.beginPath();
  ctx.moveTo(143, 344);
  ctx.lineTo(128, 368);
  ctx.lineTo(141, 368);
  ctx.lineTo(135, 382);
  ctx.lineTo(152, 361);
  ctx.lineTo(139, 361);
  ctx.closePath();
  ctx.fill();

  // Right door: black lock handle + small red/white vent badge
  ctx.fillStyle = '#1b2026';
  ctx.fillRect(284, 322, 38, 42);
  ctx.fillStyle = '#3a4149';
  ctx.fillRect(290, 328, 26, 28);
  ctx.fillStyle = '#2d3338';
  ctx.fillRect(310, 185, 58, 10);

  // Bottom vent louvers
  ctx.fillStyle = '#736514';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(62, 444 + i * 9, 110, 4);
    ctx.fillRect(340, 444 + i * 9, 110, 4);
  }

  return toTexture(c, undefined, 8);
}

function createPurplePillarTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 1024);
  // Rich purple-indigo gradient matching t094.jpg
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, '#5035b5');
  grad.addColorStop(0.49, '#41289b');
  grad.addColorStop(0.51, '#4c30ad');
  grad.addColorStop(1, '#362086');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 1024);

  // Mid-height stacked box horizontal seam
  ctx.fillStyle = 'rgba(20, 10, 52, 0.48)';
  ctx.fillRect(0, 508, 512, 8);

  // Subtle decorative stars & dots
  ctx.fillStyle = 'rgba(255, 232, 130, 0.65)';
  const stars: [number, number, number][] = [
    [62, 92, 6], [440, 260, 7], [88, 430, 5], [412, 625, 6], [96, 860, 6], [420, 910, 5],
  ];
  for (const [sx, sy, sr] of stars) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Upper box cute rainbow arch + smiling yellow sun (top right)
  const rcx = 360;
  const rcy = 186;
  const rainbowColors = ['#ff5f6d', '#ffa73b', '#ffdf4d', '#54d17a', '#4da3ff'];
  rainbowColors.forEach((col, i) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(rcx, rcy, 74 - i * 10, Math.PI, Math.PI * 2);
    ctx.stroke();
  });
  ctx.fillStyle = '#ffe152';
  ctx.beginPath();
  ctx.arc(432, 138, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Upper box main banner: 「青春不散场 / 来日再方长」
  ctx.save();
  ctx.translate(256, 286);
  ctx.rotate(-0.07);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px "PingFang SC", "Microsoft YaHei", "SimHei", sans-serif';
  ctx.lineJoin = 'round';

  // White sticker outline + purple stroke + bright white/yellow fill
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 18;
  ctx.strokeText('青春不散场', 0, -40);
  ctx.strokeText('来日再方长', 0, 46);

  ctx.strokeStyle = '#251468';
  ctx.lineWidth = 8;
  ctx.strokeText('青春不散场', 0, -40);
  ctx.strokeText('来日再方长', 0, 46);

  ctx.fillStyle = '#ffffff';
  ctx.fillText('青春不散场', 0, -40);
  ctx.fillText('来日再方长', 0, 46);

  // Highlight 「来日」 in warm sunny yellow just like the real prop
  ctx.fillStyle = '#ffe44d';
  ctx.fillText('来日', -108, 46);
  ctx.restore();

  // Lower box cloud badge: 「我们毕业了」
  ctx.save();
  ctx.translate(256, 748);
  ctx.rotate(-0.05);
  ctx.fillStyle = '#261466';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(0, 0, 178, 92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 54px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#ffe55c';
  ctx.fillText('我们', -34, -22);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('毕业了', 16, 32);
  ctx.restore();

  return toTexture(c, undefined, 8);
}

function createFibreSeekTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#f2f4f6';
  ctx.fillRect(0, 0, 512, 128);
  // Wireframe icon on left
  ctx.strokeStyle = '#2a3138';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(64, 34);
  ctx.lineTo(94, 52);
  ctx.lineTo(94, 86);
  ctx.lineTo(64, 102);
  ctx.lineTo(34, 86);
  ctx.lineTo(34, 52);
  ctx.closePath();
  ctx.moveTo(64, 34);
  ctx.lineTo(64, 102);
  ctx.moveTo(34, 52);
  ctx.lineTo(94, 86);
  ctx.stroke();

  ctx.fillStyle = '#22282e';
  ctx.font = '700 48px "Inter", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('FIBRE SEEK', 114, 68);
  return toTexture(c, undefined, 8);
}

function createCheckerboardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f6f7f8';
  ctx.fillRect(0, 0, 256, 256);
  const pad = 20;
  const cols = 8;
  const rows = 6;
  const cw = (256 - pad * 2) / cols;
  const ch = (256 - pad * 2) / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#181c20' : '#f7f8fa';
      ctx.fillRect(pad + col * cw, pad + r * ch, cw, ch);
    }
  }
  return toTexture(c);
}

function createPerforatedMetalTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#1e2328';
  ctx.fillRect(0, 0, 256, 512);
  // Solid outer perimeter frame
  ctx.fillStyle = '#262c33';
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillRect(0, 496, 256, 16);
  ctx.fillRect(0, 0, 14, 512);
  ctx.fillRect(242, 0, 14, 512);
  // Crisp rows of slot perforations showing ambient lab light through
  ctx.fillStyle = '#7c858e';
  for (let y = 26; y < 484; y += 14) {
    for (let x = 24; x < 232; x += 22) {
      ctx.fillRect(x, y, 13, 6);
    }
  }
  return toTexture(c);
}

function createChillerDisplayTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#f2f4f5';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#aeb8c2';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 116);

  // Dark digital LED window
  ctx.fillStyle = '#1b2228';
  ctx.fillRect(24, 22, 128, 46);
  ctx.fillStyle = '#ff4b3a';
  ctx.font = '700 32px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('24.5', 88, 46);

  // Small indicator LEDs
  ctx.fillStyle = '#36c968';
  ctx.fillRect(170, 26, 16, 12);
  ctx.fillStyle = '#e8b62a';
  ctx.fillRect(198, 26, 16, 12);

  // Tactile buttons
  ctx.fillStyle = '#7c8894';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(28 + i * 52, 84, 38, 22);
  }
  return toTexture(c);
}

export function getSharedTextures(): SharedTextures {
  if (!cachedTextures) {
    cachedTextures = {
      floor: createFloorTexture(),
      ceiling: createCeilingTexture(),
      rollerBlind: createRollerBlindTexture(),
      venetianBlind: createVenetianBlindTexture(),
      birchDoor: createBirchDoorTexture(),
      bluePegboard: createBluePegboardTexture(),
      yellowCabFront: createYellowCabFrontTexture(),
      purplePillar: createPurplePillarTexture(),
      fibreSeek: createFibreSeekTexture(),
      checkerboard: createCheckerboardTexture(),
      perforatedMetal: createPerforatedMetalTexture(),
      chillerDisplay: createChillerDisplayTexture(),
    };
  }
  return cachedTextures;
}

function stdMat(
  color: number | string,
  roughness = 0.65,
  metalness = 0.05,
  extra?: Partial<THREE.MeshStandardMaterialParameters>,
): THREE.MeshStandardMaterial {
  if (!extra) {
    const key = `${color}|${roughness}|${metalness}`;
    const hit = matCache.get(key);
    if (hit) return hit;
    const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    matCache.set(key, mat);
    return mat;
  }
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

const M = {
  white: () => stdMat(0xf4f6f7, 0.52, 0.04),
  offWhite: () => stdMat(0xe8eae7, 0.6, 0.04),
  frameWhite: () => stdMat(0xeef1f3, 0.42, 0.14),
  lightGray: () => stdMat(0xd4dae0, 0.58, 0.08),
  midGray: () => stdMat(0x8c959e, 0.55, 0.14),
  darkGray: () => stdMat(0x4b535b, 0.52, 0.18),
  charcoal: () => stdMat(0x23282e, 0.48, 0.15),
  black: () => stdMat(0x161a1f, 0.55, 0.1),
  rubber: () => stdMat(0x202428, 0.85, 0.02),
  silver: () => stdMat(0xc4ccd2, 0.32, 0.62),
  chrome: () => stdMat(0xdbe1e6, 0.2, 0.82),
  steel: () => stdMat(0xb6bfc6, 0.36, 0.55),
  esdGreen: () => stdMat(0x1d7858, 0.66, 0.05),
  oak: () => stdMat(0xd8c7a4, 0.64, 0.04),
  lightWood: () => stdMat(0xe4d9c1, 0.62, 0.03),
  kraft: () => stdMat(0xc5a273, 0.82, 0.02),
  kraftDark: () => stdMat(0xaa8758, 0.85, 0.02),
  yellowTable: () => stdMat(0xefe295, 0.54, 0.03),
  safetyYellow: () => stdMat(0xf0d41a, 0.38, 0.14),
  royalBlue: () => stdMat(0x2c64cc, 0.42, 0.12),
  arenaBlue: () => stdMat(0x2a35ad, 0.55, 0.06),
  skyBlue: () => stdMat(0x4a88cf, 0.42, 0.18),
  cyan: () => stdMat(0x4cb8d6, 0.45, 0.08),
  orange: () => stdMat(0xdf6724, 0.46, 0.12),
  burntOrange: () => stdMat(0xdf6b42, 0.48, 0.12),
  amber: () => stdMat(0xe5a624, 0.44, 0.18),
  red: () => stdMat(0xc9352b, 0.42, 0.14),
  greenBox: () => stdMat(0x3e9b52, 0.58, 0.05),
  beige: () => stdMat(0xd7cbb6, 0.72, 0.03),
  purple: () => stdMat(0x492fa8, 0.55, 0.05),
  smokedGlass: () =>
    stdMat(0x1e2830, 0.14, 0.1, { transparent: true, opacity: 0.58 }),
  clearAcrylic: () =>
    stdMat(0xdcebf4, 0.15, 0.05, { transparent: true, opacity: 0.4 }),
  wrapFilm: () =>
    stdMat(0xeaf2f6, 0.18, 0.04, { transparent: true, opacity: 0.36 }),
  ledGlow: () =>
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
};

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  yBottom: number,
  z: number,
  mat: THREE.Material | THREE.Material[],
  cast = true,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, yBottom + h / 2, z);
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCyl(
  parent: THREE.Object3D,
  rTop: number,
  rBot: number,
  h: number,
  x: number,
  yBottom: number,
  z: number,
  mat: THREE.Material,
  segs = 16,
  cast = true,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat);
  mesh.position.set(x, yBottom + h / 2, z);
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCaster(parent: THREE.Object3D, x: number, z: number, r = 2.6) {
  addCyl(parent, r, r, 2.2, x, 0, z, M.rubber(), 10, false, 0, 0, Math.PI / 2);
  addBox(parent, 2.4, r * 1.4, 2.4, x, r * 0.8, z, M.darkGray(), false);
}

function addLaptop(parent: THREE.Object3D, x: number, y: number, z: number, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addBox(g, 32, 1.2, 22, 0, 0, 0, M.darkGray(), true);
  addBox(g, 28, 0.3, 12, 0, 1.2, 2, M.charcoal(), false);
  // Tilted screen lid
  const screen = addBox(g, 32, 20, 1.0, 0, 1.2, -10.8, M.charcoal(), true);
  screen.position.set(0, 10.6, -12.6);
  screen.rotation.x = -0.24;
  const lcd = addBox(g, 29, 17, 0.2, 0, 0, 0, stdMat(0x2a455e, 0.28, 0.1), false);
  lcd.position.set(0, 10.6, -11.9);
  lcd.rotation.x = -0.24;
  parent.add(g);
}

function addMonitor(parent: THREE.Object3D, x: number, y: number, z: number, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addBox(g, 22, 1.2, 16, 0, 0, -2, M.charcoal(), true);
  addBox(g, 4.5, 16, 3.5, 0, 1.2, -4, M.charcoal(), true);
  addBox(g, 54, 32, 2.5, 0, 14, -2, M.black(), true);
  addBox(g, 50, 28, 0.3, 0, 16, -0.6, stdMat(0x273f56, 0.25, 0.1), false);
  // Keyboard + mouse
  addBox(g, 38, 1.3, 13, 0, 0, 16, M.charcoal(), false);
  addBox(g, 6, 1.8, 10, 25, 0, 16, M.darkGray(), false);
  parent.add(g);
}

function addKraftBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  yBottom: number,
  z: number,
  rotY = 0,
) {
  const g = new THREE.Group();
  g.position.set(x, yBottom, z);
  g.rotation.y = rotY;
  addBox(g, w, h, d, 0, 0, 0, M.kraft(), true);
  // Subtle packing tape strip on top
  addBox(g, w * 0.96, 0.25, Math.min(4, d * 0.22), 0, h, 0, M.kraftDark(), false);
  parent.add(g);
}

// =============================================================================
// 1. Iconic East Royal-Blue Pegboard Wall (未来科创工坊)
// =============================================================================
export function createPegboardWallGroup(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'bluePegboardWall';
  const tex = getSharedTextures().bluePegboard;
  const zLen = BLUE_PEGBOARD_WALL.zEnd - BLUE_PEGBOARD_WALL.zStart; // 690 cm
  const zMid = (BLUE_PEGBOARD_WALL.zStart + BLUE_PEGBOARD_WALL.zEnd) / 2; // 400 cm
  const wallH = BLUE_PEGBOARD_WALL.height; // 300 cm
  const faceX = BLUE_PEGBOARD_WALL.x; // 1776

  // Main blue perforated pegboard backing panel facing -X (into the main hall)
  const pegMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.42,
    metalness: 0.12,
  });
  const sideBlue = M.royalBlue();
  // BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z -> index 1 is -X (room-facing!)
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(4, wallH, zLen),
    [sideBlue, pegMat, sideBlue, sideBlue, sideBlue, sideBlue],
  );
  panel.position.set(faceX + 2, wallH / 2, zMid);
  panel.castShadow = false;
  panel.receiveShadow = true;
  g.add(panel);

  // Top center raised 3D fascia rim for「未来科创工坊」signboard
  const signW = 302;
  addBox(g, 3.2, 1.6, signW, faceX - 1.6, 294, zMid, stdMat(0x4d87eb, 0.35, 0.16), false);
  addBox(g, 3.2, 1.6, signW, faceX - 1.6, 250, zMid, stdMat(0x1f4ea8, 0.45, 0.14), false);

  // Iconic 2 burnt-orange rectangular pegboard accent plates (#df6b42)
  addBox(g, 2.2, 26, 26, faceX - 1.1, 165, 382, M.burntOrange(), true);
  addBox(g, 2.2, 32, 38, faceX - 1.1, 174, 545, M.burntOrange(), true);

  // Horizontal brushed-silver metal shelf rails across South & center columns (matching t134.jpg)
  const shelfColumns = [
    { z: 486, len: 42, ys: [42, 72, 102, 134, 166, 198, 224] },
    { z: 545, len: 42, ys: [42, 170, 224] },
    { z: 604, len: 44, ys: [74, 106, 138, 160, 178, 196, 224] },
    { z: 672, len: 52, ys: [74, 106, 138, 160, 178, 196, 224] },
  ];
  for (const col of shelfColumns) {
    for (const sy of col.ys) {
      addBox(g, 11, 2.2, col.len, faceX - 5.5, sy, col.z, M.silver(), true);
      addBox(g, 1.6, 4.5, col.len, faceX - 0.8, sy, col.z, M.steel(), false);
    }
  }
  // Small stacked silver square brackets on Z=545 column
  for (const sy of [60, 82, 104, 126, 148]) {
    addBox(g, 8, 9, 11, faceX - 4, sy, 530, M.silver(), false);
    addBox(g, 8, 9, 11, faceX - 4, sy, 558, M.silver(), false);
  }

  // Center utility shelves + small component bins + hanging tools (Z = 280..445)
  const centerShelves: [number, number, number][] = [
    [308, 152, 34], [308, 118, 34],
    [352, 152, 36], [352, 118, 36],
    [392, 118, 34], [392, 86, 34],
    [432, 152, 34], [432, 118, 34], [432, 86, 34],
  ];
  for (const [sz, sy, slen] of centerShelves) {
    addBox(g, 12, 2.2, slen, faceX - 6, sy, sz, M.silver(), true);
  }
  // Small items on center shelves (tool tray, spray cans, white gamepad controller)
  addBox(g, 9, 8, 28, faceX - 5.5, 154, 352, M.charcoal(), false);
  addCyl(g, 2.6, 2.6, 15, faceX - 5.5, 88, 396, M.white(), 10, false);
  addBox(g, 9, 10, 16, faceX - 5.5, 120, 430, M.offWhite(), false);
  addBox(g, 6, 8, 14, faceX - 4.5, 126, 434, M.burntOrange(), false);
  // White gamepad controller sitting on shelf
  addBox(g, 7, 3.5, 14, faceX - 5.5, 120, 308, M.white(), false);

  // Hanging tools (pliers, wrenches, screwdrivers, clamps)
  const toolSpecs: [number, number, number, THREE.Material][] = [
    [382, 138, 16, M.charcoal()],
    [394, 140, 14, M.red()],
    [372, 142, 12, M.steel()],
    [135, 156, 18, M.red()],
    [168, 144, 15, M.darkGray()],
    [224, 138, 17, M.charcoal()],
    [258, 126, 14, M.red()],
  ];
  for (const [tz, ty, th, tmat] of toolSpecs) {
    addBox(g, 2.6, th, 4.5, faceX - 3, ty, tz, tmat, false);
  }

  // North half silver tool hooks & horizontal rails (Z = 80..275)
  for (const sy of [118, 154, 188]) {
    addBox(g, 8, 2, 180, faceX - 4, sy, 182, M.silver(), false);
  }
  for (let bz = 148; bz <= 258; bz += 20) {
    addBox(g, 9, 8, 13, faceX - 4.5, 122, bz, M.lightGray(), false);
    addBox(g, 9, 8, 13, faceX - 4.5, 164, bz, M.lightGray(), false);
  }

  // Colorful 4-row stacked parts-bin rack at the South end (Z ≈ 625..732, Y = 88..168)
  const binColors = [M.red(), M.safetyYellow(), M.greenBox(), M.skyBlue()];
  binColors.forEach((bmat, rowIdx) => {
    const by = 92 + rowIdx * 18;
    // Mounting rail
    addBox(g, 3, 3, 104, faceX - 1.5, by + 4, 680, M.steel(), false);
    for (let col = 0; col < 6; col++) {
      const bz = 636 + col * 17.5;
      addBox(g, 13, 11, 14, faceX - 7.5, by, bz, bmat, true);
      // Small white label front on each bin
      addBox(g, 0.6, 4.5, 8, faceX - 14.1, by + 3, bz, M.white(), false);
    }
  });

  return g;
}

// =============================================================================
// 2. Equipment & Furniture Builders (all 42 ModelStyles)
// =============================================================================

function buildEsdBench(w: number, d: number, h: number, prop?: string): THREE.Group {
  const g = new THREE.Group();
  const topY = Math.min(78, h * 0.5);
  const legT = 4.2;
  const hw = w / 2 - 4;
  const hd = d / 2 - 4;

  // White square-tube frame legs
  addBox(g, legT, topY - 3, legT, -hw, 0, hd, M.frameWhite());
  addBox(g, legT, topY - 3, legT, hw, 0, hd, M.frameWhite());
  addBox(g, legT, h - 3, legT, -hw, 0, -hd, M.frameWhite());
  addBox(g, legT, h - 3, legT, hw, 0, -hd, M.frameWhite());

  // Side & back lower crossbars + apron under tabletop
  addBox(g, legT, 3.5, d - 12, -hw, 16, 0, M.frameWhite());
  addBox(g, legT, 3.5, d - 12, hw, 16, 0, M.frameWhite());
  addBox(g, w - 12, 3.5, legT, 0, 16, -hd, M.frameWhite());
  addBox(g, w - 10, 4, d - 10, 0, topY - 7, 0, M.frameWhite());

  // Matte dark-green ESD worktop + dark rubber edge trim
  addBox(g, w, 3.2, d, 0, topY - 3.2, 0, M.esdGreen());
  addBox(g, w + 0.4, 3.2, 1.2, 0, topY - 3.2, d / 2 - 0.4, M.charcoal(), false);
  addBox(g, 1.2, 3.2, d, -w / 2 + 0.4, topY - 3.2, 0, M.charcoal(), false);
  addBox(g, 1.2, 3.2, d, w / 2 - 0.4, topY - 3.2, 0, M.charcoal(), false);

  // Rear power socket raceway bar with switches
  addBox(g, w - 10, 8, 5, 0, topY + 8, -hd + 2.5, M.white());
  for (let ox = -w * 0.34; ox <= w * 0.34; ox += 26) {
    addBox(g, 6, 4.5, 0.8, ox, topY + 9.8, -hd + 5.2, M.lightGray(), false);
  }
  addBox(g, 3, 2.4, 1, w * 0.4, topY + 10.5, -hd + 5.2, M.red(), false);

  // 2-tier upper white metal shelves + top LED light valance
  const shelfD = Math.min(28, d * 0.42);
  const shelfZ = -d / 2 + shelfD / 2 + 2;
  const s1Y = Math.min(h - 46, topY + 42);
  const s2Y = Math.min(h - 14, topY + 76);
  addBox(g, w - 6, 2.4, shelfD, 0, s1Y, shelfZ, M.frameWhite());
  addBox(g, w - 6, 2.4, shelfD, 0, s2Y, shelfZ, M.frameWhite());
  // Top overhead light bar
  addBox(g, w - 4, 3.2, 10, 0, h - 3.2, -hd + 8, M.frameWhite());
  addBox(g, w - 16, 1, 5, 0, h - 4, -hd + 8, M.ledGlow(), false);

  // Upper shelf items (instruments, bins, reels)
  addBox(g, 24, 15, 18, -w * 0.28, s1Y + 2.4, shelfZ, M.darkGray());
  addBox(g, 20, 12, 16, w * 0.24, s1Y + 2.4, shelfZ, M.offWhite());
  addKraftBox(g, 22, 14, 18, 0, s2Y + 2.4, shelfZ);
  addBox(g, 18, 12, 16, -w * 0.32, s2Y + 2.4, shelfZ, M.charcoal());

  // Cardboard storage boxes tucked underneath bench
  addKraftBox(g, 36, 26, 30, -w * 0.22, 0, 2, 0.05);
  addKraftBox(g, 30, 22, 26, w * 0.18, 0, 4, -0.08);

  // Tabletop props by variant
  if (prop === 'orange_bins') {
    // Iconic tall orange-frame multi-drawer parts organizer (matches t024/t030)
    const ox = -w * 0.32;
    addBox(g, 36, 44, 22, ox, topY, -6, M.orange());
    for (let r = 0; r < 5; r++) {
      for (let col = 0; col < 3; col++) {
        addBox(g, 9.5, 6.2, 2, ox - 10.5 + col * 10.5, topY + 3 + r * 8, 5.4, M.lightGray(), false);
      }
    }
    addBox(g, 20, 12, 14, w * 0.12, topY, -10, M.darkGray());
    addBox(g, 16, 4, 12, w * 0.3, topY, 8, M.amber());
  } else if (prop === 'vise_scale') {
    // Royal-blue bench vise clamped on front + white/blue digital scale
    addBox(g, 16, 12, 18, -w * 0.26, topY, d * 0.26, M.royalBlue());
    addBox(g, 14, 7, 5, -w * 0.26, topY + 7, d * 0.38, M.steel());
    addCyl(g, 1.2, 1.2, 16, -w * 0.26, topY + 6, d * 0.44, M.chrome(), 8, false, 0, 0, Math.PI / 2);
    // Digital scale
    addBox(g, 24, 5, 22, w * 0.06, topY, 6, M.white());
    addBox(g, 20, 1.2, 18, w * 0.06, topY + 5, 4, M.steel());
    addBox(g, 10, 2, 4, w * 0.06, topY + 5, 14, M.skyBlue(), false);
    addKraftBox(g, 28, 18, 22, w * 0.3, topY, -6);
  } else if (prop === 'solder') {
    // Red-accent soldering station + oscilloscope + PCB
    addBox(g, 18, 12, 16, -w * 0.25, topY, -8, M.red());
    addBox(g, 12, 6, 1.2, -w * 0.25, topY + 4, 0.2, M.charcoal(), false);
    addBox(g, 26, 16, 14, w * 0.14, topY, -12, M.offWhite());
    addBox(g, 15, 10, 1, w * 0.1, topY + 3, -4.8, stdMat(0x224c78, 0.3, 0.1), false);
    addBox(g, 18, 1, 14, 0, topY, 10, stdMat(0x1f8048, 0.5, 0.1), false);
  } else {
    addLaptop(g, -w * 0.16, topY, 6, 0.1);
    addBox(g, 22, 14, 18, w * 0.24, topY, -10, M.darkGray());
    addBox(g, 24, 6, 18, w * 0.22, topY, 12, M.white());
  }

  return g;
}

function buildMotorCab(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const cabH = 82;
  const cabMat = stdMat(0x565d63, 0.48, 0.24);
  // Short caster feet
  for (const fx of [-w / 2 + 8, w / 2 - 8]) {
    for (const fz of [-d / 2 + 8, d / 2 - 8]) {
      addCaster(g, fx, fz, 2.5);
    }
  }
  // 2-door dark-gray steel cabinet body
  addBox(g, w - 2, cabH - 6, d - 4, 0, 5, 0, cabMat);
  // Subtle recessed front doors & vertical gap
  addBox(g, (w - 10) / 2, cabH - 14, 1.2, -w / 4, 9, d / 2 - 1.6, stdMat(0x616970, 0.45, 0.22));
  addBox(g, (w - 10) / 2, cabH - 14, 1.2, w / 4, 9, d / 2 - 1.6, stdMat(0x616970, 0.45, 0.22));
  addBox(g, 1.6, 10, 2, -4, cabH * 0.52, d / 2 - 0.6, M.silver(), false);
  addBox(g, 1.6, 10, 2, 4, cabH * 0.52, d / 2 - 0.6, M.silver(), false);

  // Silver-rimmed dark gray benchtop
  addBox(g, w, 4.5, d, 0, cabH - 1, 0, M.darkGray());
  addBox(g, w + 0.6, 2.2, d + 0.6, 0, cabH, 0, M.silver(), false);
  const topY = cabH + 3.5;

  // Motor dynamometer shaft test rig on left/center (-X to +10)
  addBox(g, 64, 3.5, 24, -18, topY, -10, M.charcoal());
  // Left & middle black motor housings with red torque flange rings
  addBox(g, 18, 22, 18, -38, topY + 3.5, -10, M.black());
  addBox(g, 6, 20, 16, -26, topY + 4.5, -10, M.red());
  addBox(g, 14, 18, 16, -12, topY + 4.5, -10, M.silver());
  addBox(g, 6, 20, 16, 0, topY + 4.5, -10, M.red());
  // Coupling steel shaft running along X
  addCyl(g, 2.4, 2.4, 52, -16, topY + 14, -10, M.chrome(), 12, true, 0, 0, Math.PI / 2);

  // White round blower/fan housing on +X side (matches t024.jpg)
  const fanX = w * 0.28;
  addBox(g, 22, 6, 20, fanX, topY, -10, M.offWhite());
  addCyl(g, 16, 16, 14, fanX, topY + 18, -10, M.offWhite(), 20, true, 0, 0, Math.PI / 2);
  addCyl(g, 12.5, 12.5, 14.6, fanX, topY + 18, -10, M.charcoal(), 18, false, 0, 0, Math.PI / 2);

  // Front benchtop clutter (papers, small box, tool)
  addBox(g, 26, 0.5, 20, 20, topY, 16, M.white(), false);
  addKraftBox(g, 22, 10, 16, -10, topY, 15, 0.14);

  return g;
}

function buildPrinterTableBase(g: THREE.Group, w: number, d: number, topY = 75) {
  const legT = 4.2;
  const hw = w / 2 - 4;
  const hd = d / 2 - 4;
  addBox(g, legT, topY - 3, legT, -hw, 0, -hd, M.frameWhite());
  addBox(g, legT, topY - 3, legT, hw, 0, -hd, M.frameWhite());
  addBox(g, legT, topY - 3, legT, -hw, 0, hd, M.frameWhite());
  addBox(g, legT, topY - 3, legT, hw, 0, hd, M.frameWhite());
  // Side bottom feet & rear stretcher
  addBox(g, legT, 3.2, d - 8, -hw, 1.5, 0, M.frameWhite());
  addBox(g, legT, 3.2, d - 8, hw, 1.5, 0, M.frameWhite());
  addBox(g, w - 8, 3.2, legT, 0, 22, -hd, M.frameWhite());
  // Light-wood tabletop
  addBox(g, w, 3.2, d, 0, topY - 3.2, 0, M.lightWood());
}

function buildPrinterTable1(w: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const topY = 75;
  buildPrinterTableBase(g, w, d, topY);

  // Left (-X): Bambu A1-style open gantry 3D printer + clear acrylic filament drybox
  const a1X = -w * 0.22;
  addBox(g, 34, 5.5, 34, a1X, topY, 2, M.white());
  addBox(g, 27, 1.6, 27, a1X, topY + 5.5, 2, M.darkGray()); // PEI build plate
  // Silver portal gantry uprights + top beam + X rail
  addBox(g, 3.2, 42, 4.5, a1X - 16, topY + 5, -6, M.silver());
  addBox(g, 3.2, 42, 4.5, a1X + 16, topY + 5, -6, M.silver());
  addBox(g, 36, 3.8, 4.5, a1X, topY + 45, -6, M.silver());
  addBox(g, 30, 3.2, 3.5, a1X, topY + 25, -5, M.lightGray());
  addBox(g, 7, 9, 7, a1X - 2, topY + 22, -2, M.offWhite()); // Toolhead
  // Angled mini front touchscreen
  addBox(g, 9, 6, 1.4, a1X + 12, topY + 5.5, 19, M.charcoal(), false, -0.55);
  // White overhead filament arm
  addBox(g, 3, 18, 3, a1X + 8, topY + 48, -6, M.white(), true, 0, 0, -0.35);
  // Clear acrylic filament drybox beside A1
  addBox(g, 16, 24, 22, -w * 0.42, topY, 4, M.clearAcrylic());
  addBox(g, 16.6, 1.8, 22.6, -w * 0.42, topY + 24, 4, M.lightGray(), false);

  // Right (+X): Iconic FIBRE SEEK white-and-black enclosed 3D printer (recessed glowing chamber, matches t018.jpg)
  const fsX = w * 0.23;
  const fsW = 54;
  const fsD = 50;
  const fsH = 56;
  const ledStripMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff });
  const chamberGlass = stdMat(0x1e2832, 0.12, 0.1, { transparent: true, opacity: 0.34 });
  // Recessed dark hollow build chamber (back wall, floor, interior side walls, inner roof)
  addBox(g, fsW - 8, fsH - 12, 6, fsX - 1, topY + 5, -fsD / 2 + 7, M.charcoal());
  addBox(g, fsW - 8, 5, fsD - 6, fsX, topY + 2, 0, M.charcoal());
  addBox(g, 4, fsH - 16, fsD - 8, fsX - fsW / 2 + 6, topY + 6, 0, M.charcoal());
  addBox(g, 4, fsH - 16, fsD - 8, fsX + fsW / 2 - 9, topY + 6, 0, M.charcoal());
  // Visible heated print bed + gantry bar + printhead inside the recessed dark chamber
  addBox(g, 28, 3, 26, fsX - 2, topY + 14, -2, M.darkGray());
  addBox(g, 26, 0.8, 24, fsX - 2, topY + 17, -2, M.steel(), false);
  addBox(g, 32, 2.2, 3, fsX - 2, topY + 34, -4, M.silver(), false);
  addBox(g, 7, 8, 7, fsX - 4, topY + 30, -2, M.offWhite(), false);
  // Sleek white outer C-shroud (top header + thick slanted right side + slim left side + back + lower skirt)
  addBox(g, fsW, 12, fsD, fsX, topY + fsH - 12, 0, M.white());
  addBox(g, 9, fsH, fsD, fsX + fsW / 2 - 4.5, topY, 0, M.white());
  addBox(g, 5, fsH, fsD, fsX - fsW / 2 + 2.5, topY, 0, M.white());
  addBox(g, fsW, fsH, 5, fsX, topY, -fsD / 2 + 2.5, M.white());
  addBox(g, fsW, 6.5, fsD, fsX, topY, 0, M.lightGray());
  // Black door perimeter frame + glowing interior LED light bar + translucent front glass door
  addBox(g, fsW - 14, 3, 3, fsX - 2, topY + fsH - 15, fsD / 2 - 1.5, M.black(), false);
  addBox(g, fsW - 14, 4, 3, fsX - 2, topY + 6, fsD / 2 - 1.5, M.black(), false);
  addBox(g, fsW - 18, 2.2, 2.8, fsX - 2, topY + fsH - 16.5, fsD / 2 - 4, ledStripMat, false);
  addBox(g, fsW - 18, 1.0, 22, fsX - 2, topY + fsH - 13, 0, stdMat(0xdcebf7, 0.4, 0.05), false);
  addBox(g, fsW - 14, fsH - 22, 1.2, fsX - 2, topY + 10, fsD / 2 - 0.5, chamberGlass, false);
  addBox(g, fsW - 14, 1.2, fsD - 14, fsX, topY + fsH - 0.8, 0, chamberGlass, false);
  // Crisp FIBRE SEEK logo plate on top-front white header
  const logoMat = new THREE.MeshStandardMaterial({
    map: getSharedTextures().fibreSeek,
    roughness: 0.4,
    metalness: 0.05,
  });
  addBox(g, 34, 8.5, 0.8, fsX - 5, topY + fsH - 10.5, fsD / 2 + 0.1, logoMat, false);

  return g;
}

function buildPrinterTable2(w: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const topY = 75;
  buildPrinterTableBase(g, w, d, topY);

  // Left (-X, South side when q=1): Tall charcoal-black enclosed 3D printer + top AMS 4-spool unit
  const p1X = -w * 0.31;
  addBox(g, 42, 48, 42, p1X, topY, 0, M.darkGray());
  addBox(g, 34, 34, 1.4, p1X, topY + 7, 20.8, M.smokedGlass(), false);
  addBox(g, 24, 1.8, 2, p1X, topY + 40, 18.5, new THREE.MeshBasicMaterial({ color: 0xf4fbff }), false);
  // AMS 4-spool unit sitting on top
  addBox(g, 38, 8, 30, p1X, topY + 48, -2, M.charcoal());
  addBox(g, 37, 14, 29, p1X, topY + 56, -2, M.smokedGlass(), false);
  const spoolMats = [M.white(), M.cyan(), M.orange(), M.safetyYellow()];
  spoolMats.forEach((sm, idx) => {
    addCyl(g, 6.5, 6.5, 5, p1X - 12 + idx * 8, topY + 56, -2, sm, 12, false, 0, 0, Math.PI / 2);
  });

  // Middle-North (+X): Open gantry silver 3D printer with cyan top filament spool (matches t024.jpg)
  const p2X = w * 0.08;
  addBox(g, 34, 5.5, 34, p2X, topY, 2, M.white());
  addBox(g, 26, 1.4, 26, p2X, topY + 5.5, 2, M.darkGray());
  addBox(g, 3, 42, 4, p2X - 15, topY + 5, -5, M.silver());
  addBox(g, 3, 42, 4, p2X + 15, topY + 5, -5, M.silver());
  addBox(g, 34, 3.5, 4, p2X, topY + 45, -5, M.silver());
  addBox(g, 28, 3, 3.2, p2X, topY + 26, -4, M.lightGray());
  // Top cyan spool
  addCyl(g, 8.8, 8.8, 5.8, p2X + 2, topY + 52, -5, M.cyan(), 14, true, 0, 0, Math.PI / 2);

  // Far Right (+X, North end): Compact blue air compressor + rear yellow-framed box
  const cX = w * 0.37;
  addBox(g, 18, 18, 22, cX, topY, 4, M.royalBlue());
  addCyl(g, 4.5, 4.5, 10, cX, topY + 6, 16, M.silver(), 10, false, Math.PI / 2);
  addBox(g, 20, 22, 10, cX - 2, topY, -22, M.safetyYellow());
  addBox(g, 17, 19, 10.6, cX - 2, topY + 1.5, -22, M.offWhite(), false);

  // Underneath (front/center-right): Iconic bright orange cylindrical industrial blower fan on blue caster dolly!
  const bX = w * 0.14;
  const bZ = 14;
  const blowerOrange = stdMat(0xe06820, 0.42, 0.14);
  const dollyBlue = stdMat(0x4a82d6, 0.46, 0.12);
  addBox(g, 32, 5.5, 38, bX, 3.8, bZ, dollyBlue);
  addCaster(g, bX - 12, bZ - 14, 2.4);
  addCaster(g, bX + 12, bZ - 14, 2.4);
  addCaster(g, bX - 12, bZ + 14, 2.4);
  addCaster(g, bX + 12, bZ + 14, 2.4);
  // Orange cylindrical drum housing facing forward (+Z) with dark intake mouth & impeller hub
  addCyl(g, 15.2, 15.2, 26, bX, 11, bZ, blowerOrange, 20, true, Math.PI / 2);
  addCyl(g, 12.2, 12.2, 26.8, bX, 11, bZ, M.charcoal(), 18, false, Math.PI / 2);
  addCyl(g, 4.5, 4.5, 12, bX, 18, bZ + 6, M.skyBlue(), 12, false, Math.PI / 2);
  addBox(g, 4, 4.5, 16, bX, 38, bZ, M.black(), false); // top carry handle
  // Cardboard box tucked under South-left side
  addKraftBox(g, 36, 26, 30, -w * 0.28, 0, 4, 0.12);

  return g;
}

function buildChiller(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  // 4 swivel casters
  for (const cx of [-w / 2 + 8, w / 2 - 8]) {
    for (const cz of [-d / 2 + 8, d / 2 - 8]) {
      addCaster(g, cx, cz, 3.2);
    }
  }
  const bodyBot = 6;
  const mainH = h - bodyBot - 16;
  // Sky-blue outer steel chassis
  addBox(g, w, mainH, d, 0, bodyBot, 0, M.skyBlue());
  // Off-white recessed front & side access panels
  addBox(g, w - 10, mainH - 10, 1.8, 0, bodyBot + 5, d / 2 - 0.4, M.offWhite());
  addBox(g, 1.6, mainH - 12, d - 12, -w / 2 - 0.3, bodyBot + 6, 0, M.offWhite());
  addBox(g, 1.6, mainH - 12, d - 12, w / 2 + 0.3, bodyBot + 6, 0, M.offWhite());
  // Black latch & hinges on front door
  addBox(g, 2.4, 7.5, 1.5, -w / 2 + 12, bodyBot + mainH * 0.38, d / 2 + 0.8, M.black(), false);
  addBox(g, 2.2, 5, 1.5, w / 2 - 6, bodyBot + mainH * 0.78, d / 2 + 0.8, M.black(), false);
  addBox(g, 2.2, 5, 1.5, w / 2 - 6, bodyBot + mainH * 0.22, d / 2 + 0.8, M.black(), false);

  // Sloped upper bezel hood + top deck (matches t018.jpg!)
  const hoodY = bodyBot + mainH;
  addBox(g, w, 16, d * 0.74, 0, hoodY, -d * 0.13, M.skyBlue());
  // Angled front bezel ramp
  const slope = new THREE.Mesh(new THREE.BoxGeometry(w, 20, 4), M.skyBlue());
  slope.position.set(0, hoodY + 7.5, d * 0.36);
  slope.rotation.x = -0.68;
  slope.castShadow = true;
  slope.receiveShadow = true;
  g.add(slope);

  // Digital temperature controller display panel on sloped bezel
  const dispMat = new THREE.MeshStandardMaterial({
    map: getSharedTextures().chillerDisplay,
    roughness: 0.35,
    metalness: 0.05,
  });
  const disp = new THREE.Mesh(new THREE.BoxGeometry(19, 12, 1), dispMat);
  disp.position.set(0, hoodY + 9.2, d * 0.39);
  disp.rotation.x = -0.68;
  g.add(disp);

  // Taller crisp black circular exhaust fan guard ring + concentric grille on top (matches t016/t018)
  const topY = hoodY + 16;
  const fanR = Math.min(w, d) * 0.34;
  addBox(g, w - 6, 1.5, d * 0.68, 0, topY - 1, -d * 0.13, M.offWhite(), false);
  addCyl(g, fanR, fanR * 1.04, 7.5, 0, topY, -d * 0.12, M.charcoal(), 24);
  addCyl(g, fanR * 0.84, fanR * 0.84, 7.8, 0, topY + 0.1, -d * 0.12, M.black(), 20, false);
  addCyl(g, fanR * 0.22, fanR * 0.22, 8.4, 0, topY + 0.2, -d * 0.12, M.darkGray(), 14, false);
  // Radial fan guard crossbars
  addBox(g, fanR * 1.85, 1.2, 1.4, 0, topY + 7.2, -d * 0.12, M.charcoal(), false);
  addBox(g, 1.4, 1.2, fanR * 1.85, 0, topY + 7.2, -d * 0.12, M.charcoal(), false);

  return g;
}

function buildChamber(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const brushedSteel = stdMat(0xcfd4d8, 0.34, 0.42);
  const doorFaceSteel = stdMat(0xd6dbdf, 0.32, 0.38);
  const clearWindow = stdMat(0xc8dce8, 0.12, 0.12, { transparent: true, opacity: 0.36 });

  for (const cx of [-w / 2 + 9, w / 2 - 9]) {
    for (const cz of [-d / 2 + 9, d / 2 - 9]) {
      addCaster(g, cx, cz, 3);
    }
  }
  const bodyH = h - 12;
  // Brighter brushed stainless steel cabinet (matches t016.jpg & t082.jpg)
  addBox(g, w, bodyH, d, 0, 6, 0, brushedSteel);
  // Framed front door + clearer observation window showing pale interior recess + chrome D-handle
  addBox(g, w - 8, bodyH - 12, 1.4, 0, 12, d / 2 - 0.2, doorFaceSteel);
  addBox(g, w * 0.56, bodyH * 0.42, 1.2, 0, bodyH * 0.44, d / 2 + 0.1, M.offWhite(), false);
  addBox(g, w * 0.58, bodyH * 0.44, 1.8, 0, bodyH * 0.43, d / 2 + 0.5, clearWindow, false);
  // Lower small access hatch on door
  addBox(g, w * 0.46, bodyH * 0.2, 1.4, 0, 18, d / 2 + 0.4, M.lightGray(), false);
  // Chrome D-handle
  addBox(g, 2.2, 22, 4.8, -w * 0.34, bodyH * 0.52, d / 2 + 2.4, M.chrome(), false);
  // Side recessed cutout with white internal circular drum/blower visible (matches t016.jpg!)
  addBox(g, 1.8, 26, 36, -w / 2 - 0.2, bodyH * 0.56, 2, M.charcoal(), false);
  addCyl(g, 10, 10, 8, -w / 2 + 1.5, bodyH * 0.59, 6, M.offWhite(), 16, false, 0, 0, Math.PI / 2);
  addCyl(g, 5.5, 5.5, 4, -w / 2 - 0.6, bodyH * 0.61, -9, M.darkGray(), 12, false, 0, 0, Math.PI / 2);
  // Dark gasket collar + slightly propped top stainless access lid
  addBox(g, w - 4, 3, d - 4, 0, bodyH + 6, 0, M.darkGray(), false);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 2, 3.5, d + 2), brushedSteel);
  lid.position.set(0, bodyH + 10.5, 0);
  lid.rotation.x = -0.15;
  lid.castShadow = true;
  lid.receiveShadow = true;
  g.add(lid);

  return g;
}

function buildFoldingScreen(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const perfMat = new THREE.MeshStandardMaterial({
    map: getSharedTextures().perforatedMetal,
    roughness: 0.52,
    metalness: 0.32,
  });
  const panelCount = 3;
  const pw = (w - 8) / panelCount;
  const angles = [0.09, -0.09, 0.09];

  for (let i = 0; i < panelCount; i++) {
    const px = -w / 2 + 4 + pw * (i + 0.5);
    const pg = new THREE.Group();
    pg.position.set(px, 0, 0);
    pg.rotation.y = angles[i];
    // Panel body
    addBox(pg, pw - 2, h - 14, 2.4, 0, 12, 0, perfMat);
    // White/silver wheeled T-foot base
    addBox(pg, pw - 6, 3.5, 3.5, 0, 8, 0, M.offWhite());
    for (const sx of [-pw * 0.38, pw * 0.38]) {
      addBox(pg, 3.2, 3, Math.max(16, d), sx, 5.5, 0, M.offWhite());
      addCaster(pg, sx, -Math.max(6, d * 0.36), 2.4);
      addCaster(pg, sx, Math.max(6, d * 0.36), 2.4);
    }
    g.add(pg);
  }
  return g;
}

function buildCncCrate(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  // Wood pallet slats
  addBox(g, w, 3, d, 0, 0, 0, M.oak());
  addBox(g, w, 9, 8, 0, 3, -d / 2 + 6, M.kraft());
  addBox(g, w, 9, 8, 0, 3, 0, M.kraft());
  addBox(g, w, 9, 8, 0, 3, d / 2 - 6, M.kraft());
  addBox(g, w, 3, d, 0, 12, 0, M.oak());

  // Boxed lower base wrapped in translucent plastic stretch film
  addBox(g, w - 8, 36, d - 8, 0, 15, 0, M.kraft());
  addBox(g, w - 4, 38, d - 4, 0, 14, 0, M.wrapFilm(), false);

  // Desktop precision CNC machine on top (Y = 52..h)
  const baseTop = 52;
  const machH = Math.max(42, h - baseTop);
  addBox(g, w - 10, machH * 0.55, d - 10, 0, baseTop, 0, M.darkGray());
  // Smoked dark acrylic upper dome hood
  addBox(g, w - 14, machH * 0.42, d - 14, 0, baseTop + machH * 0.54, -2, M.smokedGlass(), true);
  addBox(g, w - 12, 3, d - 12, 0, baseTop + machH - 3, -2, M.charcoal());
  // Tilted control screen + yellow/red E-stop panel on front
  addBox(g, 16, 11, 2, -10, baseTop + 12, (d - 10) / 2 + 1, M.black(), false, -0.35);
  addBox(g, 9, 9, 2, 16, baseTop + 12, (d - 10) / 2 + 1, M.safetyYellow(), false);
  addCyl(g, 2.6, 2.6, 2.6, 16, baseTop + 15, (d - 10) / 2 + 2.4, M.red(), 12, false, Math.PI / 2);

  return g;
}

function buildYellowCab(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const frontMat = new THREE.MeshStandardMaterial({
    map: getSharedTextures().yellowCabFront,
    roughness: 0.38,
    metalness: 0.14,
  });
  const yMat = M.safetyYellow();
  // Short leveling casters
  for (const cx of [-w / 2 + 8, w / 2 - 8]) {
    for (const cz of [-d / 2 + 8, d / 2 - 8]) {
      addCaster(g, cx, cz, 2.4);
    }
  }
  // Cabinet body: +Z (index 4) carries the detailed front warning door texture
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h - 5, d),
    [yMat, yMat, yMat, yMat, frontMat, yMat],
  );
  body.position.set(0, 5 + (h - 5) / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Two iconic tall red bottles / extinguisher cartons on top right (+X local = West when q=2, matches t082.jpg)
  addBox(g, 8, 24, 8, w * 0.2, h, 0, M.red());
  addBox(g, 8, 24, 8, w * 0.32, h, 0, M.red());
  addBox(g, 6, 3, 6, w * 0.2, h + 24, 0, M.white(), false);
  addBox(g, 6, 3, 6, w * 0.32, h + 24, 0, M.white(), false);

  return g;
}

function buildBlueStepRack(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const bMat = M.royalBlue();
  // 4 slanted vertical ladder rails
  for (const sx of [-w / 2 + 2.2, w / 2 - 2.2]) {
    addBox(g, 3.2, h, 3.2, sx, 0, -d / 2 + 3, bMat);
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(3.2, h * 1.01, 3.2), bMat);
    frontRail.position.set(sx, h / 2, d / 2 - 6);
    frontRail.rotation.x = -0.09;
    frontRail.castShadow = true;
    frontRail.receiveShadow = true;
    g.add(frontRail);
  }
  // 4 stepped shelves holding white storage tubs & small boxes
  const tiers = [14, 42, 70, 96];
  tiers.forEach((ty, i) => {
    const td = d - i * 3.5;
    const tz = -i * 1.6;
    addBox(g, w - 4, 2.5, td, 0, ty, tz, bMat);
    if (i === 0 || i === 3) {
      addBox(g, w - 12, 16, td - 6, 0, ty + 2.5, tz, M.white());
    } else if (i === 1) {
      addBox(g, w - 14, 12, td - 8, 0, ty + 2.5, tz, M.offWhite());
      addBox(g, 12, 14, 10, -8, ty + 2.5, tz + 2, M.red());
    } else {
      addBox(g, w - 16, 14, td - 8, 2, ty + 2.5, tz, M.lightGray());
    }
  });
  return g;
}

function buildArena(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const floorH = 2.2;
  const fenceH = Math.max(36, h - floorH);
  const fenceMat = stdMat(0x6d737a, 0.58, 0.08);
  const postMat = M.white();

  // Matte white interlocking floor tile mat
  addBox(g, w, floorH, d, 0, 0, 0, M.white());
  // Subtle interlocking tile grid seams
  for (let i = -2; i <= 2; i++) {
    addBox(g, w - 8, 0.3, 0.7, 0, floorH, (i * d) / 6, M.lightGray(), false);
    addBox(g, 0.7, 0.3, d - 8, (i * w) / 6, floorH, 0, M.lightGray(), false);
  }

  // Two vibrant royal-blue square corner pads (#2a35ad, matching t072.jpg)
  const padSize = Math.min(46, w * 0.16);
  addBox(g, padSize, 0.7, padSize, -w / 2 + padSize / 2 + 12, floorH, d / 2 - padSize / 2 - 12, M.arenaBlue(), false);
  addBox(g, padSize, 0.7, padSize, w / 2 - padSize / 2 - 16, floorH, -d / 2 + padSize / 2 + 24, M.arenaBlue(), false);

  // Light wood test ramp/mat inside north-east area
  addBox(g, 74, 1.2, 46, 22, floorH, -d / 2 + 34, M.lightWood(), false);

  // Helper to add a segmented fence run with crisp white vertical edge posts & top caps
  const addFenceRunX = (x1: number, x2: number, z: number) => {
    const len = x2 - x1;
    if (len <= 4) return;
    addBox(g, len, fenceH, 2.6, (x1 + x2) / 2, floorH, z, fenceMat);
    addBox(g, len, 1.4, 3.2, (x1 + x2) / 2, floorH + fenceH - 0.6, z, M.offWhite(), false);
    const segs = Math.max(1, Math.round(len / 62));
    for (let i = 0; i <= segs; i++) {
      const px = x1 + (len * i) / segs;
      addBox(g, 3.4, fenceH + 2, 3.8, px, floorH, z, postMat);
      addBox(g, 4.2, 2.2, 4.4, px, floorH + fenceH + 0.2, z, M.white(), false);
    }
  };
  const addFenceRunZ = (z1: number, z2: number, x: number) => {
    const len = z2 - z1;
    if (len <= 4) return;
    addBox(g, 2.6, fenceH, len, x, floorH, (z1 + z2) / 2, fenceMat);
    addBox(g, 3.2, 1.4, len, x, floorH + fenceH - 0.6, (z1 + z2) / 2, M.offWhite(), false);
    const segs = Math.max(1, Math.round(len / 62));
    for (let i = 0; i <= segs; i++) {
      const pz = z1 + (len * i) / segs;
      addBox(g, 3.8, fenceH + 2, 3.4, x, floorH, pz, postMat);
      addBox(g, 4.4, 2.2, 4.2, x, floorH + fenceH + 0.2, pz, M.white(), false);
    }
  };

  // North, West, East full walls
  addFenceRunX(-w / 2, w / 2, -d / 2 + 1.5);
  addFenceRunZ(-d / 2, d / 2, -w / 2 + 1.5);
  addFenceRunZ(-d / 2, d / 2, w / 2 - 1.5);

  // South wall with ~70 cm entrance opening on the SW edge
  const doorLeft = -w / 2 + 48;
  const doorRight = doorLeft + 70;
  addFenceRunX(-w / 2, doorLeft, d / 2 - 1.5);
  addFenceRunX(doorRight, w / 2, d / 2 - 1.5);

  // 2 black vertical cylindrical landmark posts on the arena floor
  addCyl(g, 2.6, 2.6, 17, -w * 0.22, floorH, 16, M.charcoal(), 12);
  addCyl(g, 2.6, 2.6, 17, -w * 0.14, floorH, -d * 0.22, M.charcoal(), 12);

  // 3 stacked kraft cardboard obstacle boxes inside the arena (matches t072.jpg!)
  const bx = w * 0.26;
  const bz = -d * 0.04;
  addKraftBox(g, 42, 18, 34, bx, floorH, bz, 0.04);
  addKraftBox(g, 42, 18, 34, bx - 1, floorH + 18, bz + 1, -0.05);
  addKraftBox(g, 40, 17, 32, bx + 1, floorH + 36, bz - 1, 0.08);

  // White open-top storage cube right beside the SW doorway opening!
  const cx = doorRight - 14;
  const cz = d / 2 - 22;
  const cs = 36;
  const ch = 34;
  addBox(g, cs, 2, cs, cx, floorH, cz, M.offWhite());
  addBox(g, cs, ch, 2.2, cx, floorH, cz - cs / 2 + 1.1, M.offWhite());
  addBox(g, cs, ch, 2.2, cx, floorH, cz + cs / 2 - 1.1, M.offWhite());
  addBox(g, 2.2, ch, cs, cx - cs / 2 + 1.1, floorH, cz, M.offWhite());
  addBox(g, 2.2, ch, cs, cx + cs / 2 - 1.1, floorH, cz, M.offWhite());

  return g;
}

function buildGo2Case(w: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const caseH = 29;
  const caseMat = stdMat(0x585d63, 0.52, 0.14);
  // Hard Pelican-style rolling case with recessed ribs & latches
  addBox(g, w, caseH - 3, d, 0, 2, 0, caseMat);
  addBox(g, w - 4, 3, d - 4, 0, caseH - 1, 0, stdMat(0x636970, 0.48, 0.14));
  // Case perimeter seam + 2 front latches + handle
  addBox(g, w + 0.6, 1.4, d + 0.6, 0, caseH - 6, 0, M.charcoal(), false);
  addBox(g, 6, 6, 2, -w * 0.25, caseH - 9, d / 2 + 0.6, M.black(), false);
  addBox(g, 6, 6, 2, w * 0.25, caseH - 9, d / 2 + 0.6, M.black(), false);
  addBox(g, 16, 3, 3.5, 0, caseH * 0.46, d / 2 + 1.4, M.charcoal(), false);

  // Silver-gray Unitree Go2 quadruped robot dog crouched neatly on top! (matches t140/t146)
  const dogY = caseH + 2;
  const dogSilver = stdMat(0xb8c0c8, 0.34, 0.48);
  // Elongated sleek fuselage oriented along X (matching case length)
  addBox(g, 42, 11, 16, -2, dogY + 5, 0, dogSilver);
  addBox(g, 26, 2.5, 13, -2, dogY + 16, 0, M.offWhite());
  // Dark front sensor head/snout + LiDAR dome
  addBox(g, 10, 10, 13, 21, dogY + 5, 0, M.charcoal());
  addCyl(g, 3.2, 3.6, 4, 24, dogY + 2, 0, M.black(), 12);
  addBox(g, 1.2, 2.2, 8, 26.2, dogY + 11, 0, stdMat(0x30d8a8, 0.2, 0.1), false);
  // 4 articulated folded legs (hip motors + silver thighs + dark lower legs)
  const legPos: [number, number][] = [
    [-16, -10.5], [-16, 10.5], [14, -10.5], [14, 10.5],
  ];
  for (const [lx, lz] of legPos) {
    addCyl(g, 4.2, 4.2, 5, lx, dogY + 7, lz, M.charcoal(), 12, true, Math.PI / 2);
    addBox(g, 13, 4.5, 3.8, lx - 3, dogY + 2.5, lz + (lz > 0 ? 2 : -2), dogSilver);
    addBox(g, 14, 3.2, 3.2, lx + 2, dogY, lz + (lz > 0 ? 2 : -2), M.charcoal());
  }

  return g;
}

function buildWheelRover(w: number, d: number): THREE.Group {
  const g = new THREE.Group();
  // Low metallic silver/black wheeled quadruped chassis (matches t094.jpg bottom!)
  addBox(g, w * 0.72, 8, d * 0.52, 0, 10, 0, M.silver());
  addBox(g, w * 0.45, 7, d * 0.38, -2, 18, 0, M.charcoal()); // top compute/battery module
  addCyl(g, 4.8, 5.2, 5.5, 6, 25, 0, M.black(), 14); // LiDAR puck
  // 4 wheels + aluminum suspension struts
  const wPos: [number, number][] = [
    [-w * 0.36, -d * 0.38], [-w * 0.36, d * 0.38],
    [w * 0.36, -d * 0.38], [w * 0.36, d * 0.38],
  ];
  for (const [wx, wz] of wPos) {
    addCyl(g, 8.5, 8.5, 5.5, wx, 0, wz, M.rubber(), 16, true, Math.PI / 2);
    addCyl(g, 4.5, 4.5, 6, wx, 4, wz, M.silver(), 12, false, Math.PI / 2);
    addBox(g, 12, 3.5, 4, wx * 0.78, 12, wz * 0.72, M.steel());
  }
  return g;
}

function buildDualArmRobot(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const baseW = Math.min(w - 14, 58);
  const baseD = Math.min(d - 6, 58);
  const agvX = 5;

  // Slim rounded white vertical floor power-station/dock right beside AGV base (matches t094.jpg!)
  const dockX = -w / 2 + 6.5;
  addBox(g, 9.5, 34, 24, dockX, 0, 2, M.white());
  addCyl(g, 4.75, 4.75, 34, dockX, 0, -10, M.white(), 12);
  addCyl(g, 4.75, 4.75, 34, dockX, 0, 14, M.white(), 12);
  addBox(g, 8.6, 1.4, 22, dockX, 34, 2, M.charcoal(), false);
  addCyl(g, 4.3, 4.3, 1.4, dockX, 34, -9, M.charcoal(), 12, false);
  addCyl(g, 4.3, 4.3, 1.4, dockX, 34, 13, M.charcoal(), 12, false);

  // Rounded-look white AGV mobile platform with black bottom skirt & dark top deck
  const agv = new THREE.Group();
  agv.position.set(agvX, 0, 0);
  addBox(agv, baseW, 5, baseD, 0, 1, 0, M.black());
  addBox(agv, baseW - 2, 18, baseD - 2, 0, 6, 0, M.white());
  addBox(agv, baseW + 0.5, 1.4, baseD + 0.5, 0, 18, 0, M.lightGray(), false);
  addBox(agv, baseW - 3, 2.5, baseD - 3, 0, 24, 0, M.charcoal());
  addBox(agv, baseW * 0.55, 1.2, baseD * 0.45, 0, 26.5, 0, M.offWhite(), false);

  // Tall brushed-aluminum vertical central torso column
  const torsoH = Math.max(96, h - 44);
  addBox(agv, 15, torsoH, 11, 0, 26, -6, M.silver());
  addBox(agv, 7.5, torsoH - 8, 12, 0, 30, -6, M.steel(), false);

  // Horizontal shoulder crossbar at Y = 26 + torsoH - 12
  const shY = 26 + torsoH - 12;
  addBox(agv, 44, 10, 13, 0, shY, -2, M.silver());

  // Hierarchical articulated black dual arms (shoulder -> upperArm -> elbow -> forearm -> wrist/gripper)
  const upperLen = 34;
  const foreLen = 28;
  for (const side of [-1, 1]) {
    const shoulderGroup = new THREE.Group();
    shoulderGroup.position.set(side * 22, shY + 5, 1);

    // Shoulder servo cylinder & outer mount bracket
    const shServo = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 9, 14), M.charcoal());
    shServo.rotation.z = Math.PI / 2;
    shServo.castShadow = true;
    shoulderGroup.add(shServo);

    // Upper arm pivot (negative X rotation swings hanging -Y limb FORWARD toward +Z!)
    const upperPivot = new THREE.Group();
    upperPivot.position.set(side * 4, 0, 0);
    upperPivot.rotation.set(-0.22, 0, side * 0.05);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.4, upperLen, 12), M.black());
    upperArm.position.set(0, -upperLen / 2, 0);
    upperArm.castShadow = true;
    upperPivot.add(upperArm);

    // Elbow servo physically anchored at exact bottom of upperArm (0, -upperLen, 0)
    const elbowGroup = new THREE.Group();
    elbowGroup.position.set(0, -upperLen, 0);
    const elServo = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 7.5, 12), M.charcoal());
    elServo.rotation.z = Math.PI / 2;
    elServo.castShadow = true;
    elbowGroup.add(elServo);

    // Forearm pivot angled smoothly forward toward workspace (+Z)
    const forePivot = new THREE.Group();
    forePivot.rotation.set(-0.56, 0, -side * 0.08);
    const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 2.6, foreLen, 12), M.black());
    foreArm.position.set(0, -foreLen / 2, 0);
    foreArm.castShadow = true;
    forePivot.add(foreArm);

    // Wrist & parallel-jaw gripper physically anchored at exact tip of forearm (0, -foreLen, 0)
    const wristGroup = new THREE.Group();
    wristGroup.position.set(0, -foreLen, 0);
    const wristCyl = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 2.8, 5, 10), M.charcoal());
    wristCyl.position.set(0, -1.5, 0);
    wristGroup.add(wristCyl);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.5, 4.5), M.darkGray());
    palm.position.set(0, -5.5, 0);
    palm.castShadow = true;
    wristGroup.add(palm);
    for (const fx of [-2.2, 2.2]) {
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.2, 2.2), M.silver());
      jaw.position.set(fx, -10.5, 0);
      wristGroup.add(jaw);
    }

    forePivot.add(wristGroup);
    elbowGroup.add(forePivot);
    upperPivot.add(elbowGroup);
    shoulderGroup.add(upperPivot);
    agv.add(shoulderGroup);
  }

  // Top neck & stereo binocular camera head
  const headY = 26 + torsoH;
  addBox(agv, 7, 10, 7, 0, headY, -4, M.silver());
  addBox(agv, 20, 8, 10, 0, headY + 9, 2, M.offWhite());
  addBox(agv, 16, 4.5, 1.2, 0, headY + 10.5, 7.2, M.black(), false);
  addCyl(agv, 1.8, 1.8, 1.8, -4.5, headY + 12, 7.5, M.skyBlue(), 10, false, Math.PI / 2);
  addCyl(agv, 1.8, 1.8, 1.8, 4.5, headY + 12, 7.5, M.skyBlue(), 10, false, Math.PI / 2);

  g.add(agv);
  return g;
}

function buildPurplePillar(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const sideMat = new THREE.MeshStandardMaterial({
    map: getSharedTextures().purplePillar,
    roughness: 0.48,
    metalness: 0.05,
  });
  const topPurple = M.purple();
  const boxH = h - 18;
  // Graphic printed on all 4 vertical faces so it reads from every viewpoint!
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, boxH, d),
    [sideMat, sideMat, topPurple, topPurple, sideMat, sideMat],
  );
  body.position.set(0, boxH / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Props sitting on top (matching t094.jpg!): green box, kraft box, red block, calibration checkerboard
  addKraftBox(g, 26, 16, 22, -13, boxH, -8, 0.08);
  addBox(g, 28, 12, 18, 11, boxH, 10, M.greenBox());
  addBox(g, 8, 7, 8, 4, boxH, 22, M.red());
  // Black-and-white calibration checkerboard leaning slightly on top
  const cbMat = new THREE.MeshStandardMaterial({
    map: getSharedTextures().checkerboard,
    roughness: 0.5,
  });
  const cb = new THREE.Mesh(new THREE.BoxGeometry(28, 20, 1.2), cbMat);
  cb.position.set(12, boxH + 10, -14);
  cb.rotation.set(-0.22, -0.3, 0);
  cb.castShadow = true;
  g.add(cb);

  return g;
}

function buildFoldingTable(w: number, d: number, h: number, prop?: string): THREE.Group {
  const g = new THREE.Group();
  const topY = h;
  const isDouble = d > 95;

  // Crisp matte white tabletop (+ subtle center split seam for double-paired hexapod table)
  addBox(g, w, 3.2, d, 0, topY - 3.2, 0, M.white());
  addBox(g, w + 0.3, 2.8, d + 0.3, 0, topY - 3.0, 0, M.lightGray(), false);
  addBox(g, w - 0.6, 0.5, d - 0.6, 0, topY - 0.5, 0, M.white(), false);
  if (isDouble) {
    addBox(g, w, 0.4, 0.8, 0, topY, 0, M.midGray(), false);
  }

  // Iconic white inverted-V angled steel legs with black casters!
  const addVLegPair = (lx: number, zCenter: number, spanD: number) => {
    const legH = topY - 8;
    const zOff = spanD * 0.4;
    for (const sign of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(3.4, legH * 1.06, 3.4), M.frameWhite());
      leg.position.set(lx, 5 + legH / 2, zCenter + sign * (zOff * 0.52));
      leg.rotation.x = -sign * 0.24;
      leg.castShadow = true;
      leg.receiveShadow = true;
      g.add(leg);
      addCaster(g, lx, zCenter + sign * zOff, 2.5);
    }
    addBox(g, 3.2, 3.2, zOff * 1.15, lx, 34, zCenter, M.frameWhite());
  };

  if (isDouble) {
    addVLegPair(-w / 2 + 12, -d / 4, d / 2 - 6);
    addVLegPair(w / 2 - 12, -d / 4, d / 2 - 6);
    addVLegPair(-w / 2 + 12, d / 4, d / 2 - 6);
    addVLegPair(w / 2 - 12, d / 4, d / 2 - 6);
    // Center modesty panels
    addBox(g, w - 26, 26, 2.2, 0, topY - 30, -3, M.lightGray());
    addBox(g, w - 26, 26, 2.2, 0, topY - 30, 3, M.lightGray());
  } else {
    addVLegPair(-w / 2 + 12, 0, d - 6);
    addVLegPair(w / 2 - 12, 0, d - 6);
    addBox(g, w - 24, 3.2, 3.2, 0, topY - 10, 0, M.frameWhite());
    // Light-gray modesty panel
    addBox(g, w - 26, 26, 2, 0, topY - 30, -d * 0.14, M.lightGray());
  }

  // Tabletop robotic & lab props
  if (prop === 'hexapod') {
    // Green-and-black 6-legged hexapod spider robot + black circular stand + kraft boxes
    const hx = -22;
    const hz = 12;
    addCyl(g, 13, 13, 2, hx, topY, hz, M.charcoal(), 16);
    addCyl(g, 9, 9, 5, hx, topY + 5, hz, M.esdGreen(), 6);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.25;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(16, 2.6, 2.6), M.black());
      leg.position.set(hx + Math.cos(a) * 14, topY + 6, hz + Math.sin(a) * 14);
      leg.rotation.y = -a;
      leg.rotation.z = -0.32;
      leg.castShadow = true;
      g.add(leg);
    }
    addKraftBox(g, 28, 16, 24, 34, topY, -24, 0.15);
    addLaptop(g, 24, topY, 26, -0.2);
    addBox(g, 22, 9, 18, -32, topY, -26, M.offWhite());
  } else if (prop === 'lidar') {
    // Iconic white-and-black cylindrical multi-layer robot platform (matches t146.jpg!)
    const lx = -12;
    addCyl(g, 17, 17, 14, lx, topY + 2, 2, M.white(), 20);
    addCyl(g, 17.5, 17.5, 2.5, lx, topY, 2, M.charcoal(), 20);
    addCyl(g, 17.5, 17.5, 3, lx, topY + 16, 2, M.charcoal(), 20);
    addCyl(g, 4.5, 5, 5, lx, topY + 19, 2, M.black(), 14);
    addBox(g, 16, 12, 14, 36, topY, -8, M.charcoal());
    addBox(g, 18, 4, 14, 30, topY, 14, M.darkGray());
  } else if (prop === 'mini_rover') {
    // White wheeled rover with bright YELLOW articulated robotic arm! (matches t146.jpg foreground!)
    const rx = -14;
    addBox(g, 28, 5, 22, rx, topY + 3.5, 4, M.white());
    for (const wx of [-10, 10]) {
      for (const wz of [-12, 12]) {
        addCyl(g, 4.2, 4.2, 3.2, rx + wx, topY, 4 + wz, M.rubber(), 12, true, Math.PI / 2);
      }
    }
    // Bright yellow articulated vertical arm
    addBox(g, 7, 5, 7, rx - 2, topY + 8.5, 4, M.amber());
    const a1 = new THREE.Mesh(new THREE.BoxGeometry(4.5, 24, 4.5), M.amber());
    a1.position.set(rx - 2, topY + 23, 4);
    a1.rotation.z = 0.12;
    a1.castShadow = true;
    g.add(a1);
    const a2 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 18, 3.8), M.amber());
    a2.position.set(rx + 4, topY + 35, 8);
    a2.rotation.z = -0.85;
    a2.castShadow = true;
    g.add(a2);
    // White parts tray + dark gamepad controller
    addBox(g, 34, 6, 20, 38, topY, 4, M.offWhite());
    addBox(g, 28, 5, 14, 38, topY + 3, 4, M.charcoal(), false);
    addBox(g, 14, 3.5, 9, -42, topY, 10, M.darkGray());
  } else if (prop === 'drone_frame') {
    // Black carbon-fiber X multi-rotor drone frame + parts trays
    const dx = -18;
    const arm1 = addBox(g, 38, 1.8, 3.2, dx, topY + 5, 2, M.black(), true, 0, Math.PI / 4, 0);
    const arm2 = addBox(g, 38, 1.8, 3.2, dx, topY + 5, 2, M.black(), true, 0, -Math.PI / 4, 0);
    void arm1;
    void arm2;
    addBox(g, 14, 6, 12, dx, topY + 2, 2, M.charcoal());
    for (const mx of [-13, 13]) {
      for (const mz of [-13, 13]) {
        addCyl(g, 3.2, 3.2, 4, dx + mx, topY + 5, 2 + mz, M.silver(), 10);
      }
    }
    addBox(g, 28, 7, 20, 28, topY, 0, M.darkGray());
    addKraftBox(g, 20, 11, 16, 32, topY, -14);
  } else {
    // General parts / laptops / open kraft box / power bricks
    addLaptop(g, -30, topY, 4, 0.12);
    addKraftBox(g, 24, 15, 20, 22, topY, -6, -0.1);
    addBox(g, 12, 3.5, 6, 0, topY, 14, M.charcoal(), false);
    addBox(g, 22, 6, 16, 46, topY, 8, M.offWhite());
  }

  return g;
}

function buildYellowTable(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const topY = h;
  // Smoothly rounded curved-end pale cream-yellow tabletop (#efe295, matching t030.jpg!)
  const hw = w / 2;
  const hd = d / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + 18, -hd);
  shape.lineTo(hw - 18, -hd);
  shape.bezierCurveTo(hw + 2, -hd, hw + 2, hd, hw - 18, hd);
  shape.lineTo(-hw + 18, hd);
  shape.bezierCurveTo(-hw - 2, hd, -hw - 2, -hd, -hw + 18, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 3.2, bevelEnabled: false, curveSegments: 16 });
  geo.rotateX(Math.PI / 2);
  const top = new THREE.Mesh(geo, M.yellowTable());
  top.position.set(0, topY, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  // Splayed angled white legs
  const legPos: [number, number, number, number][] = [
    [-hw + 18, -hd + 14, 0.08, -0.07],
    [hw - 18, -hd + 14, -0.08, -0.07],
    [-hw + 18, hd - 14, 0.08, 0.07],
    [hw - 18, hd - 14, -0.08, 0.07],
  ];
  for (const [lx, lz, rz, rx] of legPos) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(3.6, topY - 2, 3.6), M.frameWhite());
    leg.position.set(lx, (topY - 2) / 2, lz);
    leg.rotation.set(rx, 0, rz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    g.add(leg);
  }
  addBox(g, w - 38, 3.5, 4, 0, topY - 6.5, 0, M.frameWhite());

  // Dark laptop + cute white paper gift bag with red emblem & text bars + white power tower (matching t030.jpg!)
  addLaptop(g, -14, topY, -8, 0.08);
  const bagX = -46;
  const bagZ = 10;
  addBox(g, 24, 24, 10, bagX, topY, bagZ, M.white());
  addBox(g, 24.4, 2.2, 10.4, bagX, topY + 21.8, bagZ, M.offWhite(), false);
  // Cute red text bars + red emblem badge on both front (+Z) & back (-Z) faces
  for (const sz of [5.2, -5.2]) {
    addBox(g, 14, 2.4, 0.5, bagX, topY + 15.5, bagZ + sz, M.red(), false);
    addBox(g, 10, 1.4, 0.5, bagX, topY + 12.2, bagZ + sz, M.red(), false);
    addBox(g, 6.5, 6.5, 0.5, bagX, topY + 4.5, bagZ + sz, M.red(), false);
    addBox(g, 3.2, 1.2, 0.6, bagX, topY + 7.2, bagZ + (sz > 0 ? sz + 0.1 : sz - 0.1), M.white(), false);
    addBox(g, 1.2, 3.2, 0.6, bagX, topY + 6.2, bagZ + (sz > 0 ? sz + 0.1 : sz - 0.1), M.white(), false);
  }
  // Thin white cord bag handles
  addBox(g, 9, 4.5, 0.8, bagX, topY + 24, bagZ + 4, M.lightGray(), false);
  addBox(g, 9, 4.5, 0.8, bagX, topY + 24, bagZ - 4, M.lightGray(), false);

  addBox(g, 7, 16, 7, 14, topY, -6, M.white());
  addBox(g, 22, 0.4, 16, 38, topY, 14, M.white(), false);

  return g;
}

function buildWoodOrWhiteDesk(
  w: number,
  d: number,
  h: number,
  isWood: boolean,
  prop?: string,
): THREE.Group {
  const g = new THREE.Group();
  const topY = h;
  const hw = w / 2 - 4;
  const hd = d / 2 - 4;

  // White metal frame legs + crossbar
  addBox(g, 4, topY - 3, 4, -hw, 0, -hd, M.frameWhite());
  addBox(g, 4, topY - 3, 4, hw, 0, -hd, M.frameWhite());
  addBox(g, 4, topY - 3, 4, -hw, 0, hd, M.frameWhite());
  addBox(g, 4, topY - 3, 4, hw, 0, hd, M.frameWhite());
  addBox(g, 3.5, 3, d - 10, -hw, 10, 0, M.frameWhite());
  addBox(g, 3.5, 3, d - 10, hw, 10, 0, M.frameWhite());
  addBox(g, w - 10, 3.5, 3.5, 0, topY - 7, -hd + 2, M.frameWhite());

  // Oak or crisp white tabletop
  addBox(g, w, 3.2, d, 0, topY - 3.2, 0, isWood ? M.oak() : M.white());

  if (prop === 'desktop_arm') {
    // Monitor + articulated orange-yellow/silver desktop robotic arm!
    addMonitor(g, -w * 0.22, topY, -6, 0);
    const ax = w * 0.24;
    addCyl(g, 7.5, 8.5, 6, ax, topY, 2, M.charcoal(), 14);
    const seg1 = new THREE.Mesh(new THREE.BoxGeometry(5, 22, 5), M.amber());
    seg1.position.set(ax, topY + 15, 0);
    seg1.rotation.x = -0.22;
    seg1.castShadow = true;
    g.add(seg1);
    addCyl(g, 4, 4, 6.5, ax, topY + 24, -2, M.silver(), 12, true, 0, 0, Math.PI / 2);
    const seg2 = new THREE.Mesh(new THREE.BoxGeometry(4, 18, 4), M.amber());
    seg2.position.set(ax, topY + 30, 8);
    seg2.rotation.x = 1.05;
    seg2.castShadow = true;
    g.add(seg2);
    addBox(g, 5, 4, 7, ax, topY + 32, 18, M.charcoal());
  } else {
    addMonitor(g, -w * 0.14, topY, -6, 0);
    addKraftBox(g, 20, 12, 16, w * 0.3, topY, -8);
    addBox(g, 16, 4, 12, w * 0.28, topY, 14, M.offWhite());
  }

  return g;
}

function buildTvStand(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  // Wheeled black steel rolling base
  addBox(g, w * 0.78, 3.5, 6, 0, 6, -d * 0.32, M.charcoal());
  addBox(g, w * 0.78, 3.5, 6, 0, 6, d * 0.32, M.charcoal());
  addBox(g, 6, 3.5, d * 0.72, -w * 0.36, 6, 0, M.charcoal());
  addBox(g, 6, 3.5, d * 0.72, w * 0.36, 6, 0, M.charcoal());
  for (const cx of [-w * 0.36, w * 0.36]) {
    for (const cz of [-d * 0.32, d * 0.32]) addCaster(g, cx, cz, 2.8);
  }
  // Dual vertical steel columns + equipment shelf
  addCyl(g, 2.6, 2.6, h - 42, -20, 8, -4, M.charcoal(), 12);
  addCyl(g, 2.6, 2.6, h - 42, 20, 8, -4, M.charcoal(), 12);
  addBox(g, 52, 2.4, 28, 0, 62, 6, M.darkGray());
  // Large flatscreen display (65-inch lab TV)
  const tvH = 66;
  const tvY = h - tvH - 2;
  addBox(g, w, tvH, 4.5, 0, tvY, 0, M.black());
  addBox(g, w - 4, tvH - 4, 0.6, 0, tvY + 2, 2.3, stdMat(0x1b242c, 0.22, 0.18), false);
  return g;
}

function buildRackSteel(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const hw = w / 2 - 2.5;
  const hd = d / 2 - 2.5;
  for (const px of [-hw, hw]) {
    for (const pz of [-hd, hd]) {
      addBox(g, 3.5, h, 3.5, px, 0, pz, M.silver());
    }
  }
  const levels = [14, 62, 112, 162];
  levels.forEach((ly, idx) => {
    addBox(g, w - 2, 3, d - 2, 0, ly, 0, M.steel());
    if (idx === 0) {
      addKraftBox(g, 42, 30, 34, -w * 0.22, ly + 3, 0);
      addBox(g, 38, 24, 32, w * 0.22, ly + 3, 0, M.offWhite());
    } else if (idx === 1) {
      addBox(g, 32, 24, 30, -w * 0.26, ly + 3, 0, M.darkGray());
      addKraftBox(g, 36, 26, 30, w * 0.16, ly + 3, 0);
    } else if (idx === 2) {
      addBox(g, 28, 20, 26, -w * 0.24, ly + 3, 0, M.skyBlue());
      addBox(g, 30, 22, 26, w * 0.2, ly + 3, 0, M.white());
    } else {
      addKraftBox(g, 38, 18, 30, 0, ly + 3, 0);
    }
  });
  return g;
}

function buildFilamentCart(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const hw = w / 2 - 4;
  const hd = d / 2 - 4;
  for (const cx of [-hw, hw]) {
    for (const cz of [-hd, hd]) {
      addCaster(g, cx, cz, 2.8);
      addCyl(g, 1.8, 1.8, h - 6, cx, 6, cz, M.silver(), 10);
    }
  }
  addBox(g, w - 4, 2.5, d - 4, 0, 14, 0, M.silver());
  addBox(g, w - 4, 2.5, d - 4, 0, 44, 0, M.silver());
  addBox(g, w - 4, 2.5, d - 4, 0, h - 10, 0, M.silver());
  // Rows of colorful 3D-printer filament spools!
  const spoolColors = [M.white(), M.black(), M.cyan(), M.orange(), M.red(), M.safetyYellow(), M.royalBlue()];
  for (let i = 0; i < 7; i++) {
    const sx = -w * 0.36 + i * ((w * 0.72) / 6);
    addCyl(g, 9, 9, 6, sx, 19, 0, spoolColors[i % spoolColors.length], 14, true, 0, 0, Math.PI / 2);
    addCyl(g, 9, 9, 6, sx, 49, 0, spoolColors[(i + 3) % spoolColors.length], 14, true, 0, 0, Math.PI / 2);
  }
  addKraftBox(g, 28, 14, 24, -12, h - 7.5, 0);
  return g;
}

function buildGantryStand(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  // Sleek white/silver single-mast wheeled mobile robot lift stand (matches t128.jpg & t140.jpg!)
  const hw = w * 0.36;
  const hd = d * 0.42;
  // Compact low-profile white H-base on 4 swivel casters
  addBox(g, 4.5, 4.5, d * 0.86, -hw, 5.5, 0, M.frameWhite());
  addBox(g, 4.5, 4.5, d * 0.86, hw, 5.5, 0, M.frameWhite());
  addBox(g, hw * 2 + 4.5, 5, 6, 0, 5.5, -hd + 8, M.frameWhite());
  for (const cx of [-hw, hw]) {
    for (const cz of [-hd, hd]) addCaster(g, cx, cz, 2.5);
  }
  // Single angled white/silver upright mast rising from rear-center (never blocks sightlines!)
  const mastH = Math.max(122, h - 32);
  const mast = new THREE.Mesh(new THREE.BoxGeometry(6.5, mastH, 8.5), M.frameWhite());
  mast.position.set(0, 8 + mastH / 2, -hd + 10);
  mast.rotation.x = 0.06;
  mast.castShadow = true;
  mast.receiveShadow = true;
  g.add(mast);
  // Brushed silver hydraulic actuator housing & push handles along mast
  addBox(g, 10, 32, 10, 0, 56, -hd + 14, M.silver());
  addBox(g, 24, 2.4, 2.4, 0, 96, -hd + 5, M.charcoal(), false);
  // Sleek angled top cantilever boom arm extending gracefully forward & upward
  const boomLen = Math.max(46, d * 0.82);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(5, 5.5, boomLen), M.frameWhite());
  boom.position.set(0, mastH + 14, 2);
  boom.rotation.x = -0.34;
  boom.castShadow = true;
  g.add(boom);
  // Compact steel spreader hook at boom tip
  addBox(g, 20, 2.4, 2.4, 0, mastH + 22, boomLen * 0.45, M.silver(), false);
  addCyl(g, 1.0, 1.0, 14, 0, mastH + 9, boomLen * 0.45, M.charcoal(), 8, false);
  return g;
}

function buildFlightCases(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  // White lower cabinet (Y = 0..56)
  const cabH = Math.min(58, h * 0.46);
  addBox(g, w, cabH, d, 0, 0, 0, M.white());
  addBox(g, w - 6, cabH - 8, 1.2, 0, 4, d / 2 + 0.1, M.offWhite(), false);
  // 3 stacked black-and-silver aluminum flight cases on top
  let curY = cabH;
  const caseHs = [26, 24, 22];
  caseHs.forEach((ch, idx) => {
    const cw = w - 6 - idx * 4;
    const cd = d - 4 - idx * 2;
    addBox(g, cw, ch, cd, 0, curY, 0, M.charcoal());
    // Silver aluminum edge trim bars
    addBox(g, cw + 0.8, 2.2, cd + 0.8, 0, curY, 0, M.silver(), false);
    addBox(g, cw + 0.8, 2.2, cd + 0.8, 0, curY + ch - 2.2, 0, M.silver(), false);
    addBox(g, 5, 5, 1.6, -cw * 0.25, curY + ch * 0.45, cd / 2 + 0.6, M.chrome(), false);
    addBox(g, 5, 5, 1.6, cw * 0.25, curY + ch * 0.45, cd / 2 + 0.6, M.chrome(), false);
    curY += ch;
  });
  return g;
}

function buildBlackCart(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const hw = w / 2 - 4;
  const hd = d / 2 - 4;
  for (const cx of [-hw, hw]) {
    for (const cz of [-hd, hd]) {
      addCaster(g, cx, cz, 2.6);
      addBox(g, 3.2, h - 6, 3.2, cx, 5, cz, M.charcoal());
    }
  }
  addBox(g, w, 3, d, 0, 18, 0, M.darkGray());
  addBox(g, w, 3.2, d, 0, h - 3.2, 0, M.charcoal());
  addBox(g, 28, 14, 22, -14, h, 0, M.offWhite());
  addKraftBox(g, 24, 12, 18, 18, h, 0);
  return g;
}

function buildEasel(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const legL = h * 1.02;
  const l1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, legL, 3.2), M.oak());
  l1.position.set(-w * 0.26, h / 2, d * 0.15);
  l1.rotation.set(-0.08, 0, -0.11);
  l1.castShadow = true;
  g.add(l1);
  const l2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, legL, 3.2), M.oak());
  l2.position.set(w * 0.26, h / 2, d * 0.15);
  l2.rotation.set(-0.08, 0, 0.11);
  l2.castShadow = true;
  g.add(l2);
  const l3 = new THREE.Mesh(new THREE.BoxGeometry(3.2, legL, 3.2), M.oak());
  l3.position.set(0, h / 2, -d * 0.26);
  l3.rotation.x = 0.2;
  l3.castShadow = true;
  g.add(l3);
  addBox(g, w * 0.85, 3.5, 6, 0, h * 0.44, d * 0.2, M.oak());
  addBox(g, w * 0.78, h * 0.38, 2, 0, h * 0.48, d * 0.12, M.white());
  return g;
}

function buildNarrowShelf(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const hw = w / 2 - 2;
  const hd = d / 2 - 2;
  for (const px of [-hw, hw]) {
    for (const pz of [-hd, hd]) addBox(g, 2.5, h, 2.5, px, 0, pz, M.frameWhite());
  }
  const ys = [8, 42, 76, 110, h - 4];
  ys.forEach((y, i) => {
    addBox(g, w - 2, 2.4, d - 2, 0, y, 0, M.white());
    if (i < 4) {
      addBox(g, w - 12, 16, d - 10, 0, y + 2.4, 0, i % 2 === 0 ? M.lightGray() : M.offWhite());
    }
  });
  return g;
}

function buildWhiteCab(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  addBox(g, w, h, d, 0, 0, 0, M.white());
  addBox(g, (w - 8) / 2, h - 10, 1.2, -w / 4, 5, d / 2 + 0.1, M.offWhite(), false);
  addBox(g, (w - 8) / 2, h - 10, 1.2, w / 4, 5, d / 2 + 0.1, M.offWhite(), false);
  addBox(g, 1.5, 10, 1.8, -4, h * 0.56, d / 2 + 1.1, M.midGray(), false);
  addBox(g, 1.5, 10, 1.8, 4, h * 0.56, d / 2 + 1.1, M.midGray(), false);
  // Desktop laser printer / equipment sitting on top
  addBox(g, 42, 20, 34, -w * 0.16, h, -2, M.offWhite());
  addBox(g, 34, 6, 12, -w * 0.16, h + 14, 10, M.charcoal(), false);
  addBox(g, 24, 10, 20, w * 0.25, h, 2, M.white());
  return g;
}

function buildDrawerUnit(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  for (const cx of [-w / 2 + 6, w / 2 - 6]) {
    for (const cz of [-d / 2 + 6, d / 2 - 6]) addCaster(g, cx, cz, 2.2);
  }
  addBox(g, w, h - 4, d, 0, 4, 0, M.white());
  const dH = (h - 10) / 3;
  for (let i = 0; i < 3; i++) {
    addBox(g, w - 4, dH - 2.2, 1.2, 0, 6 + i * dH, d / 2 + 0.2, M.offWhite(), false);
    addBox(g, 12, 1.6, 1.5, 0, 6 + i * dH + dH * 0.65, d / 2 + 1.2, M.midGray(), false);
  }
  return g;
}

function buildHandTruck(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  // Black flatbed platform dolly + curved steel push handle (matches t134.jpg bottom right!)
  for (const cx of [-w / 2 + 8, w / 2 - 8]) {
    for (const cz of [-d / 2 + 8, d / 2 - 8]) addCaster(g, cx, cz, 3.6);
  }
  addBox(g, w, 5.5, d, 0, 7, 0, M.charcoal());
  // Upright curved handle at -X end
  addCyl(g, 1.8, 1.8, h - 12, -w / 2 + 6, 12, -d / 2 + 7, M.darkGray(), 10);
  addCyl(g, 1.8, 1.8, h - 12, -w / 2 + 6, 12, d / 2 - 7, M.darkGray(), 10);
  addCyl(g, 1.8, 1.8, d - 14, -w / 2 + 6, h - 2, 0, M.darkGray(), 10, true, Math.PI / 2);
  addBox(g, 2.4, 8, d - 14, -w / 2 + 6, h * 0.45, 0, M.black(), false);
  return g;
}

function buildFoldedTableStack(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  // Two stacked folded white tables on floor (matches t134.jpg foreground!)
  addBox(g, w, 4, d, 0, 6, 0, M.white());
  addBox(g, w - 10, 4, d - 10, 0, 2, 0, M.lightGray());
  addBox(g, w - 2, 4, d - 2, 1, Math.min(18, h - 6), 0, M.white(), true, 0, 0.03, 0);
  addBox(g, w - 14, 3.5, d - 14, 1, Math.min(14, h - 10), 0, M.frameWhite());
  return g;
}

function buildWrappedPallet(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  addBox(g, w, 10, d, 0, 0, 0, M.oak());
  addKraftBox(g, w - 6, h - 12, d - 6, 0, 10, 0);
  addBox(g, w - 2, h - 10, d - 2, 0, 10, 0, M.wrapFilm(), false);
  return g;
}

function buildExtinguisher(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  // Twin red fire extinguishers
  for (const ox of [-w * 0.24, w * 0.24]) {
    addCyl(g, 7.5, 7.5, h - 14, ox, 0, 0, M.red(), 16);
    addCyl(g, 3, 7.5, 5, ox, h - 14, 0, M.red(), 14);
    addCyl(g, 2.2, 2.2, 5, ox, h - 9, 0, M.charcoal(), 10);
    addBox(g, 8, 2.4, 2.2, ox + 3, h - 6, 0, M.black(), false);
    addBox(g, 1.6, 22, 1.6, ox - 7.5, h - 30, 2, M.black(), false);
  }
  return g;
}

function buildPurifier(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const r = Math.min(w, d) / 2;
  addCyl(g, r, r, h - 2, 0, 0, 0, M.white(), 24);
  addCyl(g, r - 2, r - 2, 2.2, 0, h - 2, 0, M.lightGray(), 20, false);
  addCyl(g, r * 0.72, r * 0.72, 0.8, 0, h, 0, M.darkGray(), 18, false);
  return g;
}

function buildRouterTable(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const hw = w / 2 - 4;
  const hd = d / 2 - 4;
  for (const lx of [-hw, hw]) {
    for (const lz of [-hd, hd]) addBox(g, 4.5, h - 3.5, 4.5, lx, 0, lz, M.white());
  }
  addBox(g, w, 3.8, d, 0, h - 3.8, 0, M.white());
  // White multi-antenna Wi-Fi router on black mat (matches t024.jpg!)
  addBox(g, 26, 0.6, 22, 0, h, 0, M.charcoal(), false);
  addBox(g, 20, 3.5, 14, 0, h + 0.6, 0, M.white());
  for (let i = -2; i <= 2; i++) {
    addCyl(g, 0.7, 0.7, 15, i * 4.2, h + 3.5, -5.5, M.white(), 8, false);
  }
  return g;
}

function buildLeaningBoard(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  // Tall wood-edged foam/composite panel leaning against corner wall (matches t016/t018.jpg!)
  const board = new THREE.Mesh(new THREE.BoxGeometry(7.5, h, d - 4), M.oak());
  board.position.set(-4, h / 2, 0);
  board.rotation.z = 0.05;
  board.castShadow = true;
  board.receiveShadow = true;
  g.add(board);
  const face = new THREE.Mesh(new THREE.BoxGeometry(8.1, h - 10, d - 12), M.beige());
  face.position.set(-4, h / 2, 0);
  face.rotation.z = 0.05;
  g.add(face);
  // Iconic brushed-metal round base floor stand beside leaning board (matches t016/t018.jpg!)
  addCyl(g, 17, 17.5, 0.9, 18, 0, 8, M.steel(), 24, false);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 22, 10), M.darkGray());
  post.position.set(16, 11, 2);
  post.rotation.z = 0.16;
  post.castShadow = true;
  g.add(post);
  return g;
}

// === Sculpted Multi-Part Lab & Office Chairs ===
function addFiveStarBase(g: THREE.Group, r = 24, mat = M.charcoal()) {
  addCyl(g, 2.2, 2.5, 31, 0, 7, 0, M.steel(), 10);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(r, 2.0, 2.5), mat);
    arm.position.set(Math.cos(a) * (r / 2), 5.6, Math.sin(a) * (r / 2));
    arm.rotation.y = -a;
    arm.castShadow = true;
    g.add(arm);
    addCaster(g, Math.cos(a) * (r - 2), Math.sin(a) * (r - 2), 2.1);
  }
}

function buildMeshChair(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  addFiveStarBase(g, Math.min(w, d) * 0.43, M.charcoal());
  const seatY = 44;
  // Sleek contoured fabric seat with rounded front waterfall edge
  addBox(g, w * 0.74, 4.2, d * 0.66, 0, seatY - 2, 1, M.charcoal());
  addCyl(g, 2.1, 2.1, w * 0.74, 0, seatY - 2, d * 0.34, M.charcoal(), 12, false, 0, 0, Math.PI / 2);
  // Slim ergonomic mesh backrest (black outer frame + breathable dark-gray mesh + curved lumbar spine)
  const backGroup = new THREE.Group();
  backGroup.position.set(0, seatY + 2, -d * 0.31);
  backGroup.rotation.x = -0.14;
  const bw = w * 0.68;
  const bh = 46;
  // Slim outer frame rails
  addBox(backGroup, 2.6, bh, 2.6, -bw / 2 + 1.3, 0, 0, M.charcoal());
  addBox(backGroup, 2.6, bh, 2.6, bw / 2 - 1.3, 0, 0, M.charcoal());
  addBox(backGroup, bw, 2.6, 2.6, 0, bh - 2.6, 0, M.charcoal());
  addBox(backGroup, bw, 2.6, 2.6, 0, 0, 0, M.charcoal());
  // Semi-translucent dark mesh center panel + lumbar support bar
  addBox(backGroup, bw - 5, bh - 5, 1.0, 0, 2.5, 0, stdMat(0x3a4148, 0.82, 0.04), false);
  addBox(backGroup, bw - 4, 4.5, 2.2, 0, 14, -1.2, M.charcoal(), false);
  // Slim neck stem + contoured headrest
  addBox(backGroup, 4, 8, 2.2, 0, bh, -0.5, M.charcoal(), false);
  addBox(backGroup, 23, 10, 3.2, 0, Math.min(h - seatY - 12, bh + 6), 0.5, M.charcoal());
  g.add(backGroup);
  // Slim T-shaped armrests
  for (const sx of [-w * 0.4, w * 0.4]) {
    addBox(g, 2.2, 17, 2.6, sx, seatY, -1, M.charcoal());
    addBox(g, 4.5, 2.0, 20, sx, seatY + 16.5, 2, M.charcoal());
  }
  return g;
}

function buildWhiteChair(w: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const seatY = 44;
  const rx = w * 0.35;
  const rz = d * 0.35;
  // Sleek slim white tubular 4-legged wheeled lab chair (matches t030.jpg & t082.jpg!)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.0, seatY - 3, 8), M.frameWhite());
      leg.position.set(sx * rx * 0.8, 4 + (seatY - 5) / 2, sz * rz * 0.8);
      leg.rotation.set(sz * 0.14, 0, -sx * 0.14);
      leg.castShadow = true;
      g.add(leg);
      addCaster(g, sx * rx, sz * rz, 2.0);
    }
  }
  // Thin sculpted white polypropylene shell seat with smooth rounded front lip
  addBox(g, w * 0.72, 2.8, d * 0.66, 0, seatY - 0.5, 2, M.white());
  const frontLip = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 1.4, w * 0.72, 12),
    M.white(),
  );
  frontLip.position.set(0, seatY + 0.9, 2 + d * 0.33);
  frontLip.rotation.z = Math.PI / 2;
  frontLip.castShadow = true;
  g.add(frontLip);
  // Curved contoured 3-segment ergonomic wrap backrest (much sleeker than a single slab!)
  const backH = 32;
  const centerBack = new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, backH, 2.2), M.white());
  centerBack.position.set(0, seatY + 17, -d * 0.33);
  centerBack.rotation.x = -0.15;
  centerBack.castShadow = true;
  g.add(centerBack);
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.22, backH - 4, 2.0), M.white());
    wing.position.set(sx * (w * 0.3), seatY + 15.5, -d * 0.26);
    wing.rotation.set(-0.12, -sx * 0.56, 0);
    wing.castShadow = true;
    g.add(wing);
    // Low curved armrest sweep curving into seat edge
    const sideLip = new THREE.Mesh(new THREE.BoxGeometry(2.0, 9, d * 0.34), M.white());
    sideLip.position.set(sx * (w * 0.36), seatY + 5, -d * 0.08);
    sideLip.rotation.z = -sx * 0.14;
    sideLip.castShadow = true;
    g.add(sideLip);
  }
  return g;
}

function buildBeigeChair(w: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const seatY = 44;
  for (const sx of [-w * 0.36, w * 0.36]) {
    for (const sz of [-d * 0.34, d * 0.34]) {
      addCyl(g, 1.6, 1.3, seatY, sx, 0, sz, M.oak(), 10);
    }
  }
  addBox(g, w * 0.82, 8, d * 0.76, 0, seatY - 2, 2, M.beige());
  const back = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 30, 6), M.beige());
  back.position.set(0, seatY + 18, -d * 0.32);
  back.rotation.x = -0.12;
  back.castShadow = true;
  g.add(back);
  for (const sx of [-w * 0.39, w * 0.39]) {
    addBox(g, 6, 16, d * 0.64, sx, seatY + 4, -2, M.beige());
  }
  return g;
}

function buildGraySwivel(w: number, d: number): THREE.Group {
  const g = new THREE.Group();
  addFiveStarBase(g, Math.min(w, d) * 0.42, M.frameWhite());
  const seatY = 44;
  const gMat = stdMat(0x8e969e, 0.72, 0.04);
  addBox(g, w * 0.8, 6, d * 0.76, 0, seatY - 2, 2, gMat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 34, 5), gMat);
  back.position.set(0, seatY + 19, -d * 0.32);
  back.rotation.x = -0.14;
  back.castShadow = true;
  g.add(back);
  for (const sx of [-w * 0.38, w * 0.38]) {
    addBox(g, 5, 16, d * 0.54, sx, seatY + 3, -3, gMat);
  }
  return g;
}

function buildStool(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const r = Math.min(w, d) * 0.44;
  const sMat = stdMat(0x5b7082, 0.56, 0.08);
  addCyl(g, r * 0.86, r * 0.98, h - 4, 0, 0, 0, sMat, 16);
  addCyl(g, r * 0.92, r * 0.88, 4.5, 0, h - 4.5, 0, stdMat(0x4b5f70, 0.52, 0.08), 16);
  return g;
}

function buildGenericBlock(w: number, d: number, h: number, colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const mat = stdMat(colorHex, 0.58, 0.08);
  addBox(g, w, h, d, 0, 0, 0, mat);
  addBox(g, w + 0.4, 2.4, d + 0.4, 0, h - 2.4, 0, M.lightGray(), false);
  return g;
}

/**
 * Main factory: builds a detailed 3D equipment/robot/furniture group
 * Local -Z = back (wall side), Local +Z = front (operator/facing side), Y = 0 is floor.
 */
export function createFurnitureModel(
  item: CatalogItem,
  w: number,
  d: number,
  h: number,
): THREE.Group {
  switch (item.style) {
    case 'esd_bench':
      return buildEsdBench(w, d, h, item.prop);
    case 'motor_cab':
      return buildMotorCab(w, d, h);
    case 'printer_table_1':
      return buildPrinterTable1(w, d);
    case 'printer_table_2':
      return buildPrinterTable2(w, d);
    case 'chiller':
      return buildChiller(w, d, h);
    case 'chamber':
      return buildChamber(w, d, h);
    case 'folding_screen':
      return buildFoldingScreen(w, d, h);
    case 'rack_steel':
      return buildRackSteel(w, d, h);
    case 'filament_cart':
      return buildFilamentCart(w, d, h);
    case 'cnc_crate':
      return buildCncCrate(w, d, h);
    case 'purifier':
      return buildPurifier(w, d, h);
    case 'router_table':
      return buildRouterTable(w, d, h);
    case 'leaning_board':
      return buildLeaningBoard(w, d, h);
    case 'yellow_table':
      return buildYellowTable(w, d, h);
    case 'wood_desk':
      return buildWoodOrWhiteDesk(w, d, h, true, item.prop);
    case 'white_desk':
      return buildWoodOrWhiteDesk(w, d, h, false, item.prop);
    case 'folding_table':
      return buildFoldingTable(w, d, h, item.prop);
    case 'arena':
      return buildArena(w, d, h);
    case 'tv_stand':
      return buildTvStand(w, d, h);
    case 'yellow_cab':
      return buildYellowCab(w, d, h);
    case 'blue_step_rack':
      return buildBlueStepRack(w, d, h);
    case 'go2_case':
      return buildGo2Case(w, d);
    case 'wheel_rover':
      return buildWheelRover(w, d);
    case 'dual_arm_robot':
      return buildDualArmRobot(w, d, h);
    case 'purple_pillar':
      return buildPurplePillar(w, d, h);
    case 'gantry_stand':
      return buildGantryStand(w, d, h);
    case 'flight_cases':
      return buildFlightCases(w, d, h);
    case 'black_cart':
      return buildBlackCart(w, d, h);
    case 'easel':
      return buildEasel(w, d, h);
    case 'narrow_shelf':
      return buildNarrowShelf(w, d, h);
    case 'white_cab':
      return buildWhiteCab(w, d, h);
    case 'drawer_unit':
      return buildDrawerUnit(w, d, h);
    case 'hand_truck':
      return buildHandTruck(w, d, h);
    case 'folded_table_stack':
      return buildFoldedTableStack(w, d, h);
    case 'wrapped_pallet':
      return buildWrappedPallet(w, d, h);
    case 'extinguisher':
      return buildExtinguisher(w, d, h);
    case 'mesh_chair':
      return buildMeshChair(w, d, h);
    case 'white_chair':
      return buildWhiteChair(w, d);
    case 'beige_chair':
      return buildBeigeChair(w, d);
    case 'gray_swivel':
      return buildGraySwivel(w, d);
    case 'stool':
      return buildStool(w, d, h);
    case 'block':
    default:
      return buildGenericBlock(w, d, h, item.color);
  }
}
