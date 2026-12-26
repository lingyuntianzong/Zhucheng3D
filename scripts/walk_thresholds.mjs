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

export async function walkAll(doors = window.__ZHUCHENG_PLAYER__.getPortals()) {
  const results = [];
  for (const door of doors) {
    try { results.push(await walkThreshold(door)); }
    catch (error) { results.push({id: door.id, error: String(error)}); }
  }
  return results;
}
