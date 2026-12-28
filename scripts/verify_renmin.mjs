// Run after starting Vite. Uses one Chrome process and one tab, no writes to dist/.
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,existsSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
const origin=`http://127.0.0.1:${Number(process.argv[2]||5173)}`;
const bin=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>existsSync(p));
assert(bin,'Set CHROME_PATH to Chrome or Edge');
const out='artifacts/dji04';mkdirSync(out,{recursive:true});
const dir=mkdtempSync(join(tmpdir(),'renmin-'));
const chrome=spawn(bin,['--headless=new','--no-first-run','--no-default-browser-check','--remote-debugging-port=0',`--user-data-dir=${dir}`,'about:blank'],{stdio:'ignore'});
const exit=once(chrome,'exit');
async function until(check,label){
  for(let i=0;i<160;i++){if(await check())return;await delay(120)}
  throw new Error('Timed out: '+label);
}
let ws;
try {
  const file=join(dir,'DevToolsActivePort');
  await until(()=>existsSync(file),'CDP');
  const port=Number(readFileSync(file,'utf8').split('\n')[0]);
  const target=(await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t=>t.type==='page');
  ws=new WebSocket(target.webSocketDebuggerUrl); await once(ws,'open');
  let seq=0;const pending=new Map(),errors=[];
  ws.onmessage=e=>{
    const m=JSON.parse(e.data);
    if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
    if(pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}
  };
  async function send(method,params={}){
    const id=++seq;
    const msg=await new Promise(resolve=>{pending.set(id,resolve);ws.send(JSON.stringify({method,params,id}))});
    if(msg.error)throw new Error(msg.error.message);return msg.result;
  }
  async function evaluate(expression){
    const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
  }
  async function shot(name){
    const r=await send('Page.captureScreenshot',{format:'png'});
    writeFileSync(`${out}/${name}.png`,Buffer.from(r.data,'base64'));
  }
  await send('Runtime.enable');await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:810,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:origin+'/renmin.html?clean'});
  await until(()=>evaluate(`!!document.getElementById('clock')?.textContent`),'street');
  for(const t of [1,10,16,24,29,34,46,52,59]){
    await evaluate(`(()=>{const s=document.querySelector('#track');s.value=${t};s.dispatchEvent(new Event('input'))})()`);
    await until(()=>evaluate(`document.querySelector('#clock').textContent.startsWith('00:${t.toFixed(1).padStart(4,'0')}')`),'seek '+t);
    await shot('view'+t);
  }
  for(const name of ['dusk','night','sunny','air']){
    await evaluate(`document.getElementById('${name==='air'?'air':'hour'}').click()`);
    await delay(250); await shot(name);
  }
  console.log('preview',await evaluate(`document.querySelector('#stats').textContent`));
  await evaluate(`document.querySelector('#enter').click()`);
  const state=`window.__ZHUCHENG_PLAYER__?.getState()`;
  await until(()=>evaluate(`${state}?.controlMode==='foot'`),'main project foot mode');
  await delay(1100);
  const initial=await evaluate(state);
  console.log('main entry',initial.x,initial.y,initial.z,initial.perspective);
  assert.equal(initial.perspective,'first');assert(Math.abs(initial.x+66)<.3);
  assert.equal(await evaluate(`window.__ZHUCHENG_WORLD__?.countByName('renmin_east_dji04')`),1);
  await shot('main');
  await evaluate(`window.__ZHUCHENG_PLAYER__.setSimulatedInput({forward:true,sprint:true})`);
  await until(()=>evaluate(`${state}.x < -91`),'walk west from gate');
  await evaluate(`window.__ZHUCHENG_PLAYER__.setSimulatedInput({forward:false})`);
  const walked=await evaluate(state);
  console.log('after entrance',walked.x,walked.y,walked.z,walked.locomotion);
  await shot('walk');
  await evaluate(`window.__ZHUCHENG_PLAYER__.setSimulatedInput({forward:true,sprint:true})`);
  await until(()=>evaluate(`${state}.x < -150`),'walk shade without teleport');
  await evaluate(`window.__ZHUCHENG_PLAYER__.setSimulatedInput({forward:false})`);
  await shot('main-shade');
  console.log('walked to X',await evaluate(`${state}.x`));
  await send('Page.navigate',{url:origin+'/?street=renmin&anchor=city_hall&view=follow'});
  const car='window.__ZHUCHENG_VEHICLE__';
  await until(()=>evaluate(`${state}?.controlMode==='vehicle' && !!${car}`),'driving mode');
  assert.equal(await evaluate(`window.__ZHUCHENG_WORLD__?.countByName('renmin_east_dji04')`),1);
  await evaluate(`${car}.setCruiseSpeedKmh(38)`);
  await until(()=>evaluate(`${car}.getState().x < -121`),'drive west');
  console.log('car',await evaluate(`${car}.getState()`));
  await shot('main-driving');
  await send('Page.navigate',{url:origin+'/?anchor=city_hall&view=follow'});
  await until(()=>evaluate(`!location.search.includes('street=') && Math.abs((${car}?.getState().x??0)+135)<1`),'default city hall spawn');
  await delay(800);
  assert.equal(await evaluate(`window.__ZHUCHENG_WORLD__?.countByName('renmin_east_dji04')`),1);
  await shot('main-default');
  // A busy startup can deliver a timestamp older than bootstrap's clock.
  // Reproduce on the actual first render rather than waiting for the camera
  // to settle, which previously hid a flight hundreds of metres off the deck.
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => {
      const camera=window.__ZHUCHENG_CAMERA__, car=window.__ZHUCHENG_VEHICLE__;
      if(!camera || !car) return request(cb);
      window.requestAnimationFrame=request;
      const stamp=performance.now()-700;
      return request(()=>{
        cb(stamp);
        const [x,y,z]=camera.getPose().pos, c=car.getState();
        window.firstBridgeFrame={distance:Math.hypot(x-c.x,z-c.z),lift:y-c.y,wet:c.inWater};
      });
    };
  `});
  await send('Page.navigate',{url:origin+'/?street=renmin&stop=bridge&view=follow'});
  await until(()=>evaluate('!!window.firstBridgeFrame'),'first bridge frame');
  const {distance,lift,wet}=await evaluate('window.firstBridgeFrame');
  console.log('bridge first frame',distance,lift,wet);
  assert(!wet && distance>=7 && distance<=13 && lift>=1 && lift<=7,'follow camera left the vehicle');
  await shot('bridge-driving');
  assert.deepEqual(errors,[]);console.log('Route, walking, driving, default city_hall renmin mount and runtime exceptions: OK');
} finally {
  ws?.close();if(chrome.exitCode===null)chrome.kill();await exit;
  rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
