const radiansToDegrees = (radians) => Math.round(Math.abs(radians) * 180 / Math.PI);

export const getRotationGuidance = (flipRadians, spinRadians, toleranceDegrees = 45) => {
  const flipDegrees = radiansToDegrees(flipRadians);
  const spinDegrees = radiansToDegrees(spinRadians);
  const flipTarget = Math.round(flipDegrees / 360) * 360;
  const spinTarget = Math.round(spinDegrees / 180) * 180;
  return {
    flipDegrees,
    spinDegrees,
    flipTarget,
    spinTarget,
    ready: Math.abs(flipDegrees - flipTarget) <= toleranceDegrees &&
      Math.abs(spinDegrees - spinTarget) <= toleranceDegrees,
  };
};
