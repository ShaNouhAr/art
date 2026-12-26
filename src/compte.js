// Compte Google connecté et, pour l'administrateur, liste des comptes autorisés.
import { h, icon, btn, pill, dialog, toast } from './ui.js';

const api = async (m, u, d) => {
  let r; try { r = await fetch('/auth/' + u, { method: m, cache: 'no-store', headers: d && { 'content-type': 'application/json' }, body: d && JSON.stringify(d) }); } catch { throw new Error('Pas de connexion.'); }
  if (r.status === 401) { await quitter(); throw new Error('Connexion nécessaire.'); }
  const j = r.status === 204 ? null : await r.json().catch(() => null); if (!r.ok) throw new Error(j?.erreur || 'Le site ne répond pas, réessaie.'); return j;
};
/** Retire l'application gardée hors ligne, sans toucher aux projets, puis affiche la page de connexion. */
async function quitter() {
  try { for (const k of await caches.keys()) if (k.startsWith('app-')) await caches.delete(k); for (const r of await navigator.serviceWorker?.getRegistrations() || []) await r.unregister(); } catch (e) { console.error(e); }
  location.replace('/');
}

function panel() {
  const list = h('ul.acl'), msg = h('p.aclm', { role: 'alert' }), inp = h('input.search', { type: 'email', placeholder: 'prenom@gmail.com', 'aria-label': 'Adresse e-mail à autoriser', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, maxLength: 254 });
  const jour = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const paint = l => list.replaceChildren(...l.map(x => h('li', {}, h('span', {}, h('b', {}, x.email), h('small', {}, x.admin ? 'Administrateur' : 'Depuis le ' + jour(x.ajoute))), !x.admin && btn('Retirer ' + x.email, 'ph:trash', () => retirer(x.email), 'ibtn'))));
  const add = pill('Autoriser', null, { cls: 'solid' }); add.type = 'submit';
  const form = h('form.aclf', { noValidate: true, onsubmit: async e => {
    e.preventDefault(); const email = inp.value.trim(); if (!email) return inp.focus(); msg.textContent = ''; add.disabled = true;
    try { paint(await api('POST', 'liste', { email })); inp.value = ''; toast(email + ' peut se connecter.'); } catch (x) { msg.textContent = x.message; } finally { add.disabled = false; inp.focus(); }
  } }, inp, add);
  const retirer = email => { const d = dialog('Retirer cet accès ?', h('p', {}, `${email} ne pourra plus ouvrir Art. Ses projets restent sur son appareil.`), [pill('Garder', () => d.close(), { cls: 'big' }), pill('Retirer', async () => { d.close(); msg.textContent = ''; try { paint(await api('DELETE', 'liste', { email })); toast('Accès retiré.'); } catch (x) { msg.textContent = x.message; } }, { cls: 'big danger' })]); };
  dialog('Comptes autorisés', [form, msg, list]); api('GET', 'liste').then(paint, x => msg.textContent = x.message);
}

/** Ajoute les boutons de compte avant `ref`. Sans réseau, rien ne s'affiche et l'application continue. */
export async function initCompte(ref) {
  let moi; try { moi = await api('GET', 'moi'); } catch { return; } if (!moi?.email) return;
  if (moi.admin) ref.before(btn('Comptes autorisés', 'ph:users', panel, 'ibtn'));
  ref.before(btn('Ton compte', 'ph:user-circle', () => { const d = dialog('Ton compte', h('p', {}, 'Connecté avec ', h('b', {}, moi.email), '.'), [pill('Se déconnecter', async () => { d.close(); try { await api('POST', 'sortie'); await quitter(); } catch (x) { toast(x.message); } }, { cls: 'big', icon: 'ph:sign-out' })]); }, 'ibtn'));
}
