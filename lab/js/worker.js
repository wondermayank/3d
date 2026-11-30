// Web Worker for Advanced Simulation Chamber particle physics, plasma, EM fields & orbital steps

const COUNT = 90;
const pos = new Float32Array(COUNT * 3);
const vel = new Float32Array(COUNT * 3);

function initParticles() {
  for (let i = 0; i < COUNT; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 1.8;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 1.8;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 1.8;
    vel[i * 3] = (Math.random() - 0.5) * 1.5;
    vel[i * 3 + 1] = (Math.random() - 0.5) * 1.5;
    vel[i * 3 + 2] = (Math.random() - 0.5) * 1.5;
  }
}
initParticles();

self.onmessage = (e) => {
  const { mode, tempK = 300, bField = 1.0, volume = 1.0, dt = 0.016 } = e.data;
  const bound = 0.85 * Math.cbrt(Math.max(0.3, volume));
  const speedScale = Math.sqrt(Math.max(50, tempK) / 300);

  let kineticSum = 0;
  let wallHits = 0;

  for (let i = 0; i < COUNT; i++) {
    const ix = i * 3;
    let x = pos[ix], y = pos[ix + 1], z = pos[ix + 2];
    let vx = vel[ix], vy = vel[ix + 1], vz = vel[ix + 2];

    if (mode === 'em' || mode === 'plasma') {
      // Lorentz force F = q(v x B) around Y axis
      const qm = mode === 'plasma' ? 1.8 : 1.0;
      const ax = vz * bField * qm;
      const az = -vx * bField * qm;
      vx += ax * dt;
      vz += az * dt;
    } else if (mode === 'space') {
      // Central gravitational pull toward (0,0,0)
      const r2 = x * x + y * y + z * z + 0.08;
      const invR3 = -1.2 / (r2 * Math.sqrt(r2));
      vx += x * invR3 * dt;
      vy += y * invR3 * dt;
      vz += z * invR3 * dt;
    }

    x += vx * speedScale * dt;
    y += vy * speedScale * dt;
    z += vz * speedScale * dt;

    if (x > bound) { x = bound; vx = -Math.abs(vx); wallHits++; }
    if (x < -bound) { x = -bound; vx = Math.abs(vx); wallHits++; }
    if (y > bound) { y = bound; vy = -Math.abs(vy); wallHits++; }
    if (y < -bound) { y = -bound; vy = Math.abs(vy); wallHits++; }
    if (z > bound) { z = bound; vz = -Math.abs(vz); wallHits++; }
    if (z < -bound) { z = -bound; vz = Math.abs(vz); wallHits++; }

    pos[ix] = x; pos[ix + 1] = y; pos[ix + 2] = z;
    vel[ix] = vx; vel[ix + 1] = vy; vel[ix + 2] = vz;

    kineticSum += (vx * vx + vy * vy + vz * vz) * speedScale * speedScale;
  }

  const avgKE = kineticSum / COUNT;
  const pressureAtm = Number(((tempK / 300) / Math.max(0.3, volume)).toFixed(2));

  self.postMessage({
    positions: pos,
    pressureAtm,
    avgSpeed: Number(Math.sqrt(avgKE).toFixed(2)),
    wallHits,
  });
};
