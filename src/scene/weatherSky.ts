import * as THREE from 'three';
import { WeatherType } from '../data/worldData';

/**
 * Atmospheric Sky Dome Shader with live physical Sun/Moon disc + horizon glow
 */
export function createSkyDome() {
  const uniforms = {
    uTopColor: { value: new THREE.Color('#040914') },
    uHorizonColor: { value: new THREE.Color('#11263c') },
    uBottomColor: { value: new THREE.Color('#07101c') },
    uSunDir: { value: new THREE.Vector3(-0.6, 0.2, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#ff8954') },
    uSunStrength: { value: 0.8 },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunStrength;
      varying vec3 vWorldDir;
      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.52))
          : mix(uHorizonColor, uBottomColor, pow(clamp(-h, 0.0, 1.0), 0.7));

        // Physical sun glow halo + crisp solar disc near real HK solar azimuth/elevation
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float halo = pow(sunDot, 12.0) * 0.42 * uSunStrength;
        float core = smoothstep(0.9982, 0.9994, sunDot) * 1.45 * uSunStrength;
        col += uSunColor * (halo + core);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(4200, 40, 24), mat);
  return { mesh, uniforms };
}

/**
 * Custom GLSL Victoria Harbour Water with Fresnel sky reflection, sun path glitter,
 * and shimmering Kowloon skyscraper reflection columns!
 */
export function createVictoriaHarbourWater() {
  const uniforms = {
    uTime: { value: 0 },
    uBaseColor: { value: new THREE.Color('#05121f') },
    uHighlightColor: { value: new THREE.Color('#3db5aa') },
    uSkyHorizon: { value: new THREE.Color('#11263c') },
    uSunDir: { value: new THREE.Vector3(-0.6, 0.2, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#ff9d62') },
    uNeonStrength: { value: 1.4 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uHighlightColor;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uNeonStrength;
      varying vec3 vWorldPos;

      float waveHeight(vec2 p, float t) {
        float w = 0.0;
        w += sin(p.x * 0.09 + t * 1.05 + p.y * 0.03) * 0.45;
        w += sin(p.y * 0.16 - t * 1.45 + p.x * 0.05) * 0.35;
        w += sin((p.x - p.y) * 0.24 + t * 1.85) * 0.2;
        return w;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float eps = 0.45;
        float h0 = waveHeight(p, uTime);
        float hx = waveHeight(p + vec2(eps, 0.0), uTime);
        float hz = waveHeight(p + vec2(0.0, eps), uTime);
        vec3 n = normalize(vec3((h0 - hx) * 0.22, 1.0, (h0 - hz) * 0.22));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.4);

        // Base harbour depth + sky Fresnel
        vec3 col = mix(uBaseColor, uSkyHorizon * 0.92, clamp(fresnel * 0.82, 0.0, 0.85));

        // Keep the water optically distinct from the bright horizon at grazing angles.
        col *= mix(vec3(0.56,0.81,0.88),vec3(0.87,0.95,1.0),0.5+0.5*h0);
        col += vec3(0.03,0.055,0.068) * max(0.0,sin(p.y*2.8+p.x*.54+uTime*1.4)+h0-.6);
        // Vertical shimmering Kowloon skyline reflection columns across the harbour
        float klnMask = (1.0 - smoothstep(-620.0, -360.0, p.y)) * smoothstep(-1450.0, -1200.0, p.y);
        float ripple = sin(p.y * 3.7 + p.x * 0.35 + uTime * 1.7)
                     + sin(p.y * 1.13 - p.x * 0.67 - uTime * 2.1) + h0;
        float bearing = viewDir.x / max(abs(viewDir.z), 0.35) + ripple * 0.026;
        float warm = pow(0.5 + 0.5 * sin(bearing * 47.0 + sin(bearing * 19.0)), 6.0);
        float cool = pow(0.5 + 0.5 * cos(bearing * 31.0), 5.0);
        float shimmer = smoothstep(-0.55, 1.6, ripple);
        col += (vec3(0.86, 0.53, 0.25) * warm + uHighlightColor * cool)
             * (0.07 + 0.48 * shimmer) * klnMask * (0.08 + uNeonStrength * 0.52);

        // Solar / lunar specular glitter path
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(n, halfVec), 0.0), 72.0);
        col += uSunColor * spec * 0.95;

        // Atmospheric distance fade into horizon
        float dist = length(cameraPosition - vWorldPos);
        float horizonFade = smoothstep(520.0, 2200.0, dist);
        col = mix(col, uSkyHorizon * 0.78, horizonFade * 0.85);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geo = new THREE.PlaneGeometry(7200, 3800, 1, 1);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -0.82, -1950);
  return { mesh, uniforms };
}

/**
 * 3D Wind-Slanted Hong Kong Rain System following player
 */
export class RainSystem {
  public lines: THREE.LineSegments;
  private positions: Float32Array;
  private speeds: Float32Array;
  private count: number;
  private mat: THREE.LineBasicMaterial;

  constructor(count = 2400) {
    this.count = count;
    this.positions = new Float32Array(count * 6);
    this.speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 140;
      const y = Math.random() * 44;
      const z = (Math.random() - 0.5) * 140;
      this.speeds[i] = 24 + Math.random() * 14;
      this.writeDrop(i, x, y, z);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.mat = new THREE.LineBasicMaterial({
      color: 0xb7d9e8,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.lines = new THREE.LineSegments(geo, this.mat);
    this.lines.frustumCulled = false;
  }

  private writeDrop(i: number, x: number, y: number, z: number) {
    const idx = i * 6;
    this.positions[idx] = x;
    this.positions[idx + 1] = y;
    this.positions[idx + 2] = z;
    this.positions[idx + 3] = x - 0.16;
    this.positions[idx + 4] = y - 1.25;
    this.positions[idx + 5] = z - 0.08;
  }

  public update(dt: number, weather: WeatherType, centerX: number, centerZ: number, targetOpacity: number) {
    this.mat.opacity += (targetOpacity - this.mat.opacity) * Math.min(1, dt * 4);
    this.lines.visible = this.mat.opacity > 0.01;
    if (!this.lines.visible) return;

    const speedMul = weather === 'storm' ? 1.5 : 1.0;
    for (let i = 0; i < this.count; i++) {
      const idx = i * 6;
      let x = this.positions[idx] - 1.2 * dt * speedMul;
      let y = this.positions[idx + 1] - this.speeds[i] * dt * speedMul;
      let z = this.positions[idx + 2];

      if (y < 0 || Math.abs(x - centerX) > 75 || Math.abs(z - centerZ) > 75) {
        x = centerX + (Math.random() - 0.5) * 135;
        y = 26 + Math.random() * 20;
        z = centerZ + (Math.random() - 0.5) * 135;
      }
      this.writeDrop(i, x, y, z);
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
  }
}
