const $ = i => document.getElementById(i), [k, v] = location.hash.slice(1).split('='), m = $('m'), f = $('f'), b = f.querySelector('button');
if (k) history.replaceState(null, '', '/');
m.textContent = { refus: `${decodeURIComponent((v || '').replace(/\+/g, ' '))} n’est pas dans la liste des comptes autorisés.`, annule: 'Connexion annulée.', expire: 'La connexion a expiré, réessaie.', echec: 'Google n’a pas confirmé la connexion, réessaie.' }[k] || '';
const local = focus => { f.hidden = false; $('a').hidden = true; if (focus) f.password.focus(); };
$('a').onclick = () => local(true);
// Sans réglage Google, seul le compte administrateur local peut entrer.
fetch('/auth/etat', { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject()).then(e => { if (e.google) { $('g').hidden = false; $('a').hidden = !e.local; } else local(); }).catch(() => { local(); m.textContent ||= navigator.onLine ? 'Le site ne répond pas, réessaie.' : 'Pas de connexion.'; });
f.onsubmit = async e => {
  e.preventDefault(); b.disabled = true; m.textContent = '';
  try { const r = await fetch('/auth/local', { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mdp: f.password.value }) }); if (r.ok) return location.replace('/'); m.textContent = (await r.json().catch(() => null))?.erreur || 'Le site ne répond pas, réessaie.'; }
  catch { m.textContent = 'Pas de connexion.'; }
  b.disabled = false; f.password.select();
};

if ((navigator.userAgentData?.platform === 'Android' || /Android/i.test(navigator.userAgent)) && !matchMedia('(display-mode: standalone)').matches && !document.referrer.startsWith('android-app://fr.shanouhar.art') && new URLSearchParams(location.search).get('source') !== 'apk') $('apk').hidden = false;
