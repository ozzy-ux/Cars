import * as THREE from 'three';
import { LOWRIDER_DIMS } from '../dimensions';
import { mergeGroupByMaterial } from '../geometryUtils';
import type { LowriderMaterialSet } from '../materials';

/**
 * Builds an indexed trapezoidal frustum (24 split-normal vertices, 12 triangles)
 * so flat glass faces stay razor-crisp with zero unindexed duplicate buffers.
 */
function createIndexedTrapezoidBox(
  bottomW: number,
  bottomD: number,
  topW: number,
  topD: number,
  height: number,
  topFrontOffsetZ: number,
  topRearOffsetZ: number,
): THREE.BufferGeometry {
  const bw = bottomW / 2;
  const tw = topW / 2;
  const bF = bottomD / 2;
  const bR = -bottomD / 2;
  const tF = topFrontOffsetZ;
  const tR = topRearOffsetZ;

  // 4 corners per face (BL, BR, TR, TL viewed from outside) -> 24 verts total
  const positions = new Float32Array([
    // Front (+Z)
    -bw, 0, bF, bw, 0, bF, tw, height, tF, -tw, height, tF,
    // Back (-Z)
    bw, 0, bR, -bw, 0, bR, -tw, height, tR, tw, height, tR,
    // Top (+Y)
    -tw, height, tF, tw, height, tF, tw, height, tR, -tw, height, tR,
    // Bottom (-Y)
    -bw, 0, bR, bw, 0, bR, bw, 0, bF, -bw, 0, bF,
    // Right (+X)
    bw, 0, bF, bw, 0, bR, tw, height, tR, tw, height, tF,
    // Left (-X)
    -bw, 0, bR, -bw, 0, bF, -tw, height, tF, -tw, height, tR,
  ]);

  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ]);

  const indices: number[] = [];
  for (let f = 0; f < 6; f++) {
    const o = f * 4;
    indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a softly crowned rounded-rectangle roof cap as a 100% indexed quad mesh
 * with clean bevel rings and zero Earcut sliver triangles.
 */
function createQuadRoofPanel(
  width: number,
  depth: number,
  height: number,
  cornerR: number,
): THREE.BufferGeometry {
  const nx = 10;
  const nz = 10;
  const hw = width / 2;
  const hd = depth / 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Map a [-1, 1]^2 square vertex onto a smooth rounded rectangle
  const mapRoundedRect = (su: number, sv: number, inset = 0): [number, number] => {
    const w = Math.max(0.05, hw - inset);
    const d = Math.max(0.05, hd - inset);
    const r = Math.min(cornerR, w * 0.45, d * 0.45);
    const innerX = w - r;
    const innerZ = d - r;

    const px = su * w;
    const pz = sv * d;
    const cx = Math.max(-innerX, Math.min(innerX, px));
    const cz = Math.max(-innerZ, Math.min(innerZ, pz));
    const dx = px - cx;
    const dz = pz - cz;
    const len = Math.hypot(dx, dz);
    if (len > r && len > 1e-6) {
      return [cx + (dx / len) * r, cz + (dz / len) * r];
    }
    return [px, pz];
  };

  const domeAt = (x: number, z: number): number => {
    const tx = x / hw;
    const tz = z / hd;
    return Math.max(0, 1 - tx * tx * 0.72 - tz * tz * 0.72) * 0.03;
  };

  // Top quad-grid surface (+Y) with gentle crown dome
  const topStart = 0;
  for (let iz = 0; iz <= nz; iz++) {
    const sv = (iz / nz) * 2 - 1;
    for (let ix = 0; ix <= nx; ix++) {
      const su = (ix / nx) * 2 - 1;
      const [x, z] = mapRoundedRect(su, sv, 0.032);
      const y = height + domeAt(x, z);
      positions.push(x, y, z);
      uvs.push(x * 0.85, z * 0.85);
    }
  }
  const cols = nx + 1;
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = topStart + iz * cols + ix;
      const b = a + 1;
      const c = a + cols + 1;
      const dIdx = a + cols;
      indices.push(a, dIdx, c, a, c, b);
    }
  }

  // Smooth rounded perimeter bevel skirt connecting top edge cleanly to base y = 0
  const ringPts: [number, number][] = [];
  for (let ix = 0; ix <= nx; ix++) ringPts.push([(ix / nx) * 2 - 1, -1]);
  for (let iz = 1; iz <= nz; iz++) ringPts.push([1, (iz / nz) * 2 - 1]);
  for (let ix = nx - 1; ix >= 0; ix--) ringPts.push([(ix / nx) * 2 - 1, 1]);
  for (let iz = nz - 1; iz >= 0; iz--) ringPts.push([-1, (iz / nz) * 2 - 1]);

  const skirtLevels: { inset: number; y: number }[] = [
    { inset: 0.032, y: height },
    { inset: 0.012, y: height * 0.82 },
    { inset: 0.0, y: height * 0.45 },
    { inset: 0.012, y: 0.0 },
  ];

  const rCount = ringPts.length;
  const skirtStart = positions.length / 3;
  for (let il = 0; il < skirtLevels.length; il++) {
    const lvl = skirtLevels[il];
    for (let ip = 0; ip < rCount; ip++) {
      const [su, sv] = ringPts[ip];
      const [x, z] = mapRoundedRect(su, sv, lvl.inset);
      const crown = il === 0 ? domeAt(x, z) : il === 1 ? domeAt(x, z) * 0.5 : 0;
      positions.push(x, lvl.y + crown, z);
      uvs.push((ip / (rCount - 1)) * 3.0, lvl.y * 0.85);
    }
  }
  for (let il = 0; il < skirtLevels.length - 1; il++) {
    for (let ip = 0; ip < rCount - 1; ip++) {
      const a = skirtStart + il * rCount + ip;
      const b = a + 1;
      const c = a + rCount + 1;
      const dIdx = a + rCount;
      // Outward winding around perimeter skirt
      indices.push(a, b, c, a, c, dIdx);
    }
  }

  // Bottom closing quad grid (-Y)
  const botStart = positions.length / 3;
  for (let iz = 0; iz <= nz; iz++) {
    const sv = (iz / nz) * 2 - 1;
    for (let ix = 0; ix <= nx; ix++) {
      const su = (ix / nx) * 2 - 1;
      const [x, z] = mapRoundedRect(su, sv, 0.012);
      positions.push(x, 0, z);
      uvs.push(x * 0.85, z * 0.85);
    }
  }
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = botStart + iz * cols + ix;
      const b = a + 1;
      const c = a + cols + 1;
      const dIdx = a + cols;
      indices.push(a, b, c, a, c, dIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an indexed, bevel-chamfered C-pillar quad prism (replaces non-indexed ExtrudeGeometry).
 */
function createIndexedCPillarGeometry(
  botRearZ: number,
  botFrontZ: number,
  topRearZ: number,
  topFrontZ: number,
  height: number,
  thickness: number,
): THREE.BufferGeometry {
  const halfT = thickness / 2;
  const bevel = 0.018;

  // Profile loop in ZY plane (CCW viewed from +X)
  const baseCorners: [number, number][] = [
    [botRearZ, 0],
    [botFrontZ, 0],
    [topFrontZ, height],
    [topRearZ, height],
  ];

  // Center of quad to inset bevel rings cleanly
  const cz = (botRearZ + botFrontZ + topFrontZ + topRearZ) / 4;
  const cy = height / 2;

  const xStations = [
    { x: -halfT, inset: bevel },
    { x: -halfT + bevel, inset: 0 },
    { x: halfT - bevel, inset: 0 },
    { x: halfT, inset: bevel },
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Ring verts (closed loop of 5 per station: 4 corners + repeat 0)
  const pCount = 5;
  for (let ix = 0; ix < xStations.length; ix++) {
    const st = xStations[ix];
    for (let ip = 0; ip < pCount; ip++) {
      const [pz, py] = baseCorners[ip % 4];
      const dz = cz - pz;
      const dy = cy - py;
      const len = Math.hypot(dz, dy) || 1;
      const z = pz + (dz / len) * st.inset;
      const y = py + (dy / len) * st.inset;
      positions.push(st.x, y, z);
      uvs.push(z * 0.85, y * 0.85);
    }
  }

  for (let ix = 0; ix < xStations.length - 1; ix++) {
    for (let ip = 0; ip < pCount - 1; ip++) {
      const a = ix * pCount + ip;
      const b = a + 1;
      const c = a + pCount + 1;
      const dIdx = a + pCount;
      indices.push(a, c, b, a, dIdx, c);
    }
  }

  // Split-normal flat left (-X) and right (+X) quad caps
  const addCap = (x: number, inset: number, isRight: boolean) => {
    const base = positions.length / 3;
    for (let ip = 0; ip < 4; ip++) {
      const [pz, py] = baseCorners[ip];
      const dz = cz - pz;
      const dy = cy - py;
      const len = Math.hypot(dz, dy) || 1;
      const z = pz + (dz / len) * inset;
      const y = py + (dy / len) * inset;
      positions.push(x, y, z);
      uvs.push(z * 0.85, y * 0.85);
    }
    if (isRight) {
      indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    } else {
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  };

  addCap(-halfT, bevel, false);
  addCap(halfT, bevel, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  unwrapIndexedByDominantAxis(geo, 0.85);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Split shared vertices and assign planar floral UVs from each face normal.
 * Side faces keep Z/Y mapping; rear/front faces use X/Y so roses stay round
 * instead of stretching into stripes on the C-pillar wrap.
 */
function unwrapIndexedByDominantAxis(geo: THREE.BufferGeometry, scale: number): void {
  const srcPos = geo.attributes.position;
  const srcIdx = geo.index;
  if (!srcIdx) return;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i < srcIdx.count; i += 3) {
    a.fromBufferAttribute(srcPos, srcIdx.getX(i));
    b.fromBufferAttribute(srcPos, srcIdx.getX(i + 1));
    c.fromBufferAttribute(srcPos, srcIdx.getX(i + 2));
    n.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    const base = positions.length / 3;

    for (const p of [a, b, c]) {
      positions.push(p.x, p.y, p.z);
      if (ax >= ay && ax >= az) {
        uvs.push(p.z * scale, p.y * scale);
      } else if (az >= ay) {
        uvs.push(p.x * scale, p.y * scale);
      } else {
        uvs.push(p.x * scale, p.z * scale);
      }
    }
    indices.push(base, base + 1, base + 2);
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
}

function createStrut(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, 8);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

/**
 * Builds the iconic oversized trapezoidal greenhouse cabin using 100% indexed quad-first
 * geometries, merging all chrome window struts into one draw call.
 */
export function buildCabin(mats: LowriderMaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cabin-greenhouse';
  const d = LOWRIDER_DIMS;

  const baseDepth = d.cabinBaseFrontZ - d.cabinBaseRearZ;
  const baseMidZ = (d.cabinBaseFrontZ + d.cabinBaseRearZ) / 2;
  const topFrontRel = d.cabinTopFrontZ - baseMidZ;
  const topRearRel = d.cabinTopRearZ - baseMidZ;

  // Pivot placed cleanly at beltline so scaling cabinHeightScale stretches upward naturally
  group.position.set(0, d.beltY, baseMidZ);

  // Opaque reflective tinted glass core (indexed split-normal frustum)
  const glassGeo = createIndexedTrapezoidBox(
    d.cabinBaseWidth - 0.04,
    baseDepth - 0.04,
    d.cabinTopWidth - 0.04,
    d.cabinTopFrontZ - d.cabinTopRearZ,
    d.cabinHeight,
    topFrontRel,
    topRearRel,
  );
  const glassMesh = new THREE.Mesh(glassGeo, mats.glass);
  glassMesh.name = 'cabin-opaque-glass';
  glassMesh.castShadow = true;
  group.add(glassMesh);

  // Thick floral-patterned C-pillar wrap shells (indexed quad prisms)
  const cTopF = topRearRel + 0.28;
  const cBaseF = -baseDepth / 2 + 0.48;
  const cPillarW = d.cabinBaseWidth;
  const cPillarTopW = d.cabinTopWidth;
  const pillarGeo = createIndexedCPillarGeometry(
    -baseDepth / 2 - 0.02,
    cBaseF,
    topRearRel - 0.02,
    cTopF,
    d.cabinHeight,
    0.16,
  );

  for (const side of [-1, 1] as const) {
    const xBot = side * (cPillarW / 2 - 0.01);
    const xTop = side * (cPillarTopW / 2 - 0.01);
    const pillar = new THREE.Mesh(pillarGeo, mats.roofFloralZone);
    pillar.name = side === 1 ? 'cabin-c-pillar-right' : 'cabin-c-pillar-left';
    const tiltZ = Math.atan2(xBot - xTop, d.cabinHeight);
    pillar.position.set(xBot, 0, 0);
    pillar.rotation.z = tiltZ;
    pillar.castShadow = true;
    group.add(pillar);
  }

  // Softly crowned rounded floral roof panel cap (100% indexed quad grid)
  const roofDepth = d.cabinTopFrontZ - d.cabinTopRearZ + 0.14;
  const roofW = d.cabinTopWidth + 0.12;
  const roofGeo = createQuadRoofPanel(roofW, roofDepth, d.roofCapHeight * 1.15, 0.11);
  const roofMesh = new THREE.Mesh(roofGeo, mats.roofFloralZone);
  roofMesh.name = 'cabin-roof-panel';
  roofMesh.position.set(0, d.cabinHeight - 0.01, (topFrontRel + topRearRel) / 2);
  roofMesh.castShadow = true;
  group.add(roofMesh);

  // Floral rear eyebrow framing the top of the back glass
  const rearHeaderGeo = new THREE.BoxGeometry(d.cabinTopWidth + 0.08, 0.14, 0.08);
  const rearHeader = new THREE.Mesh(rearHeaderGeo, mats.roofFloralZone);
  rearHeader.name = 'cabin-rear-header';
  rearHeader.position.set(0, d.cabinHeight - 0.04, topRearRel - 0.03);
  group.add(rearHeader);

  // Chrome windshield header & lower beltline molding frame (merged below into 1 draw call)
  const frontTopL = new THREE.Vector3(-d.cabinTopWidth / 2, d.cabinHeight, topFrontRel);
  const frontTopR = new THREE.Vector3(d.cabinTopWidth / 2, d.cabinHeight, topFrontRel);
  const frontBotL = new THREE.Vector3(-d.cabinBaseWidth / 2, 0, baseDepth / 2);
  const frontBotR = new THREE.Vector3(d.cabinBaseWidth / 2, 0, baseDepth / 2);

  const rearTopL = new THREE.Vector3(-d.cabinTopWidth / 2, d.cabinHeight, topRearRel);
  const rearTopR = new THREE.Vector3(d.cabinTopWidth / 2, d.cabinHeight, topRearRel);
  const rearBotL = new THREE.Vector3(-d.cabinBaseWidth / 2, 0, -baseDepth / 2);
  const rearBotR = new THREE.Vector3(d.cabinBaseWidth / 2, 0, -baseDepth / 2);

  const bBotL = new THREE.Vector3(-d.cabinBaseWidth / 2, 0, baseDepth / 2 - 0.62);
  const bBotR = new THREE.Vector3(d.cabinBaseWidth / 2, 0, baseDepth / 2 - 0.62);
  const bTopL = new THREE.Vector3(-d.cabinTopWidth / 2, d.cabinHeight, topFrontRel - 0.08);
  const bTopR = new THREE.Vector3(d.cabinTopWidth / 2, d.cabinHeight, topFrontRel - 0.08);

  const r = d.pillarThickness * 0.55;
  group.add(
    createStrut(frontBotL, frontTopL, r, mats.chrome),
    createStrut(frontBotR, frontTopR, r, mats.chrome),
    createStrut(frontTopL, frontTopR, r * 0.9, mats.chrome),
    createStrut(frontBotL, frontBotR, r * 0.9, mats.chrome),
    createStrut(bBotL, bTopL, r * 0.72, mats.chrome),
    createStrut(bBotR, bTopR, r * 0.72, mats.chrome),
    createStrut(frontTopL, rearTopL, r * 0.85, mats.chrome),
    createStrut(frontTopR, rearTopR, r * 0.85, mats.chrome),
    createStrut(rearBotL, rearTopL, r * 0.85, mats.chrome),
    createStrut(rearBotR, rearTopR, r * 0.85, mats.chrome),
    createStrut(rearTopL, rearTopR, r * 0.85, mats.chrome),
  );

  mergeGroupByMaterial(group, {
    namePrefix: 'cabin',
    preserveNames: new Set([
      'cabin-opaque-glass',
      'cabin-roof-panel',
      'cabin-c-pillar-left',
      'cabin-c-pillar-right',
    ]),
  });

  return group;
}
