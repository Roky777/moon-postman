import {art, action, heading, aimTrail, photoMoment, transmission, supplyBadge} from './view.js';
import {DESTINATIONS, PLANETS, SECTOR, SUN, ORBITS, ASTEROIDS, mapGroup, navigationPoint, tripDistance, atEarth, atMoon, canTransmit, discoveryCount, nearPlanet} from './voyage.js';
import {flightPerformance, rocketPicture} from './rocket.js';
import {rockPosition} from './asteroids.js';
import {cloudOpening,orbitChallenge} from './orbit-challenge.js';

const found=(voyage,id)=>voyage.photos.filter(photo=>photo.startsWith(id+'-')).length;

const chartRadius=group=>group==='inner'?4350:SECTOR.width*.5;
const chartPercent=(coordinate,origin,radius)=>50+(coordinate-origin)*50/radius;
function chartPosition({x,y},group) {
  const radius=chartRadius(group);
  return `--x:${chartPercent(x,SUN.x,radius)}%;--y:${chartPercent(y,SUN.y,radius)}%`;
}

const tabs=(action,group)=>`<div class="map-tabs" aria-label="Planet groups">${['inner','outer'].map(id=>
  `<button type="button" class="button" data-action="${action}" data-value="${id}" aria-pressed="${group===id}">${id==='inner'?'Inner planets':'Outer planets'}</button>`
).join('')}</div>`;

function starChart(voyage,rocket,moonComplete,group) {
  const pos=point=>chartPosition(point,group),radius=chartRadius(group);
  const inView=({x,y})=>Math.abs(x-SUN.x)<radius&&Math.abs(y-SUN.y)<radius;
  const worlds=DESTINATIONS.filter(site=>mapGroup(site.id)===group);
  const rocks=ASTEROIDS.map(rock=>({...rock,...rockPosition(rock,voyage.age)})).filter(inView);
  const rocketNearWorld=worlds.find(site=>Math.hypot(site.x-voyage.x,site.y-voyage.y)<site.size*.70);
  const markerSide=rocketNearWorld&&voyage.x>=rocketNearWorld.x?1:-1;
  return `<div class="chart-layout">
    <div class="scene chart-scene" aria-hidden="true"><div class="voyage-stars"></div></div>
    ${heading('Star map')}
    <nav class="star-chart chart-${group}" aria-label="Choose a destination">
        ${ORBITS.filter(orbit=>orbit.radius<=radius&&(!orbit.local||group==='inner')).map(orbit=>
          `<i class="chart-orbit${orbit.local?' lunar-orbit':''}" style="${pos(orbit)};--diameter:${orbit.radius/radius*100}%" aria-hidden="true"></i>`).join('')}
        <div class="chart-sun" style="${pos(SUN)}">${art('sun')}<span>Sun</span></div>
        ${rocks.map(rock=>`<span class="chart-belt" style="${pos(rock)}" aria-hidden="true">${art(rock.sprite)}</span>`).join('')}
        ${worlds.map(site=>{
          const {id,name}=site;
          const done=id==='moon'?moonComplete:found(voyage,id)===2;
          const selected=id===voyage.destination;
          return `<button type="button" class="chart-destination" style="${pos(site)};--planet-size:${site.size/3}px"
            data-action="destination" data-value="${id}" aria-label="${name}${done?', photo collected':''}" aria-pressed="${selected}">
            ${art(id,'chart-world-art')}<span>${name}</span>${done?art('check','chart-check'):''}
          </button>`;
        }).join('')}
        ${inView(voyage)?`<span class="chart-rocket${rocketNearWorld?' rocket-near-world':''}" style="${pos(rocketNearWorld||voyage)};--marker-side:${markerSide};--heading:${voyage.bearing+Math.PI/2}rad" role="img" aria-label="Your rocket">${rocketPicture(rocket)}</span>`:''}
    </nav>
    <div class="chart-controls">${tabs('chart-group',group)}${action('chart','Fly',{icon:'rocket',primary:true})}</div>
  </div>`;
}

export function voyageView(voyage, chart, rocket, moonComplete = false, group = mapGroup(voyage.destination), arrival = null) {
  if(arrival)return arrivalView(arrival,rocket);
  if(chart)return starChart(voyage,rocket,moonComplete,group);
  const goal=DESTINATIONS.find(site=>site.id===voyage.destination);
  return `<h1 id="prompt" class="sr-only">Space flight</h1>
    <div class="scene voyage-scene" id="voyage-scene" tabindex="0" aria-label="Spaceflight. Hold a point or use arrow keys to steer.">
      <div class="voyage-stars"></div>
      <div class="voyage-world">
        ${[SUN,...DESTINATIONS].map(site=>`<div class="voyage-planet" style="--x:${site.x}px;--y:${site.y}px;--size:${site.size}px">${art(site.id)}</div>`).join('')}
        ${ASTEROIDS.map((rock,index)=>`<div class="asteroid" data-asteroid="${index}" style="--rock-size:${rock.r*2}px;--x:${rock.x}px;--y:${rock.y}px">${art(rock.sprite)}</div>`).join('')}
        <div class="asteroid crossing-rock" aria-hidden="true" hidden>${art('asteroid-1')}</div>
        <div class="crossing-mark" aria-hidden="true" hidden></div>
        <div class="nav-beacon" aria-hidden="true" style="--x:${goal.port.x}px;--y:${goal.port.y}px"></div>
        <div class="voyage-ship">${rocketPicture(rocket)}<i></i></div>
        <span class="course-guide" aria-hidden="true">❯</span>
      </div>
      ${aimTrail()}
    </div>
    <div class="voyage-course">${art(goal.id)}<span>${goal.name}</span><small class="course-distance"></small><i aria-hidden="true">➜</i></div>
    <div class="flight-readout" aria-label="Fuel and shield">
      <div class="fuel-display">${art('core-small')}<meter min="0" max="${voyage.profile.capacity}" value="${voyage.fuel}" aria-label="Fuel"></meter></div>
      <span class="shield-display">${art('body-armored')} <strong>${voyage.shield}</strong></span>
    </div>
    <div class="flight-notice" hidden></div>
    <div class="crossing-notice" hidden>${art('asteroid-1')}<span>Rock ahead</span></div>
    <span class="pilot-instruction">${voyage.steered?'Follow the gold arrow':'Hold to fly'}</span>
    <div class="voyage-controls">
      ${action('chart','Star map',{icon:'stars'})}
      <div class="voyage-actions">${action('orbit-camera','Camera',{icon:'camera',primary:true,disabled:!nearPlanet(voyage),guide:true})}
        ${action('land-moon','Land',{icon:'lander',primary:true,guide:true})}
        ${action('back-to-earth','Refit',{icon:'engine-eco'})}
        ${action('transmit-album','Send',{icon:'dish',primary:true,guide:true})}
        ${action('space-album',`Album ${discoveryCount(voyage)} / ${PLANETS.length}`,{icon:'postcard'})}</div>
    </div>`;
}

function arrivalView({id,name,action:next,label,icon,hint}, rocket) {
  return `<div class="scene arrival-scene">
    <div class="voyage-stars" aria-hidden="true"></div>
    <div class="arrival-shot" aria-hidden="true">
      ${art(id,'arrival-world')}
      <div class="arrival-ship">${rocketPicture(rocket)}</div>
    </div>
    <section class="arrival-prompt" aria-labelledby="prompt">
      <h1 id="prompt">${id==='moon'?'The Moon':name}</h1>
      <p>${hint}</p>
      <div class="arrival-actions">
        ${action(next,label,{icon,primary:true})}
      </div>
    </section>
    <button type="button" class="arrival-skip" data-action="arrival-continue">${art('rocket')} Keep flying</button>
  </div>`;
}

export function placeVoyage(voyage, chart = false, moonComplete = false) {
  const scene=document.querySelector('#voyage-scene');
  if(chart||!scene?.clientWidth)return;
  const w=scene.clientWidth,h=scene.clientHeight;
  const world=scene.querySelector('.voyage-world');
  const scale=Math.max(.30,Math.min(h/960,w/1120));
  const cameraX=w*.5-voyage.x*scale,cameraY=h*.51-voyage.y*scale;
  world.style.transform=`translate(${cameraX}px,${cameraY}px) scale(${scale})`;
  const backdropX=Math.max(-w*.12,Math.min(w*.12,cameraX*.105));
  const backdropY=Math.max(-h*.075,Math.min(h*.075,cameraY*.12));
  scene.querySelector('.voyage-stars').style.backgroundPosition=`${cameraX*.29}px ${cameraY*.29}px, calc(50% + ${backdropX}px) calc(50% + ${backdropY}px)`;
  const ship=scene.querySelector('.voyage-ship');
  ship.style.transform=`translate(${voyage.x}px,${voyage.y}px) translate(-50%,-50%) rotate(${voyage.bearing+Math.PI/2}rad)`;
  for(const item of scene.querySelectorAll('[data-asteroid]')){
    const rock=ASTEROIDS[Number(item.dataset.asteroid)], {x,y}=rockPosition(rock,voyage.age);
    item.style.left=x+'px';
    item.style.top=y+'px';
    item.style.rotate=(voyage.age*(rock.id%2?.009:-.009)+rock.id*41)+'deg';
  }
  const rock=voyage.hazard;
  const crossing=scene.querySelector('.crossing-rock'), mark=scene.querySelector('.crossing-mark');
  crossing.hidden=mark.hidden=!rock;
  const warning=document.querySelector('.crossing-notice');
  warning.hidden=!rock||voyage.age-rock.born>1150+voyage.profile.warning;
  if(rock){
    const label=rock.r<=35?'Fast rock':rock.r>=53?'Big rock':'Rock ahead';
    if(warning.lastElementChild.textContent!==label)warning.lastElementChild.textContent=label;
    const {x,y}=rockPosition(rock,voyage.age);
    crossing.style.cssText=`--rock-size:${rock.r*2}px;--x:${x}px;--y:${y}px;rotate:${(voyage.age-rock.born)*.07}deg`;
    const image=crossing.firstElementChild;
    if(!image.src.endsWith(rock.sprite+'.webp'))image.src='./assets/'+rock.sprite+'.webp';
    mark.style.cssText=`--x:${rock.cross.x}px;--y:${rock.cross.y}px`;
  }
  ship.classList.toggle('bump',voyage.age-voyage.grazedAt<235);
  const meter=document.querySelector('.fuel-display meter');
  meter.value=voyage.fuel;
  meter.classList.toggle('low',voyage.fuel<voyage.profile.capacity*.23);
  document.querySelector('.shield-display strong').textContent=voyage.shield;
  const notice=document.querySelector('.flight-notice');
  notice.textContent=!voyage.fuel?'Out of fuel':voyage.age-voyage.grazedAt<1050?voyage.impact||'':'';
  notice.hidden=!notice.textContent;
  const ready=nearPlanet(voyage);
  const docked=atEarth(voyage)||atMoon(voyage)||ready;
  const refit=document.querySelector('[data-action=back-to-earth]');
  refit.hidden=!docked&&voyage.fuel>0;
  refit.querySelector('span').textContent=docked?'Refit':'Tow home';
  const shutter=document.querySelector('[data-action="orbit-camera"]');
  shutter.disabled=!ready;
  const marsLanding=ready?.id==='mars'&&!voyage.photos.includes('mars-detail');
  const shutterIcon='./assets/'+(marsLanding?'lander':'camera')+'.webp';
  if(shutter.querySelector('img').getAttribute('src')!==shutterIcon){
    shutter.querySelector('img').src=shutterIcon;
  }
  shutter.querySelector('span').textContent=marsLanding?'Land':'Camera';
  const send=document.querySelector('[data-action=transmit-album]');
  send.hidden=voyage.sent||!canTransmit(voyage,moonComplete);
  const land=document.querySelector('[data-action=land-moon]');
  land.hidden=!atMoon(voyage);
  shutter.hidden=!ready||!send.hidden||!land.hidden;
  const goal=DESTINATIONS.find(site=>site.id===voyage.destination);
  const point=navigationPoint(goal,voyage);
  const dx=point.x-voyage.x,dy=point.y-voyage.y;
  const heading=Math.atan2(dy,dx);
  document.querySelector('.voyage-course i').style.rotate=heading+'rad';
  const distance=Math.hypot(dx,dy);
  const here=goal.id==='moon'?atMoon(voyage):goal.id==='earth'?atEarth(voyage):ready?.id===goal.id;
  const course=document.querySelector('.course-distance');
  const seconds=Math.max(1,Math.ceil(tripDistance(goal.id,voyage)/flightPerformance(voyage.profile,voyage.fuel).speed/1000));
  const label=here?'Here':`~${seconds}s`;
  if(course.textContent!==label)course.textContent=label;
  const guide=scene.querySelector('.course-guide');
  guide.hidden=distance<185;
  guide.style.transform=`translate(${voyage.x+Math.cos(heading)*134}px,${voyage.y+Math.sin(heading)*134}px) translate(-50%,-50%) rotate(${heading}rad)`;
  const beacon=scene.querySelector('.nav-beacon');
  beacon.hidden=Boolean(here);
  beacon.style.setProperty('--x',point.x+'px');
  beacon.style.setProperty('--y',point.y+'px');
  const tip=document.querySelector('.pilot-instruction');
  if(tip){
    const instruction=voyage.steered?'Follow the gold arrow':'Hold to fly';
    if(tip.textContent!==instruction)tip.textContent=instruction;
    tip.hidden=Boolean(here)||!voyage.fuel;
  }
}

const marsPad=.63;

export function placeMarsDescent(camera, time, reduced) {
  const scene=document.querySelector('.mars-descent');
  if(!scene||camera?.stage!=='descent')return false;
  camera.descentStart??=time;
  const elapsed=time-camera.descentStart;
  const x=reduced?marsPad:.53-Math.cos(elapsed*.001)*.26;
  camera.overPad=Math.abs(x-marsPad)<.105;
  scene.style.setProperty('--lander-x',x*100+'%');
  scene.classList.toggle('over-pad',camera.overPad);
  return true;
}

function marsArrival() {
  return `${heading('Land on Mars')}
    <div class="scene mars-landing mars-descent">
      ${art('mars-landing','mars-backdrop')}
      ${art('lander','mars-lander')}
      <button type="button" class="mars-pad" data-action="mars-touchdown" aria-label="Land on the marked spot"></button>
    </div>
    <div class="orbit-tools">
      ${action('back-to-space','Fly',{icon:'rocket'})}
      ${action('mars-touchdown','Land',{icon:'lander',primary:true})}
    </div>
    <p class="mars-instruction">Tap Land when the ring glows</p>`;
}

const aimAt=(value,label,x,y,cls='',icon='stars')=>`<button type="button" class="scope-target ${cls}" style="--x:${x}%;--y:${y}%"
  data-action="focus-planet" data-value="${value}" aria-label="${label}">${art(icon)}</button>`;

function scanScene(planet,camera) {
  const {type,target}=orbitChallenge(planet.id);
  if(type==='match')return `<div class="crater-match">
    <div class="crater-print" data-crater="center" role="img" aria-label="Crater view to match"></div>
    <div class="crater-choices" role="group" aria-label="Crater views">${['right','left','center'].map((crop,index)=>
      `<button type="button" class="crater-print" data-crater="${crop}" data-action="focus-planet" data-value="${crop}"
         aria-label="Crater view ${index+1}"></button>`).join('')}</div>
  </div>`;
  let marks='';
  if(type==='track')marks=aimAt('storm','Catch the moving storm',62,63,'storm-target');
  if(type==='scan')marks=[['upper',39,33],['lower',65,65]].map(([cloud,x,y])=>
    camera.scanned.includes(cloud)?`<span class="scope-stamp" style="--x:${x}%;--y:${y}%">${art('check')}</span>`:
      aimAt(cloud,`Scan the ${cloud} cloud`,x,y)).join('');
  if(type==='align')marks=`<div class="scope-frames ${planet.id==='uranus'?'tilt-scope':'slide-scope'}" aria-hidden="true"
        data-aligned="${target===camera.position}" style="--goal:${target-2};--aim:${camera.position-2}">
      <div class="scope-frame target-frame"></div><div class="scope-frame moving-frame"></div>
    </div>`;
  if(type==='clouds')marks='<div class="survey-clouds" aria-hidden="true"></div>';
  return `<div class="flyby-scope">${art(planet.id)}${marks}</div>`;
}

function scanControls(camera,type) {
  if(type==='clouds')return action('focus-planet','Open lens',{icon:'camera',primary:true,value:'clouds'});
  if(type==='align'){
    const turn=camera.planet==='uranus';
    return `<div class="scope-controls" role="group" aria-label="Move the camera">
      <button type="button" class="button" data-action="focus-planet" data-value="left" aria-label="${turn?'Turn left':'Move left'}">${turn?'↶':'←'}</button>
      <button type="button" class="button" data-action="focus-planet" data-value="right" aria-label="${turn?'Turn right':'Move right'}">${turn?'↷':'→'}</button>
      ${action('focus-planet','Focus',{value:'align',icon:'camera',primary:true})}
    </div>`;
  }
  return '';
}

function scanHint(camera) {
  const {type,target,hint}=orbitChallenge(camera.planet);
  if(type==='align'&&camera.position===target)return 'Frame matched! Tap Focus';
  return camera.scanned.length===1?'One more cloud':hint;
}

export function placeOrbitAim(camera) {
  const frames=document.querySelector('.scope-frames');
  frames.style.setProperty('--aim',camera.position-2);
  frames.dataset.aligned=camera.position===orbitChallenge(camera.planet).target;
  document.querySelector('.orbit-task-hint').textContent=scanHint(camera);
}

export function placeCloudScan(camera,time,reduced) {
  const scene=document.querySelector('[data-scan="clouds"]');
  if(!scene)return;
  camera.start??=time;
  const {opening,clear}=reduced?{opening:1,clear:true}:cloudOpening(time-camera.start);
  scene.style.setProperty('--cloud-opening',opening);
  if(camera.clear===clear)return;
  camera.clear=clear;
  scene.classList.toggle('clouds-open',clear);
  const label=document.querySelector('.orbit-task-hint');
  if(label)label.textContent=clear?'Now! Open the lens':orbitChallenge(camera.planet).hint;
}

export function cameraView(voyage) {
  const planet=PLANETS.find(item=>item.id===voyage.camera.planet);
  const done=voyage.photos.includes(planet.id+'-detail');
  if(planet.id==='mars'&&!done){
    if(voyage.camera.stage==='descent')return marsArrival();
    return marsLens(voyage.camera);
  }
  const scanning=voyage.camera.stage==='scan';
  const challenge=orbitChallenge(planet.id);
  return `${heading(scanning?planet.name:planet.subject,'camera')}
    <div id="orbit-view" class="scene orbit-view ${scanning?'scanning-orbit':'close-orbit'}" ${scanning?`data-scan="${challenge.type}"`:''}>
      ${scanning?scanScene(planet,voyage.camera):art(planet.id+'-detail','orbit-detail')}
      ${done?art('check','orbit-saved'):''}
      ${voyage.camera.justCaptured?photoMoment(planet.id+'-detail'):''}
    </div>
    ${scanning?`<p class="lens-tip orbit-task-hint">${scanHint(voyage.camera)}</p>`:''}
    <div class="orbit-tools">
      ${voyage.camera.justCaptured?supplyBadge(voyage.camera.supply)+action('next-mission','Next mission',{icon:'stars',primary:true,guide:true}):action('back-to-space','Fly',{icon:'rocket',primary:done,guide:done})}
      ${done?'':scanning?scanControls(voyage.camera,challenge.type):action('planet-shutter','Take photo',{icon:'camera',primary:true,guide:true})}
    </div>
    ${done?`<p class="feedback orbit-feedback">${planet.detail}</p>`:''}`;
}

function marsLens(camera) {
  const clean=camera.stage==='ready';
  return `${heading(clean?'Olympus Mons':'Dust on the lens','camera')}
    <div class="scene orbit-view mars-lens">${art('mars-detail','orbit-detail')}
      ${clean?'':`<div class="lens-dust">${[0,1,2].map(id=>`
        <button type="button" class="dust-spot dust-${id}" data-action="clean-lens" data-value="${id}"
          aria-label="Brush away dust ${id+1}" ${camera.cleaned.includes(id)?'hidden':''}>${art('brush')}</button>`
      ).join('')}</div>`}
    </div>
    <div class="orbit-tools">
      ${action('mars-return','Explore',{icon:'lander'})}
      ${clean?action('planet-shutter','Take photo',{icon:'camera',primary:true,guide:true}):'<span class="lens-tip">Brush the three dusty spots</span>'}
    </div>`;
}

export function albumView(voyage,group='inner',justSent=false) {
  return `${heading(justSent?'Earth got your album!':voyage.sent?'Space Explorer':'Your space album','postcard')}
    ${voyage.sent?`<div class="album-finale">
      ${justSent?transmission():''}
      <p><strong>Missions complete for now!</strong> Check back for more missions and new places to explore.</p>
    </div>`:''}
    <div class="album-tabs">${tabs('album-group',group)}</div>
    <article class="space-album">
      ${PLANETS.filter(planet=>mapGroup(planet.id)===group).map(planet=>`<section class="album-planet"><h2>${planet.name}</h2>
        ${voyage.photos.includes(planet.id+'-detail')?
          `<figure class="album-photo"><div class="album-image detail">${art(planet.id+'-detail')}</div><figcaption>${planet.subject}</figcaption></figure>`:
          `<div class="album-empty">${art(planet.id)}${art('camera')}</div>`}
      </section>`).join('')}
    </article>
    <div class="actions">
      ${action('back-to-space','Keep flying',{icon:'rocket',primary:!voyage.sent,guide:!voyage.sent})}
      ${atEarth(voyage)||!voyage.fuel?action('back-to-earth','Rocket workshop',{icon:'earth',primary:voyage.sent}):''}
    </div>`;
}
