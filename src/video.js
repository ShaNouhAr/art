// Montage local d'un clip. L'aperçu et l'export utilisent le même canevas.
import { h, dialog, pill, pickFiles, seg, toast } from './ui.js';
import { propre, telecharge } from './fichier.js';

const clock = t => Math.floor(t/60) + ' min ' + (t%60).toFixed(1).replace('.',',') + ' s';
const choices = (values, fn) => seg(values.map(([id,label])=>({id,label})),values[0][0],fn);

export async function video(openPhoto) {
  const [file] = await pickFiles(false,'video/*');
  if (!file) return;
  const name = propre(file.name.replace(/\.[^.]+$/,''));
  const url = URL.createObjectURL(file), v = h('video',{ playsInline:true, preload:'auto' });
  const canvas = h('canvas'), ctx = canvas.getContext('2d',{alpha:false});
  let from=0, to=0, speed=1, ratio=0, filter='none', flip=false, audio, destination;
  let recorder, frame, exporting=false, abort=false, closed=false, ready=false;
  const status=h('p.hint',{'aria-live':'polite'},'Chargement de la vidéo…');
  const controls=h('fieldset.clipControls',{disabled:true});
  const message = e => { status.textContent=e.message || String(e); };
  const time=h('output'), scrub=h('input',{type:'range',min:0,step:.01,value:0,'aria-label':'Position'});
  const text=h('input.search',{placeholder:'Titre sur la vidéo',maxLength:90,'aria-label':'Titre sur la vidéo'});
  const mute=h('input',{type:'checkbox'}), mirror=h('input',{type:'checkbox'});
  // Repères dans le temps de la vidéo source, même après découpe et changement de vitesse.
  let cues=[], bitrate=6000000;
  const subtitles=pill('Sous-titres SRT ou VTT',async()=>{
    if(cues.length){cues=[];subtitles.textContent='Sous-titres SRT ou VTT';paint();return;}
    v.pause();
    const [f]=await pickFiles(false,'.srt,.vtt,text/vtt,application/x-subrip');
    if(!f || closed)return;
    if(f.size>5000000)return message('Fichier de sous-titres trop volumineux.');
    const seconds=s=>s.replace(',','.').split(':').reduce((n,t)=>n*60+Number(t),0);
    try {
      for(const block of (await f.text()).replace(/\r/g,'').split(/\n\s*\n/)){
        const lines=block.split('\n'), i=lines.findIndex(l=>l.includes('-->'));
        if(i<0)continue;
        const [a,b]=lines[i].trim().split(/\s*-->\s*/);
        const start=seconds(a),end=seconds(b.split(/\s/)[0]);
        const label=lines.slice(i+1).join(' ').replace(/<[^>]*>/g,'').trim();
        if(label && end>start && start>=0)cues.push({start,end,label});
      }
      if(!cues.length)return message('Aucun sous-titre lisible.');
      subtitles.textContent='Retirer les sous-titres ('+cues.length+')';paint();
    }catch(e){message(e);}
  });
  const play=pill('Lire',async()=>{
    if(!v.paused) return v.pause();
    if(v.currentTime<from || v.currentTime>=to-.025) v.currentTime=from;
    try { await audio?.resume(); await v.play(); } catch(e){message(e);}
  });
  const save=pill('Exporter',record,{cls:'solid big'}), stop=pill('Annuler l’export',cancel,{cls:'big'});
  const photo=pill('Extraire la photo',()=>{
    v.pause(); paint();
    canvas.toBlob(blob=>{
      if(!blob || closed) return;
      dlg.close(); openPhoto([new File([blob],name+'.png',{type:'image/png'})]);
    });
  },{cls:'big'});
  save.disabled=photo.disabled=stop.hidden=true;
  const dlg=dialog('Montage vidéo',[h('.clipPreview',{},canvas),status,controls],[photo,save,stop]);
  dlg.classList.add('clip');
  function paint() {
    if(!ready || v.readyState<2) return;
    const W=v.videoWidth,H=v.videoHeight,r=ratio||W/H,w=Math.min(W,H*r),hh=w/r;
    const k=Math.min(1,1920/Math.max(w,hh)),cw=Math.max(2,2*Math.round(w*k/2)),ch=Math.max(2,2*Math.round(hh*k/2));
    if(canvas.width!==cw || canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
    ctx.save();ctx.filter=filter;
    if(flip){ctx.translate(cw,0);ctx.scale(-1,1);}
    ctx.drawImage(v,(W-w)/2,(H-hh)/2,w,hh,0,0,cw,ch);ctx.restore();
    if(text.value.trim()){
      const scale=Math.min(cw,ch);
      ctx.font='700 '+Math.round(scale*.078)+'px Onest, sans-serif';ctx.textAlign='center';
      ctx.fillStyle='white';ctx.lineWidth=scale*.009;ctx.lineJoin='round';ctx.strokeStyle='#000b';
      ctx.strokeText(text.value,cw/2,ch*(cues.length ? .16 : .88),cw*.9);ctx.fillText(text.value,cw/2,ch*(cues.length ? .16 : .88),cw*.9);
    }
    const cue=cues.find(c=>c.start<=v.currentTime && c.end>v.currentTime);
    if(cue){
      const size=Math.max(10,Math.round(Math.min(cw,ch)*.052));
      ctx.font='600 '+size+'px Onest, sans-serif';ctx.textAlign='center';
      const lines=[''];
      for(const word of cue.label.split(/\s+/)){
        const line=lines.at(-1);
        if(line && ctx.measureText(line+' '+word).width>cw*.88)lines.push(word);
        else lines[lines.length-1]=(line+' '+word).trim();
      }
      const y=ch*.95-(lines.length-1)*size*1.24;
      lines.forEach((l,i)=>{
        const w=Math.min(cw*.88,ctx.measureText(l).width)+size*.5, top=y+i*size*1.24;
        ctx.fillStyle='#000b';ctx.fillRect((cw-w)/2,top-size,w,size*1.25);
        ctx.fillStyle='#fff';ctx.fillText(l,cw/2,top,cw*.88);
      });
    }
    scrub.value=v.currentTime;
    time.textContent=clock(v.currentTime);
  }
  function tick(){
    paint();
    if(exporting) status.textContent='Export en cours · '+Math.min(100,Math.max(0,Math.round(100*(v.currentTime-from)/(to-from))))+' %';
    if(v.currentTime>=to || v.ended){
      v.pause();
      if(recorder?.state==='recording') recorder.stop();
    } else if(!v.paused) frame=requestAnimationFrame(tick);
  }
  function range(label, initial, change){
    const value=h('output',{},clock(initial)), input=h('input',{type:'range',min:0,max:v.duration,step:.01,value:initial,'aria-label':label});
    input.oninput=()=>{
      v.pause();const t=change(+input.value);input.value=t;value.textContent=clock(t);v.currentTime=t;
      summary();
    };
    return h('label.clipLine',{},label,input,value);
  }
  function summary(){status.textContent='Durée finale · '+clock((to-from)/speed);}
  v.onloadeddata=()=>{
    if(ready || closed)return;
    if(v.duration===Infinity && !v.dataset.probed){
      v.dataset.probed='1';
      v.addEventListener('seeked',()=>{v.currentTime=0;v.onloadeddata();},{once:true});
      v.currentTime=1e9;return;
    }
    if(!Number.isFinite(v.duration)||v.duration<=0) return message('Durée inconnue. Choisis une vidéo avec une durée définie.');
    ready=true;to=v.duration;scrub.max=to;
    const gap=Math.min(.1,to);
    controls.append(h('.clipLine',{},play,scrub,time),
      range('Début',0,t=>from=Math.min(t,to-gap)),range('Fin',to,t=>to=Math.max(t,from+gap)),
      choices([[0,'Original'],[1,'Carré'],[9/16,'9:16'],[16/9,'16:9']],r=>{ratio=r;paint();}),
      choices([[1,'×1'],[.5,'×0,5'],[1.5,'×1,5'],[2,'×2']],s=>{v.playbackRate=speed=s;summary();}),
      choices([['none','Naturel'],['grayscale(1)','N&B'],['sepia(.8)','Sépia'],['saturate(1.7)','Vif']],f=>{filter=f;paint();}),
      h('.row.wrap',{},h('label',{},mute,' Couper le son'),h('label',{},mirror,' Miroir')),text,subtitles,
      choices([[6000000,'Qualité élevée'],[2500000,'Standard'],[900000,'Compact']],n=>{bitrate=n;}));
    controls.disabled=photo.disabled=false;
    save.disabled=!window.MediaRecorder || !canvas.captureStream;
    summary();paint();
    if(save.disabled)message('Export indisponible sur ce navigateur. Tu peux extraire une photo.');
  };
  v.onerror=()=>{if(!closed){cancel();message('Vidéo illisible. Essaie un MP4 ou un WebM compatible.');}};
  v.onplay=()=>{play.textContent='Pause';cancelAnimationFrame(frame);tick();};
  v.onpause=()=>{play.textContent='Lire';};
  v.onended=tick;v.onseeked=paint;
  scrub.oninput=()=>{v.pause();v.currentTime=+scrub.value;};
  mute.onchange=()=>{v.muted=mute.checked;};
  mirror.onchange=()=>{flip=mirror.checked;paint();};
  text.oninput=paint;
  function cancel(){
    abort=true;v.pause();
    if(recorder?.state==='recording') recorder.stop();
  }
  async function record(){
    if(exporting)return;
    v.pause();abort=false;exporting=true;
    controls.disabled=photo.hidden=save.hidden=true;stop.hidden=false;
    status.textContent='Préparation de l’export…';
    let stream;
    try {
      if(!mute.checked && !audio){
        audio=new AudioContext();
        const source=audio.createMediaElementSource(v);
        destination=audio.createMediaStreamDestination();source.connect(destination);source.connect(audio.destination);
      }
      await audio?.resume();
      if(Math.abs(v.currentTime-from)>.001 || v.seeking){
        await new Promise((ok,ko)=>{
          const timeout=setTimeout(()=>ko(new Error('Position de départ inaccessible.')),8000);
          v.addEventListener('seeked',()=>{clearTimeout(timeout);ok();},{once:true});
          v.currentTime=from;
        });
      }
      if(abort || closed)return;
      paint();stream=canvas.captureStream(30);
      if(!mute.checked) stream.addTrack(destination.stream.getAudioTracks()[0].clone());
      const type=['video/mp4;codecs=avc1.42E01E'+(mute.checked?'':',mp4a.40.2'),'video/webm;codecs=vp8'+(mute.checked?'':',opus'),'video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
      if(!type)throw new Error('Aucun format vidéo compatible.');
      const chunks=[];
      recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:bitrate});
      await new Promise((ok,ko)=>{
        recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
        recorder.onstop=ok;recorder.onerror=e=>ko(e.error);
        recorder.start(500);v.play().catch(ko);
      });
      if(abort || closed)return;
      if(!chunks.length)throw new Error('La vidéo exportée est vide.');
      const format=type.split(';')[0];
      telecharge(new Blob(chunks,{type:format}),name+'-art.'+format.split('/')[1]);
      status.textContent='Vidéo exportée · '+format.split('/')[1].toUpperCase();
    } catch(e){message(e);}
    finally {
      if(recorder?.state==='recording') recorder.stop();
      stream?.getTracks().forEach(t=>t.stop());recorder=null;v.pause();exporting=false;
      controls.disabled=photo.hidden=save.hidden=false;stop.hidden=true;
      if(abort && !document.hidden)summary();
    }
  }
  const visibility=()=>{if(document.hidden && exporting){cancel();status.textContent='Export interrompu. Garde Art au premier plan.';}};
  document.addEventListener('visibilitychange',visibility);
  dlg.onclosed=()=>{
    document.removeEventListener('visibilitychange',visibility);
    closed=true;cancel();cancelAnimationFrame(frame);audio?.close();
    v.removeAttribute('src');v.load();URL.revokeObjectURL(url);
  };
  v.src=url;
}
