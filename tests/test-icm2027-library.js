'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assets=path.join(__dirname,'../app/src/main/assets'),mem=new Map();
const indexedDB={open(){const req={};queueMicrotask(()=>{req.result={close(){},transaction(){const tx={objectStore(){return {get(key){const r={};queueMicrotask(()=>{r.result=structuredClone(mem.get(key));r.onsuccess?.();});return r;},put(value,key){mem.set(key,structuredClone(value));queueMicrotask(()=>tx.oncomplete?.());}};}};return tx;}};req.onsuccess();});return req;}};
const fixture2027={name:'Coletânea ICM 2027',songs:Array.from({length:130},(_,i)=>({number:String(i+1),title:'Fixture de ensaio '+i,content:'Texto fictício de ensaio para validação de biblioteca e índice local, identificação individual '+i+'.',categories:['Louvor']}))};
const fixture2018={name:'Coletânea 2018',songs:[{title:'001 - Ensaio antigo',content:'Texto sintético de um registro de outra edição para validar a preservação das coleções.'}]};
function api(){
  const ctx=vm.createContext({window:{indexedDB},indexedDB,console,setTimeout,clearTimeout,queueMicrotask,localStorage:{getItem:()=>null,setItem(){}},document:{createElement(){return {content:{textContent:''},set innerHTML(v){this.content.textContent=String(v).replace(/<[^>]+>/g,'');}};}},fetch:async url=>url.startsWith('https://')?{ok:true,json:async()=>[fixture2018]}:{ok:fs.existsSync(path.join(assets,url)),json:async()=>JSON.parse(fs.readFileSync(path.join(assets,url),'utf8'))}});
  for(const p of ['semantic-engine.js','story-engine.js','scripture-index.js','bible-graph-engine.js','bible-context.js','bridge-engine.js','repertoire-store.js','context-ranker.js','lexical-pt.js','offline-api.js'])vm.runInContext(fs.readFileSync(path.join(assets,p),'utf8'),ctx,{filename:p});
  return vm.runInContext('OfflineAPI',ctx);
}
const only2027={collections:{icm2027:true,principal:false,avulsos:false,cia:false,pessoal:false},officialCategories:null,vectorMode:'off'};
(async()=>{
  let a=api();let r=await a.request('/api/import-remote');assert.equal(r.collections.icm2027,0,'A fonte antiga não deve aparentar incluir 2027');
  await assert.rejects(a.request('/api/import',{data:fixture2018,expected_collection:'icm2027'}),/não contém/);
  await Promise.all([a.request('/api/import',{data:fixture2027,expected_collection:'icm2027'}),a.request('/api/import-remote')]);
  let status=await a.request('/api/status');assert.equal(status.collections.icm2027,130);assert.equal(status.collections.principal,1);
  let hit=await a.request('/api/search',{query:'001',settings:only2027});assert.equal(hit.total,1);assert.equal(hit.eligible_icm2027,130);
  assert.equal((await a.request('/api/import-remote')).collections.icm2027,130,'Atualizar 2018 não deve apagar a edição 2027');
  a=api();status=await a.request('/api/status');assert.equal(status.collections.icm2027,130,'Persistência após recarregar');
  // Simulate an old cache with stale collection IDs but valid 2027 reference names.
  let cache=mem.get('hymns');for(const song of cache.hymns)if(song.collectionRefs.some(ref=>ref.id==='icm2027')){song.collections=['pessoal'];song.collectionRefs.forEach(ref=>{if(ref.id==='icm2027')ref.id='pessoal';});}mem.set('hymns',cache);
  a=api();status=await a.request('/api/status');assert.equal(status.collections.icm2027,130,'Reparo de origem no cache legado');
  // Simulate a partial old cache where only 2018 survived. The checkpoint restores 2027.
  cache=mem.get('hymns');cache.hymns=cache.hymns.filter(x=>x.collectionRefs.some(ref=>ref.id==='principal'));mem.set('hymns',cache);
  a=api();status=await a.request('/api/status');assert.equal(status.collections.icm2027,130,'Recuperação local independente');assert.equal(status.collections.principal,1);
  hit=await a.request('/api/search',{query:'001',settings:only2027});assert.equal(hit.total,1);assert.equal(hit.eligible_icm2027,130);
  console.log('ICM 2027: fonte antiga distinguida, importação dedicada, concorrência, persistência, migração e recuperação aprovadas.');
})().catch(e=>{console.error(e);process.exitCode=1;});
