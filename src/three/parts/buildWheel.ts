import * as THREE from 'three';
import { LOWRIDER_DIMS } from '../dimensions';
import type { LowriderMaterialSet } from '../materials';

/**
 * Builds a single tiny deep-dish lowrider wire-spoke wheel with whitewall tire.
 * Oriented so outer face points along +X (mirror/rotate 180 deg for left side).
 */
export function buildWheel(mats: LowriderMaterialSet, isRightSide: boolean): THREE.Group {
  const wheel = new THREE.Group();
  const r = LOWRIDER_DIMS.wheelRadius;
  const w = LOWRIDER_DIMS.wheelWidth;

  // Dark matte tire barrel
  const tireGeo = new THREE.CylinderGeometry(r, r, w, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, mats.tire);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  // Subtle rounded sidewall lip torus
  const rimTorusGeo = new THREE.TorusGeometry(r * 0.85, r * 0.12, 12, 28);
  rimTorusGeo.rotateY(Math.PI / 2);
  const outerLip = new THREE.Mesh(rimTorusGeo, mats.tire);
  outerLip.position.x = w * 0.44;
  wheel.add(outerLip);

  // Iconic crisp whitewall stripe ring
  const whitewallGeo = new THREE.RingGeometry(r * 0.62, r * 0.78, 28);
  whitewallGeo.rotateY(Math.PI / 2);
  const whitewall = new THREE.Mesh(whitewallGeo, mats.whitewall);
  whitewall.position.x = w * 0.51;
  wheel.add(whitewall);

  // Deep-dish chrome outer barrel ring
  const dishGeo = new THREE.CylinderGeometry(r * 0.58, r * 0.58, w * 0.4, 24, 1, true);
  dishGeo.rotateZ(Math.PI / 2);
  const dish = new THREE.Mesh(dishGeo, mats.chrome);
  dish.position.x = w * 0.32;
  wheel.add(dish);

  // Procedural wire-spoke disc positioned clearly inside outer rim lip
  const spokeGeo = new THREE.CircleGeometry(r * 0.59, 28);
  spokeGeo.rotateY(Math.PI / 2);
  const spoke = new THREE.Mesh(spokeGeo, mats.spokeDisc);
  spoke.position.x = w * 0.475;
  wheel.add(spoke);

  // Center chrome knock-off cap cone
  const hubGeo = new THREE.CylinderGeometry(r * 0.11, r * 0.18, 0.08, 16);
  hubGeo.rotateZ(-Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, mats.chrome);
  hub.position.x = w * 0.52;
  wheel.add(hub);

  if (!isRightSide) {
    wheel.rotation.y = Math.PI;
  }

  return wheel;
}
