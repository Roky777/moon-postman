const vectors={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',
  KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down'};

export function bindPilot(screen,{active,advance,unlock,onStop,response,hasEncounter}) {
  const held=new Map();
  let pointer=null, frame=null, last=null, vx=0,vy=0;

  function desiredVector() {
    const scene=screen.querySelector('#voyage-scene');
    const trail=scene?.querySelector('.thrust-aim');
    if(trail)trail.hidden=!pointer;
    if(pointer&&scene){
      const sprite=scene.querySelector('.voyage-ship');
      const ship=sprite.getBoundingClientRect(), region=scene.getBoundingClientRect();
      const x=ship.x+ship.width/2, y=ship.y+ship.height/2;
      const dx=pointer.x-x,dy=pointer.y-y,distance=Math.hypot(dx,dy);
      trail.style.left=x-region.x+'px';
      trail.style.top=y-region.y+'px';
      trail.style.rotate=Math.atan2(dy,dx)+'rad';
      const strength=Math.min(1,Math.max(0,(distance-14)/86));
      return distance?[dx/distance*strength,dy/distance*strength]:[0,0];
    }
    let x=0,y=0;
    for(const key of new Set(held.values())){x+=vectors[key][0];y+=vectors[key][1];}
    const length=Math.max(1,Math.hypot(x,y));
    return [x/length,y/length];
  }

  function update(time) {
    frame=null;
    if(!active()){stop();return;}
    const elapsed=last===null?16:Math.min(time-last,50);
    const [x,y]=desiredVector();
    const pushing=Boolean(x||y);
    const {push,glide}=response();
    const factor=1-Math.exp(-elapsed/(pushing?push:glide));
    vx+=(x-vx)*factor;
    vy+=(y-vy)*factor;
    last=time;
    const rebound=advance(vx,vy,elapsed,pushing,Math.hypot(vx,vy),{x,y});
    if(rebound){
      vx=rebound.x;
      vy=rebound.y;
    }
    if(active()&&(pointer||held.size||Math.hypot(vx,vy)>.045||hasEncounter()))queue();
    else stop();
  }

  function queue() {
    if(frame===null)frame=requestAnimationFrame(update);
  }

  function release(id) {
    if(pointer?.id!==id)return;
    pointer=null;
    if(active())queue();
  }

  function stop() {
    held.clear();
    pointer=null;
    if(frame!==null)cancelAnimationFrame(frame);
    frame=last=null;
    vx=vy=0;
    screen.querySelector('.voyage-ship')?.classList.remove('thrusting');
    const trail=screen.querySelector('.thrust-aim');
    if(trail)trail.hidden=true;
    onStop();
  }

  screen.addEventListener('pointerdown',event=>{
    const scene=event.target.closest('#voyage-scene');
    if(!scene||event.button!==0||pointer||!active()||event.target.closest('button'))return;
    event.preventDefault();
    scene.focus({preventScroll:true});
    unlock();
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY};
    try{scene.setPointerCapture(event.pointerId);}catch{}
    queue();
  });
  screen.addEventListener('pointermove',event=>{
    if(pointer?.id!==event.pointerId)return;
    pointer.x=event.clientX;
    pointer.y=event.clientY;
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    screen.addEventListener(event,e=>release(e.pointerId));
  }
  window.addEventListener('keydown',event=>{
    if(!active()||event.altKey||event.ctrlKey||event.metaKey||!keys[event.code])return;
    event.preventDefault();
    unlock();
    held.set(event.code,keys[event.code]);
    queue();
  });
  window.addEventListener('keyup',event=>held.delete(event.code));
  window.addEventListener('blur',stop);
  return {stop};
}
