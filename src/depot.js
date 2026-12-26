// Stockage local des montages, de leurs médias et des polices importées.
let dbp;
const db = () => dbp ||= new Promise((ok, ko) => {
  const r = indexedDB.open('art-plus', 1);
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('montages', { keyPath: 'id' }); d.createObjectStore('medias'); d.createObjectStore('polices', { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; ko(r.error); };
});
/** Exécute f sur un magasin et attend que l'écriture soit vraiment enregistrée. */
async function sur(n, mode, f) {
  const d = await db();
  return new Promise((ok, ko) => { const t = d.transaction(n, mode), r = f(t.objectStore(n)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => ko(t.error || new Error('Enregistrement interrompu.')); });
}
export const lire = (n, k) => sur(n, 'readonly', s => s.get(k));
export const tout = n => sur(n, 'readonly', s => s.getAll());
export const cles = (n, prefixe) => sur(n, 'readonly', s => s.getAllKeys(IDBKeyRange.bound(prefixe, prefixe + '\uffff')));
export const ecrire = (n, v, k) => sur(n, 'readwrite', s => k == null ? s.put(v) : s.put(v, k));
export const effacer = (n, k) => sur(n, 'readwrite', s => s.delete(k));
export const effacerSous = (n, prefixe) => effacer(n, IDBKeyRange.bound(prefixe, prefixe + '\uffff'));
