const assert=require('node:assert/strict'), W=process.argv[2], PH=n=>__dirname+'/../static/samples/'+n+'.jpg';
require('../tools/t.cjs').run(async T=>{
 const {p}=T, cree=async n=>{await p.click('.nav .plus');await p.click('.dlg .act:has(b:text-is("'+n+'"))');await p.waitForTimeout(380)};
 const clic=n=>p.getByRole('button',{name:n,exact:true}).last().click(),remplis=(n,v)=>p.getByLabel(n,{exact:true}).last().fill(v);
 const dl=async(fn,nom)=>{const [d]=await Promise.all([p.waitForEvent('download',{timeout:140000}),fn()]);await d.saveAs(__dirname+'/out/'+nom+'.zip')};
 if(W==='texte'){
 await cree('Atelier de texte');await remplis('Sujet','Café Lune');await remplis('Détail ou avantage','Grains du Pérou');await clic('Proposer des textes');
 const s=new Set();
 for(let i=0;i<11;i++){await p.selectOption('select[aria-label="Type de texte"]',String(i));const a=await p.locator('.propositions textarea').evaluateAll(l=>l.map(t=>t.value));assert(a.length>=3&&new Set(a).size===a.length);s.add(a[0]);}
 assert.equal(s.size,11);await p.locator('.propositions .pill:has-text("Créer")').first().click();await p.waitForSelector('#editor:not([hidden])');assert.equal((await T.st()).layers[0].text,'CAFÉ\nLUNE');
 }
 if(W==='campagne'){
 await cree('Campagne');for(const [n,v] of [['Marque','Café Lune'],['Offre','Le mélange du mois'],['Bouton','Découvrir']])await remplis(n,v);
 await T.pick('.dlg .pill:has-text("Ajouter une photo")',PH(0));await p.selectOption('select[aria-label="Langue"]','1');await p.selectOption('select[aria-label="Compositions"]','2');await clic('Garder ce modèle');await p.selectOption('select[aria-label="Compositions"]','1');await remplis('Bouton','Rien');await clic('Café Lune');assert.equal(await p.inputValue('select[aria-label="Compositions"]'),'2');assert.equal(await p.inputValue('input[aria-label="Bouton"]'),'Découvrir');
 await clic('Composer');await p.waitForSelector('.campagnes button:nth-child(12)',{timeout:100000});await dl(()=>clic('Tout en ZIP'),'campagne');await p.locator('.campagnes button').last().click();await p.waitForSelector('#editor:not([hidden])');const t=(await T.st()).layers.map(l=>l.text).filter(Boolean);console.log(t);assert(t.some(s=>/month/i.test(s)));
 }
 // suites
 const films={'reel':['Reel express','Accroche',8,9/16,2],'film':['Mini-film','Titre',7,2.35,5],'pub':['Spot publicitaire','Marque',5,.8,5]};
 if(films[W]){
 const [nom,champ,n,r,titres]=films[W];
 await cree('Modèle');await p.locator('.modm .act').filter({hasText:nom}).click();await remplis(champ,'Essai cinéma');
 await T.pick('.dlg footer .solid:has-text("Choisir les médias")',[PH(1),PH(3),PH(0)]);
 await p.waitForFunction(()=>window.__mtg?.p.musique,null,{timeout:75000});await p.waitForTimeout(800);
 const q=await p.evaluate(()=>__mtg.p);assert.equal(q.clips.length,n);assert.equal(q.ratio,r);assert.equal(q.elems.length,titres);assert.equal(q.elems[0].txt,'Essai cinéma');
 const v=await p.evaluate(async()=>{
 const b=await __mtg.exporte(structuredClone(__mtg.p),__mtg.medias,{f:'webm',court:240,fps:12,q:1},()=>{},()=>false);
 const v=document.createElement('video');v.muted=true;v.src=URL.createObjectURL(b);await new Promise((ok,ko)=>{v.onloadeddata=ok;v.onerror=ko});return [v.videoWidth,v.videoHeight,b.size];});
 console.log(nom,v);assert(Math.abs(v[0]/v[1]-r)<.04&&v[2]>50000);
 }
 if(W==='camera'||W==='clip'){
 await T.act('Montage',W==='clip'?__dirname+'/out/src-a.webm':PH(1));await p.waitForSelector('.mclip');await p.waitForTimeout(700);await p.locator('.mclip').first().click();
 const image=t=>p.evaluate(async t=>{await __mtg.L.va(t);await new Promise(r=>setTimeout(r,350));const c=document.querySelector('.mcv');const a=document.createElement('canvas');a.width=a.height=40;const x=a.getContext('2d');x.drawImage(c,0,0,40,40);return Array.from(x.getImageData(0,0,40,40).data).filter((_,i)=>i%4!==3)},t);
 const somme=a=>a.reduce((x,y)=>x+y,0);
 await p.click('[data-o=camera]');await clic('Vers la droite');await p.waitForTimeout(400);const a=await image(.1),b=await image(2.7);if(W==='camera')assert(a.some((v,i)=>Math.abs(v-b[i])>10));
 await p.click('[data-o=lumiere]');const curseur=p.locator('.mzone [aria-label="Exposition"]');for(let i=0;i<5;i++)await curseur.press('PageUp');await p.waitForTimeout(400);const c=await image(.1);console.log(somme(a),somme(c));assert(somme(c)>somme(a));
 await p.click('[data-o=filtre]');await p.click('.mzone .card[aria-label="Cuivre"]');await p.waitForTimeout(400);assert.notDeepEqual(await image(.1),c);assert.equal(await p.locator('.mzone .card').count(),16);
 if(W==='clip'){const size=await p.evaluate(async()=>(await __mtg.exporte(structuredClone(__mtg.p),__mtg.medias,{f:'webm',court:240,fps:12,q:1},()=>{},()=>false)).size);assert(size>10000);}
 
 }
 if(W==='ressources'){
 await p.click('[data-go=decouvrir]');await clic('Événements');assert.equal(await p.locator('.tpls figure:visible').count(),8);await clic('Vidéo');assert.equal(await p.locator('.tpls figure:visible').count(),4);await clic('Tous');
 await p.click('.nav .plus');await p.click('.crp .act:has(b:text-is("Toile vierge"))');await p.waitForSelector('.fmtg .fmtb');assert.equal(await p.locator('.fmtg .fmtb:visible').count()>=18,true);await p.reload();await p.waitForSelector('.nav .plus');
 const n=await p.evaluate(async()=>{for(const t of __art.TEMPLATES.slice()){const d=await __art.buildTemplate(t);if(!d.layers.length||!__art.renderDoc(d,.2).width)throw Error(t.n)}return __art.TEMPLATES.length});assert.equal(n,32);
 await p.click('[data-go=accueil]');await T.open('p1015');
 for(const [id,noms] of [['bg',['Marées','Damier ondulé','Vinyle','Éclipse']],['frame',['Viseur','Perles','Piste','Rubans']],['texture',['Lin','Reflets d’eau','Stries','Orbites']]]){
 await p.evaluate(id=>__art.openTool(id),id);await p.waitForTimeout(400);
 if(id==='bg')await p.locator('.seg button:has-text("Motif")').last().click();
 for(const nom of noms){await p.locator('.card[aria-label="'+nom+'"]').last().click();await p.waitForTimeout(180);}
 await T.ok();console.log(id,'ok');
 }
 await T.tool('Stickers');await p.fill('.dlg .search','badge');await p.waitForSelector('.gitem[aria-label="Fleur lilas"]');for(const b of (await import('../tools/badges.mjs')).badges())assert(await p.locator('.gitem[aria-label="'+b.l+'"]').count());await p.click('.gitem[aria-label="Fleur lilas"]');await p.waitForTimeout(600);assert((await T.st()).layers.length>=3);
 }
 if(W==='photo'||W==='serie'){
 await cree('Recettes');
 if(W==='photo'){await remplis('Instruction photo','noir et blanc puis recadre en carré puis ajoute un cadre');await clic('Préparer les étapes');assert.equal(await p.locator('.etapes li').count(),3);}
 else await p.locator('.recn:has-text("Amélioration IA")').click();
 await dl(()=>T.pick('.recd footer .solid',[PH(0),PH(2)]),W);
 }
 assert(!T.errs.some(e=>/^(PAGE|error)/.test(e)),T.errs.join(' '));console.log('OK',W);
},{t:15000});
