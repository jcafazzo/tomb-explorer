import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export function addSky(scene, renderer) {
  const sky = new Sky();
  sky.scale.setScalar(4500);
  scene.add(sky);
  const u = sky.material.uniforms;
  u.turbidity.value = 6.5;
  u.rayleigh.value = 1.6;
  u.mieCoefficient.value = 0.005;
  u.mieDirectionalG.value = 0.82;
  const sunPos = new THREE.Vector3();
  // Dusk: sun low on the horizon.
  const phi = THREE.MathUtils.degToRad(84);
  const theta = THREE.MathUtils.degToRad(210);
  sunPos.setFromSphericalCoords(1, phi, theta);
  u.sunPosition.value.copy(sunPos);

  const starGeo = new THREE.BufferGeometry();
  const sp = [];
  for (let i = 0; i < 500; i++) {
    const a = Math.random() * Math.PI * 2, e = 0.25 + Math.random() * 1.2, r = 2400;
    sp.push(r * Math.cos(e) * Math.cos(a), r * Math.sin(e), r * Math.cos(e) * Math.sin(a));
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xcdd8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.45, fog: false,
  })));

  renderer.toneMappingExposure = 1.05;
  return { sky, sunPos };
}
