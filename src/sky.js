import * as THREE from 'three';

/** Original vertex-colour dusk sky + stars. Overhaul swaps in three/addons/objects/Sky.js. */
export function addParitySky(scene) {
  const skyGeo = new THREE.SphereGeometry(2600, 24, 16);
  const top = new THREE.Color(0x1a2440), mid = new THREE.Color(0x8a5a3a), bot = new THREE.Color(0xd9905a);
  const pos = skyGeo.attributes.position, cols = [];
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 2600;
    const c = y > 0.25 ? top.clone().lerp(mid, 1 - (y - 0.25) / 0.75)
                       : mid.clone().lerp(bot, 1 - (y + 0.08) / 0.33);
    cols.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false,
  })));

  const starGeo = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 500; i++) {
    const a = Math.random() * Math.PI * 2, e = 0.25 + Math.random() * 1.2, r = 2400;
    sp.push(r * Math.cos(e) * Math.cos(a), r * Math.sin(e), r * Math.cos(e) * Math.sin(a));
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xcdd8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.55, fog: false,
  })));
}
