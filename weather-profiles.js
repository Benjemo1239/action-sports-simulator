const PROFILES = Object.freeze({
  alpine: Object.freeze({ count: 110, fallSpeed: 3.2, windX: 0.75, windZ: 0.25, size: 0.09, opacity: 0.62 }),
  glacier: Object.freeze({ count: 180, fallSpeed: 4.4, windX: 2.1, windZ: 0.55, size: 0.10, opacity: 0.72 }),
  forest: Object.freeze({ count: 72, fallSpeed: 2.6, windX: 0.45, windZ: 0.1, size: 0.075, opacity: 0.50 }),
  sunset: Object.freeze({ count: 54, fallSpeed: 2.2, windX: 0.9, windZ: 0.2, size: 0.075, opacity: 0.40 }),
});

export const getWeatherProfile = (mapId = 'alpine', reducedMotion = false, coarsePointer = false) => {
  const profile = PROFILES[mapId] ?? PROFILES.alpine;
  const densityScale = reducedMotion ? 0 : coarsePointer ? 0.55 : 1;
  return {
    ...profile,
    count: Math.round(profile.count * densityScale),
  };
};
