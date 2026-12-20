import * as THREE from 'three';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates crisp Hong Kong Neon Signboard Texture (Traditional Chinese + English)
 */
export function createNeonSignTexture(
  mainText: string,
  subText: string,
  bgColor: string,
  borderColor: string,
  textColor: string,
  vertical = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = vertical ? 256 : 512;
  canvas.height = vertical ? 512 : 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer & inner neon border
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 7;
  ctx.shadowColor = borderColor;
  ctx.shadowBlur = 16;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.shadowBlur = 0;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  ctx.fillStyle = textColor;
  ctx.shadowColor = borderColor;
  ctx.shadowBlur = 14;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (vertical) {
    const chars = Array.from(mainText);
    const step = (canvas.height - 110) / Math.max(chars.length, 1);
    ctx.font = '700 62px "Noto Serif TC", "PingFang HK", serif';
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, canvas.width / 2, 70 + idx * step + step * 0.42);
    });
    if (subText) {
      ctx.shadowBlur = 6;
      ctx.font = '600 18px "Cormorant Garamond", sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(subText, canvas.width / 2, canvas.height - 32);
    }
  } else {
    ctx.font = '700 68px "Noto Serif TC", "PingFang HK", serif';
    ctx.fillText(mainText, canvas.width / 2, subText ? canvas.height * 0.44 : canvas.height * 0.52);
    if (subText) {
      ctx.shadowBlur = 6;
      ctx.font = '600 22px "Cormorant Garamond", sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fillText(subText, canvas.width / 2, canvas.height * 0.78);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates authentic Hong Kong colonial white-on-black street name plaque
 */
export function createStreetPlaqueTexture(zhName: string, enName: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f3f1ea';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#14171c';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.fillStyle = '#111419';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 56px "Noto Sans TC", "PingFang HK", sans-serif';
  ctx.fillText(zhName, 256, 66);
  ctx.font = '700 26px sans-serif';
  ctx.fillText(enName, 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * High-craft architectural facade textures (curtain-wall glass skyscrapers, Tong Lau, Jardine portholes, gallery)
 */
export function createBuildingWindowTextures(
  seed: number,
  style: 'skyscraper' | 'tonglau' | 'kowloon' | 'gallery' | 'jardine'
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const rand = mulberry32(seed);
  const w = 512;
  const h = 512;

  const albedo = document.createElement('canvas');
  albedo.width = w;
  albedo.height = h;
  const actx = albedo.getContext('2d')!;

  const emissive = document.createElement('canvas');
  emissive.width = w;
  emissive.height = h;
  const ectx = emissive.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  if (style === 'jardine') {
    // Iconic Jardine House silver-white aluminum cladding + circular porthole windows!
    actx.fillStyle = '#cdd3da';
    actx.fillRect(0, 0, w, h);
    const cols = 8;
    const rows = 12;
    const cw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = c * cw + cw * 0.5;
        const cy = r * rh + rh * 0.5;
        const rad = Math.min(cw, rh) * 0.34;
        const lit = rand() > 0.42;
        actx.beginPath();
        actx.arc(cx, cy, rad, 0, Math.PI * 2);
        actx.fillStyle = lit ? '#e8d7b7' : '#182433';
        actx.fill();
        actx.strokeStyle = '#8b96a3';
        actx.lineWidth = 2;
        actx.stroke();

        if (lit) {
          ectx.beginPath();
          ectx.arc(cx, cy, rad * 0.88, 0, Math.PI * 2);
          ectx.fillStyle = rand() > 0.3 ? '#ffe0a8' : '#cfe6ff';
          ectx.fill();
        }
      }
    }
  } else if (style === 'skyscraper' || style === 'kowloon') {
    // Modern Hong Kong curtain-wall glass facade with vertical aluminum mullions & banded office floors
    const baseGrad = actx.createLinearGradient(0, 0, 0, h);
    if (style === 'kowloon') {
      baseGrad.addColorStop(0, '#162436');
      baseGrad.addColorStop(1, '#0e1824');
    } else {
      baseGrad.addColorStop(0, '#1f2d3d');
      baseGrad.addColorStop(1, '#141e29');
    }
    actx.fillStyle = baseGrad;
    actx.fillRect(0, 0, w, h);

    const rows = 24;
    const cols = 14;
    const rh = h / rows;
    const cw = w / cols;

    for (let r = 0; r < rows; r++) {
      // Mechanical / refuge floor band every 12 floors (very authentic Hong Kong skyscraper detail!)
      const isRefuge = r === 11 || r === 23;
      const floorActivity = isRefuge ? 0.04 : 0.25 + rand() * 0.55;
      const floorWarmth = rand();

      // Horizontal spandrel slab
      actx.fillStyle = isRefuge ? '#0a1017' : '#263445';
      actx.fillRect(0, r * rh, w, rh * 0.32);

      for (let c = 0; c < cols; c++) {
        const x = c * cw + 2;
        const y = r * rh + rh * 0.32;
        const ww = cw - 4;
        const wh = rh * 0.62;

        const isLit = !isRefuge && rand() < floorActivity;
        if (isLit) {
          const tint =
            floorWarmth > 0.62
              ? '#ffd89e'
              : floorWarmth > 0.28
                ? '#fff0d4'
                : '#b7dcff';
          actx.fillStyle = tint;
          actx.fillRect(x, y, ww, wh);

          ectx.globalAlpha = 0.48 + rand() * 0.52;
          ectx.fillStyle = tint;
          ectx.fillRect(x, y, ww, wh);
          ectx.globalAlpha = 1;
        } else {
          actx.fillStyle = rand() > 0.5 ? '#101d2b' : '#162638';
          actx.fillRect(x, y, ww, wh);
        }
      }
    }

    // Crisp vertical architectural mullions
    actx.fillStyle = 'rgba(130, 158, 184, 0.26)';
    for (let c = 0; c <= cols; c++) {
      actx.fillRect(c * cw - 1, 0, 2, h);
    }
  } else if (style === 'tonglau') {
    // Classic Hong Kong Tong Lau / weathered stucco + tile courses + balcony grilles
    actx.fillStyle = '#575148';
    actx.fillRect(0, 0, w, h);

    // Subtle rain-stain weathering streaks
    for (let i = 0; i < 45; i++) {
      actx.fillStyle = `rgba(22, 20, 18, ${0.06 + rand() * 0.1})`;
      actx.fillRect(rand() * w, 0, 3 + rand() * 14, h);
    }

    const rows = 8;
    const cols = 6;
    const rh = h / rows;
    const cw = w / cols;
    for (let r = 0; r < rows; r++) {
      // Concrete floor ledge
      actx.fillStyle = '#3b3732';
      actx.fillRect(0, r * rh, w, 7);

      for (let c = 0; c < cols; c++) {
        const x = c * cw + 12;
        const y = r * rh + 14;
        const ww = cw - 24;
        const wh = rh - 24;
        const lit = rand() > 0.44;
        actx.fillStyle = lit ? '#f2c886' : '#1b2126';
        actx.fillRect(x, y, ww, wh);
        actx.strokeStyle = '#2d2a26';
        actx.lineWidth = 3;
        actx.strokeRect(x, y, ww, wh);
        // Window muntin cross
        actx.beginPath();
        actx.moveTo(x + ww / 2, y);
        actx.lineTo(x + ww / 2, y + wh);
        actx.stroke();

        if (lit) {
          ectx.globalAlpha = 0.55 + rand() * 0.4;
          ectx.fillStyle = rand() > 0.25 ? '#ffc470' : '#a8e6cf';
          ectx.fillRect(x + 2, y + 2, ww - 4, wh - 4);
          ectx.globalAlpha = 1;
        }
      }
    }
  } else {
    // Gallery architectural limestone / travertine panels
    actx.fillStyle = '#e5e1d8';
    actx.fillRect(0, 0, w, h);
    actx.strokeStyle = 'rgba(90, 86, 78, 0.22)';
    actx.lineWidth = 2;
    for (let y = 0; y < h; y += 64) {
      actx.beginPath();
      actx.moveTo(0, y);
      actx.lineTo(w, y);
      actx.stroke();
    }
    for (let x = 0; x < w; x += 128) {
      actx.beginPath();
      actx.moveTo(x, 0);
      actx.lineTo(x, h);
      actx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const emissiveMap = new THREE.CanvasTexture(emissive);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = 8;

  return { map, emissiveMap };
}

/**
 * High-craft wet Hong Kong asphalt + roughness variation map (realistic puddles & lane markings)
 */
export function createRoadTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const rand = mulberry32(8848);

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = w;
  rc.height = h;
  const rctx = rc.getContext('2d')!;

  ctx.fillStyle = '#1c2026';
  ctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#999999';
  rctx.fillRect(0, 0, w, h);

  // Fine asphalt grain
  for (let i = 0; i < 6500; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = 22 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Realistic organic damp puddle patches (low roughness = glossy reflections!)
  for (let i = 0; i < 22; i++) {
    const px = rand() * w;
    const py = rand() * h;
    const rad = 28 + rand() * 75;
    const g = rctx.createRadialGradient(px, py, 4, px, py, rad);
    g.addColorStop(0, 'rgba(18, 18, 18, 0.85)');
    g.addColorStop(1, 'rgba(155, 155, 155, 0)');
    rctx.fillStyle = g;
    rctx.beginPath();
    rctx.arc(px, py, rad, 0, Math.PI * 2);
    rctx.fill();
  }

  // HK double yellow curb lines (both sides)
  ctx.fillStyle = '#d4a33d';
  ctx.fillRect(22, 0, 5, h);
  ctx.fillRect(32, 0, 5, h);
  ctx.fillRect(w - 27, 0, 5, h);
  ctx.fillRect(w - 37, 0, 5, h);

  // Center dashed white lane dividers
  ctx.fillStyle = 'rgba(232, 228, 218, 0.78)';
  for (let y = 18; y < h; y += 92) {
    ctx.fillRect(w / 2 - 4, y, 8, 46);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap };
}

/**
 * Granite waterfront promenade paving tiles texture
 */
export function createPromenadeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(419);

  ctx.fillStyle = '#2d323a';
  ctx.fillRect(0, 0, 512, 512);

  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const shade = 40 + Math.floor(rand() * 16);
      ctx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 7})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates an illuminated ground-floor Hong Kong street storefront vitrine texture
 * (warm interior display shelves, vertical steel glass mullions, awning shadow)
 */
export function createShopVitrineTexture(
  variant: 'warm' | 'luxury' | 'mtr'
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 256;
  const albedo = document.createElement('canvas');
  albedo.width = w;
  albedo.height = h;
  const ctx = albedo.getContext('2d')!;

  const em = document.createElement('canvas');
  em.width = w;
  em.height = h;
  const ectx = em.getContext('2d')!;

  // Base metallic storefront frame
  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // Top fascia signboard header bar
  ctx.fillStyle = variant === 'mtr' ? '#9e1b32' : variant === 'luxury' ? '#14171f' : '#1f1814';
  ctx.fillRect(0, 0, w, 58);

  // Illuminated shop display glass bays (3 bays across)
  const bayW = (w - 32) / 3;
  for (let i = 0; i < 3; i++) {
    const bx = 8 + i * (bayW + 8);
    const by = 66;
    const bh = h - 78;

    const grad = ctx.createLinearGradient(0, by, 0, by + bh);
    if (variant === 'warm') {
      grad.addColorStop(0, '#ffe3b3');
      grad.addColorStop(0.55, '#c98842');
      grad.addColorStop(1, '#3b2516');
    } else if (variant === 'luxury') {
      grad.addColorStop(0, '#f5efe6');
      grad.addColorStop(0.55, '#a8b4c2');
      grad.addColorStop(1, '#1e2530');
    } else {
      grad.addColorStop(0, '#f4f7fb');
      grad.addColorStop(0.5, '#9cb3c9');
      grad.addColorStop(1, '#1c2430');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(bx, by, bayW, bh);

    // Subtle interior counter / display shelving silhouettes inside window
    ctx.fillStyle = 'rgba(20, 16, 14, 0.35)';
    ctx.fillRect(bx + 12, by + bh * 0.58, bayW - 24, 7);
    ctx.fillRect(bx + 20, by + bh * 0.78, bayW - 40, bh * 0.22);

    // Emissive glow mask for display bay
    const egrad = ectx.createLinearGradient(0, by, 0, by + bh);
    egrad.addColorStop(0, variant === 'warm' ? '#ffd08a' : variant === 'luxury' ? '#efe8dc' : '#dceeff');
    egrad.addColorStop(0.75, variant === 'warm' ? '#a66829' : '#637180');
    egrad.addColorStop(1, '#121212');
    ectx.fillStyle = egrad;
    ectx.fillRect(bx + 3, by + 3, bayW - 6, bh - 6);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const emissiveMap = new THREE.CanvasTexture(em);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = 8;

  return { map, emissiveMap };
}

/**
 * Loads a photorealistic Hong Kong architectural facade image and automatically derives
 * a matched window-only luminance Emissive Map so buildings look real in daylight AND glow
 * warmly through real interior windows / shop vitrines at twilight & night!
 */
export function loadPhotoFacadeTextures(
  url: string,
  emissiveThreshold = 108,
  wrapVertical: THREE.Wrapping = THREE.RepeatWrapping,
  cropTopFrac = 0,
  cropBottomFrac = 0
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  // IMPORTANT: Keep fixed 1024x1024 power-of-two size from creation — NEVER resize canvas
  // after creating THREE.CanvasTexture, otherwise WebGL immutable texStorage rejects updates!
  const SIZE = 1024;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = SIZE;
  albedoCanvas.height = SIZE;
  const actx = albedoCanvas.getContext('2d')!;
  actx.fillStyle = '#384352';
  actx.fillRect(0, 0, SIZE, SIZE);

  const emCanvas = document.createElement('canvas');
  emCanvas.width = SIZE;
  emCanvas.height = SIZE;
  const ectx = emCanvas.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, SIZE, SIZE);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = wrapVertical;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = wrapVertical;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = 8;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const sy = Math.floor(img.height * cropTopFrac);
    const sh = Math.max(1, Math.floor(img.height * (1 - cropTopFrac - cropBottomFrac)));

    actx.clearRect(0, 0, SIZE, SIZE);
    actx.drawImage(img, 0, sy, img.width, sh, 0, 0, SIZE, SIZE);

    // Derive matched Emissive Map from warm lit interior windows & shop vitrines
    const src = actx.getImageData(0, 0, SIZE, SIZE);
    const dst = ectx.createImageData(SIZE, SIZE);
    const sd = src.data;
    const dd = dst.data;
    for (let i = 0; i < sd.length; i += 4) {
      const r = sd[i];
      const g = sd[i + 1];
      const b = sd[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum > emissiveThreshold) {
        const f = Math.min(1.0, (lum - emissiveThreshold) / (255 - emissiveThreshold));
        const powF = Math.pow(f, 0.95) * 1.25;
        dd[i] = Math.min(255, Math.round(r * powF));
        dd[i + 1] = Math.min(255, Math.round(g * powF));
        dd[i + 2] = Math.min(255, Math.round(b * powF));
        dd[i + 3] = 255;
      } else {
        dd[i] = 0;
        dd[i + 1] = 0;
        dd[i + 2] = 0;
        dd[i + 3] = 255;
      }
    }
    ectx.putImageData(dst, 0, 0);

    map.needsUpdate = true;
    emissiveMap.needsUpdate = true;
  };
  img.src = url;

  return { map, emissiveMap };
}

/**
 * Loads photorealistic Hong Kong asphalt and cleanly composites HK road lane markings
 * (double yellow curb lines + center dashed line — fixed 1024x1024 WebGL-safe canvas!)
 */
export function loadPhotoRoadTexture(url: string, withMarkings = true): THREE.CanvasTexture {
  const SIZE = 1024;
  const c = document.createElement('canvas');
  c.width = SIZE;
  c.height = SIZE;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#363b44';
  ctx.fillRect(0, 0, SIZE, SIZE);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(img, 0, 0, SIZE, SIZE);
    // Gently lift asphalt midtones so wet road texture stays clearly legible in evening canyons
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, 0, SIZE, SIZE);

    if (withMarkings) {
      // Authentic HK double yellow curb lines on both edges
      ctx.fillStyle = 'rgba(232, 182, 68, 0.92)';
      ctx.fillRect(34, 0, 11, SIZE);
      ctx.fillRect(54, 0, 11, SIZE);
      ctx.fillRect(SIZE - 45, 0, 11, SIZE);
      ctx.fillRect(SIZE - 65, 0, 11, SIZE);

      // Clean white center dashed lane divider
      ctx.fillStyle = 'rgba(238, 234, 224, 0.86)';
      for (let y = 36; y < SIZE; y += 184) {
        ctx.fillRect(SIZE / 2 - 8, y, 16, 92);
      }
    }
    tex.needsUpdate = true;
  };
  img.src = url;
  return tex;
}

/**
 * Loads a photorealistic seamless ground paving texture (e.g., HK granite sidewalk blocks)
 */
export function loadPhotoPavingTexture(url: string): THREE.Texture {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates an authentic Hong Kong Bus Stop Illuminated Route Panel Texture
 */
export function createHKBusStopTexture(stopNameZh: string, stopNameEn: string, routes: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0e2c24';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#f5b82e';
  ctx.fillRect(0, 0, 512, 62);

  ctx.fillStyle = '#0d1a16';
  ctx.font = '700 32px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`巴士站 · ${stopNameZh}`, 22, 32);

  ctx.fillStyle = '#e8f5ee';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(stopNameEn.toUpperCase(), 22, 98);

  ctx.fillStyle = '#ffd166';
  ctx.font = '700 44px sans-serif';
  ctx.fillText(routes, 22, 168);

  ctx.fillStyle = 'rgba(232, 245, 238, 0.72)';
  ctx.font = '500 18px "Noto Sans TC", sans-serif';
  ctx.fillText('城巴 CITYBUS  ·  九巴 KMB  ·  過海隧道線', 22, 224);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


