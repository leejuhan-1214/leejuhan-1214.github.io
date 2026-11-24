/* A wire can land on the visible face of a building or on a moving joint. */
function createWireSight(T,world,boss){
  const V=(x,y,z)=>new T.Vector3(x,y,z), caster=new T.Raycaster(), hit=new T.Vector3();
  const ray=caster.ray, centered=new T.Vector2();
  const boxes=[], ridges=[], points=[];
  function surface(x,y,z,w,h,d,label,type){
    boxes.push({box:new T.Box3(V(x-w/2,y-h/2,z-d/2),V(x+w/2,y+h/2,z+d/2)),label,type});
  }
  for(const b of world.blocks){
    const eave=b.top-(b.roofRise||0);
    surface(b.x,eave/2,b.z,b.halfX*2,eave,b.halfZ*2,'건물','roof');
    for(const side of [-1,1]){
      const edgeZ=b.z+side*b.halfZ;
      const a=V(b.x-b.halfX,b.top,b.z),b1=V(b.x+b.halfX,b.top,b.z);
      const c=V(b.x+b.halfX,eave,edgeZ),d=V(b.x-b.halfX,eave,edgeZ);
      ridges.push([a,b1,c],[a,c,d]);points.push(a,c);
    }
  }
  surface(-55,16,-103,86,32,8.5,'성벽','wall');surface(55,16,-103,86,32,8.5,'성벽','wall');
  surface(0,25.5,-103,24,13,8.5,'성문','wall');
  for(const side of [-1,1])surface(side*103,15,-5,6,30,194,'성벽','wall');
  const delta=new T.Vector3(), frontTest=new T.Vector3();
  return function findTarget(camera,flight,cursor=centered){
    caster.setFromCamera(cursor,camera);
    const dir=ray.direction;
    let direct=null,nearest=Infinity;
    const allowed=(p)=>p.distanceToSquared(flight.pos)<=flight.maxCableLength**2 && p.distanceToSquared(flight.pos)>3.2**2;
    function record(p,label,type){
      const distance=p.distanceToSquared(camera.position);
      if(distance>=nearest)return;
      nearest=distance;
      direct=allowed(p)?{point:p.clone(),label,type}:null;
    }
    for(const {box,label,type} of boxes){
      if(!box.containsPoint(camera.position) && ray.intersectBox(box,hit))record(hit,label,type);
    }
    for(const [a,b,c] of ridges)if(ray.intersectTriangle(a,b,c,false,hit))record(hit,'지붕','roof');
    let candidate=direct, best=direct ? .00001 : .115;
    const viewSide=frontTest.copy(camera.position).sub(boss.center).dot(boss.front);
    function consider(point,label,type,id,radius){
      if(!allowed(point))return;
      delta.copy(point).sub(camera.position);
      const depth=delta.dot(dir);
      if(depth<.4 || depth-radius>Math.sqrt(nearest))return;
      const miss=Math.sqrt(Math.max(0,delta.lengthSq()-depth*depth));
      const score=Math.max(0,miss-radius)/Math.max(depth,7);
      if(score>=best || miss>Math.max(3,depth*.12)+radius)return;
      best=score;candidate={point,label,type,id};
    }
    for(const a of boss.anchors){
      if(a.id==='nape' && viewSide>0)continue;
      consider(a.point,a.label,'titan',a.id,a.id==='nape'?1.5:2.3);
    }
    // A small allowance around roof corners is useful while moving or using touch.
    if(!direct && !candidate)for(const p of points)consider(p,'지붕 모서리','roof','',.2);
    return candidate;
  };
}

function createTacticalMap(canvas,world){
  const g=canvas.getContext('2d'), size=canvas.width,half=size/2,scale=.92;
  function at(pos,f){return [half+(pos.x-f.pos.x)*scale,half+(pos.z-f.pos.z)*scale];}
  return function draw(f,boss){
    g.clearRect(0,0,size,size);g.save();g.beginPath();g.arc(half,half,half-2,0,Math.PI*2);g.clip();
    g.fillStyle='#16201ded';g.fillRect(0,0,size,size);
    g.strokeStyle='#42504a';g.lineWidth=1;
    for(const b of world.blocks){const [x,z]=at(b,f);g.fillStyle='#38463f';g.fillRect(x-b.halfX*scale,z-b.halfZ*scale,b.halfX*2*scale,b.halfZ*2*scale);}
    g.beginPath();g.arc(half,half,42,0,Math.PI*2);g.stroke();g.beginPath();g.arc(half,half,82,0,Math.PI*2);g.stroke();
    const [x,z]=at(boss.center,f), dx=x-half,dz=z-half,range=Math.hypot(dx,dz),factor=Math.min(1,(half-13)/Math.max(1,range));
    g.save();g.translate(half+dx*factor,half+dz*factor);g.beginPath();g.arc(0,0,7,0,Math.PI*2);g.fillStyle='#ffae72';g.fill();
    g.beginPath();g.moveTo(0,0);g.lineTo(boss.front.x*16,boss.front.z*16);g.strokeStyle='#ffda9a';g.lineWidth=3;g.stroke();g.restore();
    if(f.hook){const [hx,hz]=at(f.hook.point,f);g.beginPath();g.moveTo(half,half);g.lineTo(hx,hz);g.strokeStyle='#a7d8de';g.stroke();}
    g.translate(half,half);g.rotate(-f.yaw);g.fillStyle='#eaf5e5';g.beginPath();g.moveTo(0,-9);g.lineTo(6,7);g.lineTo(0,4);g.lineTo(-6,7);g.closePath();g.fill();g.restore();
    g.fillStyle='#d2d8c6';g.font='bold 16px sans-serif';g.textAlign='center';g.fillText('N',half,20);
  };
}
