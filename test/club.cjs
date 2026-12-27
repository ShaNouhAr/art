const {chromium}=require('../tools/node_modules/playwright-core'),assert=require('node:assert/strict');
const url=process.argv[2],cookies=JSON.parse(process.env.ART_FIXTURES);
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const errs=[];let last;
 const client=async(i,hash='')=>{
  const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const cookie=cookies[i];await c.addCookies([{name:cookie.Name,value:cookie.Value,url}]);
  const p=await c.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>errs.push(e.message));
  p.on('response',r=>{if(r.status()>=400&&r.url().includes('/auth/club'))console.log('HTTP',r.status(),r.url())});
  await p.goto(url+'/'+hash);
  if(!hash){await p.click('.nav .plus');await p.click('.act:has(b:text-is("Club Art"))')}
  await p.waitForSelector('.clubTabs');
  const go=async n=>{last=p;await p.getByRole('button',{name:n,exact:true}).last().click()};
  const fill=(n,v)=>p.getByLabel(n,{exact:true}).last().fill(v);
  const api=()=>p.evaluate(()=>fetch('/auth/club/').then(r=>r.json()));
  const profil=async nom=>{await go('Profil');await fill('Pseudo',nom);await go('Enregistrer mon profil');await p.waitForSelector('.clubZone h3')};
  const pub=async (k,n,start='Publier')=>{
   await p.waitForFunction(()=>!document.querySelector('.dlg.sort'));await go(start);await p.selectOption('.dlg:not(.sort) [aria-label=Contenu]',k);await fill('Hashtags','#plage #test');
   if(['image','sticker'].includes(k)){
    const [f]=await Promise.all([p.waitForEvent('filechooser'),go('Choisir une image')]);await f.setFiles(__dirname+'/../static/samples/1.jpg');await p.waitForSelector('.dlg canvas:visible');
   }else await p.waitForSelector('.dlg:not(.sort) select[aria-label=Source]');
   await fill('Titre',n);await go('Publier');await p.waitForSelector('.clubTitre b:text-is("'+n+'")');
  };
  const grp=async(k,n)=>{await go('Groupes');await p.selectOption('[aria-label="Type de groupe"]',k);await fill('Nom du groupe',n);await go('Créer le groupe');await p.waitForSelector('.clubZone h3:text-is("'+n+'")')};
  return {p,go,fill,api,profil,pub,grp};
 };
 try{
 const A=await client(0),B=await client(1);
 await A.profil('Alice');await B.profil('Bob');await A.pub('image','Plage');
 await B.go('Actualiser');await B.go('Découvrir');await B.fill('Rechercher une création ou un pseudo','alic');await B.go('Alice');await B.go('Suivre');await B.p.waitForSelector('.clubZone button:text-is("Ne plus suivre")');
 await B.go('Fil');await B.p.click('.clubTitre');await B.go('#plage');await B.go('Suivre');await B.p.waitForSelector('.clubZone button:text-is("Ne plus suivre")');await B.go('Tendances');await B.go('#test · 1');
 await B.fill('Rechercher une création ou un pseudo','plage');assert.equal(await B.p.locator('.clubTitre').count(),1);
 console.log('profils, fil, recherches et tendances OK');
 await A.grp('equipe','Atelier');await A.go('Actualiser');await A.go('Ajouter à l’équipe');await A.p.waitForSelector('.clubZone button:text-is("Retirer de l’équipe")');await A.pub('image','Secret','Partager ici');
 assert(Object.values((await B.api()).billets).some(b=>b.Titre==='Secret'));
 await A.go('Retour');
 await A.p.evaluate(()=>localStorage.recettes=JSON.stringify([{nom:'Partagée',L:[{id:'nb',o:{}}]}]));
 await A.pub('recette','Partagée','Partager ici');
 await B.go('Actualiser');await B.go('Groupes');await B.go('Équipe · Atelier ✓');await B.p.click('.clubTitre:has-text("Partagée")');
 await B.go('Coéditer');await A.go('Coéditer');await A.go('Ajouter');await B.p.waitForSelector('.fnode:nth-of-type(2)');
 assert.equal(await B.p.locator('.fnode').count(),2);await B.go('Ajouter');await A.p.waitForFunction(()=>document.querySelectorAll('.fnode').length===3);
 await Promise.all([A.p.keyboard.press('Escape'),B.p.keyboard.press('Escape')]);console.log('Coédition bidirectionnelle OK');
 await A.go('Retour');await A.go('Retirer de l’équipe');await A.p.waitForSelector('.clubZone button:text-is("Ajouter à l’équipe")');assert(!Object.values((await B.api()).billets).some(b=>b.Titre==='Secret'));
 await A.grp('espace','Océan');await B.go('Actualiser');await B.go('Groupes');await B.go('Espace · Océan');await B.go('Rejoindre');await B.p.waitForSelector('.clubZone button:text-is("Quitter")');
 await A.grp('concours','Été');await B.go('Actualiser');await B.go('Groupes');await B.go('Concours · Été');await B.go('Rejoindre');await B.pub('image','Vacances','Participer');
 await A.go('Actualiser');await A.p.click('.clubTitre');await A.go('Voter');await A.p.waitForSelector('.clubZone button:text-is("Retirer mon vote")');await A.go('Attribuer le prix');await A.go('Décerner le trophée');await A.p.waitForSelector('.clubPost :text("Lauréat")');
 console.log('équipe privée, espace, concours, votes et prix OK');
 await A.p.evaluate(async()=>{
  localStorage.recettes=JSON.stringify([{nom:'Noir',L:[{id:'nb',o:{}}]}]);
  const r=indexedDB.open('art-replay',1);r.onupgradeneeded=()=>r.result.createObjectStore('replays',{keyPath:'id'});
  await new Promise(ok=>r.onsuccess=ok);const tx=r.result.transaction('replays','readwrite');tx.objectStore('replays').put({id:'r',n:'Mon cadre',steps:[{k:'frame',n:'Cadre',v:{id:'plain',c:'#ff0000',s:.08}}]});await new Promise(ok=>tx.oncomplete=ok);
 });
 await A.pub('recette','Noir');const data=await A.api(),id=Object.keys(data.billets).find(k=>data.billets[k].Titre==='Noir');
 const L=await client(1,'#club='+id);await L.go('Importer la recette');await L.fill('Commentaire','Merci');await L.go('Commenter');await L.p.waitForSelector('.clubCom');
 assert.equal(await L.p.evaluate(()=>JSON.parse(localStorage.recettes)[0].L[0].id),'nb');
 await A.go('Actualiser');await A.go('Activité');await A.p.locator('.clubZone button:has-text("Merci")').click();await A.go('Répondre');await A.fill('Commentaire','Avec plaisir');await A.go('Commenter');await A.p.waitForSelector('.clubCom:has-text("Avec plaisir")');
 await A.pub('replay','Cadre rouge');await B.go('Actualiser');await B.go('Découvrir');await B.p.click('.clubTitre:has-text("Cadre rouge")');await B.go('Importer le Replay');await B.p.waitForSelector('.toast:has-text("Disponible dans Replay")');
 await A.pub('sticker','Soleil');await B.go('Actualiser');await B.go('Bibliothèque');await B.p.click('.clubTitre:has-text("Soleil")');await B.go('Garder le sticker');await B.go('Remixer');await B.p.waitForSelector('#editor:not([hidden])');
 await B.p.evaluate(()=>__art.openTool('replay'));await B.p.click('.card[aria-label="Cadre rouge"]');await B.p.waitForTimeout(650);await B.p.click('.phead .ok');await B.p.waitForTimeout(1500);assert.equal(await B.p.evaluate(()=>__art.ed.doc.frame.id),'plain');
 console.log('recette, lien, commentaires, alertes, sticker, remix et Replay OK');
 await B.p.evaluate(()=>{__art.openTool('stickers')});
 await B.go('Ressources du Club');await B.fill('Rechercher une création ou un pseudo','Plage');
 await B.p.click('.clubTitre:has-text("Plage")');await B.go('Ajouter au projet');await B.p.waitForFunction(()=>__art.ed.doc.layers.length===2);await B.p.waitForTimeout(1700);
 await B.p.reload();await B.p.click('.nav .plus');await B.p.click('.act:has(b:text-is("Club Art"))');await B.go('Coffre');await B.go('Sauvegarder');await B.go('Envoyer la sauvegarde');
 await B.p.waitForFunction(async()=> (await (await fetch('/auth/club/coffre?etat')).json()).taille>0);
 const C=await client(1);await C.go('Coffre');await C.go('Synchroniser');await C.go('Fusionner et envoyer');await C.p.waitForFunction(()=>document.querySelectorAll('.proj').length>0);
 await C.p.waitForSelector('.dlg.club[open]:not(.sort)');await C.p.waitForTimeout(600);await C.p.keyboard.press('Escape');
 await C.p.locator('.proj .pth').first().click();await C.p.waitForSelector('#editor:not([hidden])');
 const restored=await C.p.evaluate(()=>[__art.ed.doc.layers.length,__art.ed.doc.frame.id,__art.ed.doc.layers.every(l=>__art.bitmaps.has(l.bmp))]);
 assert.deepEqual(restored,[2,'plain',true]);
 await C.p.reload();await C.p.click('.nav .plus');await C.p.click('.act:has(b:text-is("Club Art"))');await C.go('Publier');await C.go('Utiliser ce projet');await C.p.waitForSelector('dialog[aria-label=Publier] canvas');await C.fill('Titre','Copie projet');await C.go('Publier');await C.p.waitForSelector('.clubTitre:has-text("Copie projet")');
 await A.go('Découvrir');await A.p.waitForTimeout(400);await A.p.screenshot({path:__dirname+'/out/club.png'});
 assert.equal(await A.p.evaluate(async()=> (await (await fetch('/auth/club/coffre?etat')).json()).taille),0);
 // Accueil : fil du Club, cloche, « Refaire » un Replay sur sa photo ; Découvrir : créateurs ; Profil.
 const q=B.p;last=q;await q.goto(url+'/');await q.waitForSelector('.fil .post');await q.waitForTimeout(500);await q.screenshot({path:__dirname+'/out/8-accueil.png'});assert(await q.isVisible('.cloche'));
 const [ch]=await Promise.all([q.waitForEvent('filechooser'),q.click('.post:has-text("Cadre rouge") .pill:text-is("Refaire")')]);await ch.setFiles(__dirname+'/../static/samples/1.jpg');await q.waitForSelector('.phead h2:text-is("Replay")');await q.waitForSelector('.pill:has-text("Garder ce Replay")');await q.waitForTimeout(900);await q.screenshot({path:__dirname+'/out/8-refaire.png'});await q.click('.phead .txt');await q.waitForTimeout(400);await q.click('.top .txt');await q.waitForSelector('#home:not([hidden])');
 await q.click('[data-go=decouvrir]');await q.click('[data-p=createurs]');await q.locator('.gen').first().click();await q.waitForSelector('.clubZone h3');await q.keyboard.press('Escape');await q.waitForTimeout(300);
 await q.click('[data-go=profil]');await q.waitForSelector('.ligne[aria-label="Club Art"]');await q.screenshot({path:__dirname+'/out/8-profil.png'});await q.click('.profil .pill:text-is("Voir")');await q.waitForSelector('.clubZone h3');await q.keyboard.press('Escape');await q.waitForTimeout(300);await q.click('.cloche');await q.waitForSelector('.clubTabs [aria-pressed=true]:text-is("Activité")');
 console.log('accueil, Refaire, créateurs, profil et cloche OK');
 console.log('sauvegarde, synchronisation entre appareils, isolation OK');assert.deepEqual(errs,[]);
 }catch(e){if(last){console.log((await last.locator('dialog[open]').allTextContents()).join(' ').slice(-420));await last.screenshot({path:'/tmp/art5.okzT/erreur.png'})}console.log(errs);throw e}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
