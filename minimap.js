import { TERRAIN, terrainHeight } from './physics.js';
import { centerX, PISTE_HALF_WIDTH } from './world.js';

export const makeProjection = (width, height, view) => {
  const scale = Math.min(width / (view.maxX - view.minX), height / (view.maxZ - view.minZ));
  const offsetX = (width - (view.maxX - view.minX) * scale) / 2;
  const offsetY = (height - (view.maxZ - view.minZ) * scale) / 2;
  return (x, z) => [offsetX + (x - view.minX) * scale, offsetY + (view.maxZ - z) * scale];
};

const WORLD_VIEW = { minX: -TERRAIN.width / 2, maxX: TERRAIN.width / 2, minZ: 0, maxZ: TERRAIN.length };

export const createMinimap = (canvas, world, bigCanvas) => {
  const ctx = canvas.getContext('2d');
  const bigCtx = bigCanvas ? bigCanvas.getContext('2d') : null;

  const drawContent = (context, width, height, project) => {
    context.fillStyle = '#0e1622';
    context.fillRect(0, 0, width, height);

    context.strokeStyle = '#dfe9f2';
    context.lineWidth = Math.max(2, PISTE_HALF_WIDTH * 2 * (width / (WORLD_VIEW.maxX - WORLD_VIEW.minX)) * 0.5);
    context.lineCap = 'round';
    context.beginPath();
    for (let z = WORLD_VIEW.minZ; z <= WORLD_VIEW.maxZ; z += 20) {
      const [px, py] = project(centerX(z), z);
      if (z === WORLD_VIEW.minZ) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.stroke();

    const dot = (x, z, color, radius) => {
      const [px, py] = project(x, z);
      context.fillStyle = color;
      context.beginPath();
      context.arc(px, py, radius, 0, Math.PI * 2);
      context.fill();
    };

    for (const tree of world.trees) dot(tree.x, tree.z, '#2e5d4a', 2);
    for (const rock of world.rocks) dot(rock.x, rock.z, '#6b7683', 2);

    for (const ramp of world.ramps) {
      const [px, py] = project(ramp.x, ramp.z + ramp.length / 2);
      context.fillStyle = ramp.profile === 'roller' ? '#a9e2ff' : '#ffffff';
      context.fillRect(px - 3, py - 3, 6, 6);
    }

    context.fillStyle = '#2d5f8a';
    for (const box of world.boxes || []) {
      const [px, py] = project(box.x, box.z + box.length / 2);
      context.fillRect(px - 2, py - 3, 4, 6);
    }

    context.strokeStyle = '#e84a1a';
    context.lineWidth = 2;
    for (const rail of world.rails) {
      const [x1, y1] = project(rail.x, rail.z);
      const [x2, y2] = project(rail.x, rail.z + rail.length);
      context.beginPath();
      context.moveTo(x1, y1);
      context.lineTo(x2, y2);
      context.stroke();
    }

    context.strokeStyle = '#a9e2ff';
    context.lineWidth = 2;
    for (const gate of world.gates) {
      const [x1, y1] = project(gate.x - gate.halfWidth, gate.z);
      const [x2, y2] = project(gate.x + gate.halfWidth, gate.z);
      context.beginPath();
      context.moveTo(x1, y1);
      context.lineTo(x2, y2);
      context.stroke();
    }
  };

  const drawPlayer = (context, project, state) => {
    const [px, py] = project(state.x, state.z);
    const angle = state.heading;
    context.save();
    context.translate(px, py);
    context.rotate(-angle);
    context.fillStyle = '#ff7a59';
    context.beginPath();
    context.moveTo(0, -7);
    context.lineTo(5, 5);
    context.lineTo(0, 2);
    context.lineTo(-5, 5);
    context.closePath();
    context.fill();
    context.restore();
  };

  const draw = (state) => {
    const width = canvas.width;
    const height = canvas.height;
    const view = {
      minX: state.x - 110,
      maxX: state.x + 110,
      minZ: Math.max(0, state.z - 160),
      maxZ: Math.min(TERRAIN.length, state.z + 160),
    };
    const project = makeProjection(width, height, view);
    ctx.clearRect(0, 0, width, height);
    drawContent(ctx, width, height, project);
    drawPlayer(ctx, project, state);

    if (bigCtx && bigCanvas) {
      const bigProject = makeProjection(bigCanvas.width, bigCanvas.height, WORLD_VIEW);
      bigCtx.clearRect(0, 0, bigCanvas.width, bigCanvas.height);
      drawContent(bigCtx, bigCanvas.width, bigCanvas.height, bigProject);
      drawPlayer(bigCtx, bigProject, state);
    }
  };

  return { draw };
};
