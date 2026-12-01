import test from 'node:test';
import assert from 'node:assert/strict';
import {firstContact, impactVelocity} from '../src/flight-collision.js';
import {rockPosition} from '../src/asteroids.js';
import {ASTEROIDS, DESTINATIONS, EARTH_PORT, FIELD_MISSIONS, ORBITS, SUN, approachPoint, arrivalFor, atEarth, atMoon, beginVoyage, bestBuild, buildReport, canTransmit, capturePlanet, chooseDestination, fly, launchVoyage, nextMission, MOON_PORT, PLANETS, navigationPoint, receiveSupply, startCamera} from '../src/voyage.js';
import {built, fitPart, loadParts, PARTS, rocketLayout, rocketPicture, rocketStats, flightPerformance} from '../src/rocket.js';
import {advanceOrbitScan, cloudOpening} from '../src/orbit-challenge.js';

test('the fourth part has to be fitted in existing saved rockets',()=>{
  const rocket=loadParts([2,1,0]);
  assert.deepEqual(rocket,[2,1,0,null]);
  assert.equal(built(rocket),false);
  assert.equal(fitPart(rocket,3,3),false);
  assert.equal(fitPart(rocket,3,2),true);
  assert.equal(built(rocket),true);
  assert.match(rocketPicture(rocket),/nose-gold\.webp/);
  assert.match(rocketPicture(rocket),/core-large\.webp/);
});

test('fuel weight can overload an engine and a lighter fill can make the trip',()=>{
  const full=rocketStats([1,0,0,2]), partial=rocketStats([1,0,0,2],.45);
  assert.equal(buildReport('moon',full).heavy,true);
  assert.equal(buildReport('moon',partial).heavy,false);
  assert.equal(buildReport('moon',partial).fits,true);
  assert.equal(buildReport('neptune',rocketStats([0,1,0,0])).fits,false);
  const running=flightPerformance(partial,partial.fuel/2);
  assert.ok(running.mass<partial.mass&&running.burn<partial.burn&&running.speed>partial.speed);
  const voyage=beginVoyage();
  launchVoyage(voyage,partial);
  receiveSupply(voyage);
  assert.equal(voyage.fuel,partial.maxFuel);
  assert.ok(flightPerformance(partial,voyage.fuel).load<=1);
});

test('different mission builds can reach each world in the expanded sector',()=>{
  const setups=new Set();
  for(const id of FIELD_MISSIONS){
    const site=DESTINATIONS.find(item=>item.id===id);
    const best=bestBuild(id);
    setups.add(JSON.stringify(best));
    const profile=rocketStats(best.parts,best.fill);
    assert.ok(buildReport(id,profile).fits,id);
    const voyage=beginVoyage();
    chooseDestination(voyage,id);
    launchVoyage(voyage,profile);
    for(let step=0;step<1500&&voyage.fuel&&!arrivalFor(voyage,true);step++){
      const point=navigationPoint(site,voyage);
      fly(voyage,point.x-voyage.x,point.y-voyage.y,40);
    }
    assert.equal(arrivalFor(voyage,true)?.id,id);
    if(site.outer)assert.ok(voyage.age>=25000&&voyage.encounter>=3,id);
  }
  assert.equal(setups.size,FIELD_MISSIONS.length);
});

test('the engine burns fuel under thrust with a shield protecting the ship from a graze',()=>{
  const voyage=beginVoyage();
  const profile=rocketStats([0,2,3,2],.70);
  launchVoyage(voyage,profile);
  fly(voyage,1,0,30);
  assert.ok(voyage.fuel<profile.capacity);
  const afterBurn=voyage.fuel;
  fly(voyage,1,0,30,false);
  assert.equal(voyage.fuel,afterBurn);
  const rock=ASTEROIDS[0], center=rockPosition(rock,voyage.age+30);
  voyage.x=center.x-rock.r*.83-17;
  voyage.y=center.y;
  assert.equal(fly(voyage,1,0,30,false),'Shield held');
  assert.equal(voyage.shield,profile.shield-1);
  assert.equal(voyage.fuel,afterBurn);
  voyage.shield=0;
  voyage.age+=1000;
  const recovering=rockPosition(rock,voyage.age+30);
  voyage.x=recovering.x-rock.r*.83-17;
  voyage.y=recovering.y;
  assert.equal(fly(voyage,1,0,30,false),null);
  assert.equal(voyage.fuel,afterBurn);
  voyage.age+=1000;
  const moved=rockPosition(rock,voyage.age+30);
  voyage.x=moved.x-rock.r*.83-17;
  voyage.y=moved.y;
  assert.equal(fly(voyage,1,0,30,false),'Fuel lost');
  assert.equal(voyage.fuel,afterBurn-13);
});

test('an empty tank stops thrust and refitting keeps captured photos',()=>{
  const voyage=beginVoyage(['mars-wide','mars-detail']);
  launchVoyage(voyage,rocketStats([0,1,0,0]));
  voyage.x=515;
  voyage.fuel=0;
  fly(voyage,1,0,50);
  assert.equal(voyage.x,515);
  launchVoyage(voyage,rocketStats([0,1,0,1],.70),MOON_PORT);
  assert.equal(voyage.fuel,186);
  assert.equal(voyage.x,MOON_PORT.x);
  assert.deepEqual(voyage.photos,['mars-wide','mars-detail']);
});

test('one shutter tap stores both views after reaching a planet',()=>{
  const voyage=beginVoyage();
  assert.equal(atMoon(voyage),false);
  assert.equal(startCamera(voyage),false);
  Object.assign(voyage,MOON_PORT);
  assert.equal(atMoon(voyage),true);
  for(const site of PLANETS){
    Object.assign(voyage,site.port);
    assert.equal(startCamera(voyage),true);
    if(site.id==='mars'){
      assert.equal(capturePlanet(voyage,false),null);
      voyage.camera.stage='landed';
      assert.equal(capturePlanet(voyage,false),null);
      voyage.camera.stage='ready';
    }else{
      assert.equal(capturePlanet(voyage,false),null);
      const inputs={
        mercury:['center'],venus:['clouds'],jupiter:['storm'],
        saturn:['right','align'],uranus:['left','left','align'],neptune:['lower','upper']
      };
      for(const input of inputs[site.id])advanceOrbitScan(voyage.camera,input,true);
      assert.equal(voyage.camera.stage,'ready');
    }
    assert.equal(capturePlanet(voyage,false),site.id);
    assert.equal(capturePlanet(voyage,false),null);
  }
  assert.equal(voyage.photos.length,PLANETS.length*2);
  assert.equal(voyage.destination,'moon');
  assert.equal(canTransmit(voyage,true),false);
  Object.assign(voyage,EARTH_PORT);
  assert.equal(canTransmit(voyage,false),false);
  assert.equal(canTransmit(voyage,true),true);
});

test('orbit challenges give a retry without using fuel or skipping the photo',()=>{
  const voyage=beginVoyage();
  Object.assign(voyage,PLANETS.find(site=>site.id==='mercury').port);
  startCamera(voyage);
  const fuel=voyage.fuel;
  assert.equal(advanceOrbitScan(voyage.camera,'left'),'Try another crater');
  assert.equal(capturePlanet(voyage,false),null);
  assert.equal(voyage.fuel,fuel);
  assert.equal(advanceOrbitScan(voyage.camera,'center'),'ready');

  Object.assign(voyage,PLANETS.find(site=>site.id==='venus').port);
  startCamera(voyage);
  assert.equal(cloudOpening(100).clear,false);
  assert.equal(advanceOrbitScan(voyage.camera,'clouds'),'Wait for the clouds to open');
  voyage.camera.clear=cloudOpening(2200).clear;
  assert.equal(advanceOrbitScan(voyage.camera,'clouds'),'ready');
  assert.equal(cloudOpening(5950).clear,false);

  Object.assign(voyage,PLANETS.find(site=>site.id==='neptune').port);
  startCamera(voyage);
  assert.equal(advanceOrbitScan(voyage.camera,'lower'),'scan');
  assert.equal(advanceOrbitScan(voyage.camera,'lower'),false);
  assert.equal(capturePlanet(voyage,false),null);
  assert.equal(advanceOrbitScan(voyage.camera,'upper'),'ready');
});

test('flying cannot pass through a planet disk or leave the chart',()=>{
  const voyage=beginVoyage();
  const planet=PLANETS[0];
  voyage.x=planet.x-planet.size*.45-2;
  voyage.y=planet.y;
  fly(voyage,1,0,50);
  assert.ok(voyage.x<=planet.x-planet.size*.45);
  voyage.y=65;
  for(let i=0;i<5;i++)fly(voyage,0,-1,50);
  assert.equal(voyage.y,55);
});

test('the chart orbits use the same positions as the nested destinations',()=>{
  for(const site of DESTINATIONS){
    const center=site.id==='moon'?DESTINATIONS[0]:SUN;
    assert.ok(Math.abs(Math.hypot(site.x-center.x,site.y-center.y)-site.orbit)<1);
    assert.ok(ORBITS.some(({radius,x,y})=>radius===site.orbit&&x===center.x&&y===center.y));
  }
});

test('a crossing asteroid can hit a beelining ship or be steered around',()=>{
  const mars=PLANETS.find(planet=>planet.id==='mars').port;
  const ship=beginVoyage();
  launchVoyage(ship,rocketStats([0,2,3,2],.70));
  chooseDestination(ship,'mars');
  const advance=()=>fly(ship,mars.x-ship.x,mars.y-ship.y,25);
  for(let i=0;i<240&&!ship.hazard;i++)advance();
  assert.ok(ship.hazard);
  const rock=ship.hazard;
  assert.notDeepEqual(rockPosition(rock,rock.born),rock.cross);
  const dodging=structuredClone(ship);
  let impact;
  for(let i=0;i<100&&!impact;i++)impact=advance();
  assert.equal(ship.shield,2);
  assert.equal(ship.impact,'Shield held');
  assert.ok(ship.rebound);
  assert.equal(ship.hazard,rock);
  for(let i=0;i<120&&dodging.hazard;i++)fly(dodging,1,0,25);
  assert.equal(dodging.shield,3);
});

test('new parts give early alerts, cushion hits and trade speed for tank size',()=>{
  assert.equal(built(loadParts([3,3,3,2])),true);
  const base=rocketStats([0,1,0,2]), fitted=rocketStats([3,3,3,2]);
  assert.ok(fitted.warning>base.warning);
  assert.ok(fitted.hitLoss<base.hitLoss);
  assert.ok(rocketStats([3,3,3,0]).speed>fitted.speed);
  assert.ok(rocketStats([3,3,3,0]).capacity<fitted.capacity);
});

test('the home beacon guides a ship to the side of Earth it approaches from',()=>{
  const earth=DESTINATIONS[0];
  const voyage=beginVoyage();
  voyage.x=earth.x+earth.size;
  voyage.y=earth.y;
  const beacon=approachPoint(earth,voyage);
  assert.equal(beacon.x,earth.x+earth.approach);
  assert.equal(beacon.y,earth.y);
  assert.equal(atEarth(voyage),false);
  Object.assign(voyage,beacon);
  assert.equal(atEarth(voyage),true);
});

test('a full-speed hit is swept to the hull and bounces differently from a scrape',()=>{
  const obstacle={x:100,y:0,r:36,vx:0,vy:0,rock:true};
  const velocity={x:.5,y:0};
  const direct=firstContact({x:0,y:0},velocity,0,60,[obstacle]);
  assert.ok(direct.t>0&&direct.t<1);
  assert.ok(impactVelocity(velocity,direct).x<0);
  const glance=firstContact({x:0,y:34},velocity,0,60,[obstacle]);
  const after=impactVelocity(velocity,glance);
  assert.ok(after.x>0&&after.y>0);
  assert.ok(Math.hypot(after.x,after.y)<.5);
});

test('a crossing rock can make contact even if the player lets go and waits',()=>{
  const voyage=beginVoyage();
  voyage.x=3100;
  voyage.y=2600;
  voyage.hazard={x:3100,y:2500,vx:0,vy:.32,born:0,expires:700,r:40};
  const shield=voyage.shield;
  for(let i=0;i<8&&voyage.shield===shield;i++)fly(voyage,0,0,45,false,0);
  assert.equal(voyage.shield,shield-1);
  assert.ok(voyage.rebound.y>0);
  assert.ok(voyage.hazard);
});

test('each rocket part keeps its intrinsic proportions and overlaps only at a seam',()=>{
  for(const choices of [[2,1,2,0],[3,3,3,2],[0,0,0,1]]){
    const {pieces}=rocketLayout(choices);
    assert.deepEqual(pieces.map(({slot})=>slot),[0,1,3,2]);
    for(const [i,piece] of pieces.entries()){
      const {size}=PARTS[piece.slot].options[choices[piece.slot]];
      assert.ok(Math.abs(piece.width/piece.height-size[0]/size[1])<.0001);
      if(i>0){
        const previous=pieces[i-1];
        assert.ok(previous.top+previous.height>piece.top);
        assert.ok(previous.top+previous.height-piece.top<.07);
      }
    }
  }
});


test('missions resume after saved discoveries and keep the full new album requirement',()=>{
  const records=['mars','jupiter','saturn'].flatMap(id=>[id+'-wide',id+'-detail']);
  const voyage=beginVoyage(records,true,true);
  assert.equal(voyage.sent,false);
  assert.equal(nextMission(voyage,false),'moon');
  assert.equal(nextMission(voyage,true),'venus');
  assert.ok(!canTransmit(voyage,true));
  for(const id of FIELD_MISSIONS.slice(1)){
    if(!voyage.photos.includes(id+'-detail'))voyage.photos.push(id+'-wide',id+'-detail');
  }
  assert.equal(nextMission(voyage,true),'earth');
  assert.ok(canTransmit(voyage,true));
});


test('arrival offers the next usable action for the selected destination',()=>{
  const voyage=beginVoyage();
  assert.equal(arrivalFor(voyage,false),null);
  Object.assign(voyage,MOON_PORT);
  assert.equal(arrivalFor(voyage,false)?.action,'land-moon');
  chooseDestination(voyage,'mars');
  assert.equal(arrivalFor(voyage,false),null);
  Object.assign(voyage,PLANETS.find(site=>site.id==='mars').port);
  assert.equal(arrivalFor(voyage,true)?.label,'Land on Mars');
  voyage.photos.push('mars-wide','mars-detail');
  assert.equal(arrivalFor(voyage,true)?.label,'See your photo');
  chooseDestination(voyage,'earth');
  Object.assign(voyage,EARTH_PORT);
  assert.equal(arrivalFor(voyage,true)?.action,'back-to-earth');
  voyage.photos=PLANETS.flatMap(({id})=>[id+'-wide',id+'-detail']);
  assert.equal(arrivalFor(voyage,true)?.action,'transmit-album');
});
