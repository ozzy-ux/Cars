import * as THREE from 'three';
import { LOWRIDER_DIMS } from '../dimensions';
import type { LowriderMaterialSet } from '../materials';

function createTrapezoidBox(
  bottomW: number,
  bottomD: number,
  topW: number,
  topD: number,
  height: number,
  topFrontOffsetZ: number,
  topRearOffsetZ: number,
): THREE.BufferGeometry {
  // Base rests at y = 0, top sits at y = height
  const bw = bottomW / 2;
  const tw = topW / 2;
  const bF = bottomD / 2;
  const bR = -bottomD / 2;
  const tF = topFrontOffsetZ;
  const tR = topRearOffsetZ;

  // Build vertices for an exact trapezoidal frustum (front +Z, rear -Z)
  const positions = new Float32Array([
    // Front face (+Z)
    -bw, 0, bF, bw, 0, bF, tw, height, tF,
    -bw, 0, bF, tw, height, tF, -tw, height, tF,
    // Back face (-Z)
    bw, 0, bR, -bw, 0, bR, -tw, height, tR,
    bw, 0, bR, -tw, height, tR, tw, height, tR,
    // Top face (+Y)
    -tw, height, tF, tw, height, tF, tw, height, tR,
    -tw, height, tF, tw, height, tR, -tw, height, tR,
    // Bottom face (-Y)
    -bw, 0, bR, bw, 0, bR, bw, 0, bF,
    -bw, 0, bR, bw, 0, bF, -bw, 0, bF,
    // Right face (+X)
    bw, 0, bF, bw, 0, bR, tw, height, tR,
    bw, 0, bF, tw, height, tR, tw, height, tF,
    // Left face (-X)
    -bw, 0, bR, -bw, 0, bF, -tw, height, tF,
    -bw, 0, bR, -tw, height, tF, -tw, height, tR,
  ]);

  const uvs = new Float32Array([
    // Front
    0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1,
    // Back
    0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1,
    // Top
    0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1,
    // Bottom
    0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1,
    // Right
    0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1,
    // Left
    0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1,
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function createStrut(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, 10);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

/**
 * Projects UVs in real-world meters based on each triangle's dominant normal axis
 * so seamless floral textures render at identical scale across BoxGeometry and ExtrudeGeometry.
 */
function applyTriplanarUVs(geo: THREE.BufferGeometry, tilesPerMeter: number): void {
  const pos = geo.attributes.position;
  let norm = geo.attributes.normal;
  if (!norm) {
    geo.computeVertexNormals();
    norm = geo.attributes.normal;
  }
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    let u: number;
    let v: number;
    if (ny >= nx && ny >= nz) {
      u = x * tilesPerMeter;
      v = z * tilesPerMeter;
    } else if (nx >= nz) {
      u = z * tilesPerMeter;
      v = y * tilesPerMeter;
    } else {
      u = x * tilesPerMeter;
      v = y * tilesPerMeter;
    }
    uv[i * 2] = u;
    uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/**
 * Builds the iconic oversized trapezoidal greenhouse cabin:
 * opaque lilac reflective glass (NO interior geometry needed),
 * thin chrome A/B pillars, thick slanted floral C-pillar shell, and rounded roof cap.
 */
export function buildCabin(mats: LowriderMaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cabin-greenhouse';
  const d = LOWRIDER_DIMS;

  const baseDepth = d.cabinBaseFrontZ - d.cabinBaseRearZ;
  const baseMidZ = (d.cabinBaseFrontZ + d.cabinBaseRearZ) / 2;
  const topFrontRel = d.cabinTopFrontZ - baseMidZ;
  const topRearRel = d.cabinTopRearZ - baseMidZ;

  // Pivot placed cleanly at beltline so scaling cabinHeightScale stretches upward naturally!
  group.position.set(0, d.beltY, baseMidZ);

  // Opaque reflective tinted glass core (hides interior completely!)
  const glassGeo = createTrapezoidBox(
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

  // Thick floral-patterned C-pillar wrap shell framing outer rear sides
  const cTopF = topRearRel + 0.28;
  const cBaseF = -baseDepth / 2 + 0.48;
  const cPillarW = d.cabinBaseWidth;
  const cPillarTopW = d.cabinTopWidth;

  for (const side of [-1, 1] as const) {
    const xBot = side * (cPillarW / 2 - 0.01);
    const xTop = side * (cPillarTopW / 2 - 0.01);
    const pillarShape = new THREE.Shape();
    pillarShape.moveTo(-baseDepth / 2 - 0.02, 0);
    pillarShape.lineTo(cBaseF, 0);
    pillarShape.lineTo(cTopF, d.cabinHeight);
    pillarShape.lineTo(topRearRel - 0.02, d.cabinHeight);
    pillarShape.closePath();

    const pGeo = new THREE.ExtrudeGeometry(pillarShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    pGeo.translate(0, 0, -0.07);
    pGeo.rotateY(-Math.PI / 2);
    applyTriplanarUVs(pGeo, 0.85);

    const pillar = new THREE.Mesh(pGeo, mats.roofFloralZone);
    pillar.name = side === 1 ? 'cabin-c-pillar-right' : 'cabin-c-pillar-left';
    const tiltZ = Math.atan2(xBot - xTop, d.cabinHeight);
    pillar.position.set(xBot, 0, 0);
    pillar.rotation.z = tiltZ;
    pillar.castShadow = true;
    group.add(pillar);
  }

  // Softly crowned rounded floral roof panel cap sitting flush at top of greenhouse
  const roofDepth = d.cabinTopFrontZ - d.cabinTopRearZ + 0.06;
  const roofW = d.cabinTopWidth + 0.04;
  const rw = roofW / 2;
  const rd = roofDepth / 2;
  const cornerR = 0.11;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-rw + cornerR, -rd);
  roofShape.lineTo(rw - cornerR, -rd);
  roofShape.quadraticCurveTo(rw, -rd, rw, -rd + cornerR);
  roofShape.lineTo(rw, rd - cornerR);
  roofShape.quadraticCurveTo(rw, rd, rw - cornerR, rd);
  roofShape.lineTo(-rw + cornerR, rd);
  roofShape.quadraticCurveTo(-rw, rd, -rw, rd - cornerR);
  roofShape.lineTo(-rw, -rd + cornerR);
  roofShape.quadraticCurveTo(-rw, -rd, -rw + cornerR, -rd);

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: d.roofCapHeight * 0.65,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.04,
    bevelSegments: 4,
    curveSegments: 10,
  });
  // Lay roof flat in XZ with bottom facing beltline (+Y up)
  roofGeo.rotateX(Math.PI / 2);
  // Subtle dome crown lifting center of roof slightly higher than edges
  const rPos = roofGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const rx = rPos.getX(i);
    const ry = rPos.getY(i);
    const rz = rPos.getZ(i);
    const nx = rx / (rw + 0.04);
    const nz = rz / (rd + 0.04);
    const dome = Math.max(0, 1 - nx * nx * 0.72 - nz * nz * 0.72) * 0.03;
    rPos.setY(i, ry + (ry > -d.roofCapHeight * 0.35 ? dome : 0));
  }
  rPos.needsUpdate = true;
  roofGeo.computeVertexNormals();
  applyTriplanarUVs(roofGeo, 0.85);

  const roofMesh = new THREE.Mesh(roofGeo, mats.roofFloralZone);
  roofMesh.name = 'cabin-roof-panel';
  roofMesh.position.set(0, d.cabinHeight + d.roofCapHeight * 0.65, (topFrontRel + topRearRel) / 2);
  roofMesh.castShadow = true;
  group.add(roofMesh);

  // Floral rear eyebrow framing the top of the back glass (matches Rear 3/4 reference)
  const rearHeaderGeo = new THREE.BoxGeometry(d.cabinTopWidth + 0.08, 0.14, 0.08);
  applyTriplanarUVs(rearHeaderGeo, 0.85);
  const rearHeader = new THREE.Mesh(rearHeaderGeo, mats.roofFloralZone);
  rearHeader.position.set(0, d.cabinHeight - 0.04, topRearRel - 0.03);
  group.add(rearHeader);

  // Subtle chrome windshield header & lower beltline molding frame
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

  return group;
}
