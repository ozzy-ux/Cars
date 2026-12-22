import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOWRIDER_DIMS } from '../dimensions';
import { buildQuadGridCap, normalizeForMerge } from '../geometryUtils';
import type { LowriderMaterialSet } from '../materials';

export interface SharedWheelGeometries {
  tire: THREE.BufferGeometry;
  whitewall: THREE.BufferGeometry;
  chrome: THREE.BufferGeometry;
  spoke: THREE.BufferGeometry;
  dispose: () => void;
}

/**
 * Builds one shared set of optimized, pole-free wheel geometries reused across
 * all four wheels so GPU buffers are uploaded once instead of four times.
 */
export function createSharedWheelGeometries(): SharedWheelGeometries {
  const r = LOWRIDER_DIMS.wheelRadius;
  const w = LOWRIDER_DIMS.wheelWidth;

  // 1. Unified LatheGeometry tire (combines tread + curved sidewalls, removes buried TorusGeometry)
  const tireProfile = [
    new THREE.Vector2(r * 0.56, -w * 0.36),
    new THREE.Vector2(r * 0.62, -w * 0.45),
    new THREE.Vector2(r * 0.85, -w * 0.48),
    new THREE.Vector2(r * 0.96, -w * 0.44),
    new THREE.Vector2(r * 1.0, -w * 0.31),
    new THREE.Vector2(r * 1.0, w * 0.31),
    new THREE.Vector2(r * 0.96, w * 0.44),
    new THREE.Vector2(r * 0.87, w * 0.5),
    new THREE.Vector2(r * 0.77, w * 0.495),
    new THREE.Vector2(r * 0.62, w * 0.48),
    new THREE.Vector2(r * 0.56, w * 0.41),
  ];
  const tire = new THREE.LatheGeometry(tireProfile, 24);
  tire.rotateZ(-Math.PI / 2);
  tire.computeVertexNormals();

  // 2. Crisp whitewall stripe ring (pure quads, zero center pole) sitting flush at outer sidewall
  const whitewall = new THREE.RingGeometry(r * 0.62, r * 0.78, 24);
  whitewall.rotateY(Math.PI / 2);
  whitewall.translate(w * 0.502, 0, 0);

  // 3. Merged deep-dish chrome rim barrel + pole-free knock-off hub cap (1 draw call)
  const dishProfile = [
    new THREE.Vector2(r * 0.62, w * 0.47),
    new THREE.Vector2(r * 0.625, w * 0.535),
    new THREE.Vector2(r * 0.595, w * 0.552),
    new THREE.Vector2(r * 0.568, w * 0.535),
    new THREE.Vector2(r * 0.548, w * 0.415),
    new THREE.Vector2(r * 0.52, w * 0.395),
  ];
  const dishGeo = new THREE.LatheGeometry(dishProfile, 24);
  dishGeo.rotateZ(-Math.PI / 2);
  dishGeo.computeVertexNormals();

  const hubProfile = [
    new THREE.Vector2(r * 0.18, w * 0.42),
    new THREE.Vector2(r * 0.145, w * 0.53),
    new THREE.Vector2(r * 0.095, w * 0.66),
    new THREE.Vector2(r * 0.06, w * 0.69),
  ];
  const hubBarrel = new THREE.LatheGeometry(hubProfile, 12);
  hubBarrel.rotateZ(-Math.PI / 2);
  hubBarrel.computeVertexNormals();

  const hubCap = buildQuadGridCap(r * 0.06, 2, r * 0.025);
  hubCap.rotateY(Math.PI / 2);
  hubCap.translate(w * 0.69, 0, 0);

  const normalizedChrome = [
    normalizeForMerge(dishGeo),
    normalizeForMerge(hubBarrel),
    normalizeForMerge(hubCap),
  ];
  const chrome = mergeGeometries(normalizedChrome, false)!;
  chrome.computeBoundingBox();
  chrome.computeBoundingSphere();

  dishGeo.dispose();
  hubBarrel.dispose();
  hubCap.dispose();
  normalizedChrome.forEach((g) => g.dispose());

  // 4. Pole-free quad-grid wire-spoke disc (max valence = 4, replaces CircleGeometry valence-29 pole!)
  const spoke = buildQuadGridCap(r * 0.565, 6, 0);
  spoke.rotateY(Math.PI / 2);
  spoke.translate(w * 0.425, 0, 0);

  return {
    tire,
    whitewall,
    chrome,
    spoke,
    dispose: () => {
      tire.dispose();
      whitewall.dispose();
      chrome.dispose();
      spoke.dispose();
    },
  };
}

/**
 * Builds a single tiny deep-dish lowrider wire-spoke wheel with whitewall tire.
 * Oriented so outer face points along +X (mirror/rotate 180 deg for left side).
 * Reuses shared geometries when provided.
 */
export function buildWheel(
  mats: LowriderMaterialSet,
  isRightSide: boolean,
  sharedGeos?: SharedWheelGeometries,
): THREE.Group {
  const wheel = new THREE.Group();
  const geos = sharedGeos ?? createSharedWheelGeometries();

  const tire = new THREE.Mesh(geos.tire, mats.tire);
  tire.name = 'wheel-tire';
  tire.castShadow = true;
  tire.receiveShadow = true;

  const whitewall = new THREE.Mesh(geos.whitewall, mats.whitewall);
  whitewall.name = 'wheel-whitewall';

  const chrome = new THREE.Mesh(geos.chrome, mats.chrome);
  chrome.name = 'wheel-rim-chrome';

  const spoke = new THREE.Mesh(geos.spoke, mats.spokeDisc);
  spoke.name = 'wheel-spoke-disc';

  wheel.add(tire, whitewall, chrome, spoke);

  if (!isRightSide) {
    wheel.rotation.y = Math.PI;
  }

  return wheel;
}
