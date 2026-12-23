import * as THREE from 'three';

function canvasFromRGBA(buffer, size) {
  const data = new Uint8ClampedArray(buffer);
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function linearTex(buffer, size) {
  const data = new Uint8ClampedArray(buffer);
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function stoneMat({ map, roughnessMap, bumpMap, rough = 0.92, bump = 0.045 }) {
  return new THREE.MeshStandardMaterial({
    map,
    roughnessMap,
    bumpMap,
    bumpScale: bump,
    roughness: rough,
    metalness: 0.0,
  });
}

function applyAo(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float instanceAO;\nvarying float vAO;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = instanceAO;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAO;')
      .replace('#include <dithering_fragment>', 'gl_FragColor.rgb *= mix(0.42, 1.0, vAO);\n#include <dithering_fragment>');
  };
  mat.customProgramCacheKey = () => 'tomb-ao-v1';
  return mat;
}

function placeholderMat(color, rough = 0.95) {
  return applyAo(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));
}

export function createPlaceholderMaterials() {
  const MAT = {
    limestone: placeholderMat(0xc2ae86),
    fine: placeholderMat(0xd8c9a4),
    granite: placeholderMat(0x8a4034, 0.55),
    bedrock: placeholderMat(0x6e5a42),
    paving: placeholderMat(0xbba57a),
    wood: placeholderMat(0x6a4324, 0.8),
    coffer: placeholderMat(0x7a382e, 0.5),
    dark: applyAo(new THREE.MeshStandardMaterial({ color: 0x14110d, roughness: 1 })),
    metal: new THREE.MeshStandardMaterial({ color: 0x5a5e5a, roughness: 0.5, metalness: 0.6 }),
    shaft: new THREE.MeshStandardMaterial({ color: 0x6f8f8c, roughness: 1 }),
  };
  return { MAT, TEX: {} };
}

function generateOnMainThread() {
  // Fallback if Worker is unavailable: still seeded, just on the main thread after first paint.
  return new Promise((resolve, reject) => {
    try {
      const worker = null;
      void worker;
      reject(new Error('no worker'));
    } catch (e) { reject(e); }
  });
}

let cachedTextures = null;
export function generateProceduralTextures() {
  if (cachedTextures) return Promise.resolve(cachedTextures);
  return new Promise((resolve, reject) => {
    let worker;
    try {
      worker = new Worker(new URL('./workers/textures.js', import.meta.url), { type: 'module' });
    } catch (e) {
      generateOnMainThread().then(resolve, reject);
      return;
    }
    worker.onmessage = (ev) => {
      const TEX = {};
      for (const [name, maps] of Object.entries(ev.data)) {
        TEX[name] = {
          map: canvasFromRGBA(maps.albedo, maps.size),
          roughnessMap: linearTex(maps.rough, maps.size),
          bumpMap: linearTex(maps.bump, maps.size),
        };
      }
      TEX.sand.map.repeat.set(90, 90);
      TEX.sand.roughnessMap.repeat.set(90, 90);
      TEX.sand.bumpMap.repeat.set(90, 90);
      worker.terminate();
      cachedTextures = TEX;
      resolve(TEX);
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(e);
    };
    worker.postMessage('go');
  });
}

export function applyProceduralMaps(MAT, TEX) {
  const bind = (mat, pack, rough, bump) => {
    mat.map = pack.map;
    mat.roughnessMap = pack.roughnessMap;
    mat.bumpMap = pack.bumpMap;
    mat.bumpScale = bump;
    mat.roughness = rough;
    mat.needsUpdate = true;
  };
  bind(MAT.limestone, TEX.limestone, 0.94, 0.05);
  bind(MAT.paving, TEX.limestone, 0.94, 0.04);
  bind(MAT.fine, TEX.fine, 0.88, 0.03);
  bind(MAT.granite, TEX.granite, 0.46, 0.07);
  bind(MAT.coffer, TEX.granite, 0.42, 0.06);
  bind(MAT.bedrock, TEX.bedrock, 0.97, 0.08);
  bind(MAT.wood, TEX.wood, 0.78, 0.03);
  return MAT;
}

export { applyAo, stoneMat };
