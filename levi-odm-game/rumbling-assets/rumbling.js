/* The final expedition starts on the same island and leaves it open after the battle. */
function createRumbling(T,scene,world,art,onEvent){
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const group=new T.Group();scene.add(group);group.visible=false;
  const dest=world.finale||{x:100,z:420};
  let leader,company=[],march=[],elapsed=0,opening=0,strikeDelay=0,volley=0,pulse=-1,warn=0;
  const center=V(),front=V(0,0,-1),nape=V(),anchors=[],friends=['mikasa','armin','jean'];
  const enemy={id:'eren',kind:'eren',name:'에렌 예거 · 종미의 거인',alive:false,center,front,nape,anchors,
    maxHp:135,hp:135,height:65,bodyRadius:8,status:'진군',isFinal:true};
  const api={enemy,anchors,active:false,completed:false,begin,resume,update,strike,canStrikeNape,company};
  const shock=new T.Mesh(new T.RingGeometry(.95,1,72),new T.MeshBasicMaterial({color:0xffa270,transparent:true,opacity:.6,side:T.DoubleSide,depthWrite:false}));
  shock.rotation.x=-Math.PI/2;shock.visible=false;group.add(shock);
  function socket(id,label){const a={id,label,type:'titan',point:id==='eren-nape'?nape:V(),actor:enemy};anchors.push(a);return a;}
  socket('eren-nape','에렌의 목덜미');socket('eren-rib-l','왼쪽 늑골');socket('eren-rib-r','오른쪽 늑골');
  function build(){
    if(leader)return;
    leader=art.make('eren',0);enemy.height=leader.height;group.add(leader.group);
    for(let i=0;i<12;i++){
      const model=art.make('wall',i);march.push(model);group.add(model.group);
    }
    for(const name of friends){const unit=art.makeFriend(name);company.push(unit);group.add(unit.group);}
  }
  function sockets(){
    leader.group.updateMatrixWorld(true);
    if(leader.napeLocal)nape.copy(leader.napeLocal).applyMatrix4(leader.group.matrixWorld);
    else nape.copy(center).add(V(0,enemy.height*.82,10));
    anchors[1].point.copy(nape).add(V(-9,-4,0));anchors[2].point.copy(nape).add(V(9,-4,0));
  }
  function resume(completed=false){
    api.completed=completed;api.active=enemy.alive=false;group.visible=false;shock.visible=false;
  }
  function begin(silent=false){
    if(api.active||api.completed)return;
    build();api.active=enemy.alive=group.visible=true;enemy.hp=enemy.maxHp;elapsed=opening=strikeDelay=volley=warn=0;pulse=-1;
    center.set(dest.x,0,dest.z+80);leader.group.position.copy(center);leader.group.rotation.y=Math.PI;
    sockets();
    company.forEach((u,i)=>u.group.position.set(center.x+(i-1)*4,1,center.z-75));
    placeMarch(0);
    if(!silent)onEvent({type:'rumbling',text:'에렌의 땅울림이 시작됐다. 미카사·아르민·장과 남부 전선으로 집결하라.'});
  }
  function placeMarch(dt){
    for(let i=0;i<march.length;i++){
      const unit=march[i],row=i<6?0:1,col=i%6;
      unit.group.position.set(center.x+(col-2.5)*24+(row?10:0),0,center.z+32+row*27+Math.sin(i*1.7)*5);
      unit.group.rotation.y=Math.PI;unit.animate(dt,elapsed+i*1.3,{speed:3,walk:1});
    }
  }
  function canStrikeNape(pos){return api.active&&enemy.alive&&pos.distanceToSquared(nape)<8.5**2;}
  function strike(pos,vel,direction){
    const miss={zone:'miss',damage:0,dead:false};
    if(!api.active||strikeDelay>0)return miss;
    const weak=canStrikeNape(pos);
    if(!weak && anchors.slice(1).every(a=>a.point.distanceToSquared(pos)>6**2))return miss;
    const damage=Math.min(enemy.hp,weak?17+Math.min(25,vel.length()*.52)+(opening>0?8:0):4);
    enemy.hp=Math.max(weak?0:1,enemy.hp-damage);strikeDelay=.36;
    if(enemy.hp===0){
      api.active=enemy.alive=false;api.completed=true;shock.visible=false;
      onEvent({type:'stopped',text:'에렌의 진격이 멈췄다. 동료들과 함께 땅울림을 저지했다.'});
    }
    return {zone:weak?'nape':'limb',damage,dead:false,killed:!enemy.alive};
  }
  function update(dt,time,f){
    if(!api.active){if(api.completed&&group.visible){leader.group.rotation.z=T.MathUtils.lerp(leader.group.rotation.z,.68,1-Math.exp(-dt*.8));}return;}
    elapsed+=dt;strikeDelay=Math.max(0,strikeDelay-dt);opening=Math.max(0,opening-dt);
    const distance=f.pos.distanceTo(center), near=distance<150;
    center.z=Math.max(dest.z-110,center.z-dt*(opening?0:1.05));
    leader.group.position.copy(center);leader.animate(dt,time,{speed:opening?0:2,stagger:opening>0});sockets();placeMarch(dt);
    company.forEach((u,i)=>{
      const engage=near&&volley>4+i*.45;
      const destination=engage?anchors[i%3].point:f.pos;
      const p=u.group.position;
      if(!engage && p.distanceTo(f.pos)>190)p.copy(f.pos).add(V((i-1)*4,2,5));
      const dx=destination.x+(i-1)*(engage?5:3)-p.x,dz=destination.z+(engage?2:4+i)-p.z;
      u.group.rotation.y=Math.atan2(dx,dz);p.x+=dx*(1-Math.exp(-dt*(engage?1.8:2)));p.z+=dz*(1-Math.exp(-dt*2));
      p.y+=((destination.y+(engage?2.5:1)+Math.sin(time*2+i)*.28)-p.y)*(1-Math.exp(-dt*2));
      u.animate(dt,time,{speed:Math.min(15,Math.hypot(dx,dz)),attack:engage?Math.abs(Math.sin(time*4)):0,airborne:p.y>2});
    });
    if(!near){enemy.status='남부 전선으로 진군';return;}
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
