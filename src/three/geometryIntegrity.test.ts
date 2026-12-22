import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DEFAULT_LOWRIDER_PARAMS, LOWRIDER_DIMS } from './dimensions';
import { computeHydraulicTransform } from './lowriderMath';
import type { LowriderMaterialSet } from './materials';
import { buildBody, bodyBottomYAtZ, bodyFlankOffsetAtY } from './parts/buildBody';
import { buildCabin } from './parts/buildCabin';
import { buildFascia } from './parts/buildFascia';
import { buildWheel, createSharedWheelGeometries } from './parts/buildWheel';
import { inspectGeometryTopology } from './geometryUtils';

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

  const sharedWheelGeos = createSharedWheelGeometries();
  const fl = buildWheel(mats, false, sharedWheelGeos);
  const fr = buildWheel(mats, true, sharedWheelGeos);
  const rl = buildWheel(mats, false, sharedWheelGeos);
  const rr = buildWheel(mats, true, sharedWheelGeos);
  root.add(fl, fr, rl, rr);

  return { root, bodyPivot, body, cabin, fascia, wheels: [fl, fr, rl, rr], sharedWheelGeos };
}

test('all sculpted geometries are indexed, pole-free, lean, and have finite attributes', () => {
  const rig = buildHeadlessRig();
  let meshCount = 0;
  let totalTriangles = 0;
  const uniqueGeos = new Set<THREE.BufferGeometry>();

  rig.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    meshCount += 1;
    const geo = obj.geometry;
    uniqueGeos.add(geo);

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

    const topo = inspectGeometryTopology(geo);
    assert.ok(topo.isIndexed, `Expected indexed geometry on ${obj.name || geo.type}`);
    assert.equal(
      topo.starPoleCount,
      0,
      `Found ${topo.starPoleCount} star pole(s) (maxValence=${topo.maxValence}) on ${obj.name || geo.type}`,
    );
    assert.ok(
      topo.maxValence <= 6,
      `Unexpected vertex valence ${topo.maxValence} on ${obj.name || geo.type}`,
    );

    totalTriangles += topo.triangles;
  });

  // Optimized draw-call budget & triangle budget
  assert.ok(
    meshCount >= 20 && meshCount <= 45,
    `Expected consolidated draw-call count between 20 and 45, got ${meshCount}`,
  );
  assert.ok(
    totalTriangles > 2000 && totalTriangles < 16000,
    `Expected optimized triangle budget (< 16000), got ${totalTriangles}`,
  );
  // All 4 wheels must share identical BufferGeometry instances
  assert.equal(
    (rig.wheels[0].children[0] as THREE.Mesh).geometry,
    (rig.wheels[1].children[0] as THREE.Mesh).geometry,
    'Wheel tire geometry should be shared across wheels',
  );
  assert.ok(uniqueGeos.size < meshCount, 'Expected shared BufferGeometry reuse across wheels');
});

test('lofted body hull, quad roof, and unified tire have outward-facing normals', () => {
  const rig = buildHeadlessRig();
  const body = rig.body.getObjectByName('body-main-shell') as THREE.Mesh;
  const roof = rig.cabin.getObjectByName('cabin-roof-panel') as THREE.Mesh;
  const tire = rig.wheels[1].getObjectByName('wheel-tire') as THREE.Mesh; // right wheel (+X out)
  assert.ok(body && roof && tire, 'Expected body, roof, and tire meshes');

  // Check body normals on +X flank, -X flank, +Y top deck, +Z nose, -Z tail
  const bp = body.geometry.attributes.position;
  const bn = body.geometry.attributes.normal;
  let plusX = 0, minusX = 0, plusY = 0, plusZ = 0, minusZ = 0;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
    const nx = bn.getX(i), ny = bn.getY(i), nz = bn.getZ(i);
    if (x > 1.0 && Math.abs(z) < 0.8 && y > 0.35 && y < 0.7 && nx > 0.5) plusX += 1;
    if (x < -1.0 && Math.abs(z) < 0.8 && y > 0.35 && y < 0.7 && nx < -0.5) minusX += 1;
    if (Math.abs(x) < 0.4 && z > 2.2 && z < 2.8 && y > 0.75 && ny > 0.5) plusY += 1;
    if (z > 3.0 && nz > 0.9) plusZ += 1;
    if (z < -3.0 && nz < -0.9) minusZ += 1;
  }
  assert.ok(plusX > 0 && minusX > 0, `Body flank normals wrong (+X=${plusX}, -X=${minusX})`);
  assert.ok(plusY > 0, `Body hood top normals wrong (+Y=${plusY})`);
  assert.ok(plusZ > 0 && minusZ > 0, `Body end-cap normals wrong (+Z=${plusZ}, -Z=${minusZ})`);

  // Verify painted flank shading above the rounded front wheel arch has zero nz ripple.
  // The arch ceiling lives on the dark underside mesh so the opening does not read as paint.
  let archFlankVerts = 0;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
    const nx = bn.getX(i), ny = bn.getY(i), nz = bn.getZ(i);
    if (x > 1.0 && z > 1.1 && z < 2.15 && y > 0.56 && y < 0.72) {
      archFlankVerts += 1;
      assert.ok(nx > 0.94, `Unexpected arch flank normal nx=${nx.toFixed(3)} at z=${z.toFixed(2)}, y=${y.toFixed(2)}`);
      assert.ok(Math.abs(nz) < 0.08, `Arch flank normal nz ripple=${nz.toFixed(3)} at z=${z.toFixed(2)}, y=${y.toFixed(2)}`);
      assert.ok(ny > -0.22 && ny < 0.22, `Arch flank normal ny=${ny.toFixed(3)} out of smooth range at z=${z.toFixed(2)}, y=${y.toFixed(2)}`);
    }
  }
  assert.ok(archFlankVerts > 20, `Expected sampled arch flank vertices, got ${archFlankVerts}`);

  const underside = rig.body.getObjectByName('body-underside') as THREE.Mesh;
  assert.ok(underside, 'Expected dark body-underside mesh');
  const up = underside.geometry.attributes.position;
  const un = underside.geometry.attributes.normal;
  let archCeilingVerts = 0;
  for (let i = 0; i < up.count; i++) {
    const x = up.getX(i), y = up.getY(i), z = up.getZ(i);
    if (x > 1.0 && z > 1.1 && z < 2.15 && y > 0.56 && y < 0.72 && un.getY(i) < -0.5 && Math.abs(un.getX(i)) < 0.2) {
      archCeilingVerts += 1;
    }
  }
  assert.ok(archCeilingVerts > 5, `Expected split-normal arch ceiling vertices, got ${archCeilingVerts}`);

  // Verify upper fender-to-hood shoulder bevel stays laser-straight over the wheel arch
  // (zero arch-induced vertical bulge and smooth progressive normal roll)
  const shoulderBevelBottomYs: number[] = [];
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
    const nx = bn.getX(i), ny = bn.getY(i), nz = bn.getZ(i);
    if (x > 1.0 && z >= 1.12 && z <= 2.2 && y >= 0.715 && y <= 0.82 && nx > 0.25) {
      assert.ok(
        Math.abs(nz) <= 0.05,
        `Shoulder bevel nz ripple=${nz.toFixed(3)} at z=${z.toFixed(2)}, y=${y.toFixed(3)}`,
      );
      if (ny > 0.12 && ny < 0.28) {
        shoulderBevelBottomYs.push(y);
      }
    }
  }
  assert.ok(shoulderBevelBottomYs.length >= 10, 'Expected shoulder bevel stations over wheel arch');
  const bevelMinY = Math.min(...shoulderBevelBottomYs);
  const bevelMaxY = Math.max(...shoulderBevelBottomYs);
  assert.ok(
    bevelMaxY - bevelMinY < 0.015,
    `Upper fender shoulder bulged over wheel arch (spread=${(bevelMaxY - bevelMinY).toFixed(4)}m)`,
  );

  // Check roof top dome faces +Y, bottom faces -Y, and bevel skirt faces radially outward
  const rp = roof.geometry.attributes.position;
  const rn = roof.geometry.attributes.normal;
  let roofUp = 0, roofDown = 0, skirtInward = 0;
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i);
    if (y > 0.08 && rn.getY(i) > 0.8) roofUp += 1;
    if (y < 0.005 && rn.getY(i) < -0.8) roofDown += 1;
    if (y > 0.02 && y < 0.08 && Math.hypot(x, z) > 0.5) {
      if (x * rn.getX(i) + z * rn.getZ(i) < -0.01) skirtInward += 1;
    }
  }
  assert.ok(roofUp > 10, `Expected outward +Y roof dome normals, got ${roofUp}`);
  assert.ok(roofDown > 10, `Expected outward -Y roof bottom normals, got ${roofDown}`);
  assert.equal(skirtInward, 0, `Found ${skirtInward} inward-facing roof skirt vertices`);

  // Check C-pillar split-normal end caps face outward (-X left, +X right)
  const cp = rig.cabin.getObjectByName('cabin-c-pillar-right') as THREE.Mesh;
  assert.ok(cp, 'Expected cabin-c-pillar-right');
  const cpPos = cp.geometry.attributes.position;
  const cpNorm = cp.geometry.attributes.normal;
  let capLeftOut = 0, capRightOut = 0;
  for (let i = 0; i < cpPos.count; i++) {
    if (cpPos.getX(i) < -0.07 && cpNorm.getX(i) < -0.95) capLeftOut += 1;
    if (cpPos.getX(i) > 0.07 && cpNorm.getX(i) > 0.95) capRightOut += 1;
  }
  assert.ok(capLeftOut >= 4, `Expected outward -X left cap normals on C-pillar, got ${capLeftOut}`);
  assert.ok(capRightOut >= 4, `Expected outward +X right cap normals on C-pillar, got ${capRightOut}`);

  // Check right wheel tire outer tread faces radially outward and outer sidewall faces +X
  const tp = tire.geometry.attributes.position;
  const tn = tire.geometry.attributes.normal;
  let treadOut = 0, sideOut = 0;
  for (let i = 0; i < tp.count; i++) {
    const r = Math.hypot(tp.getY(i), tp.getZ(i));
    if (r > 0.25 && Math.abs(tp.getX(i)) <= 0.07) {
      const dot = (tp.getY(i) * tn.getY(i) + tp.getZ(i) * tn.getZ(i)) / r;
      if (dot > 0.5) treadOut += 1;
    }
    if (tp.getX(i) > 0.08 && tn.getX(i) > 0.5) sideOut += 1;
  }
  assert.ok(treadOut > 10, `Expected outward radial tire tread normals, got ${treadOut}`);
  assert.ok(sideOut > 10, `Expected outward +X tire sidewall normals, got ${sideOut}`);
});

test('front and rear wheel arches lift the rocker so both wheels stay visible', () => {
  const d = LOWRIDER_DIMS;
  const frontArchY = bodyBottomYAtZ(d.frontArchZ);
  const rearArchY = bodyBottomYAtZ(d.rearArchZ);
  const rockerY = bodyBottomYAtZ(0);
  const wheelTopY = d.wheelRadius * 2;

  assert.ok(frontArchY > wheelTopY, `Front arch should clear the tire, got ${frontArchY}`);
  assert.ok(rearArchY > wheelTopY, `Rear arch should clear the tire, got ${rearArchY}`);
  assert.ok(Math.abs(rockerY - d.bodyBottomY) < 1e-6, `Mid-body rocker should stay at bodyBottomY, got ${rockerY}`);

  const rig = buildHeadlessRig();
  const body = rig.body.getObjectByName('body-main-shell') as THREE.Mesh;
  const bp = body.geometry.attributes.position;
  const idx = body.geometry.index!;

  let rearOuterMinY = Infinity;
  for (let i = 0; i < bp.count; i++) {
    if (bp.getX(i) > 0.95 && Math.abs(bp.getZ(i) - d.rearArchZ) < 0.08) {
      rearOuterMinY = Math.min(rearOuterMinY, bp.getY(i));
    }
  }
  assert.ok(
    rearOuterMinY > wheelTopY,
    `Rear outer arch lip should sit above the tire (y=${rearOuterMinY.toFixed(3)})`,
  );

  const trim = rig.body.getObjectByName('body-floral-trim-right') as THREE.Mesh;
  assert.ok(trim, 'Expected right floral trim');
  trim.geometry.computeBoundingBox();
  const trimBottomY = d.trimCenterY + (trim.geometry.boundingBox?.min.y ?? 0);
  const archTopY = d.frontArchHeight + 0.06;
  assert.ok(
    trimBottomY >= archTopY - 0.005,
    `Side floral trim should clear the wheel arches (trimBottom=${trimBottomY.toFixed(3)}, archTop=${archTopY.toFixed(3)})`,
  );

  let zeroArea = 0;
  for (let i = 0; i < idx.count; i += 3) {
    const ia = idx.getX(i), ib = idx.getX(i + 1), ic = idx.getX(i + 2);
    const abx = bp.getX(ib) - bp.getX(ia);
    const aby = bp.getY(ib) - bp.getY(ia);
    const abz = bp.getZ(ib) - bp.getZ(ia);
    const acx = bp.getX(ic) - bp.getX(ia);
    const acy = bp.getY(ic) - bp.getY(ia);
    const acz = bp.getZ(ic) - bp.getZ(ia);
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    if (Math.hypot(nx, ny, nz) < 1e-10) zeroArea += 1;
  }
  assert.equal(zeroArea, 0, `Body hull still has ${zeroArea} zero-area triangle(s)`);

  const bn = body.geometry.attributes.normal;
  let flipped = 0;
  for (let i = 0; i < idx.count; i += 3) {
    const ia = idx.getX(i), ib = idx.getX(i + 1), ic = idx.getX(i + 2);
    const abx = bp.getX(ib) - bp.getX(ia);
    const aby = bp.getY(ib) - bp.getY(ia);
    const abz = bp.getZ(ib) - bp.getZ(ia);
    const acx = bp.getX(ic) - bp.getX(ia);
    const acy = bp.getY(ic) - bp.getY(ia);
    const acz = bp.getZ(ic) - bp.getZ(ia);
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    const avgNx = (bn.getX(ia) + bn.getX(ib) + bn.getX(ic)) / 3;
    const avgNy = (bn.getY(ia) + bn.getY(ib) + bn.getY(ic)) / 3;
    const avgNz = (bn.getZ(ia) + bn.getZ(ib) + bn.getZ(ic)) / 3;
    if (Math.hypot(nx, ny, nz) > 1e-8 && nx * avgNx + ny * avgNy + nz * avgNz < 0) flipped += 1;
  }
  assert.equal(flipped, 0, `Body hull has ${flipped} triangle(s) wound against their normals`);

  let mergedZero = 0;
  rig.body.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.geometry.index) return;
    const pos = obj.geometry.attributes.position;
    const idx = obj.geometry.index;
    for (let i = 0; i < idx.count; i += 3) {
      const ia = idx.getX(i), ib = idx.getX(i + 1), ic = idx.getX(i + 2);
      const abx = pos.getX(ib) - pos.getX(ia);
      const aby = pos.getY(ib) - pos.getY(ia);
      const abz = pos.getZ(ib) - pos.getZ(ia);
      const acx = pos.getX(ic) - pos.getX(ia);
      const acy = pos.getY(ic) - pos.getY(ia);
      const acz = pos.getZ(ic) - pos.getZ(ia);
      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;
      if (Math.hypot(nx, ny, nz) < 1e-10) mergedZero += 1;
    }
  });
  assert.equal(mergedZero, 0, `Body meshes still have ${mergedZero} zero-area triangle(s)`);
});

test('C-pillar floral UVs vary across rear-facing wrap faces', () => {
  const rig = buildHeadlessRig();
  const pillar = rig.cabin.getObjectByName('cabin-c-pillar-right') as THREE.Mesh;
  assert.ok(pillar, 'Expected cabin-c-pillar-right');
  const pos = pillar.geometry.attributes.position;
  const uv = pillar.geometry.attributes.uv;
  const nrm = pillar.geometry.attributes.normal;

  let rearFaceUvSpan = 0;
  let minU = Infinity, maxU = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    if (nrm.getZ(i) < -0.7) {
      minU = Math.min(minU, uv.getX(i));
      maxU = Math.max(maxU, uv.getX(i));
      rearFaceUvSpan += 1;
    }
  }
  assert.ok(rearFaceUvSpan >= 4, `Expected rear-facing C-pillar verts, got ${rearFaceUvSpan}`);
  assert.ok(
    maxU - minU > 0.04,
    `Rear C-pillar UVs should span the pillar thickness, got span=${(maxU - minU).toFixed(4)}`,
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

test('chrome moldings cover the floral trim edges so body paint cannot dash through', () => {
  const rig = buildHeadlessRig();
  const d = LOWRIDER_DIMS;
  const trim = rig.body.getObjectByName('body-floral-trim-right') as THREE.Mesh;
  assert.ok(trim, 'Expected right floral trim');
  rig.root.updateMatrixWorld(true);
  const trimBox = new THREE.Box3().setFromObject(trim);

  let chrome: THREE.Mesh | undefined;
  rig.body.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material === trim.material) return;
    if (obj instanceof THREE.Mesh && (obj.material as THREE.Material).type === 'MeshStandardMaterial') {
      const box = new THREE.Box3().setFromObject(obj);
      if (box.max.x > trimBox.max.x && box.min.y < d.trimCenterY && box.max.y > d.trimCenterY) {
        chrome = obj;
      }
    }
  });
  assert.ok(chrome, 'Expected a merged chrome molding outside the floral trim');
  const railMesh = chrome as THREE.Mesh;

  const pos = railMesh.geometry.attributes.position;
  const upperY = d.trimCenterY + d.trimHeight / 2;
  const lowerY = d.trimCenterY - d.trimHeight / 2;
  const world = new THREE.Vector3();
  let upperAbove = 0;
  let upperBelow = 0;
  let lowerAbove = 0;
  let lowerBelow = 0;
  for (let i = 0; i < pos.count; i++) {
    world.fromBufferAttribute(pos, i).applyMatrix4(railMesh.matrixWorld);
    // The flank bulge peaks mid-trim, so compare against the trim edge rather than the box max.
    if (world.x < 1.1) continue;
    if (world.z < d.trimRearZ || world.z > d.trimFrontZ) continue;
    if (world.y > upperY && world.y < upperY + 0.02) upperAbove += 1;
    if (world.y < upperY && world.y > upperY - 0.02) upperBelow += 1;
    if (world.y > lowerY && world.y < lowerY + 0.02) lowerAbove += 1;
    if (world.y < lowerY && world.y > lowerY - 0.02) lowerBelow += 1;
  }
  assert.ok(upperAbove > 10 && upperBelow > 10, `Upper trim rail should straddle the floral edge, got ${upperAbove}/${upperBelow}`);
  assert.ok(lowerAbove > 10 && lowerBelow > 10, `Lower trim rail should straddle the floral edge, got ${lowerAbove}/${lowerBelow}`);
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
