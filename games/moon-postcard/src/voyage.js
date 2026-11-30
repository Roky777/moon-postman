import {sectorRocks, rockPosition} from './asteroids.js';
import {flightPerformance, rocketStats, travelEstimate, FUEL_LOADS, PARTS} from './rocket.js';
import {firstContact, impactVelocity} from './flight-collision.js';
import {createOrbitScan,orbitChallenge} from './orbit-challenge.js';

export const SECTOR = {width:22000,height:22000};
export const SUN = {id:'sun',x:11000,y:11000,size:530};
const radial=(origin,distance,degrees)=>{
  const angle=degrees*Math.PI/180;
  return {x:Math.round(origin.x+distance*Math.cos(angle)),y:Math.round(origin.y+distance*Math.sin(angle))};
};
const world=(id,name,orbit,angle,size,approach,details={})=>({
  id,name,...radial(SUN,orbit,angle),orbit,size,approach,...details
});
const earth=world('earth','Earth',2050,152,330,166);
const moon={id:'moon',name:'Moon',...radial(earth,1780,172),orbit:1780,size:180,approach:108};
export const PLANETS = [
  world('mercury','Mercury',1090,44,174,108,{subject:'Crater rays',detail:'Space rocks made many craters on Mercury.'}),
  world('venus','Venus',1570,327,242,144,{subject:'Venus clouds',detail:'Thick clouds wrap all the way around Venus.'}),
  world('mars','Mars',3740,253,295,163,{subject:'Olympus Mons',detail:'Mars has the largest volcano in the Solar System.'}),
  world('jupiter','Jupiter',5500,314,388,225,{outer:true,subject:'The Great Red Spot',detail:'The Great Red Spot is a giant storm on Jupiter.'}),
  world('saturn','Saturn',7100,34,475,290,{outer:true,subject:'Saturn’s rings',detail:'Saturn’s rings are made mostly of pieces of ice and rock.'}),
  world('uranus','Uranus',8650,226,365,215,{outer:true,subject:'Tilted rings',detail:'Uranus spins tipped on its side.'}),
  world('neptune','Neptune',10100,139,368,218,{outer:true,subject:'Neptune clouds',detail:'Fast winds whip through Neptune’s clouds.'})
];
earth.port=radial(earth,earth.approach+42,218);
for(const site of [moon,...PLANETS]){
  const towardHome=Math.atan2(earth.port.y-site.y,earth.port.x-site.x)*180/Math.PI;
  site.port=radial(site,site.approach,towardHome);
}
export const DESTINATIONS=[earth,moon,...PLANETS];
export const FIELD_MISSIONS=['moon','mars','venus','mercury','jupiter','saturn','uranus','neptune'];
export const fieldComplete=(voyage,id,moonComplete)=>id==='moon'?moonComplete:voyage.photos.includes(id+'-detail');
export const nextMission=(voyage,moonComplete)=>FIELD_MISSIONS.find(id=>!fieldComplete(voyage,id,moonComplete))||'earth';
export const mapGroup=id=>DESTINATIONS.find(site=>site.id===id)?.outer?'outer':'inner';
export const ORBITS=[...DESTINATIONS.filter(site=>site!==moon).map(site=>({...SUN,radius:site.orbit})),{...earth,radius:moon.orbit,local:true}];
const BODIES=[SUN,...DESTINATIONS];
const SOLIDS=BODIES.map(({x,y,size})=>({x,y,r:size*.45,vx:0,vy:0}));
export const ASTEROIDS=sectorRocks(SUN).filter(rock=>
  !BODIES.some(site=>Math.hypot(site.x-rock.x,site.y-rock.y)<site.size*.50+rock.r+65||
    site.port&&Math.hypot(site.port.x-rock.x,site.port.y-rock.y)<rock.r+145)
);
export const EARTH_PORT=earth.port;
export const MOON_PORT=moon.port;
const inApproach=(voyage,site)=>Math.hypot(site.x-voyage.x,site.y-voyage.y)<=site.approach+65;
export const atMoon=voyage=>inApproach(voyage,moon);
export const atEarth=voyage=>inApproach(voyage,earth);

export function approachPoint(site,position) {
  const heading=Math.atan2(position.y-site.y,position.x-site.x);
  return {x:site.x+Math.cos(heading)*site.approach,y:site.y+Math.sin(heading)*site.approach};
}

export function navigationPoint(site,position) {
  const destination=approachPoint(site,position);
  const dx=destination.x-position.x,dy=destination.y-position.y;
  const length=Math.hypot(dx,dy);
  if(length<1)return destination;
  const ux=dx/length,uy=dy/length;
  let waypoint=destination,first=length;
  function consider(x,y,clearance,lookAhead){
    const rx=x-position.x,ry=y-position.y;
    const along=rx*ux+ry*uy,across=-rx*uy+ry*ux;
    if(along<=0||along>=Math.min(first,lookAhead)||Math.abs(across)>=clearance)return;
    const side=across>=0?-1:1;
    waypoint={x:x-uy*clearance*1.30*side+ux*65,y:y+ux*clearance*1.30*side+uy*65};
    first=along;
  }
  for(const body of BODIES){
    if(body!==site)consider(body.x,body.y,body.size*.45+80,Infinity);
  }
  for(const rock of ASTEROIDS){
    if(Math.abs(rock.x-position.x)>410||Math.abs(rock.y-position.y)>410)continue;
    const {x,y}=rockPosition(rock,position.age||0);
    consider(x,y,rock.r+46,340);
  }
  return waypoint;
}
export const canTransmit=(voyage,moonComplete)=>moonComplete&&voyage.photos.length===photoIds.size&&atEarth(voyage);
const limit=(value,min,max)=>Math.min(max,Math.max(min,value));
const photoIds=new Set(PLANETS.flatMap(({id})=>[`${id}-wide`,`${id}-detail`]));

export function beginVoyage(records = [], sent = false, moonComplete = false) {
  const photos=[...new Set(records.filter(id=>photoIds.has(id)))];

  const profile=rocketStats([0,1,0,0]);
  return {...EARTH_PORT,bearing:218*Math.PI/180,destination:nextMission({photos},moonComplete), camera:null, profile, fuel:profile.fuel, shield:profile.shield, age:0, grazedAt:-5000, lastRock:null, impact:null, rebound:null, hazard:null, nextHazard:880, traveled:0, encounter:0, photos, sent:sent&&photos.length===photoIds.size};
}

export function chooseDestination(voyage,id) {
  if(!['earth','moon'].includes(id)&&!PLANETS.some(planet=>planet.id===id))return false;
  if(voyage.destination!==id)voyage.nextHazard=voyage.traveled+620;
  voyage.destination=id;
  return true;
}

const routes={
  moon:{tip:'Keep it light',speed:1.4,agility:.9},
  mercury:{tip:'Pack a nimble rocket',speed:.8,agility:2.3,reserve:60,rocks:{size:33,speed:.40,gap:1280}},
  venus:{tip:'Save fuel for the long approach',speed:.6,economy:1.3},
  mars:{tip:'Bring shields through the rocks',speed:.8,shield:2},
  jupiter:{tip:'Build for the thick asteroid belt',speed:.55,shield:3,rocks:{size:58,speed:.23,gap:1510}},
  saturn:{tip:'Pack fuel for the long cruise',speed:1.2,economy:.9,rocks:{size:45,speed:.30,gap:1900}},
  uranus:{tip:'Balance protection and fuel',speed:.65,shield:2,economy:1.1},
  neptune:{tip:'Carry spare fuel for the long flight',speed:.8,shield:2,economy:1.7,reserve:115,rocks:{mixed:true,gap:1680}}
};
const TRIP_MARGIN=1.075;
const CROSSING_GAP=1480;

export const flightTip=id=>routes[id]?.tip;

export function tripDistance(id,origin=EARTH_PORT) {
  const site=DESTINATIONS.find(item=>item.id===id);
  if(inApproach(origin,site))return 0;
  return Math.max(0,Math.hypot(site.x-origin.x,site.y-origin.y)-site.approach-35);
}

export function buildReport(id,profile,origin=EARTH_PORT) {
  const route=routes[id]||{};
  const distance=tripDistance(id,origin);
  const reserve=distance?Math.max(0,(route.shield||0)-profile.shield)*profile.hitLoss*.7+
    5+distance*.0035+(route.reserve||0):0;
  const needed=distance*TRIP_MARGIN;
  const estimate=travelEstimate(profile,needed);
  const heavy=profile.load>1;
  const fits=!heavy&&estimate.range>=needed&&estimate.fuelLeft>=reserve;
  const score=fits?estimate.seconds*(route.speed||1)+profile.mass*3+
    profile.basePush/100*(route.agility||.5)+profile.burn*180*(route.economy||.35)+
    Math.max(0,(route.shield||0)-profile.shield)*4-(route.shield||0)*(profile.warning/700):Infinity;
  return {heavy,fits,score};
}

export function bestBuild(id,origin=EARTH_PORT) {
  let best=null,score=Infinity;
  for(const [n] of PARTS[0].options.entries())
    for(const [h] of PARTS[1].options.entries())
      for(const [e] of PARTS[2].options.entries())
        for(const [t] of PARTS[3].options.entries())
          for(const fill of FUEL_LOADS){
            const parts=[n,h,e,t];
            const result=buildReport(id,rocketStats(parts,fill),origin);
            if(result.score<score){
              score=result.score;
              best={parts,fill};
            }
          }
  return best;
}

export function canFlyOnward(id,voyage) {
  const distance=tripDistance(id,voyage);
  if(!distance)return true;
  const gap=routes[id]?.rocks?.gap??CROSSING_GAP;
  const reserve=Math.max(0,Math.ceil(distance/gap)-1-voyage.shield)*voyage.profile.hitLoss+5;
  const needed=distance*TRIP_MARGIN;
  const estimate=travelEstimate(voyage.profile,needed,voyage.fuel);
  return estimate.range>=needed&&estimate.fuelLeft>=reserve;
}

export function receiveSupply(voyage) {
  const supply=Math.min(55,Math.max(0,Math.floor(voyage.profile.maxFuel-voyage.fuel)));
  voyage.fuel+=supply;
  return supply;
}

export function launchVoyage(voyage, profile, origin=EARTH_PORT) {
  Object.assign(voyage,{x:origin.x,y:origin.y,bearing:origin===EARTH_PORT?218*Math.PI/180:voyage.bearing,steered:false,profile,fuel:profile.fuel,
    shield:profile.shield,age:0,grazedAt:-5000,lastRock:null,impact:null,rebound:null,hazard:null,nextHazard:880,traveled:0,encounter:0,camera:null});
}

export function fly(voyage, dx, dy, elapsed, pushing = true, throttle = 1, aim = {x:dx,y:dy}) {
  const dt=limit(elapsed,0,60);
  voyage.rebound=null;
  if(!dt)return null;
  const length=Math.hypot(dx,dy);
  const {profile}=voyage;
  const {burn,speed:cruise,push}=flightPerformance(profile,voyage.fuel);
  const engineOn=pushing&&voyage.fuel>0;
  const speed=length&&(!pushing||engineOn)?cruise*throttle:0;
  const distance=engineOn?Math.min(speed*dt,voyage.fuel/burn):speed*dt;
  if(engineOn)voyage.fuel=Math.max(0,voyage.fuel-distance*burn);
  if(length&&distance)voyage.steered=true;
  if(engineOn&&(aim.x||aim.y)){
    const target=Math.atan2(aim.y,aim.x);
    const delta=target-voyage.bearing;
    const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
    voyage.bearing+=turn*(1-Math.exp(-dt/Math.max(65,push*.7)));
  }

  const velocity={x:length?dx/length*distance/dt:0,y:length?dy/length*distance/dt:0};
  const rocks=voyage.hazard?[...ASTEROIDS,voyage.hazard]:ASTEROIDS;
  const obstacles=[...SOLIDS,...rocks.map(rock=>{
    const from=rockPosition(rock,voyage.age),to=rockPosition(rock,voyage.age+dt);
    return {...from,r:rock.r*.81,vx:(to.x-from.x)/dt,vy:(to.y-from.y)/dt,rock};
  })];

  const contact=firstContact(voyage,velocity,voyage.bearing,dt,obstacles);
  const after=contact?impactVelocity(velocity,contact):velocity;
  const before=contact?dt*contact.t:dt;
  const remaining=dt-before;
  const clearance=contact?contact.overlap+.3:0;
  const nextX=limit(voyage.x+velocity.x*before+after.x*remaining+(contact?contact.nx*clearance:0),55,SECTOR.width-55);
  const nextY=limit(voyage.y+velocity.y*before+after.y*remaining+(contact?contact.ny*clearance:0),55,SECTOR.height-55);
  voyage.traveled+=Math.hypot(nextX-voyage.x,nextY-voyage.y);
  voyage.x=nextX;
  voyage.y=nextY;
  voyage.age+=dt;

  if(length&&distance)updateCrossing(voyage,dx/length,dy/length);
  else if(voyage.hazard&&voyage.age>voyage.hazard.expires)voyage.hazard=null;
  if(after===velocity)return null;

  const magnitude=Math.hypot(after.x,after.y);
  const scale=magnitude?Math.min(1/cruise,1.18/magnitude):0;
  voyage.rebound={x:after.x*scale,y:after.y*scale};
  const rock=contact.obstacle.rock;
  const recovery=rock===voyage.lastRock?1800:630;
  if(!rock||voyage.age-voyage.grazedAt<recovery)return null;
  if(Math.hypot(after.x-velocity.x,after.y-velocity.y)<.065)return null;
  voyage.lastRock=rock;
  voyage.grazedAt=voyage.age;
  if(voyage.shield){
    voyage.shield--;
    voyage.impact='Shield held';
  }else{
    voyage.fuel=Math.max(0,voyage.fuel-profile.hitLoss);
    voyage.impact='Fuel lost';
  }
  return voyage.impact;
}

function updateCrossing(voyage,dx,dy) {
  if(voyage.hazard&&voyage.age>voyage.hazard.expires)voyage.hazard=null;
  if(voyage.hazard||voyage.traveled<voyage.nextHazard)return;
  const goal=approachPoint(DESTINATIONS.find(({id})=>id===voyage.destination),voyage);
  const toX=goal.x-voyage.x,toY=goal.y-voyage.y,remaining=Math.hypot(toX,toY);
  const warningTime=1150+voyage.profile.warning;
  const lead=flightPerformance(voyage.profile,voyage.fuel).speed*warningTime;
  if(remaining<lead+175||(dx*toX+dy*toY)/remaining<.65)return;
  const side=voyage.encounter%2===0?1:-1;
  const pattern=routes[voyage.destination]?.rocks;
  const quick=pattern?.mixed&&voyage.encounter%2===0;
  const speed=pattern?.mixed?(quick ? .41 : .25):pattern?.speed??.32;
  const radius=pattern?.mixed?(quick?35:53):pattern?.size??47;
  const vx=-dy*side*speed,vy=dx*side*speed;
  const cross={x:voyage.x+dx*lead,y:voyage.y+dy*lead};
  if(BODIES.some(({x,y,size})=>Math.hypot(cross.x-x,cross.y-y)<size*.56+115))return;
  voyage.encounter++;
  voyage.nextHazard=voyage.traveled+(pattern?.gap??CROSSING_GAP);
  voyage.hazard={x:cross.x-vx*warningTime,y:cross.y-vy*warningTime,vx,vy,cross,born:voyage.age,
    expires:voyage.age+warningTime+1400,r:radius,sprite:'asteroid-'+(voyage.encounter%4+1)};
}

export function nearPlanet(voyage) {
  return PLANETS.find(site=>inApproach(voyage,site));
}

export function arrivalFor(voyage,moonComplete) {
  const site=DESTINATIONS.find(site=>site.id===voyage.destination);
  if(!site||!inApproach(voyage,site))return null;
  const {id,name}=site;
  if(id==='moon')return {id,name,action:'land-moon',label:'Land on the Moon',icon:'lander',hint:'Take two photos.'};
  if(id==='earth')return !voyage.sent&&canTransmit(voyage,moonComplete)
    ?{id,name,action:'transmit-album',label:'Send album',icon:'dish',hint:'Earth is waiting for your photos.'}
    :{id,name,action:'back-to-earth',label:'Refit rocket',icon:'engine-eco',hint:'Refuel or change your rocket.'};
  if(fieldComplete(voyage,id,moonComplete))return {id,name,action:'orbit-camera',label:'See your photo',icon:'postcard',hint:'You already photographed this planet.'};
  if(id==='mars')return {id,name,action:'orbit-camera',label:'Land on Mars',icon:'lander',hint:'Find the volcano lookout.'};
  return {id,name,action:'orbit-camera',label:'Open camera',icon:'camera',hint:orbitChallenge(id).hint+'.'};
}

export function startCamera(voyage) {
  const planet=nearPlanet(voyage);
  if(!planet)return false;
  const done=fieldComplete(voyage,planet.id,false);
  voyage.camera=done||planet.id==='mars'
    ?{planet:planet.id,stage:done?'view':'descent'}
    :createOrbitScan(planet.id);
  voyage.destination=planet.id;
  return true;
}

export const discoveryCount = voyage => PLANETS.filter(({id})=>voyage.photos.includes(id+'-detail')).length;

export function capturePlanet(voyage,moonComplete) {
  if(voyage.camera?.stage!=='ready')return null;
  const planet=nearPlanet(voyage);
  if(!planet||voyage.camera.planet!==planet.id||voyage.photos.includes(planet.id+'-detail'))return null;
  for(const type of ['wide','detail']){
    const id=planet.id+'-'+type;
    if(!voyage.photos.includes(id))voyage.photos.push(id);
  }
  chooseDestination(voyage,nextMission(voyage,moonComplete));
  return planet.id;
}
