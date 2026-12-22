import * as THREE from 'three';
import { LOWRIDER_DIMS } from '../dimensions';
import type { LowriderMaterialSet } from '../materials';

/**
 * Builds the primary lower body hull with front wheel arch cutout,
 * sculpted hood/trunk ridges, side floral trim placeholder strips,
 * chrome moldings, door handles, and side mirrors.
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
  shape.lineTo(archFront, botY + 0.04);
  // Front wheel arch cutout (tall boxy classic Impala arch exposing tiny wire wheel)
  shape.lineTo(archFront - 0.05, d.frontArchHeight - bevel);
  shape.lineTo(archRear + 0.05, d.frontArchHeight - bevel);
  shape.lineTo(archRear, botY);
  // Long flat lower rocker panel running under rear fender skirt!
  shape.lineTo(rZ + 0.25, botY);
  shape.quadraticCurveTo(rZ, botY, rZ, botY + 0.04);

  const hullGeo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 12,
  });

  // Rotate so shape X (+front) aligns with +Z and depth aligns along X centered on 0
  hullGeo.translate(0, 0, -extrudeDepth / 2);
  hullGeo.rotateY(-Math.PI / 2);

  const hullMesh = new THREE.Mesh(hullGeo, mats.paint);
  hullMesh.name = 'body-main-shell';
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  group.add(hullMesh);

  // Dark underbody shadow block beneath rocker so wheel wells look solid
  const underGeo = new THREE.BoxGeometry(d.width * 0.84, 0.08, d.length * 0.88);
  const underMesh = new THREE.Mesh(underGeo, mats.underbody);
  underMesh.position.set(0, d.bodyBottomY + 0.05, -0.05);
  group.add(underMesh);

  // Subtle sculpted hood and trunk center ridge (classic 1964 Impala crease)
  const hoodRidgeGeo = new THREE.BoxGeometry(0.06, 0.025, 1.72);
  const hoodRidge = new THREE.Mesh(hoodRidgeGeo, mats.paint);
  hoodRidge.position.set(0, d.beltY + 0.022, 2.02);
  group.add(hoodRidge);

  const hoodTrimGeo = new THREE.BoxGeometry(0.032, 0.015, 1.66);
  const hoodTrim = new THREE.Mesh(hoodTrimGeo, mats.chrome);
  hoodTrim.position.set(0, d.beltY + 0.036, 2.04);
  group.add(hoodTrim);

  const trunkRidgeGeo = new THREE.BoxGeometry(0.055, 0.022, 1.56);
  const trunkRidge = new THREE.Mesh(trunkRidgeGeo, mats.chrome);
  trunkRidge.position.set(0, d.beltY + 0.018, -2.08);
  group.add(trunkRidge);

  // Side floral trim bands + crisp upper/lower chrome molding rails
  const trimLen = d.trimFrontZ - d.trimRearZ;
  const trimMidZ = (d.trimFrontZ + d.trimRearZ) / 2;
  const trimGeo = new THREE.PlaneGeometry(trimLen, d.trimHeight);
  const railGeo = new THREE.BoxGeometry(0.028, 0.022, trimLen + 1.56);
  const handleGeo = new THREE.BoxGeometry(0.045, 0.026, 0.22);

  for (const side of [-1, 1] as const) {
    // Cream/floral placeholder strip along lower flank
    const trim = new THREE.Mesh(trimGeo, mats.trimZone);
    trim.position.set(side * (d.halfWidth + 0.008), d.trimCenterY, trimMidZ);
    trim.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
    group.add(trim);

    // Upper chrome belt molding running almost full car length
    const upperRail = new THREE.Mesh(railGeo, mats.chrome);
    upperRail.position.set(side * (d.halfWidth + 0.004), d.beltY - 0.145, -0.02);
    group.add(upperRail);

    // Lower chrome trim framing the floral band
    const lowerRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.018, trimLen + 0.12),
      mats.chrome,
    );
    lowerRail.position.set(
      side * (d.halfWidth + 0.005),
      d.trimCenterY - d.trimHeight / 2 - 0.01,
      trimMidZ,
    );
    group.add(lowerRail);

    // Chrome door handle block
    const handle = new THREE.Mesh(handleGeo, mats.chrome);
    handle.position.set(side * (d.halfWidth + 0.016), d.beltY - 0.08, -0.22);
    group.add(handle);

    // Side mirror stalk + mirror housing
    const mirrorStem = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.11, 0.025),
      mats.chrome,
    );
    mirrorStem.position.set(side * (d.halfWidth - 0.02), d.beltY + 0.055, 0.72);
    mirrorStem.rotation.z = side * -0.2;
    group.add(mirrorStem);

    const mirrorHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.085, 0.045),
      mats.chrome,
    );
    mirrorHead.position.set(side * (d.halfWidth + 0.025), d.beltY + 0.12, 0.72);
    group.add(mirrorHead);
  }

  return group;
}
