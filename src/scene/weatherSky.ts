import * as THREE from 'three';
import { WeatherType } from '../data/worldData';

/**
 * Photorealistic Atmospheric Sky Dome Shader for Hong Kong Victoria Harbour:
 * - Rayleigh + Mie horizon scattering & solar/lunar disc
 * - Animated 2-layer procedural FBM clouds (sunlit coastal cumulus + high-altitude cirrus)
 * - Subtle night stars + warm Kowloon/HK Island urban horizon skyglow
 */
export function createSkyDome() {
  const uniforms = {
    uTime: { value: 0 },
    uTopColor: { value: new THREE.Color('#040914') },
    uHorizonColor: { value: new THREE.Color('#11263c') },
    uBottomColor: { value: new THREE.Color('#07101c') },
    uSunDir: { value: new THREE.Vector3(-0.6, 0.2, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#ff8954') },
    uSunStrength: { value: 0.8 },
    uCloudCoverage: { value: 0.42 },
    uNightFactor: { value: 0.0 },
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
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunStrength;
      uniform float uCloudCoverage;
      uniform float uNightFactor;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += amp * noise2D(p);
          p = rot * p * 2.03 + vec2(17.1, 31.7);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sunD = normalize(uSunDir);
        float h = dir.y;

        // 1. Base Rayleigh zenith-to-horizon atmospheric gradient
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.48))
          : mix(uHorizonColor, uBottomColor, pow(clamp(-h, 0.0, 1.0), 0.65));

        // 2. Mie forward scattering glow band near sun azimuth along the horizon
        float sunDot = max(dot(dir, sunD), 0.0);
        float horizonBand = exp(-max(h, 0.0) * 6.5);
        float mieWide = pow(sunDot, 3.0) * 0.34 * uSunStrength * (0.45 + 0.55 * horizonBand);
        float halo = pow(sunDot, 16.0) * 0.46 * uSunStrength;
        float core = smoothstep(0.9984, 0.9995, sunDot) * 1.55 * uSunStrength;
        col += uSunColor * (mieWide + halo + core);

        // 3. Subtle Victoria Harbour urban night skyglow along the low horizon (Kowloon & HK Island bounce)
        float urbanGlow = exp(-max(h, 0.0) * 11.0) * uNightFactor;
        col += mix(vec3(0.14, 0.19, 0.28), vec3(0.28, 0.20, 0.14), 0.5 + 0.5 * sin(dir.x * 3.0)) * urbanGlow * 0.55;

        // 4. Layered volumetric-feel Hong Kong coastal clouds (cumulus + high cirrus)
        if (h > 0.008) {
          // Perspective projection onto curved cloud altitude deck so clouds recede naturally to the horizon!
          vec2 cloudUV = dir.xz / (h + 0.145);
          vec2 drift1 = vec2(uTime * 0.0055, uTime * 0.0022);
          vec2 drift2 = vec2(-uTime * 0.0032, uTime * 0.0045);

          // Layer A: Soft billowing coastal cumulus
          float cRaw = fbm(cloudUV * 0.48 + drift1);
          float cDetail = fbm(cloudUV * 1.15 - drift1 * 0.6);
          float threshold = mix(0.64, 0.26, clamp(uCloudCoverage, 0.0, 1.0));
          float cumulus = smoothstep(threshold, threshold + 0.28, cRaw * 0.78 + cDetail * 0.28);

          // Sun-direction self-shadowing sample along cloud deck
          vec2 sunStep = sunD.xz * 0.16;
          float cLitSample = fbm((cloudUV + sunStep) * 0.48 + drift1);
          float selfLit = clamp((cRaw - cLitSample) * 2.8 + 0.55, 0.0, 1.0);
          float silverLining = pow(sunDot, 7.0) * (1.0 - cumulus * 0.55) * uSunStrength;

          // Layer B: High-altitude wispy subtropical cirrus streaks
          float cirrusRaw = fbm(cloudUV * vec2(0.85, 2.2) * 0.38 + drift2);
          float cirrus = smoothstep(0.54, 0.82, cirrusRaw) * 0.36 * (1.0 - uCloudCoverage * 0.35);

          // Cloud lighting palette: luminous ivory-white by day, burning coral-gold at sunset, silver-indigo at night
          vec3 cloudShadow = mix(uTopColor * 0.85 + vec3(0.12, 0.15, 0.2), uHorizonColor * 0.72, 0.45);
          vec3 cloudSunlit = mix(vec3(0.98, 0.98, 0.99), uSunColor * 1.15, clamp(1.0 - sunD.y * 1.6, 0.18, 0.88));
          // At night, clouds catch subtle warm-cool HK city light bounce from below!
          cloudSunlit = mix(cloudSunlit, vec3(0.24, 0.31, 0.42), uNightFactor * 0.82);
          cloudShadow = mix(cloudShadow, vec3(0.05, 0.09, 0.15), uNightFactor * 0.85);

          vec3 cumCol = mix(cloudShadow, cloudSunlit, selfLit) + uSunColor * silverLining * 0.55;
          vec3 cirCol = mix(uHorizonColor, cloudSunlit, 0.75);

          // Smooth horizon mist fade so distant clouds melt seamlessly into Victoria Harbour haze
          float horizonFade = smoothstep(0.01, 0.18, h);
          float totalCloudAlpha = clamp((cumulus * 0.82 + cirrus * 0.55) * horizonFade, 0.0, 0.92);
          vec3 finalCloudCol = mix(cirCol, cumCol, clamp(cumulus * 1.25, 0.0, 1.0));
          col = mix(col, finalCloudCol, totalCloudAlpha);

          // 5. Subtle sparse stars high in the clear Hong Kong zenith (authentic urban light-pollution realism)
          if (uNightFactor > 0.15 && h > 0.24) {
            vec2 starCell = floor(dir.xz / (h + 0.35) * 290.0);
            float starRand = hash21(starCell);
            if (starRand > 0.9986) {
              float twinkle = 0.65 + 0.35 * sin(uTime * 2.2 + starRand * 80.0);
              float starVis = smoothstep(0.24, 0.58, h) * (1.0 - totalCloudAlpha * 1.25) * uNightFactor;
              col += vec3(0.84, 0.91, 1.0) * twinkle * max(0.0, starVis) * 0.45;
            }
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(5200, 48, 32), mat);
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
        // 6 non-orthogonal rotated wave directions with gentle domain warp (zero checkerboard aliasing!)
        vec2 pw = p + vec2(sin(p.y * 0.045 + t * 0.45), cos(p.x * 0.041 - t * 0.38)) * 2.6;
        float w = 0.0;
        w += sin(dot(pw, vec2(0.068, 0.031)) + t * 0.95) * 0.34;
        w += sin(dot(pw, vec2(-0.049, 0.118)) - t * 1.24) * 0.26;
        w += sin(dot(pw, vec2(0.162, -0.135)) + t * 1.62) * 0.16;
        w += sin(dot(pw, vec2(-0.245, -0.172)) - t * 2.05) * 0.10;
        w += sin(dot(pw, vec2(0.39, 0.27)) + t * 2.55) * 0.055;
        w += sin(dot(pw, vec2(-0.52, 0.46)) - t * 3.1) * 0.032;
        return w;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(cameraPosition - vWorldPos);
        // Smooth distance-adaptive normal step & damping prevents mid-ground moire / checkerboard artifacts!
        float eps = mix(0.35, 2.2, smoothstep(80.0, 950.0, dist));
        float h0 = waveHeight(p, uTime);
        float hx = waveHeight(p + vec2(eps, 0.0), uTime);
        float hz = waveHeight(p + vec2(0.0, eps), uTime);
        float normalAmp = mix(0.30, 0.11, smoothstep(140.0, 1100.0, dist));
        vec3 n = normalize(vec3((h0 - hx) * normalAmp / max(eps, 0.35), 1.0, (h0 - hz) * normalAmp / max(eps, 0.35)));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.6);

        // Deep Victoria Harbour jade-slate absorption + crisp grazing sky Fresnel
        vec3 col = mix(uBaseColor, uSkyHorizon * 0.96, clamp(fresnel * 0.86, 0.0, 0.88));

        // Optical depth modulation + soft organic wind-ripple sparkle
        col *= mix(vec3(0.62, 0.84, 0.89), vec3(0.92, 0.97, 1.0), 0.5 + 0.5 * h0);
        float crest = max(0.0, h0 - 0.38) * (1.0 - smoothstep(180.0, 1100.0, dist));
        col += vec3(0.035, 0.058, 0.07) * crest;

        // Vertical shimmering Kowloon & TST skyline reflection columns across Victoria Harbour
        float klnMask = (1.0 - smoothstep(-620.0, -340.0, p.y)) * smoothstep(-2150.0, -1450.0, p.y);
        float ripple = sin(dot(p, vec2(0.11, 0.62)) + uTime * 1.45)
                     + sin(dot(p, vec2(-0.18, 0.37)) - uTime * 1.85) + h0 * 1.2;
        float bearing = viewDir.x / max(abs(viewDir.z), 0.35) + ripple * 0.018;
        float warm = pow(0.5 + 0.5 * sin(bearing * 43.0 + sin(bearing * 17.0)), 6.0);
        float cool = pow(0.5 + 0.5 * cos(bearing * 29.0), 5.0);
        float shimmer = smoothstep(-0.6, 1.5, ripple);
        col += (vec3(0.88, 0.55, 0.26) * warm + uHighlightColor * cool)
             * (0.08 + 0.48 * shimmer) * klnMask * (0.1 + uNeonStrength * 0.52);

        // Warm Central Star Ferry Pier 7 / Maritime Museum / Pier 9-10 waterfront light reflections!
        float pier7Prox = exp(-length((p - vec2(205.0, -545.0)) / vec2(58.0, 52.0)));
        float pier8Prox = exp(-length((p - vec2(298.0, -505.0)) / vec2(52.0, 48.0)));
        float pier9Prox = exp(-length((p - vec2(362.0, -432.0)) / vec2(62.0, 38.0)));
        float pier10Prox = exp(-length((p - vec2(386.0, -354.0)) / vec2(62.0, 38.0)));
        float pierGlow = (pier7Prox + pier8Prox * 0.85) * (0.48 + 0.52 * shimmer);
        float canopyGlow = (pier9Prox + pier10Prox) * (0.45 + 0.55 * shimmer);
        col += vec3(0.95, 0.68, 0.32) * pierGlow * (0.09 + uNeonStrength * 0.34);
        col += vec3(0.76, 0.88, 0.96) * canopyGlow * (0.07 + uNeonStrength * 0.28);

        // Solar / lunar specular glitter path
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(n, halfVec), 0.0), 86.0);
        col += uSunColor * spec * 1.05;

        // Atmospheric distance fade into horizon
        float horizonFade = smoothstep(560.0, 2350.0, dist);
        col = mix(col, uSkyHorizon * 0.84, horizonFade * 0.85);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geo = new THREE.PlaneGeometry(9200, 5200, 1, 1);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -0.82, -2100);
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
