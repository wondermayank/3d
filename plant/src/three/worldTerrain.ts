/**
 * Deterministic rolling meadow heightmap for the 3D Living Tree World.
 * Center (0, 0) stays gentle & open, surrounded by soft rolling hills and a blue pond near (14, 14).
 */
export function getTerrainHeight(x: number, z: number): number {
  const distCenter = Math.hypot(x, z);
  const pondDist = Math.hypot(x - 15, z - 14);

  // Base gentle rolling waves
  let h =
    Math.sin(x * 0.085) * Math.cos(z * 0.085) * 1.15 +
    Math.sin(x * 0.19 + 1.1) * Math.sin(z * 0.16) * 0.45;

  // Outer perimeter gentle hills
  if (distCenter > 30) {
    h += Math.pow((distCenter - 30) / 14, 1.55) * 1.4;
  }

  // Flatten central sanctuary plaza slightly
  const centerFlatten = Math.min(1, distCenter / 12);
  h *= 0.35 + 0.65 * centerFlatten;

  // Pond depression near (15, 14)
  if (pondDist < 10) {
    const dip = Math.cos((pondDist / 10) * (Math.PI * 0.5));
    h -= dip * 1.45;
  }

  return Number(h.toFixed(3));
}

export const WORLD_BOUND = 52;
