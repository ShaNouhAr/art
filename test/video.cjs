const assert=require('node:assert/strict'),fs=require('node:fs');
require('../tools/t.cjs').run(async T=>{
 const p=T.p;
 await T.pick('.act:has-text("Vidéo")',process.env.CLIP||__dirname+'/out/anim.mp4');
 await p.waitForTimeout(1000);
 console.log(await p.locator('.clip .hint').innerText());
 await p.click('.clip button:text("Carré")');
 await p.click('.clip button:text("×2")');
 await p.click('.clip button:text("N&B")');
 await p.fill('.clip .search','Mon clip');
 await p.fill('.clip [aria-label="Début"]','0.25');
 if(!process.argv.includes('sound')) await p.check('.clip label:has-text("Couper") input');
 await T.pick('.clip button:has-text("Sous-titres")',{name:'test.srt',mimeType:'application/x-subrip',buffer:Buffer.from('1\n00:00:00,000 --> 00:00:02,000\nBonjour')});
 await p.waitForSelector('.clip button:has-text("Retirer les sous-titres (1)")');
 await p.click('.clip button:text("Compact")');
 await p.locator('.clip .dbody').evaluate(el=>el.scrollTop=0);
 await T.shot('clip');
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('.clip button:text("Exporter")')]);
 const path=__dirname+'/out/'+dl.suggestedFilename();await dl.saveAs(path);
 console.log(path,fs.statSync(path).size);
 assert.ok(fs.statSync(path).size>500);
 await p.click('.clip button:text("Extraire")');await p.waitForSelector('#editor:not([hidden])');
 const a=await T.st();assert.equal(a.w,a.h);
},{t:20000})
