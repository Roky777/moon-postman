import {coachHand, createCoach} from '../../../shared/coach.js?v=2';
import {MISSIONS, atLander, clamp, currentLandmark, expedition, mission, moonPhoto, openSurvey, sendPostcard} from './mission.js';
import {flightCutscene, landmarkView, moonView, postcard, surveyView} from './view.js';
import {MissionSound} from './sound.js';
import {bindPilot} from './pilot.js';
import {albumView, cameraView, placeCloudScan, placeMarsDescent, placeOrbitAim, placeVoyage, voyageView} from './voyage-view.js';
import {ASTEROIDS, DESTINATIONS, EARTH_PORT, FIELD_MISSIONS, PLANETS, arrivalFor, atEarth, atMoon, beginVoyage, buildReport, canFlyOnward, canTransmit, capturePlanet, chooseDestination, fly, launchVoyage, mapGroup, nearPlanet, nextMission, receiveSupply, startCamera} from './voyage.js';
import {FUEL_LOADS, PARTS, PART_ORDER, built, fitPart, flightPerformance, loadParts, rocketStats} from './rocket.js';
import {bindWorkshopDrag,workshop} from './workshop.js';
import {fieldBrief} from './field-brief.js';
import {advanceOrbitScan,orbitChallenge} from './orbit-challenge.js';
import {finishLaunch, loadLaunchScene, setLaunchProgress, showLaunchError} from '../../../shared/launch.js?v=2';

setLaunchProgress(19);

const screen=document.querySelector('#screen');
const announcement=document.querySelector('#announcement');
const soundButton=document.querySelector('#sound');
const sound=new MissionSound();
const coach=createCoach('moon');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const portrait=matchMedia('(orientation: portrait) and (max-width: 950px)');
sound.setPaused(portrait.matches);
const directions={ArrowLeft:-1,ArrowRight:1,a:-1,d:1};

function read(key, fallback) {
  try{return JSON.parse(localStorage.getItem('moon-postcard:'+key))??fallback;}
  catch{return fallback;}
}

function save(key,value) {
  try{localStorage.setItem('moon-postcard:'+key,JSON.stringify(value));}catch{}
}

const savedMissions=read('expeditions',[]);
const cleared=Array.isArray(savedMissions)?savedMissions.filter(i=>Number.isInteger(i)&&MISSIONS[i]):[];
const savedVoyage=read('space-album',{});
const voyage=beginVoyage(Array.isArray(savedVoyage.photos)?savedVoyage.photos:[],savedVoyage.sent===true,cleared.length>0);
const rocket=loadParts(read('rocket',[]));
const savedFill=read('fuel-load',1);
let fill=FUEL_LOADS.includes(savedFill)?savedFill:1;
let refitOrigin=EARTH_PORT;
let run=mission(cleared.includes(0)&&!cleared.includes(1)?1:0);
let marsWalk, moonSupply=0, surveyCaptured=false, inFlightBrief=false, justSent=false;
let missionTarget=nextMission(voyage,cleared.length>0);
let chartGroup=mapGroup(missionTarget), albumGroup='inner';
let category=PART_ORDER.find(index=>rocket[index]===null)??0;
let chart=false, keyboard=false, sceneTimer, hintTimer, fitted;
let arrival=null, arrivalSeen=null;
let planned=voyage.destination==='earth'?'moon':voyage.destination;
let descentFrame;
let walkingFrame,lastFrame,walkGoal=null,walkInspect=null,zone,stepAt=0,surfacePointer=null,dustPointer=null;
const moving=new Map();

const pilot=bindPilot(screen,{
  active:()=>run.phase==='voyage'&&!chart&&!portrait.matches,
  advance:(x,y,elapsed,pushing,throttle,aim)=>{
    const hazard=voyage.hazard, fuel=voyage.fuel, low=voyage.profile.capacity*.23;
    const wasSteering=voyage.steered;
    const impact=fly(voyage,x,y,elapsed,pushing,throttle,aim);
    if(!wasSteering&&voyage.steered)coach.complete('fly');
    if(impact){sound.play(impact==='Shield held'?'shield':'bump');tell(impact);}
    const lowFuel=(fuel>0&&!voyage.fuel)||(fuel>low&&voyage.fuel<=low);
    if(lowFuel)sound.play('low');
    else if(voyage.hazard&&voyage.hazard!==hazard)sound.play('warning');
    if(offerArrival())return null;
    placeVoyage(voyage,chart,cleared.length>0);
    sound.thrust(pushing&&voyage.fuel>0?throttle:0);
    screen.querySelector('.voyage-ship')?.classList.toggle('thrusting',pushing&&voyage.fuel>0);
    return voyage.rebound;
  },
  hasEncounter:()=>Boolean(voyage.hazard), unlock:()=>sound.unlock(), onStop:()=>sound.thrust(0), response:()=>flightPerformance(voyage.profile,voyage.fuel)
});

function tell(message) { announcement.textContent=message; }

function stopWalking() {
  moving.clear();
  surfacePointer=null;
  dustPointer=null;
  walkGoal=null;
  walkInspect=null;
  if(walkingFrame)cancelAnimationFrame(walkingFrame);
  walkingFrame=lastFrame=null;
  screen.querySelector('.astronaut')?.classList.remove('walking');
}

function teachMission(){
  if(portrait.matches)return coach.hide();
  const find=selector=>screen.querySelector(selector);
  if(run.phase==='field-brief'&&!inFlightBrief){
    const build=find('[data-action="mission-build"]');
    return coach.show('build',build,'Tap Build rocket.');
  }
  if(run.phase==='workshop'&&!coach.done('build')){
    const launch=find('[data-action="fly-built"]:not(:disabled)');
    return coach.show('build',launch||find('[data-action="fit-part"][data-guide]')||find('[data-action="fit-part"]'),
      launch?'Tap Launch.':'Tap a part to fit it to your rocket.');
  }
  if(run.phase==='voyage'&&!chart&&!voyage.steered){
    return coach.show('fly',find('.pilot-instruction'),'Hold where you want to fly. Follow the gold arrow.',false);
  }
  if(run.phase==='arrival'&&arrival?.id==='moon'){
    return coach.show('land',find('[data-action="land-moon"]'),'Tap Land to visit the Moon.');
  }
  if(run.phase==='moon'&&walkGoal===null&&!cleared.length){
    const closer=find('[data-action="survey"]');
    const next=expedition(run).sites.find(site=>!run.photos.includes(site.id));
    const send=find('[data-action="postcard"]');
    if(send)return coach.show('postcard',send,'Tap Send photos to finish your Moon mission.');
    if(!next)return coach.show('postcard',find('.moon-actions [data-value="base"]'),'Tap Back to lander.');
    const unvisited=find(`[data-action="walk-to"][data-value="${next.id}"]`);
    const atNewSite=closer&&currentLandmark(run)?.id===next.id;
    return coach.show(run.photos.length?'postcard':'photo',atNewSite?closer:unvisited,
      atNewSite?'Tap Look closer.':run.photos.length?'Tap the next landmark.':'Tap a landmark to walk there.');
  }
  if(run.phase==='survey'&&!cleared.length){
    const shutter=find('.survey-tools [data-action="moon-shutter"]');
    if(shutter)return coach.show(run.photos.length?'postcard':'photo',shutter,'Tap Take photo.');
    const next=find('.survey-tools [data-action="return-moon"]');
    return coach.show('postcard',next,`Tap ${next?.textContent.trim()}.`);
  }
  coach.hide();
}

function refresh(focus) {
  const {phase}=run;
  const views={
    workshop:()=>workshop(rocket,category,fitted,planned,fill,refitOrigin), launching:()=>flightCutscene(run,false,rocket),
    voyage:()=>voyageView(voyage,chart,rocket,cleared.length>0,chartGroup), orbit:()=>cameraView(voyage),
    arrival:()=>voyageView(voyage,false,rocket,cleared.length>0,chartGroup,arrival),
    touchdown:()=>flightCutscene(run,true,rocket),
    moon:()=>moonView(run), 'mars-surface':()=>moonView(marsWalk),
    survey:()=>surveyView(run,surveyCaptured), postcard:()=>postcard(run,moonSupply),
    'field-brief':()=>fieldBrief(voyage,missionTarget,inFlightBrief,cleared.length>0),
    'space-album':()=>albumView(voyage,albumGroup,justSent)
  };
  screen.dataset.phase=phase;
  const world=!['workshop','postcard','space-album'].includes(phase);
  screen.classList.toggle('world-screen',world);
  screen.classList.toggle('table-screen',!world);
  screen.innerHTML=views[phase]();
  if(surfaceActive()){
    surfaceRun().justLanded=false;
    zone=undefined;
    moonPosition(true);
  }
  if(phase==='voyage')placeVoyage(voyage,chart,cleared.length>0);
  if(descentFrame)cancelAnimationFrame(descentFrame);
  if(phase==='orbit'&&voyage.camera.stage==='descent'){
    const animate=time=>{
      if(placeMarsDescent(voyage.camera,time,reduced.matches))descentFrame=requestAnimationFrame(animate);
    };
    animate(performance.now());
  }
  if(phase==='orbit'&&voyage.camera.stage==='scan'&&voyage.camera.planet==='venus'){
    const animate=time=>{
      placeCloudScan(voyage.camera,time,reduced.matches);
      descentFrame=requestAnimationFrame(animate);
    };
    animate(performance.now());
  }
  if(keyboard||phase==='arrival'){
    const target=focus&&screen.querySelector(focus)||screen.querySelector('button[data-guide]:not(:disabled), h1');
    if(target?.matches('h1'))target.tabIndex=-1;
    target?.focus({preventScroll:true});
  }
  teachMission();
  clearTimeout(hintTimer);
  hintTimer=setTimeout(()=>cue(false),5000);
}

function transition(phase, focus) {
  clearTimeout(sceneTimer);
  pilot.stop();
  stopWalking();
  run.phase=phase;
  refresh(focus);
  window.scrollTo(0,0);
  tell(screen.querySelector('h1').textContent);
}

function offerArrival() {
  if(run.phase!=='voyage'||chart)return false;
  const nearby=arrivalFor(voyage,cleared.length>0);
  if(!nearby){arrivalSeen=null;return false;}
  if(arrivalSeen===nearby.id)return false;
  arrivalSeen=nearby.id;
  arrival=nearby;
  sound.play('signal');
  transition('arrival','.arrival-actions .primary');
  return true;
}

function cue(force) {
  if(force&&run.phase==='orbit'&&voyage.camera?.stage==='scan'){
    tell(orbitChallenge(voyage.camera.planet).hint);
    return;
  }
  if(run.phase==='arrival'||run.phase==='field-brief'){
    if(force){
      const button=screen.querySelector('.arrival-actions .primary, .mission-copy .primary');
      button?.focus({preventScroll:true});
      if(button)tell(button.textContent.trim());
    }
    return;
  }
  if(force&&run.phase==='voyage'&&chart){
    screen.querySelector('.chart-destination[aria-pressed="true"]')?.focus({preventScroll:true});
    tell('Pick a destination.');
    return;
  }
  const pick='.orbit-tools [data-guide], .moon-actions [data-guide]';
  const target=screen.querySelector(pick)||screen.querySelector('[data-guide]:not(:disabled):not([hidden])');
  if(target){
    target.classList.remove('cue');
    requestAnimationFrame(()=>target.classList.add('cue'));
    if(force)tell(target.getAttribute('aria-label')||target.textContent.trim());
  }else if(force&&run.phase==='voyage'){
    screen.querySelector('.pilot-instruction')?.classList.add('pilot-hint');
    tell('Hold where you want to fly.');
  }
}

const surfaceActive=()=>run.phase==='moon'||run.phase==='mars-surface';
const surfaceRun=()=>run.phase==='mars-surface'?marsWalk:run;

function moonPosition(force = false) {
  const surface=surfaceRun();
  const world=screen.querySelector('.moon-world');
  if(!world)return;
  const explorer=world.querySelector('.astronaut');
  const worldWidth=world.clientWidth;
  if(worldWidth){
    const visible=Math.min(1,world.parentElement.clientWidth/worldWidth);
    const left=clamp(surface.position-visible/2,0,1-visible);
    world.style.transform=`translateX(${-left*100}%)`;
    for(const marker of world.querySelectorAll('.landmark-marker')){
      const inset=(marker.offsetWidth/2+8)/worldWidth;
      const position=expedition(surface).sites.find(item=>item.id===marker.dataset.value).position;
      marker.style.left=`${clamp(position,left+inset,left+visible-inset)*100}%`;
    }
  }
  explorer.style.left=surface.position*100+'%';
  explorer.style.setProperty('--face',surface.facing);
  const marker=world.querySelector('.walk-marker');
  marker.hidden=walkGoal===null;
  if(walkGoal!==null)marker.style.left=walkGoal*100+'%';
  const landmark=walkGoal===null?currentLandmark(surface):undefined;
  const area=walkGoal!==null?'walking':landmark?.id||(atLander(surface)?'lander':'trail');
  if(!force&&area===zone)return;
  zone=area;
  const {preview,actions}=landmarkView(surface,landmark,walkGoal!==null);
  screen.querySelector('#landmark-preview').innerHTML=preview;
  screen.querySelector('.moon-actions').innerHTML=actions;
  const next=expedition(surface).sites.find(site=>!surface.photos.includes(site.id));
  const guide=screen.querySelector('.walk-hint');
  const tip=screen.querySelector('.walk-hint span');
  guide.hidden=walkGoal===null&&(Boolean(landmark)||!next);
  if(walkGoal!==null)tip.textContent='Walking…';
  else if(next)tip.textContent=`Tap ${next.name==='Crater'?'the crater':next.name}`;
  const lander=world.querySelector('.lander-interaction');
  if(lander)lander.setAttribute('aria-label',atLander(surface)?'Send photos from the lander':'Back to the lander');
  screen.querySelector('#prompt').textContent=landmark?.name||(surface.surface==='mars'?'Explore Mars':surface.photos.length===2?(atLander(surface)?'Send your photos':'Back to the lander'):'Explore the Moon');
  if(landmark&&!force)tell(landmark.name);
  teachMission();
}

function walk(time) {
  walkingFrame=null;
  if(!surfaceActive())return;
  const surface=surfaceRun();
  const elapsed=lastFrame===null?16:Math.min(50,time-lastFrame);
  lastFrame=time;
  const held=[...moving.values()];
  const direction=held.length?Number(held.includes(1))-Number(held.includes(-1)):
    walkGoal===null?0:Math.sign(walkGoal-surface.position);
  const step=direction*elapsed*.00025;
  if(direction){
    if(time-stepAt>410){sound.play('step');stepAt=time;}
    surface.facing=direction;
    if(walkGoal!==null&&Math.abs(walkGoal-surface.position)<=Math.abs(step)){
      surface.position=walkGoal;
      walkGoal=null;
      const site=walkInspect;
      walkInspect=null;
      if(site&&currentLandmark(surface)?.id===site)return inspectSite();
    }else surface.position=clamp(surface.position+step,.075,.925);
    moonPosition();
  }
  if(!direction)moonPosition();
  screen.querySelector('.astronaut').classList.toggle('walking',Boolean(direction));
  if(moving.size||walkGoal!==null)ensureWalking();
  else lastFrame=null;
}

function ensureWalking() {
  if(!walkingFrame)walkingFrame=requestAnimationFrame(walk);
}

function walkToward(position,inspect=null) {
  walkInspect=inspect;
  if(position===surfaceRun().position){
    walkGoal=null;
    if(inspect)return inspectSite();
    moonPosition();
    return;
  }
  walkGoal=position;
  moonPosition();
  ensureWalking();
}

function beginFlight() {
  const profile=rocketStats(rocket,fill);
  if(!built(rocket)||buildReport(planned,profile,refitOrigin).heavy)return;
  coach.complete('build');
  const local=!atEarth(refitOrigin);
  chooseDestination(voyage,planned);
  launchVoyage(voyage,profile,refitOrigin);
  refitOrigin=EARTH_PORT;
  arrivalSeen=null;
  save('rocket',rocket);
  save('fuel-load',fill);
  chart=false;
  sound.play('flight');
  if(local||reduced.matches){
    transition('voyage','#voyage-scene');
    return offerArrival();
  }
  transition('launching');
  sceneTimer=setTimeout(()=>transition('voyage','#voyage-scene'),1150);
}

function land() {
  if(!atMoon(voyage))return;
  coach.complete('land');
  if(cleared.includes(run.expedition))run=mission(cleared.includes(0)&&!cleared.includes(1)?1:0);
  if(reduced.matches){
    sound.play('land');
    return transition('moon','#moon-scene');
  }
  transition('touchdown');
  sceneTimer=setTimeout(()=>{
    sound.play('land');
    transition('moon','#moon-scene');
  },1050);
}

function saveVoyage() {
  save('space-album',{photos:voyage.photos,sent:voyage.sent});
}

function inspectSite() {
  if(run.phase==='mars-surface'&&currentLandmark(marsWalk)){
    if(voyage.camera.stage==='landed')voyage.camera.stage='dust';
    return transition('orbit','[data-action="clean-lens"]:not([hidden]), [data-action="planet-shutter"]');
  }
  surveyCaptured=false;
  if(openSurvey(run))return transition('survey');
}

function openNextMission() {
  missionTarget=nextMission(voyage,cleared.length>0);
  inFlightBrief=true;
  return transition('field-brief');
}

function cleanDust(button) {
  const spot=Number(button.dataset.value),camera=voyage.camera;
  if(run.phase!=='orbit'||camera?.stage!=='dust'||![0,1,2].includes(spot)||camera.cleaned.includes(spot))return;
  camera.cleaned.push(spot);
  sound.play('brush');
  if(camera.cleaned.length===3){
    dustPointer=null;
    camera.stage='ready';
    return refresh('[data-action="planet-shutter"]');
  }
  button.hidden=true;
  if(keyboard)screen.querySelector('[data-action="clean-lens"]:not([hidden])')?.focus();
}

screen.addEventListener('click',event=>{
  const button=event.target.closest('button[data-action]');
  keyboard=event.detail===0;
  if(!button)return;
  sound.unlock();
  const {action,value}=button.dataset;
  switch(action){
    case 'choose-mission':
      if(!FIELD_MISSIONS.includes(value))return;
      missionTarget=value;
      return refresh(`[data-action="choose-mission"][data-value="${value}"]`);
    case 'mission-build':
      if(missionTarget==='earth'&&!voyage.sent){
        chooseDestination(voyage,'earth');
        transition('voyage','#voyage-scene');
        return offerArrival();
      }
      refitOrigin=EARTH_PORT;
      planned=missionTarget==='earth'?'moon':missionTarget;
      return transition('workshop');
    case 'next-mission':return openNextMission();
    case 'mission-refit':
      if(atEarth(voyage)||atMoon(voyage)||nearPlanet(voyage)){
        refitOrigin={x:voyage.x,y:voyage.y};
      }else{
        if(voyage.fuel){
          chooseDestination(voyage,'earth');
          chart=false;
          arrivalSeen=null;
          return transition('voyage','#voyage-scene');
        }
        refitOrigin=EARTH_PORT;
      }
      planned=missionTarget;
      return transition('workshop');
    case 'mission-fly':
      if(!canFlyOnward(missionTarget,voyage))return;
      chooseDestination(voyage,missionTarget);
      chart=false;
      arrivalSeen=null;
      transition('voyage','#voyage-scene');
      return offerArrival();
    case 'arrival-continue':return transition('voyage','#voyage-scene');
    case 'chart-group':
      chartGroup=value;
      return refresh(`[data-action="chart-group"][data-value="${value}"]`);
    case 'album-group':
      albumGroup=value;
      justSent=false;
      return refresh(`[data-action="album-group"][data-value="${value}"]`);
    case 'briefing':
      if(!chooseDestination(voyage,value))return;
      planned=value;
      return refresh(`[data-action="briefing"][data-value="${value}"]`);
    case 'fuel-load':
      if(!FUEL_LOADS.includes(Number(value)))return;
      fill=Number(value);
      return refresh(`[data-action="fuel-load"][data-value="${value}"]`);
    case 'part-tab':
      fitted=undefined;
      if(PARTS[Number(value)])category=Number(value);
      return refresh(`[data-action="part-tab"][data-value="${category}"]`);
    case 'fit-part':return installPart(Number(value));
    case 'fly-built':return beginFlight();
    case 'chart':
      pilot.stop();
      chart=!chart;
      if(chart)chartGroup=mapGroup(voyage.destination);
      else if(offerArrival())return;
      return refresh('[data-action="chart"]');
    case 'destination':
      if(chooseDestination(voyage,value)){
        pilot.stop();
        chart=false;
        arrivalSeen=null;
        if(offerArrival())return;
        return refresh('#voyage-scene');
      }
      return;
    case 'orbit-camera':
      if(!chart&&startCamera(voyage))return transition('orbit','[data-action="focus-planet"]');
      return;
    case 'focus-planet': {
      if(run.phase!=='orbit')return;
      const result=advanceOrbitScan(voyage.camera,value,reduced.matches);
      if(!result)return;
      if(result==='ready'){
        sound.play('aim');
        return refresh('.orbit-tools [data-action="planet-shutter"]');
      }
      if(result==='aim'){
        sound.play('aim');
        return placeOrbitAim(voyage.camera);
      }
      if(result==='scan'){
        sound.play('aim');
        return refresh('[data-action="focus-planet"]');
      }
      tell(result);
      screen.querySelector('.orbit-task-hint').textContent=result;
      if(!reduced.matches)button.animate([{translate:'0'},{translate:'-3px'},{translate:'3px'},{translate:'0'}],{duration:180});
      return;
    }
    case 'mars-touchdown':
      if(run.phase!=='orbit'||voyage.camera?.stage!=='descent')return;
      if(!voyage.camera.overPad){
        sound.play('retry');
        screen.querySelector('.mars-instruction').textContent='Wait for the ring to glow';
        return tell('Wait for the ring to glow.');
      }
      voyage.camera.stage='landed';
      voyage.camera.cleaned=[];
      marsWalk={...mission(),surface:'mars',justLanded:true};
      sound.play('land',reduced.matches?0:.43);
      return transition('mars-surface','#moon-scene');
    case 'mars-look':return inspectSite();
    case 'mars-return':return transition('mars-surface','#moon-scene');
    case 'clean-lens':return cleanDust(button);
    case 'planet-shutter': {
      const id=capturePlanet(voyage,cleared.length>0);
      if(!id)return;
      voyage.camera.justCaptured=true;
      voyage.camera.supply=receiveSupply(voyage);
      sound.play('camera');
      saveVoyage();
      tell('Photo added to the album.');
      return refresh('[data-action="next-mission"]');
    }
    case 'land-moon':if(!chart)return land();return;
    case 'walk-to': {
      if(!surfaceActive())return;
      if(value==='base')return walkToward(.50);
      const surface=surfaceRun();
      const site=expedition(surface).sites.find(item=>item.id===value);
      if(currentLandmark(surface)?.id===value)return inspectSite();
      if(site)return walkToward(site.approach,site.id);
      return;
    }
    case 'survey':return inspectSite();
    case 'return-moon':
      transition('moon','#moon-scene');
      if(value==='base')return walkToward(.50);
      return;
    case 'moon-shutter':
      if(moonPhoto(run)){
        coach.complete('photo');
        surveyCaptured=true;
        sound.play('camera');
        return refresh('[data-action="return-moon"]');
      }
      return;
    case 'lander':
    case 'postcard':
      if(action==='lander'&&surfaceActive()&&!atLander(surfaceRun()))return walkToward(.50);
      if(sendPostcard(run)){
        coach.complete('postcard');
        moonSupply=cleared.includes(run.expedition)?0:receiveSupply(voyage);
        if(!cleared.includes(run.expedition))cleared.push(run.expedition);
        save('expeditions',cleared);
        chooseDestination(voyage,nextMission(voyage,true));
        sound.play('send');
        return transition('postcard');
      }
      return;
    case 'space-album':
      justSent=false;
      albumGroup=mapGroup(voyage.destination);
      return transition('space-album');
    case 'back-to-space':chart=false;return transition('voyage','#voyage-scene');
    case 'back-to-earth': {
      const docked=atEarth(voyage)||atMoon(voyage)||nearPlanet(voyage);
      if(docked||!voyage.fuel){
        refitOrigin=docked?{x:voyage.x,y:voyage.y}:EARTH_PORT;
        planned=voyage.destination==='earth'?nextMission(voyage,cleared.length>0):voyage.destination;
        if(!docked&&!voyage.fuel&&planned==='earth'&&!voyage.sent){
          launchVoyage(voyage,voyage.profile);
          arrivalSeen=null;
          transition('voyage','#voyage-scene');
          return offerArrival();
        }
        if(atEarth(voyage)&&planned==='earth')planned='moon';
        fitted=undefined;
        return transition('workshop');
      }
      return;
    }
    case 'transmit-album':
      if(canTransmit(voyage,cleared.length>0)&&!voyage.sent){
        voyage.sent=true;
        justSent=true;
        saveVoyage();
        sound.play('send');
        return transition('space-album');
      }
  }
});

function installPart(part) {
  if(!fitPart(rocket,category,part))return;
  sound.play('place');
  fitted=category;
  const next=PART_ORDER.find(index=>rocket[index]===null);
  if(next!==undefined)category=next;
  refresh(next===undefined?'[data-action="fly-built"]':'[data-action="fit-part"]');
}

bindWorkshopDrag(screen,part=>{
  keyboard=false;
  sound.unlock();
  installPart(part);
});

function audioButton() {
  soundButton.setAttribute('aria-label',sound.muted?'Turn sound on':'Turn sound off');
  soundButton.innerHTML=`<img src="./assets/${sound.muted?'sound-muted-gloss':'sound-gloss'}.webp" alt="">`;
}
soundButton.addEventListener('click',()=>{sound.toggle();audioButton();});
audioButton();
document.querySelector('.hint-button').addEventListener('click',()=>{sound.unlock();cue(true);});

function aimWalk(event) {
  const world=screen.querySelector('.moon-world')?.getBoundingClientRect();
  if(world?.width)walkToward(clamp((event.clientX-world.left)/world.width,.075,.925));
}

screen.addEventListener('pointerdown',event=>{
  const lens=event.target.closest('.lens-dust');
  if(lens&&event.button===0&&dustPointer===null){
    keyboard=false;
    sound.unlock();
    dustPointer=event.pointerId;
    try{lens.setPointerCapture(event.pointerId);}catch{}
    return brushUnderPointer(event);
  }
  const scene=event.target.closest('.moon-scene');
  if(!scene||!surfaceActive()||event.target.closest('button')||event.button!==0||surfacePointer!==null)return;
  event.preventDefault();
  sound.unlock();
  keyboard=false;
  moving.clear();
  surfacePointer=event.pointerId;
  scene.focus({preventScroll:true});
  aimWalk(event);
  try{scene.setPointerCapture(event.pointerId);}catch{}
});
screen.addEventListener('pointermove',event=>{
  if(surfacePointer===event.pointerId)aimWalk(event);
  if(dustPointer===event.pointerId)brushUnderPointer(event);
});
function brushUnderPointer(event) {
  const spot=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-action="clean-lens"]');
  if(spot)cleanDust(spot);
}
for(const event of ['pointerup','pointercancel','lostpointercapture']){
  screen.addEventListener(event,e=>{
    if(surfacePointer===e.pointerId)surfacePointer=null;
    if(dustPointer===e.pointerId)dustPointer=null;
  });
}
window.addEventListener('keydown',event=>{
  if(!surfaceActive()||event.altKey||event.ctrlKey||event.metaKey)return;
  const direction=directions[event.key.length===1?event.key.toLowerCase():event.key];
  if(direction){
    event.preventDefault();
    keyboard=true;
    walkGoal=null;
    walkInspect=null;
    moving.set(event.code,direction);
    ensureWalking();
  }else if(event.code==='Space'&&event.target.id==='moon-scene'){
    event.preventDefault();
    if(!event.repeat)inspectSite();
  }
});
window.addEventListener('keyup',event=>moving.delete(event.code));
window.addEventListener('blur',stopWalking);
window.addEventListener('resize',()=>{
  sound.setPaused(portrait.matches);
  if(portrait.matches){pilot.stop();stopWalking();}
  else{moonPosition();placeVoyage(voyage,chart,cleared.length>0);}
  teachMission();
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pilot.stop();stopWalking();}
});
if(new URLSearchParams(location.search).has('debug')){
  window.__moonMission=()=>run;
  window.__spaceVoyage=()=>voyage;
}
try {
  refresh();
  setLaunchProgress(52);
  const art = [
    'cruise', 'hangar', 'voyage-stars', 'play-button-face', 'play-green-face',
    'hand', 'sound-gloss', 'sound-muted-gloss', 'rocket', 'brush', 'stars',
    'camera', 'check', 'dish', 'dust', 'lander', 'lookout', 'mars-landing', 'postcard',
    'explorer-idle', 'explorer-walk', 'sun',
    ...DESTINATIONS.map(planet=>planet.id),
    ...PLANETS.map(planet=>planet.id+'-detail'),
    ...ASTEROIDS.map(rock=>rock.sprite),
    ...PARTS.flatMap(part=>part.options.map(option=>option.sprite)),
    ...MISSIONS.flatMap(({map,sites})=>[map,...sites.map(site=>site.id)]),
  ];
  await loadLaunchScene(screen, [coachHand, ...art.map(id=>`./assets/${id}.webp`)], 52, ['600 1em Fredoka']);
  finishLaunch();
} catch(error) {
  console.error(error);
  if(!showLaunchError())throw error;
}
