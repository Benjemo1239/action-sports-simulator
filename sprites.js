import * as THREE from 'three';

const SPRITE_STATES = ['straight', 'left', 'right', 'jump', 'trick'];
const FALLBACK_COLORS = {
  ski: '#ff5a36',
  snowboard: '#20d9c2',
};

export const spriteStateFor = (state = {}, input = {}) => {
  if (state.airborne) {
    return state.grab || state.flip || state.spin ? 'trick' : 'jump';
  }
  if (state.grinding) return 'trick';
  if (input.left) return 'left';
  if (input.right) return 'right';
  return 'straight';
};

export const createSpriteBody = (mode = 'ski') => {
  const prefix = mode === 'snowboard' ? 'snowboarder' : 'freeskier';
  const fallbackColor = FALLBACK_COLORS[prefix === 'snowboarder' ? 'snowboard' : 'ski'];
  const group = new THREE.Group();
  group.name = 'rider-sprite-body';
  const material = new THREE.SpriteMaterial({
    color: fallbackColor,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.name = 'rider-sprite-image';
  sprite.center.set(0.5, 0);
  sprite.position.set(0, 0.04, 0);
  sprite.scale.set(2, 2, 1);
  group.add(sprite);

  const records = new Map();
  let currentState = 'straight';
  let disposed = false;

  const applyState = (nextState) => {
    currentState = SPRITE_STATES.includes(nextState) ? nextState : 'straight';
    const record = records.get(currentState);
    if (record?.loaded && record.texture) {
      material.map = record.texture;
      material.color.set('#ffffff');
    } else {
      material.map = null;
      material.color.set(fallbackColor);
    }
    material.needsUpdate = true;
  };

  if (typeof document !== 'undefined') {
    const loader = new THREE.TextureLoader();
    for (const state of SPRITE_STATES) {
      const record = { texture: null, loaded: false };
      records.set(state, record);
      try {
        record.texture = loader.load(
          `./assets/sprites/${prefix}_${state}.png`,
          (texture) => {
            record.loaded = true;
            if (!disposed && currentState === state) {
              material.map = texture;
              material.color.set('#ffffff');
              material.needsUpdate = true;
            }
          },
          undefined,
          () => {
            record.loaded = false;
            if (!disposed && currentState === state) applyState(currentState);
          },
        );
      } catch {
        record.loaded = false;
      }
    }
  } else {
    for (const state of SPRITE_STATES) records.set(state, { texture: null, loaded: false });
  }

  applyState('straight');

  return {
    group,
    sprite,
    material,
    update: (time, speed, state = {}, input = {}) => applyState(spriteStateFor(state, input)),
    setState: applyState,
    getState: () => currentState,
    dispose: () => {
      disposed = true;
      material.dispose();
      for (const record of records.values()) record.texture?.dispose();
    },
  };
};
