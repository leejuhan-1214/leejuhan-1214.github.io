/* The final expedition starts on the same island and leaves it open after the battle. */
function createRumbling(T,scene,world,art,onEvent){
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const group=new T.Group();scene.add(group);group.visible=false;
  const dest=world.finale||{x:100,z:420};
  let leader,company=[],march=[],distanceAlong=0,opening=0,strikeDelay=0,volley=0,pulse=-1,warn=0;
  const center=V(),front=V(0,0,-1),nape=V(),anchors=[],friends=['mikasa','armin','jean'];
  const enemy={id:'eren',kind:'eren',name:'에렌 예거 · 종미의 거인',alive:false,center,front,nape,anchors,
    maxHp:135,hp:135,height:65,bodyRadius:8,status:'진군',isFinal:true};
  const past=createPastTitans(T,group,world,art,onEvent);
  const formationFocus=V();
  const api={enemy,summons:past.actors,get anchors(){return past.anchors.length?anchors.concat(past.anchors):anchors;},
    active:false,completed:false,begin,resume,checkpoint,update,strike,canStrikeNape,targetNear,company,formationFocus};
  // The front circumnavigates the exterior of Wall Maria. The smooth last segment
  // joins the approach to the rally point, so a prolonged battle never hits a stop.
  const routeRadius=722,routeCenterZ=-332,startAngle=Math.asin(dest.x/routeRadius);
  const routeDepth=(dest.z+140-routeCenterZ)/Math.cos(startAngle);
  const route=new T.CatmullRomCurve3(Array.from({length:24},(_,i)=>{
    const angle=startAngle+i*Math.PI/12;
    return V(routeRadius*Math.sin(angle),0,routeCenterZ+routeDepth*Math.cos(angle));
  }),true);
  route.arcLengthDivisions=900;
  const routeLength=route.getLength(),routePoint=V(),tangent=V();
  const wrap=s=>T.MathUtils.euclideanModulo(s,routeLength);
  const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({
    color:new T.Color(0xc4b49a).convertSRGBToLinear(),transparent:true,opacity:.33,depthWrite:false
  }),48);
  const dustMatrix=new T.Matrix4();
  dust.name='Wall titan footprints';dust.frustumCulled=false;group.add(dust);
  function routePose(distance,lateral,position,direction){
    const t=wrap(distance)/routeLength;
    route.getPointAt(t,position);route.getTangentAt(t,direction);
    position.x+=direction.z*lateral;position.z-=direction.x*lateral;
  }
  function checkpoint(){
    return api.active?{distance:distanceAlong,hp:enemy.hp,past:past.checkpoint()}:undefined;
  }
  const shock=new T.Mesh(new T.RingGeometry(.95,1,72),new T.MeshBasicMaterial({color:0xffa270,transparent:true,opacity:.6,side:T.DoubleSide,depthWrite:false}));
  shock.rotation.x=-Math.PI/2;shock.visible=false;group.add(shock);
  function socket(id,label){const a={id,label,type:'titan',point:id==='eren-nape'?nape:V(),actor:enemy};anchors.push(a);return a;}
  socket('eren-nape','에렌의 목덜미');socket('eren-rib-l','왼쪽 늑골');socket('eren-rib-r','오른쪽 늑골');
  function build(){
    if(leader)return;
    leader=art.make('eren',0);enemy.height=leader.height;group.add(leader.group);
    for(let i=0;i<12;i++){
      const model=art.make('wall',i),column=i%6,row=Math.floor(i/6);
      const lane=(column-2.5)*36+(column<3?-13:13)+(row?6:-6);
      const feet=[1,-1].map(side=>({side,plant:V(),end:V(),local:V(),cycle:null,dustAge:Infinity}));
      march.push({model,lane,trail:98+40*row+Math.sin(i*2.1)*5,stride:28+(i%5)*.85,
        offset:(i*.61803398875)%1,travel:0,feet,motion:{feet:feet.map(foot=>foot.local),phase:0}});
      group.add(model.group);
    }
    for(const name of friends){const unit=art.makeFriend(name);company.push(unit);group.add(unit.group);}
  }
  function sockets(){
    leader.group.updateMatrixWorld(true);
    if(leader.napeLocal)nape.copy(leader.napeLocal).applyMatrix4(leader.group.matrixWorld);
    else nape.copy(center).add(V(0,enemy.height*.82,10));
    for(let i=1;i<=2;i++){
      const offset=i===1?-9:9;
      anchors[i].point.set(nape.x+front.z*offset,nape.y-4,nape.z-front.x*offset);
    }
  }
  function resume(completed=false){
    past.stop();
    api.completed=completed;api.active=enemy.alive=false;group.visible=false;shock.visible=false;
  }
  function begin(silent=false,saved){
    if(api.active||api.completed)return;
    build();api.active=enemy.alive=group.visible=dust.visible=true;opening=strikeDelay=volley=warn=0;pulse=-1;
    enemy.hp=Number.isFinite(saved?.hp)?T.MathUtils.clamp(saved.hp,1,enemy.maxHp):enemy.maxHp;
    leader.group.rotation.z=0;enemy.status='진군';
    distanceAlong=Number.isFinite(saved?.distance)?wrap(saved.distance):0;
    placeLeader();sockets();placeMarch(0);
    past.reset(saved?.past);
    company.forEach((u,i)=>u.group.position.copy(nape).add(V((i-1)*4,1,0)));
    if(!silent)onEvent({type:'rumbling',text:'에렌의 땅울림이 시작됐다. 미카사·아르민·장과 남부 전선으로 집결하라.'});
  }
  function placeLeader(){
    routePose(distanceAlong,0,center,front);
    leader.group.position.copy(center);leader.group.rotation.y=Math.atan2(front.x,front.z);
  }
  const landing=V(),toe=V();
  const stance=.56;
  function stepFoot(unit,foot,body,forward,phase,first){
    const cycle=Math.floor(phase),t=phase-cycle,stride=unit.stride,halfWidth=foot.side*unit.model.height*.074;
    const rightX=forward.z,rightZ=-forward.x;
    landing.set(body.x+rightX*halfWidth,0,body.z+rightZ*halfWidth);
    // A planted foot stays in world space while its 50 m body moves over it.
    if(first||foot.cycle!==cycle){
      if(first){foot.plant.copy(landing).addScaledVector(forward,(stance*.5-t)*stride);foot.dustAge=Infinity;}
      else{foot.plant.copy(foot.end);foot.dustAge=0;}
      foot.cycle=cycle;
    }
    foot.end.copy(landing).addScaledVector(forward,(1+stance*.5-t)*stride);
    toe.copy(foot.plant);
    if(t>stance){
      const swing=(t-stance)/(1-stance),ease=swing*swing*(3-2*swing);
      toe.lerp(foot.end,ease);
      toe.y+=unit.model.height*.066*Math.pow(Math.sin(Math.PI*swing),1.3);
    }
    const dx=toe.x-body.x,dz=toe.z-body.z,h=unit.model.height;
    foot.local.set((dx*rightX+dz*rightZ)/h,toe.y/h,(dx*forward.x+dz*forward.z)/h);
  }
  function placeMarch(dt){
    let puffIndex=0;formationFocus.set(0,0,0);
    for(const unit of march){
      const model=unit.model,body=model.group.position;
      routePose(distanceAlong-unit.trail,unit.lane,routePoint,tangent);
      // Following an outside lane around a bend covers more ground than the
      // inside lane. Drive each walk from the distance its own body travelled.
      if(dt)unit.travel+=body.distanceTo(routePoint);else unit.travel=distanceAlong;
      const phase=unit.travel/unit.stride+unit.offset;
      for(let i=0;i<2;i++){
        const foot=unit.feet[i];stepFoot(unit,foot,routePoint,tangent,phase+i*.5,!dt);
        foot.dustAge+=dt;const t=foot.dustAge/1.2;
        for(const side of [-1,1]){
          if(t>=1)dustMatrix.makeScale(0,0,0);
          else{
            const spread=(.4+Math.sin(t*Math.PI)*2.5)*(1-t);
            dustMatrix.makeScale(spread*1.6,spread*.65,spread);
            dustMatrix.setPosition(foot.plant.x+tangent.z*side*(1.5+3*t),
              .4+t*1.8,foot.plant.z-tangent.x*side*(1.5+3*t));
          }
          dust.setMatrixAt(puffIndex++,dustMatrix);
        }
      }
      body.copy(routePoint);model.group.rotation.y=Math.atan2(tangent.x,tangent.z);
      formationFocus.add(body);
      unit.motion.phase=phase;model.animate(dt,0,unit.motion);
    }
    formationFocus.multiplyScalar(1/march.length).lerp(center,.60);formationFocus.y=22;
    dust.instanceMatrix.needsUpdate=true;
  }
  function targetNear(pos,hooked){
    if(!api.active)return null;
    if(hooked?.alive && (hooked===enemy||past.actors.includes(hooked)))return hooked;
    let target=pos.distanceToSquared(center)<170**2?enemy:null;
    let distance=Math.min(70**2,pos.distanceToSquared(nape));
    for(const titan of past.actors){
      if(!titan.alive)continue;
      const gap=pos.distanceToSquared(titan.nape);
      if(gap<distance){target=titan;distance=gap;}
    }
    return target;
  }
  function canStrikeNape(pos){return api.active&&(pos.distanceToSquared(nape)<8.5**2||past.canStrikeNape(pos));}
  function strike(pos,vel,direction){
    const miss={zone:'miss',damage:0,dead:false};
    if(!api.active)return miss;
    const weak=pos.distanceToSquared(nape)<8.5**2;
    if(!weak){const hit=past.strike(pos,vel,direction);if(hit)return hit;}
    if(strikeDelay>0)return miss;
    if(!weak && anchors.slice(1).every(a=>a.point.distanceToSquared(pos)>6**2))return miss;
    const damage=Math.min(enemy.hp,weak?17+Math.min(25,vel.length()*.52)+(opening>0?8:0):4);
    enemy.hp=Math.max(weak?0:1,enemy.hp-damage);strikeDelay=.36;
    if(enemy.hp===0){
      api.active=enemy.alive=false;api.completed=true;shock.visible=false;dust.visible=false;
      past.stop();
      onEvent({type:'stopped',text:'에렌의 진격이 멈췄다. 동료들과 함께 땅울림을 저지했다.'});
    }
    return {zone:weak?'nape':'limb',damage,dead:false,killed:!enemy.alive};
  }
  function update(dt,time,f){
    if(!api.active){if(api.completed&&group.visible){leader.group.rotation.z=T.MathUtils.lerp(leader.group.rotation.z,.68,1-Math.exp(-dt*.8));}return;}
    strikeDelay=Math.max(0,strikeDelay-dt);opening=Math.max(0,opening-dt);
    const speed=opening>0?2.5:6.25;
    distanceAlong=wrap(distanceAlong+dt*speed);
    placeLeader();leader.animate(dt,time,{speed,stagger:opening>0});sockets();placeMarch(dt);
    past.update(dt,time,f,enemy);
    const distance=f.pos.distanceTo(center), near=distance<150;
    company.forEach((u,i)=>{
      const engage=near&&volley>4+i*.45;
      const destination=engage?anchors[i%3].point:f.pos;
      const p=u.group.position;
      if(!engage && p.distanceTo(f.pos)>190)p.copy(f.pos).add(V((i-1)*4,2,5));
      const yaw=f.yaw||0,side=i===0?-3.2:i===1?3.2:5.8,behind=i===2?2.6:.8;
      const dx=destination.x+(engage?(i-1)*5:Math.cos(yaw)*side+Math.sin(yaw)*behind)-p.x;
      const dz=destination.z+(engage?2:-Math.sin(yaw)*side+Math.cos(yaw)*behind)-p.z;
      const gap=Math.hypot(dx,dz),respond=1-Math.exp(-dt*(engage?1.8:2));
      p.x+=dx*respond;p.z+=dz*respond;
      u.group.rotation.y=gap>.45?Math.atan2(dx,dz):Math.atan2(nape.x-p.x,nape.z-p.z);
      const air=engage||(!f.grounded&&f.pos.y>1.2);
      const targetY=destination.y+(air?1+Math.sin(time*2+i)*.22:0);
      p.y+=(targetY-p.y)*(1-Math.exp(-dt*(air?2.4:4.1)));
      u.animate(dt,time,{speed:Math.min(15,gap*respond/Math.max(.001,dt)),attack:engage?Math.abs(Math.sin(time*4)):0,airborne:air||p.y-targetY>1.4});
    });
    if(!near){enemy.status='성벽 밖을 진군 중';return;}
    volley+=dt;if(volley>7.6){volley=0;opening=3;enemy.hp=Math.max(1,enemy.hp-4);
      onEvent({type:'message',text:'미카사가 목덜미로 진입했다. 지금 공격!',seconds:1.6});}
    warn+=dt;enemy.status=opening?'동료가 만든 빈틈':'땅울림 진행 중';
    if(warn>10){warn=0;pulse=0;shock.position.set(f.pos.x,.28,f.pos.z);shock.visible=true;
      onEvent({type:'message',text:'장: 발밑을 봐! 충격파가 온다.',seconds:1.6});}
    if(pulse>=0){const old=pulse;pulse+=dt;const r=Math.max(1,(pulse-1)*28);shock.scale.setScalar(r);
      if(old<1.16&&pulse>=1.16&&f.pos.y<9&&Math.hypot(f.pos.x-shock.position.x,f.pos.z-shock.position.z)<16)
        f.takeDamage(24,V(3,12,-4),'땅울림 충격파');
      if(pulse>2.8){pulse=-1;shock.visible=false;}
    }
  }
  return api;
}
