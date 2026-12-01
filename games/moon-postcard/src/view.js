import {atLander, currentLandmark, expedition, hasPhoto} from './mission.js';
import {rocketPicture} from './rocket.js';

export const art = (id, cls = '') => `<img class="${cls}" src="./assets/${id}.webp" alt="" draggable="false">`;

export function action(id, label, options = {}) {
  const {icon, primary = false, muted = false, disabled = false, value, guide = false} = options;
  return `<button type="button" class="button${primary?' primary':''}${muted?' muted':''}" data-action="${id}"${value===undefined?'':` data-value="${value}"`}${guide?' data-guide':''}${disabled?' disabled':''}>${icon?art(icon):''}<span>${label}</span></button>`;
}

export function heading(title, image = '') {
  return `<div class="screen-heading">${image?art(image):''}<h1 id="prompt">${title}</h1></div>`;
}

export function aimTrail() {
  return '<div class="thrust-aim" aria-hidden="true" hidden><i></i><i></i><i></i><i></i><i></i></div>';
}

export function flightCutscene(run, landing, rocket) {
  return `${heading(landing?'Touchdown!':'Lift off!')}
    <div class="flight-sequence" aria-hidden="true">
      <div class="flight-shot">${landing?`<span class="flight-picture land">${art(expedition(run).map,'flight-ground')}${art('lander','flight-craft')}</span>`:`<span class="flight-picture launch">${art('hangar','flight-ground')}${rocketPicture(rocket,'flight-craft')}</span>`}</div>
    </div>`;
}

export function moonView(run) {
  const {sites,map}=expedition(run);
  const next=sites.find(({id})=>!hasPhoto(run,id));
  const mars=run.surface==='mars';
  return `${heading(mars?'Explore Mars':'Explore the Moon')}
    <div class="scene moon-scene${mars?' mars-trail':''}${run.justLanded?' surface-entry':''}" id="moon-scene" tabindex="0" aria-label="Tap where you want to walk, or use the arrow keys. Press Space at a landmark to look closer.">
      <div class="moon-world">
        ${art(map,'moon-landscape')}
        ${!mars&&!next?`<button type="button" class="moon-lander lander-interaction" data-action="lander" aria-label="Back to the lander">${art('lander')}</button>`:art('lander','moon-lander')}
        <i class="walk-marker" hidden></i>
      ${run.justLanded?'<i class="touchdown-dust" aria-hidden="true"></i>':''}
        ${sites.map(site=>`<button type="button" class="landmark-marker${site===next?' next-landmark':''}" data-action="walk-to" data-value="${site.id}" ${site===next?'data-guide':''} aria-label="Visit ${site.name}">${art(hasPhoto(run,site.id)?'check':site.id)}<span>${site.name}</span></button>`).join('')}
        <div class="astronaut">${art('explorer-idle','idle-pose')}${art('explorer-walk','walk-pose')}</div>
      </div>
      <div class="landmark-preview" id="landmark-preview"></div>
    </div>
    <div class="moon-tools">
      <span class="walk-hint">${art('hand')} <span>Tap a landmark</span></span>
      <div class="moon-actions"></div>
    </div>`;
}

export function landmarkView(run, landmark, walking) {
  const collected=expedition(run).sites.filter(({id})=>hasPhoto(run,id)).length;
  const ready=collected===expedition(run).sites.length;
  const mars=run.surface==='mars';
  const preview=landmark?`<figure class="landmark-print">${art(landmark.id)}
    <figcaption>${landmark.name}${hasPhoto(run,landmark.id)?art('check'):''}</figcaption></figure>`:'';
  const survey=Boolean(landmark);
  const actions=`<span class="field-count">${art('postcard')}${collected} / ${expedition(run).sites.length}</span>
    ${survey?action(mars?'mars-look':'survey','Look closer',{icon:'camera',primary:true,guide:true}):''}
    ${walking?'':!mars&&ready?(atLander(run)?action('postcard','Send photos',{icon:'dish',primary:true,guide:true}):action('walk-to','Back to lander',{icon:'lander',value:'base',primary:true,guide:true})):atLander(run)?action('back-to-space','Fly',{icon:'rocket'}):''}`;
  return {preview,actions};
}

export function surveyView(run, justCaptured=false) {
  const {id,name,caption}=currentLandmark(run);
  const done=hasPhoto(run,id);
  const home=done&&expedition(run).sites.every(site=>hasPhoto(run,site.id));
  return `${heading(name)}
    <div class="scene survey-scene" id="moon-photo-view">
      ${art(id,'survey-background')}
      ${justCaptured?photoMoment(id):''}
      ${done?art('check','capture-mark'):`<button type="button" class="landmark-shutter" data-action="moon-shutter" tabindex="-1" aria-label="Photograph ${name}"></button>`}
    </div>
    <div class="survey-tools">
      ${action('return-moon',home?'Back to lander':done?'Next landmark':'Explore',{icon:'lander',value:home?'base':undefined,primary:done,guide:done})}
      ${done?`<p class="survey-note">${caption}</p>`:''}
      ${done?'':action('moon-shutter','Take photo',{icon:'camera',primary:true,guide:true})}
    </div>`;
}

export function postcard(run,supply=0) {
  const {sites}=expedition(run);
  return `${heading('Earth got your photos!','dish')}
    <article class="postcard moon-postcard transmission-prints">
      ${run.photos.map(id=>{
        const site=sites.find(item=>item.id===id);
        return `<figure class="photograph"><div class="print-scene" role="img" aria-label="${site.name}">${art(id,'print-art')}</div><figcaption>${site.name}</figcaption></figure>`;
      }).join('')}
    </article>
    ${transmission()}
    <div class="actions">${supplyBadge(supply)}${action('next-mission','Next mission',{icon:'stars',primary:true,guide:true})}</div>`;
}


export function photoMoment(image) {
  return `<div class="photo-moment" aria-hidden="true">
      <div class="shutter-flash"></div>
      <figure class="photo-pop">${art(image)}${art('check','photo-stamp')}</figure>
      ${art('stars','photo-spark spark-near')}${art('stars','photo-spark spark-far')}
    </div>`;
}

export function transmission() {
  return `<div class="transmission" aria-hidden="true"><div class="signal-ring"></div>${art('earth','signal-earth')}${art('postcard','signal-card')}</div>`;
}

export function supplyBadge(supply) {
  return supply?`<span class="fuel-award">${art('core-small')} +${supply} fuel</span>`:'';
}
