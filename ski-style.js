const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const getSkiCarvePose = (speed, steerInput) => {
  const steer = clamp(Number.isFinite(steerInput) ? steerInput : 0, -1, 1);
  const velocity = Number.isFinite(speed) ? Math.abs(speed) : 0;
  const authority = clamp(velocity / 9, 0, 1);
  return {
    edgeLean: -steer * 0.38 * authority,
    bodyLean: -steer * 0.10 * authority,
  };
};
