'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const assets = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const memory = new Map();
const indexedDB = {open(){
  const request = {};
  setTimeout(() => {
    request.result = {close(){}, transaction(){
      const transaction = {objectStore(){return {
        get(key){
          const read = {};
          setTimeout(() => { read.result = memory.get(key); read.onsuccess(); }, 0);
          return read;
        },
        put(value,key){setTimeout(() => { memory.set(key,value); transaction.oncomplete(); }, 0);}
      };}};
      return transaction;
    }};
    request.onsuccess();
  }, 0);
  return request;
}};
const window = {indexedDB};
const document = {createElement(){return {content:{textContent:''},set innerHTML(value){this.content.textContent=value.replace(/<[^>]+>/g,'');}};}};
const saved = new Map();
function start(){
  const ctx = vm.createContext({
    window, indexedDB, document, setTimeout, console,
    localStorage:{getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)},
    fetch:async name=>({ok:true,json:async()=>name==='lexical-pt.json'?{schema_version:1,source:'OpenWordnet-PT 1.0.0',groups:[['paz','quietacao'],['quietacao','sossego'],['alegria','jubilo']]}:JSON.parse(fs.readFileSync(path.join(assets,name),'utf8'))})
  });
  for (const file of ['semantic-engine.js','story-engine.js','scripture-index.js','bible-graph-engine.js','bible-context.js','repertoire-store.js','context-ranker.js','lexical-pt.js','offline-api.js']){
    vm.runInContext(fs.readFileSync(path.join(assets,file),'utf8'),ctx,{filename:file});
  }
  return vm.runInContext('OfflineAPI', ctx);
}

(async ()=>{
  const api=start();
  await api.request('/api/import',{data:[{name:'Coletânea 2018',songs:[
    {title:'001 - Canto da manhã',content:'Paz e alegria neste dia.'},
    {title:'002 - Canto da tarde',content:'Serenidade e alegria neste dia.'},
    {title:'003 - Canto da noite',content:'Paz com júbilo e felicidade.'},
    {title:'004 - Paz anunciada',content:'Dia de alegria e esperança.'},
    {title:'005 - Canto de esperança',content:'Ansiedade e alegria neste dia de esperança. Quietação.'},
    {title:'006 - Canto de viagem',content:'Rapaz toma o caminho com alegria.'},
    {title:'007 - Canto ao longe',content:'Paz, alegria e gratidão a Deus.'}
  ]}]});
  const filter=(term,options={})=>({term,...options});
  const search=(term_filters,query='',options={})=>api.request('/api/search',{query,term_filters,...options});
  const numbers=result=>Array.from(result.results,hit=>hit.number);
  const peace=filter('páz',{field:'lyrics'});
  const joy=filter('alegria',{field:'lyrics'});
  assert.deepEqual(numbers(await search([peace,joy])),['001','007']);
  assert.deepEqual(numbers(await search([{...peace,synonyms:true},joy])),['001','002','007']);
  assert.deepEqual(numbers(await search([peace,{...joy,synonyms:true}])),['001','003','007']);
  assert.deepEqual(numbers(await search([peace,filter('gratidão',{kind:'exclude'})])),['001','003']);
  assert.deepEqual(numbers(await search([filter('paz',{field:'title'})])),['004']);
  assert.deepEqual(numbers(await search([filter('gratidão a Deus')])),['007']);
  assert.deepEqual(numbers(await search([peace,filter('júbilo',{kind:'prefer'})])),['003','001','007']);
  assert.deepEqual(numbers(await search([filter('paz',{kind:'exclude',synonyms:true,field:'lyrics'})])),['004','005','006']);
  assert.deepEqual(numbers(await search([joy],'Hino 3')),[]);
  assert.deepEqual(numbers(await search([{...joy,synonyms:true}],'Hino 3')),['003']);
  assert.deepEqual(numbers(await search([filter('paz',{kind:'exclude'})],'',{page:2})),[]);
  const first=await search([filter('alegria')]);
  const second=await search([filter('alegria')],'',{page:2,parsed_query:true});
  assert.equal(first.total,6);
  assert.equal(second.page,2);
  assert.equal(second.total,6);
  assert.deepEqual(numbers(second),['007']);
  assert.ok(first.results.every(hit=>hit.match_type==='filtro'));
  const evidenceResult=await search([{...peace,synonyms:true},joy,filter('ansiedade',{kind:'exclude'})]);
  const evidenceHit=evidenceResult.results.find(hit=>hit.number==='002');
  assert.equal(evidenceHit.filter_evidence.length,2);
  assert.equal(evidenceHit.filter_evidence[0].term,'paz');
  assert.equal(evidenceHit.filter_evidence[0].matches[0].word,'serenidade');
  assert.equal(evidenceHit.filter_evidence[0].matches[0].via_synonym,true);
  assert.deepEqual(Array.from(evidenceHit.filter_evidence[0].matches[0].fields),['lyrics']);
  const detail=await api.request('/api/hymns/'+evidenceHit.id,{term_filters:[{...peace,synonyms:true},joy]});
  assert.deepEqual(Array.from(detail.filter_highlights.lyrics,([a,b])=>detail.lyrics.slice(a,b)),['Serenidade','alegria']);
  assert.equal(detail.filter_highlights.title.length,0);
  const plain=await api.request('/api/hymns/'+evidenceHit.id);
  assert.equal(plain.filter_highlights.lyrics.length,0);
  const titleHit=(await search([filter('paz',{field:'title'})])).results[0];
  const titleDetail=await api.request('/api/hymns/'+titleHit.id,{term_filters:[filter('paz',{field:'title'})]});
  assert.deepEqual(Array.from(titleDetail.filter_highlights.title,([a,b])=>titleDetail.title.slice(a,b)),['Paz']);
  assert.equal(titleDetail.filter_highlights.lyrics.length,0);
  const savePair=pair=>api.request('/api/dictionary/synonyms/save',{pair});
  await savePair(['paz','esperança']);
  assert.deepEqual(numbers(await search([peace])),['001','003','007']);
  const expanded=await search([{...peace,synonyms:true}]);
  assert.equal(expanded.total,6);
  assert.deepEqual(numbers(expanded),['001','002','003','004','005']);
  assert.deepEqual(numbers(await search([{...peace,synonyms:true}],'',{page:2})),['007']);
  assert.ok(api.filterSynonyms('esperança').includes('paz'));
  await savePair(['esperança','caminho']);
  assert.ok(!api.filterSynonyms('paz').includes('caminho'));
  await savePair(['ESPERANÇA','PÁZ']);
  assert.equal((await api.request('/api/dictionary/synonyms')).pairs.length,2);
  await assert.rejects(savePair(['paz','PÁZ']),/diferentes/);
  const backup=JSON.parse(JSON.stringify(await api.request('/api/dictionary/export')));
  assert.equal(backup.synonyms.length,2);
  const restarted=start();
  await restarted.request('/api/status');
  assert.ok(restarted.filterSynonyms('paz').includes('esperanca'));
  await api.request('/api/dictionary/synonyms/save',{pair:['paz','esperança'],remove:true});
  assert.ok(!api.filterSynonyms('paz').includes('esperanca'));
  await api.request('/api/dictionary/restore',backup);
  assert.ok(api.filterSynonyms('paz').includes('esperanca'));
  await api.request('/api/dictionary/synonyms/save',{pair:['paz','esperança'],remove:true});
  assert.ok(api.filterSynonyms('paz',{lexical:true}).includes('quietacao'));
  assert.ok(!api.filterSynonyms('paz',{lexical:true}).includes('sossego'));
  assert.ok(!api.filterSynonyms('paz').includes('quietacao'));
  assert.equal((await api.request('/api/status')).lexical_ready,true);
  assert.deepEqual(numbers(await search([{...peace,synonyms:true,lexical:true}])),['001','002','003','005','007']);
  assert.deepEqual(numbers(await search([{...peace,synonyms:false,lexical:true}])),['001','003','007']);
  // Testa o parser usado nos três campos fixos e a composição com o motor real.
  const appSource=fs.readFileSync(path.join(assets,'app.js'),'utf8');
  const parserSource=appSource.slice(appSource.indexOf('function splitFilterTerms('),appSource.indexOf('const LiveSearch='));
  const parse=vm.runInNewContext(parserSource+'\nsplitFilterTerms');
  const split=value=>Array.from(parse(value,api.normalize));
  assert.deepEqual(split(' paz, , alegria, PÁZ, vida eterna, '),['paz','alegria','vida eterna']);
  const groups=(value,kind,synonyms=false)=>split(value).map(term=>({term,kind,synonyms,field:'lyrics'}));
  assert.deepEqual(numbers(await search([...groups('paz, alegria','require'),...groups('gratidão','exclude')])),['001']);
  assert.deepEqual(numbers(await search([...groups('paz','require',true),...groups('alegria','require'),...groups('gratidão','exclude')])),['001','002']);
  assert.deepEqual(numbers(await search([...groups('paz','require'),...groups('júbilo','prefer')])),['003','001','007']);
  // O 13º filtro deve ser aplicado (antes era descartado pelo limite de 12).
  assert.equal((await search([...Array.from({length:12},()=>filter('alegria')),filter('alegria',{kind:'exclude'})])).total,0);
  const markup=fs.readFileSync(path.join(assets,'index.html'),'utf8');
  assert.equal((markup.match(/class="term-filter-row grouped-term-filter"/g)||[]).length,3);
  assert.ok(!/id="term-filters-panel"[^>]*\bopen\b/.test(markup));
  assert.ok(!markup.includes('id="term-filter-add"'));
  console.log('Filtros ao vivo: termo exato, sinônimos independentes, escopo, exclusão, preferência, número e paginação aprovados.');
})().catch(error=>{console.error(error);process.exitCode=1;});
