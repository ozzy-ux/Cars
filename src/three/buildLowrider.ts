import * as THREE from 'three';
import { LOWRIDER_DIMS, type LowriderParams, type ShadingMode } from './dimensions';
import { computeHydraulicTransform } from './lowriderMath';
import { applyShadingMode, createLowriderMaterials } from './materials';
import { buildBody } from './parts/buildBody';
import { buildCabin } from './parts/buildCabin';
import { buildFascia } from './parts/buildFascia';
import { buildWheel, createSharedWheelGeometries } from './parts/buildWheel';

export interface LowriderStats {
  triangles: number;
  meshes: number;
  modules: number;
}

export interface LowriderRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  cabinGroup: THREE.Group;
  wheels: {
    fl: THREE.Group;
    fr: THREE.Group;
    rl: THREE.Group;
    rr: THREE.Group;
  };
  stats: LowriderStats;
  updateParams: (params: LowriderParams) => void;
  setShadingMode: (mode: ShadingMode) => void;
  dispose: () => void;
}

function measureGroup(group: THREE.Group): LowriderStats {
  let triangles = 0;
  let meshes = 0;
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshes += 1;
      const geo = obj.geometry;
      if (geo.index) {
        triangles += geo.index.count / 3;
      } else if (geo.attributes.position) {
        triangles += geo.attributes.position.count / 3;
      }
    }
  });
  return {
    triangles: Math.round(triangles),
    meshes,
    modules: 4, // body, cabin, fascia, wheels
  };
}

export function buildLowrider(maxAnisotropy: number): LowriderRig {
  const mats = createLowriderMaterials(maxAnisotropy);
  const d = LOWRIDER_DIMS;

  const root = new THREE.Group();
  root.name = 'lowrider-root';

  // Sprung chassis pivot placed directly at the rear axle Z so pitching raises the nose cleanly!
  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'lowrider-body-pivot';
  bodyPivot.position.set(0, 0, d.rearArchZ);

  const bodyOffset = new THREE.Group();
  bodyOffset.name = 'lowrider-body-offset';
  bodyOffset.position.set(0, 0, -d.rearArchZ);

  const bodyGroup = buildBody(mats);
  const cabinGroup = buildCabin(mats);
  const fasciaGroup = buildFascia(mats);

  bodyOffset.add(bodyGroup, cabinGroup, fasciaGroup);
  bodyPivot.add(bodyOffset);
  root.add(bodyPivot);

  // Wheels stay planted flush on ground plane y = 0 and share one set of GPU buffers
  const sharedWheelGeos = createSharedWheelGeometries();
  const fl = buildWheel(mats, false, sharedWheelGeos);
  fl.name = 'wheel-front-left';
  const fr = buildWheel(mats, true, sharedWheelGeos);
  fr.name = 'wheel-front-right';
  const rl = buildWheel(mats, false, sharedWheelGeos);
  rl.name = 'wheel-rear-left';
  const rr = buildWheel(mats, true, sharedWheelGeos);
  rr.name = 'wheel-rear-right';

  root.add(fl, fr, rl, rr);

  const texRefs = {
    grille: mats.textures[0],
    glass: mats.textures[1],
    sideFloral: mats.textures[2],
    roofFloral: mats.textures[3],
    plate: mats.textures[4],
    spoke: mats.textures[5],
    headlight: mats.textures[6],
  };

  const updateParams = (params: LowriderParams) => {
    const h = computeHydraulicTransform(params);

    // Scale length cleanly on the chassis while keeping wheelbases synced
    bodyPivot.scale.set(1, 1, params.lengthScale);
    cabinGroup.scale.set(1, params.cabinHeightScale, 1);

    // Rotate around +X by negative pitchRad to lift +Z front bumper upward
    bodyPivot.rotation.x = -h.pitchRad;
    bodyPivot.position.set(0, h.bodyLiftY, d.rearArchZ * params.lengthScale);

    const frontZ = d.frontArchZ * params.lengthScale;
    const rearZ = d.rearArchZ * params.lengthScale;

    fl.scale.setScalar(params.wheelScale);
    fr.scale.setScalar(params.wheelScale);
    rl.scale.setScalar(params.wheelScale);
    rr.scale.setScalar(params.wheelScale);

    fl.position.set(-d.wheelTrackHalfX, h.frontWheelY, frontZ);
    fr.position.set(d.wheelTrackHalfX, h.frontWheelY, frontZ);
    rl.position.set(-d.wheelTrackHalfX, h.rearWheelY, rearZ);
    rr.position.set(d.wheelTrackHalfX, h.rearWheelY, rearZ);
  };

  const setShadingMode = (mode: ShadingMode) => {
    applyShadingMode(mats, mode, texRefs);
  };

  const stats = measureGroup(root);

  const dispose = () => {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !disposedGeos.has(obj.geometry)) {
        obj.geometry.dispose();
        disposedGeos.add(obj.geometry);
      }
    });
    mats.dispose();
  };

  return {
    root,
    bodyPivot,
    cabinGroup,
    wheels: { fl, fr, rl, rr },
    stats,
    updateParams,
    setShadingMode,
    dispose,
  };
}
