import { LightingPreset, WorldManifest } from '../types/world';

export class Minimap {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly manifest: WorldManifest;
  private fullCityMode = false;

  constructor(canvas: HTMLCanvasElement, manifest: WorldManifest) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.manifest = manifest;
  }

  toggleZoom(): boolean {
    this.fullCityMode = !this.fullCityMode;
    return this.fullCityMode;
  }

  render(
    carX: number,
    carZ: number,
    carYaw: number,
    preset: LightingPreset,
    parkedVehicle?: { x: number; z: number } | null,
  ): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const isNight = preset === 'night';

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isNight ? '#101d32' : '#eef4ec';
    ctx.fillRect(0, 0, w, h);

    // Coordinate projection to minimap pixels
    let centerX = carX;
    let centerZ = carZ;
    let span = 2100; // Local zoom: ~2.1km window around car

    if (this.fullCityMode) {
      const b = this.manifest.boundsLocal;
      centerX = (b.minX + b.maxX) * 0.5;
      centerZ = (b.minZ + b.maxZ) * 0.5;
      span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 1.06;
    }

    const scale = w / span;
    const toPx = (x: number, z: number): [number, number] => [
      w * 0.5 + (x - centerX) * scale,
      h * 0.5 + (z - centerZ) * scale,
    ];

    // Water polygons (Fengxiang Lake, Weihe, etc.)
    ctx.fillStyle = isNight ? '#1b4770' : '#6cc2e2';
    for (const poly of this.manifest.minimap.waterPolys) {
      if (poly.length < 3) continue;
      ctx.beginPath();
      const [x0, y0] = toPx(poly[0][0], poly[0][1]);
      ctx.moveTo(x0, y0);
      for (let i = 1; i < poly.length; i++) {
        const [px, py] = toPx(poly[i][0], poly[i][1]);
        ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Rivers (Weihe, Fuqi River)
    ctx.strokeStyle = isNight ? '#215482' : '#5ab6da';
    ctx.lineCap = 'round';
    for (const rv of this.manifest.minimap.rivers) {
      if (rv.pts.length < 2) continue;
      ctx.lineWidth = Math.max(1.5, rv.width * scale * 0.85);
      ctx.beginPath();
      const [x0, y0] = toPx(rv.pts[0][0], rv.pts[0][1]);
      ctx.moveTo(x0, y0);
      for (let i = 1; i < rv.pts.length; i++) {
        const [px, py] = toPx(rv.pts[i][0], rv.pts[i][1]);
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Roads
    for (const r of this.manifest.minimap.roads) {
      if (r.pts.length < 2) continue;
      if (r.tier === 'arterial') {
        ctx.strokeStyle = isNight ? '#e8b959' : '#d98a36';
        ctx.lineWidth = this.fullCityMode ? 1.8 : 2.8;
      } else if (r.tier === 'secondary') {
        ctx.strokeStyle = isNight ? '#87a5c8' : '#7b8b9c';
        ctx.lineWidth = this.fullCityMode ? 1.2 : 2.0;
      } else {
        ctx.strokeStyle = isNight ? 'rgba(135,165,200,0.45)' : 'rgba(120,136,152,0.55)';
        ctx.lineWidth = this.fullCityMode ? 0.7 : 1.2;
      }
      ctx.beginPath();
      const [x0, y0] = toPx(r.pts[0][0], r.pts[0][1]);
      ctx.moveTo(x0, y0);
      for (let i = 1; i < r.pts.length; i++) {
        const [px, py] = toPx(r.pts[i][0], r.pts[i][1]);
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Anchor landmarks
    ctx.font = '700 10px "Microsoft YaHei", sans-serif';
    for (const a of this.manifest.anchors) {
      const [ax, ay] = toPx(a.x, a.z);
      if (ax < -12 || ax > w + 12 || ay < -12 || ay > h + 12) continue;
      ctx.fillStyle = a.primary ? '#e85d44' : '#27a88b';
      ctx.beginPath();
      ctx.arc(ax, ay, a.primary ? 4.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.fillStyle = isNight ? '#eef6ff' : '#1b2c3d';
      ctx.fillText(a.name.slice(0, 6), ax + 6, ay + 3);
    }

    // Optional parked supercar marker when player is exploring on foot
    if (parkedVehicle) {
      const [vx, vy] = toPx(parkedVehicle.x, parkedVehicle.z);
      if (vx >= -10 && vx <= w + 10 && vy >= -10 && vy <= h + 10) {
        ctx.fillStyle = '#e53935';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(vx, vy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Player / vehicle directional chevron (forward = (-sin(yaw), -cos(yaw)) in (x, z))
    const [cx, cy] = toPx(carX, carZ);
    ctx.save();
    ctx.translate(cx, cy);
    // Canvas +Y is South (+Z), -Y is North (-Z); yaw=0 points North (0, -1), +yaw rotates CCW
    ctx.rotate(-carYaw);
    ctx.fillStyle = parkedVehicle ? '#1db98a' : '#1b78d4';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.8, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.8, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // North compass badge
    ctx.fillStyle = isNight ? 'rgba(255,255,255,0.75)' : 'rgba(22,38,54,0.72)';
    ctx.font = '800 11px "Segoe UI", sans-serif';
    ctx.fillText('N', w - 16, 15);
  }
}
