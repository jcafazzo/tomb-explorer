import * as THREE from 'three';
import { boxCount } from './data.js';

const tick = () => new Promise((r) => setTimeout(r, 0));

export function addGround(scene, sandMap) {
  const g = new THREE.Mesh(
    new THREE.CircleGeometry(1500, 48),
    new THREE.MeshStandardMaterial({ map: sandMap, roughness: 1 }),
  );
  g.rotation.x = -Math.PI / 2;
  g.position.y = -0.02;
  g.receiveShadow = false;
  scene.add(g);
  return g;
}

export async function buildInstances(scene, DATA, MAT, progress) {
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const groups = Object.entries(DATA.boxes).filter(([mat, arr]) => arr.length && MAT[mat]);
  const total = groups.reduce((n, [mat]) => n + boxCount(DATA.boxes, mat), 0);
  let done = 0;
  const meshes = [];
  for (const [mat, arr] of groups) {
    const n = boxCount(DATA.boxes, mat);
    const im = new THREE.InstancedMesh(unit, MAT[mat], n);
    for (let j = 0; j < n; j++) {
      const o = j * 10;
      dummy.position.set(arr[o], arr[o + 1], arr[o + 2]);
      dummy.scale.set(arr[o + 3], arr[o + 4], arr[o + 5]);
      dummy.rotation.set(arr[o + 6], arr[o + 7], arr[o + 8]);
      dummy.updateMatrix();
      im.setMatrixAt(j, dummy.matrix);
      im.setColorAt(j, tmpColor.setRGB(arr[o + 9], arr[o + 9], arr[o + 9]));
      if ((++done & 2047) === 0) { progress(done / total); await tick(); }
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    scene.add(im);
    meshes.push(im);
  }
  progress(1);
  const walls = [];
  for (const [mat, w] of Object.entries(DATA.walls)) {
    if (!w.p.length || !MAT[mat]) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(w.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(w.uv, 2));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, MAT[mat]);
    scene.add(mesh);
    walls.push(mesh);
  }
  return { meshes, walls, instanceCount: total };
}
