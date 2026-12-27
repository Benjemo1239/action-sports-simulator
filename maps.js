export const MAPS = {
  alpine: {
    id: 'alpine', label: 'Alpen', skyTop: '#3a5a8a', skyHorizon: '#c47a4a', fog: '#2a3a52', snow: '#e8f0f8', sun: '#ffd9a0', fill: '#6a8ab8', mountain: '#52657b', farMountain: '#35465d', treeSkipChance: 0.30, rockSkipChance: 0.40,
  },
  glacier: {
    id: 'glacier', label: 'Gletscher', skyTop: '#31708f', skyHorizon: '#b9e3ef', fog: '#9abecb', snow: '#d8f4ff', sun: '#fff1d5', fill: '#72a9c6', mountain: '#9bbac4', farMountain: '#65899a', treeSkipChance: 0.88, rockSkipChance: 0.64,
  },
  forest: {
    id: 'forest', label: 'Tannenwald', skyTop: '#294f60', skyHorizon: '#a5c5b5', fog: '#536f70', snow: '#e1eee7', sun: '#f2d9a8', fill: '#79a39a', mountain: '#405d55', farMountain: '#2c4545', treeSkipChance: 0.08, rockSkipChance: 0.32,
  },
  sunset: {
    id: 'sunset', label: 'Abendrot', skyTop: '#594c83', skyHorizon: '#ee9864', fog: '#68577a', snow: '#f2e4e8', sun: '#ffd09a', fill: '#a87f9a', mountain: '#745b71', farMountain: '#4b405f', treeSkipChance: 0.38, rockSkipChance: 0.28,
  },
};

export const MAP_OPTIONS = Object.values(MAPS).map(({ id, label }) => ({ id, label }));
export const getMap = (id) => MAPS[id] ?? MAPS.alpine;
