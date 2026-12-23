import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { boxCount } from './data.js';
import { inInterior } from './collision.js';
import { applyAo } from './materials.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();
const _sphere = new THREE.Sphere();
const _frustum = new THREE.Frustum();
const _proj = new THREE.Matrix4();

const CHUNK = 56;
const LOD_DIST = 150;

function makeGeometries() {
  return [
    new RoundedBoxGeometry(1, 1, 1, 1, 0.035),
    new RoundedBoxGeometry(1, 1, 1, 1, 0.05),
    new RoundedBoxGeometry(1.0, 1.0, 1.0, 1, 0.028),
  ];
}

export function addGround(scene, sandMaps) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xc4a46a,
    roughness: 1,
    map: sandMaps?.map || null,
    roughnessMap: sandMaps?.roughnessMap || null,
    bumpMap: sandMaps?.bumpMap || null,
    bumpScale: 0.04,
  });
  const g = new THREE.Mesh(new THREE.CircleGeometry(1500, 48), mat);
  g.rotation.x = -Math.PI / 2;
  g.position.y = -0.02;
  scene.add(g);
  return g;
}

function isInteriorBox(x, y, z) {
  if (inInterior(x, z)) return true;
  // Descending passage runs north of the interior AABB.
  if (x > 4 && x < 11 && z > -125 && z < -100 && y < 20) return true;
  return false;
}

const _mat = new THREE.Matrix4();
function fillMesh(im, arr, indices, aoArr) {
  const ao = new Float32Array(indices.length);
  const mats = im.instanceMatrix.array;
  if (!im.instanceColor) im.setColorAt(0, tmpColor.setRGB(1, 1, 1));
  const cols = im.instanceColor.array;
  for (let j = 0; j < indices.length; j++) {
    const i = indices[j];
    const o = i * 10;
    dummy.position.set(arr[o], arr[o + 1], arr[o + 2]);
    dummy.scale.set(arr[o + 3], arr[o + 4], arr[o + 5]);
    dummy.rotation.set(arr[o + 6], arr[o + 7], arr[o + 8]);
    dummy.updateMatrix();
    _mat.copy(dummy.matrix);
    _mat.toArray(mats, j * 16);
    const shade = arr[o + 9];
    if (cols) {
      const c = j * 3;
      cols[c] = shade; cols[c + 1] = shade; cols[c + 2] = shade;
    }
    ao[j] = aoArr ? aoArr[i] : 1;
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.geometry.setAttribute('instanceAO', new THREE.InstancedBufferAttribute(ao, 1));
  im.computeBoundingSphere();
  im.frustumCulled = true;
}

function makeInstanced(geo, mat, count) {
  const im = new THREE.InstancedMesh(geo, mat, count);
  im.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  return im;
}

export function createWorldBuilder(scene, DATA, MAT, aoData) {
  const geos = makeGeometries();
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const interiorMeshes = [];
  const chunks = [];
  const walls = [];
  let instanceCount = 0;
  for (const arr of Object.values(DATA.boxes)) instanceCount += (arr.length / 10) | 0;

  const coarse = new THREE.Mesh(
    new THREE.ConeGeometry(130, 146.6, 4, 1),
    new THREE.MeshStandardMaterial({ color: 0xb79a6a, roughness: 0.95, flatShading: true }),
  );
  coarse.rotation.y = Math.PI / 4;
  coarse.position.y = 73.3;
  coarse.visible = false;
  scene.add(coarse);

  async function buildInterior(progress) {
    const jobs = [];
    for (const [matName, arr] of Object.entries(DATA.boxes)) {
      if (!MAT[matName]) continue;
      const n = boxCount(DATA.boxes, matName);
      const idx = [];
      for (let i = 0; i < n; i++) {
        const o = i * 10;
        if (isInteriorBox(arr[o], arr[o + 1], arr[o + 2])) idx.push(i);
      }
      if (idx.length) jobs.push({ matName, arr, idx });
    }
    let done = 0;
    const total = jobs.reduce((s, j) => s + j.idx.length, 0) || 1;
    for (const job of jobs) {
      // Rounded variants on dressed interior stone; boxes for bulk limestone to stay in budget.
      const useRound = job.matName === 'granite' || job.matName === 'wood' || job.matName === 'coffer';
      const geo = (useRound ? geos[job.idx.length % 3] : unit).clone();
      const im = makeInstanced(geo, MAT[job.matName], job.idx.length);
      fillMesh(im, job.arr, job.idx, aoData && aoData[job.matName]);
      scene.add(im);
      interiorMeshes.push(im);
      done += job.idx.length;
      progress(done / total);
      await tick();
    }
    for (const [mat, w] of Object.entries(DATA.walls)) {
      if (!w.p.length || !MAT[mat]) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(w.p, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(w.uv, 2));
      g.computeVertexNormals();
      const vc = g.attributes.position.count;
      const ones = new Float32Array(vc).fill(1);
      g.setAttribute('instanceAO', new THREE.BufferAttribute(ones, 1));
      const mesh = new THREE.Mesh(g, MAT[mat]);
      scene.add(mesh);
      walls.push(mesh);
    }
  }

  async function streamExterior(progress) {
    const buckets = new Map();
    for (const [matName, arr] of Object.entries(DATA.boxes)) {
      if (!MAT[matName]) continue;
      const n = boxCount(DATA.boxes, matName);
      for (let i = 0; i < n; i++) {
        const o = i * 10;
        const x = arr[o], y = arr[o + 1], z = arr[o + 2];
        if (isInteriorBox(x, y, z)) continue;
        const key = matName + ':' + Math.floor(x / CHUNK) + ':' + Math.floor(z / CHUNK);
        if (!buckets.has(key)) buckets.set(key, { matName, arr, idx: [], cx: 0, cz: 0 });
        const b = buckets.get(key);
        b.idx.push(i);
        b.cx += x; b.cz += z;
      }
    }
    const list = [...buckets.values()];
    let done = 0;
    for (const b of list) {
      const geo = unit.clone();
      const im = makeInstanced(geo, MAT[b.matName], b.idx.length);
      fillMesh(im, b.arr, b.idx, aoData && aoData[b.matName]);
      const cx = b.cx / b.idx.length, cz = b.cz / b.idx.length;
      im.userData.cx = cx;
      im.userData.cz = cz;
      scene.add(im);
      chunks.push(im);
      done++;
      if ((done & 3) === 0) {
        progress(done / list.length);
        await tick();
      }
    }
    progress(1);
  }

  function updateCulling(camera, player) {
    const px = camera.position.x, pz = camera.position.z;
    if (player && isInteriorBox(player.pos.x, player.pos.y, player.pos.z)) {
      for (const im of chunks) im.visible = false;
      coarse.visible = false;
      return 0;
    }
    _proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_proj);
    let visibleChunks = 0;
    let far = false;
    for (const im of chunks) {
      const dx = im.userData.cx - px, dz = im.userData.cz - pz;
      const dist = Math.hypot(dx, dz);
      if (dist > LOD_DIST) {
        im.visible = false;
        far = true;
        continue;
      }
      if (im.boundingSphere) {
        _sphere.copy(im.boundingSphere);
        im.visible = _frustum.intersectsSphere(_sphere);
      } else im.visible = true;
      if (im.visible) visibleChunks++;
    }
    coarse.visible = far && !inInterior(px, pz);
    return visibleChunks;
  }

  function refreshMaterials() {
    for (const im of interiorMeshes) im.material.needsUpdate = true;
    for (const im of chunks) im.material.needsUpdate = true;
  }

  return {
    buildInterior,
    streamExterior,
    updateCulling,
    refreshMaterials,
    interiorMeshes,
    chunks,
    walls,
    instanceCount,
    geos,
  };
}

export { applyAo };
