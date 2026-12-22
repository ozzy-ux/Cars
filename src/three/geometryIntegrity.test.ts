import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DEFAULT_LOWRIDER_PARAMS, LOWRIDER_DIMS } from './dimensions';
import { computeHydraulicTransform } from './lowriderMath';
import type { LowriderMaterialSet } from './materials';
import { buildBody, bodyFlankOffsetAtY } from './parts/buildBody';
import { buildCabin } from './parts/buildCabin';
import { buildFascia } from './parts/buildFascia';
import { buildWheel } from './parts/buildWheel';

function createHeadlessMaterials(): LowriderMaterialSet {
  const std = () => new THREE.MeshStandardMaterial();
  const phys = () => new THREE.MeshPhysicalMaterial();
  const mats: LowriderMaterialSet = {
    paint: phys(),
    trimZone: std(),
    roofFloralZone: std(),
    glass: phys(),
    chrome: std(),
    grille: std(),
    headlightLens: std(),
    taillightLens: std(),
    amberSignal: std(),
    licensePlate: std(),
    tire: std(),
    whitewall: std(),
    spokeDisc: std(),
    underbody: std(),
    textures: [],
    dispose: () => {},
  };
  return mats;
}

function buildHeadlessRig() {
  const mats = createHeadlessMaterials();
  const d = LOWRIDER_DIMS;
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0, d.rearArchZ);
  const bodyOffset = new THREE.Group();
  bodyOffset.position.set(0, 0, -d.rearArchZ);

  const body = buildBody(mats);
  const cabin = buildCabin(mats);
  const fascia = buildFascia(mats);
  bodyOffset.add(body, cabin, fascia);
  bodyPivot.add(bodyOffset);
  root.add(bodyPivot);

  const fl = buildWheel(mats, false);
  const fr = buildWheel(mats, true);
  const rl = buildWheel(mats, false);
  const rr = buildWheel(mats, true);
  root.add(fl, fr, rl, rr);

  return { root, bodyPivot, body, cabin, fascia, wheels: [fl, fr, rl, rr] };
}

test('all sculpted geometries have finite positions, normals, and UVs', () => {
  const rig = buildHeadlessRig();
  let meshCount = 0;
  let totalTriangles = 0;

  rig.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    meshCount += 1;
    const geo = obj.geometry;

    for (const attrName of ['position', 'normal', 'uv'] as const) {
      const attr = geo.attributes[attrName];
      if (!attr) continue;
      for (let i = 0; i < attr.array.length; i++) {
        assert.ok(
          Number.isFinite(attr.array[i]),
          `Non-finite value in ${obj.name || 'mesh'} attribute ${attrName}[${i}]`,
        );
      }
    }

    if (geo.index) {
      totalTriangles += geo.index.count / 3;
    } else if (geo.attributes.position) {
      totalTriangles += geo.attributes.position.count / 3;
    }
  });

  assert.ok(meshCount >= 20, `Expected composite model, got ${meshCount} meshes`);
  assert.ok(
    totalTriangles > 2000 && totalTriangles < 40000,
    `Unexpected triangle count: ${totalTriangles}`,
  );
});

test('sculpted body hull tucks rocker inward and bulges outward at shoulder', () => {
  const d = LOWRIDER_DIMS;
  const rockerOffset = bodyFlankOffsetAtY(d.bodyBottomY);
  const shoulderOffset = bodyFlankOffsetAtY(d.bodyBottomY + d.bodyHeight * 0.55);
  const beltOffset = bodyFlankOffsetAtY(d.beltY);

  assert.ok(rockerOffset < -0.04, `Expected rocker tumblehome tuck, got ${rockerOffset}`);
  assert.ok(shoulderOffset > rockerOffset + 0.05, 'Shoulder should bulge proud of rocker');
  assert.ok(shoulderOffset > beltOffset, 'Shoulder should bulge wider than top belt lip');
});

test('wrap-around front and rear bumpers sweep backward at outer corners', () => {
  const rig = buildHeadlessRig();
  const frontBumper = rig.fascia.getObjectByName('bumper-front-sculpted') as THREE.Mesh;
  const rearBumper = rig.fascia.getObjectByName('bumper-rear-sculpted') as THREE.Mesh;
  assert.ok(frontBumper, 'Front sculpted bumper missing');
  assert.ok(rearBumper, 'Rear sculpted bumper missing');

  const checkSweep = (mesh: THREE.Mesh, isFront: boolean) => {
    const pos = mesh.geometry.attributes.position;
    let centerExtremeZ = isFront ? -Infinity : Infinity;
    let cornerExtremeZ = isFront ? -Infinity : Infinity;
    for (let i = 0; i < pos.count; i++) {
      const x = Math.abs(pos.getX(i));
      const z = pos.getZ(i);
      if (x < 0.15) {
        centerExtremeZ = isFront ? Math.max(centerExtremeZ, z) : Math.min(centerExtremeZ, z);
      } else if (x > 1.0) {
        cornerExtremeZ = isFront ? Math.max(cornerExtremeZ, z) : Math.min(cornerExtremeZ, z);
      }
    }
    if (isFront) {
      assert.ok(
        centerExtremeZ > cornerExtremeZ + 0.1,
        `Front bumper should sweep back at corners (center=${centerExtremeZ}, corner=${cornerExtremeZ})`,
      );
    } else {
      assert.ok(
        centerExtremeZ < cornerExtremeZ - 0.1,
        `Rear bumper should sweep forward at corners (center=${centerExtremeZ}, corner=${cornerExtremeZ})`,
      );
    }
  };

  checkSweep(frontBumper, true);
  checkSweep(rearBumper, false);

  // Verify split-normal quad-strip bumper end caps have outward ±X normals and NO star poles
  for (const [bumper, isFront] of [
    [frontBumper, true],
    [rearBumper, false],
  ] as const) {
    const pos = bumper.geometry.attributes.position;
    const norm = bumper.geometry.attributes.normal;
    const idx = bumper.geometry.index!;

    // Check vertex valence (connected unique edges) — reject star poles (>= 8 edges)
    const adj = new Map<number, Set<number>>();
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i);
      const b = idx.getX(i + 1);
      const c = idx.getX(i + 2);
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, a],
      ]) {
        if (!adj.has(u)) adj.set(u, new Set());
        if (!adj.has(v)) adj.set(v, new Set());
        adj.get(u)!.add(v);
        adj.get(v)!.add(u);
      }
    }
    let maxValence = 0;
    for (const s of adj.values()) {
      if (s.size > maxValence) maxValence = s.size;
    }
    assert.ok(
      maxValence <= 6,
      `Found star pole with ${maxValence} edges on ${bumper.name} (expected <= 6)`,
    );

    // Every split end-cap vertex (pure ±X normal) must face cleanly outward
    let leftCapVerts = 0;
    let rightCapVerts = 0;
    for (let i = 0; i < pos.count; i++) {
      const nx = norm.getX(i);
      if (nx < -0.95) leftCapVerts += 1;
      if (nx > 0.95) rightCapVerts += 1;
    }
    assert.ok(leftCapVerts >= 10, `Expected outward -X left cap normals on ${bumper.name}`);
    assert.ok(rightCapVerts >= 10, `Expected outward +X right cap normals on ${bumper.name}`);

    // Check blade mid-face vertex near x = 0, y ≈ 0 faces outward along ±Z
    let outwardFaces = 0;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const nz = norm.getZ(i);
      if (Math.abs(pos.getX(i)) < 0.2 && Math.abs(pos.getY(i)) < 0.05) {
        if ((isFront && z > 0 && nz > 0.5) || (!isFront && z < 0 && nz < -0.5)) {
          outwardFaces += 1;
        }
      }
    }
    assert.ok(outwardFaces > 0, `Expected outward-facing blade normals on ${bumper.name}`);
  }
});

test('left and right curved floral trims hug the sculpted body symmetrically', () => {
  const rig = buildHeadlessRig();
  const left = rig.body.getObjectByName('body-floral-trim-left') as THREE.Mesh;
  const right = rig.body.getObjectByName('body-floral-trim-right') as THREE.Mesh;
  assert.ok(left && right, 'Both side floral trim meshes should exist');

  rig.root.updateMatrixWorld(true);
  const leftBox = new THREE.Box3().setFromObject(left);
  const rightBox = new THREE.Box3().setFromObject(right);

  assert.ok(
    Math.abs(Math.abs(leftBox.min.x) - Math.abs(rightBox.max.x)) < 0.002,
    `Left/right trim outer X mismatch: ${leftBox.min.x} vs ${rightBox.max.x}`,
  );
  assert.ok(
    Math.abs(Math.abs(leftBox.max.x) - Math.abs(rightBox.min.x)) < 0.002,
    `Left/right trim inner X mismatch: ${leftBox.max.x} vs ${rightBox.min.x}`,
  );
});

test('actual world-space Box3 confirms sprung chassis stays above floor and wheels stay grounded', () => {
  const rig = buildHeadlessRig();
  const d = LOWRIDER_DIMS;

  for (const deg of [0, 2.2, 6, 10]) {
    for (const lengthScale of [0.85, 1, 1.2]) {
      for (const wheelScale of [0.8, 1, 1.35]) {
        const params = {
          ...DEFAULT_LOWRIDER_PARAMS,
          hydraulicDeg: deg,
          lengthScale,
          wheelScale,
        };
        const h = computeHydraulicTransform(params);

        rig.bodyPivot.scale.set(1, 1, lengthScale);
        rig.cabin.scale.set(1, params.cabinHeightScale, 1);
        rig.bodyPivot.rotation.x = -h.pitchRad;
        rig.bodyPivot.position.set(0, h.bodyLiftY, d.rearArchZ * lengthScale);

        const [fl, fr, rl, rr] = rig.wheels;
        for (const w of rig.wheels) w.scale.setScalar(wheelScale);
        fl.position.set(-d.wheelTrackHalfX, h.frontWheelY, d.frontArchZ * lengthScale);
        fr.position.set(d.wheelTrackHalfX, h.frontWheelY, d.frontArchZ * lengthScale);
        rl.position.set(-d.wheelTrackHalfX, h.rearWheelY, d.rearArchZ * lengthScale);
        rr.position.set(d.wheelTrackHalfX, h.rearWheelY, d.rearArchZ * lengthScale);

        rig.root.updateMatrixWorld(true);

        const chassisBox = new THREE.Box3().setFromObject(rig.bodyPivot);
        assert.ok(
          chassisBox.min.y >= 0.035,
          `Sprung chassis clipped floor (minY=${chassisBox.min.y.toFixed(4)}) at deg=${deg}, length=${lengthScale}, wheel=${wheelScale}`,
        );

        for (const w of rig.wheels) {
          const wBox = new THREE.Box3().setFromObject(w);
          assert.ok(
            Math.abs(wBox.min.y) < 0.005,
            `Wheel drifted off ground (minY=${wBox.min.y.toFixed(4)}) at wheelScale=${wheelScale}`,
          );
        }
      }
    }
  }
});
