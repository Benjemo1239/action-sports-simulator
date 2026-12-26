import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

const MODEL_PATHS = {
  rider: './assets/rider.glb',
  skierRealistic: './assets/skier-realistic.glb',
  snowboarderRealistic: './assets/snowboarder-realistic.glb',
  skierCharacter: './assets/skier-character.glb',
  snowboarderCharacter: './assets/snowboarder-character.glb',
  treePine: './assets/tree-pine-snow.glb',
  treeBirch: './assets/tree-birch-snow.glb',
  rock: './assets/rock-snow.glb',
  rock2: './assets/rock-snow-2.glb',
  ski: './assets/downhill-ski.glb',
  snowboard: './assets/snowboard.glb',
  helmet: './assets/ski-helmet.glb',
  goggles: './assets/ski-goggles.glb',
  poles: './assets/ski-poles.glb',
  flag: './assets/flag.glb',
};

const setShadows = (model) => {
  model.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
  });
};

export const loadModelAssets = async () => {
  try {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    const entries = await Promise.all(
      Object.entries(MODEL_PATHS).map(async ([name, path]) => {
        try {
          return [name, await loader.loadAsync(path)];
        } catch {
          return [name, null];
        }
      }),
    );
    return Object.fromEntries(entries);
  } catch {
    return {};
  }
};

export const createModelInstance = (gltf, {
  rotation = [0, 0, 0],
  target = null,
  dimensions = null,
  position = [0, 0, 0],
  anchor = 'center',
} = {}) => {
  if (!gltf?.scene) return new THREE.Group();
  let hasSkinnedMesh = false;
  gltf.scene.traverse((child) => {
    if (child.isSkinnedMesh) hasSkinnedMesh = true;
  });
  const model = hasSkinnedMesh ? cloneSkeleton(gltf.scene) : gltf.scene.clone(true);
  model.rotation.set(...rotation);
  const wrapper = new THREE.Group();
  wrapper.add(model);
  wrapper.updateMatrixWorld(true);
  const initialBox = new THREE.Box3().setFromObject(wrapper);
  const initialSize = initialBox.getSize(new THREE.Vector3());
  if (target) {
    const dimension = initialSize[target.axis];
    if (dimension > 0) wrapper.scale.setScalar(target.value / dimension);
  } else if (dimensions) {
    wrapper.scale.set(
      dimensions[0] / initialSize.x,
      dimensions[1] / initialSize.y,
      dimensions[2] / initialSize.z,
    );
  }
  wrapper.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrapper);
  const center = box.getCenter(new THREE.Vector3());
  wrapper.position.x -= center.x;
  wrapper.position.z -= center.z;
  wrapper.position.y -= anchor === 'bottom' ? box.min.y : center.y;
  wrapper.position.add(new THREE.Vector3(...position));
  setShadows(wrapper);
  return wrapper;
};

export const fitModelToHeight = (model, height) => {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  if (size.y > 0) model.scale.multiplyScalar(height / size.y);
  model.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = scaledBox.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= scaledBox.min.y;
  setShadows(model);
};

const WORLD_X = new THREE.Vector3(1, 0, 0);
const WORLD_Z = new THREE.Vector3(0, 0, 1);

const BONE_ALIASES = {
  UpperArmL: ['UpperArmL', 'LeftArm'],
  UpperArmR: ['UpperArmR', 'RightArm'],
  LowerArmL: ['LowerArmL', 'LeftForeArm'],
  LowerArmR: ['LowerArmR', 'RightForeArm'],
  UpperLegL: ['UpperLegL', 'LeftUpLeg'],
  UpperLegR: ['UpperLegR', 'RightUpLeg'],
  LowerLegL: ['LowerLegL', 'LeftLeg'],
  LowerLegR: ['LowerLegR', 'RightLeg'],
  FootL: ['FootL', 'LeftFoot'],
  FootR: ['FootR', 'RightFoot'],
};

const findBone = (model, name) => {
  const names = BONE_ALIASES[name] || [name];
  return names.map((candidate) => model.getObjectByName(candidate)).find(Boolean);
};

const rotateBoneWorld = (model, name, axis, angle) => {
  const bone = findBone(model, name);
  if (!bone) return;
  model.updateMatrixWorld(true);
  const parentQuaternion = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const worldQuaternion = bone.getWorldQuaternion(new THREE.Quaternion());
  const delta = new THREE.Quaternion().setFromAxisAngle(axis, angle);
  bone.quaternion.copy(parentQuaternion.invert().multiply(delta.multiply(worldQuaternion)));
  model.updateMatrixWorld(true);
};

export const poseRiderModel = (model, mode) => {
  const oldHeadEquipment = [];
  model.traverse((child) => {
    if (child.userData.riderHeadEquipment) oldHeadEquipment.push(child);
  });
  for (const instance of oldHeadEquipment) instance.removeFromParent();
  if (!model.userData.riderBindPose) {
    const bindPose = {};
    model.traverse((child) => {
      if (child.isBone) bindPose[child.name] = child.quaternion.clone();
    });
    model.userData.riderBindPose = bindPose;
  }
  if (!model.userData.riderBasePosition) {
    model.userData.riderBasePosition = model.position.clone();
  } else {
    model.position.copy(model.userData.riderBasePosition);
  }
  for (const [name, quaternion] of Object.entries(model.userData.riderBindPose)) {
    const bone = model.getObjectByName(name);
    if (bone) bone.quaternion.copy(quaternion);
  }
  model.updateMatrixWorld(true);

  const ski = mode === 'ski';
  const realisticRig = Boolean(model.getObjectByName('LeftArm'));
  const armDrop = realisticRig ? (ski ? 0.65 : 0.45) : (ski ? 1.55 : 0.9);
  const armForward = realisticRig ? (ski ? 0.55 : 0.35) : (ski ? 0.35 : 0.25);
  const elbowBend = realisticRig ? (ski ? 0.45 : 0.35) : (ski ? 0.8 : 0.55);
  const upperLegAngle = realisticRig ? (ski ? -0.35 : -0.2) : (ski ? -0.22 : -0.12);
  const lowerLegAngle = realisticRig ? (ski ? 0.55 : 0.35) : (ski ? 0.42 : 0.25);
  for (const [side, sign] of [['L', -1], ['R', 1]]) {
    rotateBoneWorld(model, `UpperArm${side}`, WORLD_Z, sign * armDrop);
    rotateBoneWorld(model, `UpperArm${side}`, WORLD_X, -armForward);
    rotateBoneWorld(model, `LowerArm${side}`, WORLD_X, -elbowBend);
    rotateBoneWorld(model, `UpperLeg${side}`, WORLD_X, upperLegAngle);
    rotateBoneWorld(model, `LowerLeg${side}`, WORLD_X, lowerLegAngle);
  }
  model.updateMatrixWorld(true);

  const footL = findBone(model, 'FootL');
  const footR = findBone(model, 'FootR');
  if (footL && footR) {
    const footY = Math.min(
      footL.getWorldPosition(new THREE.Vector3()).y,
      footR.getWorldPosition(new THREE.Vector3()).y,
    );
    model.position.y += 0.025 - footY;
    model.updateMatrixWorld(true);
  }
};

export const attachRiderHeadEquipment = (rider, model, equipment) => {
  const head = model.getObjectByName('Head');
  if (!head || !equipment.length) return;
  rider.updateMatrixWorld(true);
  const headPosition = rider.worldToLocal(head.getWorldPosition(new THREE.Vector3()));
  const riderQuaternion = rider.getWorldQuaternion(new THREE.Quaternion());
  const headQuaternion = riderQuaternion.invert().multiply(head.getWorldQuaternion(new THREE.Quaternion()));
  for (const { instance, offset, rotation = [0, 0, 0] } of equipment) {
    instance.userData.riderHeadEquipment = true;
    instance.position.copy(headPosition).add(new THREE.Vector3(...offset));
    instance.quaternion.copy(headQuaternion).multiply(
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
    );
    rider.updateMatrixWorld(true);
    head.attach(instance);
  }
};
export const createRiderAnimation = (model) => {
  const entries = [];
  model.traverse((child) => {
    if (!child.isMesh) return;
    const materialIsArray = Array.isArray(child.material);
    const materials = (materialIsArray ? child.material : [child.material]).filter(Boolean).map((material) => {
      const cloned = material.clone();
      const uniforms = {
        time: { value: 0 },
        speed: { value: 0 },
      };
      const previousCompile = cloned.onBeforeCompile;
      cloned.onBeforeCompile = (shader, renderer) => {
        if (previousCompile) previousCompile.call(cloned, shader, renderer);
        shader.uniforms.uRiderTime = uniforms.time;
        shader.uniforms.uRiderSpeed = uniforms.speed;
        shader.vertexShader = `uniform float uRiderTime;\nuniform float uRiderSpeed;\n${shader.vertexShader}`;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float riderClothMask = smoothstep(-0.15, 0.15, position.y) * (1.0 - smoothstep(0.45, 0.72, position.y));
          float riderFlutter = sin(position.y * 28.0 + position.x * 17.0 + uRiderTime * 14.0) * 0.018 * uRiderSpeed * riderClothMask;
          transformed.x += riderFlutter;
          transformed.z += riderFlutter * 0.65;`,
        );
      };
      cloned.customProgramCacheKey = () => 'rider-cloth-flutter-v1';
      cloned.needsUpdate = true;
      entries.push({ uniforms });
      return cloned;
    });
    child.material = materialIsArray ? materials : materials[0];
  });
  return (time, speed) => {
    for (const { uniforms } of entries) {
      uniforms.time.value = time;
      uniforms.speed.value = speed;
    }
  };
};
export const prepareRiderModel = (model, mode) => {
  model.traverse((child) => {
    if (!child.isMesh) return;
    if (!child.userData.riderMaterialsPrepared) {
      const materialIsArray = Array.isArray(child.material);
      const materials = (materialIsArray ? child.material : [child.material]).filter(Boolean);
      const prepared = materials.map((material) => material.clone());
      child.material = materialIsArray ? prepared : prepared[0];
      child.userData.riderMaterialsPrepared = true;
    }
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials.filter(Boolean)) {
      if (material.name === 'Purple') material.color.set(mode === 'ski' ? '#ff7a59' : '#2bd9c7');
      if (material.name === 'LightBlue') material.color.set('#1a2433');
      if (!material.map) material.roughness = 0.75;
    }
    child.castShadow = true;
    child.receiveShadow = true;
  });
};
