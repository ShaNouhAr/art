// Une tâche par fenêtre. Fermer la fenêtre libère aussi la mémoire des modèles.
import { h, dialog, pill } from './ui.js';
import { programme, wav, decode, morceau } from './son.js';
import { pistes, pretsSons } from './moteur.js';

function choix(label, valeurs) {
  return h('select', { 'aria-label': label }, valeurs.map(([value, nom]) => h('option', { value }, nom)));
}

export function parole(mode, { p, L, medias, pose, ajoute }) {
  L.pause();
  const titre = { transcris: 'Transcrire', traduis: 'Traduire', parle: 'Voix de synthèse', double: 'Doublage français' }[mode];
  const texte = h('textarea.srt', { rows: 4, maxLength: 1500, placeholder: 'Écris le texte à lire en français…', 'aria-label': 'Texte à lire' });
  const voix = choix('Voix', [['jessica', 'Jessica'], ['pierre', 'Pierre']]);
  const vitesse = choix('Vitesse', [[1, 'Normale'], [.85, 'Lente'], [1.2, 'Rapide']]);
  const langue = choix('Langue parlée', [['fr', 'Français'], ['en', 'Anglais'], ['', 'Détection automatique']]);
  const sens = choix('Traduction', [['fr-en', 'Français → anglais'], ['en-fr', 'Anglais → français']]);
  const origine = choix('Langue des sous-titres', [['fr', 'Sous-titres en français'], ['en', 'Traduire de l’anglais']]);
  const champs = h('.row.center.wrap', {}, mode === 'transcris' ? langue : mode === 'traduis' ? sens : [mode === 'double' && origine, voix, vitesse]);
  const note = {
    transcris: 'Les clips et les voix audibles seront transcrits sans la musique.' + (p.sous ? ' Les sous-titres actuels seront remplacés.' : ''),
    traduis: 'Le texte sera remplacé en conservant les horaires et le style.',
    parle: 'La voix commence au trait de lecture. La fin du montage coupe la voix.',
    double: 'La voix suit les horaires des sous-titres. Le son original reste audible. Ajuste-le dans Volumes.',
  }[mode];
  const info = h('p.meta', { role: 'status' }, 'Traitement sur cet appareil. Le premier chargement peut prendre quelques minutes.');
  const go = pill(mode === 'parle' || mode === 'double' ? 'Ajouter la voix' : titre, lance, { cls: 'solid' });
  const d = dialog(titre, [mode === 'parle' && texte, champs, h('p.hint', {}, note), info], [go]);
  let worker, annule;
  const stop = () => { worker?.terminate(); worker = null; annule?.(new Error('Annulé')); annule = null; };
  d.onclosed = stop;
  const actif = () => d.open && !d.inert;
  function calcule(op, args, etape) {
    if (!actif()) throw new Error('Annulé');
    worker ||= new Worker('/parole.worker.js', { type: 'module' });
    info.textContent = etape;
    return new Promise((resolve, reject) => {
      annule = reject;
      worker.onerror = () => reject(new Error('Impossible de charger le moteur vocal.'));
      worker.onmessage = ({ data: r }) => {
        if (r.err) reject(new Error(r.err));
        else if (r.ok) resolve(r.ok);
        else info.textContent = r.load != null ? 'Chargement · ' + Math.round(r.mb) + ' Mo' : etape + (r.p != null ? ' · ' + Math.round(100 * r.p) + ' %' : '');
      };
      worker.postMessage({ op, ...args }, args.son ? [args.son.buffer] : []);
    });
  }
  async function lance() {
    go.disabled = champs.inert = texte.disabled = true;
    try {
      const duree = L.plan.duree, S = p.sous;
      if (!duree) throw new Error('Ajoute un clip au montage.');
      if (mode === 'transcris') {
        info.textContent = 'Préparation du son…';
        await Promise.all([...medias.values()].map(m => m.son));
        await pretsSons(p, medias);
        const ps = pistes({ ...p, musique: null }, L.plan, medias);
        if (!ps.length) throw new Error('Aucune piste audible. Vérifie les volumes.');
        const ctx = new OfflineAudioContext(1, Math.ceil(duree * 16000), 16000);
        programme(ctx, ctx.destination, ps);
        const son = (await ctx.startRendering()).getChannelData(0).slice();
        const r = await calcule('transcris', { son, langue: langue.value }, 'Transcription');
        if (!r.L.length) throw new Error('Aucune parole détectée.');
        if (actif()) pose(r.L);
      } else if (mode === 'traduis') {
        if (!S.L.length) throw new Error('Ajoute des sous-titres.');
        const r = await calcule('traduis', { L: S.L.map(l => l.txt), sens: sens.value }, 'Traduction');
        if (actif()) pose(S.L.map((l, i) => ({ ...l, txt: r.L[i] })), S.dec);
      } else {
        const double = mode === 'double', dec = S?.dec || 0;
        const lignes = double ? S.L.map(l => ({ a: l.a + dec, b: l.b + dec, txt: l.txt }))
          .filter(l => l.a < duree && l.b > 0 && l.txt.trim()) : [{ a: L.t >= duree - .1 ? 0 : L.t, txt: texte.value.trim() }];
        if (!lignes.length || !lignes[0].txt) throw new Error('Aucun texte à lire.');
        if (double && origine.value === 'en') {
          const r = await calcule('traduis', { L: lignes.map(l => l.txt), sens: 'en-fr' }, 'Traduction');
          lignes.forEach((l, i) => l.txt = r.L[i]);
          stop();
        }
        const clips = [];
        for (const [i, l] of lignes.entries()) {
          const { son, hz } = await calcule('parle', { txt: l.txt, qui: voix.value, vite: +vitesse.value }, 'Synthèse ' + (i + 1) + '/' + lignes.length);
          const buf = new AudioBuffer({ numberOfChannels: 1, length: son.length, sampleRate: hz });
          buf.copyToChannel(son, 0);
          if (!double) clips.push({ blob: wav(buf), t: l.a });
          else {
            const b = await decode(wav(buf)), fin = b.duration - .22;
            const ajuste = morceau(b, 0, fin, Math.max(1, fin / Math.max(.1, l.b - l.a)));
            const coupe = ajuste && morceau(ajuste, Math.max(0, -l.a), l.b - l.a);
            if (coupe) clips.push({ blob: wav(coupe), t: Math.max(0, l.a) });
          }
        }
        if (!clips.length) throw new Error('Aucune voix dans la durée du montage.');
        if (actif()) await ajoute(clips, voix.selectedOptions[0].textContent);
      }
      if (actif()) d.close();
    } catch (e) { info.textContent = e.message; }
    finally { stop(); go.disabled = champs.inert = texte.disabled = false; }
  }
}
