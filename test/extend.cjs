const assert=require('node:assert/strict');
require('../tools/t.cjs').run(async T=>{
 const p=T.p;
 await T.open('p1015');
 const a=await T.st(), centre=await T.px(.5,.5);
 await T.tool('Étendre IA');
 await p.click('.phead [aria-label="Annuler"]');
 assert.deepEqual(await T.st(),a);
 await T.tool('Étendre IA');
 await p.click('.panel button:text("Largeur")');
 await p.click('.panel button:text("Prévisualiser")');
 await p.waitForFunction(()=>__art.ed.doc.layers.length===2,null,{timeout:120000});
 await T.shot('extended');await T.ok();
 const b=await T.st();
 assert.equal(b.h,a.h);assert.equal(b.w,1984);assert.equal(b.layers[1].bmp,a.layers[0].bmp);
 assert.equal(b.hi,1);
 const bord=await T.px(.05,.4),apres=await T.px(.5,.5);
 console.log('bord',bord,centre,apres);
 assert.ok(bord[3]>245 && bord[0]<254);
 await p.click('.top [aria-label="Annuler l’action"]');assert.equal((await T.st()).w,a.w);
 await p.click('.top [aria-label="Rétablir"]');assert.equal((await T.st()).w,b.w);
},{t:30000})
