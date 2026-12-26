/** Browser regression. An exterior starting pose per case, then ordinary input only. */
export async function walkThreshold(door, returnTrip = true) {
  const p = window.__ZHUCHENG_PLAYER__;
  const next = () => new Promise(resolve => requestAnimationFrame(resolve));
  const {x, y, z, yaw, id} = door;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const depth = s => (x - s.x) * sin + (z - s.z) * cos;
  const start = door.approach ?? 1.85;
  p.setSimulatedInput(null);
  p.setPerspective('first');
  p.teleportFoot(x + sin * start, y + .04, z + cos * start, yaw);
  p.setLookAngles(yaw, -.04);
  for (let i = 0; i < 12; i++) await next();
  // Exterior may be several steps below the interior datum. At 90+ FPS
  // twelve frames can end before gravity settles us on the pavement.
  for (let i = 0; i < 180 && !p.getState().grounded; i++) await next();
  let s = p.getState();
  if (depth(s) >= 0 || s.activeInteriorId || !s.grounded) throw new Error(`${id}: invalid start at ${depth(s)} / ${s.y}`);
  const result = {id, start: depth(s), inside: 0, end: 0, maxStep: 0, maxRise: 0, frames: 0};
  async function walk(to, back) {
    p.setLookAngles(yaw + (back ? Math.PI : 0), -.035);
    p.setSimulatedInput({forward: true, sprint: false});
    let stuck = 0, best = depth(s);
    while (back ? depth(s) > to : depth(s) < to) {
      await next();
      const last = s;
      s = p.getState();
      result.frames++;
      result.maxStep = Math.max(result.maxStep, Math.hypot(s.x - last.x, s.z - last.z));
      result.maxRise = Math.max(result.maxRise, Math.abs(s.y - last.y));
      if ((depth(s) - best) * (back ? -1 : 1) > .02) { best = depth(s); stuck = 0; }
      if (++stuck > 45 || result.frames > 1600 || result.maxStep > .42 || result.maxRise > .58 || s.inWater) {
        throw new Error(`${id}: ${back ? 'exit' : 'entry'} interrupted at depth ${depth(s).toFixed(3)} / ${s.y.toFixed(3)}; Δxz=${result.maxStep}, Δy=${result.maxRise}`);
      }
    }
    p.setSimulatedInput(null);
    for (let i = 0; i < 8; i++) await next();
    for (let i = 0; i < 90 && p.getState().speedMs > .01; i++) await next();
    s = p.getState();
  }
  try {
    await walk(3.1, false);
    result.inside = depth(s);
    if ((!door.shop && s.activeInteriorId !== id) || !s.grounded) throw new Error(`${id}: wrong room or floor at ${result.inside}`);
    if (returnTrip) {
      await walk(-1.2, true);
      result.end = depth(s);
      if (s.activeInteriorId || !s.grounded) throw new Error(`${id}: failed to reach pavement`);
    }
    return result;
  } finally {
    p.setSimulatedInput(null);
  }
}

export async function walkAll(doors = window.__ZHUCHENG_PLAYER__.getPortals(), results = []) {
  for (const door of doors) {
    try { results.push(await walkThreshold(door)); }
    catch (error) { results.push({id: door.id, error: String(error)}); }
  }
  return results;
}

// Pass the exported block data (compiled or served by Vite) rather than a second
// list of shop coordinates. Tests start just outside, including stepped entries.
export function streetDoors({ east, square, westGate, market }) {
  return [...east, ...square, ...westGate, ...market].flatMap(b => b.shops.map(([name, , kind], j) => {
    const x = b.east - (b.east - b.west) * (j + .5) / b.shops.length;
    const y = window.__ZHUCHENG_TERRAIN__.getHeight(x, b.front) + .18 + .14 * (b.steps ?? 0);
    return { id: kind === 'cafe' ? 'heping_cafe' : `${name}@${x.toFixed(2)}`,
      x, y, z: b.front, yaw: b.south ? Math.PI : 0, shop: kind !== 'cafe' };
  }));
}
