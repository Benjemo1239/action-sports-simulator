
import * as THREE from "three";
import {
  createRiderState,
  updateRider
} from "./mtb-physics.js";
import { createWorld } from "./mtb-world.js";

const mount = document.querySelector("#game");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc4d1);
scene.fog = new THREE.Fog(0x9bc4d1, 65, 260);

const camera = new THREE.PerspectiveCamera(
  68,
  innerWidth / innerHeight,
  0.1,
  700
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
renderer.setSize(innerWidth, innerHeight);
mount.appendChild(renderer.domElement);

// Licht
scene.add(new THREE.HemisphereLight(0xd8efff, 0x34452c, 2));

const sun = new THREE.DirectionalLight(0xfff1d7, 2);
sun.position.set(-35, 70, 25);
scene.add(sun);

// Welt und Fahrer
const world = createWorld(scene);
const state = createRiderState();

const input = {
  accelerate: false,
  brake: false,
  left: false,
  right: false,
  jump: false
};

const touchInput = {
  accelerate: false,
  brake: false,
  left: false,
  right: false,
  jump: false
};

// Fahrrad
const bike = new THREE.Group();
scene.add(bike);

const frame = new THREE.MeshStandardMaterial({
  color: 0x9bd63b,
  metalness: 0.4,
  roughness: 0.35
});

const dark = new THREE.MeshStandardMaterial({
  color: 0x171d20
});

const rubber = new THREE.MeshStandardMaterial({
  color: 0x111315
});

const rider = new THREE.MeshStandardMaterial({
  color: 0x263f55
});

const helmetMat = new THREE.MeshStandardMaterial({
  color: 0xe9efdc
});

// Verbindungsstangen
function rod(a, b, radius, material) {
  const direction = new THREE.Vector3().subVectors(b, a);

  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(
      radius,
      radius,
      direction.length(),
      8
    ),
    material
  );

  mesh.position.copy(a).add(b).multiplyScalar(0.5);

  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.normalize()
  );

  bike.add(mesh);
  return mesh;
}

// Räder
function wheel(z) {
  const group = new THREE.Group();
  group.position.set(0, 0.58, z);
  bike.add(group);

  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.095, 10, 24),
    rubber
  );

  tire.rotation.y = Math.PI / 2;
  group.add(tire);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.18, 12),
    dark
  );

  hub.rotation.z = Math.PI / 2;
  group.add(hub);

  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;

    const start = new THREE.Vector3(0, 0, 0);
    const end = new THREE.Vector3(
      0,
      Math.sin(angle) * 0.44,
      Math.cos(angle) * 0.44
    );

    const direction = new THREE.Vector3().subVectors(end, start);

    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, direction.length(), 6),
      dark
    );

    spoke.position.copy(start).add(end).multiplyScalar(0.5);

    spoke.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction.normalize()
    );

    group.add(spoke);
  }

  return group;
}

const rearWheel = wheel(0.78);
const frontWheel = wheel(-0.82);

// Rahmenpunkte
const rear = new THREE.Vector3(0, 0.58, 0.78);
const front = new THREE.Vector3(0, 0.58, -0.82);
const crank = new THREE.Vector3(0, 0.66, 0.05);
const seat = new THREE.Vector3(0, 1.15, 0.42);
const head = new THREE.Vector3(0, 1.12, -0.55);

// Rahmen
rod(rear, crank, 0.055, frame);
rod(crank, front, 0.055, frame);
rod(rear, seat, 0.055, frame);
rod(seat, head, 0.065, frame);
rod(head, front, 0.07, frame);

rod(
  seat,
  new THREE.Vector3(0, 1.35, 0.48),
  0.035,
  dark
);

rod(
  head,
  new THREE.Vector3(0, 1.42, -0.58),
  0.035,
  dark
);

rod(
  new THREE.Vector3(-0.42, 1.42, -0.58),
  new THREE.Vector3(0.42, 1.42, -0.58),
  0.035,
  dark
);

// Fahrer
const torso = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.22, 0.48, 5, 8),
  rider
);

torso.position.set(0, 1.62, -0.03);
torso.rotation.x = 0.32;
bike.add(torso);

const headMesh = new THREE.Mesh(
  new THREE.SphereGeometry(0.17, 12, 10),
  helmetMat
);

headMesh.position.set(0, 2.02, -0.17);
bike.add(headMesh);

// Arme
rod(
  new THREE.Vector3(-0.18, 1.78, -0.13),
  new THREE.Vector3(-0.36, 1.43, -0.58),
  0.075,
  rider
);

rod(
  new THREE.Vector3(0.18, 1.78, -0.13),
  new THREE.Vector3(0.36, 1.43, -0.58),
  0.075,
  rider
);

// Beine
rod(
  new THREE.Vector3(-0.12, 1.42, 0.12),
  new THREE.Vector3(-0.16, 0.83, 0.03),
  0.095,
  dark
);

rod(
  new THREE.Vector3(0.12, 1.42, 0.12),
  new THREE.Vector3(0.16, 0.83, 0.03),
  0.095,
  dark
);

// Fahrrad und Fahrer ausrichten
function pose() {
  bike.position.set(state.x, state.y, state.z);

  bike.rotation.set(
    state.pitch,
    -state.heading,
    state.lean
  );

  frontWheel.rotation.x = -state.speed * 0.08;
  rearWheel.rotation.x = -state.speed * 0.08;

  frontWheel.rotation.y = state.steer * 0.32;

  torso.position.y =
    1.62 +
    (state.grounded
      ? Math.sin(performance.now() * 0.012) *
        Math.min(0.025, state.speed * 0.0008)
      : 0);
}

// Tastatur
const keys = new Set();

addEventListener("keydown", (event) => {
  keys.add(event.code);

  if (
    ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(
      event.code
    )
  ) {
    event.preventDefault();
  }

  if (event.code === "KeyR") {
    Object.assign(state, createRiderState());
  }
});

addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

// Eingaben zusammenführen
function readKeys() {
  input.accelerate =
    keys.has("KeyW") ||
    keys.has("ArrowUp") ||
    touchInput.accelerate;

  input.brake =
    keys.has("KeyS") ||
    keys.has("ArrowDown") ||
    keys.has("Space") ||
    touchInput.brake;

  // Die aktuell funktionierende Lenkung bleibt erhalten.
  input.left =
    keys.has("KeyD") ||
    keys.has("ArrowRight") ||
    touchInput.right;

  input.right =
    keys.has("KeyA") ||
    keys.has("ArrowLeft") ||
    touchInput.left;

  input.jump =
    keys.has("KeyJ") ||
    touchInput.jump;
}

// Touch-Steuerung für iPhone und andere Geräte
const controlButtons = document.querySelectorAll("[data-control]");

controlButtons.forEach((button) => {
  button.style.userSelect = "none";
  button.style.webkitUserSelect = "none";
  button.style.webkitTouchCallout = "none";
  button.style.touchAction = "none";
  button.style.webkitTapHighlightColor = "transparent";
  button.setAttribute("draggable", "false");

  const control = button.dataset.control;

  if (!(control in touchInput)) return;

  function down(event) {
    event.preventDefault();
    event.stopPropagation();

    touchInput[control] = true;

    try {
      button.setPointerCapture(event.pointerId);
    } catch (error) {
      // Falls Pointer Capture nicht verfügbar ist.
    }
  }

  function up(event) {
    event.preventDefault();
    event.stopPropagation();
    touchInput[control] = false;
  }

  button.addEventListener("pointerdown", down);
  button.addEventListener("pointerup", up);
  button.addEventListener("pointercancel", up);
  button.addEventListener("lostpointercapture", up);

  button.addEventListener("contextmenu", (event) => {
    event.preventDefault();
  });
});

// Verhindert hängenbleibende Touch-Eingaben
addEventListener("pointerup", () => {
  for (const control in touchInput) {
    touchInput[control] = false;
  }
});

addEventListener("pointercancel", () => {
  for (const control in touchInput) {
    touchInput[control] = false;
  }
});

// Sprunganzeige
const jumpFill = document.querySelector("#jump-fill");
const jumpPercent = document.querySelector("#jump-percent");
const jumpButton = document.querySelector("#jump-button");

function updateJumpDisplay() {
  const charge = Math.round(state.jumpCharge * 100);

  if (jumpFill) {
    jumpFill.style.width = `${charge}%`;
  }

  if (jumpPercent) {
    jumpPercent.textContent = `${charge} %`;
  }

  if (jumpButton) {
    jumpButton.classList.toggle(
      "is-charging",
      state.jumpCharging
    );
  }
}

// Eingaben zurücksetzen
addEventListener("blur", () => {
  for (const control in touchInput) {
    touchInput[control] = false;
  }

  keys.clear();
});

// Spielschleife
let last = performance.now();

function animate(now) {
  requestAnimationFrame(animate);

  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;

  readKeys();

  updateRider(state, input, world, dt);
  pose();
  updateJumpDisplay();

  // Kamera folgt dem Fahrer und dreht sich mit ihm.
  const target = new THREE.Vector3(
    state.x,
    state.y + 1.1,
    state.z
  );

  const desired = target.clone().add(
    new THREE.Vector3(
      -Math.sin(state.heading) * 7,
      5,
      Math.cos(state.heading) * 7
    )
  );

  camera.position.lerp(
    desired,
    1 - Math.exp(-dt * 4.5)
  );

  // Kamera schaut in Fahrtrichtung.
  camera.lookAt(
    target.x + Math.sin(state.heading) * 3,
    target.y + 0.35,
    target.z - Math.cos(state.heading) * 3
  );

  // HUD
  document.querySelector("#speed").textContent =
    Math.round(state.speed * 3.6);

  document.querySelector("#status").textContent =
    world.isOnTrail(state.x, state.z)
      ? state.grounded
        ? "Auf dem Trail"
        : "In der Luft"
      : "Neben der Strecke";

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);

// Bildschirmgröße anpassen
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
});
