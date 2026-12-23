import * as THREE from 'three';

const dustVert = `
attribute float seed;
uniform float uTime;
uniform vec3 uCam;
varying float vA;
void main() {
  vec3 p = position;
  float t = uTime * (0.15 + seed * 0.25);
  p.x += sin(t + seed * 12.0) * 0.08;
  p.y += fract(seed + t * 0.07) * 0.35;
  p.z += cos(t * 0.8 + seed * 9.0) * 0.08;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = length(p - uCam);
  gl_PointSize = (18.0 / max(dist, 0.4)) * (0.6 + seed);
  vA = smoothstep(7.5, 1.2, dist) * 0.55;
}
`;

const dustFrag = `
varying float vA;
void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float d = dot(uv, uv);
  if (d > 1.0) discard;
  float a = (1.0 - d) * vA;
  gl_FragColor = vec4(1.0, 0.86, 0.62, a);
}
`;

const flameVert = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const flameFrag = `
uniform float uTime;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  p.y -= 0.15;
  float n = sin(p.x * 10.0 + uTime * 11.0) * 0.06 + sin(p.y * 7.0 - uTime * 8.0) * 0.04;
  float teardrop = length(vec2(p.x * 2.1, (p.y + 0.15) * (p.y > 0.0 ? 0.75 : 1.35) + n));
  float body = 1.0 - teardrop;
  float a = smoothstep(0.02, 0.55, body);
  vec3 col = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.90, 0.55), clamp(body, 0.0, 1.0));
  gl_FragColor = vec4(col, a * 0.32);
}
`;

const hazeFrag = `
uniform float uTime;
uniform float uAmt;
varying vec2 vUv;
void main() {
  float n = sin((vUv.x + uTime * 0.07) * 18.0) * sin((vUv.y - uTime * 0.05) * 14.0);
  float a = uAmt * (0.08 + 0.05 * n);
  gl_FragColor = vec4(1.0, 0.82, 0.55, a);
}
`;

export function createFx(scene, camera) {
  const N = 180;
  const pos = new Float32Array(N * 3);
  const seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 2.4;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 1.6;
    pos[i * 3 + 2] = -Math.random() * 4.5;
    seed[i] = Math.random();
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dustGeo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() } },
    vertexShader: dustVert,
    fragmentShader: dustFrag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);

  const flame = new THREE.Mesh(
    new THREE.PlaneGeometry(0.055, 0.09),
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: flameVert,
      fragmentShader: flameFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  scene.add(flame);

  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.8),
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uAmt: { value: 0 } },
      vertexShader: flameVert,
      fragmentShader: hazeFrag,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  scene.add(haze);

  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  function update(time, player, torchOn) {
    dustMat.uniforms.uTime.value = time;
    dustMat.uniforms.uCam.value.copy(camera.position);
    camera.getWorldDirection(fwd);
    dust.position.copy(camera.position).addScaledVector(fwd, 1.6);
    dust.visible = torchOn;

    flame.material.uniforms.uTime.value = time;
    right.crossVectors(fwd, up).normalize();
    flame.position.copy(camera.position).addScaledVector(fwd, 0.42).addScaledVector(right, 0.16);
    flame.position.y -= 0.20;
    flame.quaternion.copy(camera.quaternion);
    flame.visible = torchOn;

    const nearEntrance = (Math.abs(player.pos.z + 115) < 8 && player.pos.y < 20)
      || (Math.hypot(player.pos.x - 7.3, player.pos.z + 70) < 6);
    haze.material.uniforms.uTime.value = time;
    haze.material.uniforms.uAmt.value = nearEntrance ? 1 : 0;
    haze.position.copy(camera.position).addScaledVector(fwd, 1.1);
    haze.quaternion.copy(camera.quaternion);
    haze.visible = nearEntrance;
  }

  return { update, dust, flame, haze };
}
