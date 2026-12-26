// Exécuter sur stage après compilation, avec tools/serve.mjs.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
require('../tools/t.cjs').run(async T => {
  const { p, c } = T;
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await T.open('p1015');
  await T.tool('Bordure');
  await T.ok();
  await p.waitForTimeout(1600);
  await p.click('[aria-label="Accueil"]');
  await p.waitForSelector('.pth');
  await c.setOffline(true);
  await p.reload();
  await p.locator('.pth').first().click();
  await p.waitForSelector('#editor:not([hidden])');
  await T.tool('Bulle');
  await p.fill('.panel textarea', 'Salut');
  await T.ok();
  await p.click('.top .cta');
  await p.click('.dlg button:text("PNG")');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.dlg button:text("Enregistrer")')]);
  const png = await fs.readFile(await dl.path());
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1600, 1200]);
  assert.deepEqual(T.errs.filter(e => !e.startsWith('warning ')), []);
  console.log('Projet rouvert, modifié et exporté hors ligne.');
}, { desk: true, sw: true, t: 35000 });
