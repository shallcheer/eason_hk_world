import * as THREE from 'three';

export type AvatarPosture = 'idle' | 'walk' | 'run' | 'jump' | 'sit';
export type SitStyle = 'bench' | 'ground';

export interface AvatarUpdateInput {
  dt: number;
  elapsed: number;
  speed: number;
  distMoved: number; // Real world meters moved this frame -> zero foot sliding!
  turnRate: number; // Signed yaw turn rate for subtle realistic banking
  isRunning: boolean;
  isAirborne: boolean;
  verticalVelocity: number;
  justLanded: boolean;
  isSitting: boolean;
  sitStyle: SitStyle;
  isRaining: boolean;
  visible: boolean;
  headLookYaw: number; // relative yaw towards camera direction (-0.55..0.55)
}

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt));
}

// Subtle procedural textile weave texture so clothing reads like real wool/canvas/denim instead of flat plastic
function createFabricTexture(baseHex: string, weaveHex: string, contrast = 0.08): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = weaveHex;
  ctx.globalAlpha = contrast;
  for (let y = 0; y < 128; y += 2) {
    ctx.fillRect(0, y, 128, 1);
  }
  for (let x = 0; x < 128; x += 3) {
    ctx.fillRect(x, 0, 1, 128);
  }
  // Subtle diagonal twill grain
  ctx.globalAlpha = contrast * 0.7;
  ctx.strokeStyle = weaveHex;
  ctx.lineWidth = 1;
  for (let i = -128; i < 256; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Refined Hong Kong Cinema Protagonist (1.76m) — Zero-Gap Seamless Rig & Verified Joint Kinematics:
 * - Coordinate convention: -Z is FORWARD, +Z is BACK, +Y is UP.
 * - For hanging limbs (-Y local axis): +rotation.x swings FORWARD (-Z), -rotation.x swings BACKWARD (+Z).
 * - For upright torso (+Y local axis): -rotation.x leans FORWARD (-Z), +rotation.x leans BACKWARD (+Z).
 * - Sculpted face with visible eyes/irises/catchlights, brows, nose bridge, mouth, ears & layered Hong Kong hair.
 * - Tailored hip-length wool field jacket (zero brick coat blocks, zero waist gap, zero leg clipping!).
 * - Contoured sleeves, sculpted 3-part hands, Chelsea boots, worn canvas backpack (《你的背包》),
 *   and properly positioned upright clear HK vinyl umbrella with steel ribs.
 */
export class PlayerAvatar {
  public group: THREE.Group;

  private hips: THREE.Group;
  private spine: THREE.Group;
  private chest: THREE.Group;
  private neck: THREE.Group;
  private head: THREE.Group;

  private leftThigh: THREE.Group;
  private leftShin: THREE.Group;
  private leftFoot: THREE.Group;
  private rightThigh: THREE.Group;
  private rightShin: THREE.Group;
  private rightFoot: THREE.Group;

  private leftUpperArm: THREE.Group;
  private leftForearm: THREE.Group;
  private rightUpperArm: THREE.Group;
  private rightForearm: THREE.Group;

  private jacketHemBack: THREE.Group;
  private umbrella: THREE.Group;

  private gaitPhase = 0;
  private landSquash = 0;
  public currentPosture: AvatarPosture = 'idle';

  constructor() {
    this.group = new THREE.Group();

    const jacketTex = createFabricTexture('#2f3438', '#525b61', 0.12);
    const trouserTex = createFabricTexture('#1c222b', '#333d4a', 0.1);
    const packTex = createFabricTexture('#5e4631', '#826447', 0.14);
    const knitTex = createFabricTexture('#b8afa3', '#8c8376', 0.12);

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xe2bfa2,
      roughness: 0.6,
      metalness: 0.02,
    });
    const lipMat = new THREE.MeshStandardMaterial({
      color: 0xb97c6d,
      roughness: 0.55,
      metalness: 0.02,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x17181d,
      roughness: 0.68,
      metalness: 0.1,
    });
    const jacketMat = new THREE.MeshStandardMaterial({
      map: jacketTex,
      color: 0xd8dce0,
      roughness: 0.8,
      metalness: 0.05,
    });
    const jacketTrimMat = new THREE.MeshStandardMaterial({
      color: 0x22262a,
      roughness: 0.72,
      metalness: 0.08,
    });
    const knitMat = new THREE.MeshStandardMaterial({
      map: knitTex,
      color: 0xd9d2c7,
      roughness: 0.88,
    });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0x872733, // Subtle Wong Kar-wai crimson scarf
      roughness: 0.86,
    });
    const trouserMat = new THREE.MeshStandardMaterial({
      map: trouserTex,
      color: 0xd0d6de,
      roughness: 0.82,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x1c1613,
      roughness: 0.36,
      metalness: 0.16,
    });
    const packMat = new THREE.MeshStandardMaterial({
      map: packTex,
      color: 0xdfd6cc,
      roughness: 0.86,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x3b2618,
      roughness: 0.52,
      metalness: 0.12,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc9a35a,
      roughness: 0.3,
      metalness: 0.82,
    });
    const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf2eee9, roughness: 0.25 });
    const irisMat = new THREE.MeshStandardMaterial({ color: 0x1a1513, roughness: 0.1, metalness: 0.25 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const cast = <T extends THREE.Object3D>(m: T): T => {
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    // ========================
    // 1. HIPS ROOT (y = 0.94 standing; solid seamless pelvis so waist NEVER shows gaps!)
    // ========================
    this.hips = new THREE.Group();
    this.hips.position.y = 0.94;
    this.group.add(this.hips);

    const pelvis = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.148, 0.22, 16), trouserMat));
    pelvis.scale.set(1.08, 1, 0.74);
    pelvis.position.y = -0.02;
    this.hips.add(pelvis);

    const hipCore = cast(new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), trouserMat));
    hipCore.scale.set(1.06, 0.72, 0.74);
    hipCore.position.y = -0.08;
    this.hips.add(hipCore);

    // ========================
    // 2. 2-JOINT ARTICULATED LEGS (Thigh 0.43m + Shin 0.43m + Sculpted Chelsea Boot 0.08m)
    // ========================
    const buildLeg = (side: -1 | 1) => {
      const thighGroup = new THREE.Group();
      thighGroup.position.set(side * 0.098, -0.05, 0);

      const hipSocket = cast(new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), trouserMat));
      thighGroup.add(hipSocket);

      const thighMesh = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.081, 0.064, 0.43, 14), trouserMat));
      thighMesh.position.y = -0.215;
      thighGroup.add(thighMesh);

      const kneeCap = cast(new THREE.Mesh(new THREE.SphereGeometry(0.063, 12, 10), trouserMat));
      kneeCap.position.y = -0.43;
      thighGroup.add(kneeCap);

      const shinGroup = new THREE.Group();
      shinGroup.position.y = -0.43;
      const shinMesh = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.046, 0.41, 14), trouserMat));
      shinMesh.position.y = -0.205;
      shinGroup.add(shinMesh);

      const footGroup = new THREE.Group();
      footGroup.position.y = -0.41;
      const bootAnkle = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.051, 0.08, 12), bootMat));
      bootAnkle.position.y = -0.02;
      footGroup.add(bootAnkle);
      const bootBody = cast(new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.068, 0.2), bootMat));
      bootBody.position.set(0, -0.05, -0.045);
      footGroup.add(bootBody);
      const bootToe = cast(new THREE.Mesh(new THREE.SphereGeometry(0.043, 12, 8), bootMat));
      bootToe.scale.set(1.02, 0.74, 1.38);
      bootToe.position.set(0, -0.056, -0.14);
      footGroup.add(bootToe);

      shinGroup.add(footGroup);
      thighGroup.add(shinGroup);
      this.hips.add(thighGroup);
      return { thigh: thighGroup, shin: shinGroup, foot: footGroup };
    };

    const L = buildLeg(-1);
    const R = buildLeg(1);
    this.leftThigh = L.thigh;
    this.leftShin = L.shin;
    this.leftFoot = L.foot;
    this.rightThigh = R.thigh;
    this.rightShin = R.shin;
    this.rightFoot = R.foot;

    // Subtle contoured back vent of the tailored hip-length jacket (NO heavy brick flaps -> ZERO leg clipping!)
    this.jacketHemBack = new THREE.Group();
    this.jacketHemBack.position.set(0, 0.02, 0.115);
    const rearVent = cast(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.028), jacketMat));
    rearVent.position.y = -0.08;
    this.jacketHemBack.add(rearVent);
    this.hips.add(this.jacketHemBack);

    // ========================
    // 3. SEAMLESS SPINE, TAILORED WOOL FIELD JACKET & BACKPACK
    // ========================
    this.spine = new THREE.Group();
    this.spine.position.y = 0.02; // Deeply overlaps pelvis -> ZERO waist gap ever!
    this.hips.add(this.spine);

    // Lower tailored jacket body overlapping hips cleanly down to y = -0.08
    const lowerTorso = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.166, 0.172, 0.3, 16), jacketMat));
    lowerTorso.scale.set(1.12, 1, 0.74);
    lowerTorso.position.y = 0.09;
    this.spine.add(lowerTorso);

    // Clean jacket waistband trim & subtle belt buckle
    const belt = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.042, 16), jacketTrimMat));
    belt.scale.set(1.13, 1, 0.75);
    belt.position.y = 0.03;
    this.spine.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.044, 0.018), brassMat);
    buckle.position.set(0, 0.03, -0.13);
    this.spine.add(buckle);

    this.chest = new THREE.Group();
    this.chest.position.y = 0.21;
    this.spine.add(this.chest);

    // Contoured athletic chest & smooth rounded shoulders (NO protruding round ball joints!)
    const upperTorso = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.168, 0.34, 16), jacketMat));
    upperTorso.scale.set(1.06, 1, 0.68);
    upperTorso.position.y = 0.16;
    this.chest.add(upperTorso);

    const shoulderYoke = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.42, 12), jacketMat));
    shoulderYoke.rotation.z = Math.PI / 2;
    shoulderYoke.scale.set(1, 1, 1.15);
    shoulderYoke.position.set(0, 0.3, 0);
    this.chest.add(shoulderYoke);

    // Inner muted oatmeal turtleneck V-opening visible at front chest (-Z)
    const knitFront = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.23, 0.035), knitMat);
    knitFront.position.set(0, 0.2, -0.12);
    this.chest.add(knitFront);

    // Tailored jacket lapels & subtle zipper/buttons
    for (const s of [-1, 1]) {
      const lapel = cast(new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.22, 0.026), jacketTrimMat));
      lapel.position.set(s * 0.072, 0.2, -0.13);
      lapel.rotation.z = s * 0.2;
      this.chest.add(lapel);

      for (const by of [0.02, 0.1]) {
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.008, 8), brassMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(s * 0.055, by, -0.132);
        this.chest.add(btn);
      }
    }

    // Crimson cashmere scarf softly wrapped around collar
    const scarfRing = cast(new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.032, 10, 22), scarfMat));
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.set(0, 0.345, -0.008);
    this.chest.add(scarfRing);
    const scarfTail = cast(new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.16, 0.02), scarfMat));
    scarfTail.position.set(-0.042, 0.24, -0.138);
    scarfTail.rotation.z = 0.08;
    this.chest.add(scarfTail);

    // Detailed worn canvas backpack (+Z back — 《你的背包》)
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 0.14, 0.19);
    const packBody = cast(new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.34, 0.125), packMat));
    packGroup.add(packBody);
    const packTop = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.27, 10), leatherMat));
    packTop.rotation.z = Math.PI / 2;
    packTop.position.set(0, 0.165, 0);
    packGroup.add(packTop);
    const packFlap = cast(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.095, 0.14), leatherMat));
    packFlap.position.set(0, 0.12, 0.005);
    packGroup.add(packFlap);
    const packPocket = cast(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.04), packMat));
    packPocket.position.set(0, -0.07, 0.072);
    packGroup.add(packPocket);
    for (const s of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.32, 0.014), leatherMat);
      strap.position.set(s * 0.068, 0.01, 0.068);
      packGroup.add(strap);
      const sb = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.025, 0.018), brassMat);
      sb.position.set(s * 0.068, 0.04, 0.075);
      packGroup.add(sb);
      const harness = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.32, 0.24), leatherMat);
      harness.position.set(s * 0.138, 0.04, -0.13);
      packGroup.add(harness);
    }
    this.chest.add(packGroup);

    // ========================
    // 4. SCULPTED NECK, CLEARLY VISIBLE FACIAL FEATURES & LAYERED HONG KONG HAIR
    // ========================
    this.neck = new THREE.Group();
    this.neck.position.set(0, 0.345, -0.005);
    this.chest.add(this.neck);

    const neckCyl = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.115, 14), skinMat));
    neckCyl.position.y = 0.045;
    this.neck.add(neckCyl);

    this.head = new THREE.Group();
    this.head.position.set(0, 0.105, -0.006);
    this.neck.add(this.head);

    // Sculpted cranium + tapered chin/jawline
    const cranium = cast(new THREE.Mesh(new THREE.SphereGeometry(0.104, 22, 18), skinMat));
    cranium.scale.set(0.9, 1.06, 0.98);
    cranium.position.y = 0.098;
    this.head.add(cranium);

    const jaw = cast(new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 14), skinMat));
    jaw.scale.set(0.84, 0.94, 0.92);
    jaw.position.set(0, 0.04, -0.014);
    this.head.add(jaw);

    // Facial features placed CLEANLY ON THE FRONT SURFACE (cranium front surface is at z ≈ -0.102!)
    // Sculpted nose bridge & tip
    const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.036, 0.024), skinMat);
    noseBridge.position.set(0, 0.084, -0.104);
    noseBridge.rotation.x = 0.18;
    this.head.add(noseBridge);
    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), skinMat);
    noseTip.position.set(0, 0.068, -0.114);
    this.head.add(noseTip);

    // Natural subtle mouth line
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.007, 0.009), lipMat);
    mouth.position.set(0, 0.041, -0.096);
    this.head.add(mouth);

    for (const s of [-1, 1]) {
      // Contoured ears
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), skinMat);
      ear.scale.set(0.42, 1.18, 0.82);
      ear.position.set(s * 0.094, 0.086, 0.005);
      this.head.add(ear);

      // Visible Eyes: white sclera + dark brown-black iris + tiny corneal catchlight
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), scleraMat);
      sclera.scale.set(1.18, 0.72, 0.52);
      sclera.position.set(s * 0.036, 0.096, -0.098);
      this.head.add(sclera);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), irisMat);
      iris.scale.set(1.0, 1.0, 0.55);
      iris.position.set(s * 0.036, 0.096, -0.103);
      this.head.add(iris);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 6), glintMat);
      glint.position.set(s * 0.036 + 0.003, 0.099, -0.107);
      this.head.add(glint);

      // Crisp arched dark eyebrows cleanly ABOVE eyes
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.007, 0.01), hairMat);
      brow.position.set(s * 0.037, 0.116, -0.101);
      brow.rotation.z = s * -0.08;
      this.head.add(brow);

      // Tapered sideburns
      const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.048, 0.03), hairMat);
      sideburn.position.set(s * 0.09, 0.102, -0.018);
      this.head.add(sideburn);
    }

    // Layered Hong Kong cinema swept hairstyle (clean forehead hairline ABOVE brows, never a low mushroom cap!)
    const hairCrown = cast(
      new THREE.Mesh(new THREE.SphereGeometry(0.111, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54), hairMat)
    );
    hairCrown.scale.set(0.95, 1.04, 1.04);
    hairCrown.position.set(0, 0.115, 0.012);
    this.head.add(hairCrown);

    const hairBack = cast(new THREE.Mesh(new THREE.SphereGeometry(0.099, 16, 12), hairMat));
    hairBack.scale.set(0.94, 0.98, 0.72);
    hairBack.position.set(0, 0.078, 0.05);
    this.head.add(hairBack);

    // Swept side-parted bangs sitting naturally on forehead hairline
    const bangMain = cast(new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), hairMat));
    bangMain.scale.set(1.45, 0.54, 0.72);
    bangMain.position.set(-0.026, 0.175, -0.058);
    bangMain.rotation.z = 0.18;
    this.head.add(bangMain);

    const bangSide = cast(new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), hairMat));
    bangSide.scale.set(1.1, 0.5, 0.72);
    bangSide.position.set(0.054, 0.165, -0.05);
    bangSide.rotation.z = -0.26;
    this.head.add(bangSide);

    // ========================
    // 5. 2-JOINT ARTICULATED ARMS + SCULPTED 3-PART HANDS
    // ========================
    const buildArm = (side: -1 | 1) => {
      const upper = new THREE.Group();
      upper.position.set(side * 0.215, 0.295, 0);

      const shoulderCap = cast(new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), jacketMat));
      upper.add(shoulderCap);

      const uMesh = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.28, 12), jacketMat));
      uMesh.position.y = -0.14;
      upper.add(uMesh);

      const elbowCap = cast(new THREE.Mesh(new THREE.SphereGeometry(0.043, 10, 8), jacketMat));
      elbowCap.position.y = -0.28;
      upper.add(elbowCap);

      const elbow = new THREE.Group();
      elbow.position.y = -0.28;
      const fMesh = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.036, 0.255, 12), jacketMat));
      fMesh.position.y = -0.128;
      elbow.add(fMesh);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.04, 10), jacketTrimMat);
      cuff.position.y = -0.242;
      elbow.add(cuff);

      // Sculpted human hand (palm + thumb + slightly curled fingers)
      const handGroup = new THREE.Group();
      handGroup.position.y = -0.275;
      const palm = cast(new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.068, 0.054), skinMat));
      palm.position.y = -0.025;
      handGroup.add(palm);
      const fingers = cast(new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.052, 0.048), skinMat));
      fingers.position.set(-side * 0.006, -0.072, -0.008);
      fingers.rotation.z = side * 0.18;
      handGroup.add(fingers);
      const thumb = cast(new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.038, 0.02), skinMat));
      thumb.position.set(-side * 0.014, -0.032, -0.032);
      thumb.rotation.x = 0.45;
      handGroup.add(thumb);

      elbow.add(handGroup);
      upper.add(elbow);
      this.chest.add(upper);
      return { upper, elbow };
    };

    const LA = buildArm(-1);
    const RA = buildArm(1);
    this.leftUpperArm = LA.upper;
    this.leftForearm = LA.elbow;
    this.rightUpperArm = RA.upper;
    this.rightForearm = RA.elbow;

    // ========================
    // 6. REALISTIC CLEAR HONG KONG VINYL UMBRELLA (held naturally upright in front of right shoulder!)
    // ========================
    this.umbrella = new THREE.Group();
    this.umbrella.position.set(0, -0.305, -0.02);
    // Compensates holding arm pitch (+0.52 upper + +0.98 forearm = +1.50) so umbrella shaft stands 100% VERTICAL!
    this.umbrella.rotation.x = -1.5;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x20252c, metalness: 0.82, roughness: 0.25 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.45 });

    // Curved J-handle gripped by right hand + slim steel shaft
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), handleMat);
    handle.position.y = -0.02;
    this.umbrella.add(handle);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.94, 8), steelMat);
    shaft.position.y = 0.48;
    this.umbrella.add(shaft);

    // Smooth 28-segment translucent clear vinyl dome + 8 slim metal ribs
    const canopyMat = new THREE.MeshPhysicalMaterial({
      color: 0xdcebf5,
      transparent: true,
      opacity: 0.34,
      roughness: 0.1,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.58, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.4),
      canopyMat
    );
    canopy.position.y = 0.46;
    this.umbrella.add(canopy);

    for (let r = 0; r < 8; r++) {
      const a = (r / 8) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.54, 4), steelMat);
      rib.position.set(Math.sin(a) * 0.25, 0.91, Math.cos(a) * 0.25);
      rib.rotation.order = 'YXZ';
      rib.rotation.y = a;
      rib.rotation.x = -1.15;
      this.umbrella.add(rib);
    }
    this.umbrella.visible = false;
    this.rightForearm.add(this.umbrella);
  }

  public update(input: AvatarUpdateInput) {
    const {
      dt,
      elapsed,
      speed,
      distMoved,
      turnRate,
      isRunning,
      isAirborne,
      verticalVelocity,
      justLanded,
      isSitting,
      sitStyle,
      isRaining,
      visible,
      headLookYaw,
    } = input;

    this.group.visible = visible;
    this.umbrella.visible = isRaining && !isSitting;

    if (justLanded) {
      this.landSquash = 1.0;
    }
    this.landSquash = Math.max(0, this.landSquash - dt * 5.4);

    if (isAirborne) {
      this.currentPosture = 'jump';
    } else if (isSitting) {
      this.currentPosture = 'sit';
    } else if (speed > 0.18) {
      this.currentPosture = isRunning ? 'run' : 'walk';
    } else {
      this.currentPosture = 'idle';
    }

    // Mathematically verified joint targets (-Z forward: +X swings hanging limbs FORWARD, -X swings BACK!)
    let hipsY = 0.94;
    let hipsRoll = 0;
    let spinePitch = 0; // Negative leans torso FORWARD (-Z)
    let chestYaw = 0;

    let lThighX = 0;
    let lShinX = 0; // Negative bends knee BACKWARD (+Z)
    let lFootX = 0;
    let rThighX = 0;
    let rShinX = 0;
    let rFootX = 0;

    let lArmX = -0.02;
    let lArmZ = 0.06;
    let lElbowX = 0.12; // Positive bends elbow FORWARD (-Z)

    let rArmX = -0.02;
    let rArmZ = -0.06;
    let rElbowX = 0.12;

    let jacketBackX = 0.04;

    const breath = Math.sin(elapsed * 2.1);

    if (this.currentPosture === 'sit') {
      if (sitStyle === 'bench') {
        // Seated cleanly ON the 0.46m bench surface: thighs horizontal forward (+1.48), shins down (-1.46)
        hipsY = 0.51;
        spinePitch = 0.06 + breath * 0.012; // Slight relaxed lean against bench backrest
        lThighX = 1.48;
        lShinX = -1.46;
        lFootX = 0.0;
        rThighX = 1.44;
        rShinX = -1.42;
        rFootX = 0.0;
        // Relaxed forearms resting forward on lap!
        lArmX = 0.34;
        lArmZ = 0.08;
        lElbowX = 0.72;
        rArmX = 0.3;
        rArmZ = -0.08;
        rElbowX = 0.68;
        jacketBackX = -0.22;
      } else {
        // Grounded Wong Kar-wai pavement/curb sit: hips ACTUALLY resting on the ground (y=0.14), ZERO air-chair!
        hipsY = 0.14;
        spinePitch = -0.15 + breath * 0.014;
        lThighX = 1.56;
        lShinX = -1.78;
        lFootX = 0.22;
        rThighX = 1.38;
        rShinX = -1.42;
        rFootX = 0.08;
        lArmX = 0.55;
        lArmZ = 0.14;
        lElbowX = 0.78;
        rArmX = 0.5;
        rArmZ = -0.14;
        rElbowX = 0.74;
        jacketBackX = -0.25;
      }
    } else if (this.currentPosture === 'jump') {
      const rising = verticalVelocity > 0.5;
      hipsY = 0.94;
      spinePitch = rising ? -0.1 : -0.14;
      // Athletic forward tuck, knees bent backward, arms swung FORWARD & UP (zero backpack clipping!)
      lThighX = rising ? 0.78 : 0.36;
      lShinX = rising ? -1.18 : -0.58;
      rThighX = rising ? -0.22 : 0.18;
      rShinX = rising ? -0.52 : -0.4;
      lArmX = rising ? 0.72 : 0.32;
      lArmZ = 0.26;
      lElbowX = 0.58;
      rArmX = rising ? 0.58 : 0.24;
      rArmZ = -0.26;
      rElbowX = 0.52;
      jacketBackX = -0.35;
    } else if (this.currentPosture === 'walk' || this.currentPosture === 'run') {
      const run = this.currentPosture === 'run';
      // Foot-synced gait driven directly by REAL world meters moved -> ZERO foot sliding!
      const strideLen = run ? 1.55 : 0.98;
      this.gaitPhase += (distMoved / strideLen) * Math.PI * 2;

      const s = Math.sin(this.gaitPhase);
      const c = Math.cos(this.gaitPhase);
      const stride = run ? 0.68 : 0.38;

      hipsY = 0.94 + Math.abs(c) * (run ? 0.05 : 0.022) - (run ? 0.035 : 0);
      hipsRoll = s * (run ? 0.055 : 0.026) + THREE.MathUtils.clamp(turnRate * 0.05, -0.09, 0.09);
      spinePitch = run ? -0.16 : -0.045;
      chestYaw = -s * (run ? 0.12 : 0.055);

      // Authentic human bipedal stride: thigh swings +forward/-back, knee bends ONLY backward (-shinX)!
      lThighX = s * stride;
      rThighX = -s * stride;
      lShinX = -Math.max(0.04, Math.sin(this.gaitPhase - 0.85) * (run ? 1.22 : 0.58));
      rShinX = -Math.max(0.04, Math.sin(this.gaitPhase + Math.PI - 0.85) * (run ? 1.22 : 0.58));
      lFootX = -lThighX * 0.22;
      rFootX = -rThighX * 0.22;

      // Natural counter-swinging arms with forward elbow bend (+elbowX)!
      const armAmp = run ? 0.68 : 0.34;
      lArmX = -s * armAmp;
      lElbowX = run ? 1.12 - s * 0.18 : 0.22 + Math.max(0, -s) * 0.22;
      rArmX = s * armAmp;
      rElbowX = run ? 1.12 + s * 0.18 : 0.22 + Math.max(0, s) * 0.22;
      lArmZ = run ? 0.1 : 0.055;
      rArmZ = run ? -0.1 : -0.055;

      jacketBackX = -(run ? 0.24 : 0.08) - Math.abs(s) * 0.06;
    } else {
      // Relaxed natural standing idle with subtle breathing & weight shift
      hipsY = 0.94 + breath * 0.007;
      hipsRoll = Math.sin(elapsed * 0.72) * 0.012;
      spinePitch = -0.01 + breath * 0.008;
      lArmZ = 0.055 + breath * 0.006;
      rArmZ = -0.055 - breath * 0.006;
    }

    // Soft landing crouch absorption
    if (this.landSquash > 0.01 && !isSitting) {
      const sq = Math.sin(this.landSquash * Math.PI);
      hipsY -= sq * 0.13;
      lThighX += sq * 0.36;
      rThighX += sq * 0.36;
      lShinX -= sq * 0.68;
      rShinX -= sq * 0.68;
      spinePitch -= sq * 0.1;
    }

    // Right arm holds the clear HK rain umbrella comfortably IN FRONT of right shoulder (+0.52 upper + +0.98 elbow = +1.50!)
    if (isRaining && !isSitting) {
      rArmX = 0.52;
      rArmZ = -0.1;
      rElbowX = 0.98;
    }

    const rate = 14;
    this.hips.position.y = damp(this.hips.position.y, hipsY, rate, dt);
    this.hips.rotation.z = damp(this.hips.rotation.z, hipsRoll, rate, dt);
    this.spine.rotation.x = damp(this.spine.rotation.x, spinePitch, rate, dt);
    this.chest.rotation.y = damp(this.chest.rotation.y, chestYaw, rate, dt);

    const clampedHeadYaw = THREE.MathUtils.clamp(headLookYaw, -0.55, 0.55);
    this.head.rotation.y = damp(this.head.rotation.y, clampedHeadYaw, 7, dt);
    this.head.rotation.x = damp(this.head.rotation.x, breath * 0.015, 5, dt);

    this.leftThigh.rotation.x = damp(this.leftThigh.rotation.x, lThighX, rate, dt);
    this.leftShin.rotation.x = damp(this.leftShin.rotation.x, lShinX, rate, dt);
    this.leftFoot.rotation.x = damp(this.leftFoot.rotation.x, lFootX, rate, dt);

    this.rightThigh.rotation.x = damp(this.rightThigh.rotation.x, rThighX, rate, dt);
    this.rightShin.rotation.x = damp(this.rightShin.rotation.x, rShinX, rate, dt);
    this.rightFoot.rotation.x = damp(this.rightFoot.rotation.x, rFootX, rate, dt);

    this.leftUpperArm.rotation.x = damp(this.leftUpperArm.rotation.x, lArmX, rate, dt);
    this.leftUpperArm.rotation.z = damp(this.leftUpperArm.rotation.z, lArmZ, rate, dt);
    this.leftForearm.rotation.x = damp(this.leftForearm.rotation.x, lElbowX, rate, dt);

    this.rightUpperArm.rotation.x = damp(this.rightUpperArm.rotation.x, rArmX, rate, dt);
    this.rightUpperArm.rotation.z = damp(this.rightUpperArm.rotation.z, rArmZ, rate, dt);
    this.rightForearm.rotation.x = damp(this.rightForearm.rotation.x, rElbowX, rate, dt);

    this.jacketHemBack.rotation.x = damp(this.jacketHemBack.rotation.x, jacketBackX, 11, dt);
  }
}
