// Banc de test : lance l'application dans Chromium et expose des aides.
const {chromium}=require('playwright-core'),path=require('path'),fs=require('fs');const R=path.resolve(__dirname,'..');
exports.run=async(fn,o={})=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist',...(o.args||[])]});
 const c=await b.newContext({viewport:o.desk?{width:1280,height:800}:{width:390,height:844},deviceScaleFactor:o.desk?1:2,hasTouch:!o.desk,isMobile:!o.desk,colorScheme:o.dark?'dark':'light',serviceWorkers:o.sw?'allow':'block',acceptDownloads:true});const p=await c.newPage(),errs=[];p.setDefaultTimeout(o.t||15000);
 p.on('pageerror',e=>errs.push('PAGE '+e.message.slice(0,300)));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|GL Driver|XNNPACK|swiftshader|Feedback manager|W0000|I0000|INFO:|OpenGL error checking/i.test(m.text()))errs.push(m.type()+' '+m.text().slice(0,300))});p.on('requestfailed',r=>r.url().startsWith('blob:')||errs.push('REQ '+r.url()+' '+r.failure()?.errorText));
 await p.goto(o.url||'http://127.0.0.1:'+(o.port||process.env.PORT||4173)+'/');const T={p,c,b,errs,ph:n=>path.join(R,'test/photos',n+'.jpg'),
  shot:n=>p.screenshot({path:path.join(R,'test/out',n+'.png')}),
  pick:async(sel,files)=>{const [f]=await Promise.all([p.waitForEvent('filechooser'),typeof sel==='string'?p.click(sel):sel()]);await f.setFiles(files)},
  open:async n=>{await T.pick('.drop',T.ph(n));await p.waitForSelector('#editor:not([hidden])');await p.waitForTimeout(500)},
  // Cherche l'outil dans la barre, sinon dans le tiroir « Outils ».
  tool:async l=>{const f=(r,n=l)=>p.locator(r+' .round',{has:p.locator('.lb',{hasText:new RegExp('^'+n+'$')})}).first(),D='.dock>.rail';let e=f(D);
   if(l==='Retouche'||!await e.count()&&/^(Boutons|Cheveux)$/.test(l)){await f(D,'Retouche').click();await p.waitForTimeout(150);e=f(D,l==='Retouche'?'Visage':l)}
   if(!await e.count()){await p.click('[data-id="@outils"]');await p.waitForTimeout(250);e=f('.sheet')}await e.click();await p.waitForTimeout(400)},
  // Ouvre une création : depuis l'accueil si elle y est, sinon par l'écran Créer et sa recherche.
  act:async(n,files)=>{n={'Montage modèle':'Modèle'}[n]||n;let q=n==='Montage'?'.drop2':`.hero .act:has(b:text-is("${n}"))`;if(!await p.locator(q).count()){await p.click('.nav .plus');q=`.crp .act:has(b:text-is("${n}"))`;if(!await p.locator(q).count())await p.fill('.crp .search',n)}return files?T.pick(q,files):p.click(q)},
  // Quitte l'éditeur en gardant le projet.
  sort:async()=>{await p.click('.top .txt');await p.waitForTimeout(250);const g=p.locator('.dlg .pill:has-text("Garder dans Drive")');if(await g.count())await g.click()},
  ok:async()=>{if(await p.locator('#editor.tooling').count())await p.click('.phead .ok');await p.waitForTimeout(400)},
  st:()=>p.evaluate(()=>{const{ed}=__art;return{w:ed.doc.w,h:ed.doc.h,sel:ed.sel,hi:ed.hi,layers:ed.doc.layers.map(l=>({...l})),tool:!!ed.tool}}),
  // Moyenne d'une zone de l'image finale (fractions)
  px:(x,y,w=.04)=>p.evaluate(([x,y,w])=>{const d=__art.ed.doc,c=__art.renderDoc(d,Math.min(1,400/Math.max(d.w,d.h)),{full:'proxy'}),n=Math.max(1,Math.round(w*c.width)),i=c.getContext('2d').getImageData(Math.round(x*c.width-n/2),Math.round(y*c.height-n/2),n,n).data;const s=[0,0,0,0];for(let k=0;k<i.length;k++)s[k%4]+=i[k];return s.map(v=>Math.round(v/(i.length/4)))},[x,y,w])};
 try{await fn(T)}catch(e){process.exitCode=1;console.log('ECHEC',e.message.slice(0,900));await T.shot('echec').catch(()=>{})}
 console.log(errs.length?'ERREURS\n'+[...new Set(errs)].join('\n'):'aucune erreur console');await b.close()};
