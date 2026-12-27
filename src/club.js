import {renderDoc} from './render.js';
// Le Club partage des rendus, jamais le document source ou la sauvegarde privée.
import { h,pill,dialog,toast,pickFiles,rail } from './ui.js';
import { fileToCanvas,toBlob,resized,saveSticker,myStickers,listProjects,lisProjet,utile,bitmaps } from './state.js';
import { sauvegarde,restaure } from './sauvegarde.js';
import { poids } from './fichier.js';
import { recettesLocales,recetteClub,recoisRecette,ETAPES } from './serie.js';
import { campagnesClub,nouvellesCampagnes } from './campagnes-club.js';
import { replaysLocaux,partageReplay,importeReplay } from './tools/replay.js';

const base='/auth/club/', img=id=>base+'?image='+encodeURIComponent(id);
const label={image:'Création',sticker:'Sticker',replay:'Replay',recette:'Recette',equipe:'Équipe',espace:'Espace',concours:'Concours'};
const entries=o=>Object.entries(o||{}), row=(...a)=>h('.row.wrap',{},...a), hint=t=>h('p.hint',{},t);
const champ=(nom,n=45,v='')=>h('input.search',{'aria-label':nom,placeholder:nom,maxLength:n,value:v});
const choix=(n,l)=>h('select.search',{'aria-label':n},l.map(([value,t])=>h('option',{value},t)));
const date=t=>new Date(t).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'});
const action=(n,fn,solid=false)=>pill(n,async e=>{
 const b=e.currentTarget;b.disabled=true;
 try{await fn();}catch(err){toast(err.message||'Opération interrompue.');}finally{b.disabled=false;}
},{cls:solid?'solid':''});
async function appel(url='',o={}){
 let r;try{r=await fetch(base+url,{cache:'no-store',...o});}catch{throw Error('Connexion au serveur impossible.');}
 if(!r.ok)throw Error((await r.json().catch(()=>null))?.erreur||(r.status===413?'Fichier trop volumineux.':'Le Club nécessite une connexion au serveur Art.'));
 return r;
}
async function fichier(id){
 const b=await (await appel('?image='+encodeURIComponent(id))).blob();
 return new File([b],'Club.'+(b.type==='image/png'?'png':'jpg'),{type:b.type});
}
function confirme(t,texte,n,fn){
 const d=dialog(t,h('p',{},texte),[action('Annuler',()=>d.close()),action(n,async()=>{await fn();d.close();},true)]);
}
/** Nouvelles pour u : abonnements, commentaires, réponses, prix et campagnes, les plus récentes d'abord. */
function notesDe(S,u){
 const notes=[],nom=id=>S.profils[id]?.Nom||'Créateur',suit=k=>!!S.abos?.[k];
 for(const [id,b] of entries(S.billets)){
  const com=b.Commentaires||[];
  if(b.Auteur!==u&&(suit(b.Auteur)||b.Tags?.some(suit)))notes.push([b.Date,id,nom(b.Auteur)+' a publié '+b.Titre]);
  if(b.Auteur===u&&S.groupes[b.Groupe]?.Gagnant===id)notes.push([b.Date,id,'🏆 Prix reçu · '+b.Titre]);
  for(const m of com)if(m.Auteur!==u&&(b.Auteur===u||com.find(x=>x.ID===m.Parent)?.Auteur===u))notes.push([m.Date,id,nom(m.Auteur)+' sur '+b.Titre+' · '+m.Texte]);
 }
 for(const [a,txt] of nouvellesCampagnes(S,u,nom))notes.push([a,'',txt]);
 return notes.sort((a,b)=>b[0]-a[0]);
}
/** Ce que l'accueil et le profil montrent du Club. Échoue sans serveur ou sans réseau. */
export async function apercuClub(){
 const S=await (await appel()).json(),u=S.moi,lu=Number(localStorage['clubLu-'+u]||0);
 const L=entries(S.billets).filter(([,b])=>S.groupes[b.Groupe]?.Genre!=='equipe').sort((a,b)=>b[1].Date-a[1].Date);
 return {u,profil:S.profils[u],nonLus:notesDe(S,u).filter(([a])=>a>lu).length,
  posts:L.map(([id,b])=>({id,titre:b.Titre,genre:label[b.Genre],image:b.Mime?img(id):'',auteur:S.profils[b.Auteur]?.Nom||'Créateur',par:b.Auteur,verbe:b.Mime?'Remixer':b.Genre==='replay'?'Refaire':'Essayer',b})),
  createurs:entries(S.profils).filter(([id])=>id!==u).map(([id,p])=>({id,nom:p.Nom,bio:p.Bio||'',n:L.filter(([,b])=>b.Auteur===id).length}))};
}
/** Refait une création sur ses propres photos : image à remixer, Replay ou recette. */
export async function refaire(p,{ouvre,recette}){
 if(p.b.Mime)return ouvre([await fichier(p.id)]);
 if(p.b.Genre==='replay'){
  const steps=partageReplay(p.b.Etapes);if(!steps.length)throw Error('Aucune étape compatible.');
  const f=await pickFiles(false);if(f.length)await ouvre(f,'replay',{n:p.titre,steps});
  return;
 }
 if(!recettesLocales().some(r=>r.nom===p.titre))recoisRecette(p.titre,p.b.Etapes);
 recette();
}
export async function club({ouvre,actualise,selection,lien,vue,par,publie}={}){
 const zone=h('.clubZone'),nav=h('.clubNav'),etat=h('p.meta',{role:'status'},'Chargement…');
 const d=dialog(selection?'Ressources du Club':'Club Art',[nav,etat,zone]);d.classList.add('club');
 let S,u,onglet=vue||(selection?'Bibliothèque':'Découvrir'),groupe='',auteur=par||'',filtre='',recherche='',focus=lien||'',tour=0;
 const nom=id=>S.profils[id]?.Nom||'Créateur';
 const retour=()=>affiche(onglet);
 const suit=k=>!!S.abos?.[k];
 async function charge(){
  const data=await (await appel()).json();
  if(u&&data.moi!==u)throw Error('Compte modifié. Rouvre le Club.');
  S=data;u=S.moi;
 }
 async function envoi(q,blob){
  let body=JSON.stringify(q);
  if(blob){const f=new FormData();f.append('meta',body);f.append('image',blob,'art');body=f;}
  const r=await appel('',{method:'POST',headers:{'X-Art-Compte':u},body});
  const v=await r.json();await charge();return v.id;
 }
 const change=async q=>{await envoi(q);peint();};
 const suivre=k=>action(suit(k)?'Ne plus suivre':'Suivre',()=>change({Action:'suivre',Cible:k}));
 const affiche=t=>{onglet=t;groupe=auteur=filtre=recherche=focus='';peint();};
 const voirAuteur=id=>{auteur=id;groupe=focus=filtre=recherche='';peint();};
 const voirGroupe=id=>{groupe=id;auteur=focus=filtre=recherche='';peint();};
 const detail=id=>{focus=id;peint();};
 const tag=t=>action(t,()=>{filtre=t;auteur=groupe=focus=recherche='';peint();});
 const liste=()=>entries(S.billets).sort((a,b)=>b[1].Date-a[1].Date);
 const prive=b=>S.groupes[b.Groupe]?.Genre==='equipe';
 const lienVers=id=>location.origin+location.pathname+'#club='+encodeURIComponent(id);
 function profil(){
  const p=S.profils[u],pseudo=champ('Pseudo',36,p?.Nom),bio=champ('Présentation',220,p?.Bio);
  zone.append(hint('Ton pseudo et ta présentation seront visibles par les membres de cette instance. Ton adresse reste privée.'),pseudo,bio,action('Enregistrer mon profil',async()=>{
   await envoi({Action:'profil',Nom:pseudo.value,Texte:bio.value});voirAuteur(u);
  },true));
 }
 function creationGroupe(){
  const genre=choix('Type de groupe',['espace','equipe','concours'].map(k=>[k,label[k]])),titre=champ('Nom du groupe');
  zone.append(hint('Les équipes sont privées. Les espaces et concours sont visibles par tous les comptes autorisés.'),genre,titre,action('Créer le groupe',async()=>{
   voirGroupe(await envoi({Action:'groupe',Genre:genre.value,Nom:titre.value}));
  },true));
  for(const [id,g] of entries(S.groupes))zone.append(action(label[g.Genre]+' · '+g.Nom+(g.Membres[u]?' ✓':''),()=>voirGroupe(id)));
 }
 function panneauGroupe(){
  const g=S.groupes[groupe];if(!g)return;
  const membre=g.Membres[u],chef=g.Auteur===u;
  zone.append(h('h3',{},g.Nom),hint(label[g.Genre]+' · '+Object.keys(g.Membres).length+' membre(s) · '+nom(g.Auteur)));
  if(g.Genre==='equipe'&&chef){
   const users=entries(S.profils).filter(([id])=>id!==u);
   if(users.length){
    const cible=choix('Créateur',users.map(([id,p])=>[id,p.Nom+(g.Membres[id]?' ✓':'')]));
    const maj=()=>{const id=cible.value;
     bouton.replaceChildren(action(g.Membres[id]?'Retirer de l’équipe':'Ajouter à l’équipe',()=>change({Action:'membre',ID:groupe,Cible:id})));
    };
    const bouton=row();cible.onchange=maj;maj();zone.append(cible,bouton);
   }else zone.append(hint('Les autres membres doivent d’abord créer leur profil.'));
  }else if(!chef&&!g.Gagnant&&g.Genre!=='equipe')zone.append(action(membre?'Quitter':'Rejoindre',()=>change({Action:'membre',ID:groupe})));
  if(membre&&!g.Gagnant)zone.append(action(g.Genre==='concours'?'Participer':'Partager ici',()=>publier(groupe),true));
  if(g.Gagnant)zone.append(action('🏆 '+S.billets[g.Gagnant]?.Titre,()=>detail(g.Gagnant)));
 }
 async function publier(gid=''){
  if(!S.profils[u])return affiche('Profil');
  const g=S.groupes[gid],kinds=g?.Genre==='concours'?['image']:['image','sticker','recette','replay'];
  const type=choix('Contenu',kinds.map(k=>[k,label[k]])),titre=champ('Titre'),tags=champ('Hashtags',120),bloc=h('.clubZone'),msg=h('p.meta',{role:'status'});
  let blob,steps,token=0;
  const soumet=action('Publier',async()=>{
   if(!titre.value.trim()||(!blob&&!steps?.length))return toast('Choisis un contenu et un titre.');
   const Tags=[...new Set((tags.value.toLowerCase().match(/[\p{L}\p{N}_]+/gu)||[]).slice(0,10).map(x=>'#'+x))];
   const id=await envoi({Action:'publication',Nom:titre.value,Genre:type.value,Tags,Groupe:gid,Etapes:steps},blob);
   q.close();detail(id);
  },true);
  const q=dialog('Publier',[hint(g?.Genre==='equipe'?'Visible uniquement dans l’équipe '+g.Nom+'.':'Visible par tous les membres du Club'+(g?' dans '+g.Nom:'')+'.'),type,titre,tags,bloc,msg],[soumet]);
  async function champs(){
   const i=++token,k=type.value;blob=steps=null;bloc.replaceChildren();msg.textContent='';
   const prepare=async f=>{
    blob=null;bloc.querySelector('canvas')?.remove();msg.textContent='';
    const c=f instanceof HTMLCanvasElement?f:resized(await fileToCanvas(f,1920),1920);
    const b=await toBlob(c,k==='sticker'||!c._opaque?'image/png':'image/jpeg',.91);
    if(i!==token)return;
    if(b.size>5900000)throw Error('Choisis une image plus petite.');
    blob=b;bloc.querySelector('canvas')?.remove();bloc.append(resized(c,400));msg.textContent=poids(b)+' · image aplatie, sans les calques';
   };
   if(k==='image'||k==='sticker'){
    bloc.append(action('Choisir une image',async()=>{const [f]=await pickFiles(false);if(f)await prepare(f);}));
    if(k==='image'&&!selection){
     const projets=await listProjects();
     if(projets.length&&i===token){
      const sel=choix('Projet local',projets.map((r,j)=>[j,r.name]));
      bloc.append(sel,action('Utiliser ce projet',async()=>{
       const avant=new Map(bitmaps);
       try{
        const doc=utile(await lisProjet(projets[sel.value].id));
        if(i!==token||!q.open)return;
        const c=renderDoc(doc,Math.min(1,1920/Math.max(doc.w,doc.h)));
        await prepare(c);
        if(!titre.value) titre.value=doc.name.slice(0,45);
       }finally{for(const key of bitmaps.keys())if(!avant.has(key))bitmaps.delete(key);for(const [key,val] of avant)bitmaps.set(key,val);}
      }));
     }
    }
    if(k==='sticker'){
     const items=await myStickers();if(items.length&&i===token){
      const sel=choix('Mes stickers',items.map((_,j)=>[j,'Sticker '+(j+1)]));
      bloc.append(sel,action('Voir ce sticker',()=>prepare(items[sel.value].blob)));
     }
    }
   }else{
    const R=k==='replay'?await replaysLocaux():recettesLocales();if(i!==token)return;
    if(!R.length)return bloc.append(hint(k==='replay'?'Garde d’abord un Replay dans l’éditeur.':'Enregistre une recette dans Créer → Recettes.'));
    const sel=choix('Source',R.map((r,j)=>[j,r.n||r.nom]));
    const remplit=()=>{
     const r=R[sel.value];titre.value=r.n||r.nom;
     steps=k==='replay'?partageReplay(r.steps):recetteClub(r.L);
     msg.textContent='Étapes partagées · '+(steps.map(e=>e.n||ETAPES.find(x=>x.id===e.id)?.n).join(' → ')||'aucune compatible');
    };
    sel.onchange=remplit;remplit();bloc.append(sel,hint('Les médias, textes et styles copiés sont exclus. Seules les étapes affichées sont partagées.'));
   }
  }
  type.onchange=()=>champs().catch(e=>toast(e.message));await champs();
 }
 function carte(id,b){
  const g=S.groupes[b.Groupe],grand=focus===id;
  const entete=h('button.clubTitre',{type:'button',onclick:()=>detail(id)},b.Mime?h('img',{src:img(id),alt:'',loading:'lazy'}):h('small',{},label[b.Genre]+' · '+b.Etapes.length+' étapes'),h('b',{},b.Titre));
  const box=h('article.clubPost',{'data-genre':b.Genre},entete,h('small',{},nom(b.Auteur)+' · '+label[b.Genre]));
  if(!grand)return box;
  box.append(row(action(nom(b.Auteur),()=>voirAuteur(b.Auteur)),g&&action(g.Nom,()=>voirGroupe(b.Groupe)),...(b.Tags||[]).map(tag)),hint(date(b.Date)));
  const outils=row();box.append(outils);
  if(b.Mime){
   outils.append(action(selection?'Ajouter au projet':'Remixer',async()=>{
    const f=await fichier(id);d.close();await (selection||ouvre)([f]);
   },true));
   if(b.Genre==='sticker')outils.append(action('Garder le sticker',async()=>{await saveSticker(await fileToCanvas(await fichier(id)));toast('Ajouté à tes stickers.');}));
  }else{
   const rep=b.Genre==='replay',L=rep?partageReplay(b.Etapes):recetteClub(b.Etapes);
   if(!rep&&g?.Genre==='equipe'&&!selection)outils.append(action('Coéditer',async()=>{
    const {flux}=await import('./flux.js');
    const headers={'X-Art-Compte':u};
    flux(null,{L,revision:b.Revision,lire:async()=>(await appel('?flux='+encodeURIComponent(id),{headers})).json(),
     enregistre:async(L,Revision)=>{
      await appel('',{method:'POST',headers,body:JSON.stringify({Action:'flux',ID:id,Revision,Etapes:L})});
      return Revision+1;
     }});
   }));
   box.append(hint(L.map(e=>e.n||ETAPES.find(x=>x.id===e.id)?.n).join(' → ')));
   outils.append(action(rep?'Importer le Replay':'Importer la recette',async()=>{
    if(rep)await importeReplay(b.Titre,L);else recoisRecette(b.Titre,L);
    toast(rep?'Disponible dans Replay.':'Disponible dans Créer → Recettes.');
   },true));
  }
  outils.append(action('Copier le lien',async()=>{try{await navigator.clipboard.writeText(lienVers(id));toast('Lien copié pour les membres autorisés.');}catch{const t=champ('Lien',500,lienVers(id));box.append(t);t.select();}}));
  if(g?.Genre==='concours'){
   box.append(hint(Object.keys(b.Votes).length+' vote(s)'+(g.Gagnant===id?' · 🏆 Lauréat':'')));
   if(!g.Gagnant&&g.Membres[u]&&b.Auteur!==u)outils.append(action(b.Votes[u]?'Retirer mon vote':'Voter',()=>change({Action:'vote',ID:id})));
   if(!g.Gagnant&&g.Auteur===u)outils.append(action('Attribuer le prix',()=>confirme('Clore le concours','Le trophée sera attribué à « '+b.Titre+' ». Les votes seront clos.','Décerner le trophée',()=>change({Action:'prix',ID:id}))));
  }
  if(b.Auteur===u||g?.Auteur===u)outils.append(action('Retirer',()=>confirme('Retirer cette publication ?','Ses commentaires et votes seront aussi supprimés.','Retirer du Club',async()=>{await envoi({Action:'retirer',ID:id});retour();})));
  const saisie=champ('Commentaire',280),cible=row();let parent='';
  for(const m of b.Commentaires||[]){
   const orig=b.Commentaires.find(x=>x.ID===m.Parent);
   box.append(h('div.clubCom',{},h('b',{},nom(m.Auteur)),orig&&h('small',{},' ↳ '+nom(orig.Auteur)+' · '+orig.Texte.slice(0,50)),h('p',{},m.Texte),action('Répondre',()=>{
    parent=m.ID;cible.replaceChildren(action('À '+nom(m.Auteur)+' ×',()=>{parent='';cible.replaceChildren();}));saisie.focus();
   })));
  }
  box.append(cible,saisie,action('Commenter',()=>change({Action:'commenter',ID:id,Texte:saisie.value,Parent:parent})));
  return box;
 }
 function catalogue(){
  const q=champ('Rechercher une création ou un pseudo',80,recherche);
  const items=liste(),grid=h('.clubGrid'),people=row(),tags=row();
  q.placeholder='Création, pseudo ou hashtag';
  const filtreType=choix('Catégorie',[['','Tous les contenus'],...Object.entries(label).slice(0,4)]);
  const tendances=onglet==='Tendances',counts=new Map();
  const publicables=items.filter(([,b])=>!prive(b));
  const recent=b=>b.Date>Date.now()-7*86400000;
  for(const [,b] of publicables)if(recent(b))for(const t of new Set(b.Tags||[]))counts.set(t,(counts.get(t)||0)+1);
  if(auteur)zone.append(h('h3',{},nom(auteur)),hint(S.profils[auteur]?.Bio||''),auteur!==u?suivre(auteur):action('Modifier le profil',()=>affiche('Profil')));
  if(groupe)panneauGroupe();
  if(filtre)zone.append(row(h('b',{},filtre),suivre(filtre)));
  if(!auteur&&!groupe&&!filtre&&tendances){
   zone.append(hint('Sept derniers jours · hashtags par nombre de publications et collections par activité.'),tags);
   for(const [t,n] of [...counts].sort((a,b)=>b[1]-a[1]).slice(0,12))tags.append(action(t+' · '+n,()=>tag(t)));
  }
  const extrait=()=>{
   recherche=q.value;
   const cle=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
   const contient=s=>cle(s).includes(cle(recherche.trim()));
   people.replaceChildren();
   if(!groupe&&!auteur&&!filtre&&(recherche.trim()||onglet==='Fil')){
    for(const [id,p] of entries(S.profils))if(recherche.trim()?contient(p.Nom):suit(id))people.append(action(p.Nom,()=>voirAuteur(id)));
    if(!recherche.trim())for(const [k] of entries(S.abos))if(k.startsWith('#'))people.append(tag(k));
   }
   let L=(groupe?items:publicables).filter(([,b])=>{
    if(auteur&&b.Auteur!==auteur||groupe&&b.Groupe!==groupe||filtre&&!b.Tags?.includes(filtre))return false;
    if(!groupe&&!auteur&&!filtre){
     if(onglet==='Fil'&&!(suit(b.Auteur)||b.Tags?.some(suit)||S.groupes[b.Groupe]?.Membres[u]))return false;
     if(tendances&&!recent(b))return false;
     if(onglet==='Bibliothèque'&&!b.Mime)return false;
    }
    return (!filtreType.value||filtreType.value===b.Genre)&&contient([b.Titre,nom(b.Auteur),...(b.Tags||[])].join(' '));
   });
   if(tendances){
    const score=b=>(b.Commentaires?.length||0)+entries(b.Votes).length+(b.Tags||[]).reduce((s,t)=>s+(counts.get(t)||0),0);
    L.sort((a,b)=>score(b[1])-score(a[1]));
   }
   grid.replaceChildren(...L.map(([id,b])=>carte(id,b)));
   if(!L.length)grid.append(hint(onglet==='Fil'?'Suis un créateur ou un hashtag dans Découvrir.':'Aucune publication ici.'));
  };
  q.oninput=filtreType.onchange=extrait;
  zone.append(q,people,filtreType,grid);extrait();
 }
 const activite=()=>notesDe(S,u);
 async function coffre(t){
  const et=await (await appel('coffre?etat',{headers:{'X-Art-Compte':u}})).json();
  if(t!==tour)return;
  const revision=et.version,stat=h('p.meta',{role:'status'});
  const entetes={'X-Revision':revision,'X-Art-Compte':u};
  zone.append(h('h3',{},'Mon coffre privé'),hint(et.taille?poids(et.taille)+' · '+date(revision):'Aucune sauvegarde en ligne.'),
   hint('Une archive par compte, jusqu’à '+Math.round(et.quota/1048576)+' Mio. Elle comprend tous les projets, montages, stickers, polices et réglages de ce navigateur. Vérifie le compte sur un appareil partagé.'),
   hint('Synchroniser fusionne les projets et montages par date de modification puis envoie le résultat. Les suppressions locales ne se propagent pas. Les réglages existants sont conservés.'));
  const transfere=async mode=>{
   stat.textContent='Transfert en cours…';
   try{
    if(mode==='supprimer')await appel('coffre',{method:'DELETE',headers:entetes});
    else{
     if(et.taille&&mode!=='envoyer'){
      const r=await appel('coffre',{headers:entetes});
      if(r.headers.get('X-Revision')!==revision)throw Error('Archive modifiée, actualise le Club.');
      await restaure(await r.blob());await actualise?.();
     }
     if(mode!=='recevoir'){
      await listProjects();await import('./depot.js').then(m=>m.tout('montages'));
      const {blob}=await sauvegarde();
      if(blob.size>et.quota)throw Error('Archive de '+poids(blob)+' : ton coffre est limité à '+Math.round(et.quota/1048576)+' Mio.');
      await appel('coffre',{method:'PUT',body:blob,headers:entetes});
     }
    }
    peint();toast('Opération terminée.');
   }finally{stat.textContent='';}
  };
  zone.append(row(action('Synchroniser',()=>confirme('Synchroniser les deux copies ?','La fusion peut remplacer une version plus ancienne. Tous les projets locaux seront transférés sur ton compte.','Fusionner et envoyer',()=>transfere('sync')),true),
    action('Sauvegarder',()=>confirme('Enregistrer sur le serveur ?','L’archive actuelle du coffre sera remplacée par les données locales.','Envoyer la sauvegarde',()=>transfere('envoyer'))),
    et.taille>0&&action('Restaurer',()=>confirme('Restaurer sur cet appareil ?','Les versions plus récentes du coffre remplacent les plus anciennes ici.','Restaurer les projets',()=>transfere('recevoir'))),
    et.taille>0&&action('Supprimer du serveur',()=>confirme('Vider le coffre ?','Seule l’archive en ligne sera supprimée.','Effacer l’archive',()=>transfere('supprimer')))),stat);
 }
 const tabs=['Découvrir','Fil','Tendances','Bibliothèque','Groupes','Campagnes','Activité','Profil','Coffre'];
 function peint(){
  const t=++tour;zone.replaceChildren();
  const notes=activite(),key='clubLu-'+u;
  const bar=rail((selection?['Bibliothèque','Découvrir','Groupes']:tabs).map(n=>{
   const b=action(n,()=>affiche(n));b.setAttribute('aria-pressed',String(n===onglet));return b;
  }),'clubTabs');
  nav.replaceChildren(bar);
  const retourBtn=action('Retour',()=>{if(focus){focus='';peint();}else retour();});
  nav.append(row((focus||auteur||groupe||filtre)&&retourBtn,!selection&&action('Publier',()=>publier(),true),action('Actualiser',async()=>{await charge();peint();})));
  const nonLus=notes.filter(([a])=>a>Number(localStorage[key]||0)).length;
  etat.textContent=onglet!=='Activité'&&nonLus?nonLus+' nouvelle(s) notification(s)':S.profils[u]?.Nom||'Lecture · crée un profil pour participer';
  if(focus)zone.append(S.billets[focus]?carte(focus,S.billets[focus]):hint('Publication absente ou privée.'));
  else if(groupe||auteur||filtre)catalogue();
  else if(onglet==='Profil')profil();
  else if(onglet==='Groupes')creationGroupe();
  else if(onglet==='Campagnes')campagnesClub(zone,{S,u,nom,envoi,change,action,champ,choix,hint,row,confirme,detail,voirAuteur,peint,profil:()=>{toast('Crée d’abord ton profil.');affiche('Profil');}});
  else if(onglet==='Activité'){
   localStorage[key]=String(notes[0]?.[0]||0);
   if(!notes.length)zone.append(hint('Les nouvelles des abonnements, commentaires, réponses, prix et campagnes apparaîtront ici.'));
   for(const [a,id,txt] of notes)zone.append(action(date(a)+' · '+txt,()=>id?detail(id):affiche('Campagnes')));
  }else if(onglet==='Coffre')coffre(t).catch(e=>{etat.textContent=e.message;});
  else catalogue();
  d.querySelector('.dbody').scrollTop=0;
  const active=bar.querySelector('[aria-pressed=true]');if(active)bar.scrollLeft=Math.max(0,active.offsetLeft-bar.offsetLeft-30);
 }
 d.onclosed=()=>actualise?.();
 try{await charge();if(par==='moi')auteur=u;peint();if(publie)publier();}catch{etat.textContent='Le Club est disponible sur une instance Art connectée avec le serveur à jour.';}
}
