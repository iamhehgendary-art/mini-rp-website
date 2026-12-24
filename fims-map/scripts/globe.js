// Сцена Three.js: камера, освещение, глобус и подсветка выбранной территории.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MAP_W, MAP_H } from './territories.js';

const GLOBE_COLOR = '#555555';
const OCEAN_COLOR = '#2b2b2b';

export function createGlobe(container, map) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(OCEAN_COLOR);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, {
    enableDamping: true,
    dampingFactor: 0.08,
    autoRotate: true,
    autoRotateSpeed: 1.2,
    minDistance: 1.5,
    maxDistance: 8,
    enablePan: false,
  });

  const canvas = document.createElement('canvas');
  canvas.width = 4096;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Не удалось создать 2D-контекст текстуры глобуса');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  function highlight(country) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = OCEAN_COLOR;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(map.image, 0, 0, canvas.width, canvas.height);

    if (country) {
      ctx.scale(canvas.width / MAP_W, canvas.height / MAP_H);
      for (const part of country.parts) {
        ctx.fillStyle = part.pattern ? createHatch(part.pattern) : country.color;
        ctx.fill(part.path, 'evenodd');
      }
    }
    texture.needsUpdate = true;
  }

  function createHatch(svgPath) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 24;
    const tileContext = tile.getContext('2d');
    tileContext.strokeStyle = svgPath.getAttribute('stroke') || '#ffffff';
    tileContext.lineWidth = Number(svgPath.getAttribute('stroke-width')) || 1;
    tileContext.stroke(new Path2D(svgPath.getAttribute('d')));
    return ctx.createPattern(tile, 'repeat');
  }

  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(1, 128, 96),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8, metalness: 0 }),
  );
  const outline = new THREE.Mesh(
    new THREE.SphereGeometry(1.012, 96, 64),
    new THREE.MeshBasicMaterial({
      color: 0x777777,
      transparent: true,
      opacity: 0.12,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );

  const light = new THREE.DirectionalLight(0xffffff, 1.15);
  light.position.set(3, 3, 5);
  scene.add(
    sphere,
    outline,
    light,
    new THREE.HemisphereLight(0xffffff, 0x444444, 0.55),
    new THREE.AmbientLight(0xffffff, 0.35),
  );

  function resize() {
    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);

    // На узких экранах отодвигаем камеру, чтобы глобус целиком помещался.
    const distance = Math.min(8, 3.8 / Math.min(1, camera.aspect * 1.15));
    camera.position.setLength(distance);
  }

  camera.position.set(0, 0, 3.8);
  window.addEventListener('resize', resize, { passive: true });
  resize();
  highlight(null);

  const projected = new THREE.Vector3();
  const cameraDirection = new THREE.Vector3();
  function project(point) {
    projected.fromArray(point);
    cameraDirection.copy(camera.position).normalize();
    const visible = projected.dot(cameraDirection) > 0;
    projected.project(camera);

    const width = renderer.domElement.clientWidth || window.innerWidth;
    const height = renderer.domElement.clientHeight || window.innerHeight;
    const x = (projected.x + 1) * 0.5 * width;
    const y = (1 - projected.y) * 0.5 * height;
    return {
      x,
      y,
      visible: visible && Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1,
    };
  }

  const raycaster = new THREE.Raycaster();
  const hitContext = document.createElement('canvas').getContext('2d');
  function pick(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    raycaster.setFromCamera(new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2,
    ), camera);

    const hit = raycaster.intersectObject(sphere, false)[0];
    if (!hit?.uv) return null;

    const x = hit.uv.x * MAP_W;
    const y = (1 - hit.uv.y) * MAP_H;
    // Общие территории идут после основных и поэтому имеют приоритет.
    for (let i = map.parts.length - 1; i >= 0; i--) {
      const part = map.parts[i];
      if (hitContext.isPointInPath(part.path, x, y, 'evenodd')) return part.country;
    }
    return null;
  }

  function render() {
    controls.update();
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
  }

  return { canvas: renderer.domElement, controls, highlight, project, pick, render };
}
