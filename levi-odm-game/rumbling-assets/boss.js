/* Colossal Titan AI, live attachment points and contact damage. The street runs along Z. */
function createBoss(T,scene,titan,centre,onMessage=()=>{}){
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), clamp=T.MathUtils.clamp;
  const home=centre.clone(), nape=V(), front=V(0,0,1), axis=V(0,1,0);
  const anchors=[], sites={};
  const named={
    nape:['목덜미',0,54,-2.6], leftShoulder:['왼쪽 어깨',6,49,0], rightShoulder:['오른쪽 어깨',-6,49,0],
    leftElbow:['왼쪽 팔꿈치',12,40,0], rightElbow:['오른쪽 팔꿈치',-12,40,0],
    leftKnee:['왼쪽 무릎',4,17,1], rightKnee:['오른쪽 무릎',-4,17,1],
    leftAnkle:['왼쪽 발목',5,4,1], rightAnkle:['오른쪽 발목',-5,4,1]
  };
  for(const [id,[label,x,y,z]] of Object.entries(named)){
    const site={id,kind:'titan',type:'titan',label,point:id==='nape'?nape:V(),rest:V(x,y,z)};
    anchors.push(site);sites[id]=site;
  }
  const boss={center:centre,nape,front,yaw:0,anchors,hp:100,maxHp:100,state:'pursue',status:'전진',
    canStrikeNape,strike,defeat,reset,update};
  const timing={
    sweep:{warn:1.15,active:.85,recover:1.90,label:'팔 휘두르기',warning:'거인이 팔을 젖힙니다 · 높이를 바꾸세요'},
    stomp:{warn:1.20,active:1.55,recover:1.65,label:'발 구르기',warning:'거인이 발을 듭니다 · 지면에서 벗어나세요'},
    steam:{warn:1.55,active:1.65,recover:2.70,label:'증기 분출',warning:'등에서 증기가 샙니다 · 거리를 벌리세요'}
  };
  const pose={}, handTarget=V(), handStart=V(), handRest=V(), wristArc=V(), predicted=V();
  const wristPrevious=V(), wristCurrent=V(), shockOrigin=V(), previousPlayer=V(), delta=V(), knock=V();
  const segment=new T.Line3(V(),V()), nearest=V();
  let action=null,side='left',age=0,wait=1.8,handHistory=false,wasHit=false,oldRadius=0,speed=0,stepPhase=0,stun=0,
    staggerResist=0,flash=0,fall=0,previousAttack='',steamRadius=0;

  const wave=new T.Mesh(new T.RingGeometry(.94,1.0,72),new T.MeshBasicMaterial({
    color:0xffb767,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.7
  }));
  wave.rotation.x=-Math.PI/2;wave.visible=false;scene.add(wave);
  const steamCount=52, steamPositions=new Float32Array(steamCount*3), steamSizes=new Float32Array(steamCount);
  const steamAlpha=new Float32Array(steamCount), steamSeeds=[];
  for(let i=0;i<steamCount;i++){
    const angle=i*2.399963;
    steamSeeds.push({x:Math.cos(angle),z:Math.sin(angle),phase:(i*17%steamCount)/steamCount,y:26+(i*13%31),size:3+i%5});
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(steamPositions,3));
  geo.setAttribute('size',new T.BufferAttribute(steamSizes,1));
  geo.setAttribute('density',new T.BufferAttribute(steamAlpha,1));
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'attribute float size; attribute float density; varying float opacity; void main(){opacity=density; vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(size*450./max(1.,-p.z),1.,150.);}',
    fragmentShader:'varying float opacity; void main(){float d=length(gl_PointCoord-.5)*2.; float a=(1.-smoothstep(.05,1.,d))*opacity;if(a<.008)discard;gl_FragColor=vec4(1.,.91,.77,a);}'
  });
  const cloud=new T.Points(geo,material);cloud.frustumCulled=false;cloud.visible=false;scene.add(cloud);

  function setLocations(){
    if(titan.weakPoint)nape.copy(titan.weakPoint).applyMatrix4(titan.group.matrixWorld);
    else nape.copy(sites.nape.rest).applyAxisAngle(axis,boss.yaw).add(centre);
    for(const site of anchors){
      if(site.id==='nape')continue;
      if(titan.points?.[site.id])site.point.copy(titan.points[site.id]);
      else site.point.copy(site.rest).applyAxisAngle(axis,boss.yaw).add(centre);
    }
  }
  function reset(){
    centre.copy(home);boss.hp=boss.maxHp;boss.yaw=0;boss.state='pursue';boss.status='전진';front.set(0,0,1);
    action=null;age=stun=flash=fall=stepPhase=speed=staggerResist=steamRadius=0;wait=1.7;previousAttack='';
    handHistory=wasHit=false;oldRadius=0;wave.visible=cloud.visible=false;
    titan.group.position.copy(centre);titan.group.rotation.set(0,0,0);titan.group.updateMatrixWorld(true);
    titan.animate(0,0,{});setLocations();
  }
  function canStrikeNape(pos){
    return boss.hp>0 && pos.distanceToSquared(nape)<=7.2*7.2 && Math.abs(pos.y-nape.y)<5.5 &&
      (pos.x-centre.x)*front.x+(pos.z-centre.z)*front.z<-.55;
  }
  function defeat(){
    boss.hp=0;boss.state='defeated';boss.status='토벌 완료';action=null;fall=0;wave.visible=cloud.visible=false;
  }
  function strike(pos,velocity,facingDirection){
    const result={zone:'miss',damage:0,stagger:false,dead:false};
    if(boss.hp<=0)return result;
    if(canStrikeNape(pos)){
      const pace=velocity.length(), approach=delta.copy(nape).sub(pos).normalize();
      const angle=facingDirection?Math.max(0,facingDirection.dot(approach)):0.5;
      result.zone='nape';result.damage=Math.round(9+clamp(pace,0,52)*.47+angle*4+(stun>0?4:0));
    }else{
      let closest=Infinity;
      for(const key of ['leftElbow','rightElbow','leftShoulder','rightShoulder','leftKnee','rightKnee','leftAnkle','rightAnkle']){
        closest=Math.min(closest,pos.distanceToSquared(sites[key].point));
      }
      if(closest>4.65*4.65)return result;
      result.zone='limb';result.damage=Math.min(Math.max(0,boss.hp-1),3+Math.round(clamp(velocity.length(),0,45)*.08));
      if(staggerResist<=0){
        result.stagger=true;stun=2.85;staggerResist=6.1;action=null;wait=1.1;
        wave.visible=cloud.visible=false;boss.state='stagger';boss.status='자세 무너짐';
      }
    }
    result.damage=Math.min(boss.hp,result.damage);boss.hp-=result.damage;flash=.27;
    if(boss.hp<=0){defeat();result.dead=true;}
    return result;
  }

  function begin(type,flight){
    action=type;previousAttack=type;age=0;wasHit=handHistory=false;oldRadius=steamRadius=0;
    side=sites.leftShoulder.point.distanceToSquared(flight.pos)<sites.rightShoulder.point.distanceToSquared(flight.pos)?'left':'right';
    if(type==='sweep'){
      const wrist=titan.points?.[side+'Hand'];
      handRest.copy(wrist||sites[side+'Elbow'].point);titan.group.worldToLocal(handRest);
      predicted.copy(flight.pos).addScaledVector(flight.vel||V(),.26);titan.group.worldToLocal(predicted);
      const shoulder=titan.restPoints?.[side+'Shoulder']||sites[side+'Shoulder'].rest;
      wristArc.copy(predicted).sub(shoulder);
      const reach=wristArc.length();wristArc.normalize().multiplyScalar(clamp(reach,10,22));
      handStart.copy(wristArc).applyAxisAngle(axis,side==='left'?1.15:-1.15).add(shoulder);handStart.y+=5.0;
    }
    if(type==='stomp'){shockOrigin.copy(sites[side+'Ankle'].point);shockOrigin.y=.12;wave.position.copy(shockOrigin);}
    boss.state='windup';boss.status=timing[type].label+' 준비';onMessage(timing[type].warning,timing[type].warn);
  }
  function move(dt,flight){
    const dx=flight.pos.x-centre.x, dz=flight.pos.z-centre.z, flat=Math.hypot(dx,dz);
    const relative=Math.atan2(Math.sin(Math.atan2(dx,dz)-boss.yaw),Math.cos(Math.atan2(dx,dz)-boss.yaw));
    const headingRate=(action || stun>0)?0:(flat<36?.13:.25);
    boss.yaw+=clamp(relative,-headingRate*dt,headingRate*dt);
    front.set(Math.sin(boss.yaw),0,Math.cos(boss.yaw));pose.look=clamp(relative,-.32,.32)*.65;
    const wantSpeed=!action&&stun<=0&&flat>39?clamp((flat-39)*.10,0,2.6):0;
    speed+=(wantSpeed-speed)*(1-Math.exp(-dt*2.8));
    const before=centre.z;
    centre.z=clamp(centre.z+speed*dt*front.z,home.z-13,home.z+46);
    centre.x=clamp(centre.x+speed*dt*front.x,-2.2,2.2);
    const walking=dt>0?Math.min(1,Math.abs(centre.z-before)/(2.3*dt)):0;
    stepPhase+=dt*(.8+walking*1.0);pose.phase=stepPhase;pose.stride=walking;
    if(!action&&stun<=0){
      boss.state='pursue';boss.status=flat>39?'전진':'추적';
      wait-=dt;
      if(wait<=0 && flat<38){
        const ahead=dx*front.x+dz*front.z, high=flight.pos.y-centre.y>24;
        const airSwipe=high&&flat<30&&ahead>-4&&flight.pos.y<60;
        const type=high?(airSwipe&&previousAttack!=='sweep'?'sweep':'steam'):(previousAttack==='stomp'&&flat<20?'steam':'stomp');
        begin(type,flight);
      }
    }
  }
  function prepareAction(){
    if(!action)return;
    const t=timing[action],u=clamp(age/t.warn,0,1),v=clamp((age-t.warn)/t.active,0,1);
    const recovery=clamp((age-t.warn-t.active)/t.recover,0,1), ease=x=>x*x*(3-2*x);
    boss.state=age<t.warn?'windup':age<t.warn+t.active?'attack':'recover';
    boss.status=boss.state==='windup'?t.label+' 준비':boss.state==='recover'?'빈틈':t.label;
    if(action==='sweep'){
      const shoulder=titan.restPoints?.[side+'Shoulder']||sites[side+'Shoulder'].rest;
      const sign=side==='left'?1:-1;
      if(age<t.warn)handTarget.lerpVectors(handRest,handStart,ease(u));
      else {
        handTarget.copy(wristArc).applyAxisAngle(axis,sign*(1.15-1.85*ease(v))).add(shoulder);
        handTarget.y+=5*(1-ease(v));handTarget.lerp(handRest,ease(recovery));
      }
      pose.handSide=side;pose.handTarget=handTarget;
      pose.twist=sign*(u*.28-ease(v)*.53)*(1-ease(recovery));
    }
    if(action==='stomp'){
      pose.stompSide=side;pose.lift=age<t.warn?ease(u):Math.max(0,1-v*15);
      pose.hunch=.11*(1-recovery)*Math.sin(u*1.6+v*1.5);
    }
    if(action==='steam')pose.hunch=.17*u*(1-recovery);
  }
  function steamDisplay(){
    const t=timing.steam, pre=clamp(age/t.warn,0,1), phase=clamp((age-t.warn)/t.active,0,1);
    const fade=1-clamp((age-t.warn-t.active)/.45,0,1);
    cloud.visible=fade>0;steamRadius=age<t.warn?0:7+phase*26;
    for(let i=0;i<steamCount;i++){
      const seed=steamSeeds[i], r=age<t.warn?3+pre*3:5+phase*(18+12*seed.phase);
      steamPositions[i*3]=centre.x+seed.x*r;
      steamPositions[i*3+1]=seed.y+phase*8+Math.sin(age*2+seed.phase*6)*1.2;
      steamPositions[i*3+2]=centre.z+seed.z*r;
      steamSizes[i]=seed.size*(.45+pre*.35+phase*1.65);steamAlpha[i]=(.08+pre*.16+phase*.30)*fade;
    }
    geo.attributes.position.needsUpdate=geo.attributes.size.needsUpdate=geo.attributes.density.needsUpdate=true;
  }
  function hit(flight,amount,label,origin){
    if(wasHit)return;wasHit=true;
    knock.copy(flight.pos).sub(origin);knock.y=0;
    if(knock.lengthSq()<.001)knock.copy(front);
    knock.normalize().multiplyScalar(action==='steam'?16:12);knock.y=action==='stomp'?10:6;
    flight.takeDamage?.(amount,knock,label);
  }
  function hazards(flight){
    if(!action)return;
    const t=timing[action],active=age>=t.warn&&age<=t.warn+t.active;
    if(action==='steam'){
      steamDisplay();
      const height=flight.pos.y-centre.y, flat=Math.hypot(flight.pos.x-centre.x,flight.pos.z-centre.z);
      if(active&&height>23&&height<63&&flat<=steamRadius)hit(flight,27,'증기 피격',centre);
    }
    if(action==='stomp'){
      wave.visible=age<t.warn+t.active;
      if(age<t.warn){
        wave.scale.setScalar(4.5+age*1.2);wave.material.opacity=.25+.38*age/t.warn;
      }else{
        const radius=2+(age-t.warn)*26;
        wave.scale.setScalar(radius);wave.material.opacity=.72*(1-clamp((age-t.warn)/t.active,0,1));
        const d=Math.hypot(flight.pos.x-shockOrigin.x,flight.pos.z-shockOrigin.z);
        const oldD=Math.hypot(previousPlayer.x-shockOrigin.x,previousPlayer.z-shockOrigin.z);
        if(active && flight.pos.y<7 && Math.min(d-radius,oldD-oldRadius)<=2.4 &&
           Math.max(d-radius,oldD-oldRadius)>=-2.4)hit(flight,23,'발 구르기 피격',shockOrigin);
        oldRadius=radius;
      }
    }
    if(action==='sweep'){
      const hand=titan.points?.[side+'Hand']||wristCurrent.copy(handTarget).applyAxisAngle(axis,boss.yaw).add(centre);
      wristCurrent.copy(hand);
      if(!handHistory){wristPrevious.copy(hand);handHistory=true;}
      if(active){
        segment.set(wristPrevious,wristCurrent);segment.closestPointToPoint(flight.pos,true,nearest);
        const handHit=nearest.distanceToSquared(flight.pos)<4.6*4.6;
        segment.set(sites[side+'Elbow'].point,wristCurrent);segment.closestPointToPoint(flight.pos,true,nearest);
        if(handHit||nearest.distanceToSquared(flight.pos)<3.8*3.8)hit(flight,30,'거인의 팔에 피격',wristCurrent);
      }
      wristPrevious.copy(hand);
    }
    if(age>=t.warn+t.active+t.recover){
      action=null;wave.visible=cloud.visible=false;wait=1.05+boss.hp*.009;
    }
  }
  function update(dt,time,flight,playing){
    dt=clamp(dt,0,.22);
    pose.handSide=null;pose.stompSide=null;pose.lift=pose.hunch=pose.twist=pose.stride=pose.look=0;
    if(boss.hp<=0){
      fall=Math.min(1,fall+dt/.82);
      titan.group.rotation.x=-fall*fall*.43;pose.hunch=.24*fall;pose.flash=0;
    }else if(playing && flight){
      flash=Math.max(0,flash-dt);stun=Math.max(0,stun-dt);staggerResist=Math.max(0,staggerResist-dt);
      move(dt,flight);if(action){age+=dt;prepareAction();}
      if(stun>0){pose.hunch=.22*Math.min(1,stun*2);boss.state='stagger';boss.status='자세 무너짐';}
      pose.flash=flash*.96;
    }else{pose.flash=0;}
    titan.group.position.copy(centre);titan.group.rotation.y=boss.yaw;titan.group.updateMatrixWorld();
    titan.animate(dt,time,pose);setLocations();
    if(playing && boss.hp>0 && flight){hazards(flight);previousPlayer.copy(flight.pos);}
  }
  reset();return boss;
}
