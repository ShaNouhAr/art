const {chromium}=require('../tools/node_modules/playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
 for(const android of [true,false]){
 const p=await b.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true,userAgent:android?'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36':'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'});
 const origin=process.env.ORIGIN||'http://127.0.0.1:4185';
 for(const route of process.env.ORIGIN?['/']:['/entree.html','/']){
 await p.goto(origin+route);
 const a=p.locator('a[href="/Art.apk"]');
 await a.waitFor({state:'attached'});
 assert.equal(await a.isVisible(),android);
 if(android){
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.screenshot({path:__dirname+'/out/android'+(route==='/'?'home':'login')+'.png'});
   const [download]=await Promise.all([p.waitForEvent('download'),a.click()]);
   assert.deepEqual(fs.readFileSync(await download.path()),fs.readFileSync(__dirname+'/../static/Art.apk'));
 }
 console.log(android?'Android':'iOS',route,'OK');
 }
 await p.close();
 }
 }finally{await b.close()}
})()
