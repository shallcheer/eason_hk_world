import { ground, walkHeightForLayer, resolveFloorLayer, FloorLayer, bridgeX, bridgeEnd, bridgeStart, deckY } from './grade';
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
  SeatSpot,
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
import { CENTRAL_BUILDINGS } from '../data/realCentralGIS';
import { buildLandmarkProfile, KOWLOON_ICC_LANDMARK } from '../data/landmarkProfiles';
import { computeWalkingRoute, distanceToRoute } from './navigation';
import { usePhonePayStore } from '../store/phonePayStore';
import { useStoryStore } from '../store/storyStore';
import { useDirectorStore, lensMmToVerticalFov } from '../store/directorStore';
import { livePerfTelemetryRef } from '../components/QaPerfInspector';
import { CENTRAL_STORY_VENUES, WORLD_TRANSIT_GATES } from '../data/storyTimeline';
import { hkSoundscape } from '../audio/hkSoundscape';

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
    renderer.toneMappingExposure = 1.02;
    container.appendChild(renderer.domElement);

    // 2. Scene & Extended Panoramic Camera (Task B03: tighter near/far ratio eliminates road Z-fighting)
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2('#0c1b2c', 0.00045);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(48, initW / initH, 0.25, 6200);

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
      left: -165,
      right: 165,
      top: 165,
      bottom: -165,
      near: 2,
      far: 1200,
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

    // Task J05: 3-Phase Central Christmas Tree & Festive Fairy Lights (Statue Square)
    const festivalGroup = new THREE.Group();
    const xmasTreeGroup = new THREE.Group();
    const statueY = ground(82, -26);
    xmasTreeGroup.position.set(82, statueY, -26);
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x16422b, roughness: 0.85 });
    const treeCone1 = new THREE.Mesh(new THREE.ConeGeometry(4.2, 10, 12), treeMat);
    treeCone1.position.y = 5.4;
    const treeCone2 = new THREE.Mesh(new THREE.ConeGeometry(3.1, 7.5, 12), treeMat);
    treeCone2.position.y = 10.6;
    const treeCone3 = new THREE.Mesh(new THREE.ConeGeometry(1.9, 5.0, 12), treeMat);
    treeCone3.position.y = 14.8;
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: 0xffc65c,
      emissiveIntensity: 2.2,
    });
    const treeStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), starMat);
    treeStar.position.y = 17.8;
    const treeGlow = new THREE.PointLight(0xffbe6b, 42, 46, 1.8);
    treeGlow.position.set(0, 9.5, 0);
    xmasTreeGroup.add(treeCone1, treeCone2, treeCone3, treeStar, treeGlow);

    const fairyGeo = new THREE.SphereGeometry(0.14, 6, 6);
    const fairyMat = new THREE.MeshStandardMaterial({
      color: 0xffdf99,
      emissive: 0xffb347,
      emissiveIntensity: 1.8,
    });
    const fairyCount = 72;
    const fairyInst = new THREE.InstancedMesh(fairyGeo, fairyMat, fairyCount);
    const fairyDummy = new THREE.Object3D();
    for (let i = 0; i < fairyCount; i++) {
      const h = 1.6 + (i / fairyCount) * 14.2;
      const r = Math.max(0.55, 4.15 * (1 - h / 17.2));
      const ang = i * 1.45;
      fairyDummy.position.set(Math.cos(ang) * r, h, Math.sin(ang) * r);
      fairyDummy.updateMatrix();
      fairyInst.setMatrixAt(i, fairyDummy.matrix);
    }
    fairyInst.instanceMatrix.needsUpdate = true;
    xmasTreeGroup.add(fairyInst);
    festivalGroup.add(xmasTreeGroup);
    scene.add(festivalGroup);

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

    // Locomotion action physics (Explicit Floor Layer C08 + Strict Bench Sitting C07!)
    let verticalVel = 0;
    let isAirborne = false;
    let floorLayer: FloorLayer = initial.floorLayer ?? 'ground';
    let isSitting = false;
    let activeSeat: SeatSpot | null = null;
    let sitStyle: SitStyle = 'bench';
    let smoothShoulder: number = initial.settings.cameraShoulder;
    let smoothFov = 48;

    // Clean stand-up helper (Task C07): tries front & side exit candidates so blocked exits switch sides safely!
    const standUpFromSit = () => {
      if (!isSitting) return;
      const fx = -Math.sin(playerYaw);
      const fz = -Math.cos(playerYaw);
      const rx = Math.cos(playerYaw);
      const rz = -Math.sin(playerYaw);
      const candidates: [number, number][] = activeSeat?.exitCandidates ?? [
        [0.72, 0],
        [0.68, 0.65],
        [0.68, -0.65],
      ];
      for (const [fwd, lat] of candidates) {
        const cx = playerPos.x + fx * fwd + rx * lat;
        const cz = playerPos.z + fz * fwd + rz * lat;
        const test = new THREE.Vector3(cx, playerPos.y, cz);
        resolvePolygonCollisions(test, world.colliders, 0.48);
        if (onCentralGround(test.x, test.z) && Math.hypot(test.x - cx, test.z - cz) < 0.22) {
          playerPos.x = test.x;
          playerPos.z = test.z;
          break;
        }
      }
      activeSeat = null;
      isSitting = false;
    };

    // Task L06: Last verified walkable ground point for graceful boundary recovery
    let lastSafeX = initial.playerPosition[0];
    let lastSafeZ = initial.playerPosition[2];
    // Task I03 & I04: Pre-store base intensities for distance-budgeted streetlamps
    const lampBaseIntensities = world.lampLights.map((l) => Math.max(12, l.intensity));
    const lampWorldPos = new THREE.Vector3();
    let lastScreen = initial.screen;
    let lastTeleportNonce = initial.teleportNonce;
    let lastCaptureCount = initial.captureRequested;
    let recordAccum = 0;
    // Task I07: Gradual surface wetness drying after rain stops
    let roadWetness = initial.weather === 'rain' || initial.weather === 'storm' ? 1 : initial.weather === 'damp' ? 0.55 : 0;

    // Task J13: Graceful WebGL context-loss recovery listeners
    const onContextLost = (e: Event) => {
      e.preventDefault();
      useGameStore.getState().showToast('圖形上下文暫時中斷，正在自動恢復中環 3D 場景…');
    };
    const onContextRestored = () => {
      useGameStore.getState().showToast('3D 圖形上下文已恢復');
      renderer.shadowMap.needsUpdate = true;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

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
    let dragMoved = false;
    let prevX = 0;
    let prevY = 0;
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    // Task A08: Occlusion-tested 3D raycast picking for Central buildings & distant Kowloon ICC!
    const inspectLandmarkAtScreenPos = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const origin = raycaster.ray.origin;
      const dir = raycaster.ray.direction;

      // Analytic ray-vs-AABB hit against ALL Central buildings (tests closer building occlusion first!)
      let nearestT = Infinity;
      let nearestBld: (typeof CENTRAL_BUILDINGS)[number] | null = null;
      const box = new THREE.Box3();
      const hitPt = new THREE.Vector3();

      for (const b of CENTRAL_BUILDINGS) {
        if (b.pts.length < 3) continue;
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const [px, pz] of b.pts) {
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (pz < minZ) minZ = pz;
          if (pz > maxZ) maxZ = pz;
        }
        const baseY = ground(b.cx, b.cz);
        box.min.set(minX, baseY, minZ);
        box.max.set(maxX, baseY + b.h, maxZ);
        if (raycaster.ray.intersectBox(box, hitPt)) {
          const dist = hitPt.distanceTo(origin);
          if (dist > 1.2 && dist < nearestT) {
            nearestT = dist;
            nearestBld = b;
          }
        }
      }

      // Check distant Kowloon ICC (105.7, -2353.6, 80.5x484x80.8) ONLY if not occluded by a closer Central building!
      const iccBox = new THREE.Box3(
        new THREE.Vector3(105.7 - 48, 0, -2353.6 - 48),
        new THREE.Vector3(105.7 + 48, 484, -2353.6 + 48)
      );
      if (raycaster.ray.intersectBox(iccBox, hitPt)) {
        const iccDist = hitPt.distanceTo(origin);
        if (iccDist < nearestT && dir.z < -0.1) {
          useGameStore.getState().setInspectedLandmark(KOWLOON_ICC_LANDMARK);
          return;
        }
      }

      if (nearestBld) {
        const profile = buildLandmarkProfile(nearestBld);
        if (profile) {
          useGameStore.getState().setInspectedLandmark(profile);
        } else {
          useGameStore.getState().setInspectedLandmark(null);
        }
      } else {
        useGameStore.getState().setInspectedLandmark(null);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      keys[code] = true;

      const st = useGameStore.getState();

      // ESC closes any open modal, pocket phone, or inspected landmark card (Task L03 mutual exclusion!)
      if (code === 'Escape' && !e.repeat) {
        if (st.modal !== 'none') {
          st.setModal('none');
          return;
        }
        const story = useStoryStore.getState();
        if (story.rideModalOpen) {
          story.setRideModalOpen(false);
          return;
        }
        if (story.activeVenueModal) {
          story.setActiveVenueModal(null);
          return;
        }
        const dir = useDirectorStore.getState();
        if (dir.directorOpen) {
          dir.toggleDirector(false);
          return;
        }
        const phone = usePhonePayStore.getState();
        if (phone.phoneOpen) {
          phone.togglePhone(false);
          return;
        }
        if (st.inspectedLandmark) {
          st.setInspectedLandmark(null);
          return;
        }
      }

      if (st.screen !== 'playing' || st.transit?.active) return;

      if (code === 'KeyP' && !e.repeat && st.modal === 'none') {
        usePhonePayStore.getState().togglePhone();
        return;
      }
      if (code === 'KeyJ' && !e.repeat && st.modal === 'none') {
        const s = useStoryStore.getState();
        s.setActiveVenueModal(s.activeVenueModal ? null : 'story_hub');
        return;
      }
      if (code === 'KeyO' && !e.repeat && st.modal === 'none') {
        useDirectorStore.getState().toggleDirector();
        return;
      }
      if (code === 'KeyT' && !e.repeat && st.modal === 'none') {
        const s = useStoryStore.getState();
        s.setRideModalOpen(!s.rideModalOpen);
        return;
      }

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
      } else if (code === 'KeyQ' && !e.repeat && st.modal === 'none') {
        // Task F08: Toggle left/right third-person camera shoulder
        st.toggleCameraShoulder();
      } else if (code === 'KeyZ' && !e.repeat && st.modal === 'none') {
        // Task F04: Cycle walking pace (slow 1.0 / normal 1.4 / brisk 1.9 m/s)
        const order = ['normal', 'brisk', 'slow'] as const;
        const next = order[(order.indexOf(st.walkPace) + 1) % order.length];
        st.setWalkPace(next);
        const paceMsg =
          next === 'slow' ? '慢走 1.0 m/s' : next === 'brisk' ? '快走 1.9 m/s' : '常走 1.4 m/s';
        st.showToast(paceMsg);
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
            // Task C07: Strict bench-only sitting (no arbitrary ground sitting!)
            const seat = findNearestSeat();
            if (seat) {
              velX = 0;
              velZ = 0;
              // Pick nearest unoccupied seat slot along the bench axis
              const rx = Math.cos(seat.yaw);
              const rz = -Math.sin(seat.yaw);
              let bestSlotOffset = 0;
              let bestSlotDist = Infinity;
              for (const off of seat.seatOffsets) {
                const sx = seat.x + rx * off;
                const sz = seat.z + rz * off;
                const d = Math.hypot(playerPos.x - sx, playerPos.z - sz);
                if (d < bestSlotDist) {
                  bestSlotDist = d;
                  bestSlotOffset = off;
                }
              }
              playerPos.x = seat.x + rx * bestSlotOffset;
              playerPos.z = seat.z + rz * bestSlotOffset;
              playerPos.y = walkHeightForLayer(playerPos.x, playerPos.z, floorLayer);
              playerYaw = seat.yaw;
              activeSeat = seat;
              sitStyle = 'bench';
              isSitting = true;
              st.showToast(seat.label[st.settings.language]);
            } else {
              // Task J02-J07 & N02-N06: Interact with nearby 3D Story Venue or 3D Octopus Transit Gate!
              const storySt = useStoryStore.getState();
              if (storySt.nearbyVenueId) {
                storySt.setActiveVenueModal(storySt.nearbyVenueId);
              } else if (storySt.nearbyGateId) {
                const gate = WORLD_TRANSIT_GATES.find((g) => g.id === storySt.nearbyGateId);
                if (gate) {
                  const pay = usePhonePayStore.getState();
                  const res =
                    gate.kind === 'mtr_entry'
                      ? pay.activeMtrTrip
                        ? pay.tapMtrGate(gate.station, true, gate.fare)
                        : pay.tapMtrGate(gate.station, false)
                      : gate.kind === 'ferry'
                        ? pay.tapFerryOrOther('天星小輪', '七號上層閘口', gate.fare)
                        : gate.kind === 'tram'
                          ? pay.tapTramExit(gate.station)
                          : pay.tapBusFare(gate.station, gate.fare, 2.0);
                  st.showToast(res.message);
                }
              }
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
      dragMoved = false;
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const sens = useGameStore.getState().settings.cameraSensitivity;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      if (Math.hypot(dx, dy) > 2.5) dragMoved = true;
      prevX = e.clientX;
      prevY = e.clientY;
      camYaw -= dx * 0.0042 * sens;
      // Clean pitch range (-0.88 rad up to skyscrapers, +0.72 rad down) — zero gimbal/tan explosion!
      camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0032 * sens, -0.88, 0.72);
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasClick = isDragging && !dragMoved;
      isDragging = false;
      if (wasClick) {
        const st = useGameStore.getState();
        if (st.screen === 'playing' && st.modal === 'none' && !st.transit?.active) {
          inspectLandmarkAtScreenPos(e.clientX, e.clientY);
        }
      }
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
    let perfTimer = 0;
    const frameMsRing: number[] = [];
    const greyboxMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.86, metalness: 0.05 });
    let lastAppliedTier: string = '';
    let animId = 0;
    const smoothLookAt = new THREE.Vector3(-149.6, 2, 0);
    const sunDirVec = new THREE.Vector3();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = clock.getElapsedTime();

      const st = useGameStore.getState();

      // Task I09 & B10: Live Dual-Machine Quality Preset (Mac Lite vs High) + Clay Greybox / Wireframe QA modes
      if (st.settings.qualityTier !== lastAppliedTier) {
        lastAppliedTier = st.settings.qualityTier;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const pr = st.settings.qualityTier === 'mac_lite' ? Math.min(1.0, window.devicePixelRatio || 1) : ratio(w, h);
        renderer.setPixelRatio(pr);
        composer.setPixelRatio(pr);
      }
      if (st.settings.qaGreyboxMode || st.settings.qaWireframeMode) {
        greyboxMat.wireframe = st.settings.qaWireframeMode;
        scene.overrideMaterial = greyboxMat;
      } else if (scene.overrideMaterial) {
        scene.overrideMaterial = null;
      }

      // Rolling 120-frame P95 benchmark telemetry (Tasks I08, I09)
      const frameMs = Math.max(1, rawDt * 1000);
      frameMsRing.push(frameMs);
      if (frameMsRing.length > 120) frameMsRing.shift();
      perfTimer += dt;
      if (perfTimer >= 0.4 && frameMsRing.length > 0) {
        perfTimer = 0;
        const sorted = [...frameMsRing].sort((a, b) => a - b);
        const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
        const avg = frameMsRing.reduce((acc, v) => acc + v, 0) / frameMsRing.length;
        const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        livePerfTelemetryRef.current = {
          fps: Math.round(1000 / Math.max(1, avg)),
          p95Ms: Math.round(p95 * 10) / 10,
          avgMs: Math.round(avg * 10) / 10,
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          pixelRatio: renderer.getPixelRatio(),
          jsHeapMb: perfMem ? Math.round(perfMem.usedJSHeapSize / (1024 * 1024)) : null,
        };
      }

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
        activeSeat = null;
        isAirborne = false;
        verticalVel = 0;
        // Task C08: Restore saved floorLayer cleanly so loading on bridge never drops to ground
        floorLayer = st.floorLayer ?? (st.playerPosition[1] > 1.2 ? 'bridge' : 'ground');
        playerPos.y = walkHeightForLayer(playerPos.x, playerPos.z, floorLayer);
        lastScreen = st.screen;
        lastTeleportNonce = st.teleportNonce;

        const fx = -Math.sin(camYaw);
        const fz = -Math.cos(camYaw);
        camera.position.set(playerPos.x - fx * 3.0, playerPos.y + 1.75, playerPos.z - fz * 3.0);
        smoothLookAt.set(playerPos.x + fx * 12, playerPos.y + 1.45, playerPos.z + fz * 12);
      }

      // 1. Real Astronomical HK Time + 4 Seasons + Weather Atmosphere (with Task O05 Shot Lighting Lock)
      const dirSt = useDirectorStore.getState();
      const effectiveHour = dirSt.directorOpen && dirSt.lockShotLighting ? dirSt.lockedHour : st.hourOfDay;
      const atmo = computeAtmosphereState(effectiveHour, st.season, st.weather, st.solarInfo);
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
      fog.density = THREE.MathUtils.lerp(fog.density, atmo.fogDensity * 0.72, lerpRate);

      // Task I01 & F09 & O05: Crisp exposure + 1st-person EV bias + Director Shot Lighting Lock
      const baseExposure = atmo.isNight ? 1.12 : 1.02;
      const activeEv = dirSt.directorOpen && dirSt.lockShotLighting ? dirSt.lockedEv : st.settings.exposureBias;
      const targetExposure =
        st.cameraMode === 'first' || (dirSt.directorOpen && dirSt.lockShotLighting)
          ? baseExposure * Math.pow(2, activeEv * 0.5)
          : baseExposure;
      renderer.toneMappingExposure = THREE.MathUtils.lerp(
        renderer.toneMappingExposure,
        targetExposure,
        lerpRate
      );

      // Task J05: Live 3-phase Christmas decoration visibility & brightness
      const festMode = useStoryStore.getState().festivalMode;
      festivalGroup.visible = festMode === 'pre_xmas' || festMode === 'xmas_eve';
      if (festivalGroup.visible) {
        const festBright = festMode === 'xmas_eve' ? 1.0 : 0.52;
        const nightBoost = atmo.isNight ? 1.25 : 0.35;
        treeGlow.intensity = 42 * festBright * nightBoost;
        fairyMat.emissiveIntensity = (1.5 + Math.sin(elapsed * 3.2) * 0.35) * festBright * nightBoost;
      }

      sunLight.color.lerp(atmo.sunColor, lerpRate);
      sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, atmo.sunIntensity, lerpRate);
      // Task I02: Tighter 12m texel-quantized follow + live refresh while player moves so character shadow never freezes
      const sx = Math.round(playerPos.x / 12) * 12;
      const sz = Math.round(playerPos.z / 12) * 12;
      const movingShadowTick = Math.hypot(velX, velZ) > 0.12 ? Math.floor(elapsed * 12) : 0;
      const key = [sx, sz, Math.round(st.hourOfDay * 60), st.season, movingShadowTick].join('/');
      if (key !== shadowKey) {
        shadowKey = key;
        shadowCenter.set(sx, ground(sx, sz), sz);
        sunLight.target.position.copy(shadowCenter);
        sunLight.position.copy(shadowCenter).addScaledVector(sunDirVec, 640);
        renderer.shadowMap.needsUpdate = true;
      }

      hemiLight.color.lerp(atmo.hemiSky, lerpRate);
      hemiLight.groundColor.lerp(atmo.hemiGround.clone().offsetHSL(0, 0, 0.08), lerpRate);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, atmo.hemiIntensity * 1.12, lerpRate);
      ambientFill.intensity = THREE.MathUtils.lerp(ambientFill.intensity, atmo.isNight ? 0.34 : 0.26, lerpRate);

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

      // Task I06: Staggered time-of-day window & neon lighting schedule (office towers vs storefronts vs late night)
      const hr = ((st.hourOfDay % 24) + 24) % 24;
      const lateOfficeFactor = hr >= 23.0 || hr < 5.5 ? 0.42 : hr >= 21.5 ? 0.72 : 1.0;
      const duskFactor = atmo.sunElevationDeg < 4 ? THREE.MathUtils.clamp((4 - atmo.sunElevationDeg) / 10, 0, 1) : 0;
      world.neonMaterials.forEach((m, idx) => {
        const groupOffset = (idx % 3) * 0.08;
        const target = Math.max(0.35, (atmo.neonStrength - groupOffset) * 0.88);
        m.emissiveIntensity = THREE.MathUtils.lerp(m.emissiveIntensity, target, lerpRate);
      });
      world.windowMaterials.forEach((m, idx) => {
        // Group 0/1: offices dim progressively after 22:00; Group 2+: shops & heritage stay warm
        const scheduleMult = idx % 3 === 0 ? lateOfficeFactor : idx % 3 === 1 ? 0.55 + 0.45 * lateOfficeFactor : 1.0;
        const target = atmo.windowStrength * 0.85 * scheduleMult;
        m.emissiveIntensity = THREE.MathUtils.lerp(m.emissiveIntensity, target, lerpRate);
      });

      // Task I03 & I04: Staggered dusk/dawn streetlight threshold + distance-budgeted active point lights (zero pop!)
      for (let i = 0; i < world.lampLights.length; i++) {
        const l = world.lampLights[i];
        l.getWorldPosition(lampWorldPos);
        const dist = Math.hypot(lampWorldPos.x - playerPos.x, lampWorldPos.z - playerPos.z);
        // Smooth hysteresis falloff: full intensity inside 55m, tapers smoothly to 0 by 135m
        const budgetWeight = 1 - THREE.MathUtils.smoothstep(dist, 55, 135);
        const groupThreshold = (i % 4) * 0.12;
        const nightOn = THREE.MathUtils.clamp((duskFactor - groupThreshold) / (1 - groupThreshold), 0, 1);
        const targetInt = lampBaseIntensities[i] * (0.14 + 0.86 * nightOn) * budgetWeight;
        l.intensity = THREE.MathUtils.lerp(l.intensity, targetInt, lerpRate);
      }
      // Task I07: Gradual post-rain drying (so roads stay glistening after rain and dry smoothly over ~20s)
      const targetWet = st.weather === 'storm' || st.weather === 'rain' ? 1.0 : st.weather === 'damp' ? 0.55 : 0.0;
      const wetRate = targetWet > roadWetness ? dt * 0.65 : dt * 0.05;
      roadWetness = THREE.MathUtils.lerp(roadWetness, targetWet, Math.min(1, wetRate));
      const effRoadRough = THREE.MathUtils.lerp(atmo.roadRoughness, 0.16, roadWetness * 0.72);
      const effRoadMetal = THREE.MathUtils.lerp(atmo.roadMetalness, 0.34, roadWetness * 0.65);
      for (const m of world.roadMaterials) {
        m.roughness = THREE.MathUtils.lerp(m.roughness, effRoadRough, lerpRate);
        m.metalness = THREE.MathUtils.lerp(m.metalness, effRoadMetal, lerpRate);
      }

      bloomPass.strength = st.settings.bloom
        ? THREE.MathUtils.lerp(bloomPass.strength, 0.08 + atmo.neonStrength * 0.14, lerpRate)
        : 0;

      if (st.waypoint && st.screen === 'playing') {
        waypointBeam.visible = true;
        waypointBeam.position.set(st.waypoint.x, 120, st.waypoint.z);
        if (Math.hypot(playerPos.x - st.waypoint.x, playerPos.z - st.waypoint.z) < 8) {
          st.setWaypoint(null);
        } else if (
          !st.waypoint.route ||
          distanceToRoute(playerPos.x, playerPos.z, st.waypoint.route) > 18
        ) {
          // Task A07: Auto-recalculate street-following A* route when player deviates > 18m
          const freshRoute = computeWalkingRoute(playerPos.x, playerPos.z, st.waypoint.x, st.waypoint.z);
          st.setWaypoint({ ...st.waypoint, route: freshRoute });
        }
      } else {
        waypointBeam.visible = false;
      }

      // 2. Update World (Traffic, Crowd Tide, Wheel, Signals) & Canopy-Masked Rain
      const worldRaining = st.weather === 'rain' || st.weather === 'storm';
      world.update(
        dt,
        elapsed,
        atmo.neonStrength,
        st.season,
        effectiveHour,
        worldRaining,
        playerPos.x,
        playerPos.z,
        st.settings.emptyCityMode
      );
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
          const isSlowWalk = Boolean(keys['AltLeft'] || keys['AltRight']) || st.walkPace === 'slow';
          const isBriskWalk = st.walkPace === 'brisk';
          // Task F04: Calibrated natural HK walk/run speeds (slow 1.0, normal 1.4, brisk 1.9, run 4.2 m/s)
          const maxSpeed = isRunning ? 4.2 : isSlowWalk ? 1.0 : isBriskWalk ? 1.9 : 1.4;

          if (!isSitting) {
            let targetVx = 0;
            let targetVz = 0;
            if (forward !== 0 || strafe !== 0) {
              const len = Math.hypot(forward, strafe);
              const nf = forward / len;
              const ns = strafe / len;
              // Task F08: Pure decoupled movement direction vs camera look direction (no forced auto-spin!)
              const fx = -Math.sin(camYaw);
              const fz = -Math.cos(camYaw);
              const rx = Math.cos(camYaw);
              const rz = -Math.sin(camYaw);
              targetVx = (fx * nf + rx * ns) * maxSpeed;
              targetVz = (fz * nf + rz * ns) * maxSpeed;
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
              const onBridge = floorLayer === 'bridge';

              const tryStep = (dx: number, dz: number): boolean => {
                const cand = new THREE.Vector3(previousX + dx, playerPos.y, previousZ + dz);
                resolvePolygonCollisions(cand, world.colliders, 0.48);
                if (onBridge) cand.x = THREE.MathUtils.clamp(cand.x, bridgeX - 1.84, bridgeX + 1.84);
                const cx = cand.x;
                const cz = cand.z;
                const nextLayer = resolveFloorLayer(cx, cz, floorLayer, isAirborne);
                const floorY = walkHeightForLayer(cx, cz, nextLayer);
                const hitsSupport =
                  Math.abs(cx - bridgeX) < 1.03 &&
                  [-504, -483, -461, -439, -422].some((k) => Math.abs(cz - k) < 1.03);
                const blocked =
                  !onCentralGround(cx, cz) ||
                  (nextLayer === 'ground' && hitsSupport) ||
                  (nextLayer === 'ground' && Math.abs(cx - bridgeX) < 2.15 && deckY(cz) > 0.42 && deckY(cz) < 2.1);
                if (blocked) return false;
                playerPos.x = cx;
                playerPos.z = cz;
                floorLayer = nextLayer;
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

        // Vertical Jump & Gravity Physics (Task C08: strictly bound to explicit floorLayer!)
        const surfaceY = walkHeightForLayer(playerPos.x, playerPos.z, floorLayer);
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
        // ZERO-JITTER SPHERICAL CINEMA CAMERA RIG (Task F08 Shoulder Swap + Task F09 35mm Equivalent FOV)
        // ========================
        smoothCamYaw = damp(smoothCamYaw, camYaw, 16, dt);
        smoothCamPitch = damp(smoothCamPitch, camPitch, 16, dt);
        smoothShoulder = damp(smoothShoulder, st.settings.cameraShoulder, 10, dt);

        // Task F09 & O03: 35mm full-frame vertical FOV = 37.8° in 1st-person; Director Virtual Lens 24/35/50/85mm
        const targetFov = dirSt.directorOpen
          ? lensMmToVerticalFov(dirSt.lensMm)
          : st.cameraMode === 'first'
            ? 37.8
            : 48;
        if (Math.abs(smoothFov - targetFov) > 0.05) {
          smoothFov = damp(smoothFov, targetFov, 10, dt);
          camera.fov = smoothFov;
          camera.updateProjectionMatrix();
        }

        // Task O01 & O02 & O05: Director Take Recording / Deterministic Replay + Fill Rim Light Boost
        avatarLight.intensity = dirSt.directorOpen && dirSt.fillRimBoost ? 9.6 : 6.2;
        if (dirSt.isRecording) {
          recordAccum += dt;
          if (recordAccum >= 1 / 24) {
            recordAccum -= 1 / 24;
            dirSt.pushRecordedFrame({
              x: playerPos.x,
              y: playerPos.y,
              z: playerPos.z,
              yaw: playerYaw,
              pitch: camPitch,
              hourOfDay: st.hourOfDay,
              weather: st.weather,
              floorLayer,
              posture: isSitting ? 'sit' : 'stand',
            });
          }
        }
        const activeTake = dirSt.directorOpen ? dirSt.takes.find((t) => t.id === dirSt.activeTakeId) : null;
        const replayFrame =
          dirSt.directorOpen && !dirSt.isRecording && activeTake && activeTake.frames.length > 0 && (dirSt.isPlaying || dirSt.playheadFrame > 0)
            ? activeTake.frames[Math.min(dirSt.playheadFrame, activeTake.frames.length - 1)]
            : null;
        if (replayFrame) {
          avatar.group.position.set(replayFrame.x, replayFrame.y, replayFrame.z);
          avatar.group.rotation.y = replayFrame.yaw;
        }

        const cosP = Math.cos(smoothCamPitch);
        const sinP = Math.sin(smoothCamPitch);
        const lookDirX = -Math.sin(smoothCamYaw) * cosP;
        const lookDirY = -sinP;
        const lookDirZ = -Math.cos(smoothCamYaw) * cosP;

        // Task O03, O04 & L04: Director / Cutscene Virtual Camera Rig with automatic wall-shortening & clean manual handback
        if (dirSt.directorOpen && (dirSt.rigMode !== 'follow' || replayFrame)) {
          const subjectX = replayFrame ? replayFrame.x : playerPos.x;
          const subjectY = replayFrame ? replayFrame.y : playerPos.y;
          const subjectZ = replayFrame ? replayFrame.z : playerPos.z;
          const subjectYaw = replayFrame ? replayFrame.yaw : playerYaw;
          const orbitRad = subjectYaw + (dirSt.orbitAngleDeg * Math.PI) / 180;
          const rigDist =
            dirSt.rigMode === 'pov'
              ? 0.01
              : dirSt.rigMode === 'ots'
                ? 2.2
                : dirSt.rigMode === 'telephoto_street'
                  ? 18.0
                  : dirSt.rigMode === 'fixed_tripod'
                    ? 8.5
                    : 5.2;
          const railX = Math.cos(orbitRad) * dirSt.dollyOffset;
          const railZ = -Math.sin(orbitRad) * dirSt.dollyOffset;
          if (dirSt.rigMode === 'pov') {
            camera.position.set(subjectX, subjectY + dirSt.eyelineHeight, subjectZ);
          } else {
            pivotVec.set(subjectX, subjectY + dirSt.eyelineHeight, subjectZ);
            const desiredX = subjectX + Math.sin(orbitRad) * rigDist + railX;
            const desiredY = subjectY + dirSt.eyelineHeight + (dirSt.rigMode === 'telephoto_street' ? 0.6 : 0.15);
            const desiredZ = subjectZ + Math.cos(orbitRad) * rigDist + railZ;
            camDirVec.set(desiredX - pivotVec.x, desiredY - pivotVec.y, desiredZ - pivotVec.z);
            const rawLen = camDirVec.length();
            if (rawLen > 0.05) {
              camDirVec.divideScalar(rawLen);
              // Task L04: Cutscene/director track automatically shortens on wall contact (zero building-interior clip!)
              const safeCutDist = findSafeCameraDistance(pivotVec, camDirVec, rawLen);
              camera.position.copy(pivotVec).addScaledVector(camDirVec, safeCutDist);
            } else {
              camera.position.set(desiredX, desiredY, desiredZ);
            }
          }
          if (dirSt.lookTarget === 'clock_tower') {
            camera.lookAt(154, 16, -506);
          } else if (dirSt.lookTarget === 'ifc_crown') {
            camera.lookAt(-60, 120, -210);
          } else if (dirSt.lookTarget === 'actor_partner') {
            camera.lookAt(subjectX - Math.sin(subjectYaw) * 4, subjectY + dirSt.eyelineHeight, subjectZ - Math.cos(subjectYaw) * 4);
          } else {
            camera.lookAt(subjectX, subjectY + dirSt.eyelineHeight - 0.12, subjectZ);
          }
        } else if (st.cameraMode === 'third') {
          const runBoost = isRunning && moveSpeed > 2.8 ? 0.45 : 0;
          const targetDist = isSitting ? Math.max(2.6, Math.min(userCamDist, 3.0)) : userCamDist + runBoost;
          const rightOffset = 0.46 * smoothShoulder;
          const pivotY = playerPos.y + (isSitting ? 1.08 : 1.48);

          pivotVec.set(
            playerPos.x + Math.cos(smoothCamYaw) * rightOffset,
            pivotY,
            playerPos.z - Math.sin(smoothCamYaw) * rightOffset
          );

          camDirVec.set(-lookDirX, -lookDirY, -lookDirZ).normalize();
          const safeDist = findSafeCameraDistance(pivotVec, camDirVec, targetDist);
          // Independent fast shrink (28) vs gentle release (6) avoids wall jitter (Task F08)
          const distLambda = safeDist < smoothCamDist ? 28 : 6;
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
          const bob =
            !st.settings.reduceMotion && moveSpeed > 0.25 && !isSitting
              ? Math.sin(elapsed * (isRunning ? 11 : 7.5)) * 0.025
              : 0;
          const eyeY = playerPos.y + (isSitting ? 1.24 : 1.66) + bob;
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
        // Task C07: Never hide avatar in 3rd-person while sitting on a bench
        if (!isSitting && cameraGap < (isRaining ? 1.15 : 0.85)) {
          avatar.group.visible = false;
        }

        // Task L06: Soft walkable boundary recovery — never fall outside Central walkable map!
        if (onCentralGround(playerPos.x, playerPos.z)) {
          lastSafeX = playerPos.x;
          lastSafeZ = playerPos.z;
        } else {
          playerPos.x = lastSafeX;
          playerPos.z = lastSafeZ;
          velX = 0;
          velZ = 0;
          st.showToast(
            st.settings.language === 'en'
              ? 'Reached Central exploration boundary — returned to safe walkway'
              : '已抵達中環實景邊界，已返回最近安全步道'
          );
        }

        // Periodic HUD sync + WebAudio ambient soundscape update (Task J09)
        syncTimer += dt;
        if (syncTimer > 0.12 && st.modal === 'none') {
          syncTimer = 0;
          const underCanopy =
            (Math.abs(playerPos.x - bridgeX) < 3.0 && playerPos.z > bridgeEnd && playerPos.z < bridgeStart) ||
            (playerPos.x > 315 && playerPos.z < -400);
          hkSoundscape.updateEnvironment(st.weather, playerPos.z, underCanopy);
          const lang = st.settings.language;
          const nearBld = findNearbyCentralBuilding(playerPos.x, playerPos.z, lang);
          const nearSt = findNearestCentralStreet(playerPos.x, playerPos.z, lang);
          const nearSeat = !isSitting ? findNearestSeat() : null;
          // Proximity scan for Story Venues (J02-J07) & 3D Octopus Transit Gates (N02-N06)
          let nearVenue: (typeof CENTRAL_STORY_VENUES)[number]['id'] | null = null;
          let bestVenueD = Infinity;
          for (const v of CENTRAL_STORY_VENUES) {
            const d = Math.hypot(playerPos.x - v.xz[0], playerPos.z - v.xz[1]);
            if (d < v.triggerRadius && d < bestVenueD) {
              bestVenueD = d;
              nearVenue = v.id;
            }
          }
          let nearGate: string | null = null;
          let bestGateD = Infinity;
          for (const g of WORLD_TRANSIT_GATES) {
            const d = Math.hypot(playerPos.x - g.xz[0], playerPos.z - g.xz[1]);
            if (d < g.radius && d < bestGateD) {
              bestGateD = d;
              nearGate = g.id;
            }
          }
          const storySt = useStoryStore.getState();
          if (storySt.nearbyVenueId !== nearVenue) storySt.setNearbyVenueId(nearVenue);
          if (storySt.nearbyGateId !== nearGate) storySt.setNearbyGateId(nearGate);

          st.syncPlayerTransform(
            [playerPos.x, playerPos.y, playerPos.z],
            camYaw,
            nearBld,
            nearSt,
            avatar.currentPosture,
            nearSeat ? nearSeat.label[lang] : null,
            floorLayer
          );
        }
      }

      composer.render();

      if (st.captureRequested !== lastCaptureCount) {
        lastCaptureCount = st.captureRequested;
        hkSoundscape.playShutterClick();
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
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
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
      greyboxMat.dispose();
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
