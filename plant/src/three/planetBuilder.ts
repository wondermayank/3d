import * as THREE from 'three';
import type { PlanetSpec } from '../types';
import { fbm3D } from '../utils/noise';

/**
 * Converts latitude (-90..90) and longitude (-180..180) to a point on a sphere of given radius.
 * Matches standard Three.js SphereGeometry equirectangular UV mapping.
 */
export function latLonToVector3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

/**
 * Converts a 3D point on/near a sphere back into latitude (-90..90) and longitude (-180..180).
 */
export function vector3ToLatLon(point: THREE.Vector3): { lat: number; lon: number } {
  const dir = point.clone().normalize();
  const lat = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)));
  // Because x = -r*sin(phi)*cos(theta), z = r*sin(phi)*sin(theta):
  let theta = Math.atan2(dir.z, -dir.x);
  if (theta < 0) theta += Math.PI * 2;
  const lon = THREE.MathUtils.radToDeg(theta) - 180;
  return {
    lat: Number(THREE.MathUtils.clamp(lat, -82, 82).toFixed(2)),
    lon: Number(THREE.MathUtils.clamp(lon, -180, 180).toFixed(2)),
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

export interface PlanetTextureSet {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  clouds: THREE.CanvasTexture;
  ring?: THREE.CanvasTexture;
}

const textureCache = new Map<string, PlanetTextureSet>();

export function generatePlanetTextures(planet: PlanetSpec): PlanetTextureSet {
  const cached = textureCache.get(planet.id);
  if (cached) return cached;

  const width = 360;
  const height = 180;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoImg = albedoCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpImg = bumpCtx.createImageData(width, height);

  const cLand1 = hexToRgb(planet.surfacePrimary);
  const cLand2 = hexToRgb(planet.surfaceSecondary);
  const cOcean = hexToRgb(planet.oceanColor);
  const cOceanShallow = mixRgb(cOcean, [110, 231, 255], 0.28);
  const cIce: [number, number, number] = [235, 244, 255];

  const seaLevel = planet.biome === 'Oceanic' ? 0.56 : planet.hasOcean ? 0.46 : 0.16;

  for (let py = 0; py < height; py++) {
    const v = py / (height - 1);
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const polarFactor = Math.abs(cosPhi);

    for (let px = 0; px < width; px++) {
      const u = px / width;
      const theta = u * Math.PI * 2;
      const nx = -sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const elevation = fbm3D(nx * 2.1, ny * 2.1, nz * 2.1, planet.seed, 4);
      const detail = fbm3D(nx * 6.5, ny * 6.5, nz * 6.5, planet.seed + 777, 3);
      const idx = (py * width + px) * 4;

      let rgb: [number, number, number];
      let bumpVal = 128;

      if (polarFactor > (planet.biome === 'Arctic' ? 0.62 : 0.87) - detail * 0.08) {
        rgb = mixRgb(cLand2, cIce, 0.82);
        bumpVal = 200;
      } else if (planet.hasOcean && elevation < seaLevel) {
        const depth = Math.max(0, (seaLevel - elevation) / seaLevel);
        rgb = depth < 0.12 ? cOceanShallow : mixRgb(cOceanShallow, cOcean, Math.min(1, depth * 3.5));
        bumpVal = 70;
      } else {
        const landHeight = (elevation - seaLevel) / (1 - seaLevel);
        rgb = mixRgb(cLand1, cLand2, Math.min(1, landHeight * 1.4 + detail * 0.35));
        bumpVal = Math.round(135 + landHeight * 115);
      }

      albedoImg.data[idx] = rgb[0];
      albedoImg.data[idx + 1] = rgb[1];
      albedoImg.data[idx + 2] = rgb[2];
      albedoImg.data[idx + 3] = 255;

      bumpImg.data[idx] = bumpVal;
      bumpImg.data[idx + 1] = bumpVal;
      bumpImg.data[idx + 2] = bumpVal;
      bumpImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  // Clouds canvas
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 256;
  cloudCanvas.height = 128;
  const cloudCtx = cloudCanvas.getContext('2d')!;
  const cloudImg = cloudCtx.createImageData(256, 128);
  const cCloud = hexToRgb(planet.cloudColor);

  for (let py = 0; py < 128; py++) {
    const phi = (py / 127) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    for (let px = 0; px < 256; px++) {
      const theta = (px / 256) * Math.PI * 2;
      const nx = -sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);
      const n = fbm3D(nx * 3.2, ny * 2.4, nz * 3.2, planet.seed + 999, 3);
      const alpha = Math.max(0, Math.min(255, Math.round((n - 0.46) * 520)));
      const idx = (py * 256 + px) * 4;
      cloudImg.data[idx] = cCloud[0];
      cloudImg.data[idx + 1] = cCloud[1];
      cloudImg.data[idx + 2] = cCloud[2];
      cloudImg.data[idx + 3] = alpha;
    }
  }
  cloudCtx.putImageData(cloudImg, 0, 0);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bumpCanvas);
  const clouds = new THREE.CanvasTexture(cloudCanvas);

  let ring: THREE.CanvasTexture | undefined;
  if (planet.hasRings) {
    const rCanvas = document.createElement('canvas');
    rCanvas.width = 256;
    rCanvas.height = 32;
    const rCtx = rCanvas.getContext('2d')!;
    const grad = rCtx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.2, `${planet.ringColor}66`);
    grad.addColorStop(0.45, `${planet.ringColor}cc`);
    grad.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    grad.addColorStop(0.75, `${planet.ringColor}aa`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    rCtx.fillStyle = grad;
    rCtx.fillRect(0, 0, 256, 32);
    ring = new THREE.CanvasTexture(rCanvas);
  }

  const result = { albedo, bump, clouds, ring };
  textureCache.set(planet.id, result);
  return result;
}

export function createAtmosphereMesh(colorHex: string, radius: number): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(radius, 48, 36);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPosition = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      void main() {
        vec3 viewDir = normalize(vViewPosition);
        float intensity = pow(0.66 - dot(vNormal, viewDir), 3.0);
        gl_FragColor = vec4(glowColor, clamp(intensity * 0.9, 0.0, 0.85));
      }
    `,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });

  return new THREE.Mesh(geometry, material);
}
