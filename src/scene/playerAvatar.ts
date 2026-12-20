import * as THREE from 'three';

export type AvatarPosture = 'idle' | 'walk' | 'run' | 'jump' | 'sit';
export type SitStyle = 'bench' | 'ground';

export interface AvatarUpdateInput {
  dt: number;
  elapsed: number;
  speed: number;
  isRunning: boolean;
  isAirborne: boolean;
  verticalVelocity: number;
  justLanded: boolean;
  isSitting: boolean;
  sitStyle: SitStyle;
  isRaining: boolean;
  visible: boolean;
  headLookYaw: number; // relative yaw towards camera direction (-0.5..0.5)
}

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt));
}

/**
 * Realistic Anatomically-Proportioned Hong Kong Cinema Protagonist (1.76m):
 * - Sculpted multi-part head, jawline, nose, ears, brows, eyes & layered dark hair
 * - Articulated skeleton: hips -> spine -> chest -> neck -> head
 * - 2-joint arms (shoulder -> elbow -> hand) & 2-joint legs (hip -> knee -> ankle/boot)
 * - Tailored charcoal-camel trench coat with 3 articulated swaying coat-tail panels,
 *   inner knit turtleneck, crimson cashmere scarf & worn leather-trimmed canvas backpack
 * - Full blended state machine: Idle, Walk, Run, Jump (with landing recovery) & Sit (bench/curb)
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

  private coatBackTail: THREE.Group;
  private coatLeftTail: THREE.Group;
  private coatRightTail: THREE.Group;
  private umbrella: THREE.Group;

  private gaitPhase = 0;
  private landSquash = 0;
  public currentPosture: AvatarPosture = 'idle';

  constructor() {
    this.group = new THREE.Group();

    // Rich Hong Kong cinema fabric & skin materials
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xdcb99b,
      roughness: 0.58,
      metalness: 0.02,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x16171b,
      roughness: 0.72,
      metalness: 0.08,
    });
    const coatMat = new THREE.MeshStandardMaterial({
      color: 0x3a342e, // Refined dark charcoal-camel wool overcoat
      roughness: 0.82,
      metalness: 0.04,
    });
    const coatTrimMat = new THREE.MeshStandardMaterial({
      color: 0x2b2622,
      roughness: 0.78,
    });
    const knitMat = new THREE.MeshStandardMaterial({
      color: 0xc9bfb2, // Warm oatmeal turtleneck sweater under coat
      roughness: 0.9,
    });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0x8c2835, // Wong Kar-wai crimson cashmere scarf
      roughness: 0.88,
    });
    const trouserMat = new THREE.MeshStandardMaterial({
      color: 0x1a1e26, // Tailored charcoal trousers
      roughness: 0.84,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x1b1512, // Dark leather Chelsea boots
      roughness: 0.36,
      metalness: 0.14,
    });
    const packMat = new THREE.MeshStandardMaterial({
      color: 0x5d4732, // Worn canvas backpack (《你的背包》)
      roughness: 0.88,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x3d281a,
      roughness: 0.55,
      metalness: 0.1,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc9a259,
      roughness: 0.32,
      metalness: 0.82,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x141212,
      roughness: 0.12,
      metalness: 0.2,
    });

    const cast = (m: THREE.Object3D) => {
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    // ========================
    // HIPS ROOT (y = 0.94 standing)
    // ========================
    this.hips = new THREE.Group();
    this.hips.position.y = 0.94;
    this.group.add(this.hips);

    const pelvis = cast(new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.15, 0.19), trouserMat));
    pelvis.position.y = -0.02;
    this.hips.add(pelvis);

    // ========================
    // 2-JOINT ARTICULATED LEGS (Thigh 0.43m + Shin 0.43m + Foot/Boot 0.08m)
    // ========================
    const buildLeg = (side: -1 | 1) => {
      const thighGroup = new THREE.Group();
      thighGroup.position.set(side * 0.105, -0.04, 0);

      const thighMesh = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.066, 0.43, 12), trouserMat));
      thighMesh.position.y = -0.215;
      thighGroup.add(thighMesh);

      const kneeCap = cast(new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), trouserMat));
      kneeCap.position.y = -0.43;
      thighGroup.add(kneeCap);

      const shinGroup = new THREE.Group();
      shinGroup.position.y = -0.43;
      const shinMesh = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.063, 0.048, 0.41, 12), trouserMat));
      shinMesh.position.y = -0.205;
      shinGroup.add(shinMesh);

      const footGroup = new THREE.Group();
      footGroup.position.y = -0.41;
      // Sculpted Chelsea boot (ankle shaft + rounded vamp + sole)
      const bootAnkle = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.08, 10), bootMat));
      bootAnkle.position.y = -0.02;
      footGroup.add(bootAnkle);
      const bootBody = cast(new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.075, 0.21), bootMat));
      bootBody.position.set(0, -0.05, -0.045);
      footGroup.add(bootBody);
      const bootToe = cast(new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), bootMat));
      bootToe.scale.set(1.04, 0.78, 1.35);
      bootToe.position.set(0, -0.056, -0.145);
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

    // ========================
    // ARTICULATED COAT TAIL SKIRT (3 panels hinged at waist so they sway & drape when sitting!)
    // ========================
    this.coatBackTail = new THREE.Group();
    this.coatBackTail.position.set(0, 0.03, 0.11);
    const backFlap = cast(new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.46, 0.045), coatMat));
    backFlap.position.y = -0.23;
    this.coatBackTail.add(backFlap);
    this.hips.add(this.coatBackTail);

    this.coatLeftTail = new THREE.Group();
    this.coatLeftTail.position.set(-0.14, 0.03, -0.04);
    const leftFlap = cast(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.21), coatMat));
    leftFlap.position.y = -0.22;
    this.coatLeftTail.add(leftFlap);
    this.hips.add(this.coatLeftTail);

    this.coatRightTail = new THREE.Group();
    this.coatRightTail.position.set(0.14, 0.03, -0.04);
    const rightFlap = cast(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.21), coatMat));
    rightFlap.position.y = -0.22;
    this.coatRightTail.add(rightFlap);
    this.hips.add(this.coatRightTail);

    // ========================
    // SPINE & TAILORED CHEST / TRENCH COAT
    // ========================
    this.spine = new THREE.Group();
    this.spine.position.y = 0.06;
    this.hips.add(this.spine);

    const waist = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.155, 0.2, 14), coatMat));
    waist.scale.set(1.12, 1, 0.72);
    waist.position.y = 0.1;
    this.spine.add(waist);

    // Trench coat waist belt with subtle brass buckle
    const belt = cast(new THREE.Mesh(new THREE.BoxGeometry(0.365, 0.045, 0.245), coatTrimMat));
    belt.position.y = 0.04;
    this.spine.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.052, 0.02), brassMat);
    buckle.position.set(0, 0.04, -0.128);
    this.spine.add(buckle);

    this.chest = new THREE.Group();
    this.chest.position.y = 0.2;
    this.spine.add(this.chest);

    // Tapered broad athletic upper torso
    const upperTorso = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.17, 0.34, 14), coatMat));
    upperTorso.scale.set(1.06, 1, 0.68);
    upperTorso.position.y = 0.17;
    this.chest.add(upperTorso);

    // Inner oatmeal knit turtleneck V-opening visible at front chest (-Z is front!)
    const knitFront = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.04), knitMat);
    knitFront.position.set(0, 0.21, -0.125);
    this.chest.add(knitFront);

    // Tailored coat lapels framing the knit collar
    for (const s of [-1, 1]) {
      const lapel = cast(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.22, 0.03), coatTrimMat));
      lapel.position.set(s * 0.08, 0.21, -0.135);
      lapel.rotation.z = s * 0.22;
      this.chest.add(lapel);

      // Coat shoulder epaulettes
      const shoulderPad = cast(new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), coatMat));
      shoulderPad.scale.set(1.1, 0.85, 0.95);
      shoulderPad.position.set(s * 0.21, 0.29, 0);
      this.chest.add(shoulderPad);

      // Brass coat buttons
      for (const by of [0.02, 0.1]) {
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 8), brassMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(s * 0.06, by, -0.135);
        this.chest.add(btn);
      }
    }

    // Crimson cashmere scarf looped around collar with draped end
    const scarfRing = cast(new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.038, 10, 20), scarfMat));
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.set(0, 0.345, -0.01);
    this.chest.add(scarfRing);
    const scarfTail = cast(new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.18, 0.024), scarfMat));
    scarfTail.position.set(-0.045, 0.24, -0.145);
    scarfTail.rotation.z = 0.08;
    this.chest.add(scarfTail);

    // Signature detailed worn canvas backpack (+Z back) with leather straps & buckles
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 0.14, 0.2);
    const packBody = cast(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.14), packMat));
    packGroup.add(packBody);
    const packFlap = cast(new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.1, 0.155), leatherMat));
    packFlap.position.set(0, 0.14, 0.005);
    packGroup.add(packFlap);
    const packPocket = cast(new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.13, 0.045), packMat));
    packPocket.position.set(0, -0.07, 0.082);
    packGroup.add(packPocket);
    for (const s of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.34, 0.015), leatherMat);
      strap.position.set(s * 0.07, 0.02, 0.076);
      packGroup.add(strap);
      const sb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.028, 0.02), brassMat);
      sb.position.set(s * 0.07, 0.04, 0.082);
      packGroup.add(sb);
      // Shoulder harness wrapping forward onto coat shoulders
      const harness = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.34, 0.26), leatherMat);
      harness.position.set(s * 0.145, 0.04, -0.14);
      packGroup.add(harness);
    }
    this.chest.add(packGroup);

    // ========================
    // SCULPTED NECK, REALISTIC HUMAN HEAD & LAYERED HONG KONG HAIR
    // ========================
    this.neck = new THREE.Group();
    this.neck.position.set(0, 0.35, -0.005);
    this.chest.add(this.neck);

    const neckCyl = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.11, 12), skinMat));
    neckCyl.position.y = 0.045;
    this.neck.add(neckCyl);

    this.head = new THREE.Group();
    this.head.position.set(0, 0.11, -0.008);
    this.neck.add(this.head);

    // Cranium + tapered realistic jawline
    const cranium = cast(new THREE.Mesh(new THREE.SphereGeometry(0.112, 18, 16), skinMat));
    cranium.scale.set(0.92, 1.08, 1.02);
    cranium.position.y = 0.095;
    this.head.add(cranium);

    const jaw = cast(new THREE.Mesh(new THREE.SphereGeometry(0.084, 14, 12), skinMat));
    jaw.scale.set(0.86, 0.92, 0.96);
    jaw.position.set(0, 0.036, -0.018);
    this.head.add(jaw);

    // Subtle nose bridge, ears, brows, eyes & mouth
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.044, 6), skinMat);
    nose.rotation.x = -Math.PI * 0.38;
    nose.position.set(0, 0.072, -0.112);
    this.head.add(nose);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), skinMat);
      ear.scale.set(0.45, 1.15, 0.85);
      ear.position.set(s * 0.102, 0.082, 0.006);
      this.head.add(ear);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), eyeMat);
      eye.position.set(s * 0.036, 0.092, -0.098);
      this.head.add(eye);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.007, 0.008), hairMat);
      brow.position.set(s * 0.037, 0.112, -0.101);
      brow.rotation.z = s * -0.06;
      this.head.add(brow);
    }

    // Layered sculpted Hong Kong cinema hairstyle (top volume + side sweeps + textured nape)
    const hairMain = cast(
      new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat)
    );
    hairMain.scale.set(0.97, 1.07, 1.07);
    hairMain.position.set(0, 0.105, 0.008);
    this.head.add(hairMain);

    const hairBack = cast(new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), hairMat));
    hairBack.scale.set(0.95, 0.96, 0.72);
    hairBack.position.set(0, 0.072, 0.056);
    this.head.add(hairBack);

    // Side-parted textured bangs / crown volume
    const fringeLeft = cast(new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), hairMat));
    fringeLeft.scale.set(1.25, 0.65, 0.88);
    fringeLeft.position.set(-0.042, 0.155, -0.068);
    fringeLeft.rotation.z = 0.22;
    this.head.add(fringeLeft);

    const fringeRight = cast(new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), hairMat));
    fringeRight.scale.set(1.15, 0.58, 0.85);
    fringeRight.position.set(0.048, 0.15, -0.064);
    fringeRight.rotation.z = -0.26;
    this.head.add(fringeRight);

    // ========================
    // 2-JOINT ARTICULATED ARMS (Shoulder -> Elbow -> Hand)
    // ========================
    const buildArm = (side: -1 | 1) => {
      const upper = new THREE.Group();
      upper.position.set(side * 0.235, 0.295, 0);

      const uMesh = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.046, 0.29, 10), coatMat));
      uMesh.position.y = -0.145;
      upper.add(uMesh);

      const elbow = new THREE.Group();
      elbow.position.y = -0.29;
      const fMesh = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.26, 10), coatMat));
      fMesh.position.y = -0.13;
      elbow.add(fMesh);

      // Coat cuff detail
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.045, 10), coatTrimMat);
      cuff.position.y = -0.245;
      elbow.add(cuff);

      // Sculpted human hand
      const hand = cast(new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.088, 0.034), skinMat));
      hand.position.y = -0.305;
      elbow.add(hand);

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
    // TRANSLUCENT HONG KONG CLEAR VINYL UMBRELLA (attached to right hand!)
    // ========================
    this.umbrella = new THREE.Group();
    this.umbrella.position.set(0, -0.3, -0.02);
    this.umbrella.rotation.x = 0.72; // Upright when right forearm is raised forward
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.92, 8),
      new THREE.MeshStandardMaterial({ color: 0x262930, metalness: 0.75, roughness: 0.25 })
    );
    shaft.position.y = 0.44;
    this.umbrella.add(shaft);

    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42),
      new THREE.MeshPhysicalMaterial({
        color: 0xeaf2f7,
        transparent: true,
        opacity: 0.44,
        roughness: 0.14,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    canopy.position.y = 0.56;
    this.umbrella.add(canopy);
    this.umbrella.visible = false;
    this.rightForearm.add(this.umbrella);
  }

  public update(input: AvatarUpdateInput) {
    const {
      dt,
      elapsed,
      speed,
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
    this.landSquash = Math.max(0, this.landSquash - dt * 5.2);

    // Determine active posture state
    if (isAirborne) {
      this.currentPosture = 'jump';
    } else if (isSitting) {
      this.currentPosture = 'sit';
    } else if (speed > 0.15) {
      this.currentPosture = isRunning ? 'run' : 'walk';
    } else {
      this.currentPosture = 'idle';
    }

    // Target joint angles (radians)
    let hipsY = 0.94;
    let hipsRoll = 0;
    let spinePitch = 0;
    let chestYaw = 0;

    let lThighX = 0;
    let lShinX = 0;
    let lFootX = 0;
    let rThighX = 0;
    let rShinX = 0;
    let rFootX = 0;

    let lArmX = 0.04;
    let lArmZ = 0.07;
    let lElbowX = -0.14;

    let rArmX = 0.04;
    let rArmZ = -0.07;
    let rElbowX = -0.14;

    let coatBackX = 0.05;
    let coatFrontX = 0;

    const breath = Math.sin(elapsed * 2.1);

    if (this.currentPosture === 'sit') {
      if (sitStyle === 'bench') {
        hipsY = 0.51;
        spinePitch = 0.08 + breath * 0.015;
        lThighX = -1.48;
        lShinX = 1.46;
        lFootX = 0.04;
        rThighX = -1.44;
        rShinX = 1.42;
        rFootX = 0.04;
        lArmX = -0.35;
        lArmZ = 0.12;
        lElbowX = -0.82;
        rArmX = -0.32;
        rArmZ = -0.12;
        rElbowX = -0.78;
        coatFrontX = -1.15; // Coat front flaps drape cleanly over lap!
        coatBackX = 0.25;
      } else {
        // Curb / street-step Wong Kar-wai resting sit pose
        hipsY = 0.32;
        spinePitch = -0.12 + breath * 0.015;
        lThighX = -1.68;
        lShinX = 1.72;
        lFootX = -0.1;
        rThighX = -1.25;
        rShinX = 1.1;
        rFootX = 0.15;
        lArmX = -0.62;
        lArmZ = 0.18;
        lElbowX = -0.95;
        rArmX = -0.55;
        rArmZ = -0.16;
        rElbowX = -0.85;
        coatFrontX = -1.25;
        coatBackX = 0.35;
      }
    } else if (this.currentPosture === 'jump') {
      const rising = verticalVelocity > 0.6;
      hipsY = 0.94;
      spinePitch = rising ? -0.1 : -0.16;
      lThighX = rising ? -0.82 : -0.38;
      lShinX = rising ? 1.25 : 0.62;
      rThighX = rising ? 0.25 : -0.22;
      rShinX = rising ? 0.55 : 0.42;
      lArmX = rising ? -0.85 : -0.35;
      lArmZ = 0.38;
      lElbowX = -0.65;
      rArmX = rising ? -0.65 : -0.25;
      rArmZ = -0.38;
      rElbowX = -0.6;
      coatBackX = 0.48;
      coatFrontX = -0.2;
    } else if (this.currentPosture === 'walk' || this.currentPosture === 'run') {
      const run = this.currentPosture === 'run';
      const freq = run ? 11.2 : 6.4;
      this.gaitPhase += dt * freq;

      const s = Math.sin(this.gaitPhase);
      const c = Math.cos(this.gaitPhase);
      const stride = run ? 0.72 : 0.38;

      hipsY = 0.94 + Math.abs(c) * (run ? 0.055 : 0.025) - (run ? 0.04 : 0);
      hipsRoll = s * (run ? 0.065 : 0.032);
      spinePitch = run ? -0.2 : -0.05;
      chestYaw = -s * (run ? 0.14 : 0.06);

      // Realistic 2-joint bipedal stride (swing knee bends cleanly!)
      lThighX = s * stride;
      rThighX = -s * stride;
      lShinX = Math.max(0.05, Math.sin(this.gaitPhase + 0.85) * (run ? 1.28 : 0.62));
      rShinX = Math.max(0.05, Math.sin(this.gaitPhase + Math.PI + 0.85) * (run ? 1.28 : 0.62));
      lFootX = -lThighX * 0.25;
      rFootX = -rThighX * 0.25;

      const armAmp = run ? 0.78 : 0.36;
      lArmX = -s * armAmp;
      lElbowX = run ? -1.18 + s * 0.22 : -0.24 - Math.max(0, s) * 0.25;
      rArmX = s * armAmp;
      rElbowX = run ? -1.18 - s * 0.22 : -0.24 - Math.max(0, -s) * 0.25;
      lArmZ = run ? 0.14 : 0.07;
      rArmZ = run ? -0.14 : -0.07;

      coatBackX = (run ? 0.38 : 0.14) + Math.abs(s) * 0.08;
      coatFrontX = -Math.max(0, Math.abs(s) * (run ? 0.26 : 0.1));
    } else {
      // Natural relaxed Idle breathing + subtle weight shift
      hipsY = 0.94 + breath * 0.008;
      hipsRoll = Math.sin(elapsed * 0.75) * 0.015;
      spinePitch = -0.015 + breath * 0.01;
      lArmZ = 0.065 + breath * 0.008;
      rArmZ = -0.065 - breath * 0.008;
    }

    // Apply soft landing recovery crouch
    if (this.landSquash > 0.01 && !isSitting) {
      const sq = Math.sin(this.landSquash * Math.PI);
      hipsY -= sq * 0.14;
      lThighX -= sq * 0.36;
      rThighX -= sq * 0.36;
      lShinX += sq * 0.68;
      rShinX += sq * 0.68;
      spinePitch -= sq * 0.12;
    }

    // Right arm holds the clear HK rain umbrella naturally forward when raining
    if (isRaining && !isSitting) {
      rArmX = -0.78;
      rArmZ = -0.1;
      rElbowX = -0.68;
    }

    // Smooth exponential damping across all joints (zero snapping!)
    const rate = 13;
    this.hips.position.y = damp(this.hips.position.y, hipsY, rate, dt);
    this.hips.rotation.z = damp(this.hips.rotation.z, hipsRoll, rate, dt);
    this.spine.rotation.x = damp(this.spine.rotation.x, spinePitch, rate, dt);
    this.chest.rotation.y = damp(this.chest.rotation.y, chestYaw, rate, dt);

    const clampedHeadYaw = THREE.MathUtils.clamp(headLookYaw, -0.55, 0.55);
    this.head.rotation.y = damp(this.head.rotation.y, clampedHeadYaw, 7, dt);
    this.head.rotation.x = damp(this.head.rotation.x, breath * 0.018, 5, dt);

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

    this.coatBackTail.rotation.x = damp(this.coatBackTail.rotation.x, coatBackX, 10, dt);
    this.coatLeftTail.rotation.x = damp(this.coatLeftTail.rotation.x, coatFrontX, 10, dt);
    this.coatRightTail.rotation.x = damp(this.coatRightTail.rotation.x, coatFrontX, 10, dt);
  }
}
