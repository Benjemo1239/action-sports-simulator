import * as THREE from 'three';

const MODEL_PATHS = {
  rider: './assets/rider.glb',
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
  const model = gltf.scene.clone(true);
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
      material.roughness = 0.75;
    }
    child.castShadow = true;
    child.receiveShadow = true;
  });
};
