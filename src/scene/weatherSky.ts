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
 * Photorealistic Physical Victoria Harbour Ocean Water:
 * - Real-time hardware Planar Mirror Reflection (WebGLRenderTarget + Lengyel oblique near-plane clipping)
 *   reflecting the ACTUAL animated sky clouds, Pier 7/8/9/10, moored Star Ferry, ICC, M+, TST & HKCEC!
 * - 4-layer counter-drifting seamless 1024x1024 ocean normal map (swell + harbour chop + wind ripples)
 * - Physical Schlick Fresnel, subsurface emerald-jade wave scattering, dual-lobe GGX sun/moon glitter
 * - Animated concentric raindrop splash ripples in Rain/Storm weather + seamless FogExp2 horizon melt
 */
export function createVictoriaHarbourWater() {
  const textureLoader = new THREE.TextureLoader();
  const normalTex = textureLoader.load('./textures/water_normals.jpg');
  normalTex.wrapS = THREE.RepeatWrapping;
  normalTex.wrapT = THREE.RepeatWrapping;
  normalTex.anisotropy = 4;

  // Linear HDR half-float planar reflection target (640x640 keeps M4 MacBook Air locked near 60fps!)
  const renderTarget = new THREE.WebGLRenderTarget(640, 640, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType,
    depthBuffer: true,
    stencilBuffer: false,
  });

  const textureMatrix = new THREE.Matrix4();
  const uniforms = {
    uTime: { value: 0 },
    uNormalMap: { value: normalTex },
    uMirrorMap: { value: renderTarget.texture },
    uTextureMatrix: { value: textureMatrix },
    uBaseColor: { value: new THREE.Color('#072230') },
    uHighlightColor: { value: new THREE.Color('#3db5aa') },
    uSkyHorizon: { value: new THREE.Color('#11263c') },
    uSunDir: { value: new THREE.Vector3(-0.6, 0.2, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#ff9d62') },
    uSunStrength: { value: 0.85 },
    uNeonStrength: { value: 1.0 },
    uRainStrength: { value: 0.0 },
    uFogColor: { value: new THREE.Color('#112338') },
    uFogDensity: { value: 0.0005 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: false,
    vertexShader: `
      uniform mat4 uTextureMatrix;
      varying vec3 vWorldPos;
      varying vec4 vMirrorCoord;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vMirrorCoord = uTextureMatrix * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uNormalMap;
      uniform sampler2D uMirrorMap;
      uniform vec3 uBaseColor;
      uniform vec3 uHighlightColor;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunStrength;
      uniform float uNeonStrength;
      uniform float uRainStrength;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vWorldPos;
      varying vec4 vMirrorCoord;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.53);
        return fract(p.x * p.y);
      }

      // 4-layer prime-ratio ocean normal map sampling (authentic choppy Victoria Harbour swell + wind ripples)
      vec3 sampleHarbourNormal(vec2 p, float t, float dist) {
        // Layer 1 & 2: Primary harbour swell & counter-drifting ferry-wake chop
        vec2 uv0 = p / 34.0 + vec2(t * 0.024, t * 0.015);
        vec2 uv1 = p / 23.0 + vec2(-t * 0.019, t * 0.027);
        // Layer 3: Broad undulation to break up any distant tiling completely
        vec2 uv2 = p / 138.0 + vec2(t * 0.007, -t * 0.009);
        // Layer 4: Fine brisk wind capillary detail (smoothly attenuated with distance to kill aliasing!)
        vec2 uv3 = p / 8.5 + vec2(-t * 0.036, -t * 0.022);

        vec3 n0 = texture2D(uNormalMap, uv0).xyz * 2.0 - 1.0;
        vec3 n1 = texture2D(uNormalMap, uv1).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uNormalMap, uv2).xyz * 2.0 - 1.0;
        vec3 n3 = texture2D(uNormalMap, uv3).xyz * 2.0 - 1.0;

        float detailWeight = 1.0 - smoothstep(45.0, 320.0, dist);
        float chopWeight = 1.0 - smoothstep(260.0, 1450.0, dist);
        vec3 combined = n0 * (0.42 * chopWeight + 0.14) + n1 * (0.38 * chopWeight + 0.12) + n2 * 0.36 + n3 * (0.28 * detailWeight);

        // Convert tangent-space normal (Z-up) to world space (Y-up) with realistic harbour wave steepness
        float waveAmp = mix(0.68, 0.24, smoothstep(140.0, 1200.0, dist));
        vec3 N = normalize(vec3(combined.x * waveAmp, 1.0, combined.y * waveAmp));

        // Animated concentric raindrop splash ripples during rain / storm!
        if (uRainStrength > 0.02 && dist < 72.0) {
          vec2 cell = floor(p * 0.85);
          vec2 f = fract(p * 0.85) - 0.5;
          float rnd = hash21(cell);
          float phase = fract(t * 1.45 + rnd * 7.13);
          float d = length(f - (vec2(hash21(cell + 13.7), hash21(cell + 29.3)) - 0.5) * 0.45);
          float ring = sin((d - phase * 0.46) * 44.0) * exp(-d * 10.5) * (1.0 - phase) * smoothstep(0.0, 0.08, phase);
          float rainFade = uRainStrength * (1.0 - smoothstep(24.0, 72.0, dist));
          vec2 rDir = normalize(f + 0.001);
          N = normalize(N + vec3(rDir.x * ring, 0.0, rDir.y * ring) * 0.42 * rainFade);
        }

        return N;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        vec3 viewVec = cameraPosition - vWorldPos;
        float dist = length(viewVec);
        vec3 viewDir = viewVec / max(dist, 0.001);
        vec3 sunDir = normalize(uSunDir);

        vec3 N = sampleHarbourNormal(p, uTime, dist);

        // 1. Real-time Planar Mirror Reflection distorted physically by ocean wave normals!
        float distNorm = clamp(dist / 36.0, 0.25, 10.0);
        float distortAmt = mix(0.058, 0.026, smoothstep(30.0, 500.0, dist)) / sqrt(distNorm);
        vec2 projUV = vMirrorCoord.xy / max(vMirrorCoord.w, 0.0001);
        // Slightly stronger vertical (v) wave stretch mimics authentic rippling vertical light columns!
        vec2 reflUV = projUV + vec2(N.x * distortAmt * 0.72, N.z * distortAmt * 1.38);
        reflUV = clamp(reflUV, vec2(0.002), vec2(0.998));

        // 3-tap soft vertical blur in reflection for realistic choppy water micro-roughness
        vec3 reflCenter = texture2D(uMirrorMap, reflUV).rgb;
        vec3 reflUp = texture2D(uMirrorMap, clamp(reflUV + vec2(0.0, 0.0045), vec2(0.002), vec2(0.998))).rgb;
        vec3 reflDn = texture2D(uMirrorMap, clamp(reflUV - vec2(0.0, 0.0045), vec2(0.002), vec2(0.998))).rgb;
        vec3 reflection = reflCenter * 0.56 + (reflUp + reflDn) * 0.22;

        // 2. Physical Schlick Fresnel (real water F0 = 0.024 -> steep = deep jade water, grazing = mirror!)
        float NdotV = max(dot(N, viewDir), 0.0);
        float fresnel = 0.028 + 0.972 * pow(1.0 - NdotV, 4.4);
        // Subtle grazing clamp so even at far horizon it retains subtle maritime depth
        fresnel = clamp(fresnel * 1.06, 0.04, 0.94);

        // 3. Deep Victoria Harbour emerald-teal underwater absorption + sunlit subsurface crest scatter
        float crestHeight = clamp((N.x + N.z) * 0.5 + 0.5, 0.0, 1.0);
        vec3 deepWater = uBaseColor * mix(0.74, 1.08, crestHeight);
        // Backlit subtropical turquoise-jade scatter through wave crests in daylight/sunset
        float backScatter = pow(max(dot(viewDir, -sunDir + N * 0.45), 0.0), 3.0) * max(sunDir.y + 0.15, 0.0);
        vec3 sssTint = mix(vec3(0.04, 0.24, 0.26), uHighlightColor * 0.45, 0.45);
        vec3 waterBody = deepWater + sssTint * (0.16 + backScatter * 0.65) * clamp(uSunStrength, 0.05, 1.15);

        // Combine deep sea body and real-time distorted planar reflection via Fresnel
        vec3 col = mix(waterBody, reflection, fresnel);

        // 4. Dual-lobe Physical Sun / Moon Specular Glitter Path (sharp diamond glints + warm sheen!)
        vec3 halfVec = normalize(sunDir + viewDir);
        float NdotH = max(dot(N, halfVec), 0.0);
        float glintSharp = pow(NdotH, 340.0) * 2.4;
        float glintBroad = pow(NdotH, 42.0) * 0.32;
        col += uSunColor * (glintSharp + glintBroad) * clamp(uSunStrength, 0.12, 1.25);

        // 5. Subtle Victoria Harbour nearshore froth / aerated crest texture close to Central piers
        float nearPiers =
          exp(-length((p - vec2(207.0, -544.0)) / vec2(28.0, 44.0))) +
          exp(-length((p - vec2(298.0, -505.0)) / vec2(26.0, 42.0))) +
          exp(-length((p - vec2(355.0, -430.0)) / vec2(44.0, 20.0))) +
          exp(-length((p - vec2(382.0, -352.0)) / vec2(44.0, 20.0)));
        float foamPattern = smoothstep(0.66, 0.88, crestHeight) * clamp(nearPiers, 0.0, 1.0);
        vec3 foamCol = mix(vec3(0.32, 0.42, 0.46), vec3(0.76, 0.84, 0.86), clamp(uSunStrength, 0.15, 1.0));
        col = mix(col, foamCol, foamPattern * 0.26);

        // 6. Exact scene FogExp2 integration so far Victoria Harbour water melts seamlessly into the horizon!
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.98));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geo = new THREE.PlaneGeometry(9200, 5200, 1, 1);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -0.82, -2100);

  // ---- PLANAR MIRROR CAMERA + LENGYEL OBLIQUE NEAR-PLANE CLIPPING ----
  const mirrorPlane = new THREE.Plane();
  const planeNormal = new THREE.Vector3();
  const mirrorWorldPos = new THREE.Vector3();
  const camWorldPos = new THREE.Vector3();
  const rotMat = new THREE.Matrix4();
  const lookAtPos = new THREE.Vector3();
  const clipPlane = new THREE.Vector4();
  const viewVec = new THREE.Vector3();
  const targetVec = new THREE.Vector3();
  const qVec = new THREE.Vector4();
  const mirrorCamera = new THREE.PerspectiveCamera();

  let frameSkipCounter = 0;

  mesh.onBeforeRender = (renderer, scene, camera) => {
    mirrorWorldPos.setFromMatrixPosition(mesh.matrixWorld);
    camWorldPos.setFromMatrixPosition(camera.matrixWorld);
    rotMat.extractRotation(mesh.matrixWorld);
    planeNormal.set(0, 0, 1).applyMatrix4(rotMat);

    // Task I05: Occlusion & inland culling — skip planar mirror pass deep inside Central streets
    // (Pedder St / Queen's Rd / LKF have full building occlusion toward Victoria Harbour!)
    const inlandOccluded = camWorldPos.z > -120 && camWorldPos.y < 14;
    if (inlandOccluded) return;

    // Far-distance reflection throttling: at >220m from seawall update every 2nd frame; waterfront stays 100% live!
    frameSkipCounter = (frameSkipCounter + 1) & 1;
    if (camWorldPos.z > -320 && camWorldPos.y < 18 && frameSkipCounter === 1) return;

    viewVec.subVectors(mirrorWorldPos, camWorldPos);
    if (viewVec.dot(planeNormal) > 0) return;

    viewVec.reflect(planeNormal).negate().add(mirrorWorldPos);
    rotMat.extractRotation(camera.matrixWorld);
    lookAtPos.set(0, 0, -1).applyMatrix4(rotMat).add(camWorldPos);
    targetVec.subVectors(mirrorWorldPos, lookAtPos).reflect(planeNormal).negate().add(mirrorWorldPos);

    mirrorCamera.position.copy(viewVec);
    mirrorCamera.up.set(0, 1, 0).applyMatrix4(rotMat).reflect(planeNormal);
    mirrorCamera.lookAt(targetVec);
    mirrorCamera.far = (camera as THREE.PerspectiveCamera).far || 9600;
    mirrorCamera.updateMatrixWorld();
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);

    textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    textureMatrix.multiply(mirrorCamera.projectionMatrix);
    textureMatrix.multiply(mirrorCamera.matrixWorldInverse);

    // Lengyel oblique clip plane clips anything below the water plane so underwater hulls/walls never leak!
    mirrorPlane.setFromNormalAndCoplanarPoint(planeNormal, mirrorWorldPos);
    mirrorPlane.applyMatrix4(mirrorCamera.matrixWorldInverse);
    clipPlane.set(mirrorPlane.normal.x, mirrorPlane.normal.y, mirrorPlane.normal.z, mirrorPlane.constant);

    const proj = mirrorCamera.projectionMatrix;
    qVec.x = (Math.sign(clipPlane.x) + proj.elements[8]) / proj.elements[0];
    qVec.y = (Math.sign(clipPlane.y) + proj.elements[9]) / proj.elements[5];
    qVec.z = -1.0;
    qVec.w = (1.0 + proj.elements[10]) / proj.elements[14];
    clipPlane.multiplyScalar(2.0 / clipPlane.dot(qVec));

    proj.elements[2] = clipPlane.x;
    proj.elements[6] = clipPlane.y;
    proj.elements[10] = clipPlane.z + 1.0 + 0.0025;
    proj.elements[14] = clipPlane.w;

    const prevRT = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled;
    const prevShadowAuto = renderer.shadowMap.autoUpdate;

    mesh.visible = false;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;

    renderer.setRenderTarget(renderTarget);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, mirrorCamera);

    mesh.visible = true;
    renderer.xr.enabled = prevXr;
    renderer.shadowMap.autoUpdate = prevShadowAuto;
    renderer.setRenderTarget(prevRT);
  };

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
    const rate = targetOpacity < 0.01 ? 14 : 4;
    this.mat.opacity += (targetOpacity - this.mat.opacity) * Math.min(1, dt * rate);
    if (targetOpacity < 0.01 && this.mat.opacity < 0.03) this.mat.opacity = 0;
    this.lines.visible = this.mat.opacity > 0.015;
    if (!this.lines.visible) return;

    const speedMul = weather === 'storm' ? 1.5 : 1.0;
    for (let i = 0; i < this.count; i++) {
      const idx = i * 6;
      let x = this.positions[idx] - 1.2 * dt * speedMul;
      let y = this.positions[idx + 1] - this.speeds[i] * dt * speedMul;
      let z = this.positions[idx + 2];

      // Task I07 & C06: Canopy shelter rain mask (footbridge, Pier 7/9/10 canopies & HK bus stop shelters block falling rain!)
      const underBridgeCanopy = Math.abs(x - 83.2) < 3.4 && z > -506 && z < -414 && y < 6.4;
      const underPier9Canopy = x > 314 && x < 390 && z > -460 && z < -325 && y < 6.5;
      const underPier7Canopy = x > 142 && x < 168 && z > -526 && z < -496 && y < 6.2;
      const underBusShelter =
        y < 2.95 &&
        ((Math.abs(x - -125.0) < 3.4 && Math.abs(z - 15.2) < 1.6) ||
          (Math.abs(x - -175.0) < 3.4 && Math.abs(z - 34.5) < 1.6) ||
          (Math.abs(x - -158.0) < 3.4 && Math.abs(z - -172.0) < 1.6) ||
          (Math.abs(x - 46.0) < 3.4 && Math.abs(z - -482.0) < 1.6));

      if (
        y < 0 ||
        underBridgeCanopy ||
        underPier9Canopy ||
        underPier7Canopy ||
        underBusShelter ||
        Math.abs(x - centerX) > 75 ||
        Math.abs(z - centerZ) > 75
      ) {
        x = centerX + (Math.random() - 0.5) * 135;
        y = 26 + Math.random() * 20;
        z = centerZ + (Math.random() - 0.5) * 135;
      }
      this.writeDrop(i, x, y, z);
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
  }
}
