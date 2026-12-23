import * as THREE from 'three';

export function createRenderer(canvasParent, onError) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    onError('WebGL could not start (' + (e.message || e) + '). Please try a browser with hardware acceleration enabled.');
    throw e;
  }
  const gl = renderer.getContext();
  if (!gl) {
    onError('WebGL is not available in this browser.');
    throw new Error('no webgl');
  }
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = false;
  canvasParent.appendChild(renderer.domElement);
  return renderer;
}

export function createSceneAndCamera() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x2a2018, 40, 700);
  const camera = new THREE.PerspectiveCamera(71, innerWidth / innerHeight, 0.08, 4000);
  return { scene, camera };
}

export function bindResize(renderer, camera) {
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
}
