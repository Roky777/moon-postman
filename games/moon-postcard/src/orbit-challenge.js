const challenges={
  mercury:{type:'match',hint:'Match this crater view',step:'Match craters'},
  venus:{type:'clouds',hint:'Tap when the clouds open',step:'Watch clouds'},
  jupiter:{type:'track',hint:'Catch the moving storm',step:'Track storm'},
  saturn:{type:'align',hint:'Slide the camera over the rings',step:'Line up rings',target:3},
  uranus:{type:'align',hint:'Turn the camera to match the tilt',step:'Match the tilt',target:0},
  neptune:{type:'scan',hint:'Scan both bright clouds',step:'Scan clouds'}
};

export const orbitChallenge=id=>challenges[id];

export function createOrbitScan(planet) {
  return {planet,stage:'scan',position:2,scanned:[],clear:false};
}

export function advanceOrbitScan(camera,value,reduced=false) {
  if(camera?.stage!=='scan')return false;
  const {type,target}=orbitChallenge(camera.planet);
  let ready=false;
  switch(type){
    case 'match':
      if(value!=='center')return 'Try another crater';
      ready=true;
      break;
    case 'clouds':
      if(value!=='clouds')return false;
      if(!camera.clear&&!reduced)return 'Wait for the clouds to open';
      ready=true;
      break;
    case 'track':
      ready=value==='storm';
      break;
    case 'align':
      if(value==='left'||value==='right'){
        camera.position=Math.min(4,Math.max(0,camera.position+(value==='left'?-1:1)));
        return 'aim';
      }
      if(value!=='align')return false;
      if(camera.position!==target)return 'Match the gold frame';
      ready=true;
      break;
    case 'scan':
      if(!['upper','lower'].includes(value)||camera.scanned.includes(value))return false;
      camera.scanned.push(value);
      if(camera.scanned.length<2)return 'scan';
      ready=true;
      break;
  }
  if(!ready)return false;
  camera.stage='ready';
  return 'ready';
}

export function cloudOpening(elapsed) {
  const phase=elapsed%5900;
  const opening=Math.min(1,Math.max(0,(phase-1200)/480),Math.max(0,(5500-phase)/480));
  return {opening,clear:opening>=.88};
}
