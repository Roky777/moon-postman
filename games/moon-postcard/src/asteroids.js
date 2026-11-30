// The wide belt leaves space to fly around it, while the loose groups cross
// the paths between the inner and outer worlds.
const groups=[
  {distance:3840, start:143, sweep:92, count:11},
  {distance:4430, start:233, sweep:109, count:15},
  {distance:6100, start:3, sweep:95, count:13},
  {distance:9220, start:97, sweep:111, count:14}
];
export function sectorRocks(origin) {
  return groups.flatMap(({distance,start,sweep,count},group)=>Array.from({length:count},(_,i)=>{
    const angle=(start+sweep*i/(count-1)+Math.sin(i*7)*4)*Math.PI/180;
    const orbit=distance+Math.sin(i*8.2)*155;
    return {
      x:origin.x+Math.cos(angle)*orbit, y:origin.y+Math.sin(angle)*orbit,
      r:29+(i*19+group*13)%32, id:group*20+i, sprite:'asteroid-'+(i%4+1)
    };
  }));
}

export function rockPosition(rock,time) {
  if(rock.expires){
    const elapsed=time-rock.born;
    return {x:rock.x+rock.vx*elapsed,y:rock.y+rock.vy*elapsed};
  }
  const wave=time*.0007+rock.id*2.1;
  return {x:rock.x+Math.sin(wave*.66)*35,y:rock.y+Math.cos(wave)*50};
}
