/** Run in a loaded main-city page. Only the starting positions use debug
 * placement; summon, boarding and exit go through the ordinary input handlers. */
export async function checkBoarding() {
  const p = window.__ZHUCHENG_PLAYER__, v = window.__ZHUCHENG_VEHICLE__;
  const t = window.__ZHUCHENG_TERRAIN__;
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const state = () => p.getState();
  const check = (ok, label) => {
    if (!ok) throw new Error(`${label}: ${JSON.stringify(state())}`);
  };
  async function until(predicate, label) {
    for (let i = 0; i < 400; i++) {
      await frame();
      if (predicate(state())) return;
    }
    check(false, label);
  }
  function press(key) {
    for (const type of ['keydown','keyup']) window.dispatchEvent(new KeyboardEvent(type,
      {code:`Key${key}`,key:key.toLowerCase(),bubbles:true}));
  }
  const results = [];
  async function roundTrip(place) {
    press('B');
    await until(s => s.nearbyPrompt?.kind === 'vehicle' && s.vehicleDistance <= 5, `${place} summon`);
    const distance = state().vehicleDistance;
    press('F');
    await until(s => s.controlMode === 'vehicle', `${place} board`);
    press('F');
    await until(s => s.controlMode === 'foot' && s.grounded && !s.inWater, `${place} exit`);
    results.push({place,distance});
  }
  function start() {
    p.teleportFoot(-348,t.getHeight(-348,514)+.18,514,1.65);
  }
  p.setSimulatedInput(null);
  start();
  await until(s => s.grounded && Math.abs(s.x+348)<.1,'Heping start');
  await roundTrip('Heping');
  const x = -945.16, z = 521;
  p.teleportFoot(x,t.getHeight(x,z)-4.38,z,0);
  v.teleport(x,z,0);
  await until(s => s.grounded && s.vehicleDistance<.2 && v.getState().y-s.y>3,'separate decks');
  check(state().nearbyPrompt?.kind !== 'vehicle','wrong deck prompt');
  press('F');
  await frame();
  check(state().controlMode==='foot','boarded across deck');
  await roundTrip('east bank');
  start();
  await until(s => s.grounded && s.vehicleDistance>500,'distant car');
  document.querySelector('#pl-btn-mode').click();
  check(state().controlMode==='foot','instant remote boarding');
  await until(s => s.controlMode==='vehicle','quick boarding');
  check(Math.hypot(v.getState().x+348,v.getState().z-514)<=5,'remote quick boarding');
  press('F');
  await until(s => s.controlMode==='foot' && s.grounded,'quick exit');
  return results;
}
