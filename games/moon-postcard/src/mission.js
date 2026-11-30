export const MISSIONS = [
  {name:'Crater Trail', map:'moon-map', sites:[
    {id:'crater', position:.17, approach:.20, name:'Crater', caption:'A crater is a hollow with a raised edge.'},
    {id:'rocks', position:.83, approach:.81, name:'Moon rocks', caption:'Moon rocks come in many shapes and sizes.'}
  ]},
  {name:'Earthrise Ridge', map:'ridge-map', sites:[
    {id:'earthrise', position:.17, approach:.20, name:'Earth from the Moon', caption:'Sunlight lights one side of Earth. The other side is night.'},
    {id:'tracks', position:.83, approach:.81, name:'Rover tracks', caption:'Old rover tracks can last on the Moon because it has no wind.'}
  ]}
];

export const clamp = (value,min,max) => Math.min(max,Math.max(min,value));
const MARS_TRAIL={name:'Olympus Mons', map:'mars-landing', sites:[
  {id:'mars-detail',position:.26,approach:.27,name:'Volcano lookout'}
]};

export const expedition = run => run.surface==='mars'?MARS_TRAIL:MISSIONS[run.expedition];

export function mission(index = 0) {
  return {expedition:index, phase:'field-brief', position:.50, facing:1, photos:[], survey:null};
}

export const hasPhoto = (run,id) => run.photos.includes(id);

export function currentLandmark(run) {
  return expedition(run).sites.find(site=>Math.abs(run.position-site.approach)<=.067);
}

export function openSurvey(run) {
  const landmark=currentLandmark(run);
  if(run.phase!=='moon'||!landmark)return false;
  run.survey=landmark.id;
  run.phase='survey';
  return true;
}

export function moonPhoto(run) {
  const landmark=currentLandmark(run);
  if(run.phase!=='survey'||run.survey!==landmark?.id||hasPhoto(run,landmark.id))return null;
  run.photos.push(landmark.id);
  return landmark;
}

export const atLander = run => Math.abs(run.position-.50)<=.075;

export function sendPostcard(run) {
  if(run.phase!=='moon'||!atLander(run)||!expedition(run).sites.every(({id})=>hasPhoto(run,id)))return false;
  run.phase='postcard';
  return true;
}
