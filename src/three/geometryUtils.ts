import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Ensures a BufferGeometry is indexed, has normals and UVs, and strips extraneous
 * attributes so it can be merged cleanly with peer geometries of the same material.
 */
export function normalizeForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = raw.clone();

  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  if (!geo.attributes.uv) {
    const count = geo.attributes.position.count;
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }

  // Convert unindexed geometry to indexed with sequential indices
  if (!geo.index) {
    const count = geo.attributes.position.count;
    const indices = new Uint32Array(count);
    for (let i = 0; i < count; i++) indices[i] = i;
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
  }

  // Keep only the canonical attributes expected by our PBR materials
  for (const key of Object.keys(geo.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      geo.deleteAttribute(key);
    }
  }

  return geo;
}

/**
 * Merges static child meshes that share the same material within a THREE.Group,
 * baking their local transforms relative to `group`. Meshes whose `name` is in
 * `preserveNames` are kept untouched so callers/tests can address them directly.
 */
export function mergeGroupByMaterial(
  group: THREE.Group,
  options?: {
    preserveNames?: Set<string>;
    namePrefix?: string;
  },
): void {
  const preserveNames = options?.preserveNames ?? new Set<string>();
  const namePrefix = options?.namePrefix ?? (group.name || 'group');

  group.updateMatrixWorld(true);
  const invGroupMatrix = new THREE.Matrix4().copy(group.matrixWorld).invert();

  const buckets = new Map<
    string,
    {
      material: THREE.Material;
      geometries: THREE.BufferGeometry[];
      meshes: THREE.Mesh[];
      castShadow: boolean;
      receiveShadow: boolean;
    }
  >();

  const candidates: THREE.Mesh[] = [];
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (preserveNames.has(obj.name)) return;
      if (Array.isArray(obj.material)) return;
      candidates.push(obj);
    }
  });

  for (const mesh of candidates) {
    const mat = mesh.material as THREE.Material;
    const key = mat.uuid;
    const relMatrix = new THREE.Matrix4().multiplyMatrices(invGroupMatrix, mesh.matrixWorld);
    const geo = normalizeForMerge(mesh.geometry);
    geo.applyMatrix4(relMatrix);

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        geometries: [],
        meshes: [],
        castShadow: false,
        receiveShadow: false,
      };
      buckets.set(key, bucket);
    }
    bucket.geometries.push(geo);
    bucket.meshes.push(mesh);
    if (mesh.castShadow) bucket.castShadow = true;
    if (mesh.receiveShadow) bucket.receiveShadow = true;
  }

  let bucketIndex = 0;
  for (const bucket of buckets.values()) {
    if (bucket.geometries.length <= 1) {
      bucket.geometries.forEach((g) => g.dispose());
      continue;
    }

    const merged = mergeGeometries(bucket.geometries, false);
    bucket.geometries.forEach((g) => g.dispose());
    if (!merged) continue;

    merged.computeBoundingBox();
    merged.computeBoundingSphere();

    const mergedMesh = new THREE.Mesh(merged, bucket.material);
    mergedMesh.name = `${namePrefix}-merged-${bucket.material.name || bucketIndex}`;
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;

    // Remove and dispose originals (only if not shared with preserved meshes)
    const preservedGeos = new Set<THREE.BufferGeometry>();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && preserveNames.has(obj.name)) {
        preservedGeos.add(obj.geometry);
      }
    });

    const removedGeos = new Set<THREE.BufferGeometry>();
    for (const oldMesh of bucket.meshes) {
      oldMesh.parent?.remove(oldMesh);
      if (!preservedGeos.has(oldMesh.geometry)) {
        removedGeos.add(oldMesh.geometry);
      }
    }
    removedGeos.forEach((g) => g.dispose());

    group.add(mergedMesh);
    bucketIndex += 1;
  }

  // Clean up now-empty intermediate sub-groups (except root `group`)
  const toPrune: THREE.Object3D[] = [];
  group.traverse((obj) => {
    if (obj !== group && obj instanceof THREE.Group && obj.children.length === 0) {
      toPrune.push(obj);
    }
  });
  for (const empty of toPrune) {
    empty.parent?.remove(empty);
  }
}

/**
 * Builds a pole-free, indexed quad-grid circular disc or softly domed lens facing +Z.
 * Uses elliptical square-to-disk mapping so every interior vertex has valence 4
 * (zero polar pinching and zero center star poles).
 */
export function buildQuadGridCap(
  radius: number,
  divisions = 6,
  domeDepth = 0,
): THREE.BufferGeometry {
  const n = Math.max(2, divisions);
  const cols = n + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= n; iy++) {
    const sy = (iy / n) * 2 - 1; // -1 .. +1
    for (let ix = 0; ix <= n; ix++) {
      const sx = (ix / n) * 2 - 1; // -1 .. +1

      // Elliptical grid mapping preserves clean quad aspect ratios near the rim
      const dx = sx * Math.sqrt(Math.max(0, 1 - (sy * sy) * 0.5));
      const dy = sy * Math.sqrt(Math.max(0, 1 - (sx * sx) * 0.5));

      const r2 = Math.min(1, dx * dx + dy * dy);
      // Spherical dome falloff: smooth zenith with zero tangent discontinuity at center
      const z = domeDepth > 0 ? Math.sqrt(Math.max(0, 1 - r2 * 0.88)) * domeDepth : 0;

      positions.push(dx * radius, dy * radius, z);
      uvs.push(dx * 0.5 + 0.5, dy * 0.5 + 0.5);
    }
  }

  for (let iy = 0; iy < n; iy++) {
    for (let ix = 0; ix < n; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols + 1;
      const d = a + cols;
      // Consistent diagonal keeps triangulated vertex valence <= 6 (pure quad valence = 4)
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to emit a pole-free split-normal quad-strip end cap for a closed 2D YZ or XY loop.
 * Matches ascending stations between left/back column and right/front column so every face
 * is a clean quad and vertex valence stays <= 5.
 */
export function appendMatchedQuadCap(
  positions: number[],
  uvs: number[],
  indices: number[],
  colA: [number, number, number][],
  colB: [number, number, number][],
  targetNormal: THREE.Vector3,
  uvFn: (x: number, y: number, z: number) => [number, number],
): void {
  const pushV = (p: [number, number, number]): number => {
    const idx = positions.length / 3;
    positions.push(p[0], p[1], p[2]);
    const [u, v] = uvFn(p[0], p[1], p[2]);
    uvs.push(u, v);
    return idx;
  };

  const aIdx = colA.map(pushV);
  const bIdx = colB.map(pushV);

  const rows = Math.min(aIdx.length, bIdx.length);
  for (let r = 0; r < rows - 1; r++) {
    const a = aIdx[r];
    const b = bIdx[r];
    const c = bIdx[r + 1];
    const d = aIdx[r + 1];
    const ax = positions[b * 3] - positions[a * 3];
    const ay = positions[b * 3 + 1] - positions[a * 3 + 1];
    const az = positions[b * 3 + 2] - positions[a * 3 + 2];
    const bx = positions[c * 3] - positions[a * 3];
    const by = positions[c * 3 + 1] - positions[a * 3 + 1];
    const bz = positions[c * 3 + 2] - positions[a * 3 + 2];
    const cx = positions[d * 3] - positions[a * 3];
    const cy = positions[d * 3 + 1] - positions[a * 3 + 1];
    const cz = positions[d * 3 + 2] - positions[a * 3 + 2];
    // Wind each quad from its own face normal so a crowned deck cannot reverse
    // later rows, while both triangles of the quad still share one orientation.
    const nx = ay * bz - az * by + by * cz - bz * cy;
    const ny = az * bx - ax * bz + bz * cx - bx * cz;
    const nz = ax * by - ay * bx + bx * cy - by * cx;
    const flip = nx * targetNormal.x + ny * targetNormal.y + nz * targetNormal.z < 0;
    if (flip) {
      indices.push(a, c, b, a, d, c);
    } else {
      indices.push(a, b, c, a, c, d);
    }
  }
}

/**
 * Computes triangle winding dot products and vertex valence diagnostics for a BufferGeometry.
 * Useful inside unit tests to guard against star poles and unindexed regressions.
 */
export function inspectGeometryTopology(geo: THREE.BufferGeometry): {
  isIndexed: boolean;
  triangles: number;
  vertices: number;
  maxValence: number;
  starPoleCount: number;
} {
  const isIndexed = !!geo.index;
  const vertices = geo.attributes.position.count;
  const triangles = isIndexed ? geo.index!.count / 3 : vertices / 3;

  if (!isIndexed) {
    return {
      isIndexed: false,
      triangles: Math.round(triangles),
      vertices,
      maxValence: 0,
      starPoleCount: 0,
    };
  }

  const idx = geo.index!;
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
      let su = adj.get(u);
      if (!su) {
        su = new Set();
        adj.set(u, su);
      }
      su.add(v);
      let sv = adj.get(v);
      if (!sv) {
        sv = new Set();
        adj.set(v, sv);
      }
      sv.add(u);
    }
  }

  let maxValence = 0;
  let starPoleCount = 0;
  for (const s of adj.values()) {
    if (s.size > maxValence) maxValence = s.size;
    if (s.size >= 8) starPoleCount += 1;
  }

  return {
    isIndexed: true,
    triangles: Math.round(triangles),
    vertices,
    maxValence,
    starPoleCount,
  };
}
