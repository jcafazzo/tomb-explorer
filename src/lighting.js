import * as THREE from 'three';
import { inInterior } from './collision.js';

export function addLighting(scene, sunPos) {
  const sun = new THREE.DirectionalLight(0xffb077, 1.55);
  sun.position.copy(sunPos).multiplyScalar(400);
  sun.castShadow = false;
  scene.add(sun);
  const hemi = new THREE.HemisphereLight(0x6a7aaa, 0x8a6a4a, 0.62);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0x2a241c, 0.28);
  scene.add(ambient);

  // Cool shaft glow near Queen's / King's shaft mouths.
  const queenShaft = new THREE.PointLight(0x8fb4d8, 0, 8, 2);
  queenShaft.position.set(4.9, 23.4, 0.2);
  scene.add(queenShaft);
  const kingShaftN = new THREE.PointLight(0x8fb4d8, 0, 7, 2);
  kingShaftN.position.set(2.5, 46.2, 8.4);
  scene.add(kingShaftN);
  const kingShaftS = new THREE.PointLight(0x8fb4d8, 0, 7, 2);
  kingShaftS.position.set(2.5, 46.2, 13.6);
  scene.add(kingShaftS);

  const bounce = new THREE.PointLight(0xffc48a, 0, 10, 2);
  scene.add(bounce);

  function update(player, camera, torchOn) {
    const inside = inInterior(player.pos.x, player.pos.z) || player.pos.y < -1 || player.pos.y > 4 && inInterior(player.pos.x, player.pos.z);
    const deep = player.pos.y > 3 || player.pos.y < -2 || (inInterior(player.pos.x, player.pos.z) && player.pos.z > -110);
    sun.intensity = deep ? 0.12 : 1.55;
    hemi.intensity = deep ? 0.18 : 0.62;
    ambient.intensity = deep ? 0.16 : 0.28;
    bounce.position.copy(camera.position);
    bounce.intensity = torchOn && deep ? 3.2 : 0;
    const nearQueen = Math.hypot(player.pos.x - 4.9, player.pos.z - 0.0) < 8 && Math.abs(player.pos.y - 22.5) < 5;
    const nearKing = Math.hypot(player.pos.x - 2.5, player.pos.z - 11.0) < 9 && Math.abs(player.pos.y - 44) < 6;
    queenShaft.intensity = nearQueen ? 2.4 : 0;
    kingShaftN.intensity = nearKing ? 2.1 : 0;
    kingShaftS.intensity = nearKing ? 2.1 : 0;
    void inside;
  }

  return { sun, hemi, ambient, bounce, update };
}
