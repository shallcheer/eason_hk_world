import { ground, walkHeight, bridgeX, bridgeEnd, bridgeStart, deckY } from './grade';
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { useGameStore } from '../store/gameStore';
import {
  buildCentralWorld,
  CENTRAL_CURATED_SPOTS,
  CENTRAL_SEAT_SPOTS,
  centralApproach,
  onCentralGround,
  findNearbyCentralBuilding,
  findNearestCentralStreet,
  resolvePolygonCollisions,
} from './centralWorld';
import { createSkyDome, createVictoriaHarbourWater, RainSystem } from './weatherSky';
import { computeAtmosphereState } from './hkAstronomy';
import { PlayerAvatar, SitStyle } from './playerAvatar';
import { UI_TEXT } from '../i18n/translations';

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt));
}

export const HongKongCanvas: React.FC = () => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;

    // 1. WebGL Renderer (M4-friendly pixel budget + soft PCF shadows)
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    const ratio = (w: number, h: number) =>
      Math.min(window.devicePixelRatio, 2, Math.sqrt(2160000 / (w * h)));
    renderer.setPixelRatio(ratio(initW, initH));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.setSize(initW, initH);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    // 2. Scene & Extended Panoramic Camera
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2('#0c1b2c', 0.00085);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(48, initW / initH, 0.12, 9600);

    // 3. Post-processing Cinema Bloom
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.28, 0.52, 0.74);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    // 4. Lighting
    const sunLight = new THREE.DirectionalLight(0xffcf91, 1.45);
    sunLight.position.set(-220, 140, 120);
    scene.add(sunLight, sunLight.target);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    Object.assign(sunLight.shadow.camera, {
      left: -110,
      right: 110,
      top: 110,
      bottom: -110,
      near: 2,
      far: 1150,
    });
    sunLight.shadow.camera.updateProjectionMatrix();
    sunLight.shadow.normalBias = 0.12;
    sunLight.shadow.bias = -0.00012;
    let shadowKey = '';
    const shadowCenter = new THREE.Vector3();

    const hemiLight = new THREE.HemisphereLight(0x466b94, 0x3a322c, 1.25);
    scene.add(hemiLight);

    const ambientFill = new THREE.AmbientLight(0x9ab0c9, 0.34);
    scene.add(ambientFill);

    // Warm street-bounce light gently following protagonist
    const avatarLight = new THREE.PointLight(0xffdda8, 6.2, 22, 1.45);
    avatarLight.position.set(-149.6, 4.5, 24.2);
    scene.add(avatarLight);

    // 5. Sky Dome, Victoria Harbour Water, Rain & 1:1 Real Central World
    const sky = createSkyDome();
    scene.add(sky.mesh);

    const water = createVictoriaHarbourWater();
    scene.add(water.mesh);

    const world = buildCentralWorld();
    scene.add(world.root);

    const rain = new RainSystem(2400);
    scene.add(rain.lines);

    const avatar = new PlayerAvatar();
    scene.add(avatar.group);

    // 6. GTA-Style Subtle Golden 3D GPS Waypoint Light Beam
    const waypointBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 1.1, 240, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf5c67a,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    waypointBeam.visible = false;
    scene.add(waypointBeam);

    // Player, Physics & Zero-Jitter Spherical Camera Rig State
    const initial = useGameStore.getState();
    const playerPos = new THREE.Vector3(...initial.playerPosition);
    let playerYaw = initial.playerYaw;
    let camYaw = initial.playerYaw;
    let camPitch = 0.04; // negative = looking UP at skyscrapers, positive = looking DOWN
    let smoothCamYaw = camYaw;
    let smoothCamPitch = camPitch;
    let userCamDist = 3.25; // Mouse-wheel zoomable 3rd-person distance (2.0m..6.4m)
    let smoothCamDist = userCamDist;

    // Smooth horizontal velocity & turn tracking (zero snap, zero foot-sliding!)
    let velX = 0;
    let velZ = 0;
    let prevPlayerYaw = playerYaw;

    // Locomotion action physics (Jump & Sit!)
    let verticalVel = 0;
    let isAirborne = false;
    let isSitting = false;
    let sitStyle: SitStyle = 'ground';

    // Clean stand-up helper: steps smoothly forward off bench colliders so player never clips inside bench!
    const standUpFromSit = () => {
      if (!isSitting) return;
      if (sitStyle === 'bench') {
        const fx = -Math.sin(playerYaw);
        const fz = -Math.cos(playerYaw);
        playerPos.x += fx * 0.68;
        playerPos.z += fz * 0.68;
        resolvePolygonCollisions(playerPos, world.colliders, 0.48);
      }
      isSitting = false;
    };

    let lastScreen = initial.screen;
    let lastTeleportNonce = initial.teleportNonce;
    let lastCaptureCount = initial.captureRequested;

    const pivotVec = new THREE.Vector3();
    const camDirVec = new THREE.Vector3();
    const probe = new THREE.Vector3();

    /**
     * Smooth, continuous binary-refined camera obstacle distance finder.
     * NEVER snaps camera.position back and forth on discrete steps — completely eliminates upward-pitch jitter!
     */
    const findSafeCameraDistance = (
      origin: THREE.Vector3,
      dirToCam: THREE.Vector3,
      maxDist: number
    ): number => {
      const checkHit = (d: number): boolean => {
        probe.copy(origin).addScaledVector(dirToCam, d);
        const { x, y, z } = probe;
        // Ground, pier deck & sloped terrain clearance (smooth margin)
        if (y < ground(x, z) + 0.36) return true;
        // Elevated footbridge deck clearance
        if (Math.abs(x - bridgeX) < 2.45 && deckY(z) > 0 && Math.abs(y - (deckY(z) - 0.15)) < 0.38) {
          return true;
        }
        // Building polygon wall clearance
        resolvePolygonCollisions(probe, world.colliders, 0.26);
        return Math.hypot(probe.x - x, probe.z - z) > 0.002;
      };

      const samples = 14;
      let clearD = 0.55;
      for (let i = 1; i <= samples; i++) {
        const d = (maxDist * i) / samples;
        if (checkHit(d)) {
          // 5-iteration binary refinement between clearD and d -> sub-centimeter smooth boundary!
          let lo = clearD;
          let hi = d;
          for (let b = 0; b < 5; b++) {
            const mid = (lo + hi) * 0.5;
            if (checkHit(mid)) hi = mid;
            else lo = mid;
          }
          return Math.max(0.65, lo - 0.08);
        }
        clearD = d;
      }
      return maxDist;
    };

    const findNearestSeat = () => {
      let best: (typeof CENTRAL_SEAT_SPOTS)[number] | null = null;
      let bestDist = 3.8;
      for (const s of CENTRAL_SEAT_SPOTS) {
        const d = Math.hypot(playerPos.x - s.x, playerPos.z - s.z);
        if (d < bestDist) {
          bestDist = d;
          best = s;
        }
      }
      return best;
    };

    // Input Tracking
    const keys: Record<string, boolean> = {};
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      keys[code] = true;

      const st = useGameStore.getState();

      // ESC closes any open modal on BOTH Title Screen and Playing Screen!
      if (code === 'Escape' && !e.repeat && st.modal !== 'none') {
        st.setModal('none');
        return;
      }

      if (st.screen !== 'playing' || st.transit?.active) return;

      // Instant single-tap WASD / Arrow key cleanly stands up from sitting!
      if (
        isSitting &&
        st.modal === 'none' &&
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)
      ) {
        standUpFromSit();
      }

      if (code === 'KeyM' && !e.repeat) {
        if (st.modal === 'map') {
          st.setModal('none');
        } else {
          st.openMap('district');
        }
      } else if (code === 'KeyV' && !e.repeat && st.modal === 'none') {
        st.cycleCameraMode();
      } else if (code === 'KeyC' && !e.repeat && st.modal === 'none') {
        st.requestPhotoCapture();
      } else if (code === 'Space' && !e.repeat && st.modal === 'none') {
        e.preventDefault();
        if (isSitting) {
          standUpFromSit();
        } else if (!isAirborne) {
          verticalVel = 5.95;
          isAirborne = true;
        }
      } else if (code === 'KeyE' && !e.repeat && st.modal === 'none') {
        if (!isAirborne) {
          if (isSitting) {
            standUpFromSit();
          } else {
            const seat = findNearestSeat();
            velX = 0;
            velZ = 0;
            if (seat) {
              playerPos.x = seat.x;
              playerPos.z = seat.z;
              playerPos.y = walkHeight(seat.x, seat.z, playerPos.y);
              playerYaw = seat.yaw;
              sitStyle = 'bench';
              isSitting = true;
              st.showToast(seat.label[st.settings.language]);
            } else {
              sitStyle = 'ground';
              isSitting = true;
            }
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      const st = useGameStore.getState();
      if (st.screen !== 'playing' || st.modal !== 'none' || st.transit?.active) return;
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const sens = useGameStore.getState().settings.cameraSensitivity;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      camYaw -= dx * 0.0042 * sens;
      // Clean pitch range (-0.88 rad up to skyscrapers, +0.72 rad down) — zero gimbal/tan explosion!
      camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0032 * sens, -0.88, 0.72);
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      const st = useGameStore.getState();
      if (st.screen !== 'playing' || st.modal !== 'none' || st.cameraMode !== 'third') return;
      userCamDist = THREE.MathUtils.clamp(userCamDist + e.deltaY * 0.0028, 2.0, 6.4);
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(ratio(w, h));
      composer.setPixelRatio(ratio(w, h));
      renderer.setSize(w, h);
      composer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });

    const clockInterval = window.setInterval(() => {
      const st = useGameStore.getState();
      if (st.liveTimeSync) {
        st.useLiveHongKongTime();
      }
    }, 30000);

    const viewpoints = CENTRAL_CURATED_SPOTS.flatMap((p) => (p.alternate ? [p, p.alternate] : [p]));
    const clock = new THREE.Clock();
    let syncTimer = 0;
    let animId = 0;
    const smoothLookAt = new THREE.Vector3(-149.6, 2, 0);
    const sunDirVec = new THREE.Vector3();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      const st = useGameStore.getState();

      // Sync spawn when entering playing screen or teleporting from GTA Map
      if (st.screen !== lastScreen || st.teleportNonce !== lastTeleportNonce) {
        const spawn = centralApproach(st.playerPosition[0], st.playerPosition[2]);
        playerPos.set(spawn.x, 0, spawn.z);
        resolvePolygonCollisions(playerPos, world.colliders);
        playerYaw = st.playerYaw;
        camYaw = st.playerYaw;
        const spot = viewpoints.find((p) => Math.hypot(p.x - spawn.x, p.z - spawn.z) < 1);
        camPitch = THREE.MathUtils.clamp(spot?.pitch ?? 0.03, -0.82, 0.65);
        smoothCamYaw = camYaw;
        smoothCamPitch = camPitch;
        smoothCamDist = userCamDist;
        velX = 0;
        velZ = 0;
        prevPlayerYaw = playerYaw;
        isSitting = false;
        isAirborne = false;
        verticalVel = 0;
        playerPos.y = walkHeight(playerPos.x, playerPos.z, st.playerPosition[1]);
        lastScreen = st.screen;
        lastTeleportNonce = st.teleportNonce;

        const fx = -Math.sin(camYaw);
        const fz = -Math.cos(camYaw);
        camera.position.set(playerPos.x - fx * 3.0, playerPos.y + 1.75, playerPos.z - fz * 3.0);
        smoothLookAt.set(playerPos.x + fx * 12, playerPos.y + 1.45, playerPos.z + fz * 12);
      }

      // 1. Real Astronomical HK Time + 4 Seasons + Weather Atmosphere
      const atmo = computeAtmosphereState(st.hourOfDay, st.season, st.weather, st.solarInfo);
      const lerpRate = Math.min(1, dt * 3.5);

      sunDirVec.set(...atmo.sunPosition).normalize();

      sky.uniforms.uTime.value = elapsed;
      sky.uniforms.uTopColor.value.lerp(atmo.skyTop, lerpRate);
      sky.uniforms.uHorizonColor.value.lerp(atmo.skyHorizon, lerpRate);
      sky.uniforms.uBottomColor.value.lerp(atmo.skyBottom, lerpRate);
      sky.uniforms.uSunDir.value.lerp(sunDirVec, lerpRate).normalize();
      sky.uniforms.uSunColor.value.lerp(atmo.sunColor, lerpRate);
      sky.uniforms.uCloudCoverage.value = THREE.MathUtils.lerp(
        sky.uniforms.uCloudCoverage.value,
        atmo.cloudCoverage,
        lerpRate
      );
      const targetNight = atmo.isNight ? 1.0 : THREE.MathUtils.clamp((-atmo.sunElevationDeg + 3) / 12, 0, 1);
      sky.uniforms.uNightFactor.value = THREE.MathUtils.lerp(
        sky.uniforms.uNightFactor.value,
        targetNight,
        lerpRate
      );
      const targetSunStrength =
        st.weather === 'overcast'
          ? 0.06
          : atmo.sunElevationDeg > -6
            ? Math.min(1.25, (atmo.sunElevationDeg + 8) / 18)
            : 0.14;
      sky.uniforms.uSunStrength.value = THREE.MathUtils.lerp(
        sky.uniforms.uSunStrength.value,
        targetSunStrength,
        lerpRate
      );
      sky.mesh.position.set(camera.position.x, 0, camera.position.z);

      fog.color.lerp(atmo.fogColor, lerpRate);
      fog.density = THREE.MathUtils.lerp(fog.density, atmo.fogDensity * 0.62, lerpRate);

      sunLight.color.lerp(atmo.sunColor, lerpRate);
      sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, atmo.sunIntensity, lerpRate);
      const sx = Math.round(playerPos.x / 35) * 35;
      const sz = Math.round(playerPos.z / 35) * 35;
      const key = [sx, sz, Math.round(st.hourOfDay * 30), st.season].join('/');
      if (key !== shadowKey) {
        shadowKey = key;
        shadowCenter.set(sx, ground(sx, sz), sz);
        sunLight.target.position.copy(shadowCenter);
        sunLight.position.copy(shadowCenter).addScaledVector(sunDirVec, 640);
        renderer.shadowMap.needsUpdate = true;
      }

      hemiLight.color.lerp(atmo.hemiSky, lerpRate);
      hemiLight.groundColor.lerp(atmo.hemiGround.clone().offsetHSL(0, 0, 0.14), lerpRate);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, atmo.hemiIntensity * 1.45, lerpRate);
      ambientFill.intensity = THREE.MathUtils.lerp(ambientFill.intensity, atmo.isNight ? 0.34 : 0.5, lerpRate);

      water.uniforms.uTime.value = elapsed;
      water.uniforms.uBaseColor.value.lerp(atmo.waterBase, lerpRate);
      water.uniforms.uHighlightColor.value.lerp(atmo.waterHighlight, lerpRate);
      water.uniforms.uSkyHorizon.value.lerp(atmo.skyHorizon, lerpRate);
      water.uniforms.uSunDir.value.lerp(sunDirVec, lerpRate).normalize();
      water.uniforms.uSunColor.value.lerp(atmo.sunColor, lerpRate);
      water.uniforms.uSunStrength.value = THREE.MathUtils.lerp(
        water.uniforms.uSunStrength.value,
        targetSunStrength,
        lerpRate
      );
      water.uniforms.uNeonStrength.value = THREE.MathUtils.lerp(
        water.uniforms.uNeonStrength.value,
        atmo.neonStrength,
        lerpRate
      );
      water.uniforms.uRainStrength.value = THREE.MathUtils.lerp(
        water.uniforms.uRainStrength.value,
        st.weather === 'storm' ? 1.0 : st.weather === 'rain' ? 0.65 : 0.0,
        lerpRate
      );
      water.uniforms.uFogColor.value.copy(fog.color);
      water.uniforms.uFogDensity.value = fog.density;

      for (const m of world.neonMaterials) {
        m.emissiveIntensity = THREE.MathUtils.lerp(
          m.emissiveIntensity,
          Math.max(0.45, atmo.neonStrength * 0.88),
          lerpRate
        );
      }
      for (const m of world.windowMaterials) {
        m.emissiveIntensity = THREE.MathUtils.lerp(
          m.emissiveIntensity,
          atmo.windowStrength * 0.85,
          lerpRate
        );
      }
      for (const l of world.lampLights) {
        l.intensity = THREE.MathUtils.lerp(l.intensity, atmo.isNight ? 18 : 6, lerpRate);
      }
      for (const m of world.roadMaterials) {
        m.roughness = THREE.MathUtils.lerp(m.roughness, atmo.roadRoughness, lerpRate);
        m.metalness = THREE.MathUtils.lerp(m.metalness, atmo.roadMetalness, lerpRate);
      }

      bloomPass.strength = st.settings.bloom
        ? THREE.MathUtils.lerp(bloomPass.strength, 0.16 + atmo.neonStrength * 0.12, lerpRate)
        : 0;

      if (st.waypoint && st.screen === 'playing') {
        waypointBeam.visible = true;
        waypointBeam.position.set(st.waypoint.x, 120, st.waypoint.z);
        if (Math.hypot(playerPos.x - st.waypoint.x, playerPos.z - st.waypoint.z) < 8) {
          st.setWaypoint(null);
        }
      } else {
        waypointBeam.visible = false;
      }

      // 2. Update World & Rain
      world.update(dt, elapsed, atmo.neonStrength, st.season, st.hourOfDay);
      const rainCenterX = st.screen === 'title' ? 85 : playerPos.x;
      const rainCenterZ = st.screen === 'title' ? -470 : playerPos.z;
      rain.lines.position.y = st.screen === 'playing' ? playerPos.y : 0;
      rain.update(dt, st.weather, rainCenterX, rainCenterZ, atmo.rainOpacity);

      // 3. Camera & Player Control
      if (st.screen === 'title') {
        avatar.update({
          dt,
          elapsed,
          speed: 0,
          distMoved: 0,
          turnRate: 0,
          isRunning: false,
          isAirborne: false,
          verticalVelocity: 0,
          justLanded: false,
          isSitting: false,
          sitStyle: 'ground',
          isRaining: false,
          visible: false,
          headLookYaw: 0,
        });
        const cx = 148 + Math.sin(elapsed * 0.08) * 34;
        const cz = -516 + Math.cos(elapsed * 0.06) * 14;
        camera.position.set(cx, 12.5 + Math.sin(elapsed * 0.2) * 1.8, cz);
        camera.lookAt(218, 8.5, -536);
      } else {
        let moveSpeed = 0;
        let distMoved = 0;
        let isRunning = false;
        let justLanded = false;
        const canControl = st.modal === 'none' && !st.transit?.active;

        const previousX = playerPos.x;
        const previousZ = playerPos.z;

        if (canControl) {
          let forward = 0;
          let strafe = 0;
          if (keys['KeyW'] || keys['ArrowUp']) forward += 1;
          if (keys['KeyS'] || keys['ArrowDown']) forward -= 1;
          if (keys['KeyA'] || keys['ArrowLeft']) strafe -= 1;
          if (keys['KeyD'] || keys['ArrowRight']) strafe += 1;

          // Moving with WASD automatically stands up cleanly off bench or ground!
          if (isSitting && (forward !== 0 || strafe !== 0)) {
            standUpFromSit();
          }

          isRunning = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
          // Brisk natural HK walking pace (2.55 m/s climbs Man Kwong footbridge cleanly!) + 5.8 m/s run
          const maxSpeed = isRunning ? 5.85 : 2.55;

          if (!isSitting) {
            let targetVx = 0;
            let targetVz = 0;
            if (forward !== 0 || strafe !== 0) {
              const len = Math.hypot(forward, strafe);
              const nf = forward / len;
              const ns = strafe / len;
              // True GTA-style camera-relative 8-directional locomotion (no forced camera spin!)
              const fx = -Math.sin(camYaw);
              const fz = -Math.cos(camYaw);
              const rx = Math.cos(camYaw);
              const rz = -Math.sin(camYaw);
              targetVx = (fx * nf + rx * ns) * maxSpeed;
              targetVz = (fz * nf + rz * ns) * maxSpeed;

              // Subtle optional gentle camera follow only when moving sideways while NOT dragging mouse
              if (st.cameraMode !== 'first' && strafe !== 0 && forward >= 0 && !isDragging) {
                camYaw -= strafe * 0.34 * dt;
              }
            }

            // Smooth acceleration & crisp deceleration (feels weighty and responsive, zero jerky snap!)
            const accel = forward !== 0 || strafe !== 0 ? 13.5 : 16.5;
            velX = damp(velX, targetVx, accel, dt);
            velZ = damp(velZ, targetVz, accel, dt);
            if (Math.hypot(velX, velZ) < 0.04) {
              velX = 0;
              velZ = 0;
            }

            const stepX = velX * dt;
            const stepZ = velZ * dt;
            const wantDist = Math.hypot(stepX, stepZ);

            if (wantDist > 0.0001) {
              const onBridge =
                previousZ > bridgeEnd &&
                previousZ < bridgeStart &&
                Math.abs(previousX - bridgeX) < 2.15 &&
                playerPos.y > 0.25;

              const tryStep = (dx: number, dz: number): boolean => {
                const cand = new THREE.Vector3(previousX + dx, playerPos.y, previousZ + dz);
                resolvePolygonCollisions(cand, world.colliders, 0.48);
                if (onBridge) cand.x = THREE.MathUtils.clamp(cand.x, bridgeX - 1.84, bridgeX + 1.84);
                const cx = cand.x;
                const cz = cand.z;
                const floorY = walkHeight(cx, cz, playerPos.y);
                const hitsSupport =
                  Math.abs(cx - bridgeX) < 1.03 &&
                  [-504, -483, -461, -439, -422].some((k) => Math.abs(cz - k) < 1.03);
                const blocked =
                  !onCentralGround(cx, cz) ||
                  (!onBridge && hitsSupport && floorY < 0.3) ||
                  (!onBridge && Math.abs(cx - bridgeX) < 2.15 && deckY(cz) > 0.32 && deckY(cz) < 2.1 && floorY < 0.1);
                if (blocked) return false;
                playerPos.x = cx;
                playerPos.z = cz;
                if (!isAirborne) playerPos.y = floorY;
                return true;
              };

              // Silky wall-sliding & coastline tangent sliding: never freezes dead on diagonal railing contact!
              let moved = tryStep(stepX, stepZ);
              if (!moved) {
                for (const angDeg of [25, -25, 50, -50, 72, -72]) {
                  const rad = (angDeg * Math.PI) / 180;
                  const ca = Math.cos(rad);
                  const sa = Math.sin(rad);
                  const rx = (stepX * ca - stepZ * sa) * 0.78;
                  const rz = (stepX * sa + stepZ * ca) * 0.78;
                  if (tryStep(rx, rz)) {
                    moved = true;
                    break;
                  }
                }
              }
              if (!moved) {
                if (!tryStep(stepX * 0.75, 0)) tryStep(0, stepZ * 0.75);
              }

              distMoved = Math.hypot(playerPos.x - previousX, playerPos.z - previousZ);
              moveSpeed = distMoved / Math.max(dt, 0.001);

              // Smoothly rotate character toward movement direction (1st-person locks to camera yaw)
              if (st.cameraMode === 'first') {
                playerYaw = camYaw;
              } else if (distMoved > 0.002) {
                const targetYaw = Math.atan2(-(playerPos.x - previousX), -(playerPos.z - previousZ));
                let diff = targetYaw - playerYaw;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                playerYaw += diff * Math.min(1, dt * 12);
              }
            } else if (st.cameraMode === 'first') {
              playerYaw = camYaw;
            }
          }
        } else {
          velX = 0;
          velZ = 0;
        }

        // Compute angular turn rate for natural banking lean
        let yawDelta = playerYaw - prevPlayerYaw;
        while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
        while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
        const turnRate = yawDelta / Math.max(dt, 0.001);
        prevPlayerYaw = playerYaw;

        // Vertical Jump & Gravity Physics (works seamlessly on DTM slopes, Pier 7-10 decks & elevated footbridge!)
        const surfaceY = walkHeight(playerPos.x, playerPos.z, playerPos.y);
        if (isAirborne) {
          verticalVel -= 17.2 * dt;
          playerPos.y += verticalVel * dt;
          if (playerPos.y <= surfaceY) {
            playerPos.y = surfaceY;
            verticalVel = 0;
            isAirborne = false;
            justLanded = true;
          }
        } else {
          playerPos.y = damp(playerPos.y, surfaceY, 22, dt);
        }

        // Compute subtle relative head turn toward camera look direction
        let relHeadYaw = camYaw - playerYaw;
        while (relHeadYaw > Math.PI) relHeadYaw -= Math.PI * 2;
        while (relHeadYaw < -Math.PI) relHeadYaw += Math.PI * 2;
        if (Math.abs(relHeadYaw) > Math.PI * 0.65) relHeadYaw = 0;

        avatar.group.position.copy(playerPos);
        avatar.group.rotation.y = playerYaw;
        avatarLight.position.set(
          playerPos.x + Math.sin(camYaw) * 2.0,
          playerPos.y + 4.2,
          playerPos.z + Math.cos(camYaw) * 2.0
        );

        const isRaining = st.weather === 'rain' || st.weather === 'storm';
        avatar.update({
          dt,
          elapsed,
          speed: moveSpeed,
          distMoved,
          turnRate,
          isRunning,
          isAirborne,
          verticalVelocity: verticalVel,
          justLanded,
          isSitting,
          sitStyle,
          isRaining,
          visible: st.cameraMode !== 'first',
          headLookYaw: relHeadYaw * 0.55,
        });

        // ========================
        // ZERO-JITTER SPHERICAL CINEMA CAMERA RIG (RULE-OF-THIRDS SHOULDER + WHEEL ZOOM!)
        // ========================
        smoothCamYaw = damp(smoothCamYaw, camYaw, 16, dt);
        smoothCamPitch = damp(smoothCamPitch, camPitch, 16, dt);

        const cosP = Math.cos(smoothCamPitch);
        const sinP = Math.sin(smoothCamPitch);
        const lookDirX = -Math.sin(smoothCamYaw) * cosP;
        const lookDirY = -sinP;
        const lookDirZ = -Math.cos(smoothCamYaw) * cosP;

        if (st.cameraMode === 'third') {
          // Rule-of-thirds right shoulder framing (0.46m offset keeps ICC / Pier 7 / street ahead unobstructed!)
          const runBoost = isRunning && moveSpeed > 3.2 ? 0.52 : 0;
          const targetDist = isSitting ? Math.min(userCamDist, 2.75) : userCamDist + runBoost;
          const rightOffset = 0.46;
          const pivotY = playerPos.y + (isSitting ? (sitStyle === 'bench' ? 1.08 : 0.74) : 1.48);

          pivotVec.set(
            playerPos.x + Math.cos(smoothCamYaw) * rightOffset,
            pivotY,
            playerPos.z - Math.sin(smoothCamYaw) * rightOffset
          );

          camDirVec.set(-lookDirX, -lookDirY, -lookDirZ).normalize();
          const safeDist = findSafeCameraDistance(pivotVec, camDirVec, targetDist);
          const distLambda = safeDist < smoothCamDist ? 26 : 8;
          smoothCamDist = damp(smoothCamDist, safeDist, distLambda, dt);

          camera.position.copy(pivotVec).addScaledVector(camDirVec, smoothCamDist);
          const targetLookX = pivotVec.x + lookDirX * 18;
          const targetLookY = pivotVec.y + lookDirY * 18;
          const targetLookZ = pivotVec.z + lookDirZ * 18;
          smoothLookAt.set(
            damp(smoothLookAt.x, targetLookX, 24, dt),
            damp(smoothLookAt.y, targetLookY, 24, dt),
            damp(smoothLookAt.z, targetLookZ, 24, dt)
          );
          camera.lookAt(smoothLookAt);
        } else if (st.cameraMode === 'first') {
          const eyeY = playerPos.y + (isSitting ? (sitStyle === 'bench' ? 1.24 : 1.02) : 1.66);
          camera.position.set(playerPos.x, eyeY, playerPos.z);
          camera.lookAt(
            playerPos.x + lookDirX * 26,
            eyeY + lookDirY * 26,
            playerPos.z + lookDirZ * 26
          );
        } else {
          // Cinematic wide cruising orbit
          const orbitYaw = smoothCamYaw + Math.sin(elapsed * 0.16) * 0.12;
          pivotVec.set(playerPos.x, playerPos.y + 1.6, playerPos.z);
          camDirVec.set(Math.sin(orbitYaw), 0.34, Math.cos(orbitYaw)).normalize();
          const safeDist = findSafeCameraDistance(pivotVec, camDirVec, 9.5);
          smoothCamDist = damp(smoothCamDist, safeDist, safeDist < smoothCamDist ? 22 : 5, dt);
          camera.position.copy(pivotVec).addScaledVector(camDirVec, smoothCamDist);
          smoothLookAt.set(
            damp(smoothLookAt.x, playerPos.x - Math.sin(orbitYaw) * 6, 8, dt),
            damp(smoothLookAt.y, playerPos.y + 1.8, 8, dt),
            damp(smoothLookAt.z, playerPos.z - Math.cos(orbitYaw) * 6, 8, dt)
          );
          camera.lookAt(smoothLookAt);
        }

        const cameraGap = Math.hypot(camera.position.x - playerPos.x, camera.position.z - playerPos.z);
        if (cameraGap < (isRaining && !isSitting ? 1.15 : 0.85)) {
          avatar.group.visible = false;
        }

        // Periodic HUD sync (live street, building, posture & nearby bench prompt!)
        syncTimer += dt;
        if (syncTimer > 0.12 && st.modal === 'none') {
          syncTimer = 0;
          const lang = st.settings.language;
          const nearBld = findNearbyCentralBuilding(playerPos.x, playerPos.z, lang);
          const nearSt = findNearestCentralStreet(playerPos.x, playerPos.z, lang);
          const nearSeat = !isSitting ? findNearestSeat() : null;
          st.syncPlayerTransform(
            [playerPos.x, playerPos.y, playerPos.z],
            camYaw,
            nearBld,
            nearSt,
            avatar.currentPosture,
            nearSeat ? nearSeat.label[lang] : null
          );
        }
      }

      composer.render();

      if (st.captureRequested !== lastCaptureCount) {
        lastCaptureCount = st.captureRequested;
        try {
          const dataUrl = renderer.domElement.toDataURL('image/jpeg', 0.9);
          st.addCapturedPhoto(dataUrl);
          st.showToast(UI_TEXT.hud.photoTaken[st.settings.language]);
        } catch {
          // ignore
        }
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.clearInterval(clockInterval);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      const resources = new Set<THREE.Material | THREE.Texture | THREE.BufferGeometry>();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Line) {
          resources.add(o.geometry);
          for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
            resources.add(mat);
            for (const val of Object.values(mat)) if (val instanceof THREE.Texture) resources.add(val);
          }
          if (o instanceof THREE.InstancedMesh) o.dispose();
        }
      });
      resources.forEach((o) => o.dispose());
      sunLight.shadow.dispose();
      bloomPass.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 0,
        cursor: 'grab',
      }}
      aria-label="Eason HK World 3D Viewport"
    />
  );
};
