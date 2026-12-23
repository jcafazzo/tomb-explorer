import * as THREE from 'three';

export function addParityLighting(scene) {
  const sun = new THREE.DirectionalLight(0xffb877, 1.35);
  sun.position.set(-320, 150, -420);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x4a5a8a, 0x8a6a4a, 0.55));
  scene.add(new THREE.AmbientLight(0x30281c, 0.5));
  return { sun };
}
