const assert=require('node:assert/strict');
require('../tools/t.cjs').run(async T=>{
 const p=T.p;
 await T.open('p64');const a=await T.st();
 await T.tool('Séparer');
 await p.waitForSelector('.panel .seg',{timeout:120000});
 await p.click('.panel button:text("Fond")');await T.shot('fond');
 await p.click('.panel button:text("Sujet")');await T.ok();
 const b=await T.st();
 assert.equal(b.layers.length,2);
 assert.equal(b.sel,b.layers[1].id);
 assert.equal(b.layers[1].bmp,a.layers[0].bmp);
 assert.ok(b.layers[1].mask && b.layers[0].bmp!==a.layers[0].bmp);
 assert.ok(b.layers.every(l=>!l.hidden));
 await p.click('.top [aria-label="Annuler l’action"]');assert.deepEqual((await T.st()).layers,a.layers);
},{t:30000})
