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

function createFloralPlaceholderTexture(
  maxAnisotropy: number,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Cream-blush base matching the reference panel strip
  ctx.fillStyle = '#f5d8c6';
  ctx.fillRect(0, 0, 512, 256);

  // Stylized placeholder dot/rosette markers indicating floral UV placement
  const colors = ['#d62849', '#e8a81c', '#2b9eb3', '#7b3fa0', '#e0537d'];
  const spots = [
    [64, 128, 30],
    [152, 120, 26],
    [244, 134, 32],
    [336, 122, 27],
    [432, 130, 31],
  ];

  // Subtle green leaf markers connecting medallions
  ctx.fillStyle = '#5f9e69';
  for (const [cx, cy, r] of spots) {
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.9, cy + 16, r * 0.55, r * 0.25, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.9, cy - 12, r * 0.5, r * 0.24, 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rose blockout medallions
  spots.forEach(([cx, cy, r], i) => {
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.56, 0.2, Math.PI * 1.6);
    ctx.stroke();

    ctx.fillStyle = 'rgba(42,18,24,0.2)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  });

  // Subtle border guide inside the trim band
  ctx.strokeStyle = '#d98f9c';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 250);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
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

export function createLowriderMaterials(maxAnisotropy: number): LowriderMaterialSet {
  const grilleTex = createGrilleTexture(maxAnisotropy);
  const glassTex = createGlassGradientTexture(maxAnisotropy);
  const sideFloralTex = createFloralPlaceholderTexture(maxAnisotropy, 3, 1);
  const roofFloralTex = createFloralPlaceholderTexture(maxAnisotropy, 2, 2);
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
    color: 0xd41c64,
    metalness: 0.24,
    roughness: 0.28,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.65,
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
    roughness: 0.72,
    metalness: 0.02,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: glassTex,
    metalness: 0.14,
    roughness: 0.18,
    clearcoat: 0.8,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.7,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xe6edf4,
    metalness: 0.94,
    roughness: 0.16,
    envMapIntensity: 1.0,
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
    color: 0xf59e0b,
    emissive: 0xc2610c,
    emissiveIntensity: 0.45,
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
    mats.paint.color.setHex(isWire ? 0xd9266a : 0xd9266a);
    mats.paint.metalness = 0.42;
    mats.paint.roughness = 0.24;
    mats.paint.clearcoat = isWire ? 0 : 1.0;

    mats.trimZone.map = isWire ? null : textures.sideFloral;
    mats.trimZone.color.setHex(isWire ? 0xe8b499 : 0xffffff);
    mats.trimZone.roughness = 0.68;

    mats.roofFloralZone.map = isWire ? null : textures.roofFloral;
    mats.roofFloralZone.color.setHex(isWire ? 0xe8b499 : 0xffffff);
    mats.roofFloralZone.roughness = 0.7;

    mats.glass.map = isWire ? null : textures.glass;
    mats.glass.color.setHex(isWire ? 0x7b56a0 : 0xffffff);
    mats.glass.metalness = 0.18;
    mats.glass.roughness = 0.14;
    mats.glass.clearcoat = isWire ? 0 : 1.0;

    mats.chrome.color.setHex(isWire ? 0x475569 : 0xe6edf4);
    mats.chrome.metalness = 0.96;
    mats.chrome.roughness = 0.14;

    mats.grille.map = isWire ? null : textures.grille;
    mats.grille.color.setHex(isWire ? 0x334155 : 0xffffff);
    mats.licensePlate.map = isWire ? null : textures.plate;
    mats.licensePlate.color.setHex(isWire ? 0xc2185b : 0xffffff);
    mats.headlightLens.map = isWire ? null : textures.headlight ?? null;
    mats.headlightLens.color.setHex(0xffffff);
    mats.headlightLens.emissiveIntensity = isWire ? 0 : 0.18;
    mats.taillightLens.color.setHex(0xd91432);
    mats.taillightLens.emissiveIntensity = isWire ? 0 : 0.55;
    mats.amberSignal.color.setHex(0xf59e0b);
    mats.amberSignal.emissiveIntensity = isWire ? 0 : 0.45;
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
