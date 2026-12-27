// Compte connecté et panel d'administration : comptes autorisés, connexion Google, mot de passe local.
import { h, btn, pill, seg, dialog, toast } from './ui.js';
import { poids } from './fichier.js';
const mio = n => n ? (n / 1048576).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Mio' : 'vide', publis = u => u.publications ? `${u.publications}${u.images ? ' · ' + poids(u.images) : ''}` : 'Aucune', coffre = (u, q) => (u.coffre ? (u.coffre < 1e5 ? poids(u.coffre) : mio(u.coffre)) : 'Vide') + ', ' + mio(q) + ' au plus';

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

const champ = (label, props, aide) => { const i = h('input.search', { autocomplete: 'off', autocapitalize: 'none', spellcheck: false, ...props }); const l = h('label.chp', {}, h('span', {}, label), i, aide && h('small', {}, aide)); l.i = i; return l; };
const envoi = label => { const b = pill(label, null, { cls: 'solid' }); b.type = 'submit'; return b; };
/** Formulaire : désactive le bouton pendant l'envoi et affiche l'erreur dans msg. */
const formulaire = (cls, msg, b, fn, ...kids) => h('form' + cls, { noValidate: true, onsubmit: async e => { e.preventDefault(); msg.textContent = ''; b.disabled = true; try { await fn(); } catch (x) { msg.textContent = x.message; } finally { b.disabled = false; } } }, ...kids);

function comptes() {
  const list = h('ul.acl'), msg = h('p.aclm', { role: 'alert' }), inp = h('input.search', { type: 'email', placeholder: 'prenom@gmail.com', 'aria-label': 'Adresse e-mail à autoriser', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, maxLength: 254 });
  const jour = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }), faire = async (m, d, ok) => { msg.textContent = ''; try { paint(await api(m, 'liste', d)); toast(ok); } catch (x) { msg.textContent = x.message; } };
  const court = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }), etatDe = x => x.suspendu ? 'Suspendu' : x.fin && new Date(x.fin) < new Date() ? 'Accès expiré' : x.moi ? 'Toi, administrateur' : x.admin ? 'Administrateur' : 'Actif';
  const jauge = x => h('i.jauge', { role: 'img', 'aria-label': `Coffre rempli à ${Math.round(100 * x.usage.coffre / x.quota)} %` }, h('b', { style: { width: Math.min(100, 100 * x.usage.coffre / x.quota) + '%' } }));
  /** Fiche d'un compte : nom, accès, place, sessions. */
  const fiche = x => { const nom = champ('Nom affiché ici', { value: x.nom, maxLength: 60 }), fin = champ('Accès jusqu’au', { type: 'date', value: x.fin ? new Date(new Date(x.fin) - 864e5).toISOString().slice(0, 10) : '' }, 'Vide : sans fin'), quota = h('select.search', { 'aria-label': 'Taille du coffre' }, [16, 32, 64, 128].map(q => h('option', { value: q, selected: q * 1048576 === x.quota }, q + ' Mio'))), m2 = h('p.aclm', { role: 'alert' }), b = envoi('Enregistrer');
    const d = dialog(x.nom || x.email, [h('p.etat', {}, etatDe(x)), h('dl.esp', {}, [['Adresse', x.email], ['Pseudo du Club', x.usage?.pseudo || 'Aucun'], ['Ajouté le', court(x.ajoute)], ['Dernière visite', x.vu ? new Date(x.vu).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : 'Jamais'], ['Coffre', x.usage ? coffre(x.usage, x.quota) : 'Inconnu'], ['Publications', x.usage ? publis(x.usage) : 'Inconnu']].flatMap(([a, c]) => [h('dt', {}, a), h('dd', {}, c)])), x.usage && jauge(x),
      formulaire('.regl', m2, b, async () => { paint(await api('PATCH', 'liste', { email: x.email, nom: nom.i.value, quota: +quota.value, ...(x.moi ? {} : { fin: fin.i.value }) })); d.close(); toast('Compte mis à jour.'); }, nom, !x.moi && fin, h('label.chp', {}, h('span', {}, 'Taille du coffre'), quota), m2, b),
      !x.moi && h('.row.center.wrap', {}, pill(x.suspendu ? 'Rouvrir l’accès' : 'Suspendre', () => { d.close(); faire('PATCH', { email: x.email, suspendu: !x.suspendu }, x.suspendu ? 'Accès rouvert.' : 'Compte suspendu, données gardées.'); }), pill('Retirer', () => { d.close(); retirer(x.email); }, { cls: 'danger' }))]); };
  const paint = l => list.replaceChildren(...l.length ? l.map(x => h('li', {}, h('button.aclq', { type: 'button', 'aria-label': 'Gérer ' + x.email, onclick: () => fiche(x) }, h('b', {}, x.nom || x.email), h('small', {}, etatDe(x) === 'Actif' ? (x.vu ? 'Vu le ' + court(x.vu) : 'Depuis le ' + jour(x.ajoute)) : etatDe(x)), x.usage && jauge(x)), !x.moi && [
    h('button.pill.adm', { type: 'button', 'aria-pressed': String(x.admin), 'aria-label': (x.admin ? 'Retirer le rôle administrateur à ' : 'Nommer administrateur ') + x.email, onclick: () => faire('PATCH', { email: x.email, admin: !x.admin }, x.admin ? `${x.email} n’est plus administrateur.` : `${x.email} est administrateur.`) }, 'Admin'),
    btn('Retirer ' + x.email, 'ph:trash', () => retirer(x.email), 'ibtn')])) : [h('li', {}, h('span', {}, h('small', {}, 'Aucun compte pour l’instant.')))]);
  const add = envoi('Autoriser'), form = formulaire('.aclf', msg, add, async () => { const email = inp.value.trim(); if (!email) return inp.focus(); paint(await api('POST', 'liste', { email })); inp.value = ''; toast(email + ' peut se connecter.'); inp.focus(); }, inp, add);
  const retirer = email => { const eff = pill('Effacer aussi son coffre et ses publications', e => { const v = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(v)); }, { on: false }), d = dialog('Retirer cet accès ?', [h('p', {}, `${email} ne pourra plus ouvrir Art. Ses projets restent sur son appareil.`), eff], [pill('Garder', () => d.close(), { cls: 'big' }), pill('Retirer', () => { d.close(); const donnees = eff.getAttribute('aria-pressed') === 'true'; faire('DELETE', { email, donnees }, donnees ? 'Accès retiré, données en ligne effacées.' : 'Accès retiré.'); }, { cls: 'big danger' })]); };
  api('GET', 'liste').then(paint, x => msg.textContent = x.message);
  const avis = h('p.avis', { hidden: true }, 'Ces comptes se connectent avec Google : règle d’abord l’onglet Google.'); api('GET', 'reglages').then(r => avis.hidden = r.actif, () => {});
  return [avis, form, msg, list];
}

function google(moi) {
  const msg = h('p.aclm', { role: 'alert' }), base = champ('Adresse du site', { type: 'url', placeholder: 'https://art.example.com', maxLength: 253 }), id = champ('ID client', { placeholder: '….apps.googleusercontent.com', maxLength: 300 }), sec = champ('Code secret du client', { type: 'password', autocomplete: 'new-password', maxLength: 300 }), uri = h('code'), etat = h('p.etat'), couper = h('div');
  const suivre = () => uri.textContent = (base.i.value.trim().replace(/\/+$/, '') || 'https://art.example.com') + '/auth/retour'; base.i.oninput = suivre;
  const paint = r => { base.i.value = r.base || location.origin; id.i.value = r.id; sec.i.value = ''; sec.i.placeholder = r.secret ? 'Enregistré, laisse vide pour le garder' : 'GOCSPX-…'; etat.textContent = r.actif ? 'La connexion Google est active.' : 'La connexion Google n’est pas encore réglée : seul le compte administrateur local peut entrer.'; suivre();
    couper.replaceChildren(...r.actif && moi.local ? [pill('Couper la connexion Google', () => { const d = dialog('Couper la connexion Google ?', h('p', {}, 'L’ID et le secret seront effacés. Les personnes déjà connectées le restent ; les autres ne pourront plus entrer.'), [pill('Garder', () => d.close(), { cls: 'big' }), pill('Couper', async () => { d.close(); try { paint(await api('DELETE', 'reglages')); toast('Connexion Google coupée.'); } catch (x) { msg.textContent = x.message; } }, { cls: 'big danger' })]); })] : []); };
  api('GET', 'reglages').then(paint, x => msg.textContent = x.message);
  const save = envoi('Enregistrer'), lien = (t, u) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);
  return [etat, formulaire('.regl', msg, save, async () => { paint(await api('PUT', 'reglages', { base: base.i.value, id: id.i.value, secret: sec.i.value })); toast('Réglages enregistrés.'); },
    h('ol', {}, h('li', {}, 'Indique l’adresse publique du site, en HTTPS.', base),
      h('li', {}, 'Dans ', lien('Google Auth Platform', 'https://console.cloud.google.com/auth/clients'), ', crée un client « Application Web » avec cette URI de redirection :', h('.uri', {}, uri, btn('Copier l’URI', 'ph:copy', async () => { try { await navigator.clipboard.writeText(uri.textContent); toast('URI copiée.'); } catch { getSelection().selectAllChildren(uri); } }, 'ibtn'))),
      h('li', {}, 'Dans ', lien('Audience', 'https://console.cloud.google.com/auth/audience'), ', publie l’application. Google demande une page de confidentialité : c’est /confidentialite sur ton site.'),
      h('li', {}, 'Colle ici l’ID et le secret du client.', id, sec)), msg, save), couper];
}

function local(moi) {
  const msg = h('p.aclm', { role: 'alert' }), err = h('p.aclm', { role: 'alert' }), a = champ('Mot de passe actuel', { type: 'password', autocomplete: 'current-password', maxLength: 200 }), n = champ('Nouveau mot de passe', { type: 'password', autocomplete: 'new-password', maxLength: 200 }, '12 caractères au moins'), save = envoi('Changer');
  const etat = h('p.etat'), aide = h('p'), acte = h('div');
  const mettre = async actif => { err.textContent = ''; try { paint(await api('PUT', 'compte-local', { actif })); toast(actif ? 'Compte local activé.' : 'Compte local désactivé.'); } catch (x) { err.textContent = x.message; } };
  const paint = r => { const peut = r.actif && !moi.local; etat.textContent = r.local ? 'La connexion avec le compte local est active.' : 'La connexion avec le compte local est désactivée.';
    aide.textContent = !r.local ? 'Seuls les comptes Google autorisés peuvent entrer.' : peut ? 'Il permet d’entrer avec un mot de passe, sans Google.' : 'Pour la désactiver, connecte-toi avec un compte Google administrateur.';
    acte.replaceChildren(...!r.local ? [pill('Activer', () => mettre(true))] : peut ? [pill('Désactiver', () => mettre(false))] : []); };
  api('GET', 'reglages').then(paint, x => err.textContent = x.message);
  return [etat, aide, err, acte, h('h3', {}, 'Mot de passe'), formulaire('.regl', msg, save, async () => { await api('PUT', 'mdp', { ancien: a.i.value, nouveau: n.i.value }); a.i.value = n.i.value = ''; toast('Mot de passe changé.'); }, h('input', { name: 'username', autocomplete: 'username', value: 'admin', hidden: true }), a, n, msg, save)];
}

function panel(moi) {
  const vues = { comptes, google, local }, corps = h('.adm-c'), voir = v => corps.replaceChildren(...vues[v](moi));
  dialog('Administration', [seg([{ id: 'comptes', label: 'Comptes' }, { id: 'google', label: 'Google' }, { id: 'local', label: 'Compte local' }], 'comptes', voir), corps]); voir('comptes');
}

/** Ajoute les boutons de compte avant `ref`. Sans réseau, rien ne s'affiche et l'application continue. */
export async function initCompte(ref) {
  if (!navigator.onLine) { window.addEventListener('online', () => initCompte(ref), { once: true }); return; }
  let moi; try { moi = await api('GET', 'moi'); } catch { return; } if (!moi?.email && !moi?.local) return;
  if (moi.admin) ref.before(btn('Administration', 'ph:gear-six', () => panel(moi), 'ibtn'));
  ref.before(btn('Ton compte', 'ph:user-circle', () => { const esp = h('.pzone'), d = dialog('Ton compte', [h('p', {}, 'Connecté avec ', h('b', {}, moi.local ? 'le compte administrateur local' : moi.email), '.'), esp], [
    !moi.local && pill('Fermer mes autres sessions', async () => { try { await api('POST', 'deconnecter'); toast('Les autres appareils sont déconnectés.'); } catch (x) { toast(x.message); } }, { cls: 'big' }),pill('Se déconnecter', async () => { d.close(); try { await api('POST', 'sortie'); await quitter(); } catch (x) { toast(x.message); } }, { cls: 'big', icon: 'ph:sign-out' })]);
    api('GET', 'espace').then(x => esp.replaceChildren(h('dl.esp', {}, [['Rôle', x.admin ? 'Administrateur' : 'Membre'], x.nom && ['Nom', x.nom], ['Pseudo du Club', x.usage.pseudo || 'Aucun'], !x.local && ['Accès', x.fin ? 'jusqu’au ' + new Date(new Date(x.fin) - 1).toLocaleDateString('fr-FR', { dateStyle: 'long' }) : 'sans fin'], ['Coffre', coffre(x.usage, x.quota)], ['Publications', publis(x.usage)]].filter(Boolean).flatMap(([a, c]) => [h('dt', {}, a), h('dd', {}, c)])), h('i.jauge', {}, h('b', { style: { width: Math.min(100, 100 * x.usage.coffre / x.quota) + '%' } })))).catch(() => {}); }, 'ibtn'));
}
