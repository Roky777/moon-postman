import {art,action} from './view.js';
import {DESTINATIONS,FIELD_MISSIONS,fieldComplete,canFlyOnward,atEarth,atMoon,nearPlanet,flightTip} from './voyage.js';
import {orbitChallenge} from './orbit-challenge.js';

const steps={
  moon:[['lander','Land'],['rocks','Explore'],['camera','Take 2 photos']],
  mars:[['lander','Land'],['mars-detail','Find lookout'],['brush','Clear lens'],['camera','Take photo']],
  earth:[['earth','Fly home'],['dish','Send album']]
};
const objectives={
  moon:'Take two photos on the Moon.',
  mars:'Photograph Olympus Mons.',
  venus:'Photograph the clouds of Venus.',
  mercury:'Find a crater to photograph.',
  jupiter:'Photograph the Great Red Spot.',
  saturn:'Photograph Saturn’s rings.',
  uranus:'Photograph the tilted rings.',
  neptune:'Photograph Neptune’s clouds.',
  earth:'Send your postcards to Earth.'
};

function missionProgress(voyage,id,moonComplete) {
  const cleared=FIELD_MISSIONS.filter(world=>fieldComplete(voyage,world,moonComplete));
  return `<div class="mission-progress" role="group" aria-label="Mission progress">
    <span class="mission-count" aria-label="${cleared.length} of ${FIELD_MISSIONS.length} missions complete">
      ${art('postcard')}<strong>${cleared.length} / ${FIELD_MISSIONS.length}</strong>
    </span>
    <ol class="mission-route">${FIELD_MISSIONS.map(world=>{
      const done=cleared.includes(world),current=world===id;
      const name=DESTINATIONS.find(site=>site.id===world).name;
      return `<li class="${done?'complete':''}${current?' current':''}">
        <button type="button" data-action="choose-mission" data-value="${world}" aria-pressed="${current}"
          aria-label="${name}${done?', complete':''}">${art(world)}${done?art('check','mission-stamp'):''}</button>
      </li>`;
    }).join('')}</ol>
  </div>`;
}

export function fieldBrief(voyage, id, inFlight, moonComplete) {
  const site=DESTINATIONS.find(item=>item.id===id);
  const title=voyage.sent?'Space Explorer':id==='earth'?'Head home':id==='moon'?'A signal from Earth':`Visit ${site.name}`;
  const docked=atEarth(voyage)||atMoon(voyage)||nearPlanet(voyage);
  const ready=canFlyOnward(id,voyage);
  const refitLabel=docked?'Refit here':voyage.fuel?'Fly to Earth':'Tow home';
  const flyLabel=id==='earth'?'Fly home':`Fly to ${site.name}`;
  const launch=inFlight?`
    ${ready?action('mission-fly',flyLabel,{icon:'rocket',primary:true}):''}
    ${!ready||docked&&id!=='earth'?action('mission-refit',refitLabel,{icon:'engine-eco',primary:!ready}):''}
  `:action('mission-build',id==='earth'&&!voyage.sent?'Send album':'Build rocket',
    {icon:id==='earth'&&!voyage.sent?'dish':'rocket',primary:true});
  const preview=id==='earth'?(voyage.sent?'check':'postcard'):id==='moon'?'crater':id+'-detail';
  const missionSteps=steps[id]||[['rocket','Fly there'],['stars',orbitChallenge(id).step],['camera','Take photo']];
  return `<div class="scene mission-scene" aria-hidden="true"><div class="mission-glow"></div></div>
    <div class="mission-brief">
      <div class="mission-stage">
        <div class="mission-world" aria-hidden="true">
          <div class="mission-orbit"></div>
          ${art(id,'mission-planet')}
          ${art(preview,id==='earth'?'mission-emblem':'mission-preview')}
        </div>
        <section class="mission-copy" aria-labelledby="prompt">
          <h1 id="prompt">${title}</h1>
          <p>${voyage.sent?'Every postcard made it home.':objectives[id]}</p>
          ${voyage.sent?'':`<ol class="mission-steps" aria-label="What to do">
            ${missionSteps.map(([icon,label])=>`<li>${art(icon)}<span>${label}</span></li>`).join('')}
          </ol>`}
          ${!inFlight&&flightTip(id)?`<small class="mission-build-tip">${flightTip(id)}</small>`:''}
          <div class="mission-launch">${launch}</div>
        </section>
      </div>
      ${missionProgress(voyage,id,moonComplete)}
    </div>`;
}
