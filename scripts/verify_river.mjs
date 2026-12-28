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
const out='artifacts/river';mkdirSync(out,{recursive:true});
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
  await send('Emulation.setDeviceMetricsOverride',{width:1152,height:648,deviceScaleFactor:1,mobile:false});

  const test=readFileSync('src/main.ts','utf8').replaceAll("'./","'/src/").replace('    requestAnimationFrame(animate);','    if(!window.manual) requestAnimationFrame(animate);').replace('    renderer.render(scene, camCtrl.camera);','    if(window.manual) return; renderer.render(scene, camCtrl.camera);').replace('  function animate(now:', '  window.tick=()=>animate(lastTime+window.increment); function animate(now:');
  writeFileSync(out+'/test.ts',test);
  writeFileSync(out+'/test.html',readFileSync('index.html','utf8').replace('/src/main.ts','/artifacts/river/test.ts'));
  for(const mode of ['walk_fp','follow']){
    await send('Page.navigate',{url:origin+'/artifacts/river/test.html?street=renmin&stop=liqun&clean&view='+mode});
    await delay(700);
    await until(()=>evaluate('!!window.tick'),'app');
    await delay(1700);
    const report=await evaluate(`(async()=>{
      window.manual=true;window.increment=${mode==='follow'?20:40};await new Promise(r=>requestAnimationFrame(r));
      const next=()=>window.tick(), results=[];
      for(const task of (window.increment===40?['river','axis','steps']:['north','south'])){
        try {results.push([task,await (await import('/scripts/check_north.mjs')).checkNorth(next,task)])}
        catch(e){results.push([task,String(e)])}
      }
      return results;
    })()`);
    console.log(JSON.stringify(report));
    if(report.some(([,r])=>typeof r==='string'))process.exitCode=1;
  }
  assert.deepEqual(errors,[]);
} finally {
  ws?.close();if(chrome.exitCode===null)chrome.kill();await exit;
  rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
