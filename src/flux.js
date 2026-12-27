import { h,pill,dialog,toast,pickFiles,seg } from './ui.js';
import { fileToCanvas,resized,toBlob,loadDoc,docFromCanvas,clone } from './state.js';
import { ETAPES,joue,recetteClub,recettesLocales,recoisRecette } from './serie.js';
import { telecharge } from './fichier.js';
import { zip } from './zip.js';

const ligne=(...L)=>h('.row.wrap',{},...L);
const outil=id=>ETAPES.find(x=>x.id===id);
const etape=(id,v)=>recetteClub([{id,o:{v}}])[0];
const noms=L=>L.map(x=>outil(x.id).n).join(' → ')||'Original';
const lire=()=>{try{return JSON.parse(localStorage.artFlux||'[]').slice(0,20);}catch{return [];}};
const commandes=[
 ['débruite','grain'],['corrige le flou','deflou'],['améliore','auto'],['colorise','colorise'],['détoure','fond'],['cadre','cadre'],
 ['noir et blanc','nb'],['carré','ratio','1'],['portrait','ratio','.8'],['fond blanc','couleur','#ffffff'],['fond noir','couleur','#111214'],
 ['dépixelise','depixel'],['restaure les visages','restovis'],['nuit étoilée','tableau','nuit'],['la vague','tableau','vague'],['masque les visages','visages']
];
const normalise=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[.!?]/g,'').trim();
/** Étapes demandées par une phrase guidée, ou null si un morceau n’est pas compris. */
export function comprend(q){
 const A=normalise(q).split(/\s*(?:,|;|\bpuis\b|\bet\b(?! blanc))\s*/).map(s=>commandes.find(([mot])=>normalise(mot)===s));
 return A.length&&A.every(Boolean)?A.map(([,id,v])=>etape(id,v)):null;
}
export const motsCompris=commandes.map(c=>c[0]);
export function flux(ouvre, equipe){
 const choix=h('select.search',{'aria-label':'Outil ou modèle'},ETAPES.filter(e=>!['style','agrandit'].includes(e.id)).map(e=>h('option',{value:e.id},e.n)));
 const etapes=h('.fgraph'),etat=h('p.meta',{role:'status'}),vue=h('.fvue'),chat=h('.fchat'),cmd=h('input.search',{'aria-label':'Consigne',placeholder:'Ex. débruite puis améliore',maxLength:200});
 const boutons=h('.row.wrap'),suite=h('.pzone'),partage=h('.row.wrap');
 let photo,resultats=[],P=[equipe?recetteClub(equipe.L):[],[]],index=0,histoire=[],session=Date.now(),occupe=false,revision=equipe?.revision||0,dirty=false,transfert=false,cycle=0;
 const titre=()=>histoire[0]?.q?.slice(0,45)||noms(P[0]).slice(0,45);
 const exporte=()=>({version:1,session,nom:titre(),P,histoire});
 function conserve(){
  if(equipe)return;
  try{localStorage.artFlux=JSON.stringify([exporte(),...lire().filter(x=>x.session!==session)].slice(0,20));}catch{etat.textContent='Historique local plein.';}
 }
 function historique(){
  const l=lire(),box=h('.pzone');
  const q=dialog('Mes sessions',box);
  function peint(){box.replaceChildren(...l.map((x,i)=>ligne(pill(x.nom,()=>{charge(x);q.close();}),pill('Supprimer',()=>{l.splice(i,1);localStorage.artFlux=JSON.stringify(l);peint();}))),!l.length&&h('p.hint',{},'Aucune session enregistrée.'));}
  peint();
 }
 function charge(x){
  if(x?.version!==1||!Array.isArray(x.P)||!Array.isArray(x.histoire))throw Error('Session Art invalide.');
  P=[0,1].map(i=>recetteClub(x.P[i]).filter(s=>s.id!=='agrandit'));
  histoire=x.histoire.slice(-40).map(m=>({q:String(m.q).slice(0,200),a:String(m.a).slice(0,500)}));
  index=0;session=Number(x.session)||Date.now();modifie();
 }
 function dialogue(){
  chat.replaceChildren(...histoire.flatMap(m=>[h('b',{},m.q),h('p',{},m.a)]));chat.scrollTop=chat.scrollHeight;
 }
 function modifie(){
  cycle++;resultats=[];vue.replaceChildren();boutons.replaceChildren();etat.textContent=photo?'Photo prête.':'Choisis une photo pour le rendu.';
  dessine();dialogue();conserve();
  if(equipe){dirty=true;enregistre();}
 }
 async function enregistre(){
  if(transfert||!dirty)return;
  transfert=true;dirty=false;
  try{revision=await equipe.enregistre(P[0],revision);etat.textContent='Étapes partagées · version '+revision;}
  catch(e){dirty=false;etat.textContent=e.message;revision=-1;}
  finally{transfert=false;if(dirty)enregistre();}
 }
 async function actualise(){
  if(!equipe||transfert||dirty||occupe||!d.open)return;
  try{
   const b=await equipe.lire();
   if(transfert||dirty||occupe||!d.open||b.Revision===revision)return;
   P[0]=recetteClub(b.Etapes);revision=b.Revision;cycle++;resultats=[];vue.replaceChildren();boutons.replaceChildren();dessine();etat.textContent='Actualisé par l’équipe · version '+revision;
  }catch(e){etat.textContent=e.message;}
 }
 function dessine(){
  const L=P[index],noeuds=L.map((s,i)=>{
   const e=outil(s.id),move=delta=>{const j=i+delta;if(j<0||j>=L.length)return;[L[i],L[j]]=[L[j],L[i]];modifie();};
   const ctl=e.r?.(s.o,modifie);
   return h('.fnode',{},h('b',{},(i+1)+' · '+e.n),ctl,ligne(i>0&&pill('↑',()=>move(-1)),i<L.length-1&&pill('↓',()=>move(1)),pill('Retirer',()=>{L.splice(i,1);modifie();})));
  });
  etapes.replaceChildren(...(equipe?[]:[seg(['Branche A','Branche B'].map((label,id)=>({label,id})),index,i=>{index=i;dessine();})]),h('small',{},'Source → '+noms(L)),...noeuds);
 }
 const traite=async(fn)=>{
  if(occupe)return;occupe=true;corps.inert=true;
  try{await fn();}catch(e){etat.textContent=e.message;}finally{occupe=false;corps.inert=false;}
 };
 async function rendu(){
  if(!photo){etat.textContent='Choisis une photo.';return;}
  const tour=cycle,sorties=[];
  for(const [i,L] of P.entries()){
   if(i&&(!L.length||equipe))continue;
   const r=await joue(photo,L,n=>{etat.textContent=String.fromCharCode(65+i)+' · '+n;});
   if(!d.open||tour!==cycle)return;sorties.push(r);
  }
  resultats=sorties;
  vue.replaceChildren(...sorties.map((c,i)=>{
   const nom=i?'B':'A',mini=document.createElement('canvas'),k=Math.min(1,640/Math.max(c.width,c.height));
   mini.width=c.width*k;mini.height=c.height*k;mini.getContext('2d').drawImage(c,0,0,mini.width,mini.height);
   return h('figure',{},mini,h('figcaption',{},nom+' · '+noms(P[i])),ligne(ouvre&&pill('Modifier '+nom,()=>{loadDoc(docFromCanvas(c,'Atelier '+nom));d.close();ouvre();}),pill('PNG '+nom,async()=>telecharge(await toBlob(c),'art-'+nom+'.png'))));
  }));
  boutons.replaceChildren(sorties.length===2?pill('Les deux en ZIP',()=>traite(async()=>{
   const z=zip();for(const [i,c] of resultats.entries())await z.ajoute((i?'B':'A')+'.png',await toBlob(c));telecharge(z.fin(),'variantes.zip');
  })):'');
  etat.textContent='Rendu terminé.';vue.scrollIntoView({block:'nearest'});
 }
 const demande=()=>traite(async()=>{
  const q=cmd.value.trim();if(!q)return;cmd.value='';
  const t=normalise(q),L=P[index];let a='',execute=false;
  if(t==='annule') {L.pop();execute=true;}
  else if(t==='recommence'){L.length=0;execute=true;}
  else if(t==='aide')a=commandes.map(c=>c[0]).join(', ')+', annule, recommence, bilan.';
  else if(t==='bilan'&&photo){
   const c=resized(photo,100),p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let m=0,v=0;for(let i=0;i<p.length;i+=4){const x=(p[i]+p[i+1]+p[i+2])/3;m+=x;v+=x*x;}m*=4/p.length;
   a=(m<95?'Photo sombre.':m>178?'Photo claire.':'Lumière équilibrée.')+(Math.sqrt(v*4/p.length-m*m)<46?' Contraste faible. Essaie « améliore ».':' Essaie « portrait » ou « carré » pour recadrer.');
  }else{
   const actions=comprend(q);
   if(actions&&actions.length+L.length<=12){L.push(...actions);execute=true;}
   else a='Tape « aide » pour les consignes disponibles. Douze étapes maximum.';
  }
  histoire.push({q,a:a||'Branche '+(index?'B':'A')+' · '+noms(L)});histoire=histoire.slice(-40);
  if(execute){modifie();if(photo)await rendu();}else{dialogue();conserve();}
 });
 cmd.onkeydown=e=>{if(e.key==='Enter')demande();};
 const source=pill('Choisir une photo',async()=>{
  const [f]=await pickFiles(false);if(!f)return;
  await traite(async()=>{photo=await fileToCanvas(f,1920);vue.replaceChildren(resized(photo,300));boutons.replaceChildren();etat.textContent=f.name+' · '+photo.width+' × '+photo.height;});
 });
 const importer=async()=>{const [f]=await pickFiles(false,'.json');if(f)traite(async()=>{if(f.size>100000)throw Error('Session trop grande.');charge({...JSON.parse(await f.text()),session:Date.now()});});};
 const recette=()=>{const l=recettesLocales(),q=dialog('Réutiliser une recette',l.length?l.map(r=>pill(r.nom,()=>{P[index]=recetteClub(r.L).filter(s=>s.id!=='agrandit');modifie();q.close();})):hint('Enregistre une recette dans Créer → Recettes.'));};
 function hint(t){return h('p.hint',{},t);}
 if(!equipe)partage.append(pill('Mes sessions',historique),pill('Exporter la session',()=>telecharge(new Blob([JSON.stringify(exporte())],{type:'application/json'}),'session-art.json')),pill('Importer',importer),pill('Nouvelle session',()=>{session=Date.now();P=[[],[]];index=0;histoire=[];modifie();}));
 suite.append(hint('Assistant local à commandes guidées. Essaie « bilan », « débruite puis améliore » ou « aide ».'),chat,cmd,ligne(pill('Envoyer',demande),pill('Aide',()=>{cmd.value='aide';demande();})));
 const corps=h('.fbody',{},ligne(source,pill('Calculer',()=>traite(rendu),{cls:'solid'})),etat,vue,boutons,
  equipe&&hint('Les étapes sont synchronisées avec l’équipe. Chaque membre choisit sa photo localement.'),
  etapes,ligne(choix,pill('Ajouter',()=>{if(P[index].length>=12)return toast('Douze étapes maximum.');P[index].push(etape(choix.value));modifie();})),
  !equipe&&ligne(pill('Comparer deux IA',()=>{P=[[etape('grain')],[etape('deflou')]];index=0;modifie();if(photo)traite(rendu);}),pill('Amélioration IA',()=>{P=[[etape('grain'),etape('auto')],[]];index=0;modifie();if(photo)traite(rendu);}),pill('Variantes de style',()=>{P=[[etape('tableau','vague')],[etape('tableau','nuit')]];index=0;modifie();if(photo)traite(rendu);})),
  ligne(pill('Ouvrir une recette',recette),pill('Garder la branche',()=>{if(P[index].length){recoisRecette(noms(P[index]).slice(0,45),P[index]);toast('Recette enregistrée.');}})),
  !equipe&&suite,!equipe&&hint('Historique local. Le fichier de session inclut les messages et les deux branches, sans la photo.'),partage);
 const d=dialog(equipe?'Atelier partagé':'Atelier de retouche',corps);
 d.classList.add('atelierFlux');dessine();
 if(equipe){const timer=setInterval(actualise,1600);d.onclosed=()=>clearInterval(timer);}
}
