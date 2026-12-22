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

/**
 * Smooth rounded wheel-arch bottom height along Z.
 * Uses a gentle rounded ellipse so edge tangent turns continuously around the wheel.
 */
function bodyBottomYAtZ(z: number): number {
  const d = LOWRIDER_DIMS;
  const u = (z - d.frontArchZ) / ARCH_HALF_SPAN;
  if (Math.abs(u) < 1) {
    const ellipse = Math.sqrt(Math.max(0, 1 - u * u));
    const archCurve = Math.pow(ellipse, 0.88);
    return d.bodyBottomY + archCurve * (ARCH_TOP_Y - d.bodyBottomY);
  }
  return d.bodyBottomY;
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

/**
 * Builds angularly-spaced longitudinal Z stations around the front wheel arch
 * (via cos(theta)) so there is never a steep vertical jump between two adjacent rings.
 */
function buildBodyZStations(): number[] {
  const d = LOWRIDER_DIMS;
  const archRear = d.frontArchZ - ARCH_HALF_SPAN;
  const archFront = d.frontArchZ + ARCH_HALF_SPAN;

  const rear = [-3.05, -3.025, -2.97, -2.86, -2.62, -2.25, -1.8, -1.3, -0.75, -0.2, 0.35, 0.85, 1.12];
  const arch: number[] = [];
  const archSegs = 20;
  for (let i = 0; i <= archSegs; i++) {
    const theta = (i / archSegs) * Math.PI;
    arch.push(d.frontArchZ - Math.cos(theta) * ARCH_HALF_SPAN);
  }
  arch[0] = archRear;
  arch[archSegs] = archFront;

  const front = [2.2, 2.48, 2.74, 2.89, 2.97, 3.025, 3.05];
  return [...rear, ...arch, ...front];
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

  // Strip 1: Underside & rounded front wheel-arch inner ceiling (split-normal seam at outer edge)
  const underProfile: BodyProfileStation[] = [
    { wx: 0.99, kind: 'flank', t: 0.0, signX: -1, deckBlend: 0 },
    { wx: 0.82, kind: 'flank', t: 0.0, signX: -1, deckBlend: 0 },
    { wx: 0.45, kind: 'flank', t: 0.0, signX: -1, deckBlend: 0 },
    { wx: 0.0, kind: 'flank', t: 0.0, signX: 0, deckBlend: 0 },
    { wx: 0.45, kind: 'flank', t: 0.0, signX: 1, deckBlend: 0 },
    { wx: 0.82, kind: 'flank', t: 0.0, signX: 1, deckBlend: 0 },
    { wx: 0.99, kind: 'flank', t: 0.0, signX: 1, deckBlend: 0 },
  ];
  emitStrip(underProfile);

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

    const leftCol: [number, number, number][] = [];
    const centerCol: [number, number, number][] = [];
    const rightCol: [number, number, number][] = [];

    const capStations: BodyProfileStation[] = [
      { wx: 0.82, kind: 'flank', t: 0.0, signX: 1, deckBlend: 0 },
      { wx: 0.99, kind: 'flank', t: 0.0, signX: 1, deckBlend: 0 },
      { wx: 1.0, kind: 'flank', t: 0.2, signX: 1, deckBlend: 0 },
      { wx: 1.0, kind: 'flank', t: 0.45, signX: 1, deckBlend: 0 },
      { wx: 1.0, kind: 'flank', t: 0.72, signX: 1, deckBlend: 0 },
      { wx: 1.0, kind: 'shoulder', t: SHOULDER_DEPTH, signX: 1, deckBlend: 0 },
      { wx: 0.992, kind: 'shoulder', t: 0.06, signX: 1, deckBlend: 0.08 },
      { wx: 0.972, kind: 'shoulder', t: 0.028, signX: 1, deckBlend: 0.28 },
      { wx: 0.935, kind: 'shoulder', t: 0.008, signX: 1, deckBlend: 0.62 },
      { wx: 0.865, kind: 'shoulder', t: 0.0, signX: 1, deckBlend: 1.0 },
      { wx: 0.66, kind: 'shoulder', t: 0.0, signX: 1, deckBlend: 1.0 },
    ];

    for (let i = 0; i < capStations.length; i++) {
      const st = capStations[i];
      const rPt = evalBodyPoint(st, zRaw);
      const lPt = evalBodyPoint({ ...st, signX: -1 }, zRaw);
      const cPt = evalBodyPoint({ ...st, wx: 0, signX: 0 }, zRaw);
      leftCol.push(lPt);
      centerCol.push([0, rPt[1], cPt[2]]);
      rightCol.push(rPt);
    }

    const vertsBefore = positions.length / 3;
    appendMatchedQuadCap(positions, uvs, indices, leftCol, centerCol, normal, uvFn);
    appendMatchedQuadCap(positions, uvs, indices, centerCol, rightCol, normal, uvFn);
    const vertsAdded = positions.length / 3 - vertsBefore;
    for (let i = 0; i < vertsAdded; i++) {
      normals.push(0, 0, targetNormalZ);
    }
  };

  addBodyEndCap(zStations[0], -1);
  addBodyEndCap(zStations[zStations.length - 1], 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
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
    const bulgeZ = surfaceX - d.halfWidth + 0.012;

    pos.setZ(i, bulgeZ);
    uv.setX(i, uv.getX(i) * repeatU);
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a curved chrome molding rail conforming to the body flank curvature along Z.
 * Recomputes vertex normals after non-uniform vertical flattening so specular reflections stay accurate.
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
  const pts: THREE.Vector3[] = [];
  const steps = 14;
  const baseX = d.halfWidth + bodyFlankOffsetAtY(y) + thicknessX * 0.28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const z = THREE.MathUtils.lerp(zStart, zEnd, t);
    const x = side * bodyCornerSweepX(baseX, z);
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const maxDim = Math.max(thicknessX, heightY);
  const geo = new THREE.TubeGeometry(curve, 20, maxDim * 0.5, 6, false);
  const ratioY = heightY / maxDim;
  geo.scale(1, ratioY, 1);
  geo.translate(0, y * (1 - ratioY), 0);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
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

  // Dark underbody shadow block beneath rocker so wheel wells look solid
  const underGeo = new THREE.BoxGeometry(d.width * 0.82, 0.08, d.length * 0.86);
  const underMesh = new THREE.Mesh(underGeo, mats.underbody);
  underMesh.name = 'body-underbody';
  underMesh.position.set(0, d.bodyBottomY + 0.05, -0.05);
  group.add(underMesh);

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

  const upperBeltY = d.beltY - 0.145;
  const lowerTrimY = d.trimCenterY - d.trimHeight / 2 - 0.012;
  const upperTrimY = d.trimCenterY + d.trimHeight / 2 + 0.01;
  const handleY = d.beltY - 0.085;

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
      0.018,
      0.016,
      side,
      mats.chrome,
    );
    const trimBotRail = createFlankMoldingRail(
      d.trimRearZ - 0.04,
      d.trimFrontZ,
      lowerTrimY,
      0.02,
      0.018,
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
      'body-floral-trim-left',
      'body-floral-trim-right',
      'body-underbody',
    ]),
  });

  return group;
}
