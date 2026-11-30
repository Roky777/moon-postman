// Sweep the hull's nose, cabin and tail against the obstacle over the same frame.
const hull=[{offset:38,r:12},{offset:0,r:21},{offset:-37,r:18}];

export function firstContact(start, velocity, bearing, elapsed, obstacles) {
  const fx=Math.cos(bearing),fy=Math.sin(bearing);
  let first=null;
  for(const obstacle of obstacles){
    const dx=(velocity.x-obstacle.vx)*elapsed,dy=(velocity.y-obstacle.vy)*elapsed;
    const step2=dx*dx+dy*dy;
    for(const {offset,r} of hull){
      const rx=start.x+fx*offset-obstacle.x,ry=start.y+fy*offset-obstacle.y;
      const radius=r+obstacle.r;
      const clearance=rx*rx+ry*ry-radius*radius;
      const along=rx*dx+ry*dy;
      const discriminant=along*along-step2*clearance;
      if(clearance>=0&&(!step2||along>=0||discriminant<0))continue;
      const t=clearance<0?0:(-along-Math.sqrt(discriminant))/step2;
      if(t<0||t>1||(first&&t>=first.t))continue;
      const x=rx+dx*t,y=ry+dy*t;
      const gap=Math.hypot(x,y);
      const nx=gap?x/gap:-fx,ny=gap?y/gap:-fy;
      first={t,nx,ny,obstacle,overlap:Math.max(0,radius-gap)};
    }
  }
  return first;
}

export function impactVelocity(velocity, contact) {
  const {nx,ny,obstacle}=contact;
  const vx=velocity.x-obstacle.vx,vy=velocity.y-obstacle.vy;
  const normal=vx*nx+vy*ny;
  if(normal>=0)return velocity;
  // A glancing hit keeps its sideways motion. Only the component facing the rock rebounds.
  const restitution=obstacle.rock ? .46 : .08;
  const impulse=-(1+restitution)*normal;
  return {x:velocity.x+nx*impulse,y:velocity.y+ny*impulse};
}
