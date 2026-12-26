import * as THREE from 'three';

/** Create a crisp canvas-textured 3D signboard mesh for modular landmarks */
export function createSignboard(
  title: string,
  subtitle: string,
  width: number,
  height: number,
  bgHex = '#1b4f8c',
  textHex = '#ffffff',
  accentHex = '#f5c25b',
): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.max(160, Math.round((height / width) * 1024));
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Clean border accent
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titleFontSize = Math.round(canvas.height * (subtitle ? 0.36 : 0.48));
  ctx.font = `800 ${titleFontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  ctx.fillText(title, canvas.width / 2, subtitle ? canvas.height * 0.42 : canvas.height * 0.52, canvas.width - 70);

  if (subtitle) {
    ctx.fillStyle = accentHex;
    const subSize = Math.round(canvas.height * 0.19);
    ctx.font = `600 ${subSize}px "Segoe UI", "Microsoft YaHei", sans-serif`;
    ctx.fillText(subtitle, canvas.width / 2, canvas.height * 0.74, canvas.width - 70);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.45,
    metalness: 0.08,
    emissive: new THREE.Color(bgHex),
    emissiveMap: tex,
    emissiveIntensity: 0.18,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bgHex).multiplyScalar(0.7),
    roughness: 0.6,
  });

  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.45),
    [sideMat, sideMat, sideMat, sideMat, frontMat, frontMat],
  );
  mesh.castShadow = true;
  mesh.userData.signFrontMat = frontMat;
  return mesh;
}

/** Create a clean stylized multi-story architectural facade material with individual window lights */
export function createLandmarkFacadeMaterial(
  wallHex: string,
  windowHex: string,
  rows: number,
  cols: number,
): THREE.MeshStandardMaterial {
  const albedo = document.createElement('canvas');
  albedo.width = 512;
  albedo.height = 512;
  const ctx = albedo.getContext('2d')!;

  const em = document.createElement('canvas');
  em.width = 512;
  em.height = 512;
  const ectx = em.getContext('2d')!;

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 512, 512);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 512, 512);

  const rH = 512 / rows;
  const cW = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * rH;
    // Crisp floor slab band
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.fillRect(0, y + rH - 5, 512, 5);

    for (let c = 0; c < cols; c++) {
      const x = c * cW;
      const padX = Math.max(8, cW * 0.16);
      const padY = Math.max(7, rH * 0.18);
      const wx = x + padX;
      const wy = y + padY;
      const ww = cW - padX * 2;
      const wh = rH - padY * 2;

      ctx.fillStyle = windowHex;
      ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(wx, wy, ww, wh * 0.3);

      const lit = ((r * 29 + c * 17) ^ (r * c * 7)) % 11;
      if (lit < 5) {
        ectx.fillStyle = lit < 2 ? '#ffe3a8' : '#fff1cc';
        ectx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      }
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(em);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return new THREE.MeshStandardMaterial({
    map,
    emissive: new THREE.Color(0xffe0a0),
    emissiveMap,
    emissiveIntensity: 0.0,
    roughness: 0.72,
    metalness: 0.06,
  });
}
