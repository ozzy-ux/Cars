import * as THREE from 'three';
import { LOWRIDER_DIMS } from '../dimensions';
import type { LowriderMaterialSet } from '../materials';

function createBumperBar(width: number, height: number, depth: number, mat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const rad = 0.06;

  shape.moveTo(-hw + rad, -hh);
  shape.lineTo(hw - rad, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  shape.lineTo(hw, hh - rad);
  shape.quadraticCurveTo(hw, hh, hw - rad, hh);
  shape.lineTo(-hw + rad, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  shape.lineTo(-hw, -hh + rad);
  shape.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 0.06,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  geo.center();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds front fascia (grille, quad round headlights, chrome bumper, amber signals, plate)
 * and rear fascia (floral band, triple round taillights, chrome bumper, plate, dual exhaust).
 */
export function buildFascia(mats: LowriderMaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'fascia-front-rear';
  const d = LOWRIDER_DIMS;

  // --- FRONT (+Z) ---
  const frontGroup = new THREE.Group();
  frontGroup.name = 'fascia-front';

  const frontBumper = createBumperBar(d.bumperWidth, d.bumperHeight, d.bumperDepth, mats.chrome);
  frontBumper.position.set(0, 0.37, d.frontZ + 0.09);
  frontGroup.add(frontBumper);

  // Amber turn signal lenses tucked inside front bumper
  const sigGeo = new THREE.BoxGeometry(0.24, 0.075, 0.05);
  for (const side of [-1, 1] as const) {
    const sig = new THREE.Mesh(sigGeo, mats.amberSignal);
    sig.position.set(side * 0.78, 0.37, d.frontZ + 0.21);
    frontGroup.add(sig);
  }

  // Front pink/gold license plate
  const plateGeo = new THREE.BoxGeometry(0.38, 0.2, 0.04);
  const frontPlate = new THREE.Mesh(plateGeo, mats.licensePlate);
  frontPlate.position.set(0, 0.37, d.frontZ + 0.22);
  frontGroup.add(frontPlate);

  // Rectangular recessed chrome grille frame + procedural eggcrate texture panel
  const grilleBezel = new THREE.Mesh(
    new THREE.BoxGeometry(1.94, 0.26, 0.08),
    mats.chrome,
  );
  grilleBezel.position.set(0, 0.62, d.frontZ - 0.01);
  frontGroup.add(grilleBezel);

  const grilleCore = new THREE.Mesh(
    new THREE.PlaneGeometry(1.16, 0.21),
    mats.grille,
  );
  grilleCore.position.set(0, 0.62, d.frontZ + 0.036);
  frontGroup.add(grilleCore);

  // Quad round headlights (2 on left, 2 on right) inside crisp chrome bezels
  const hlBezelGeo = new THREE.CylinderGeometry(
    d.headlightRadius + 0.018,
    d.headlightRadius + 0.018,
    0.07,
    24,
  );
  hlBezelGeo.rotateX(Math.PI / 2);

  const hlLensGeo = new THREE.CylinderGeometry(
    d.headlightRadius,
    d.headlightRadius,
    0.05,
    24,
  );
  hlLensGeo.rotateX(Math.PI / 2);

  for (const side of [-1, 1] as const) {
    for (const offset of [0.64, 0.86]) {
      const bezel = new THREE.Mesh(hlBezelGeo, mats.chrome);
      bezel.position.set(side * offset, 0.62, d.frontZ + 0.025);
      frontGroup.add(bezel);

      const lens = new THREE.Mesh(hlLensGeo, mats.headlightLens);
      lens.position.set(side * offset, 0.62, d.frontZ + 0.045);
      frontGroup.add(lens);
    }
  }

  group.add(frontGroup);

  // --- REAR (-Z) ---
  const rearGroup = new THREE.Group();
  rearGroup.name = 'fascia-rear';

  const rearBumper = createBumperBar(d.bumperWidth, d.bumperHeight, d.bumperDepth, mats.chrome);
  rearBumper.position.set(0, 0.36, d.rearZ - 0.09);
  rearGroup.add(rearBumper);

  const rearPlate = new THREE.Mesh(plateGeo, mats.licensePlate);
  rearPlate.position.set(0, 0.36, d.rearZ - 0.22);
  rearPlate.rotation.y = Math.PI;
  rearGroup.add(rearPlate);

  // Chrome molding bar flanking rear floral fascia panel
  const rearFloralBand = new THREE.Mesh(
    new THREE.PlaneGeometry(1.94, 0.22),
    mats.trimZone,
  );
  rearFloralBand.position.set(0, 0.6, d.rearZ - 0.008);
  rearFloralBand.rotation.y = Math.PI;
  rearGroup.add(rearFloralBand);

  const rearUpperTrim = new THREE.Mesh(
    new THREE.BoxGeometry(2.04, 0.028, 0.04),
    mats.chrome,
  );
  rearUpperTrim.position.set(0, 0.72, d.rearZ - 0.01);
  rearGroup.add(rearUpperTrim);

  // Triple round classic 1964 Impala taillights on each side
  const tlBezelGeo = new THREE.CylinderGeometry(
    d.taillightRadius + 0.018,
    d.taillightRadius + 0.018,
    0.06,
    24,
  );
  tlBezelGeo.rotateX(Math.PI / 2);

  const tlLensGeo = new THREE.CylinderGeometry(
    d.taillightRadius,
    d.taillightRadius,
    0.05,
    24,
  );
  tlLensGeo.rotateX(Math.PI / 2);

  for (const side of [-1, 1] as const) {
    for (const offset of [0.44, 0.66, 0.88]) {
      const bezel = new THREE.Mesh(tlBezelGeo, mats.chrome);
      bezel.position.set(side * offset, 0.59, d.rearZ - 0.02);
      rearGroup.add(bezel);

      const lens = new THREE.Mesh(tlLensGeo, mats.taillightLens);
      lens.position.set(side * offset, 0.59, d.rearZ - 0.036);
      rearGroup.add(lens);
    }
  }

  // Dual thin chrome exhaust tips tucked beneath rear bumper
  const exhaustGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.34, 16);
  exhaustGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1] as const) {
    const pipe = new THREE.Mesh(exhaustGeo, mats.chrome);
    pipe.position.set(side * 0.58, 0.19, d.rearZ - 0.08);
    rearGroup.add(pipe);
  }

  group.add(rearGroup);

  return group;
}
