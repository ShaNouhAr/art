const assert=require('node:assert/strict'),fs=require('node:fs');
require('../tools/t.cjs').run(async T=>{
 const p=T.p;await T.open('p1015');
 await p.click('.top .cta');
 await p.click('.dlg button:text("JPEG")');
 await p.fill('.exportLimit input','100');
 await p.waitForFunction(()=>document.querySelector('.dlg .meta').textContent.includes('Ko'));
 console.log(await p.locator('.dlg .meta').innerText());
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('.dlg button:text("Enregistrer")')]);
 const b=fs.readFileSync(await dl.path());assert.ok(b.length<=100000 && b.length>50000);assert.equal(b.readUInt16BE(0),0xffd8);console.log(b.length);
})
