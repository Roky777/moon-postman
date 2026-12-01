export const PARTS = [
  {name:'Nose', options:[
    {sprite:'nose-orange', size:[338,255], fit:0.81, label:'Round', guide:'Steady turn', mass:.08, push:1, glide:1},
    {sprite:'nose-teal', size:[336,266], fit:0.81, label:'Swift', guide:'Fast turn · Long glide', mass:.07, push:.86, glide:1.05},
    {sprite:'nose-gold', size:[330,313], fit:0.81, label:'Guide', guide:'Short glide', mass:.09, push:.95, glide:.78},
    {sprite:'nose-beacon', size:[340,302], fit:0.81, label:'Beacon', guide:'Earlier rock alerts', mass:.13, push:1.02, glide:.93, warning:360}
  ]},
  {name:'Hull', options:[
    {sprite:'body-ivory', size:[310,355], fit:1.00, label:'Light', guide:'Light · Saves fuel', mass:.52, burn:.90, shield:0},
    {sprite:'body-blue', size:[312,355], fit:1.00, label:'Survey', mass:.66, burn:1, shield:1},
    {sprite:'body-armored', size:[330,314], fit:1.00, label:'Armored', guide:'Heavy · Takes hits', mass:.91, burn:1.08, shield:3},
    {sprite:'body-cushion', size:[340,283], fit:1.00, label:'Cushion', guide:'Softer rock hits', mass:.76, burn:1.04, shield:2, hitLoss:7}
  ]},
  {name:'Engine', options:[
    {sprite:'engine-single', size:[355,187], fit:1.04, label:'Steady', guide:'Balanced power', mass:.21, limit:1.68, push:170, glide:315, speed:.47, burn:1},
    {sprite:'engine-twin', size:[355,185], fit:1.04, label:'Quick', guide:'High thrust · Burns fuel', mass:.30, limit:2.37, push:90, glide:242, speed:.59, burn:1.26},
    {sprite:'engine-eco', size:[330,277], fit:1.17, label:'Eco', guide:'For light rockets', mass:.19, limit:1.47, push:192, glide:342, speed:.406, burn:.70},
    {sprite:'engine-cruise', size:[340,227], fit:1.21, label:'Cruise', guide:'Long trips · Heavy loads', mass:.27, limit:2.54, push:250, glide:319, speed:.53, burn:.88}
  ]},
  {name:'Tank', options:[
    {sprite:'core-small', size:[340,164], fit:0.80, label:'Small', capacity:120, mass:.10},
    {sprite:'core-medium', size:[340,204], fit:0.85, label:'Medium', capacity:265, mass:.20},
    {sprite:'core-large', size:[340,194], fit:0.85, label:'Large', capacity:650, mass:.42}
  ]}
];

// Keep the saved slot indices and display sockets in physical order.
export const PART_ORDER=[0,1,3,2];

export function loadParts(choices) {
  return PARTS.map(({options},i)=>Number.isInteger(choices?.[i])&&options[choices[i]]?choices[i]:null);
}

export const built = choices => PARTS.every((_,i)=>choices[i]!==null&&choices[i]!==undefined);

export const FUEL_LOADS=[.45,.70,1];

const FUEL_MASS=.00135;

export function flightPerformance(profile,fuel) {
  const mass=profile.dryMass+fuel*FUEL_MASS;
  const load=mass/profile.limit;
  return {mass,load,speed:.52*profile.baseSpeed*Math.max(.16,1.30-.59*load),
    burn:.036*profile.efficiency*(.68+.35*mass+.26*load*load),
    push:profile.basePush*(.55+.66*load),glide:profile.glide};
}

export function rocketStats(choices,fill=1) {
  const [nose,hull,engine,tank]=PARTS.map(({options},i)=>options[choices[i]??0]);
  const capacity=choices[3]===null?0:tank.capacity;
  const fuel=Math.round(capacity*fill);
  const profile={dryMass:nose.mass+hull.mass+engine.mass+tank.mass,limit:engine.limit,baseSpeed:engine.speed,
    basePush:engine.push*nose.push,glide:engine.glide*nose.glide,efficiency:engine.burn*hull.burn,
    warning:nose.warning??0,hitLoss:hull.hitLoss??13,shield:hull.shield,capacity,fuel};
  const maxFuel=Math.min(capacity,Math.max(0,Math.floor((profile.limit-profile.dryMass)/FUEL_MASS)));
  return {...profile,maxFuel,...flightPerformance(profile,fuel)};
}

export function travelEstimate(profile,distance=Infinity,startingFuel=profile.fuel) {
  let fuel=startingFuel,range=0,time=0;
  while(fuel>0&&range<distance){
    const amount=Math.min(fuel,8);
    const {burn,speed}=flightPerformance(profile,fuel-amount/2);
    const leg=amount/burn;
    if(range+leg>=distance){
      const remaining=distance-range;
      time+=remaining/speed;
      fuel=Math.max(0,fuel-remaining*burn);
      range=distance;
      break;
    }
    range+=leg;
    time+=leg/speed;
    fuel-=amount;
  }
  return {range,seconds:Math.ceil(time/1000),fuelLeft:fuel};
}

export function fitPart(choices,category,choice) {
  if(!PARTS[category]?.options[choice]||!Number.isInteger(choice))return false;
  choices[category]=choice;
  return true;
}

export function rocketLayout(choices) {
  let top=0;
  const pieces=PART_ORDER.map((slot,i)=>{
    const option=PARTS[slot].options[choices[slot]??0];
    const width=option.fit;
    const height=width*option.size[1]/option.size[0];
    const piece={slot, sprite:option.sprite, width,height,top,empty:choices[slot]==null};
    // The collars overlap along the seam while each sprite keeps its aspect ratio.
    top+=height-(i<PART_ORDER.length-1?.065:0);
    return piece;
  });
  const width=Math.max(...pieces.map(piece=>piece.width));
  return {width,height:top,pieces};
}

export function rocketPicture(choices, cls = '') {
  if(!choices)return `<img class="${cls}" src="./assets/rocket.webp" alt="" draggable="false">`;
  const {width,height,pieces}=rocketLayout(choices);
  return `<span class="built-rocket ${cls}" style="--hull-ratio:${width/height}" aria-hidden="true">${pieces.map(piece=>{
    const {slot,sprite,empty}=piece;
    const style=`--y:${piece.top/height*100}%;--w:${piece.width/width*100}%;--h:${piece.height/height*100}%`;
    return empty?`<i class="part part-${slot} empty-part" style="${style}"></i>`:
      `<img class="part part-${slot}" style="${style}" src="./assets/${sprite}.webp" alt="" draggable="false">`;
  }).join('')}</span>`;
}
