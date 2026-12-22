import * as THREE from 'three';
import { LOWRIDER_DIMS } from '../dimensions';
import type { LowriderMaterialSet } from '../materials';

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Returns the lateral flank curvature offset (in meters) at a normalized body height hy (0..1).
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
 * Subtle plan-view corner sweep along Z for outer side trim and moldings near nose/tail.
 */
function bodyCornerSweepX(x: number, z: number): number {
  const d = LOWRIDER_DIMS;
  const frontFade = smoothstep(2.1, d.halfLength, z);
  const rearFade = smoothstep(-2.1, -d.halfLength, z);
  return x * (1 - (frontFade * 0.018 + rearFade * 0.022));
}

/**
 * Sculpts the extruded body shell with classic 1964 Impala curvature:
 * - gentle rocker tuck and shoulder bulge (avoids flat boxy side walls)
 * - slight plan-view taper & corner wrap at nose and tail
 * - subtle proud outer fender peaks with a smooth central hood/trunk deck
 */
function sculptBodyHullGeometry(geo: THREE.BufferGeometry): void {
  const d = LOWRIDER_DIMS;
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const hy = clamp01((y - d.bodyBottomY) / d.bodyHeight);
    const wx = clamp01(Math.abs(x) / d.halfWidth);
    const signX = x === 0 ? 0 : x > 0 ? 1 : -1;

    const frontFade = smoothstep(2.1, d.halfLength, z);
    const rearFade = smoothstep(-2.1, -d.halfLength, z);

    // 1. Cross-section flank curvature (shoulder bulge + rocker tumblehome)
    const sideMask = smoothstep(0.35, 1.0, wx);
    x += signX * bodyFlankOffsetAtY(y) * sideMask;

    // 2. Gentle plan-view taper near front nose and rear tail
    x = bodyCornerSweepX(x, z);

    // 3. Subtle rounded nose & tail corner sweep along Z
    const cornerMask = wx * wx;
    z -= frontFade * cornerMask * 0.032;
    z += rearFade * cornerMask * 0.028;

    // 4. Proud outer fender peaks & gentle recessed hood/trunk deck
    const topBlend = smoothstep(0.82, 1.0, hy);
    const deckMask = Math.max(smoothstep(1.05, 1.48, z), smoothstep(-1.15, -1.58, z));
    if (topBlend > 0 && deckMask > 0) {
      // Soft peak near outer fender shoulders (|wx| ~ 0.86)
      const fenderPeak = Math.exp(-Math.pow((wx - 0.86) / 0.16, 2)) * 0.026;
      // Slight gentle center crown along hood/trunk spine
      const centerCrown = Math.exp(-Math.pow(wx / 0.18, 2)) * 0.012;
      // Slight tail downward droop at very rear trunk edge
      const rearDrop = smoothstep(-2.55, -d.halfLength, z) * 0.014;
      y += topBlend * deckMask * (fenderPeak + centerCrown - rearDrop);
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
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
  const geo = new THREE.PlaneGeometry(length, height, 24, 4);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const repeatU = length / (height * 4);
  const d = LOWRIDER_DIMS;
  const trimMidZ = (d.trimFrontZ + d.trimRearZ) / 2;

  for (let i = 0; i < pos.count; i++) {
    const localU = pos.getX(i); // along length (-length/2 .. +length/2)
    const localY = pos.getY(i); // vertical (-height/2 .. +height/2)
    const worldY = centerY + localY;
    // Right side rotates +90deg around Y, mapping local +X to world -Z
    const approxZ = side === 1 ? trimMidZ - localU : trimMidZ + localU;

    // Slight Z offset outward to follow sculpted flank height & plan taper
    const bulgeZ = bodyFlankOffsetAtY(worldY) - Math.max(
      smoothstep(2.1, d.halfLength, approxZ) * 0.018,
      smoothstep(-2.1, -d.halfLength, approxZ) * 0.022,
    ) * d.halfWidth;

    pos.setZ(i, bulgeZ + 0.012);
    uv.setX(i, uv.getX(i) * repeatU);
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a curved chrome molding rail conforming to the body flank curvature along Z.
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
  const steps = 16;
  const baseX = d.halfWidth + bodyFlankOffsetAtY(y) + thicknessX * 0.28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const z = THREE.MathUtils.lerp(zStart, zEnd, t);
    const x = side * bodyCornerSweepX(baseX, z);
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 24, Math.max(thicknessX, heightY) * 0.5, 8, false);
  // Slightly flatten horizontally so the molding sits crisp against the body panel
  geo.scale(1, heightY / Math.max(thicknessX, heightY), 1);
  // Re-center vertically after non-uniform scale around origin
  const shiftY = y * (1 - heightY / Math.max(thicknessX, heightY));
  geo.translate(0, shiftY, 0);
  const mesh = new THREE.Mesh(geo, mat);
  return mesh;
}

/**
 * Builds the sculpted lower body hull with front wheel arch cutout, curved flanks,
 * crowned outer fenders, hood/trunk ridges, curved floral trim strips, chrome moldings,
 * door handles, and side mirrors.
 */
export function buildBody(mats: LowriderMaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'body-hull';

  const d = LOWRIDER_DIMS;
  const bevel = 0.055;
  const extrudeDepth = d.width - bevel * 2;

  // Side profile shape drawn in XY where X = vehicle Z (+front), Y = vehicle Y
  const shape = new THREE.Shape();
  const rZ = -d.halfLength + bevel;
  const fZ = d.halfLength - bevel;
  const botY = d.bodyBottomY + bevel;
  const topY = d.beltY - bevel;

  shape.moveTo(rZ, botY + 0.04);
  // Rear corner upward slightly to rear bumper recess
  shape.lineTo(rZ, topY - 0.03);
  shape.quadraticCurveTo(rZ, topY, rZ + 0.08, topY);
  // Flat long rear trunk deck & beltline forward to nose
  shape.lineTo(fZ - 0.1, topY + 0.02);
  shape.quadraticCurveTo(fZ, topY + 0.02, fZ, topY - 0.06);
  // Front nose vertical drop
  shape.lineTo(fZ, botY + 0.04);
  // Underside back toward front wheel arch
  const archFront = d.frontArchZ + d.frontArchRadius;
  const archRear = d.frontArchZ - d.frontArchRadius;
  // Front wheel arch cutout (compensate for outward bevel expansion into the opening)
  shape.lineTo(archFront + bevel, botY + 0.04);
  shape.lineTo(archFront + bevel - 0.05, d.frontArchHeight + bevel);
  shape.lineTo(archRear - bevel + 0.05, d.frontArchHeight + bevel);
  shape.lineTo(archRear - bevel, botY);
  // Long flat lower rocker panel running under rear fender skirt!
  shape.lineTo(rZ + 0.25, botY);
  shape.quadraticCurveTo(rZ, botY, rZ, botY + 0.04);

  const hullGeo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    steps: 8,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 16,
  });

  // Rotate so shape X (+front) aligns with +Z and depth aligns along X centered on 0
  hullGeo.translate(0, 0, -extrudeDepth / 2);
  hullGeo.rotateY(-Math.PI / 2);

  // Apply classic 1964 Impala flank tumblehome, corner wrap, and fender crowning
  sculptBodyHullGeometry(hullGeo);

  const hullMesh = new THREE.Mesh(hullGeo, mats.paint);
  hullMesh.name = 'body-main-shell';
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  group.add(hullMesh);

  // Dark underbody shadow block beneath rocker so wheel wells look solid
  const underGeo = new THREE.BoxGeometry(d.width * 0.82, 0.08, d.length * 0.86);
  const underMesh = new THREE.Mesh(underGeo, mats.underbody);
  underMesh.position.set(0, d.bodyBottomY + 0.05, -0.05);
  group.add(underMesh);

  // Sculpted hood center crest & chrome spear (classic 1964 Impala centerline ridge)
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
  const ornament = new THREE.Mesh(ornamentGeo, mats.chrome);
  ornament.position.set(0, d.beltY + 0.068, 2.86);
  group.add(ornament);

  // Twin subtle sculpted outer hood character lines matching Top-Down reference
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
    // Curved cream/floral garland strip hugging the sculpted lower flank
    const trimGeo = createCurvedSideTrimGeometry(trimLen, d.trimHeight, d.trimCenterY, side);
    const trim = new THREE.Mesh(trimGeo, mats.trimZone);
    trim.name = side === 1 ? 'body-floral-trim-right' : 'body-floral-trim-left';
    trim.position.set(side * d.halfWidth, d.trimCenterY, trimMidZ);
    trim.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
    group.add(trim);

    // Upper chrome belt molding curving along full flank length
    const upperRail = createFlankMoldingRail(-2.96, 2.86, upperBeltY, 0.024, 0.022, side, mats.chrome);
    group.add(upperRail);

    // Crisp upper & lower chrome rails framing the floral garland strip
    const trimTopRail = createFlankMoldingRail(
      d.trimRearZ - 0.04,
      d.trimFrontZ + 0.04,
      upperTrimY,
      0.018,
      0.016,
      side,
      mats.chrome,
    );
    const trimBotRail = createFlankMoldingRail(
      d.trimRearZ - 0.04,
      d.trimFrontZ + 0.04,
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

    const mirrorHeadGeo = new THREE.CylinderGeometry(0.046, 0.05, 0.032, 16);
    mirrorHeadGeo.rotateX(Math.PI / 2);
    mirrorHeadGeo.scale(1.18, 0.92, 1);
    const mirrorHead = new THREE.Mesh(mirrorHeadGeo, mats.chrome);
    mirrorHead.position.set(side * (mirrorBaseX + 0.045), d.beltY + 0.125, 0.72);
    group.add(mirrorHead);
  }

  return group;
}
