import * as THREE from 'three';
import {
  TERRAIN,
  terrainHeight,
  createRun,
  stepRun,
  rampHeightAt,
  railCenterAt,
  surfaceCenterAt,
  RAMP_SHOULDER,
} from './physics.js';
import { createCameraRig } from './camera.js';
import { createWorld, PISTE_HALF_WIDTH, PISTE_OPTIONS, centerX, getPisteLabel } from './world.js';
import { createAudio } from './audio.js';
import { createMinimap, getNavigationInfo } from './minimap.js';
import { createSnowMaterial, surfaceTypeAt } from './snow.js';
import { createTrackSystem, createSnowSpray } from './effects.js';
import { getChallenge, getChallengeProgress, isChallengeComplete, formatChallengeProgress } from './challenges.js';
import { MODE_TUNING } from './sport-tuning.js';
import { getMap, MAP_OPTIONS } from './maps.js';
import { getRotationGuidance } from './rotation-guidance.js';
import { getSkiCarvePose } from './ski-style.js';
import { createSnowWeather } from './snow-weather.js';
import { createCharacterRig } from './characters.js';
import { attachRiderHeadEquipment, createModelInstance, createRiderAnimation, fitModelToHeight, loadModelAssets, poseRiderModel, prepareGoggleModel, prepareRiderModel } from './models.js';

const formatTime = (seconds) => {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, '0')}`;
};

// Rider models have their boot soles slightly below the origin; this keeps the character planted on the snow.
const RIDER_GROUND_OFFSET = 0.12;

const trickBonusPoints = (trick) => {
  const spin = trick.match(/(\d+)° Spin/);
  const flips = trick.match(/(\d+)× Flip/);
  let points = 100;
  if (spin) points += Number(spin[1]) * 2;
  if (trick.includes('Flip')) points += flips ? Number(flips[1]) * 400 : 400;
  if (/Mute|Indy|Method|Melon|Stalefish/.test(trick)) points += 250;
  if (/Boardslide|Lipslide/.test(trick)) points += 200;
  return points;
};

const createRampGeometry = (ramp, mapId = 'alpine') => {
  const positions = [];
  const indices = [];
  const lengthSegments = Math.max(16, Math.ceil(ramp.length * 2));
  const widthSegments = 10;
  const row = widthSegments + 1;
  const totalWidth = ramp.width + RAMP_SHOULDER * 2;

  const addVertex = (x, z, lift) => {
    const index = positions.length / 3;
    positions.push(x, terrainHeight(x, z, mapId) + lift, z);
    return index;
  };
  const addQuad = (a, b, c, d) => indices.push(a, b, c, b, d, c);

  for (let iz = 0; iz <= lengthSegments; iz += 1) {
    const z = ramp.z + (iz / lengthSegments) * ramp.length;
    const center = surfaceCenterAt(ramp, z);
    for (let ix = 0; ix <= widthSegments; ix += 1) {
      const x = center + (ix / widthSegments - 0.5) * totalWidth;
      addVertex(x, z, rampHeightAt(ramp, z, x) + 0.02);
    }
  }
  for (let iz = 0; iz < lengthSegments; iz += 1) {
    for (let ix = 0; ix < widthSegments; ix += 1) {
      const a = iz * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      addQuad(a, c, b, d);
    }
  }

  for (const ix of [0, widthSegments]) {
    const bottom = [];
    for (let iz = 0; iz <= lengthSegments; iz += 1) {
      const z = ramp.z + (iz / lengthSegments) * ramp.length;
      const center = surfaceCenterAt(ramp, z);
      const x = center + (ix / widthSegments - 0.5) * totalWidth;
      bottom.push(addVertex(x, z, -0.08));
    }
    for (let iz = 0; iz < lengthSegments; iz += 1) {
      const topA = iz * row + ix;
      const topB = (iz + 1) * row + ix;
      addQuad(topA, bottom[iz], topB, bottom[iz + 1]);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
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
const gatesEl = document.querySelector('[data-gates]');
const bestTimeEl = document.querySelector('[data-best-time]');
const newBestEl = document.querySelector('[data-new-best]');
const trickEl = document.querySelector('[data-trick]');
const muteEl = document.querySelector('[data-mute]');
const muteLabelEl = document.querySelector('[data-mute-label]');
const fpsEl = document.querySelector('[data-fps]');
const fpsWrapperEl = document.querySelector('[data-fps-wrapper]');
const fpsToggleEl = document.querySelector('[data-fps-toggle]');
const fpsToggleLabelEl = document.querySelector('[data-fps-toggle-label]');
const minimapEl = document.querySelector('[data-minimap]');
const mapOverlayEl = document.querySelector('[data-map-overlay]');
const mapCloseEl = document.querySelector('[data-map-close]');
const pisteLabelEl = document.querySelector('[data-piste-label]');
const navigationEl = document.querySelector('[data-navigation]');
const controlSchemeEl = document.querySelector('[data-control-scheme]');
const controlSensitivityEl = document.querySelector('[data-control-sensitivity]');
const sensitivityLabelEl = document.querySelector('[data-sensitivity-label]');
const joystickEl = document.querySelector('[data-joystick]');
const joystickKnobEl = document.querySelector('[data-joystick-knob]');
const tiltStatusEl = document.querySelector('[data-tilt-status]');
const tiltHintEl = document.querySelector('[data-tilt-hint]');
const trickControlsEl = document.querySelector('[data-trick-controls]');
const trickButtons = [...document.querySelectorAll('[data-input^="grab"]')];
const bonusEl = document.querySelector('[data-bonus]');
const challengeCardEl = document.querySelector('[data-challenge-card]');
const challengeTitleEl = document.querySelector('[data-challenge-title]');
const challengeDescriptionEl = document.querySelector('[data-challenge-description]');
const challengeProgressEl = document.querySelector('[data-challenge-progress]');
const challengeRecordEl = document.querySelector('[data-challenge-record]');
const challengeResultEl = document.querySelector('[data-challenge-result]');
const tutorialEl = document.querySelector('[data-tutorial]');
const tutorialTitleEl = document.querySelector('[data-tutorial-title]');
const tutorialCopyEl = document.querySelector('[data-tutorial-copy]');
const tutorialStepEl = document.querySelector('[data-tutorial-step]');
const tutorialNextEl = document.querySelector('[data-tutorial-next]');
const rotationHudEl = document.querySelector('[data-rotation-hud]');
const rotationFlipEl = document.querySelector('[data-rotation-flip]');
const rotationSpinEl = document.querySelector('[data-rotation-spin]');
const rotationAdviceEl = document.querySelector('[data-rotation-advice]');
const mapLabelEl = document.querySelector('[data-map-label]');

const query = new URLSearchParams(window.location.search);
let savedCharacter = null;
try {
  savedCharacter = window.localStorage.getItem('ass-preferred-character');
} catch {}
const requestedMode = query.get('mode');
let currentMode = requestedMode === 'ski' || requestedMode === 'snowboard'
  ? requestedMode
  : savedCharacter === 'ski' || savedCharacter === 'snowboard'
    ? savedCharacter
    : document.body.dataset.mode === 'snowboard' ? 'snowboard' : 'ski';
const requestedPiste = query.get('piste');
let currentPiste = PISTE_OPTIONS.some((option) => option.id === requestedPiste) ? requestedPiste : 'park';
let savedMap = null;
try { savedMap = window.localStorage.getItem('ass-preferred-map'); } catch {}
const requestedMap = query.get('map');
let currentMap = MAP_OPTIONS.some((option) => option.id === requestedMap)
  ? requestedMap
  : MAP_OPTIONS.some((option) => option.id === savedMap) ? savedMap : 'alpine';
if (mapLabelEl) mapLabelEl.textContent = getMap(currentMap).label;

const audio = createAudio();
document.addEventListener('keydown', () => audio.start(), { once: true });
document.addEventListener('pointerdown', () => audio.start(), { once: true });
const updateSoundSetting = () => {
  const muted = audio.isMuted();
  if (muteLabelEl) muteLabelEl.textContent = muted ? 'Aus' : 'An';
  muteEl?.setAttribute('aria-pressed', String(!muted));
};
muteEl?.addEventListener('click', () => {
  audio.start();
  audio.toggleMuted();
  updateSoundSetting();
});
updateSoundSetting();

let showFps = false;
try {
  showFps = window.localStorage.getItem('ass-show-fps') === 'true';
} catch {
  showFps = false;
}
const updateFpsSetting = () => {
  if (fpsWrapperEl) fpsWrapperEl.hidden = !showFps;
  if (fpsToggleLabelEl) fpsToggleLabelEl.textContent = showFps ? 'An' : 'Aus';
  fpsToggleEl?.setAttribute('aria-pressed', String(showFps));
};
fpsToggleEl?.addEventListener('click', () => {
  showFps = !showFps;
  try {
    window.localStorage.setItem('ass-show-fps', String(showFps));
  } catch {}
  updateFpsSetting();
});
updateFpsSetting();

const CONTROL_SCHEMES = new Set(['buttons', 'joystick', 'tilt']);
let controlScheme = 'buttons';
try {
  const savedScheme = window.localStorage.getItem('ass-control-scheme');
  if (CONTROL_SCHEMES.has(savedScheme)) controlScheme = savedScheme;
} catch {}
let tiltStatus = 'Neutral halten und das Handy neigen.';
let tiltPermissionRequested = false;
let resetControls = () => {};
let controlSensitivity = 1;
try {
  const savedSensitivity = Number.parseFloat(window.localStorage.getItem('ass-control-sensitivity'));
  if (Number.isFinite(savedSensitivity) && savedSensitivity >= 0.5 && savedSensitivity <= 2) {
    controlSensitivity = savedSensitivity;
  }
} catch {}

const updateSensitivityUI = () => {
  if (controlSensitivityEl) controlSensitivityEl.value = String(controlSensitivity);
  if (sensitivityLabelEl) sensitivityLabelEl.textContent = controlSensitivity.toFixed(1);
};

controlSensitivityEl?.addEventListener('input', () => {
  const value = Number.parseFloat(controlSensitivityEl.value);
  if (!Number.isFinite(value)) return;
  controlSensitivity = Math.min(2, Math.max(0.5, value));
  try {
    window.localStorage.setItem('ass-control-sensitivity', String(controlSensitivity));
  } catch {}
  resetControls();
  updateSensitivityUI();
});
updateSensitivityUI();

const updateTiltStatus = () => {
  if (tiltStatusEl) {
    tiltStatusEl.hidden = controlScheme !== 'tilt';
    tiltStatusEl.textContent = tiltStatus;
  }
  if (tiltHintEl) tiltHintEl.hidden = controlScheme !== 'tilt';
};

const requestTiltPermission = async () => {
  if (tiltPermissionRequested) return;
  tiltPermissionRequested = true;
  if (typeof DeviceOrientationEvent === 'undefined') {
    tiltStatus = 'Neigung wird von diesem Browser nicht unterstützt.';
    updateTiltStatus();
    return;
  }
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      const permission = await DeviceOrientationEvent.requestPermission();
      tiltStatus = permission === 'granted' ? 'Neigung aktiv.' : 'Neigung wurde nicht erlaubt.';
      if (permission !== 'granted') tiltPermissionRequested = false;
    } catch {
      tiltStatus = 'Neigung konnte nicht aktiviert werden.';
      tiltPermissionRequested = false;
    }
  } else {
    tiltStatus = 'Neigung aktiv. Neutral halten.';
  }
  updateTiltStatus();
};

document.addEventListener('pointerdown', () => {
  if (controlScheme === 'tilt') requestTiltPermission();
}, { once: true });

const updateControlSchemeUI = () => {
  document.body.dataset.controlScheme = controlScheme;
  if (controlSchemeEl) controlSchemeEl.value = controlScheme;
  if (joystickEl) joystickEl.hidden = controlScheme !== 'joystick';
  updateTiltStatus();
};

controlSchemeEl?.addEventListener('change', () => {
  if (!CONTROL_SCHEMES.has(controlSchemeEl.value)) return;
  controlScheme = controlSchemeEl.value;
  try {
    window.localStorage.setItem('ass-control-scheme', controlScheme);
  } catch {}
  resetControls();
  updateControlSchemeUI();
  if (controlScheme === 'tilt') requestTiltPermission();
});
updateControlSchemeUI();

const getBestTime = () => {
  try {
    const value = window.localStorage.getItem(`ass-${currentMode}-best-time`);
    return value === null ? null : Number.parseFloat(value);
  } catch {
    return null;
  }
};

const saveBestTime = (time) => {
  try {
    window.localStorage.setItem(`ass-${currentMode}-best-time`, String(time));
  } catch {
    return;
  }
};

const showError = (message) => {
  loadingEl.hidden = true;
  finishEl.hidden = true;
  errorMessageEl.textContent = message;
  errorEl.hidden = false;
};

const start = (renderer, assets = {}) => {
  const environment = getMap(currentMap);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(environment.skyTop);
  scene.fog = new THREE.FogExp2(environment.fog, 0.0035);
  const snowWeather = createSnowWeather(scene, currentMap, {
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    coarsePointer: window.matchMedia('(pointer: coarse)').matches,
  });

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const environmentScene = new THREE.Scene();
  environmentScene.background = new THREE.Color(environment.skyTop);
  const environmentSun = new THREE.Mesh(
    new THREE.SphereGeometry(20, 16, 8),
    new THREE.MeshBasicMaterial({ color: environment.sun }),
  );
  environmentSun.position.set(-30, 20, -30);
  environmentScene.add(environmentSun);
  scene.environment = pmremGenerator.fromScene(environmentScene, 0.04).texture;
  environmentSun.geometry.dispose();
  environmentSun.material.dispose();
  pmremGenerator.dispose();

  const skyGeometry = new THREE.SphereGeometry(420, 16, 12);
  const skyColors = [];
  const skyPositions = skyGeometry.attributes.position;
  const skyTop = new THREE.Color(environment.skyTop);
  const skyBottom = new THREE.Color(environment.skyHorizon);
  for (let i = 0; i < skyPositions.count; i += 1) {
    const t = Math.max(0, skyPositions.getY(i) / 420);
    const color = skyBottom.clone().lerp(skyTop, Math.pow(t, 0.6));
    skyColors.push(color.r, color.g, color.b);
  }
  skyGeometry.setAttribute('color', new THREE.Float32BufferAttribute(skyColors, 3));
  const sky = new THREE.Mesh(
    skyGeometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }),
  );
  scene.add(sky);

  // Distant opaque low-poly mountain silhouettes: visual backdrop only, no colliders.
  const nearPeakGeometry = new THREE.ConeGeometry(34, 76, 5, 1);
  const farPeakGeometry = new THREE.ConeGeometry(48, 96, 5, 1);
  const nearPeakMaterial = new THREE.MeshBasicMaterial({ color: environment.mountain });
  const farPeakMaterial = new THREE.MeshBasicMaterial({ color: environment.farMountain });
  const nearPeaks = new THREE.InstancedMesh(nearPeakGeometry, nearPeakMaterial, 40);
  const farPeaks = new THREE.InstancedMesh(farPeakGeometry, farPeakMaterial, 20);
  const peakTransform = new THREE.Object3D();
  let nearPeakIndex = 0;
  let farPeakIndex = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 20; i += 1) {
      const z = -120 + i * 96;
      const x = side * (166 + (i % 3) * 7);
      const scale = 0.72 + ((i * 7) % 9) / 20;
      peakTransform.position.set(x, terrainHeight(x, z, currentMap) + 34 * scale, z);
      peakTransform.scale.set(0.9 + (i % 4) * 0.16, scale, 0.72 + (i % 3) * 0.18);
      peakTransform.rotation.set(0, (i % 5) * 0.28, 0);
      peakTransform.updateMatrix();
      nearPeaks.setMatrixAt(nearPeakIndex++, peakTransform.matrix);
    }
    for (let i = 0; i < 10; i += 1) {
      const z = -180 + i * 190;
      const x = side * (270 + (i % 2) * 15);
      const scale = 0.85 + (i % 4) * 0.13;
      peakTransform.position.set(x, terrainHeight(x, z, currentMap) + 42 * scale, z);
      peakTransform.scale.set(1.1, scale, 0.9);
      peakTransform.rotation.set(0, (i % 4) * 0.35, 0);
      peakTransform.updateMatrix();
      farPeaks.setMatrixAt(farPeakIndex++, peakTransform.matrix);
    }
  }
  nearPeaks.instanceMatrix.needsUpdate = true;
  farPeaks.instanceMatrix.needsUpdate = true;
  scene.add(nearPeaks, farPeaks);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 600);
  const cameraRig = createCameraRig(camera);

  // Alpine lighting: low winter sun, cool sky bounce
  scene.add(new THREE.HemisphereLight(environment.fill, '#3a4a5e', 0.7));
  const sun = new THREE.DirectionalLight(environment.sun, 2.2);
  sun.position.set(-120, 40, -80); // low sun angle for long shadows
  sun.castShadow = true;
  sun.shadow.mapSize.set(window.matchMedia('(pointer: coarse)').matches ? 1024 : 2048, window.matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
  sun.shadow.camera.left = -50;
  sun.shadow.camera.right = 50;
  sun.shadow.camera.top = 50;
  sun.shadow.camera.bottom = -50;
  sun.shadow.camera.far = 300;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 3;
  scene.add(sun);
  scene.add(sun.target);

  // Cool fill light from the sky opposite the sun
  const fillLight = new THREE.DirectionalLight(environment.fill, 0.3);
  fillLight.position.set(80, 60, 40);
  scene.add(fillLight);

  const terrainGeometry = new THREE.PlaneGeometry(TERRAIN.width, TERRAIN.length, 80, 420);
  terrainGeometry.rotateX(-Math.PI / 2);
  terrainGeometry.translate(0, 0, TERRAIN.length / 2);
  const terrainPositions = terrainGeometry.attributes.position;
  for (let i = 0; i < terrainPositions.count; i += 1) {
    terrainPositions.setY(i, terrainHeight(terrainPositions.getX(i), terrainPositions.getZ(i), currentMap));
  }
  terrainGeometry.computeVertexNormals();
  const snow = createSnowMaterial({ color: environment.snow });
  const terrain = new THREE.Mesh(terrainGeometry, snow.material);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Snow spray + track effects
  const trackSystem = createTrackSystem(scene);
  const snowSpray = createSnowSpray(scene);

  const baseWorld = createWorld('park', currentMap);
  const obstacles = [];

  const trunkGeometry = new THREE.CylinderGeometry(0.22, 0.32, 1.4, 6);
  const crownGeometry = new THREE.ConeGeometry(1.5, 4.2, 7);
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: '#3a2f28', roughness: 1 });
  const crownMaterial = new THREE.MeshStandardMaterial({ color: '#1d3a34', roughness: 1, flatShading: true });
  const treeAssets = [assets.treePine, assets.treeBirch].filter(Boolean);
  baseWorld.trees.forEach(({ x, z, scale }, index) => {
    let tree;
    if (treeAssets.length) {
      tree = createModelInstance(treeAssets[index % treeAssets.length], {
        rotation: [0, index * 1.7, 0],
        target: { axis: 'y', value: 4.2 * scale },
        position: [x, terrainHeight(x, z, currentMap), z],
        anchor: 'bottom',
      });
    } else {
      tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
      trunk.position.y = 0.7 * scale;
      trunk.castShadow = true;
      const crown = new THREE.Mesh(crownGeometry, crownMaterial);
      crown.position.y = (1.4 + 2.1) * scale;
      crown.castShadow = true;
      tree.add(trunk, crown);
      tree.scale.setScalar(scale);
      tree.position.set(x, terrainHeight(x, z, currentMap), z);
    }
    scene.add(tree);
    obstacles.push({ x, z, radius: 0.6 * scale });
  });

  const gatePostGeometry = new THREE.CylinderGeometry(0.1, 0.1, 3, 8);
  const gatePostMaterial = new THREE.MeshStandardMaterial({ color: '#131923', roughness: 0.6 });
  const gateBarMaterial = new THREE.MeshStandardMaterial({ color: '#a9e2ff', emissive: '#a9e2ff', emissiveIntensity: 0.3 });
  const baseObstacles = [...obstacles];

  const markerPositions = [];
  for (const side of [-1, 1]) {
    for (let z = 20; z < TERRAIN.length - 20; z += 12) {
      markerPositions.push({ x: centerX(z) + side * PISTE_HALF_WIDTH, z });
    }
  }
  const markerGeometry = new THREE.CylinderGeometry(0.07, 0.07, 1.4, 5);
  const markerMaterial = new THREE.MeshStandardMaterial({ color: '#ffd700' });
  const markers = new THREE.InstancedMesh(markerGeometry, markerMaterial, markerPositions.length);
  const markerDummy = new THREE.Object3D();
  markerPositions.forEach((position, index) => {
    markerDummy.position.set(position.x, terrainHeight(position.x, position.z, currentMap) + 0.7, position.z);
    markerDummy.updateMatrix();
    markers.setMatrixAt(index, markerDummy.matrix);
  });
  scene.add(markers);

  const gate = new THREE.Group();
  const poleGeometry = new THREE.CylinderGeometry(0.18, 0.18, 5, 8);
  const poleMaterial = new THREE.MeshStandardMaterial({ color: '#131923', roughness: 0.6 });
  for (const side of [-1, 1]) {
    if (assets.flag) {
      gate.add(createModelInstance(assets.flag, {
        target: { axis: 'y', value: 5 },
        position: [side * 6, 0, 0],
        anchor: 'bottom',
      }));
    } else {
      const pole = new THREE.Mesh(poleGeometry, poleMaterial);
      pole.position.set(side * 6, 2.5, 0);
      gate.add(pole);
    }
  }
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(12.6, 1.1, 0.25),
    new THREE.MeshStandardMaterial({ color: '#a9e2ff', emissive: '#a9e2ff', emissiveIntensity: 0.35 }),
  );
  banner.position.y = 5;
  gate.add(banner);
  gate.position.set(centerX(TERRAIN.finishZ), terrainHeight(centerX(TERRAIN.finishZ), TERRAIN.finishZ, currentMap), TERRAIN.finishZ);
  scene.add(gate);

  let player;
  let rider;
  let characterRig = null;
  let equipmentOverlay = null;
  let playerModel = assets.rider?.scene || null;
  let playerMixer = null;
  let updateRiderAnimation = null;
  let riderAnimationTime = 0;

  const pantsMaterial = new THREE.MeshStandardMaterial({ color: '#1a2433', roughness: 0.8 });
  const skinMaterial = new THREE.MeshStandardMaterial({ color: '#e8b48c', roughness: 0.6 });
  const helmetMaterial = new THREE.MeshStandardMaterial({ color: '#f4f7fb', roughness: 0.35 });
  const goggleMaterial = new THREE.MeshPhysicalMaterial({
    color: '#131923',
    roughness: 0.06,
    metalness: 0.85,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.2,
  });
  const bootMaterial = new THREE.MeshStandardMaterial({ color: '#131923', roughness: 0.5 });

  const buildEquipment = (mode, target, realistic = false) => {
    if (mode === 'snowboard') {
      if (assets.snowboard) {
        target.add(createModelInstance(assets.snowboard, {
          rotation: [0, Math.PI / 2, 0],
          dimensions: [0.38, 0.07, 1.5],
          position: [0, 0.01, 0.1],
          anchor: 'bottom',
        }));
      } else {
        const boardMaterial = new THREE.MeshStandardMaterial({ color: '#8e6bff', roughness: 0.5 });
        const board = new THREE.Group();
        const boardMain = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.05, 1.4), boardMaterial);
        boardMain.position.z = 0.1;
        board.add(boardMain);
        for (const end of [-1, 1]) {
          const tip = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.05, 0.4), boardMaterial);
          tip.position.set(0, 0.09, 0.1 + end * 0.85);
          tip.rotation.x = -end * 0.4;
          board.add(tip);
        }
        board.position.y = 0.06;
        target.add(board);
      }
      return;
    }
    if (assets.ski) {
      for (const side of [-1, 1]) {
        const ski = createModelInstance(assets.ski, {
          rotation: [Math.PI / 2, 0, 0],
          dimensions: [0.16, 0.08, 2.1],
          position: [side * 0.18, 0.01, 0.05],
          anchor: 'bottom',
        });
        if (realistic) {
          ski.traverse((child) => {
            if (!child.isMesh) return;
            const materialIsArray = Array.isArray(child.material);
            const materials = (materialIsArray ? child.material : [child.material]).filter(Boolean).map((material) => material.clone());
            child.material = materialIsArray ? materials : materials[0];
            for (const material of materials) {
              material.color.set('#d83a3a');
              material.roughness = 0.42;
              material.needsUpdate = true;
            }
          });
        }
        target.add(ski);
      }
    } else {
      const skiMaterial = new THREE.MeshStandardMaterial({ color: realistic ? '#d83a3a' : '#131923', roughness: 0.5 });
      for (const side of [-1, 1]) {
        const ski = new THREE.Group();
        const skiMain = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 2.1), skiMaterial);
        skiMain.position.z = 0.1;
        const skiTip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.55), skiMaterial);
        skiTip.position.set(0, 0.11, 1.32);
        skiTip.rotation.x = -0.45;
        ski.add(skiMain, skiTip);
        ski.position.set(side * 0.18, 0.06, 0.35);
        target.add(ski);
      }
    }
  };

  const buildPlayer = (mode) => {
    if (trickControlsEl) {
      trickControlsEl.hidden = false;
      trickControlsEl.setAttribute('aria-label', mode === 'ski' ? 'Ski-Tricks' : 'Snowboard-Tricks');
    }
    if (characterRig?.sprite) characterRig.sprite.dispose();
    if (player) scene.remove(player);
    player = new THREE.Group();
    rider = new THREE.Group();
    equipmentOverlay = null;
    updateRiderAnimation = null;
    characterRig = null;

    const completeModel = mode === 'ski' ? assets.skierCharacter : assets.snowboarderCharacter;
    const realisticModel = mode === 'ski' ? assets.skierRealistic : assets.snowboarderRealistic;
    const modelAsset = realisticModel || assets.rider || completeModel;
    playerModel = modelAsset?.scene || null;
    if (playerMixer) {
      playerMixer.stopAllAction();
      playerMixer = null;
    }
    if (playerModel && modelAsset === assets.rider && assets.rider.animations?.length) {
      playerMixer = new THREE.AnimationMixer(playerModel);
      playerMixer.clipAction(assets.rider.animations[0]).play();
    }

    if (!playerModel) {
      try {
        const rig = createCharacterRig(mode);
        characterRig = rig;
        player = rig.group;
        rider = rig.body;
        rig.equipment.visible = false;
        equipmentOverlay = new THREE.Group();
        buildEquipment(mode, equipmentOverlay);
        equipmentOverlay.visible = false;
        player.add(equipmentOverlay);
        updateRiderAnimation = rig.update;
        player.rotation.order = 'YXZ';
        scene.add(player);
        return;
      } catch {
        characterRig = null;
        player = new THREE.Group();
        rider = new THREE.Group();
        equipmentOverlay = null;
        updateRiderAnimation = null;
      }
    }
    buildEquipment(mode, player, Boolean(realisticModel));

    const jacketMaterial = new THREE.MeshStandardMaterial({
      color: mode === 'ski' ? '#ff7a59' : '#2bd9c7',
      roughness: 0.7,
    });

    if (mode === 'ski') {
      for (const side of [-1, 1]) {
        const hipX = side * 0.13;
        const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 4, 8), pantsMaterial);
        thigh.position.set(hipX, 0.68, 0.08);
        thigh.rotation.x = 0.55;
        rider.add(thigh);
        const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.32, 4, 8), pantsMaterial);
        shin.position.set(hipX, 0.32, 0.14);
        shin.rotation.x = -0.25;
        rider.add(shin);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.34), bootMaterial);
        boot.position.set(hipX, 0.1, 0.18);
        rider.add(boot);
      }
    } else {
      for (const zSide of [-1, 1]) {
        const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 4, 8), pantsMaterial);
        thigh.position.set(0, 0.68, zSide * 0.22 + 0.06);
        thigh.rotation.x = zSide * 0.4;
        rider.add(thigh);
        const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.32, 4, 8), pantsMaterial);
        shin.position.set(0, 0.32, zSide * 0.22 + 0.1);
        shin.rotation.x = -zSide * 0.2;
        rider.add(shin);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.34), bootMaterial);
        boot.position.set(0, 0.1, zSide * 0.22 + 0.14);
        rider.add(boot);
      }
    }

    const jacket = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.45, 4, 8), jacketMaterial);
    jacket.position.set(0, 1.12, mode === 'ski' ? 0.12 : 0.04);
    jacket.rotation.x = mode === 'ski' ? 0.35 : 0.25;
    jacket.scale.set(1.12, 1, 0.85);
    rider.add(jacket);

    if (mode === 'ski') {
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.36, 4, 8), jacketMaterial);
        arm.position.set(side * 0.32, 1.12, 0.24);
        arm.rotation.x = 0.95;
        arm.rotation.z = side * 0.15;
        rider.add(arm);
        const glove = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), bootMaterial);
        glove.position.set(side * 0.3, 0.92, 0.44);
        rider.add(glove);
      }
    } else {
      for (const zSide of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.36, 4, 8), jacketMaterial);
        arm.position.set(0.28, 1.12, zSide * 0.24);
        arm.rotation.x = zSide * 0.7;
        arm.rotation.z = -0.5;
        rider.add(arm);
        const glove = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), bootMaterial);
        glove.position.set(0.36, 0.92, zSide * 0.36);
        rider.add(glove);
      }
      rider.rotation.y = 0.35;
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), skinMaterial);
    head.position.set(0, 1.6, mode === 'ski' ? 0.2 : 0.12);
    rider.add(head);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      helmetMaterial,
    );
    helmet.position.set(0, 1.63, mode === 'ski' ? 0.17 : 0.1);
    rider.add(helmet);

    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.1), goggleMaterial);
    goggles.position.set(0, 1.61, mode === 'ski' ? 0.34 : 0.27);
    goggles.rotation.x = -0.2;
    rider.add(goggles);

    const headEquipment = [];
    if (playerModel) {
      rider.clear();
      rider.rotation.y = mode === 'snowboard' ? Math.PI / 2 : 0;
      if (playerModel.parent) playerModel.parent.remove(playerModel);
      if (!playerModel.userData.modelFit) {
        fitModelToHeight(playerModel, 1.75);
        playerModel.userData.modelFit = true;
      }
      poseRiderModel(playerModel, mode);
      prepareRiderModel(playerModel, mode);
      updateRiderAnimation = createRiderAnimation(playerModel, {
        clothFolds: Boolean(realisticModel),
        trickAnimations: modelAsset !== assets.rider,
      });
      rider.add(playerModel);
      if (assets.helmet) {
        const instance = createModelInstance(assets.helmet, {
          target: { axis: 'y', value: 0.32 },
        });
        rider.add(instance);
        headEquipment.push({ instance, offset: realisticModel ? [0, 0.10, 0.02] : [0, 0.13, -0.02] });
      }
      if (assets.goggles) {
        const instance = prepareGoggleModel(createModelInstance(assets.goggles, {
          dimensions: [0.32, 0.14, 0.2],
        }));
        rider.add(instance);
        headEquipment.push({ instance, offset: realisticModel ? [0, 0.04, 0.14] : [0, 0.11, 0.12] });
      }
      if (mode === 'ski' && assets.poles && !realisticModel) {
        rider.add(createModelInstance(assets.poles, {
          dimensions: [0.34, 1.15, 0.25],
          position: [0, 0.575, 0.23],
        }));
      }
    }

    player.add(rider);
    player.rotation.order = 'YXZ';
    player.traverse((child) => {
      if (child.isMesh) child.castShadow = true;
    });
    scene.add(player);
    player.updateMatrixWorld(true);
    if (playerModel && headEquipment.length) {
      attachRiderHeadEquipment(rider, playerModel, headEquipment);
      player.updateMatrixWorld(true);
    }
  };

  buildPlayer(currentMode);

  const rampSnow = createSnowMaterial({ color: environment.snow, roughness: 0.8, side: THREE.DoubleSide });
  const rampMaterial = rampSnow.material;
  const railMaterial = new THREE.MeshStandardMaterial({ color: '#e84a1a', roughness: 0.4, metalness: 0.3 });
  const rockMaterial = new THREE.MeshStandardMaterial({ color: '#6b7683', roughness: 1, flatShading: true });
  const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
  const rockAssets = [assets.rock, assets.rock2].filter(Boolean);

  let pisteGroup = new THREE.Group();
  scene.add(pisteGroup);
  let world = null;
  let minimap = null;

  const buildPiste = (piste) => {
    world = createWorld(piste, currentMap);
    obstacles.length = 0;
    obstacles.push(...baseObstacles);
    scene.remove(pisteGroup);
    pisteGroup = new THREE.Group();
    scene.add(pisteGroup);

    world.rocks.forEach(({ x, z, scale }, index) => {
      let rock;
      if (rockAssets.length) {
        rock = createModelInstance(rockAssets[index % rockAssets.length], {
          rotation: [0, index * 2.3, 0],
          target: { axis: 'y', value: 1.4 * scale },
          position: [x, terrainHeight(x, z, currentMap), z],
          anchor: 'bottom',
        });
      } else {
        rock = new THREE.Mesh(rockGeometry, rockMaterial);
        rock.scale.set(scale, scale * 0.7, scale);
        rock.position.set(x, terrainHeight(x, z, currentMap) + scale * 0.3, z);
        rock.rotation.set(Math.random(), Math.random(), Math.random());
        rock.castShadow = true;
      }
      pisteGroup.add(rock);
      obstacles.push({ x, z, radius: scale * 0.9 });
    });

    for (const gate of world.gates) {
      const group = new THREE.Group();
      for (const side of [-1, 1]) {
        if (assets.flag) {
          const flag = createModelInstance(assets.flag, {
            target: { axis: 'y', value: 3 },
            position: [side * gate.halfWidth, 0, 0],
            anchor: 'bottom',
          });
          group.add(flag);
        } else {
          const post = new THREE.Mesh(gatePostGeometry, gatePostMaterial);
          post.position.set(side * gate.halfWidth, 1.5, 0);
          group.add(post);
        }
        obstacles.push({ x: gate.x + side * gate.halfWidth, z: gate.z, radius: 0.25 });
      }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(gate.halfWidth * 2 + 0.4, 0.25, 0.15), gateBarMaterial);
      bar.position.y = 3;
      group.add(bar);
      group.position.set(gate.x, terrainHeight(gate.x, gate.z, currentMap), gate.z);
      pisteGroup.add(group);
    }

    for (const ramp of world.ramps) {
      const mesh = new THREE.Mesh(createRampGeometry(ramp, currentMap), rampMaterial);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      pisteGroup.add(mesh);
    }

    for (const rail of world.rails) {
      const points = [];
      for (let i = 0; i <= 8; i += 1) {
        const t = i / 8;
        const z = rail.z + t * rail.length;
        const x = railCenterAt(rail, z);
        points.push(new THREE.Vector3(x, terrainHeight(x, z, currentMap) + rail.height, z));
      }
      const curve = new THREE.CatmullRomCurve3(points);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, Math.max(32, Math.ceil(rail.length * 2)), 0.1, 8, false),
        railMaterial,
      );
      tube.castShadow = true;
      pisteGroup.add(tube);
      const supportCount = Math.max(2, Math.ceil(rail.length / 4) + 1);
      for (let i = 0; i < supportCount; i += 1) {
        const t = i / (supportCount - 1);
        const z = rail.z + t * rail.length;
        const x = railCenterAt(rail, z);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, rail.height + 0.1, 6), railMaterial);
        post.position.set(x, terrainHeight(x, z, currentMap) + (rail.height + 0.1) / 2, z);
        pisteGroup.add(post);
      }
    }

    if (minimapEl) minimap = createMinimap(minimapEl, world, document.querySelector('[data-big-map]'));
    if (pisteLabelEl) pisteLabelEl.textContent = getPisteLabel(piste);
  };

  buildPiste(currentPiste);

  const state = createRun(currentMap);
  let activeChallenge = getChallenge(currentPiste);
  let challengeCompleted = false;
  let challengePreviouslyCompleted = false;
  const refreshChallengeRecord = () => {
    try { challengePreviouslyCompleted = window.localStorage.getItem(`ass-challenge-${currentMode}-${currentPiste}`) === 'complete'; }
    catch { challengePreviouslyCompleted = false; }
  };
  const tutorialSeenKey = 'ass-tutorial-v1-seen';
  let tutorialStepIndex = 0;
  const touchPlay = window.matchMedia('(pointer: coarse)').matches;
  const tutorialSteps = () => [
    {
      title: 'Bereit für die <span>Abfahrt?</span>',
      copy: touchPlay
        ? 'Gas und Bremse findest du unten rechts, gelenkt wird unten links mit den Pfeilen. Halte die Buttons gedrückt, um zu beschleunigen oder zu bremsen.'
        : 'W / ↑ gibt Gas, S / ↓ bremst. Mit A und D lenkst du. Auf Touch-Geräten nutzt du die eingeblendeten Buttons.',
    },
    {
      title: 'Springen & <span>Tricks</span>',
      copy: touchPlay
        ? 'Springe über den runden Pfeil-Button rechts. In der Luft: Gas und Bremse für Flips, links und rechts für Spins sowie die Trick-Buttons für Grabs. Saubere Landungen zählen.'
        : 'Springe mit der Leertaste oder dem Sprung-Button. In der Luft: W / S für Flips, A / D für Spins und Q / E / Z / X für Grabs. Saubere Landungen zählen.',
    },
    {
      title: 'Dein Ziel: <span>' + activeChallenge.title + '</span>',
      copy: activeChallenge.description + (touchPlay
        ? ' Tippe oben rechts auf die Kamera, um die Perspektive zu wechseln. Über das Menü wechselst du Piste und Umgebung.'
        : ' Wechsle mit C die Kamera. Über das Menü kannst du Piste und Sportart wechseln.'),
    },
  ];
  const renderTutorialStep = () => {
    const steps = tutorialSteps();
    const step = steps[tutorialStepIndex];
    if (!step || !tutorialEl) return;
    tutorialTitleEl.innerHTML = step.title;
    tutorialCopyEl.textContent = step.copy;
    tutorialStepEl.textContent = `${tutorialStepIndex + 1}/${steps.length}`;
    tutorialNextEl.textContent = tutorialStepIndex === steps.length - 1 ? 'Losfahren' : 'Weiter';
  };
  const closeTutorial = () => {
    tutorialEl.hidden = true;
    paused = false;
    try { window.localStorage.setItem(tutorialSeenKey, 'true'); } catch {}
  };
  const advanceTutorial = () => {
    if (tutorialStepIndex < tutorialSteps().length - 1) {
      tutorialStepIndex += 1;
      renderTutorialStep();
    } else closeTutorial();
  };
  const input = { throttle: false, brake: false, left: false, right: false, jump: false };
  let paused = false;
  let mapOpen = false;
  let cameraBlend = 0;
  let cameraTarget = 0;
  let stunVisual = 0;
  let lastShownTrick = null;
  let lastTrickPoints = 0;
  let bonusPoints = 0;
  let wasAirborne = false;
  let wasStunned = false;
  let trickTimer;
  let joystickPointer = null;
  const joystickTarget = { x: 0, y: 0 };
  const joystickCurrent = { x: 0, y: 0 };
  let tiltCalibration = null;
  let tiltOrientation = null;
  const controlSources = {
    keyboard: new Set(),
    touch: new Set(),
    joystick: new Set(),
    tilt: new Set(),
  };
  const inputPointers = new Map();
  const trickBuffers = new Map();
  const updateInput = () => {
    const now = performance.now();
    for (const [name, expires] of trickBuffers) {
      if (expires <= now) trickBuffers.delete(name);
    }
    for (const name of ['throttle', 'brake', 'left', 'right', 'jump', 'grab1', 'grab2', 'grab3', 'grab4']) {
      const buffered = name.startsWith('grab') && (trickBuffers.get(name) || 0) > now;
      input[name] = buffered || Object.values(controlSources).some((source) => source.has(name));
    }
  };
  const setControl = (source, name, value) => {
    const controls = controlSources[source];
    if (!controls) return;
    if (value) {
      controls.add(name);
      if (name.startsWith('grab')) trickBuffers.set(name, performance.now() + 400);
    } else controls.delete(name);
    updateInput();
  };

  const keyMap = {
    KeyW: 'throttle',
    ArrowUp: 'throttle',
    KeyS: 'brake',
    ArrowDown: 'brake',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    Space: 'jump',
    KeyQ: 'grab1',
    KeyE: 'grab2',
    KeyZ: 'grab3',
    KeyX: 'grab4',
  };

  const clearInput = () => {
    Object.values(controlSources).forEach((source) => source.clear());
    inputPointers.clear();
    trickBuffers.clear();
    updateInput();
    document.querySelectorAll('[data-input]').forEach((button) => {
      button.classList.remove('is-active');
      button.setAttribute('aria-pressed', 'false');
    });
    joystickPointer = null;
    joystickTarget.x = 0;
    joystickTarget.y = 0;
    joystickCurrent.x = 0;
    joystickCurrent.y = 0;
    tiltCalibration = null;
    tiltOrientation = null;
    joystickEl?.classList.remove('is-active');
    if (joystickKnobEl) joystickKnobEl.style.transform = 'translate(0, 0)';
  };
  resetControls = clearInput;

  const updateChallengeUI = () => {
    if (!challengeCardEl) return;
    const progress = getChallengeProgress(activeChallenge, { gatesPassed: state.gatesPassed, bonusPoints });
    if (challengeTitleEl.textContent !== activeChallenge.title) challengeTitleEl.textContent = activeChallenge.title;
    if (challengeDescriptionEl.textContent !== activeChallenge.description) challengeDescriptionEl.textContent = activeChallenge.description;
    const progressText = formatChallengeProgress(activeChallenge, progress);
    if (challengeProgressEl.textContent !== progressText) challengeProgressEl.textContent = progressText;
    const complete = isChallengeComplete(activeChallenge, progress);
    challengeCardEl.classList.toggle('is-complete', complete);
    if (challengeRecordEl) challengeRecordEl.textContent = complete || challengePreviouslyCompleted ? 'Schon einmal geschafft' : '';
    if (complete && !challengeCompleted) {
      challengeCompleted = true;
      try { window.localStorage.setItem(`ass-challenge-${currentMode}-${currentPiste}`, 'complete'); } catch {}
      challengePreviouslyCompleted = true;
      if (challengeRecordEl) challengeRecordEl.textContent = 'Schon einmal geschafft';
      trickEl.textContent = `Challenge geschafft: ${activeChallenge.title}!`;
      trickEl.classList.add('is-visible');
      window.clearTimeout(trickTimer);
      trickTimer = window.setTimeout(() => trickEl.classList.remove('is-visible'), 2600);
    }
  };

  const setPaused = (value) => {
    if (state.finished || !tutorialEl?.hidden) return;
    paused = value;
    pauseMenuEl.hidden = !paused;
    if (paused) clearInput();
  };

  const toggleMap = (value) => {
    mapOpen = value;
    if (mapOverlayEl) mapOverlayEl.hidden = !mapOpen;
    if (mapOpen) clearInput();
  };

  const toggleCamera = () => {
    cameraTarget = cameraTarget === 0 ? 1 : 0;
    cameraLabelEl.textContent = cameraTarget === 1 ? '1. Person' : '3. Person';
  };

  const reset = () => {
    Object.assign(state, createRun(currentMap));
    activeChallenge = getChallenge(currentPiste);
    challengeCompleted = false;
    refreshChallengeRecord();
    if (challengeCardEl) challengeCardEl.classList.remove('is-complete');
    if (challengeResultEl) { challengeResultEl.textContent = ''; challengeResultEl.classList.remove('is-failed'); }
    if (challengeCardEl) challengeCardEl.hidden = false;
    finishEl.hidden = true;
    pauseMenuEl.hidden = true;
    confirmHomeEl.hidden = true;
    paused = false;
    stunVisual = 0;
    lastShownTrick = null;
    lastTrickPoints = 0;
    bonusPoints = 0;
    wasAirborne = false;
    wasStunned = false;
    if (bonusEl) bonusEl.textContent = '0';
    updateChallengeUI();
    trickEl.classList.remove('is-visible');
    clearInput();
    toggleMap(false);
    trackSystem.clear();
    snowSpray.clear();
    cameraRig.reset(state, cameraBlend);
  };

  const switchMode = () => {
    currentMode = currentMode === 'ski' ? 'snowboard' : 'ski';
    buildPlayer(currentMode);
    reset();
  };

  const switchPiste = () => {
    const currentIndex = Math.max(0, PISTE_OPTIONS.findIndex((option) => option.id === currentPiste));
    currentPiste = PISTE_OPTIONS[(currentIndex + 1) % PISTE_OPTIONS.length].id;
    buildPiste(currentPiste);
    reset();
  };
  const switchMap = () => {
    const currentIndex = Math.max(0, MAP_OPTIONS.findIndex((option) => option.id === currentMap));
    currentMap = MAP_OPTIONS[(currentIndex + 1) % MAP_OPTIONS.length].id;
    try { window.localStorage.setItem('ass-preferred-map', currentMap); } catch {}
    const nextQuery = new URLSearchParams(window.location.search);
    nextQuery.set('map', currentMap);
    nextQuery.set('mode', currentMode);
    nextQuery.set('piste', currentPiste);
    window.location.search = nextQuery.toString();
  };

  document.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') {
      event.preventDefault();
      if (tutorialEl && !tutorialEl.hidden) return;
      if (mapOpen) {
        toggleMap(false);
        return;
      }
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
    if (event.code === 'KeyM') {
      switchMode();
      return;
    }
    if (event.code === 'Tab') {
      event.preventDefault();
      toggleMap(!mapOpen);
      return;
    }
    if (paused) return;
    const name = keyMap[event.code];
    if (!name) return;
    event.preventDefault();
    if (event.repeat) return;
    setControl('keyboard', name, true);
  });

  document.addEventListener('keyup', (event) => {
    const name = keyMap[event.code];
    if (name) setControl('keyboard', name, false);
  });

  tutorialNextEl?.addEventListener('click', advanceTutorial);
  document.querySelector('[data-tutorial-skip]')?.addEventListener('click', closeTutorial);
  document.querySelector('[data-pause]')?.addEventListener('click', () => setPaused(!paused));
  document.querySelector('[data-camera]')?.addEventListener('click', toggleCamera);
  document.querySelector('[data-resume]')?.addEventListener('click', () => setPaused(false));
  document.querySelector('[data-restart-menu]')?.addEventListener('click', reset);
  document.querySelector('[data-restart]')?.addEventListener('click', reset);
  document.querySelector('[data-switch-mode]')?.addEventListener('click', switchMode);
  document.querySelector('[data-switch-piste]')?.addEventListener('click', switchPiste);
  document.querySelector('[data-switch-map]')?.addEventListener('click', switchMap);
  minimapEl?.addEventListener('pointerdown', () => toggleMap(true));
  mapCloseEl?.addEventListener('click', () => toggleMap(false));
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
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (paused || mapOpen || inputPointers.has(name)) return;
      inputPointers.set(name, event.pointerId);
      button.setPointerCapture(event.pointerId);
      setControl('touch', name, true);
      button.classList.add('is-active');
      button.setAttribute('aria-pressed', 'true');
    });
    const release = (event) => {
      if (inputPointers.get(name) !== event.pointerId) return;
      inputPointers.delete(name);
      setControl('touch', name, false);
      button.classList.remove('is-active');
      button.setAttribute('aria-pressed', 'false');
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, release);
    }
  });

  const updateJoystick = (event) => {
    if (!joystickEl) return;
    const rect = joystickEl.getBoundingClientRect();
    const radius = rect.width * 0.35;
    joystickTarget.x = THREE.MathUtils.clamp((event.clientX - (rect.left + rect.width / 2)) / radius, -1, 1);
    joystickTarget.y = THREE.MathUtils.clamp((event.clientY - (rect.top + rect.height / 2)) / radius, -1, 1);
    if (joystickKnobEl) joystickKnobEl.style.transform = `translate(${joystickTarget.x * 30}px, ${joystickTarget.y * 30}px)`;
  };
  const endJoystick = (event) => {
    if (event.pointerId !== joystickPointer) return;
    joystickPointer = null;
    joystickTarget.x = 0;
    joystickTarget.y = 0;
    joystickCurrent.x = 0;
    joystickCurrent.y = 0;
    for (const name of ['left', 'right', 'throttle', 'brake']) setControl('joystick', name, false);
    joystickEl?.classList.remove('is-active');
    if (joystickKnobEl) joystickKnobEl.style.transform = 'translate(0, 0)';
  };
  const updateJoystickInput = (frameDt) => {
    if (controlScheme !== 'joystick' || joystickPointer === null) {
      for (const name of ['left', 'right', 'throttle', 'brake']) setControl('joystick', name, false);
      return;
    }
    const smoothing = 1 - Math.pow(0.001, Math.min(frameDt, 0.05));
    joystickCurrent.x = THREE.MathUtils.lerp(joystickCurrent.x, joystickTarget.x, smoothing);
    joystickCurrent.y = THREE.MathUtils.lerp(joystickCurrent.y, joystickTarget.y, smoothing);
    const deadzone = 0.18 / controlSensitivity;
    setControl('joystick', 'left', joystickCurrent.x < -deadzone);
    setControl('joystick', 'right', joystickCurrent.x > deadzone);
    setControl('joystick', 'throttle', joystickCurrent.y < -deadzone);
    setControl('joystick', 'brake', joystickCurrent.y > deadzone);
  };
  joystickEl?.addEventListener('pointerdown', (event) => {
    if (paused || mapOpen || controlScheme !== 'joystick' || joystickPointer !== null) return;
    event.preventDefault();
    joystickPointer = event.pointerId;
    joystickEl.setPointerCapture(event.pointerId);
    joystickEl.classList.add('is-active');
    updateJoystick(event);
  });
  joystickEl?.addEventListener('pointermove', (event) => {
    if (event.pointerId === joystickPointer) updateJoystick(event);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    joystickEl?.addEventListener(type, endJoystick);
  }

  window.addEventListener('deviceorientation', (event) => {
    if (controlScheme !== 'tilt' || paused || mapOpen) return;
    if (typeof event.gamma !== 'number' || typeof event.beta !== 'number') return;
    const rawOrientation = typeof screen.orientation?.angle === 'number'
      ? screen.orientation.angle
      : (typeof window.orientation === 'number' ? window.orientation : 0);
    const orientation = ((rawOrientation % 360) + 360) % 360;
    if (tiltOrientation !== null && tiltOrientation !== orientation) tiltCalibration = null;
    tiltOrientation = orientation;
    if (!tiltCalibration) tiltCalibration = { gamma: event.gamma, beta: event.beta };
    const gamma = event.gamma - tiltCalibration.gamma;
    const beta = event.beta - tiltCalibration.beta;
    let horizontal = gamma;
    let vertical = beta;
    if (orientation === 90) {
      horizontal = beta;
      vertical = -gamma;
    } else if (orientation === 180) {
      horizontal = -gamma;
      vertical = -beta;
    } else if (orientation === 270) {
      horizontal = -beta;
      vertical = gamma;
    }
    const deadzone = 5 / controlSensitivity;
    const steer = Math.abs(horizontal) > deadzone
      ? THREE.MathUtils.clamp(horizontal * controlSensitivity / 30, -1, 1)
      : 0;
    const pitch = Math.abs(vertical) > deadzone
      ? THREE.MathUtils.clamp(vertical * controlSensitivity / 30, -1, 1)
      : 0;
    setControl('tilt', 'left', steer < 0);
    setControl('tilt', 'right', steer > 0);
    setControl('tilt', 'throttle', pitch > 0);
    setControl('tilt', 'brake', pitch < 0);
  });

  const clock = new THREE.Clock();
  let fpsFrames = 0;
  let fpsElapsed = 0;

  reset();
  loadingEl.hidden = true;
  let tutorialWasSeen = false;
  try { tutorialWasSeen = window.localStorage.getItem(tutorialSeenKey) === 'true'; } catch {}
  if (!tutorialWasSeen && tutorialEl) {
    paused = true;
    tutorialStepIndex = 0;
    renderTutorialStep();
    tutorialEl.hidden = false;
  }


  renderer.setAnimationLoop(() => {
    const frameDt = clock.getDelta();
    const dt = Math.min(frameDt, 0.05);
    updateJoystickInput(frameDt);
    updateInput();
    fpsFrames += 1;
    fpsElapsed += frameDt;
    if (fpsElapsed >= 0.5) {
      if (fpsEl) fpsEl.textContent = String(Math.round(fpsFrames / fpsElapsed));
      fpsFrames = 0;
      fpsElapsed = 0;
    }

    if (!state.finished && !paused && !mapOpen) {
      const blendStep = dt / 0.6;
      if (cameraBlend < cameraTarget) cameraBlend = Math.min(cameraBlend + blendStep, cameraTarget);
      else if (cameraBlend > cameraTarget) cameraBlend = Math.max(cameraBlend - blendStep, cameraTarget);

      stepRun(state, input, dt, obstacles, world.gates, world.ramps, world.rails, MODE_TUNING[currentMode]);
      updateChallengeUI();
      const justLanded = wasAirborne && !state.airborne && !state.grinding;
      const landedTrick = justLanded && state.lastTrick;
      if (landedTrick) {
        lastTrickPoints = trickBonusPoints(landedTrick);
        bonusPoints += lastTrickPoints;
        if (bonusEl) bonusEl.textContent = String(bonusPoints);
        updateChallengeUI();
      }
      wasAirborne = state.airborne;
      if (playerMixer) playerMixer.update(dt);
      riderAnimationTime += dt;
      const riderSpeed = THREE.MathUtils.clamp(Math.abs(state.speed) / 24, 0, 1);
      if (updateRiderAnimation) {
        updateRiderAnimation(riderAnimationTime, characterRig ? state.speed : riderSpeed, state, input, frameDt);
      }
      if (!characterRig) {
        rider.rotation.x = THREE.MathUtils.lerp(rider.rotation.x, state.airborne ? 0 : riderSpeed * 0.08, 0.08);
        rider.position.y = Math.sin(riderAnimationTime * 9) * 0.012 * riderSpeed;
      }

      if (state.finished) {
        const finalProgress = getChallengeProgress(activeChallenge, { gatesPassed: state.gatesPassed, bonusPoints });
        const challengeWon = isChallengeComplete(activeChallenge, finalProgress);
        if (challengeResultEl) challengeResultEl.textContent = challengeWon
          ? `Challenge geschafft: ${activeChallenge.title} (${formatChallengeProgress(activeChallenge, finalProgress)}).`
          : `Challenge noch offen: ${activeChallenge.title} – ${formatChallengeProgress(activeChallenge, finalProgress)}.`;
        challengeResultEl?.classList.toggle('is-failed', !challengeWon);
        finishTimeEl.textContent = formatTime(state.time);
        const best = getBestTime();
        const isNewBest = best === null || state.time < best;
        if (isNewBest) saveBestTime(state.time);
        bestTimeEl.textContent = formatTime(isNewBest ? state.time : best);
        newBestEl.hidden = !isNewBest;
        finishEl.hidden = false;
      }

      stunVisual += ((state.stun > 0 ? 1 : 0) - stunVisual) * 0.15;
      player.position.set(
        state.x - Math.sin(state.heading) * 1.2 * stunVisual,
        terrainHeight(state.x, state.z, currentMap) + state.yOffset + RIDER_GROUND_OFFSET,
        state.z - Math.cos(state.heading) * 1.2 * stunVisual,
      );
      snowWeather.update(dt, player.position);
      sun.position.set(state.x - 100, player.position.y + 35, state.z - 60);
      sun.target.position.set(state.x, player.position.y, state.z);
      if (state.airborne) {
        player.rotation.x = state.flip;
        player.rotation.y = state.heading + state.spin;
      } else {
        player.rotation.x = -1.35 * stunVisual;
        player.rotation.y = state.heading;
      }
      rider.visible = cameraBlend < 0.5;
      if (equipmentOverlay) equipmentOverlay.visible = cameraBlend >= 0.5;
      const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      const steerAuthority = Math.min(Math.abs(state.speed) / 6, 1);
      const skiCarvePose = currentMode === 'ski' ? getSkiCarvePose(state.speed, steerInput) : null;
      const edgeLean = skiCarvePose?.edgeLean ?? -steerInput * 0.35 * steerAuthority;
      player.rotation.z = THREE.MathUtils.lerp(player.rotation.z, edgeLean, 1 - Math.exp(-9 * dt));
      const grabDirection = state.grab === 'Melon' || state.grab === 'Stalefish' ? -1 : 1;
      const grabTilt = state.airborne && state.grab ? grabDirection * 0.35 : 0;
      if (currentMode === 'ski') {
        rider.rotation.z = THREE.MathUtils.lerp(
          rider.rotation.z,
          grabTilt + skiCarvePose.bodyLean,
          1 - Math.exp(-10 * dt),
        );
      } else if (!characterRig) {
        rider.rotation.z = THREE.MathUtils.lerp(rider.rotation.z, grabTilt, 0.15);
      }
      const grinding = Boolean(state.grinding) && currentMode === 'snowboard';
      const trickLabels = grinding
        ? ['Boardslide', 'Lipslide', '', '']
        : currentMode === 'ski'
          ? ['Mute', 'Indy', 'Method', 'Stalefish']
          : ['Indy', 'Method', 'Melon', 'Stalefish'];
      trickButtons.forEach((button, index) => {
        const label = trickLabels[index] || '';
        if (button.textContent !== label) button.textContent = label;
        button.hidden = grinding && index > 1;
      });

      cameraRig.update(state, dt, cameraBlend, input);
      if (rotationHudEl) {
        const showRotation = cameraBlend >= 0.5 && state.airborne;
        rotationHudEl.hidden = !showRotation;
        if (showRotation) {
          const guidance = getRotationGuidance(state.flip, state.spin);
          rotationFlipEl.textContent = `Flip ${guidance.flipDegrees}° → ${guidance.flipTarget}°`;
          rotationSpinEl.textContent = `Spin ${guidance.spinDegrees}° → ${guidance.spinTarget}°`;
          rotationAdviceEl.textContent = guidance.ready ? 'Landung jetzt sicher' : 'Weiterdrehen bis zur Markierung';
          rotationHudEl.classList.toggle('is-ready', guidance.ready);
        } else rotationHudEl.classList.remove('is-ready');
      }

      // --- Snow shader time + sun direction ---
      const elapsed = clock.elapsedTime;
      snow.update(elapsed);
      rampSnow.update(elapsed);
      sun.getWorldPosition(new THREE.Vector3());
      const sunDir = sun.position.clone().sub(sun.target.position).normalize();
      snow.setSunDirection(sunDir);
      rampSnow.setSunDirection(sunDir);

      // --- Tracks & snow spray ---
      trackSystem.update(state, dt, currentMode);
      const surfaceType = surfaceTypeAt(state.x, state.z);
      const grounded = !state.airborne && !state.grinding && state.stun <= 0;
      const speed = Math.abs(state.speed);
      if (grounded && speed > 3) {
        const sinH = Math.sin(state.heading);
        const cosH = Math.cos(state.heading);
        const carveIntensity = Math.abs(steerInput) * speed * 0.15;
        const brakeIntensity = input.brake ? speed * 0.25 : 0;
        const sprayAmount = Math.min(Math.floor((carveIntensity + brakeIntensity) * dt * 60), 4);
        if (sprayAmount > 0) {
          const backX = state.x - sinH * 0.4;
          const backZ = state.z - cosH * 0.4;
          const backY = terrainHeight(backX, backZ, currentMap) + 0.1;
          snowSpray.spawn(
            backX, backY, backZ,
            -sinH * speed * 0.15, 1.2, -cosH * speed * 0.15,
            surfaceType, sprayAmount,
          );
        }
      }
      snowSpray.update(dt);

      gatesEl.textContent = world.gates.length ? `${state.gatesPassed}/${world.gates.length}` : '—';
      audio.update(state.speed, steerInput, grounded, surfaceType);
      if (state.stun > 0 && !wasStunned) {
        trickEl.textContent = 'Sturz! Neu sammeln und weiterfahren.';
        trickEl.classList.add('is-visible');
        window.clearTimeout(trickTimer);
        trickTimer = window.setTimeout(() => trickEl.classList.remove('is-visible'), 1700);
      }
      wasStunned = state.stun > 0;
      if (justLanded && !state.lastTrick && !state.stun) {
        trickEl.textContent = 'Saubere Landung';
        trickEl.classList.add('is-visible');
        window.clearTimeout(trickTimer);
        trickTimer = window.setTimeout(() => trickEl.classList.remove('is-visible'), 1400);
      }
      if (!state.lastTrick) {
        lastShownTrick = null;
      } else if (state.lastTrick !== lastShownTrick) {
        lastShownTrick = state.lastTrick;
        trickEl.textContent = landedTrick === state.lastTrick
          ? `${state.lastTrick} · +${lastTrickPoints} Bonus`
          : state.lastTrick;
        trickEl.classList.add('is-visible');
        window.clearTimeout(trickTimer);
        trickTimer = window.setTimeout(() => trickEl.classList.remove('is-visible'), 2200);
      }
      const kmh = Math.round(Math.abs(state.speed) * 3.6 * 0.75);
      const switched = Math.cos(state.heading) < -0.3;
      speedEl.textContent = state.speed < -0.3 || switched ? `↩ ${kmh}` : String(kmh);
      timeEl.textContent = formatTime(state.time);
      const navigation = getNavigationInfo(state, world);
      if (navigationEl) navigationEl.textContent = state.finished ? 'Ziel erreicht' : navigation.text;
      minimap?.draw(state, navigation);
    }

    sky.position.copy(camera.position);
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
  const touchDevice = window.matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, touchDevice ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);
  loadModelAssets()
    .then((assets) => start(renderer, assets))
    .catch((error) => showError(error instanceof Error ? error.message : 'Das Spiel konnte nicht gestartet werden.'));
} catch (error) {
  showError(error instanceof Error ? error.message : 'WebGL konnte nicht initialisiert werden.');
}
