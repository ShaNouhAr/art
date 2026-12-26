// Prolonge uniquement le pourtour. Le rendu sert de contexte à MI-GAN,
// les calques du projet restent éditables au-dessus du nouveau fond.
import { def, startTool, refresh } from '../editor.js';
import { ed, uid, bmp, clone, mkCanvas, addBitmap, newLayer, bitmaps } from '../state.js';
import { h, seg, dial, pill, toast } from '../ui.js';
import { renderDoc } from '../render.js';
import { fit } from '../stage.js';
import { erase, cutout } from '../ai.js';

def({ id: 'extend', label: 'Étendre IA', icon: 'ph:frame-corners', open() {
  const base = clone(ed.doc);
  if (!base.layers.length || base.collage) return toast('Ouvre une photo hors collage pour étendre ses bords.');
  const { w, h: height } = base;
  let axis = 'all', amount = 12, pending = false, closed = false, id, rect, size;
  const preview = () => {
    if (id) bitmaps.delete(id);
    id = null;
    const dx = axis === 'y' ? 0 : Math.ceil(w * amount / 100);
    const dy = axis === 'x' ? 0 : Math.ceil(height * amount / 100);
    const d = clone(base);
    d.w += dx * 2; d.h += dy * 2;
    for (const l of d.layers) { l.x += dx; l.y += dy; }
    rect = { dx, dy };
    size.textContent = d.w + ' × ' + d.h + ' px';
    ed.doc = d; ed.sel = null; fit();
  };
  const generate = async () => {
    if (pending) return false;
    if (id) return true;
    const d = ed.doc, { dx, dy } = rect;
    if (d.w * d.h > 16.7e6 || Math.max(d.w,d.h) > 8192) {
      toast('Image trop grande. Réduis la marge ou la taille de la photo.'); return false;
    }
    pending = true;
    try {
      // MI-GAN reconstruit mieux une zone entourée de texture. Prolonger
      // d'abord par réflexion puis reconstruire la jonction sur les 4 bords.
      const scale = Math.min(1, 1200 / Math.max(d.w,d.h));
      const image = renderDoc({ ...base, border: null, frame: null }, scale, { full: 'export', matte: '#fff' });
      const W=image.width,H=image.height,X=dx?Math.max(1,Math.round(dx*scale)):0,Y=dy?Math.max(1,Math.round(dy*scale)):0;
      const px=X+40,py=Y+40;
      const src=mkCanvas(W+2*px,H+2*py), mask=mkCanvas(src.width,src.height);
      const x=src.getContext('2d'),m=mask.getContext('2d');
      src._opaque=true;
      for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
        x.setTransform(i ? -1:1,0,0,j ? -1:1,px+(i===1?2*W:0),py+(j===1?2*H:0));
        x.drawImage(image,0,0);
      }
      m.fillRect(px-X,py-Y,W+2*X,H+2*Y);
      m.clearRect(px,py,W,H);
      const out = await erase(src,mask,'Extension des bords…');
      if (closed || ed.doc !== d || !out) return false;
      const result=mkCanvas(d.w,d.h),ctx=result.getContext('2d');
      ctx.drawImage(out,px-X,py-Y,W+2*X,H+2*Y,0,0,d.w,d.h);
      ctx.clearRect(dx,dy,w,height);
      id = addBitmap(result);
      d.layers.unshift(newLayer('image',{ bmp:id, name:'Extension IA', locked:true, x:d.w/2, y:d.h/2, w:d.w, h:d.h }));
      fit(); return true;
    } finally { pending = false; }
  };
  startTool({ title:'Étendre IA', compare:false, body(el) {
    size = h('span.hint');
    el.append(seg([{id:'all',label:'Tous les côtés'},{id:'x',label:'Largeur'},{id:'y',label:'Hauteur'}],axis,v=>{axis=v;preview();}),
      dial({label:'Marge par côté',min:3,max:30,value:amount,def:12,unit:' %',oninput:v=>{amount=v;preview();}}),
      h('.row',{},size,pill('Prévisualiser',()=>generate().catch(e=>{if(!e.cancelled)toast(e.message)}),{icon:'ph:sparkle'})));
    preview();
  }, apply:generate, done(ok) {
    closed = true;
    if (!ok && id) bitmaps.delete(id);
    requestAnimationFrame(()=>fit());
  } });
} });

// Séparer un premier plan et reconstruire ce qu'il cachait.
def({ id:'separate', label:'Séparer', icon:'ph:stack-plus', needs:'image', async open(photo) {
  if(photo.slot || photo.mask || photo.tex || photo.flare) return toast('Choisis une photo sans masque hors collage.');
  const doc = ed.doc, src = bmp(photo.bmp);
  try {
    const mask = await cutout(src);
    if(doc!==ed.doc) return;
    if(mask._weak) return toast('Sujet difficile à distinguer. Essaie une photo avec un premier plan plus net.');
    const hole=mkCanvas(mask.width,mask.height), x=hole.getContext('2d');
    // Inclure les mèches et le halo du contour dans la zone reconstruite.
    const radius=Math.max(3,Math.round(Math.min(mask.width,mask.height)*.012));
    x.drawImage(mask,0,0);
    for(let i=0;i<16;i++){
      const angle=Math.PI*i/8;
      x.drawImage(mask,Math.cos(angle)*radius,Math.sin(angle)*radius);
    }
    const background=await erase(src,hole,'Reconstruction derrière le sujet…');
    if(!background || doc!==ed.doc) return;
    const subject={...clone(photo),id:uid(),base:false,locked:false,mask:addBitmap(mask),name:'Sujet'};
    startTool({title:'Séparer',body(el){
      photo.bmp=addBitmap(background,src._opaque); photo.name='Fond reconstruit';
      doc.layers.splice(doc.layers.indexOf(photo)+1,0,subject);
      el.append(h('p.hint',{},'Applique pour déplacer le sujet et modifier le fond séparément.'),
        seg([{id:'all',label:'Ensemble'},{id:'front',label:'Sujet'},{id:'back',label:'Fond'}],'all',mode=>{
          photo.hidden=mode==='front';subject.hidden=mode==='back';refresh();
        }));
      refresh();
    },apply(){photo.hidden=subject.hidden=false; ed.sel=subject.id;}});
  } catch(e){if(!e.cancelled)toast('Séparation impossible. '+e.message);}
} });
