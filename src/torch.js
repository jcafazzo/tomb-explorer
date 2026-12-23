import * as THREE from 'three';
import { blip } from './audio.js';

export function createTorch(scene, player) {
  const torch = new THREE.PointLight(0xffc078, 5.2, 14, 2);
  scene.add(torch);
  const torchGlow = new THREE.PointLight(0xff9a3e, 1.6, 5, 2);
  scene.add(torchGlow);
  let torchT = 0;

  function toggleTorch() {
    player.torch = !player.torch;
    torch.visible = torchGlow.visible = player.torch;
    blip(player.torch ? 660 : 330, 0.06, 0.12);
  }

  function updateTorch(dt, camera) {
    torchT += dt;
    const f = 1 + 0.14 * Math.sin(torchT * 31) * Math.sin(torchT * 17.3) + 0.06 * Math.sin(torchT * 57);
    torch.intensity = 5.2 * f;
    torch.position.copy(camera.position);
    torch.position.y -= 0.18;
    torch.position.z += 0.12;
    torchGlow.position.copy(camera.position);
  }

  return { torch, torchGlow, toggleTorch, updateTorch };
}
