import * as THREE from 'three';
import { LOWRIDER_DIMS } from '../dimensions';
import { appendMatchedQuadCap, mergeGroupByMaterial } from '../geometryUtils';
import type { LowriderMaterialSet } from '../materials';

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Returns the lateral flank curvature offset (in meters) at a given world Y height.
 * Positive values bulge outward at the shoulder; negative values tuck inward at the rocker/lip.
 */
export function bodyFlankOffsetAtY(y: number): number {
  const d = LOWRIDER_DIMS;
  const hy = clamp01((y - d.bodyBottomY) / d.bodyHeight);
  const shoulderBulge = Math.sin(hy * Math.PI) * 0.028;
  const rockerTuck = -Math.pow(1 - hy, 2.15) * 0.056;
  const topTuck = -Math.pow(hy, 3.2) * 0.014;
  return shoulderBulge + rockerTuck + topTuck;
}

/**
 * Subtle plan-view corner sweep along Z for outer body panels, trim, and moldings.
 */
function bodyCornerSweepX(x: number, z: number): number {
  const d = LOWRIDER_DIMS;
  const frontFade = smoothstep(2.1, d.halfLength, z);
  const rearFade = smoothstep(-2.1, -d.halfLength, z);
  return x * (1 - (frontFade * 0.018 + rearFade * 0.022));
}

const ARCH_HALF_SPAN = LOWRIDER_DIMS.frontArchRadius + 0.07; // 0.41m -> 1.25 .. 2.07
const ARCH_TOP_Y = LOWRIDER_DIMS.frontArchHeight + 0.06; // 0.60m (clears wheelScale=1.35)
const SHOULDER_DEPTH = 0.095; // Constant physical height of upper fender bevel (never moves with arch!)

function archLiftAtZ(z: number, archZ: number): number {
  const d = LOWRIDER_DIMS;
  const u = (z - archZ) / ARCH_HALF_SPAN;
  if (Math.abs(u) >= 1) return 0;
  const ellipse = Math.sqrt(Math.max(0, 1 - u * u));
  const archCurve = Math.pow(ellipse, 0.88);
  return archCurve * (ARCH_TOP_Y - d.bodyBottomY);
}

/**
 * Smooth rounded wheel-arch bottom height along Z.
 * Uses a gentle rounded ellipse so edge tangent turns continuously around each wheel.
 */
export function bodyBottomYAtZ(z: number): number {
  const d = LOWRIDER_DIMS;
  return d.bodyBottomY + Math.max(archLiftAtZ(z, d.frontArchZ), archLiftAtZ(z, d.rearArchZ));
}

/**
 * Top beltline silhouette height along Z with classic subtle nose/tail crown and bevel drop.
 */
function bodyTopYAtZ(z: number): number {
  const d = LOWRIDER_DIMS;
  const frontLip = smoothstep(2.85, d.halfLength, z) * 0.022;
  const rearLip = smoothstep(-2.55, -d.halfLength, z) * 0.016;
  const rake = smoothstep(-2.6, 2.6, z) * 0.018;
  return d.beltY + rake - frontLip - rearLip;
}

/**
 * Exact continuous outer side-panel X coordinate for a given (worldY, z).
 */
function flankSurfaceX(y: number, z: number, signX: -1 | 1): number {
  const d = LOWRIDER_DIMS;
  return signX * bodyCornerSweepX(d.halfWidth + bodyFlankOffsetAtY(y), z);
}

/**
 * Analytical Class-A surface normal on the sculpted outer flank.
 * Prevents diagonal quad skew or vertical compression above the wheel arch from
 * distorting metallic/clearcoat specular reflections.
 */
function analyticalFlankNormal(y: number, z: number, signX: -1 | 1, out: THREE.Vector3): THREE.Vector3 {
  const eps = 0.002;
  const yC = Math.min(LOWRIDER_DIMS.beltY - eps, Math.max(LOWRIDER_DIMS.bodyBottomY + eps, y));
  const zC = Math.min(LOWRIDER_DIMS.frontZ - eps, Math.max(LOWRIDER_DIMS.rearZ + eps, z));

  const tx = (flankSurfaceX(yC, zC + eps, signX) - flankSurfaceX(yC, zC - eps, signX)) / (2 * eps);
  const ty = (flankSurfaceX(yC + eps, zC, signX) - flankSurfaceX(yC - eps, zC, signX)) / (2 * eps);

  if (signX === 1) {
    out.set(1, -ty, -tx).normalize();
  } else {
    out.set(-1, ty, tx).normalize();
  }
  return out;
}

function buildArchStations(archZ: number): number[] {
  const archRear = archZ - ARCH_HALF_SPAN;
  const archFront = archZ + ARCH_HALF_SPAN;
  const arch: number[] = [];
  const archSegs = 20;
  for (let i = 0; i <= archSegs; i++) {
    const theta = (i / archSegs) * Math.PI;
    arch.push(archZ - Math.cos(theta) * ARCH_HALF_SPAN);
  }
  arch[0] = archRear;
  arch[archSegs] = archFront;
  return arch;
}

/**
 * Builds angularly-spaced longitudinal Z stations around both wheel arches
 * (via cos(theta)) so there is never a steep vertical jump between two adjacent rings.
 */
function buildBodyZStations(): number[] {
  const d = LOWRIDER_DIMS;
  const rearArch = buildArchStations(d.rearArchZ);
  const frontArch = buildArchStations(d.frontArchZ);

  const rear = [-3.05, -3.025, -2.97, -2.86, -2.62, -2.25];
  const mid = [-1.12, -0.75, -0.2, 0.35, 0.85, 1.12];
  const front = [2.2, 2.48, 2.74, 2.89, 2.97, 3.025, 3.05];
  return [...rear, ...rearArch, ...mid, ...frontArch, ...front];
}

interface BodyProfileStation {
  wx: number; // fraction of halfWidth (0..1)
  /**
   * 'flank': vertical coordinate interpolates from yBot(z) to shoulderBaseY(z)
   * 'shoulder': fixed physical offset downward from yTop(z) — 100% decoupled from the wheel arch!
   */
  kind: 'flank' | 'shoulder';
  t: number; // for 'flank': 0..1; for 'shoulder': offsetY below yTop(z) (0..SHOULDER_DEPTH)
  signX: -1 | 0 | 1;
  deckBlend: number; // 0 on side wall, smoothly 1 on top hood/trunk deck
}

/**
 * Evaluates a world-space point on the 1964 Impala body shell.
 * Decoupling the upper shoulder bevel from yBot(z) ensures the curved fender roll into
 * the hood stays laser-straight above the wheel arch with zero vertical bulge or crease.
 */
function evalBodyPoint(st: BodyProfileStation, zRaw: number): [number, number, number] {
  const d = LOWRIDER_DIMS;
  const yBot = bodyBottomYAtZ(zRaw);
  const yTop = bodyTopYAtZ(zRaw);
  const shoulderBaseY = yTop - SHOULDER_DEPTH;

  const endBevelFront = smoothstep(2.97, d.halfLength, zRaw);
  const endBevelRear = smoothstep(-2.97, -d.halfLength, zRaw);
  const endPinch = 1 - (endBevelFront * 0.032 + endBevelRear * 0.03);

  let yBase: number;
  if (st.kind === 'flank') {
    yBase = THREE.MathUtils.lerp(yBot, shoulderBaseY, st.t);
  } else {
    yBase = yTop - st.t;
  }

  const yMid = (yBot + yTop) * 0.5;
  let y = yMid + (yBase - yMid) * (1 - (endBevelFront + endBevelRear) * 0.04);

  const sideMask = smoothstep(0.35, 1.0, st.wx);
  let x = st.signX * (st.wx * d.halfWidth + bodyFlankOffsetAtY(y) * sideMask);
  x = bodyCornerSweepX(x, zRaw) * endPinch;

  const frontFade = smoothstep(2.1, d.halfLength, zRaw);
  const rearFade = smoothstep(-2.1, -d.halfLength, zRaw);
  const cornerMask = st.wx * st.wx;
  const z = zRaw - frontFade * cornerMask * 0.032 + rearFade * cornerMask * 0.028;

  // Gentle outer fender peak & hood/trunk spine crown starting lazily before the wheel arch
  const frontDeck = smoothstep(0.85, 1.65, zRaw);
  const rearDeck = smoothstep(-1.1, -1.75, zRaw);
  const deckMask = Math.max(frontDeck, rearDeck);
  if (st.deckBlend > 0 && deckMask > 0) {
    const fenderPeak = Math.exp(-Math.pow((st.wx - 0.86) / 0.17, 2)) * 0.024;
    const centerCrown = Math.exp(-Math.pow(st.wx / 0.18, 2)) * 0.012;
    y += st.deckBlend * deckMask * (fenderPeak + centerCrown);
  }

  return [x, y, z];
}

/**
 * Builds the main lower body shell as a 100% indexed, pole-free quad-grid loft
 * with:
 * - angularly sampled rounded front wheel arch (no steep step between rings)
 * - split-normal arch lip crease so dark underbody normals never bleed onto paint
 * - constant-offset upper fender-to-hood bevel (0.000m arch-induced bulge!)
 * - smooth analytical flank normals blended seamlessly into the shoulder bevel normals
 * - split-normal pole-free front and rear end caps
 */
function createLoftedBodyHullGeometry(): THREE.BufferGeometry {
  const d = LOWRIDER_DIMS;
  const zStations = buildBodyZStations();

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const emitStrip = (
    profile: BodyProfileStation[],
    normalOverride?: (
      st: BodyProfileStation,
      ip: number,
      zRaw: number,
      y: number,
      target: THREE.Vector3,
    ) => void,
  ) => {
    const startVert = positions.length / 3;
    const pCount = profile.length;
    const startIdx = indices.length;

    for (let iz = 0; iz < zStations.length; iz++) {
      const zRaw = zStations[iz];
      const u = (zRaw - d.rearZ) / d.length;
      for (let ip = 0; ip < pCount; ip++) {
        const [x, y, z] = evalBodyPoint(profile[ip], zRaw);
        positions.push(x, y, z);
        uvs.push(u * 2.0, ip / Math.max(1, pCount - 1));
      }
    }

    for (let iz = 0; iz < zStations.length - 1; iz++) {
      for (let ip = 0; ip < pCount - 1; ip++) {
        const a = startVert + iz * pCount + ip;
        const b = startVert + iz * pCount + (ip + 1);
        const c = startVert + (iz + 1) * pCount + (ip + 1);
        const dIdx = startVert + (iz + 1) * pCount + ip;
        indices.push(a, b, c, a, c, dIdx);
      }
    }

    const vertCount = zStations.length * pCount;
    const subPos = new Float32Array(vertCount * 3);
    for (let i = 0; i < vertCount * 3; i++) subPos[i] = positions[startVert * 3 + i];
    const subIdxLen = indices.length - startIdx;
    const subIdx = new Uint32Array(subIdxLen);
    for (let i = 0; i < subIdxLen; i++) subIdx[i] = indices[startIdx + i] - startVert;

    const tmp = new THREE.BufferGeometry();
    tmp.setAttribute('position', new THREE.BufferAttribute(subPos, 3));
    tmp.setIndex(new THREE.BufferAttribute(subIdx, 1));
    tmp.computeVertexNormals();
    const tmpN = tmp.attributes.normal;
    const tmpVec = new THREE.Vector3();

    for (let iz = 0; iz < zStations.length; iz++) {
      const zRaw = zStations[iz];
      for (let ip = 0; ip < pCount; ip++) {
        const li = iz * pCount + ip;
        const gi = startVert + li;
        tmpVec.set(tmpN.getX(li), tmpN.getY(li), tmpN.getZ(li));
        if (normalOverride) {
          normalOverride(profile[ip], ip, zRaw, positions[gi * 3 + 1], tmpVec);
        }
        normals.push(tmpVec.x, tmpVec.y, tmpVec.z);
      }
    }
    tmp.dispose();
  };

  // Underside stations stay available for the end caps. The painted shell does
  // not emit this strip: the sloped arch ceiling faces the side camera, and a
  // painted underside reads as a bright crescent inside each wheel opening.
  const underProfile: BodyProfileStation[] = [
    { wx: 0.99, kind: 'flank', t: 0.0, signX: -1, deckBlend: 0 },
    { wx: 0.82, kind: 'flank', t: 0.0, signX: -1, deckBlend: 0 },
    { wx: 0.45, kind: 'flank', t: 0.0, signX: -1, deckBlend: 0 },
    { wx: 0.0, kind: 'flank', t: 0.0, signX: 0, deckBlend: 0 },
    { wx: 0.45, kind: 'flank', t: 0.0, signX: 1, deckBlend: 0 },
    { wx: 0.82, kind: 'flank', t: 0.0, signX: 1, deckBlend: 0 },
    { wx: 0.99, kind: 'flank', t: 0.0, signX: 1, deckBlend: 0 },
  ];

  // Strip 2: Continuous painted upper skin:
  // lower flank (0..1 up to constant shoulderBaseY) -> smooth 5-step constant-offset shoulder bevel -> hood/trunk deck
  const rightSkin: BodyProfileStation[] = [
    { wx: 0.99, kind: 'flank', t: 0.0, signX: 1, deckBlend: 0 },
    { wx: 1.0, kind: 'flank', t: 0.2, signX: 1, deckBlend: 0 },
    { wx: 1.0, kind: 'flank', t: 0.45, signX: 1, deckBlend: 0 },
    { wx: 1.0, kind: 'flank', t: 0.72, signX: 1, deckBlend: 0 },
    // Constant-height shoulder bevel (never shifts vertically over the front wheel arch!)
    { wx: 1.0, kind: 'shoulder', t: SHOULDER_DEPTH, signX: 1, deckBlend: 0 },
    { wx: 0.992, kind: 'shoulder', t: 0.06, signX: 1, deckBlend: 0.08 },
    { wx: 0.972, kind: 'shoulder', t: 0.028, signX: 1, deckBlend: 0.28 },
    { wx: 0.935, kind: 'shoulder', t: 0.008, signX: 1, deckBlend: 0.62 },
    { wx: 0.865, kind: 'shoulder', t: 0.0, signX: 1, deckBlend: 1.0 },
    { wx: 0.66, kind: 'shoulder', t: 0.0, signX: 1, deckBlend: 1.0 },
    { wx: 0.36, kind: 'shoulder', t: 0.0, signX: 1, deckBlend: 1.0 },
    { wx: 0.0, kind: 'shoulder', t: 0.0, signX: 0, deckBlend: 1.0 },
  ];

  const skinProfile: BodyProfileStation[] = [...rightSkin];
  for (let i = rightSkin.length - 2; i >= 0; i--) {
    const p = rightSkin[i];
    skinProfile.push({
      wx: p.wx,
      kind: p.kind,
      t: p.t,
      signX: p.wx === 0 ? 0 : -1,
      deckBlend: p.deckBlend,
    });
  }

  const anaVec = new THREE.Vector3();
  emitStrip(skinProfile, (st, _ip, zRaw, y, target) => {
    if (st.kind === 'flank' && (st.signX === 1 || st.signX === -1)) {
      analyticalFlankNormal(y, zRaw, st.signX, target);
    } else if (
      st.kind === 'shoulder' &&
      Math.abs(st.t - SHOULDER_DEPTH) < 1e-6 &&
      (st.signX === 1 || st.signX === -1)
    ) {
      // Smoothly blend the exact flank tangent into the bottom edge of the constant shoulder bevel
      analyticalFlankNormal(y, zRaw, st.signX, anaVec);
      target.lerp(anaVec, 0.55).normalize();
    }
  });

  // Close rear (-Z) and front (+Z) end caps with pole-free, split-normal quad strips
  const addBodyEndCap = (zRaw: number, targetNormalZ: -1 | 1) => {
    const normal = new THREE.Vector3(0, 0, targetNormalZ);
    const uvFn = (x: number, y: number): [number, number] => [
      x / d.width + 0.5,
      (y - d.bodyBottomY) / d.bodyHeight,
    ];

    const capStations: BodyProfileStation[] = [
      { wx: 1.0, kind: 'flank', t: 0.2, signX: 1, deckBlend: 0 },
      { wx: 1.0, kind: 'flank', t: 0.45, signX: 1, deckBlend: 0 },
      { wx: 1.0, kind: 'flank', t: 0.72, signX: 1, deckBlend: 0 },
      { wx: 1.0, kind: 'shoulder', t: SHOULDER_DEPTH, signX: 1, deckBlend: 0 },
      { wx: 0.992, kind: 'shoulder', t: 0.06, signX: 1, deckBlend: 0.08 },
      { wx: 0.972, kind: 'shoulder', t: 0.028, signX: 1, deckBlend: 0.28 },
      { wx: 0.935, kind: 'shoulder', t: 0.008, signX: 1, deckBlend: 0.62 },
      { wx: 0.865, kind: 'shoulder', t: 0.0, signX: 1, deckBlend: 1.0 },
      { wx: 0.66, kind: 'shoulder', t: 0.0, signX: 1, deckBlend: 1.0 },
      { wx: 0.36, kind: 'shoulder', t: 0.0, signX: 1, deckBlend: 1.0 },
    ];

    // Bottom row follows the underside stations so the nose and tail close
    // without the 8mm gap left by a straight lip-to-lip cap edge.
    const columns: [number, number, number][][] = underProfile.map(() => []);
    underProfile.forEach((st, column) => {
      columns[column].push(evalBodyPoint(st, zRaw));
    });

    for (const st of capStations) {
      const left = evalBodyPoint({ ...st, signX: -1 }, zRaw);
      const right = evalBodyPoint(st, zRaw);
      const center = evalBodyPoint({ ...st, wx: 0, signX: 0 }, zRaw);
      underProfile.forEach((under, column) => {
        const t = column / (underProfile.length - 1);
        const x = THREE.MathUtils.lerp(left[0], right[0], t);
        const y = THREE.MathUtils.lerp(left[1], right[1], t);
        const z = column === 0 || column === underProfile.length - 1
          ? (column === 0 ? left[2] : right[2])
          : THREE.MathUtils.lerp(left[2], right[2], t);
        columns[column].push([
          under.wx === 0 ? 0 : x,
          under.wx === 0 ? right[1] : y,
          under.wx === 0 ? center[2] : z,
        ]);
      });
    }

    const vertsBefore = positions.length / 3;
    for (let column = 0; column < columns.length - 1; column++) {
      appendMatchedQuadCap(positions, uvs, indices, columns[column], columns[column + 1], normal, uvFn);
    }

    // Close the crown on the same two edges the deck skin uses. Extra points
    // stay inside the cap so the nose and tail weld shut without a high-valence pole.
    const crownCenter = evalBodyPoint({ wx: 0.0, kind: 'shoulder', t: 0.0, signX: 0, deckBlend: 1.0 }, zRaw);
    const shoulderRow = columns.map((column) => column[column.length - 1]);
    const mix = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
    ): [number, number, number] => [
      (a[0] + b[0] + c[0]) / 3,
      (a[1] + b[1] + c[1]) / 3,
      (a[2] + b[2] + c[2]) / 3,
    ];
    const leftInner = mix(shoulderRow[1], shoulderRow[2], crownCenter);
    const rightInner = mix(shoulderRow[4], shoulderRow[5], crownCenter);

    const pushPoint = (point: [number, number, number]) => {
      const idx = positions.length / 3;
      positions.push(point[0], point[1], point[2]);
      const [u, v] = uvFn(point[0], point[1]);
      uvs.push(u, v);
      return idx;
    };
    const emitTri = (ia: number, ib: number, ic: number) => {
      const abx = positions[ib * 3] - positions[ia * 3];
      const aby = positions[ib * 3 + 1] - positions[ia * 3 + 1];
      const acx = positions[ic * 3] - positions[ia * 3];
      const acy = positions[ic * 3 + 1] - positions[ia * 3 + 1];
      const nz = abx * acy - aby * acx;
      if (nz * targetNormalZ < 0) indices.push(ia, ic, ib);
      else indices.push(ia, ib, ic);
    };

    const s = shoulderRow.map(pushPoint);
    const c = pushPoint(crownCenter);
    const li = pushPoint(leftInner);
    const ri = pushPoint(rightInner);
    emitTri(s[0], s[1], li);
    emitTri(s[1], s[2], li);
    emitTri(s[2], s[3], li);
    emitTri(s[3], c, li);
    emitTri(c, s[0], li);
    emitTri(s[3], s[4], ri);
    emitTri(s[4], s[5], ri);
    emitTri(s[5], s[6], ri);
    emitTri(s[6], c, ri);
    emitTri(c, s[3], ri);

    const vertsAdded = positions.length / 3 - vertsBefore;
    for (let i = 0; i < vertsAdded; i++) {
      normals.push(0, 0, targetNormalZ);
    }
  };

  addBodyEndCap(zStations[0], -1);
  addBodyEndCap(zStations[zStations.length - 1], 1);

  const cleaned: number[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i], ib = indices[i + 1], ic = indices[i + 2];
    const abx = positions[ib * 3] - positions[ia * 3];
    const aby = positions[ib * 3 + 1] - positions[ia * 3 + 1];
    const abz = positions[ib * 3 + 2] - positions[ia * 3 + 2];
    const acx = positions[ic * 3] - positions[ia * 3];
    const acy = positions[ic * 3 + 1] - positions[ia * 3 + 1];
    const acz = positions[ic * 3 + 2] - positions[ia * 3 + 2];
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    if (Math.hypot(nx, ny, nz) < 1e-10) continue;
    cleaned.push(ia, ib, ic);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(cleaned);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Dark underside loft, including the sloped wheel-arch ceilings.
 * Kept off the painted shell so the arch opening reads as a shadow instead of body color.
 */
function createBodyUndersideGeometry(): THREE.BufferGeometry {
  const d = LOWRIDER_DIMS;
  const zStations = buildBodyZStations();
  const profile: BodyProfileStation[] = [
    { wx: 0.99, kind: 'flank', t: 0.0, signX: -1, deckBlend: 0 },
    { wx: 0.82, kind: 'flank', t: 0.0, signX: -1, deckBlend: 0 },
    { wx: 0.45, kind: 'flank', t: 0.0, signX: -1, deckBlend: 0 },
    { wx: 0.0, kind: 'flank', t: 0.0, signX: 0, deckBlend: 0 },
    { wx: 0.45, kind: 'flank', t: 0.0, signX: 1, deckBlend: 0 },
    { wx: 0.82, kind: 'flank', t: 0.0, signX: 1, deckBlend: 0 },
    { wx: 0.99, kind: 'flank', t: 0.0, signX: 1, deckBlend: 0 },
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pCount = profile.length;

  for (let iz = 0; iz < zStations.length; iz++) {
    const zRaw = zStations[iz];
    const u = (zRaw - d.rearZ) / d.length;
    for (let ip = 0; ip < pCount; ip++) {
      const [x, y, z] = evalBodyPoint(profile[ip], zRaw);
      positions.push(x, y, z);
      uvs.push(u * 2.0, ip / Math.max(1, pCount - 1));
    }
  }

  for (let iz = 0; iz < zStations.length - 1; iz++) {
    for (let ip = 0; ip < pCount - 1; ip++) {
      const a = iz * pCount + ip;
      const b = iz * pCount + (ip + 1);
      const c = (iz + 1) * pCount + (ip + 1);
      const dIdx = (iz + 1) * pCount + ip;
      indices.push(a, b, c, a, c, dIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Creates a curved side trim strip plane that hugs the sculpted flank bulge vertically
 * and uses aspect-matched horizontal UVs for the 4:1 seamless floral garland texture.
 */
function createCurvedSideTrimGeometry(
  length: number,
  height: number,
  centerY: number,
  side: -1 | 1,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(length, height, 20, 4);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const repeatU = length / (height * 4);
  const d = LOWRIDER_DIMS;
  const trimMidZ = (d.trimFrontZ + d.trimRearZ) / 2;

  for (let i = 0; i < pos.count; i++) {
    const localU = pos.getX(i);
    const localY = pos.getY(i);
    const worldY = centerY + localY;
    const approxZ = side === 1 ? trimMidZ - localU : trimMidZ + localU;

    const surfaceX = bodyCornerSweepX(d.halfWidth + bodyFlankOffsetAtY(worldY), approxZ);
    const bulgeZ = surfaceX - d.halfWidth + 0.034;

    pos.setZ(i, bulgeZ);
    uv.setX(i, uv.getX(i) * repeatU);
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Flat chrome molding swept along the flank. A rectangular strip keeps a straight
 * silhouette, so body paint cannot show through as dashed ticks the way a faceted tube did.
 */
function createFlankMoldingRail(
  zStart: number,
  zEnd: number,
  y: number,
  thicknessX: number,
  heightY: number,
  side: -1 | 1,
  mat: THREE.Material,
): THREE.Mesh {
  const d = LOWRIDER_DIMS;
  const length = Math.abs(zEnd - zStart);
  const steps = Math.max(20, Math.round(length / 0.14));
  const halfH = heightY * 0.5;
  const halfT = thicknessX * 0.5;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const station = (i: number) => {
    const z = THREE.MathUtils.lerp(zStart, zEnd, i / steps);
    // Match the floral trim: sweep the flank, then hold a constant proud offset.
    const surface = bodyCornerSweepX(d.halfWidth + bodyFlankOffsetAtY(y), z);
    const center = surface + 0.034 + halfT * 0.45;
    return {
      z,
      outer: side * (center + halfT),
      inner: side * (center - halfT),
    };
  };

  const pushQuad = (
    corners: Array<[number, number, number]>,
    outward: [number, number, number],
  ) => {
    const [a, b, c] = corners;
    const abx = b[0] - a[0];
    const aby = b[1] - a[1];
    const abz = b[2] - a[2];
    const acx = c[0] - a[0];
    const acy = c[1] - a[1];
    const acz = c[2] - a[2];
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    const ordered =
      nx * outward[0] + ny * outward[1] + nz * outward[2] < 0
        ? [corners[0], corners[3], corners[2], corners[1]]
        : corners;
    const base = positions.length / 3;
    const normal = new THREE.Vector3()
      .subVectors(
        new THREE.Vector3(...ordered[1]),
        new THREE.Vector3(...ordered[0]),
      )
      .cross(
        new THREE.Vector3(...ordered[2]).sub(new THREE.Vector3(...ordered[0])),
      )
      .normalize();
    for (const corner of ordered) {
      positions.push(corner[0], corner[1], corner[2]);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(0, 0);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const yTop = y + halfH;
  const yBot = y - halfH;
  for (let i = 0; i < steps; i++) {
    const a = station(i);
    const b = station(i + 1);
    pushQuad(
      [
        [a.outer, yTop, a.z],
        [b.outer, yTop, b.z],
        [b.outer, yBot, b.z],
        [a.outer, yBot, a.z],
      ],
      [side, 0, 0],
    );
    pushQuad(
      [
        [a.inner, yTop, a.z],
        [a.inner, yBot, a.z],
        [b.inner, yBot, b.z],
        [b.inner, yTop, b.z],
      ],
      [-side, 0, 0],
    );
    pushQuad(
      [
        [a.inner, yTop, a.z],
        [b.inner, yTop, b.z],
        [b.outer, yTop, b.z],
        [a.outer, yTop, a.z],
      ],
      [0, 1, 0],
    );
    pushQuad(
      [
        [a.outer, yBot, a.z],
        [b.outer, yBot, b.z],
        [b.inner, yBot, b.z],
        [a.inner, yBot, a.z],
      ],
      [0, -1, 0],
    );
  }

  const start = station(0);
  const end = station(steps);
  const startOutward: [number, number, number] = [0, 0, zStart <= zEnd ? -1 : 1];
  const endOutward: [number, number, number] = [0, 0, zStart <= zEnd ? 1 : -1];
  pushQuad(
    [
      [start.inner, yTop, start.z],
      [start.outer, yTop, start.z],
      [start.outer, yBot, start.z],
      [start.inner, yBot, start.z],
    ],
    startOutward,
  );
  pushQuad(
    [
      [end.outer, yTop, end.z],
      [end.inner, yTop, end.z],
      [end.inner, yBot, end.z],
      [end.outer, yBot, end.z],
    ],
    endOutward,
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return new THREE.Mesh(geo, mat);
}

/**
 * Dark wheel-well that follows the full arch lip.
 * The painted underside faces down, so a side camera culls it; this liner closes
 * the opening without rising above the lip or ending in a rectangular tab.
 */
function createWheelArchWell(archZ: number, side: -1 | 1, mat: THREE.Material): THREE.Mesh {
  const d = LOWRIDER_DIMS;
  // Same Z stations as the hull arch, so the liner follows the painted lip
  // chords instead of dropping below them between coarse mouth stations.
  const stationZs = buildArchStations(archZ);
  const segs = stationZs.length - 1;
  const innerX = side * 0.70;
  const wheelY = d.wheelRadius;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const samples: { z: number; y: number; dropY: number; wallBottom: number; outerX: number }[] = [];
  for (let i = 0; i <= segs; i++) {
    const z = stationZs[i];
    const lipY = bodyBottomYAtZ(z);
    // Follow the lip down to the rocker, and stay on the rocker at the mouths
    // so the liner cannot hang below the body silhouette.
    const y = Math.max(d.bodyBottomY + 0.0005, lipY - 0.0015);
    const lift = Math.max(0, lipY - d.bodyBottomY);
    const dzForTire = Math.abs(z - archZ);
    const tireTopForSkirt = dzForTire < d.wheelRadius
      ? wheelY + Math.sqrt(d.wheelRadius * d.wheelRadius - dzForTire * dzForTire)
      : d.bodyBottomY;
    // Drop far enough to hide the painted inner lip, while staying clear of the tire.
    const skirtDrop = Math.min(0.07, lift * 0.7, Math.max(0, lipY - tireTopForSkirt - 0.018));
    const dropY = Math.max(d.bodyBottomY + 0.0005, y - skirtDrop);
    const wallBottom = Math.max(
      d.bodyBottomY + 0.0005,
      Math.min(y - 0.016, d.bodyBottomY + 0.0005),
    );
    // Match the hull's outer bottom station so the liner meets the painted lip.
    const lipOuter = bodyCornerSweepX(0.99 * d.halfWidth + bodyFlankOffsetAtY(y), z);
    const outerAbs = lipOuter - 0.0015;
    samples.push({ z, y, dropY, wallBottom, outerX: side * outerAbs });
  }

  const pushQuad = (a: number, b: number, c: number, dIdx: number) => {
    indices.push(a, b, c, a, c, dIdx);
  };

  // A mouth station collapses onto the rocker. Skipping that segment left a
  // hole beside the tire, and the far wheel showed through below the rocker.
  const pushWallSegment = (
    a: number,
    height0: number,
    height1: number,
  ) => {
    if (height0 < 0.004 && height1 < 0.004) return;
    if (height0 < 0.004) {
      indices.push(a, a + 2, a + 3);
      return;
    }
    if (height1 < 0.004) {
      indices.push(a, a + 2, a + 1);
      return;
    }
    pushQuad(a, a + 2, a + 3, a + 1);
  };

  // Ceiling tucked just under the arch lip, from the inner wall out to the fender.
  for (let i = 0; i < samples.length; i++) {
    const { z, y, outerX } = samples[i];
    positions.push(innerX, y, z, outerX, y, z);
    uvs.push(0, i / segs, 1, i / segs);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    pushQuad(a, a + 1, a + 3, a + 2);
  }

  // Short outer skirt so the arch mouth reads as a dark lip instead of a pink gap.
  const skirtStart = positions.length / 3;
  for (let i = 0; i < samples.length; i++) {
    const { z, y, dropY, outerX } = samples[i];
    positions.push(outerX, y, z, outerX, dropY, z);
    uvs.push(i / segs, 1, i / segs, 0);
  }
  for (let i = 0; i < segs; i++) {
    const a = skirtStart + i * 2;
    pushWallSegment(
      a,
      samples[i].y - samples[i].dropY,
      samples[i + 1].y - samples[i + 1].dropY,
    );
  }

  // Inner wall dropping from the ceiling to the rocker, closing the view through the body.
  const wallStart = positions.length / 3;
  for (let i = 0; i < samples.length; i++) {
    const { z, y, wallBottom } = samples[i];
    positions.push(innerX, y, z, innerX, wallBottom, z);
    uvs.push(i / segs, 1, i / segs, 0);
  }
  for (let i = 0; i < segs; i++) {
    const a = wallStart + i * 2;
    pushWallSegment(
      a,
      samples[i].y - samples[i].wallBottom,
      samples[i + 1].y - samples[i + 1].wallBottom,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = side === 1 ? 'body-wheel-well-right' : 'body-wheel-well-left';
  return mesh;
}

/**
 * Builds the sculpted lower body hull with a laser-straight upper fender shoulder bevel
 * completely decoupled from the front wheel arch, curved floral trim strips, chrome moldings,
 * door handles, and side mirrors.
 */
export function buildBody(mats: LowriderMaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'body-hull';

  const d = LOWRIDER_DIMS;

  const hullGeo = createLoftedBodyHullGeometry();
  const hullMesh = new THREE.Mesh(hullGeo, mats.paint);
  hullMesh.name = 'body-main-shell';
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  group.add(hullMesh);

  const underside = new THREE.Mesh(createBodyUndersideGeometry(), mats.underbody);
  underside.name = 'body-underside';
  underside.receiveShadow = true;
  group.add(underside);

  // Dark underbody shadow blocks. Keep them out of the wheel-arch spans so the
  // box cannot stick through an arch mouth as a rectangular tab.
  const archClear = ARCH_HALF_SPAN + 0.04;
  const underSpans: [number, number][] = [
    [d.rearZ + 0.28, d.rearArchZ - archClear],
    [d.rearArchZ + archClear, d.frontArchZ - archClear],
    [d.frontArchZ + archClear, d.frontZ - 0.28],
  ];
  underSpans.forEach(([z0, z1], index) => {
    const underGeo = new THREE.BoxGeometry(d.width * 0.68, 0.05, Math.max(0.05, z1 - z0));
    const underMesh = new THREE.Mesh(underGeo, mats.underbody);
    underMesh.name = index === 1 ? 'body-underbody' : `body-underbody-${index}`;
    // Sit inside the rocker so the fender hides the block, while the arch gaps
    // keep it from showing through a wheel opening.
    underMesh.position.set(0, d.bodyBottomY + 0.028, (z0 + z1) / 2);
    group.add(underMesh);
  });

  // Closed dark wells: the painted underside faces down, so a side camera culls it
  // and the arch would otherwise show the studio backdrop.
  for (const archZ of [d.frontArchZ, d.rearArchZ]) {
    for (const side of [-1, 1] as const) {
      group.add(createWheelArchWell(archZ, side, mats.underbody));
    }
  }

  // Sculpted hood center crest & chrome spear
  const hoodRidgeGeo = new THREE.BoxGeometry(0.065, 0.026, 1.72);
  const hoodRidge = new THREE.Mesh(hoodRidgeGeo, mats.paint);
  hoodRidge.position.set(0, d.beltY + 0.032, 2.02);
  group.add(hoodRidge);

  const hoodTrimGeo = new THREE.CylinderGeometry(0.011, 0.019, 1.66, 8);
  hoodTrimGeo.rotateX(Math.PI / 2);
  const hoodTrim = new THREE.Mesh(hoodTrimGeo, mats.chrome);
  hoodTrim.position.set(0, d.beltY + 0.048, 2.04);
  group.add(hoodTrim);

  // Classic small upright hood ornament fin at front nose tip
  const ornamentGeo = new THREE.ConeGeometry(0.022, 0.075, 4);
  ornamentGeo.scale(0.6, 1, 1.9);
  ornamentGeo.computeVertexNormals();
  const ornament = new THREE.Mesh(ornamentGeo, mats.chrome);
  ornament.position.set(0, d.beltY + 0.068, 2.86);
  group.add(ornament);

  // Twin subtle sculpted outer hood character lines
  const hoodCreaseGeo = new THREE.BoxGeometry(0.024, 0.012, 1.38);
  for (const side of [-1, 1] as const) {
    const crease = new THREE.Mesh(hoodCreaseGeo, mats.paint);
    crease.position.set(side * 0.56, d.beltY + 0.018, 2.04);
    crease.rotation.y = side * -0.03;
    group.add(crease);
  }

  // Trunk deck center chrome spear
  const trunkRidgeGeo = new THREE.CylinderGeometry(0.01, 0.018, 1.54, 8);
  trunkRidgeGeo.rotateX(-Math.PI / 2);
  const trunkRidge = new THREE.Mesh(trunkRidgeGeo, mats.chrome);
  trunkRidge.position.set(0, d.beltY + 0.026, -2.06);
  group.add(trunkRidge);

  // Side floral trim bands + curved upper/lower chrome molding rails
  const trimLen = d.trimFrontZ - d.trimRearZ;
  const trimMidZ = (d.trimFrontZ + d.trimRearZ) / 2;
  const handleGeo = new THREE.BoxGeometry(0.042, 0.024, 0.22);

  const upperBeltY = d.beltY - 0.028;
  // Center each trim rail on the floral edge so the strip covers the seam.
  const lowerTrimY = d.trimCenterY - d.trimHeight / 2;
  const upperTrimY = d.trimCenterY + d.trimHeight / 2;
  const handleY = d.beltY - 0.042;

  for (const side of [-1, 1] as const) {
    const trimGeo = createCurvedSideTrimGeometry(trimLen, d.trimHeight, d.trimCenterY, side);
    const trim = new THREE.Mesh(trimGeo, mats.trimZone);
    trim.name = side === 1 ? 'body-floral-trim-right' : 'body-floral-trim-left';
    trim.position.set(side * d.halfWidth, d.trimCenterY, trimMidZ);
    trim.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
    group.add(trim);

    // Upper chrome belt molding curving along full flank length
    const upperRail = createFlankMoldingRail(-2.96, 2.86, upperBeltY, 0.024, 0.022, side, mats.chrome);
    group.add(upperRail);

    // Upper & lower chrome rails stop cleanly at trimFrontZ so they never poke into the wheel arch
    const trimTopRail = createFlankMoldingRail(
      d.trimRearZ - 0.04,
      d.trimFrontZ,
      upperTrimY,
      0.02,
      0.026,
      side,
      mats.chrome,
    );
    const trimBotRail = createFlankMoldingRail(
      d.trimRearZ - 0.04,
      d.trimFrontZ,
      lowerTrimY,
      0.02,
      0.026,
      side,
      mats.chrome,
    );
    group.add(trimTopRail, trimBotRail);

    // Chrome door handle positioned flush against sculpted upper door panel
    const handleX = side * (d.halfWidth + bodyFlankOffsetAtY(handleY) + 0.018);
    const handle = new THREE.Mesh(handleGeo, mats.chrome);
    handle.position.set(handleX, handleY, -0.22);
    group.add(handle);

    // Side mirror stalk + mirror housing
    const mirrorBaseX = d.halfWidth + bodyFlankOffsetAtY(d.beltY) - 0.02;
    const mirrorStem = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.11, 0.024),
      mats.chrome,
    );
    mirrorStem.position.set(side * mirrorBaseX, d.beltY + 0.055, 0.72);
    mirrorStem.rotation.z = side * -0.22;
    group.add(mirrorStem);

    const mirrorHeadGeo = new THREE.CylinderGeometry(0.046, 0.05, 0.032, 12);
    mirrorHeadGeo.rotateX(Math.PI / 2);
    mirrorHeadGeo.scale(1.18, 0.92, 1);
    mirrorHeadGeo.computeVertexNormals();
    const mirrorHead = new THREE.Mesh(mirrorHeadGeo, mats.chrome);
    mirrorHead.position.set(side * (mirrorBaseX + 0.045), d.beltY + 0.125, 0.72);
    group.add(mirrorHead);
  }

  mergeGroupByMaterial(group, {
    namePrefix: 'body',
    preserveNames: new Set([
      'body-main-shell',
      'body-underside',
      'body-floral-trim-left',
      'body-floral-trim-right',
      'body-underbody',
    ]),
  });

  return group;
}
