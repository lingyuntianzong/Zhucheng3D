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
  ctx.fillText(title, canvas.width / 2, subtitle ? canvas.height * 0.42 : canvas.height * 0.52);

  if (subtitle) {
    ctx.fillStyle = accentHex;
    const subSize = Math.round(canvas.height * 0.19);
    ctx.font = `600 ${subSize}px "Segoe UI", "Microsoft YaHei", sans-serif`;
    ctx.fillText(subtitle, canvas.width / 2, canvas.height * 0.74);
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
