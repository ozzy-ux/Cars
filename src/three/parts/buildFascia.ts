import * as THREE from 'three';
import { LOWRIDER_DIMS } from '../dimensions';
import type { LowriderMaterialSet } from '../materials';

/**
 * Builds a classic 1964 Impala wrap-around sculpted chrome bumper blade
 * by lofting a contoured multi-ridge cross-section along a swept horizontal arc.
 */
function createSculptedBumper(
  width: number,
  height: number,
  depth: number,
  isFront: boolean,
  mat: THREE.Material,
): THREE.Mesh {
  const halfW = width / 2;
  const hh = height / 2;
  const dirZ = isFront ? 1 : -1;

  // Classic contoured blade profile [localYNormalized (-1..1), outwardZ (0 = rear lip, depth = front peak)]
  const profile: [number, number][] = [
    [-1.0, -depth * 0.42], // bottom tuck under
    [-0.92, depth * 0.12], // lower lip curve
    [-0.58, depth * 0.36], // lower chin face
    [-0.32, depth * 0.28], // subtle recessed channel bottom
    [0.05, depth * 0.28],  // recessed channel top
    [0.36, depth * 0.48],  // upper sharp classic Impala ridge
    [0.74, depth * 0.38],  // upper rolled shoulder
    [0.98, depth * 0.08],  // upper rear shelf edge
    [1.0, -depth * 0.42],  // inner top tuck
    [-1.0, -depth * 0.42], // close loop to bottom tuck
  ];

  const xSegs = 36;
  const pCount = profile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ix = 0; ix <= xSegs; ix++) {
    const u = ix / xSegs;
    const t = u * 2 - 1; // -1 .. +1
    const absT = Math.abs(t);
    const x = t * halfW;

    // Gentle center forward prow + classic swept wrap-around corners curving back toward fenders
    const prow = (1 - Math.pow(absT, 1.5)) * (isFront ? 0.032 : 0.018);
    const wrapBack = Math.pow(absT, 2.35) * 0.15;
    const cornerTaperY = 1 - Math.pow(absT, 3.2) * 0.08;
    const zOffset = (prow - wrapBack) * dirZ;

    for (let ip = 0; ip < pCount; ip++) {
      const [ny, pz] = profile[ip];
      const y = ny * hh * cornerTaperY;
      const z = zOffset + pz * dirZ;
      positions.push(x, y, z);
      uvs.push(u, ip / (pCount - 1));
    }
  }

  for (let ix = 0; ix < xSegs; ix++) {
    for (let ip = 0; ip < pCount - 1; ip++) {
      const a = ix * pCount + ip;
      const b = (ix + 1) * pCount + ip;
      const c = (ix + 1) * pCount + (ip + 1);
      const d = ix * pCount + (ip + 1);
      if (isFront) {
        indices.push(a, b, c, a, c, d);
      } else {
        indices.push(a, c, b, a, d, c);
      }
    }
  }

  // Close left & right bumper end caps with unshared (split-normal) pole-free quad strips
  // so flat ±X cap normals never bleed onto the curved chrome bumper blade.
  const addEndCap = (ringStart: number, xVal: number, isLeftCap: boolean) => {
    // Extract the 9 unique perimeter points [0..8] for this end ring
    const getYZ = (ip: number): [number, number] => [
      positions[(ringStart + ip) * 3 + 1],
      positions[(ringStart + ip) * 3 + 2],
    ];
    const [yBot, zBack] = getYZ(0);
    const [yTop] = getYZ(8);
    // Ascending front/top stations [1..7]
    const frontStations: [number, number][] = [];
    for (let ip = 1; ip <= 7; ip++) {
      frontStations.push(getYZ(ip));
    }

    // Build matched back/front station columns so the cap forms clean quads (max valence <= 5, zero center pole)
    const backCol: number[] = [];
    const frontCol: number[] = [];

    const pushCapVert = (y: number, z: number): number => {
      const idx = positions.length / 3;
      positions.push(xVal, y, z);
      uvs.push((z / depth) * 0.5 + 0.5, y / (hh * 2) + 0.5);
      return idx;
    };

    // Row 0: bottom tuck back + bottom lip front
    backCol.push(pushCapVert(yBot, zBack));
    frontCol.push(pushCapVert(frontStations[0][0], frontStations[0][1]));

    // Intermediate rows: matching Y along back edge paired with sculpted front profile stations
    for (let i = 1; i < frontStations.length - 1; i++) {
      const [fy, fz] = frontStations[i];
      backCol.push(pushCapVert(fy, zBack));
      frontCol.push(pushCapVert(fy, fz));
    }

    // Top row: top tuck back + upper shelf front
    const lastFront = frontStations[frontStations.length - 1];
    backCol.push(pushCapVert(yTop, zBack));
    frontCol.push(pushCapVert(lastFront[0], lastFront[1]));

    // Outward normal is -X on left cap, +X on right cap
    const targetNx = isLeftCap ? -1 : 1;
    const emitTri = (i0: number, i1: number, i2: number) => {
      const ay = positions[i1 * 3 + 1] - positions[i0 * 3 + 1];
      const az = positions[i1 * 3 + 2] - positions[i0 * 3 + 2];
      const by = positions[i2 * 3 + 1] - positions[i0 * 3 + 1];
      const bz = positions[i2 * 3 + 2] - positions[i0 * 3 + 2];
      // X component of (v1 - v0) x (v2 - v0)
      const crossX = ay * bz - az * by;
      if (crossX * targetNx >= 0) {
        indices.push(i0, i1, i2);
      } else {
        indices.push(i0, i2, i1);
      }
    };

    for (let r = 0; r < backCol.length - 1; r++) {
      const b0 = backCol[r];
      const b1 = backCol[r + 1];
      const f0 = frontCol[r];
      const f1 = frontCol[r + 1];
      emitTri(b0, f0, f1);
      emitTri(b0, f1, b1);
    }
  };

  addEndCap(0, -halfW, true);
  addEndCap(xSegs * pCount, halfW, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds a hollow rolled chrome ring bezel around a headlight or taillight lens.
 */
function createHollowLightBezel(outerR: number, innerR: number, depth: number, mat: THREE.Material): THREE.Mesh {
  const profile = [
    new THREE.Vector2(innerR, -depth * 0.45),
    new THREE.Vector2(outerR, -depth * 0.45),
    new THREE.Vector2(outerR, depth * 0.35),
    new THREE.Vector2((outerR + innerR) * 0.5, depth * 0.52),
    new THREE.Vector2(innerR, depth * 0.36),
    new THREE.Vector2(innerR, -depth * 0.45),
  ];
  const geo = new THREE.LatheGeometry(profile, 28);
  geo.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Builds a subtly domed circular light lens facing +Z.
 */
function createDomedLens(radius: number, mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.46);
  geo.rotateX(Math.PI / 2);
  geo.scale(1, 1, 0.34);
  // Planar front projection keeps vertical headlight fluting straight and concentric rings centered
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / (radius * 2) + 0.5, pos.getY(i) / (radius * 2) + 0.5);
  }
  uv.needsUpdate = true;
  return new THREE.Mesh(geo, mat);
}

/**
 * Builds a 4-sided hollow rectangular chrome surround frame around the grille or rear fascia.
 */
function createHollowFrame(
  width: number,
  height: number,
  barThickness: number,
  depth: number,
  mat: THREE.Material,
): THREE.Group {
  const frame = new THREE.Group();
  const topBotGeo = new THREE.BoxGeometry(width + barThickness, barThickness, depth);
  const sideGeo = new THREE.BoxGeometry(barThickness, height, depth);

  const topBar = new THREE.Mesh(topBotGeo, mat);
  topBar.position.y = height / 2;
  const botBar = new THREE.Mesh(topBotGeo, mat);
  botBar.position.y = -height / 2;
  const leftBar = new THREE.Mesh(sideGeo, mat);
  leftBar.position.x = -width / 2;
  const rightBar = new THREE.Mesh(sideGeo, mat);
  rightBar.position.x = width / 2;

  frame.add(topBar, botBar, leftBar, rightBar);
  return frame;
}

/**
 * Builds sculpted front fascia (wrap-around blade bumper, bumperettes, hollow recessed grille bezel,
 * quad domed headlights, amber signals, plate) and rear fascia (wrap-around bumper, floral band,
 * triple recessed taillights, plate, chrome ribs, and dual exhaust).
 */
export function buildFascia(mats: LowriderMaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'fascia-front-rear';
  const d = LOWRIDER_DIMS;

  const plateGeo = new THREE.BoxGeometry(0.38, 0.2, 0.04);

  // --- FRONT (+Z) ---
  const frontGroup = new THREE.Group();
  frontGroup.name = 'fascia-front';

  const frontBumper = createSculptedBumper(
    d.bumperWidth + 0.04,
    d.bumperHeight,
    d.bumperDepth,
    true,
    mats.chrome,
  );
  frontBumper.name = 'bumper-front-sculpted';
  frontBumper.position.set(0, 0.37, d.frontZ + 0.075);
  frontGroup.add(frontBumper);

  // Classic vertical chrome bumperette guards flanking front license plate
  const bumperetteGeo = new THREE.BoxGeometry(0.055, d.bumperHeight * 0.92, 0.075);
  for (const side of [-1, 1] as const) {
    const guard = new THREE.Mesh(bumperetteGeo, mats.chrome);
    guard.position.set(side * 0.27, 0.365, d.frontZ + 0.175);
    frontGroup.add(guard);
  }

  // Amber turn signal lenses tucked inside outer swept front bumper channel
  const sigGeo = new THREE.BoxGeometry(0.24, 0.068, 0.048);
  for (const side of [-1, 1] as const) {
    const sig = new THREE.Mesh(sigGeo, mats.amberSignal);
    sig.position.set(side * 0.78, 0.365, d.frontZ + 0.115);
    sig.rotation.y = side * -0.14;
    frontGroup.add(sig);
  }

  // Front pink/gold license plate sitting proud in center bumper recess
  const frontPlate = new THREE.Mesh(plateGeo, mats.licensePlate);
  frontPlate.position.set(0, 0.36, d.frontZ + 0.21);
  frontGroup.add(frontPlate);

  // Dark recessed backing plate inside the front headlight & grille cavity
  const frontBacking = new THREE.Mesh(
    new THREE.PlaneGeometry(1.94, 0.25),
    mats.underbody,
  );
  frontBacking.position.set(0, 0.62, d.frontZ + 0.004);
  frontGroup.add(frontBacking);

  // Hollow rectangular chrome grille surround frame (replaces flat solid slab)
  const frontSurround = createHollowFrame(1.96, 0.26, 0.032, 0.085, mats.chrome);
  frontSurround.position.set(0, 0.62, d.frontZ + 0.015);
  frontGroup.add(frontSurround);

  // Procedural eggcrate grille core centered inside the cavity
  const grilleCore = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 0.22),
    mats.grille,
  );
  grilleCore.position.set(0, 0.62, d.frontZ + 0.022);
  frontGroup.add(grilleCore);

  // Small horizontal chrome eyebrow trim bar above grille center
  const grilleBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.022, 0.032),
    mats.chrome,
  );
  grilleBar.position.set(0, 0.758, d.frontZ + 0.055);
  frontGroup.add(grilleBar);

  // Quad round headlights with hollow rolled chrome rings & domed vintage lenses
  for (const side of [-1, 1] as const) {
    for (const offset of [0.64, 0.855]) {
      const bezel = createHollowLightBezel(
        d.headlightRadius + 0.018,
        d.headlightRadius - 0.004,
        0.075,
        mats.chrome,
      );
      bezel.position.set(side * offset, 0.62, d.frontZ + 0.032);
      frontGroup.add(bezel);

      const lens = createDomedLens(d.headlightRadius - 0.002, mats.headlightLens);
      lens.position.set(side * offset, 0.62, d.frontZ + 0.028);
      frontGroup.add(lens);
    }
  }

  group.add(frontGroup);

  // --- REAR (-Z) ---
  const rearGroup = new THREE.Group();
  rearGroup.name = 'fascia-rear';

  const rearBumper = createSculptedBumper(
    d.bumperWidth + 0.04,
    d.bumperHeight,
    d.bumperDepth,
    false,
    mats.chrome,
  );
  rearBumper.name = 'bumper-rear-sculpted';
  rearBumper.position.set(0, 0.36, d.rearZ - 0.075);
  rearGroup.add(rearBumper);

  // Rear license plate centered in bumper recess
  const rearPlate = new THREE.Mesh(plateGeo, mats.licensePlate);
  rearPlate.position.set(0, 0.355, d.rearZ - 0.195);
  rearPlate.rotation.y = Math.PI;
  rearGroup.add(rearPlate);

  // Subtle horizontal chrome rib bars & small reverse/bolt bosses flush in rear bumper channel
  const rearRibGeo = new THREE.BoxGeometry(0.42, 0.02, 0.025);
  const rearBossGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.035, 12);
  rearBossGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1] as const) {
    const ribTop = new THREE.Mesh(rearRibGeo, mats.chrome);
    ribTop.position.set(side * 0.48, 0.382, d.rearZ - 0.135);
    ribTop.rotation.y = side * -0.08;
    const ribBot = new THREE.Mesh(rearRibGeo, mats.chrome);
    ribBot.position.set(side * 0.48, 0.328, d.rearZ - 0.135);
    ribBot.rotation.y = side * -0.08;
    const boss = new THREE.Mesh(rearBossGeo, mats.chrome);
    boss.position.set(side * 0.78, 0.36, d.rearZ - 0.095);
    boss.rotation.y = side * -0.14;
    rearGroup.add(ribTop, ribBot, boss);
  }

  // Rear floral fascia panel with aspect-matched 4:1 horizontal UVs
  const rearBandW = 1.94;
  const rearBandH = 0.22;
  const rearBandGeo = new THREE.PlaneGeometry(rearBandW, rearBandH);
  const rearRepeatU = rearBandW / (rearBandH * 4);
  const rearUv = rearBandGeo.attributes.uv;
  for (let i = 0; i < rearUv.count; i++) {
    rearUv.setX(i, rearUv.getX(i) * rearRepeatU);
  }
  const rearFloralBand = new THREE.Mesh(rearBandGeo, mats.trimZone);
  rearFloralBand.position.set(0, 0.6, d.rearZ - 0.008);
  rearFloralBand.rotation.y = Math.PI;
  rearGroup.add(rearFloralBand);

  // Crisp chrome molding framing top & bottom of rear floral panel
  const rearFrame = createHollowFrame(1.98, 0.24, 0.026, 0.04, mats.chrome);
  rearFrame.position.set(0, 0.6, d.rearZ - 0.01);
  rearGroup.add(rearFrame);

  // Triple round classic 1964 Impala taillights on each side (hollow bezels + domed ruby lenses)
  for (const side of [-1, 1] as const) {
    for (const offset of [0.44, 0.66, 0.88]) {
      const bezel = createHollowLightBezel(
        d.taillightRadius + 0.02,
        d.taillightRadius - 0.004,
        0.068,
        mats.chrome,
      );
      bezel.position.set(side * offset, 0.59, d.rearZ - 0.022);
      bezel.rotation.y = Math.PI;
      rearGroup.add(bezel);

      const lens = createDomedLens(d.taillightRadius - 0.002, mats.taillightLens);
      lens.position.set(side * offset, 0.59, d.rearZ - 0.018);
      lens.rotation.y = Math.PI;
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
