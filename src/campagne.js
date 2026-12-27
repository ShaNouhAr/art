import { h, pill, dialog, toast, pickFiles } from './ui.js';
import { addBitmap, bitmaps, fileToCanvas, loadDoc, toBlob, newDoc } from './state.js';
import { compose, T } from './cree.js';
import { PALETTES } from './decors.js';
import { renderDoc } from './render.js';
import { loadFont } from './tools/objects.js';
import { traduis } from './ai.js';
import { zip } from './zip.js';
import { telecharge, propre } from './fichier.js';

const champ = (nom, exemple, maxLength = 70) => h('label.libelle', {}, nom, h('input.search', { 'aria-label': nom, placeholder: exemple, maxLength }));
const val = e => e.querySelector('input').value.trim();
const choix = (nom, L) => h('select.search', { 'aria-label': nom }, L.map((text, value) => h('option', { value }, text)));
const genres = ['Slogans','Légendes','Hashtags','Biographies','Fiches produit','Mèmes','Noms d’entreprise','Descriptions commerciales','Publicités','Profils d’audience','Texte artistique'];
const cap = s => s.charAt(0).toUpperCase()+s.slice(1);
function phrases(i, nom, detail, publicCible, action) {
  const mots = s => s.match(/[\p{L}\p{N}]+/gu)?.filter(m=>m.length>2 && !/^(les|des|pour|avec|une|dans|sur|aux|par|votre|notre)$/i.test(m)) || [];
  const tag = s => '#'+mots(s).map(cap).join('');
  const motsCles = [...new Set(mots([nom,detail,publicCible].join(' ')).map(m=>tag(m)))];
  const a = publicCible || 'les curieux', d = detail || 'Une nouvelle façon de faire', n = nom, c = action || 'Découvrir', racine = cap(mots(n)[0] || n);
  switch (i) {
    case 0: return [n+' • '+d, 'Pour '+a+', il y a '+n+'.', d+'. Tout simplement '+n+'.'];
    case 1: return ['Dans les coulisses de '+n+' ✨\n'+d+'. Et vous, quel détail vous plaît le plus ?', 'Un mot pour décrire '+n+' ? On vous lit en commentaire.\n'+tag(n), 'À garder sous la main pour plus tard 📌\n'+n+' — '+d+'\n'+c];
    case 2: return [[tag(n),...motsCles,'#Découverte'],[tag(n),tag(a),'#Inspiration','#CoupDeCoeur'],[...motsCles,'#EnCoulisses','#Nouveauté']].map(L=>[...new Set(L.filter(t=>t.length>1))].join(' '));
    case 3: return [n+' • '+d+'\nPour '+a+'\n↓ '+c, 'Bienvenue chez '+n+' ! Ici, on partage nos idées avec '+a+'.', n+' | '+d+'\nContact en message privé'];
    case 4: return [n+'\nCaractéristique principale — '+d+'\nPublic — '+a, 'Pourquoi choisir '+n+' ?\n'+d+'. Une option à considérer pour '+a+'.', n+' en bref\n• '+d+'\n• Pensé pour '+a+'\n'+c];
    case 5: return ['Moi avant de découvrir '+n+'\nMoi cinq minutes après', 'Personne, absolument personne…\nMoi à 3 h du matin — '+n, 'Le plan — rester raisonnable\nLa réalité — '+n+' partout'];
    case 6: return ['Maison '+racine, racine.slice(0,5)+'ora', 'Atelier '+racine+' & '+cap(mots(detail)[0] || 'Co'), 'Les Éditions '+racine];
    case 7: return [n+' accompagne '+a+'. Notre approche en quelques mots — '+d+'.', 'Chez '+n+', tout commence par une idée. '+d+'. Découvrez notre offre.', 'Notre mission chez '+n+' ? Proposer à '+a+' une offre centrée sur un engagement. '+d+'.'];
    case 8: return [d+'.\nDécouvrez '+n+' dès aujourd’hui.\n'+c, 'Vous connaissez '+n+' ?\n'+d+'.\n'+c, 'Spécialement pour '+a+'\n'+n+' • '+d+'\n'+c];
    case 9: return ['Découverte • '+a+' qui ne connaissent pas '+n+'.\nTest proposé — une courte démonstration de « '+d+' » en story. Mesurer les visites.', 'Comparaison • '+a+' qui hésitent entre plusieurs offres.\nTest proposé — expliquer « '+d+' » en carrousel. Mesurer les enregistrements.', 'Décision • visiteurs de la fiche '+n+'.\nTest proposé — mettre en avant « '+c+' ». Mesurer les conversions.'];
    default: return [n.toUpperCase().split(/\s+/).join('\n'), '✦  '+n+'  ✦', n+'\n'+n.toUpperCase()+'\n'+n];
  }
}

export function plume(ouvre) {
  const sujet = champ('Sujet','Café Lune',42), atout = champ('Détail ou avantage','Torréfaction artisanale'), cible = champ('Public','les amateurs de café'), appel = champ('Appel à l’action','Voir la carte',36);
  const genre = choix('Type de texte', genres), liste = h('.propositions');
  const genere = () => {
    if (!val(sujet)) return sujet.querySelector('input').focus();
    const i = +genre.value, L = phrases(i,val(sujet),val(atout),val(cible),val(appel));
    liste.replaceChildren(...L.map((s,j)=>{
      const ta = h('textarea.srt',{rows:Math.min(6,2+Math.floor(s.length/42)+s.split('\n').length-1),value:s,'aria-label':'Proposition '+(j+1)});
      const font = i===10 ? ['Anton','DM Serif Display','Shrikhand'][j] : 'Onest';
      if (i===10) { loadFont(font,400); ta.style.fontFamily=font; }
      return h('article',{},ta,h('.row.wrap',{},pill('Copier',async()=>{try{await navigator.clipboard.writeText(ta.value);toast('Texte copié.');}catch{ta.select();toast('Texte sélectionné.');}}),pill('Créer un visuel',async()=>{
        if (!ta.value.trim()) return;
        await loadFont(font, font==='Onest'?700:400);
        const C=PALETTES[j], doc=newDoc(1080,1080,{name:val(sujet),bg:{type:'color',c:C[0]}});
        doc.layers=[T(ta.value,540,540,170,font,C[1],{wrap:930,max:950,haut:910})];
        d.close();loadDoc(doc);ouvre();
      })));
    }));
    requestAnimationFrame(()=>liste.scrollIntoView({block:'start'}));
  };
  genre.onchange=()=>{liste.replaceChildren();if(val(sujet))genere();};
  const d=dialog('Atelier de texte',[genre,sujet,atout,cible,appel,h('p.hint',{},'Suggestions à partir de modèles de phrases. Les profils sont des hypothèses à tester.'),pill('Proposer des textes',genere,{cls:'solid'}),liste]);
}

export function campagne(ouvre) {
  const marque=champ('Marque','Café Lune',32), offre=champ('Offre','Le mélange du mois',55), appel=champ('Bouton','Découvrir',28);
  const palette=choix('Palette',['Blanc et framboise','Encre et citron','Sable et terracotta','Bleu nuit et or']);
  const style=choix('Compositions',['Centré et décalé','Médaillon et portrait','Décalé et portrait']);
  const compositions=[[0,3],[2,1],[3,1]];
  const langue=choix('Langue',['Français','Français et anglais','Anglais et français']);
  const ligne=h('.row.wrap'), grille=h('.campagnes'), info=h('p.meta',{role:'status'});
  const modeles=h('.row.wrap'), options=h('.pzone',{},marque,offre,appel,palette,style,langue,ligne);
  let im, garde=false, docs=[], occupe=false;
  function lisModeles(){
    try{return JSON.parse(localStorage.artCampagnes||'[]').filter(m=>m && typeof m.nom==='string' && PALETTES[m.p] && compositions[m.style||0]);}
    catch{return [];}
  }
  function patrons(){
    const L=lisModeles();
    modeles.replaceChildren(...L.map((o,i)=>h('.row',{},pill(o.nom,()=>{
      marque.querySelector('input').value=o.nom;style.value=o.style||'0';palette.value=o.p;langue.value=o.l;appel.querySelector('input').value=o.c; invalide();
    }),h('button.pill',{type:'button','aria-label':'Supprimer le modèle '+o.nom,onclick:()=>{
      const q=dialog('Supprimer ce modèle ?',h('p',{},o.nom),[pill('Annuler',()=>q.close()),pill('Supprimer',()=>{L.splice(i,1);localStorage.artCampagnes=JSON.stringify(L);patrons();q.close();},{cls:'danger'})]);
    }},'×'))));
  }
  const sauve=pill('Garder ce modèle',()=>{
    const L=lisModeles(), nom=val(marque)||'Modèle '+(L.length+1);
    localStorage.artCampagnes=JSON.stringify([{nom,style:style.value,p:palette.value,l:langue.value,c:val(appel)},...L.filter(o=>o.nom!==nom)]);
    patrons();toast('Modèle enregistré sans la photo ni l’offre.');
  });
  const photo=pill('Ajouter une photo',async()=>{
    const [f]=await pickFiles(false);if(!f)return;
    try{const c=await fileToCanvas(f,2400);if(!d.open)return;if(im)bitmaps.delete(im);im=addBitmap(c,c._opaque);photo.textContent='Changer la photo';invalide();}catch(e){toast(e.message);}
  });
  ligne.append(photo,sauve);
  const formats=[['Post',1080,1350],['Story',1080,1920],['Carré',1080,1080]];
  function invalide(){grille.replaceChildren();docs=[];exporter.hidden=true;info.textContent='';}
  options.oninput=invalide;
  async function travaille(fn){
    if(occupe)return;
    occupe=true; options.inert=modeles.inert=grille.inert=go.disabled=exporter.disabled=true;
    try{await fn();}catch(e){if(!e.cancelled) info.textContent=e.message;}
    finally{occupe=false;options.inert=modeles.inert=grille.inert=go.disabled=exporter.disabled=false;}
  }
  const go=pill('Composer',()=>travaille(async()=>{
    invalide();
    const t=val(marque),s=val(offre),i=val(appel);
    if(!t||!s||!i){info.textContent='Renseigne la marque, l’offre et le bouton.';return;}
    const en=langue.value==='2', versions=[[en?'EN':'FR',s,i]];
    if(+langue.value)versions.push([en?'FR':'EN',...await traduis([s,i],en?'en-fr':'fr-en')]);
    for(const [lang,promesse,cta] of versions){
      for(const [j,[nom,w,H]] of formats.entries()){
        for(const [k,modele] of compositions[+style.value].entries()){
          if(!d.open||d.inert)return;
          const doc=await compose(modele,w,H,{t,s:promesse,i:cta,im},PALETTES[+palette.value],j);
          const titre=lang+' · '+nom+' '+(k?'B':'A');
          doc.name=t+' '+titre;
          const c=renderDoc(doc,300/w);
          const apercu=document.createElement('canvas');apercu.width=c.width;apercu.height=c.height;apercu.getContext('2d').drawImage(c,0,0);
          docs.push({doc,titre});
          grille.append(h('button',{type:'button',onclick:()=>{garde=true;d.close();loadDoc(doc);ouvre();}},apercu,titre));
        }
      }
    }
    info.textContent=docs.length+' visuels. Touche une miniature pour modifier ses calques.';
    exporter.hidden=false;
    requestAnimationFrame(()=>grille.scrollIntoView({block:"start"}));
  }),{cls:'solid'});
  const exporter=pill('Tout en ZIP',()=>travaille(async()=>{
    const z=zip();
    for(const [i,{doc,titre}] of docs.entries()){
      if(!d.open||d.inert)return;
      info.textContent='Export '+(i+1)+' / '+docs.length;
      await z.ajoute(propre(titre)+'.png',await toBlob(renderDoc(doc,1),'image/png'));
    }
    telecharge(z.fin(),propre(val(marque))+'-campagne.zip');info.textContent='Archive prête.';
  }));
  exporter.hidden=true;
  const d=dialog('Campagne',[modeles,options,h('p.hint',{},'Trois formats, deux compositions par format. La marque garde son nom dans les deux langues.'),info,grille],[go,exporter]);
  d.onclosed=()=>{if(!garde&&im)bitmaps.delete(im);};patrons();
}
