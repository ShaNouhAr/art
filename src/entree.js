const [k, v] = location.hash.slice(1).split('='), m = document.getElementById('m');
if (k) history.replaceState(null, '', '/');
m.textContent = { refus: `${decodeURIComponent((v || '').replace(/\+/g, ' '))} n’est pas dans la liste des comptes autorisés.`, annule: 'Connexion annulée.', expire: 'La connexion a expiré, réessaie.', echec: 'Google n’a pas confirmé la connexion, réessaie.' }[k] || '';
