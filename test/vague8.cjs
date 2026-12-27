// Ergonomie : node test/vague8.cjs <direct|quitte|navigue|effets|retouche|montage|modeles>
const assert=require('node:assert/strict'),fs=require('node:fs'),W=process.argv[2],S=__dirname+'/../static/samples/';
require('../tools/t.cjs').run(async T=>{const p=T.p,w=t=>p.waitForTimeout(t),D=id=>p.click(`.dock [data-id="${id}"]`),hi=()=>p.evaluate(()=>__art.ed.hi),sel=()=>p.evaluate(()=>{const e=__art.ed;return e.doc.layers.find(l=>l.id===e.sel)});
 const ouvre=async()=>{await T.pick('.drop',S+'1.jpg');await p.waitForSelector('#editor:not([hidden])');await w(500)};
 const texte=async t=>{await D('text');await w(400);await p.fill('.panel textarea',t);await p.click('.phead .ok');await w(700)};
 const glisse=async(q,k)=>{const b=await p.locator(q+' .dtrk').first().boundingBox();await p.mouse.move(b.x+b.width*.5,b.y+1);await p.mouse.down();for(let i=1;i<9;i++){await p.mouse.move(b.x+b.width*(.5+(k-.5)*i/8),b.y+1);await w(60)}await w(400);await p.mouse.up();await w(450)};
 const projets=()=>p.evaluate(()=>new Promise(k=>{const r=indexedDB.open('art');r.onsuccess=()=>{const q=r.result.transaction('projects').objectStore('projects').getAll();q.onsuccess=()=>{r.result.close();k(q.result.map(x=>({id:x.id,n:x.doc.layers.length,op:x.doc.layers.at(-1).op})))}}}));
 if(W==='direct'){
  await ouvre();await texte('Bonjour');assert(await p.isVisible('.inl .colors'),'couleur proposée d’office');const h0=await hi();
  await D('op');await glisse('.inl',.25);let l=await sel();assert(l.op<.35&&l.op>.15,'opacité '+l.op);assert.equal(await hi(),h0+1,'un geste, une étape');
  await p.click('.top [aria-label="Annuler l’action"]');await w(400);assert.equal((await sel()).op,1);assert.equal(await p.textContent('.inl .dval'),'100 %','le curseur suit');await p.click('.top [aria-label="Rétablir"]');await w(400);assert((await sel()).op<.35);
  await D('shadow');await w(400);assert((await sel()).shadow);const h1=await hi();await p.click('.top [aria-label="Annuler l’action"]');await w(500);assert(!(await sel()).shadow,'l’ombre ne revient pas seule');assert.equal(await hi(),h1-1);assert(!await p.isDisabled('.top [aria-label="Rétablir"]'));
  await D('highlight');await w(300);await p.locator('.inl .sw').nth(3).click();await w(400);assert((await sel()).box?.c);
  await p.click('.ctx .back');await w(300);assert(await p.isHidden('.inl'));assert.equal(await p.locator('.dock>.rail [data-id="@outils"]').count(),1);
  // Quitter vers un autre outil garde le réglage en cours.
  await p.evaluate(()=>{const e=__art.ed;e.sel=e.doc.layers.at(-1).id;e.listeners.forEach(f=>f('select'))});await w(400);await D('font');await w(500);assert(await p.isVisible('.phead'));await p.click('.phead .txt');await w(500);assert((await sel()).box?.c);await T.shot('8-direct');
 }
 if(W==='quitte'){
  await ouvre();await w(1500);assert.equal((await projets()).length,1);await p.click('.top .txt');await w(700);assert(await p.isVisible('#home'),'sans changement, on sort');const [a]=await projets();
  await p.locator('.projects .pth').first().click();await p.waitForSelector('#editor:not([hidden])');await w(400);await texte('Essai');await w(1300);assert.equal((await projets())[0].n,2);
  await p.click('.top .txt');await p.click('.dlg .pill:has-text("Ne pas garder")');await p.waitForSelector('#home:not([hidden])');await w(400);let L=await projets();assert.equal(L.length,1);assert.equal(L[0].id,a.id);assert.equal(L[0].n,1,'projet revenu comme avant');
  await p.locator('.projects .pth').first().click();await p.waitForSelector('#editor:not([hidden])');await w(400);assert((await T.px(.5,.5)).some(v=>v>5),'la photo est toujours là');await texte('Gardé');await p.click('.top .txt');await p.click('.dlg .pill:has-text("Garder dans Drive")');await p.waitForSelector('#home:not([hidden])');await w(400);assert.equal((await projets())[0].n,2);
  await ouvre();await texte('Jetable');await w(1300);assert.equal((await projets()).length,2);await p.click('.top .txt');await p.click('.dlg .pill:has-text("Ne pas garder")');await p.waitForSelector('#home:not([hidden])');await w(1300);L=await projets();assert.equal(L.length,1);assert.equal(L[0].id,a.id);
  await ouvre();const [d]=await Promise.all([p.waitForEvent('download'),p.click('[aria-label="Télécharger l’image"]')]);assert.match(d.suggestedFilename(),/\.jpg$/);assert(fs.statSync(await d.path()).size>20000);
 }
 if(W==='navigue'){
  for(const t of ['decouvrir','drive','profil','accueil']){await p.click(`[data-go=${t}]`);await w(250);assert.equal(await p.getAttribute(`[data-go=${t}]`,'aria-current'),'page')}
  await p.click('.htop [aria-label=Chercher]');await p.fill('.chr .search','logo');await w(300);assert(await p.isVisible('section.cr .act:has-text("Logo")'));await p.fill('.chr .search','fond vert');await w(200);assert(await p.isVisible('section.cr .act:has-text("Fond vert")'),'recherche à deux mots');await p.fill('.chr .search','zzzz');await w(200);assert(await p.isVisible('.chr .empty'));await p.fill('.chr .search','portra');await w(200);assert(await p.isVisible('.fxc[data-n=portra]'));await p.fill('.chr .search','');await w(200);assert(await p.isVisible('.tpls'));
  await p.click('[data-go=drive]');assert(await p.isVisible('section:not([hidden])>.empty'));await p.click('[data-p=coffre]');assert(await p.isVisible('.coffre'));await p.click('[data-p=tout]');
  await p.click('.nav .plus');await p.click('.crp .act:has(b:text-is("Toile vierge"))');await p.locator('.fmtg .fmtb').nth(1).click();await p.waitForSelector('#editor:not([hidden])');await w(400);assert.equal(await p.getAttribute('.dock>.rail .round >> nth=0','data-id'),'addphoto');await p.click('.top .txt');await w(600);
  await p.click('[data-go=profil]');await p.click('.ligne[aria-label="À propos"]');assert(await p.isVisible('dialog:has-text("MediaPipe")'));await T.shot('8-navigue');
 }
 if(W==='effets'){
  await ouvre();await D('fx');await w(600);const c=p.locator('.panel .card').nth(1);await c.click();await w(300);assert.equal(await p.locator('.panel .dial').count(),0);await c.click();await w(200);assert.equal(await p.locator('.panel .dial').count(),1);await c.click();await w(200);assert.equal(await p.locator('.panel .dial').count(),0);assert.equal(await p.evaluate(()=>__art.ed.doc.layers[0].efx.length),1);
  await p.click('.panel .cat:text-is("Filtres")');await w(600);const f=p.locator('.panel .card').nth(2);await f.click();await w(200);assert(await p.isHidden('.panel .dial'));await f.click();await w(200);assert(await p.isVisible('.panel .dial'));await p.click('.phead .txt');await w(400);assert(!await p.evaluate(()=>__art.ed.doc.layers[0].lut));
  await p.click('[data-id="@outils"]');await p.fill('.sheet .search','supprimer');await w(200);assert(await p.isVisible('.sheet .round:has-text("Effacer")'));
 }
 if(W==='retouche'){
  await T.pick('.drop',S+'0.jpg');await p.waitForSelector('#editor:not([hidden])');await w(500);await D('@retouche');await w(300);assert(await p.isVisible('.ctx .back'));await D('portrait:teeth');await p.waitForSelector('.panel .dial',{timeout:90000});assert.equal(await p.textContent('.panel .dname'),'Dents');await p.click('.phead .txt');await w(500);assert.equal(await p.locator('.dock [data-id=hair]').count(),1,'la barre Retouche reste');
  await D('portrait:auto');await p.waitForSelector('.panel .dial',{timeout:90000});await w(500);await p.click('.phead .ok');await w(900);assert.equal(await hi(),1);await p.click('.ctx .back');await w(200);assert.equal(await p.locator('.dock [data-id="@outils"]').count(),1);
 }
 if(W==='montage'){
  await T.act('Montage',['a','b'].map(n=>__dirname+`/out/src-${n}.webm`));await p.waitForFunction(()=>window.__mtg&&__mtg.p.clips.length>1&&document.querySelector('.mvide').hidden);await w(500);const R=n=>p.click(`.mpan .round:has(.lb:text-is("${n}"))`);
  for(const [n,o] of [['Recadrer','cadre'],['Ajuster','lumiere'],['Effets','effets']]){await R(n);await w(300);assert(await p.locator(`.mpan [data-o=${o}].on`).count(),n);await p.click('.mret');await w(200)}
  await R('Audio');assert.equal(await p.locator('.mpan .round').count(),4);await R('Musique');await w(200);assert(await p.isVisible('.mzone >> text=Choisir une musique'));await p.click('.mret');await T.pick('.mplus',__dirname+'/out/src-a.webm');await p.waitForFunction(()=>__mtg.p.clips.length===3);
 }
 if(W==='modeles'){
  await p.waitForTimeout(1500);await T.shot('8-modeles-accueil');await p.click('[data-go=decouvrir]');await p.locator('.voir .pill,.chr .pill').filter({hasText:'Modèles'}).first().click();await w(2500);await T.shot('8-modeles-decouvrir');
  await p.click('.tpl[aria-label="Modèle Avant et après"]');await p.waitForSelector('#editor:not([hidden])');await w(700);let e=await T.st();assert(e.layers.filter(l=>l.slot).every(l=>l.bmp),'photos d’exemple');await T.shot('8-modele-ouvert');
  const a=e.layers[0].bmp,q=await p.evaluate(()=>{const v=__art.ed.view,r=document.querySelector('.stage-cv').getBoundingClientRect();return[r.left+v.x+266*v.k,r.top+v.y+520*v.k]});await p.mouse.click(...q);await w(300);await T.pick('[data-id=replace]',T.ph('p64'));await w(900);e=await T.st();assert.notEqual(e.layers[0].bmp,a);await T.shot('8-modele-remplace');await T.sort();await p.waitForSelector('#home:not([hidden])');await w(900);
  await p.evaluate(()=>document.querySelector('.tpl[aria-label="Modèle Carrousel de 5 pages"]').click());await p.waitForFunction(()=>document.querySelectorAll('.dlg.pres .ppage').length>=5,null,{timeout:30000});await w(600);await T.shot('8-modele-carrousel');
 }
 console.log('VAGUE8 OK',W);
},{desk:process.argv.includes('desk')});
