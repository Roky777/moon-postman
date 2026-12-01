import {clips} from './sound-cues.js';

const musicURL=new URL('../assets/audio/observatory.mp3',import.meta.url);
const effectsURL=new URL('../assets/audio/space-effects.wav',import.meta.url);
const musicLevel=.38;
const levels={
  place:.43, aim:.38, camera:.55, brush:.43, step:.30, flight:.57, land:.53, bump:.48,
  shield:.46, warning:.40, retry:.35, low:.40, signal:.30, send:.46
};

export class MissionSound {
  constructor() {
    try{this.muted=localStorage.getItem('moon-postcard:muted')==='1';}catch{this.muted=false;}
    this.music=new Audio(musicURL);
    this.music.loop=true;
    this.music.preload='auto';
    this.music.volume=musicLevel;
    this.sources=new Set();
    this.power=0;
    this.generation=0;
    this.bytes=fetch(effectsURL,{priority:'low'}).then(response=>response.ok?response.arrayBuffer():null).catch(()=>null);
    document.addEventListener('visibilitychange',()=>this.sync());
  }

  get audible() {
    return this.enabled&&!this.muted&&!this.paused&&!document.hidden;
  }

  unlock() {
    this.enabled=true;
    if(this.audible&&!this.context)this.openContext();
    this.sync();
  }

  openContext() {
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)return;
    try{this.context=new Context();}catch{return;}
    const ctx=this.context;
    this.effects=ctx.createGain();
    this.effects.gain.value=.66;
    this.effects.connect(ctx.destination);
    try{
      const musicGain=ctx.createGain();
      musicGain.gain.value=musicLevel;
      ctx.createMediaElementSource(this.music).connect(musicGain).connect(ctx.destination);
      this.music.volume=1;
    }catch{
      // Keep direct music playback if this browser cannot route the media element.
    }
    this.loading=this.bytes.then(bytes=>bytes?ctx.decodeAudioData(bytes):null).then(bank=>{
      this.bank=bank;
      if(this.audible&&this.power)this.updateEngine();
      return !!bank;
    }).catch(()=>false);
  }

  sync() {
    const ctx=this.context;
    if(!this.audible){
      this.generation++;
      this.music.pause();
      for(const source of this.sources)source.stop();
      this.sources.clear();
      this.engine?.stop();
      this.engine=null;
      this.power=0;
      if(ctx?.state==='running')ctx.suspend().catch(()=>{});
      return;
    }
    if(ctx&&ctx.state!=='running')ctx.resume().catch(()=>{});
    if(this.music.paused)this.music.play().catch(()=>{});
  }

  setPaused(paused) {
    if(this.paused===paused)return;
    this.paused=paused;
    this.sync();
  }

  toggle() {
    this.muted=!this.muted;
    try{localStorage.setItem('moon-postcard:muted',this.muted?'1':'0');}catch{}
    this.unlock();
  }

  play(name, delay=0) {
    if(!this.audible||!this.context||!clips[name]||name==='engine')return;
    if(!this.bank){
      const requested=performance.now(),generation=this.generation;
      this.loading?.then(ready=>{
        if(ready&&this.generation===generation&&performance.now()-requested<260)this.play(name,delay);
      });
      return;
    }
    const ctx=this.context,[start,duration]=clips[name];
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=this.bank;
    gain.gain.value=levels[name];
    source.connect(gain).connect(this.effects);
    this.sources.add(source);
    source.onended=()=>this.sources.delete(source);
    source.start(ctx.currentTime+delay,start,duration);
  }

  thrust(power) {
    const amount=this.audible?Math.round(Math.min(1,power)*8)/8:0;
    if(this.power===amount)return;
    this.power=amount;
    if(this.bank)this.updateEngine();
  }

  updateEngine() {
    const ctx=this.context;
    if(!this.engine){
      if(!this.power)return;
      const [offset,length]=clips.engine;
      const source=ctx.createBufferSource();
      this.engineGain=ctx.createGain();
      this.engineGain.gain.value=0;
      source.buffer=this.bank;
      source.loop=true;
      source.loopStart=offset;
      source.loopEnd=offset+length;
      source.connect(this.engineGain).connect(this.effects);
      source.start(ctx.currentTime,offset);
      this.engine=source;
    }
    this.engineGain.gain.setTargetAtTime(this.power*.19,ctx.currentTime,.058);
    this.engine.playbackRate.setTargetAtTime(.86+this.power*.15,ctx.currentTime,.12);
  }
}
