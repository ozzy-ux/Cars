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

  // Deep-dish chrome outer rim barrel with rolled lip (LatheGeometry keeps inner dish normals visible)
  const dishProfile = [
    new THREE.Vector2(r * 0.62, w * 0.475),
    new THREE.Vector2(r * 0.625, w * 0.535),
    new THREE.Vector2(r * 0.595, w * 0.552),
    new THREE.Vector2(r * 0.568, w * 0.535),
    new THREE.Vector2(r * 0.548, w * 0.41),
    new THREE.Vector2(r * 0.52, w * 0.39),
  ];
  const dishGeo = new THREE.LatheGeometry(dishProfile, 32);
  dishGeo.rotateZ(-Math.PI / 2);
  const dish = new THREE.Mesh(dishGeo, mats.chrome);
  wheel.add(dish);

  // Procedural wire-spoke disc recessed cleanly inside the deep-dish chrome barrel
  const spokeGeo = new THREE.CircleGeometry(r * 0.565, 28);
  spokeGeo.rotateY(Math.PI / 2);
  const spoke = new THREE.Mesh(spokeGeo, mats.spokeDisc);
  spoke.position.x = w * 0.425;
  wheel.add(spoke);

  // Center chrome knock-off cap cone protruding from the recessed spoke hub
  const hubGeo = new THREE.CylinderGeometry(r * 0.1, r * 0.175, 0.11, 16);
  hubGeo.rotateZ(-Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, mats.chrome);
  hub.position.x = w * 0.48;
  wheel.add(hub);

  if (!isRightSide) {
    wheel.rotation.y = Math.PI;
  }

  return wheel;
}
