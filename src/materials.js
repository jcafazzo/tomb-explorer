import * as THREE from 'three';

function stoneMat(map, rough = 0.96) {
  return new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: 0.0 });
}

/** Step 0 parity: original JPEG maps. Overhaul replaces these with procedural PBR. */
export async function loadParityMaterials(texturePaths) {
  const loader = new THREE.TextureLoader();
  const TEX = {};
  await Promise.all(Object.entries(texturePaths).map(([name, url]) => new Promise((resolve, reject) => {
    loader.load('./' + url.replace(/^\.\//, ''), (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      t.colorSpace = THREE.SRGBColorSpace;
      TEX[name] = t;
      resolve();
    }, undefined, reject);
  })));
  TEX.sand.repeat.set(90, 90);
  TEX.limestone.repeat.set(1, 1);

  const MAT = {
    limestone: stoneMat(TEX.limestone),
    fine: stoneMat(TEX.fine),
    granite: stoneMat(TEX.granite),
    bedrock: stoneMat(TEX.bedrock),
    paving: stoneMat(TEX.limestone),
    wood: stoneMat(TEX.wood, 0.85),
    coffer: stoneMat(TEX.granite),
    dark: new THREE.MeshStandardMaterial({ color: 0x14110d, roughness: 1 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x5a5e5a, roughness: 0.5, metalness: 0.6 }),
    shaft: new THREE.MeshStandardMaterial({ color: 0x6f8f8c, roughness: 1 }),
  };
  return { TEX, MAT };
}
