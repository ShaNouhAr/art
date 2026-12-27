const assert = require('node:assert/strict');
require('../tools/t.cjs').run(async T => {
  const {p} = T;
  if (process.argv.includes('texte')) {
    await T.open('p1015'); await T.tool('Texte');
    await p.fill('textarea[aria-label="Texte"]','Bienvenue à Paris.\n\nBonjour tout le monde.');
    await p.click('.pill:has-text("Traduire")');
    await p.click('.menu button:has-text("Français → anglais")');
    await p.waitForFunction(()=>/welcome/i.test(document.querySelector('textarea[aria-label="Texte"]').value),null,{timeout:90000});
    await T.ok();
    const l = (await T.st()).layers.at(-1);
    console.log(l.text); assert.match(l.text,/welcome.*\n\nhello/i);
    return;
  }
  const onglet = n => p.locator('.mpan .round').filter({hasText:n}).first().click();
  const ouvre = n => p.locator('.mzone .pill').filter({hasText:n}).first().click();
  const lance = async () => {
    const d = p.locator('.dlg[open]:not(.mtg):not(.sort)').last();
    await d.locator('footer .solid').click();
    await p.waitForFunction(()=>!document.querySelector('.dlg[open]:not(.mtg):not(.sort)') || document.querySelector('.dlg[open]:not(.mtg):not(.sort) footer .solid:enabled'),null,{timeout:150000});
    if (await d.count()) throw Error(await d.innerText());
  };
  await T.act('Montage',__dirname+'/../static/samples/1.jpg');
  await p.waitForFunction(()=>window.__mtg && __mtg.p.clips.length && document.querySelector('.mvide').hidden);
  await onglet('Audio'); await onglet('Voix off'); await ouvre('Voix de synthèse');
  await p.fill('[aria-label="Texte à lire"]','Bonjour tout le monde, bienvenue à Paris.');
  await p.selectOption('select[aria-label="Voix"]','pierre');
  await lance();
  assert.equal(await p.evaluate(()=>__mtg.p.voix.length),1);
  await p.click('.mpan [aria-label="Retour"]'); await onglet('Sous-titres'); await ouvre('Transcrire'); await lance();
  const ligne = ()=>p.evaluate(()=>__mtg.p.sous.L[0]);
  const fr = await ligne(); console.log(fr); assert.match(fr.txt,/bonjour/i);
  await p.evaluate(()=>__mtg.p.sous.dec=.2);
  await ouvre('Traduire'); await lance();
  const en = await ligne(); console.log(en);
  assert.match(en.txt,/hello|welcome/i); assert.equal(fr.b,en.b);
  await ouvre('Doublage français'); await p.selectOption('select[aria-label="Langue des sous-titres"]','en'); await lance();
  const v=await p.evaluate(()=>__mtg.p.voix.map(x=>[x.t,__mtg.medias.get(x.m).dur]));
  console.log(v); assert.equal(v[1][0],fr.a+.2); assert(v[1][1]>.2 && v[1][1]<=fr.b-fr.a+.01);
  await T.shot('3-doublage');
  const pic = await p.evaluate(async()=>{
    const projet = structuredClone(__mtg.p);
    projet.voix.shift();
    const blob = await __mtg.exporte(projet,__mtg.medias,{f:'webm',court:360,fps:15,q:2},()=>{},()=>false);
    const son = await new OfflineAudioContext(1,1,16000).decodeAudioData(await blob.arrayBuffer());
    return son.getChannelData(0).reduce((a,v)=>Math.max(a,Math.abs(v)),0);
  });
  console.log('Pic du doublage exporté',pic); assert(pic>.05);
},{t:20000});
