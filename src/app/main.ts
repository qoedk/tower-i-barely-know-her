import * as THREE from 'three';

// Walking skeleton (Phase 0): one flat-shaded isometric cube on a gradient.
const canvas = document.getElementById('stage') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
const bg = document.createElement('canvas');
bg.width = 2;
bg.height = 256;
const g = bg.getContext('2d')!;
const grad = g.createLinearGradient(0, 0, 0, 256);
grad.addColorStop(0, '#2E7F9F');
grad.addColorStop(1, '#F4EFE6');
g.fillStyle = grad;
g.fillRect(0, 0, 2, 256);
scene.background = new THREE.CanvasTexture(bg);

const camera = new THREE.OrthographicCamera(-4, 4, 4, -4, 0.1, 100);
const pitch = Math.atan(1 / Math.SQRT2); // 35.264°
const dist = 20;
camera.position.set(
  dist * Math.cos(pitch) * Math.sin(Math.PI / 4),
  dist * Math.sin(pitch),
  dist * Math.cos(pitch) * Math.cos(Math.PI / 4),
);
camera.lookAt(0, 0, 0);

// Three-tone shading baked per face: top lighter, left base, right darker.
const geo = new THREE.BoxGeometry(2, 2, 2).toNonIndexed();
const base = new THREE.Color('#C8623F');
const top = base.clone().offsetHSL(0, 0, 0.08);
const dark = base.clone().offsetHSL(0, 0, -0.12);
const normals = geo.getAttribute('normal');
const colors = new Float32Array(normals.count * 3);
for (let i = 0; i < normals.count; i++) {
  const c = normals.getY(i) > 0.5 ? top : normals.getX(i) > 0.5 ? dark : base;
  colors.set([c.r, c.g, c.b], i * 3);
}
geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
const cube = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }));
scene.add(cube);

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  const aspect = w / h;
  const half = 3.5;
  camera.left = -half * aspect;
  camera.right = half * aspect;
  camera.top = half;
  camera.bottom = -half;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

function frame(t: number): void {
  cube.position.y = Math.sin(t / 1400) * 0.08;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.documentElement.dataset.booted = '1';
