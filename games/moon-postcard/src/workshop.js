import {action,art,heading} from './view.js';
import {FUEL_LOADS,PARTS,PART_ORDER,built,rocketPicture,rocketStats} from './rocket.js';
import {DESTINATIONS,FIELD_MISSIONS,atEarth,bestBuild,buildReport} from './voyage.js';

export function workshop(choices, category, fitted, destination, fill, origin) {
  const {options,name}=PARTS[category];
  const profile=rocketStats(choices,fill);
  const report=buildReport(destination,profile,origin);
  const complete=built(choices);
  const ready=complete&&!report.heavy;
  const target=DESTINATIONS.find(item=>item.id===destination);
  const targets=destination==='earth'||!atEarth(origin)?['earth',...FIELD_MISSIONS]:FIELD_MISSIONS;
  const targetIndex=targets.indexOf(destination);
  const recommended=bestBuild(destination,origin);
  const bestFit=complete&&report.fits&&recommended?.parts.every((part,index)=>part===choices[index])&&recommended.fill===fill;
  const couldLighten=FUEL_LOADS.some(load=>load<fill&&rocketStats(choices,load).load<=1);
  const status=!complete?name:report.heavy?'Too heavy to launch':bestFit?`Best fit for ${target.name}`:
    report.fits?`Ready for ${target.name}`:'May run out of fuel';
  return `<div class="scene workshop" data-category="${category}">
    ${heading(status)}
    <div class="workshop-bench">
      <div class="parts-tabs" aria-label="Rocket parts">
        ${PART_ORDER.map(i=>{
          const {name,options}=PARTS[i];
          const selected=choices[i];
          return `<button type="button" class="button part-tab" data-action="part-tab" data-value="${i}"
            aria-label="${name}" aria-pressed="${i===category}">
            ${art(options[selected??0].sprite)}<span>${name}</span>${selected!==null?art('check','part-check'):''}
          </button>`;
        }).join('')}
      </div>
      <div class="rocket-stand" data-fitted="${fitted??''}" aria-label="Your assembled rocket">${rocketPicture(choices,'workshop-rocket')}</div>
      <div class="parts-dock">
        ${category===3?`<div class="tank-load" role="group" aria-label="Fuel load">
          <span>Fill</span>
          ${FUEL_LOADS.map(load=>{
            const label=load===1?'Full':Math.round(load*100)+'%';
            const suggested=load===recommended?.fill&&choices[3]===recommended.parts[3];
            return `<button type="button" data-action="fuel-load" data-value="${load}" aria-pressed="${load===fill}"
              ${suggested?`class="trip-pick" aria-label="${label}, trip pick"`:''}>${label}</button>`;
          }).join('')}
        </div>`:''}
        <div class="part-picks" role="group" aria-label="${name} choices">
          ${options.map((part,i)=>{
            const {sprite,label,guide,shield,capacity}=part;
            const selected=choices[category]===i;
            const alternate=[...choices];
            alternate[category]=i;
            const showRange=built(alternate)&&(category===2||category===3);
            const result=showRange?buildReport(destination,rocketStats(alternate,fill),origin):null;
            const suggested=i===recommended?.parts[category];
            return `<button type="button" class="part-pick${suggested?' trip-pick':''}" data-action="fit-part" data-value="${i}"
              aria-label="${label} ${name.toLowerCase()}" aria-describedby="part-info-${i}" aria-pressed="${selected}"
              ${choices[category]===null&&i===0?'data-guide':''}>${art(sprite,'choice-sprite')}
              <span class="part-info" id="part-info-${i}"><strong>${label}</strong>
                ${guide?`<small>${guide}</small>`:''}
                ${shield===undefined?'':`<small>${shield} ${shield===1?'shield':'shields'}</small>`}
                ${capacity===undefined?'':`<small>${Math.round(capacity*fill)} fuel</small>`}
                ${result?`<small class="part-range${result.fits?' reaches':''}">${result.heavy?'Overweight':result.fits?'Fits trip':'Low range'}</small>`:
                  suggested?`<small class="part-range reaches">Trip pick</small>`:''}
              </span>${selected?art('check','installed-check'):''}</button>`;
          }).join('')}
        </div>
      </div>
    </div>
    <div class="workshop-footer">
      <div class="workshop-brief">
        <div class="brief-planets" aria-label="Plan your route">
          <button type="button" data-action="briefing" data-value="${targets.at(targetIndex-1)}" aria-label="Previous destination">‹</button>
          <span class="brief-world">${art(destination)}${target.name}</span>
          <button type="button" data-action="briefing" data-value="${targets[(targetIndex+1)%targets.length]}" aria-label="Next destination">›</button>
        </div>
      </div>
      <div class="launch-controls">
        ${complete&&report.heavy?action('part-tab',couldLighten?'Lighten load':'Change engine',
          {icon:couldLighten?'core-small':'engine-eco',value:couldLighten?3:2,primary:true}):
          action('fly-built',complete&&!report.fits?'Test flight':'Launch',
            {icon:'rocket',primary:report.fits&&ready,disabled:!ready,guide:ready&&report.fits})}
      </div>
      <div class="build-readout${complete&&!report.fits?' short-fuel':''}${report.heavy?' over-load':''}">
        <span class="build-fuel" aria-label="${profile.fuel} fuel">${art('core-small')} <strong>${profile.fuel}</strong></span>
        <span class="build-shield" aria-label="${profile.shield} shield charges">${art('body-armored')} ×${profile.shield}</span>
        <span class="build-load" aria-label="Engine load ${Math.round(profile.load*100)} percent">
          ${art('engine-eco')}<strong>${Math.round(profile.load*100)}%</strong>
        </span>
      </div>
    </div>
  </div>`;
}

export function bindWorkshopDrag(screen, fit) {
  let drag, blockClick=false;
  function clear() {
    drag?.ghost?.remove();
    screen.querySelector('.rocket-stand')?.classList.remove('active-drop');
    drag=null;
  }
  screen.addEventListener('pointerdown',event=>{
    blockClick=false;
    const button=event.target.closest('.part-pick');
    if(!button||drag||event.button!==0)return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,part:Number(button.dataset.value),category:button.closest('.workshop').dataset.category,image:button.querySelector('img')};
  });
  window.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    const stand=screen.querySelector('.rocket-stand');
    if(!stand){clear();return;}
    if(!drag.ghost&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>9){
      drag.ghost=drag.image.cloneNode();
      drag.ghost.className='part-ghost';
      screen.append(drag.ghost);
      stand.classList.add('active-drop');
    }
    if(drag.ghost)drag.ghost.style.transform=`translate(${event.clientX}px,${event.clientY}px) translate(-50%,-50%)`;
  });
  window.addEventListener('pointerup',event=>{
    if(drag?.id!==event.pointerId)return;
    const {part,ghost,category}=drag;
    const stand=screen.querySelector('.rocket-stand')?.getBoundingClientRect();
    const inside=stand&&event.clientX>stand.left-24&&event.clientX<stand.right+24&&event.clientY>stand.top-24&&event.clientY<stand.bottom+24;
    blockClick=Boolean(ghost);
    clear();
    if(blockClick&&inside&&screen.querySelector('.workshop')?.dataset.category===category)fit(part);
  });
  window.addEventListener('pointercancel',event=>{if(drag?.id===event.pointerId)clear();});
  window.addEventListener('blur',clear);
  screen.addEventListener('click',event=>{
    if(!blockClick||event.detail===0)return;
    blockClick=false;
    event.stopImmediatePropagation();
    event.preventDefault();
  },true);
}
