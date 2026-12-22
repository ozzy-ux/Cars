import * as THREE from 'three';
import type { ShadingMode } from './dimensions';

export interface LowriderMaterialSet {
  paint: THREE.MeshPhysicalMaterial;
  trimZone: THREE.MeshStandardMaterial;
  roofFloralZone: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshStandardMaterial;
  grille: THREE.MeshStandardMaterial;
  headlightLens: THREE.MeshStandardMaterial;
  taillightLens: THREE.MeshStandardMaterial;
  amberSignal: THREE.MeshStandardMaterial;
  licensePlate: THREE.MeshStandardMaterial;
  tire: THREE.MeshStandardMaterial;
  whitewall: THREE.MeshStandardMaterial;
  spokeDisc: THREE.MeshStandardMaterial;
  underbody: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

function createGrilleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1d141c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle metallic chrome eggcrate bars
  ctx.fillStyle = '#d8dee6';
  const cols = 20;
  const rows = 5;
  for (let i = 0; i <= cols; i++) {
    const x = (i / cols) * canvas.width;
    ctx.fillRect(x - 2.5, 0, 5, canvas.height);
  }
  for (let j = 0; j <= rows; j++) {
    const y = (j / rows) * canvas.height;
    ctx.fillRect(0, y - 3, canvas.width, 6);
  }

  // Center slight shadow depth
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, 'rgba(255,255,255,0.22)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createGlassGradientTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#c3a4da');
  grad.addColorStop(0.42, '#9a6cb3');
  grad.addColorStop(1, '#6f4b87');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Iconic stylized diagonal reflection stripes
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.save();
  ctx.translate(128, 128);
  ctx.rotate(-0.62);
  ctx.fillRect(-190, -28, 380, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(-190, 18, 380, 14);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

interface RosePalette {
  outer: string;
  mid: string;
  inner: string;
  center: string;
}

const ROSE_PALETTES: RosePalette[] = [
  { outer: '#b92030', mid: '#e03545', inner: '#f46d75', center: '#7a1220' }, // crimson red
  { outer: '#d19816', mid: '#f3c330', inner: '#fae078', center: '#9b6708' }, // golden yellow
  { outer: '#1d7a91', mid: '#2ca9c4', inner: '#6cd0e0', center: '#134e5e' }, // turquoise
  { outer: '#5e2c7d', mid: '#8648ad', inner: '#b57bd6', center: '#3f1a57' }, // royal purple
  { outer: '#a31f58', mid: '#d63878', inner: '#ee7aa8', center: '#6f113a' }, // hot magenta
  { outer: '#cf686d', mid: '#f09595', inner: '#fac5bf', center: '#9b3d43' }, // blush coral
];

const INK_COLOR = '#3a1d22';

function drawLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  angle: number,
  dark = false,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const w = len * 0.42;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -w, len, 0);
  ctx.quadraticCurveTo(len * 0.45, w, 0, 0);
  ctx.closePath();

  ctx.fillStyle = dark ? '#558550' : '#73a65f';
  ctx.fill();
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = Math.max(1.8, len * 0.055);
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Midrib vein and subtle side veins
  ctx.beginPath();
  ctx.moveTo(len * 0.08, 0);
  ctx.lineTo(len * 0.88, 0);
  ctx.moveTo(len * 0.34, 0);
  ctx.lineTo(len * 0.52, -w * 0.45);
  ctx.moveTo(len * 0.42, 0);
  ctx.lineTo(len * 0.62, w * 0.42);
  ctx.strokeStyle = 'rgba(58, 29, 34, 0.55)';
  ctx.lineWidth = Math.max(1.1, len * 0.032);
  ctx.stroke();

  ctx.restore();
}

function drawRoseBud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  palette: RosePalette,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Tiny sepal leaves at base
  drawLeaf(ctx, -r * 0.4, r * 0.1, r * 1.15, Math.PI * 0.72, true);
  drawLeaf(ctx, r * 0.4, r * 0.1, r * 1.15, Math.PI * 0.28, true);

  ctx.beginPath();
  ctx.ellipse(0, -r * 0.25, r * 0.62, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = palette.mid;
  ctx.fill();
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = Math.max(1.8, r * 0.1);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-r * 0.1, -r * 0.38, r * 0.32, 0.2, Math.PI * 1.4);
  ctx.strokeStyle = palette.inner;
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.stroke();

  ctx.restore();
}

function drawIllustratedRose(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rotation: number,
  palette: RosePalette,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);

  const lineW = Math.max(2.0, r * 0.062);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Ring 1: 6 broad outer petals
  const outerCount = 6;
  for (let i = 0; i < outerCount; i++) {
    const a = (i / outerCount) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.08);
    ctx.bezierCurveTo(r * 0.7, -r * 0.22, r * 1.08, -r * 0.56, r * 0.42, -r * 0.96);
    ctx.quadraticCurveTo(0, -r * 1.08, -r * 0.42, -r * 0.96);
    ctx.bezierCurveTo(-r * 1.08, -r * 0.56, -r * 0.7, -r * 0.22, 0, r * 0.08);
    ctx.closePath();
    ctx.fillStyle = palette.outer;
    ctx.fill();
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = lineW;
    ctx.stroke();

    // Subtle sunlit outer rim arc
    ctx.beginPath();
    ctx.arc(0, -r * 0.58, r * 0.34, Math.PI * 1.15, Math.PI * 1.85);
    ctx.strokeStyle = palette.inner;
    ctx.lineWidth = lineW * 0.75;
    ctx.stroke();
    ctx.restore();
  }

  // Ring 2: 5 mid ruffled petals rotated half-step
  const midCount = 5;
  for (let i = 0; i < midCount; i++) {
    const a = (i / midCount) * Math.PI * 2 + 0.35;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.05);
    ctx.bezierCurveTo(r * 0.52, -r * 0.14, r * 0.74, -r * 0.44, r * 0.3, -r * 0.68);
    ctx.quadraticCurveTo(0, -r * 0.78, -r * 0.3, -r * 0.68);
    ctx.bezierCurveTo(-r * 0.74, -r * 0.44, -r * 0.52, -r * 0.14, 0, r * 0.05);
    ctx.closePath();
    ctx.fillStyle = palette.mid;
    ctx.fill();
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = lineW * 0.92;
    ctx.stroke();
    ctx.restore();
  }

  // Ring 3: 4 bright inner cup petals
  const innerCount = 4;
  for (let i = 0; i < innerCount; i++) {
    const a = (i / innerCount) * Math.PI * 2 + 0.62;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.24, r * 0.26, r * 0.21, 0, 0, Math.PI * 2);
    ctx.fillStyle = palette.inner;
    ctx.fill();
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = lineW * 0.85;
    ctx.stroke();
    ctx.restore();
  }

  // Tight spiral core
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = palette.center;
  ctx.fill();
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = lineW * 0.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.12, 0.3, Math.PI * 1.65);
  ctx.strokeStyle = palette.inner;
  ctx.lineWidth = lineW * 0.65;
  ctx.stroke();

  ctx.restore();
}

function createSeamlessFloralTapestryTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm peach-cream vintage canvas base matching the top/rear references
  ctx.fillStyle = '#f6d9c4';
  ctx.fillRect(0, 0, size, size);

  // Subtle organic woven speckle texture
  for (let i = 0; i < 650; i++) {
    const sx = (i * 197) % size;
    const sy = (i * 353) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180,115,90,0.06)' : 'rgba(255,248,240,0.12)';
    ctx.fillRect(sx, sy, 3, 3);
  }

  // Hand-curated balanced tile coordinates [x, y, radius, rot, paletteIdx]
  const blooms: [number, number, number, number, number][] = [
    [135, 130, 82, 0.2, 0], // red
    [390, 120, 74, 1.1, 1], // yellow
    [665, 155, 80, 2.3, 2], // turquoise
    [905, 115, 72, 0.8, 4], // magenta
    [260, 310, 78, 1.8, 3], // purple
    [535, 345, 84, 0.4, 5], // coral
    [825, 355, 76, 2.7, 1], // yellow
    [90, 445, 70, 1.4, 2], // turquoise
    [395, 550, 82, 0.7, 0], // red
    [690, 565, 76, 2.0, 4], // magenta
    [955, 595, 72, 0.1, 3], // purple
    [165, 700, 80, 1.6, 1], // yellow
    [515, 765, 74, 2.5, 2], // turquoise
    [805, 795, 84, 0.5, 0], // red
    [295, 920, 72, 1.2, 4], // magenta
    [645, 935, 74, 2.9, 5], // coral
    [60, 935, 68, 0.9, 5], // coral
  ];

  // Small filler buds [x, y, r, angle, paletteIdx]
  const buds: [number, number, number, number, number][] = [
    [268, 108, 28, -0.5, 4],
    [530, 145, 26, 0.6, 0],
    [795, 225, 27, -0.8, 3],
    [400, 290, 26, 0.9, 5],
    [685, 340, 28, -0.3, 0],
    [235, 515, 28, 0.4, 1],
    [545, 555, 26, -0.6, 3],
    [840, 540, 26, 0.7, 2],
    [335, 740, 28, -0.4, 5],
    [655, 755, 26, 0.8, 1],
    [115, 260, 26, 0.5, 1],
    [940, 885, 27, -0.7, 2],
  ];

  // Helper to wrap any draw call seamlessly across all 9 toroidal tile offsets
  const drawWrapped = (fn: (ox: number, oy: number) => void) => {
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        fn(ox, oy);
      }
    }
  };

  // Pass 1: Leaf sprigs underneath blooms
  drawWrapped((ox, oy) => {
    blooms.forEach(([x, y, r, rot], i) => {
      const leafCount = 4;
      for (let k = 0; k < leafCount; k++) {
        const angle = rot + (k / leafCount) * Math.PI * 2 + 0.35 * (i % 2 === 0 ? 1 : -1);
        const startX = x + ox + Math.cos(angle) * r * 0.48;
        const startY = y + oy + Math.sin(angle) * r * 0.48;
        drawLeaf(ctx, startX, startY, r * 0.95, angle, k % 2 === 0);
      }
    });
  });

  // Pass 2: Small connecting rosebuds
  drawWrapped((ox, oy) => {
    buds.forEach(([x, y, r, a, pIdx]) => {
      drawRoseBud(ctx, x + ox, y + oy, r, a, ROSE_PALETTES[pIdx]);
    });
  });

  // Pass 3: Main multi-layered illustrated roses on top
  drawWrapped((ox, oy) => {
    blooms.forEach(([x, y, r, rot, pIdx]) => {
      drawIllustratedRose(ctx, x + ox, y + oy, r, rot, ROSE_PALETTES[pIdx]);
    });
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1); // world-space UVs in buildCabin.ts keep scale identical across roof/pillars
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createFloralGarlandTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 1024;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Cream-blush side panel strip base
  ctx.fillStyle = '#f5d7c4';
  ctx.fillRect(0, 0, width, height);

  // Soft cream inner border. A magenta pinstripe read as dashed body paint
  // along the chrome rails in the side and three-quarter views.
  ctx.strokeStyle = 'rgba(214, 186, 164, 0.7)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(width, 12);
  ctx.moveTo(0, height - 12);
  ctx.lineTo(width, height - 12);
  ctx.stroke();

  // Continuous gently undulating stem vine
  ctx.beginPath();
  for (let x = 0; x <= width; x += 16) {
    const y = height * 0.5 + Math.sin((x / width) * Math.PI * 4) * 14;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#4e7c48';
  ctx.lineWidth = 7;
  ctx.stroke();

  // Seamless horizontal row of 6 roses alternating palettes like the reference side trim
  const count = 6;
  const spacing = width / count;
  const rowPalettes = [1, 3, 2, 0, 4, 2]; // yellow, purple, teal, red, magenta, teal

  const drawHorizontalWrapped = (fn: (ox: number) => void) => {
    for (const ox of [-width, 0, width]) {
      fn(ox);
    }
  };

  // Leaves hugging both sides of the vine
  drawHorizontalWrapped((ox) => {
    for (let i = 0; i < count; i++) {
      const cx = ox + (i + 0.5) * spacing;
      const cy = height * 0.5 + (i % 2 === 0 ? -8 : 10);
      drawLeaf(ctx, cx - 44, cy - 8, 66, -2.55, false);
      drawLeaf(ctx, cx - 36, cy + 16, 62, 2.65, true);
      drawLeaf(ctx, cx + 44, cy - 12, 64, -0.45, true);
      drawLeaf(ctx, cx + 38, cy + 12, 60, 0.52, false);
    }
  });

  // Main roses centered along the trim band
  drawHorizontalWrapped((ox) => {
    for (let i = 0; i < count; i++) {
      const cx = ox + (i + 0.5) * spacing;
      const cy = height * 0.5 + (i % 2 === 0 ? -8 : 10);
      const r = i % 2 === 0 ? 64 : 60;
      drawIllustratedRose(ctx, cx, cy, r, i * 0.72, ROSE_PALETTES[rowPalettes[i]]);
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(1, 1); // aspect-corrected UVs on body/rear trim planes
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createLicensePlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f2a2c0';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#c4963f';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 112);

  // Stylized graphic bar echoing the reference plate
  ctx.strokeStyle = '#c4963f';
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 34, 160, 60);
  for (let i = 0; i < 6; i++) {
    const x = 62 + i * 24;
    ctx.beginPath();
    ctx.moveTo(x, 34);
    ctx.lineTo(x, 94 - i * 8);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createHeadlightTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const c = 128;

  // Classic fluted vintage sealed-beam glass
  const grad = ctx.createRadialGradient(c - 18, c - 22, 10, c, c, 122);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.32, '#dbe4f0');
  grad.addColorStop(0.7, '#79859e');
  grad.addColorStop(1.0, '#2e3446');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical fluting lines
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  for (let x = 20; x < 240; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Concentric lens ring
  ctx.strokeStyle = 'rgba(30,36,52,0.45)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c, c, 84, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createWireSpokeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const c = 128;

  ctx.fillStyle = '#2d3142';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle dark-to-bright radial metallic rim well
  const grad = ctx.createRadialGradient(c, c, 12, c, c, 122);
  grad.addColorStop(0, '#eef2f8');
  grad.addColorStop(0.28, '#3f4254');
  grad.addColorStop(0.84, '#d8e0ec');
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c, c, 122, 0, Math.PI * 2);
  ctx.fill();

  // Crisp bright criss-cross lowrider wire spokes
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  const spokeCount = 32;
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const x1 = c + Math.cos(angle) * 26;
    const y1 = c + Math.sin(angle) * 26;
    const x2 = c + Math.cos(angle + 0.16) * 114;
    const y2 = c + Math.sin(angle + 0.16) * 114;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Outer crisp rim ring
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(c, c, 114, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

const PAINTED_DEFAULTS = {
  paintColor: 0xc41e62,
  paintMetalness: 0.0,
  paintRoughness: 0.78,
  paintClearcoat: 0.0,
  paintClearcoatRoughness: 0.5,
  paintEnvMapIntensity: 0.02,
  glassMetalness: 0.16,
  glassRoughness: 0.15,
  glassClearcoat: 0.9,
  glassClearcoatRoughness: 0.08,
  glassEnvMapIntensity: 0.75,
  chromeColor: 0xe6edf4,
  chromeMetalness: 0.82,
  chromeRoughness: 0.22,
  chromeEnvMapIntensity: 1.0,
} as const;

export function createLowriderMaterials(maxAnisotropy: number): LowriderMaterialSet {
  const grilleTex = createGrilleTexture(maxAnisotropy);
  const glassTex = createGlassGradientTexture(maxAnisotropy);
  const sideFloralTex = createFloralGarlandTexture(maxAnisotropy);
  const roofFloralTex = createSeamlessFloralTapestryTexture(maxAnisotropy);
  const plateTex = createLicensePlateTexture(maxAnisotropy);
  const spokeTex = createWireSpokeTexture(maxAnisotropy);
  const headlightTex = createHeadlightTexture(maxAnisotropy);

  const textures = [
    grilleTex,
    glassTex,
    sideFloralTex,
    roofFloralTex,
    plateTex,
    spokeTex,
    headlightTex,
  ];

  const paint = new THREE.MeshPhysicalMaterial({
    color: PAINTED_DEFAULTS.paintColor,
    metalness: PAINTED_DEFAULTS.paintMetalness,
    roughness: PAINTED_DEFAULTS.paintRoughness,
    clearcoat: PAINTED_DEFAULTS.paintClearcoat,
    clearcoatRoughness: PAINTED_DEFAULTS.paintClearcoatRoughness,
    envMapIntensity: PAINTED_DEFAULTS.paintEnvMapIntensity,
    emissive: 0x5a1028,
    emissiveIntensity: 0.12,
  });

  const trimZone = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sideFloralTex,
    roughness: 0.68,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const roofFloralZone = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: roofFloralTex,
    roughness: 0.7,
    metalness: 0.02,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: glassTex,
    metalness: PAINTED_DEFAULTS.glassMetalness,
    roughness: PAINTED_DEFAULTS.glassRoughness,
    clearcoat: PAINTED_DEFAULTS.glassClearcoat,
    clearcoatRoughness: PAINTED_DEFAULTS.glassClearcoatRoughness,
    envMapIntensity: PAINTED_DEFAULTS.glassEnvMapIntensity,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: PAINTED_DEFAULTS.chromeColor,
    metalness: PAINTED_DEFAULTS.chromeMetalness,
    roughness: PAINTED_DEFAULTS.chromeRoughness,
    envMapIntensity: PAINTED_DEFAULTS.chromeEnvMapIntensity,
    // Side-facing bumper caps reflect a dark slice of the room map and read brown.
    emissive: 0x6a7178,
    emissiveIntensity: 0.28,
  });

  const grille = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: grilleTex,
    metalness: 0.55,
    roughness: 0.36,
  });

  const headlightLens = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: headlightTex,
    emissive: 0xffe4bc,
    emissiveIntensity: 0.18,
    metalness: 0.25,
    roughness: 0.14,
  });

  const taillightLens = new THREE.MeshStandardMaterial({
    color: 0xd91432,
    emissive: 0x8f0b1e,
    emissiveIntensity: 0.55,
    metalness: 0.2,
    roughness: 0.18,
  });

  const amberSignal = new THREE.MeshStandardMaterial({
    color: 0xe87812,
    emissive: 0xb45309,
    emissiveIntensity: 0.28,
    roughness: 0.2,
    metalness: 0.15,
  });

  const licensePlate = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: plateTex,
    roughness: 0.45,
    metalness: 0.18,
  });

  const tire = new THREE.MeshStandardMaterial({
    color: 0x201b1e,
    roughness: 0.88,
    metalness: 0.0,
  });

  const whitewall = new THREE.MeshStandardMaterial({
    color: 0xf5f2ee,
    roughness: 0.58,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const spokeDisc = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: spokeTex,
    metalness: 0.45,
    roughness: 0.26,
  });

  const underbody = new THREE.MeshStandardMaterial({
    color: 0x221a1e,
    roughness: 0.9,
    metalness: 0.1,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const allMaterials = [
    paint,
    trimZone,
    roofFloralZone,
    glass,
    chrome,
    grille,
    headlightLens,
    taillightLens,
    amberSignal,
    licensePlate,
    tire,
    whitewall,
    spokeDisc,
    underbody,
  ];

  return {
    paint,
    trimZone,
    roofFloralZone,
    glass,
    chrome,
    grille,
    headlightLens,
    taillightLens,
    amberSignal,
    licensePlate,
    tire,
    whitewall,
    spokeDisc,
    underbody,
    textures,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

export function applyShadingMode(
  mats: LowriderMaterialSet,
  mode: ShadingMode,
  textures: {
    grille: THREE.Texture;
    glass: THREE.Texture;
    sideFloral: THREE.Texture;
    roofFloral: THREE.Texture;
    plate: THREE.Texture;
    spoke: THREE.Texture;
    headlight?: THREE.Texture;
  },
): void {
  const isWire = mode === 'wireframe';
  const isClay = mode === 'clay';

  const all = [
    mats.paint,
    mats.trimZone,
    mats.roofFloralZone,
    mats.glass,
    mats.chrome,
    mats.grille,
    mats.headlightLens,
    mats.taillightLens,
    mats.amberSignal,
    mats.licensePlate,
    mats.tire,
    mats.whitewall,
    mats.spokeDisc,
    mats.underbody,
  ];

  all.forEach((m) => {
    m.wireframe = isWire;
  });

  if (isClay) {
    mats.paint.color.setHex(0xd8cfc9);
    mats.paint.metalness = 0.0;
    mats.paint.roughness = 0.85;
    mats.paint.clearcoat = 0;
    mats.paint.envMapIntensity = 0.04;
    mats.paint.emissiveIntensity = 0;

    mats.trimZone.map = null;
    mats.trimZone.color.setHex(0xc9beb8);
    mats.trimZone.roughness = 0.88;

    mats.roofFloralZone.map = null;
    mats.roofFloralZone.color.setHex(0xc2b7b1);
    mats.roofFloralZone.roughness = 0.88;

    mats.glass.map = null;
    mats.glass.color.setHex(0x8e8682);
    mats.glass.metalness = 0.0;
    mats.glass.roughness = 0.65;
    mats.glass.clearcoat = 0;

    mats.chrome.color.setHex(0xbcb5b0);
    mats.chrome.metalness = 0.1;
    mats.chrome.roughness = 0.65;
    mats.chrome.emissiveIntensity = 0;

    mats.grille.map = null;
    mats.grille.color.setHex(0x6e6763);
    mats.licensePlate.map = null;
    mats.licensePlate.color.setHex(0xc8c0ba);
    mats.headlightLens.map = null;
    mats.headlightLens.color.setHex(0xe5dfda);
    mats.headlightLens.emissiveIntensity = 0;
    mats.taillightLens.color.setHex(0x7c7370);
    mats.taillightLens.emissiveIntensity = 0;
    mats.amberSignal.color.setHex(0x9a918b);
    mats.amberSignal.emissiveIntensity = 0;
    mats.tire.color.setHex(0x524c48);
    mats.whitewall.color.setHex(0xaea7a2);
    mats.spokeDisc.map = null;
    mats.spokeDisc.color.setHex(0x8f8782);
    mats.spokeDisc.metalness = 0.05;
  } else {
    mats.paint.color.setHex(PAINTED_DEFAULTS.paintColor);
    mats.paint.metalness = PAINTED_DEFAULTS.paintMetalness;
    mats.paint.roughness = PAINTED_DEFAULTS.paintRoughness;
    mats.paint.emissive.setHex(0x5a1028);
    mats.paint.emissiveIntensity = isWire ? 0 : 0.12;
    mats.paint.clearcoat = isWire ? 0 : PAINTED_DEFAULTS.paintClearcoat;
    mats.paint.clearcoatRoughness = PAINTED_DEFAULTS.paintClearcoatRoughness;
    mats.paint.envMapIntensity = PAINTED_DEFAULTS.paintEnvMapIntensity;

    mats.trimZone.map = isWire ? null : textures.sideFloral;
    mats.trimZone.color.setHex(isWire ? 0xe8b499 : 0xffffff);
    mats.trimZone.roughness = 0.68;

    mats.roofFloralZone.map = isWire ? null : textures.roofFloral;
    mats.roofFloralZone.color.setHex(isWire ? 0xe8b499 : 0xffffff);
    mats.roofFloralZone.roughness = 0.7;

    mats.glass.map = isWire ? null : textures.glass;
    mats.glass.color.setHex(isWire ? 0x7b56a0 : 0xffffff);
    mats.glass.metalness = PAINTED_DEFAULTS.glassMetalness;
    mats.glass.roughness = PAINTED_DEFAULTS.glassRoughness;
    mats.glass.clearcoat = isWire ? 0 : PAINTED_DEFAULTS.glassClearcoat;
    mats.glass.clearcoatRoughness = PAINTED_DEFAULTS.glassClearcoatRoughness;
    mats.glass.envMapIntensity = PAINTED_DEFAULTS.glassEnvMapIntensity;

    mats.chrome.color.setHex(isWire ? 0x475569 : PAINTED_DEFAULTS.chromeColor);
    mats.chrome.metalness = PAINTED_DEFAULTS.chromeMetalness;
    mats.chrome.roughness = PAINTED_DEFAULTS.chromeRoughness;
    mats.chrome.envMapIntensity = PAINTED_DEFAULTS.chromeEnvMapIntensity;
    mats.chrome.emissive.setHex(0x6a7178);
    mats.chrome.emissiveIntensity = isWire ? 0 : 0.28;

    mats.grille.map = isWire ? null : textures.grille;
    mats.grille.color.setHex(isWire ? 0x334155 : 0xffffff);
    mats.licensePlate.map = isWire ? null : textures.plate;
    mats.licensePlate.color.setHex(isWire ? 0xc2185b : 0xffffff);
    mats.headlightLens.map = isWire ? null : textures.headlight ?? null;
    mats.headlightLens.color.setHex(0xffffff);
    mats.headlightLens.emissiveIntensity = isWire ? 0 : 0.18;
    mats.taillightLens.color.setHex(0xd91432);
    mats.taillightLens.emissiveIntensity = isWire ? 0 : 0.55;
    mats.amberSignal.color.setHex(0xe87812);
    mats.amberSignal.emissiveIntensity = isWire ? 0 : 0.28;
    mats.tire.color.setHex(0x201b1e);
    mats.whitewall.color.setHex(0xf5f2ee);
    mats.spokeDisc.map = isWire ? null : textures.spoke;
    mats.spokeDisc.color.setHex(isWire ? 0x64748b : 0xffffff);
    mats.spokeDisc.metalness = 0.45;
  }

  all.forEach((m) => {
    m.needsUpdate = true;
  });
}
