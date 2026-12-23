import * as THREE from 'three';
import { TERRAIN, terrainHeight, createRun, stepRun } from './physics.js';
import { createCameraRig } from './camera.js';

const formatTime = (seconds) => {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, '0')}`;
};

const container = document.querySelector('#scene');
const loadingEl = document.querySelector('[data-loading]');
const finishEl = document.querySelector('[data-finish]');
const finishTimeEl = document.querySelector('[data-finish-time]');
const errorEl = document.querySelector('[data-error]');
const errorMessageEl = document.querySelector('[data-error-message]');
const pauseMenuEl = document.querySelector('[data-pause-menu]');
const confirmHomeEl = document.querySelector('[data-confirm-home]');
const speedEl = document.querySelector('[data-speed]');
const timeEl = document.querySelector('[data-time]');
const cameraLabelEl = document.querySelector('[data-camera-label]');

const showError = (message) => {
  loadingEl.hidden = true;
  finishEl.hidden = true;
  errorMessageEl.textContent = message;
  errorEl.hidden = false;
};

const start = (renderer) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0e1622');
  scene.fog = new THREE.Fog('#0e1622', 70, 340);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 600);
  const cameraRig = createCameraRig(camera);

  scene.add(new THREE.HemisphereLight('#bcd7ff', '#2a3542', 1.1));
  const sun = new THREE.DirectionalLight('#ffe8c4', 1.6);
  sun.position.set(-80, 120, -60);
  scene.add(sun);

  const terrainGeometry = new THREE.PlaneGeometry(TERRAIN.width, TERRAIN.length, 80, 420);
  terrainGeometry.rotateX(-Math.PI / 2);
  terrainGeometry.translate(0, 0, TERRAIN.length / 2);
  const terrainPositions = terrainGeometry.attributes.position;
  for (let i = 0; i < terrainPositions.count; i += 1) {
    terrainPositions.setY(i, terrainHeight(terrainPositions.getX(i), terrainPositions.getZ(i)));
  }
  terrainGeometry.computeVertexNormals();
  const terrain = new THREE.Mesh(
    terrainGeometry,
    new THREE.MeshStandardMaterial({ color: '#dfe9f2', roughness: 0.95, flatShading: true }),
  );
  scene.add(terrain);

  const obstacles = [];

  const trunkGeometry = new THREE.CylinderGeometry(0.22, 0.32, 1.4, 6);
  const crownGeometry = new THREE.ConeGeometry(1.5, 4.2, 7);
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: '#3a2f28', roughness: 1 });
  const crownMaterial = new THREE.MeshStandardMaterial({ color: '#1d3a34', roughness: 1, flatShading: true });
  for (let i = 0; i < 170; i += 1) {
    const x = (Math.random() - 0.5) * (TERRAIN.width - 16);
    const z = 24 + Math.random() * (TERRAIN.length - 60);
    if (z < 40 && Math.abs(x) < 12) continue;
    const tree = new THREE.Group();
    const scale = 0.7 + Math.random() * 0.8;
    const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
    trunk.position.y = 0.7 * scale;
    const crown = new THREE.Mesh(crownGeometry, crownMaterial);
    crown.position.y = (1.4 + 2.1) * scale;
    tree.add(trunk, crown);
    tree.scale.setScalar(scale);
    tree.position.set(x, terrainHeight(x, z), z);
    scene.add(tree);
    obstacles.push({ x, z, radius: 0.6 * scale });
  }

  const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
  const rockMaterial = new THREE.MeshStandardMaterial({ color: '#6b7683', roughness: 1, flatShading: true });
  for (let i = 0; i < 36; i += 1) {
    const x = (Math.random() - 0.5) * (TERRAIN.width - 16);
    const z = 30 + Math.random() * (TERRAIN.length - 70);
    const rock = new THREE.Mesh(rockGeometry, rockMaterial);
    const scale = 0.4 + Math.random() * 1.1;
    rock.scale.set(scale, scale * 0.7, scale);
    rock.position.set(x, terrainHeight(x, z) + scale * 0.3, z);
    rock.rotation.set(Math.random(), Math.random(), Math.random());
    scene.add(rock);
    obstacles.push({ x, z, radius: scale * 0.9 });
  }

  const gate = new THREE.Group();
  const poleGeometry = new THREE.CylinderGeometry(0.18, 0.18, 5, 8);
  const poleMaterial = new THREE.MeshStandardMaterial({ color: '#131923', roughness: 0.6 });
  for (const side of [-1, 1]) {
    const pole = new THREE.Mesh(poleGeometry, poleMaterial);
    pole.position.set(side * 6, 2.5, 0);
    gate.add(pole);
  }
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(12.6, 1.1, 0.25),
    new THREE.MeshStandardMaterial({ color: '#a9e2ff', emissive: '#a9e2ff', emissiveIntensity: 0.35 }),
  );
  banner.position.y = 5;
  gate.add(banner);
  gate.position.set(0, terrainHeight(0, TERRAIN.finishZ), TERRAIN.finishZ);
  scene.add(gate);

  const player = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.34, 0.75, 4, 8),
    new THREE.MeshStandardMaterial({ color: '#ff7a59', roughness: 0.7 }),
  );
  body.position.y = 1.15;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 16, 12),
    new THREE.MeshStandardMaterial({ color: '#f4f7fb', roughness: 0.4 }),
  );
  head.position.y = 1.95;
  const skiGeometry = new THREE.BoxGeometry(0.12, 0.05, 1.9);
  const skiMaterial = new THREE.MeshStandardMaterial({ color: '#131923', roughness: 0.5 });
  for (const side of [-1, 1]) {
    const ski = new THREE.Mesh(skiGeometry, skiMaterial);
    ski.position.set(side * 0.18, 0.06, 0.15);
    player.add(ski);
  }
  player.add(body, head);
  player.rotation.order = 'YXZ';
  scene.add(player);

  const state = createRun();
  const input = { throttle: false, brake: false, left: false, right: false };
  let paused = false;
  let cameraBlend = 0;
  let cameraTarget = 0;

  const keyMap = {
    KeyW: 'throttle',
    ArrowUp: 'throttle',
    KeyS: 'brake',
    ArrowDown: 'brake',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
  };

  const clearInput = () => {
    input.throttle = false;
    input.brake = false;
    input.left = false;
    input.right = false;
    document.querySelectorAll('[data-input].is-active').forEach((button) => button.classList.remove('is-active'));
  };

  const setPaused = (value) => {
    if (state.finished) return;
    paused = value;
    pauseMenuEl.hidden = !paused;
    if (paused) clearInput();
  };

  const toggleCamera = () => {
    cameraTarget = cameraTarget === 0 ? 1 : 0;
    cameraLabelEl.textContent = cameraTarget === 1 ? '1. Person' : '3. Person';
  };

  const reset = () => {
    Object.assign(state, createRun());
    finishEl.hidden = true;
    pauseMenuEl.hidden = true;
    confirmHomeEl.hidden = true;
    paused = false;
    clearInput();
    cameraRig.reset(state, cameraBlend);
  };

  document.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') {
      event.preventDefault();
      if (!confirmHomeEl.hidden) {
        confirmHomeEl.hidden = true;
        pauseMenuEl.hidden = false;
      } else if (!state.finished) {
        setPaused(!paused);
      }
      return;
    }
    if (event.code === 'KeyC') {
      toggleCamera();
      return;
    }
    if (event.code === 'KeyR') {
      reset();
      return;
    }
    if (paused) return;
    const name = keyMap[event.code];
    if (!name) return;
    event.preventDefault();
    input[name] = true;
  });

  document.addEventListener('keyup', (event) => {
    const name = keyMap[event.code];
    if (name) input[name] = false;
  });

  document.querySelector('[data-pause]')?.addEventListener('click', () => setPaused(!paused));
  document.querySelector('[data-camera]')?.addEventListener('click', toggleCamera);
  document.querySelector('[data-resume]')?.addEventListener('click', () => setPaused(false));
  document.querySelector('[data-restart-menu]')?.addEventListener('click', reset);
  document.querySelector('[data-restart]')?.addEventListener('click', reset);
  document.querySelector('[data-home]')?.addEventListener('click', () => {
    pauseMenuEl.hidden = true;
    confirmHomeEl.hidden = false;
  });
  document.querySelector('[data-confirm-no]')?.addEventListener('click', () => {
    confirmHomeEl.hidden = true;
    pauseMenuEl.hidden = false;
  });
  document.querySelector('[data-confirm-yes]')?.addEventListener('click', () => {
    window.location.href = 'index.html';
  });

  document.querySelectorAll('[data-input]').forEach((button) => {
    const name = button.dataset.input;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (paused) return;
      button.setPointerCapture(event.pointerId);
      input[name] = true;
      button.classList.add('is-active');
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, () => {
        input[name] = false;
        button.classList.remove('is-active');
      });
    }
  });

  const clock = new THREE.Clock();

  reset();
  loadingEl.hidden = true;

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);

    if (!state.finished && !paused) {
      const blendStep = dt / 0.6;
      if (cameraBlend < cameraTarget) cameraBlend = Math.min(cameraBlend + blendStep, cameraTarget);
      else if (cameraBlend > cameraTarget) cameraBlend = Math.max(cameraBlend - blendStep, cameraTarget);

      stepRun(state, input, dt, obstacles);

      if (state.finished) {
        finishTimeEl.textContent = formatTime(state.time);
        finishEl.hidden = false;
      }

      player.position.set(state.x, terrainHeight(state.x, state.z), state.z);
      player.rotation.y = state.heading;
      player.rotation.x = THREE.MathUtils.lerp(player.rotation.x, state.stun > 0 ? 1.25 : 0, 0.12);
      const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      const steerAuthority = Math.min(Math.abs(state.speed) / 6, 1);
      player.rotation.z = THREE.MathUtils.lerp(player.rotation.z, -steerInput * 0.35 * steerAuthority, 0.15);

      cameraRig.update(state, dt, cameraBlend);

      const kmh = Math.round(Math.abs(state.speed) * 3.6);
      speedEl.textContent = state.speed < -0.3 ? `↩ ${kmh}` : String(kmh);
      timeEl.textContent = formatTime(state.time);
    }

    renderer.render(scene, camera);
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
};

try {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);
  start(renderer);
} catch (error) {
  showError(error instanceof Error ? error.message : 'WebGL konnte nicht initialisiert werden.');
}
