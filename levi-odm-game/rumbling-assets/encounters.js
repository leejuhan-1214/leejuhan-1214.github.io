/* Field combat runs independently of the campaign ending. Art coordinates are metres, front +Z. */
function createEncounters(T,scene,world,visuals,onEvent=()=>{}){
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=T.MathUtils.clamp;
  const defs={
    normal:['일반 거인',11,31,2.3,'swipe'],abnormal:['기행종',13,46,6.7,'leap'],
    founding:['시조의 거인',15,104,3,'pulse'],attack:['진격의 거인',15,87,5.6,'lunge'],
    colossal:['초대형 거인',60,150,1.5,'steam'],armored:['갑옷 거인',15,120,3.6,'charge'],
    female:['여성형 거인',14,93,6.1,'spin'],beast:['짐승 거인',17,100,3.4,'rock'],
    jaw:['턱 거인',5.5,71,8.5,'leap'],cart:['차력 거인',5.5,85,7.3,'rush'],
    warhammer:['전퇴의 거인',15,111,3.9,'spikes']};
  const shifters=['attack','colossal','armored','female','beast','jaw','cart','warhammer','founding'];
  // Label, detection range, telegraph seconds, active seconds, recovery seconds, radius, damage.
  const moves={swipe:['손 뻗기',11,1,.48,2.3,7,13],leap:['도약',31,1,1,2.6,7,18],
    lunge:['돌진 주먹',22,.85,.62,2.1,6,19],pulse:['포효',37,1.5,2,3.6,38,22],
    steam:['증기 분출',35,1.65,2.1,4.1,35,28],charge:['장갑 돌진',41,1.28,1.05,3.3,6.5,25],
    spin:['회전차기',13,.88,.84,2.4,12,20],rock:['바위 투척',68,1.3,1.25,3,8.2,23],
    rush:['사족 돌진',29,1.1,.88,2.7,2.55,19],spikes:['경화 가시',44,1.17,1.05,2.9,3.2,21]};
  const root=new T.Group();root.name='Field encounters';scene.add(root);
  const actors=[],anchors=[],drops=[],collected=new Set();
  const api={actors,anchors,drops,collected,target:null,update,strike,canStrikeNape,resetProgress,setActive};
  const diff=V(),dir=V(),right=V(),push=V();
  const circle=new T.RingGeometry(.93,1,40),lane=new T.PlaneGeometry(1,1),stone=new T.IcosahedronGeometry(1,0),thorn=new T.ConeGeometry(1,1,6);
  const paint=(color)=>new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.72,depthWrite:false});
  const warn=paint(0xff965f),shock=paint(0xffedb8),gold=paint(0xffcf7b);
  const granite=new T.MeshLambertMaterial({color:0x806d60}), crystal=new T.MeshLambertMaterial({color:0xdbe7e2});
  const mistMaterial=new T.MeshBasicMaterial({color:0xffe5cb,transparent:true,opacity:.16,depthWrite:false});
  const puffMatrix=new T.Object3D();
  const vial=new T.CylinderGeometry(.27,.27,.77,8),lid=new T.CylinderGeometry(.16,.18,.23,8);
  const beam=new T.CylinderGeometry(.09,.25,7,8,1,true), glow=paint(0xffdb90);glow.opacity=.27;
  let active=true,lastDay=true;
  const floor=(x,z)=>world.groundAt?.(x,z)??0;
  function spawn(kind,id,x,z,num){
    const [name,height,hp,speed,move]=defs[kind],origin=V(x,floor(x,z),z),nape=V();
    const a={kind,id,name,height,hp,maxHp:hp,speed,move,origin,center:origin.clone(),nape,front:V(0,0,1),alive:true,
      isShifter:shifters.includes(kind),bodyRadius:height*(kind==='cart'?.24:.14),anchors:[],localNape:V(0,height*.86,-height*.09),
      status:'배회',art:null,phase:num,num,yaw:num*2.4,clock:0,rest:1.8,stun:0,resist:0,deadTime:0,jump:0,sleep:false,
      action:null,alert:false,walkSpeed:0,patrolTime:0,way:origin.clone()};
    for(const [site,label] of [['nape','목덜미'],['leftShoulder','왼쪽 어깨'],['rightShoulder','오른쪽 어깨'],['leftKnee','왼쪽 무릎'],['rightKnee','오른쪽 무릎']])
      a.anchors.push({id:site,key:id+':'+site,kind:'titan',type:'titan',label:name+' · '+label,point:site==='nape'?nape:V(),actor:a});
    sites(a);actors.push(a);
  }
  for(const id of shifters){const {x,z}=world.locations[id];spawn(id,id,x,z,actors.length);}
  const ordinary=[[-54,158],[39,176],[110,217],[-106,243],[73,309],[-125,389],[182,405],[-45,432],[-410,-260],[-595,-338],
    [545,-435],[574,-571],[270,-1111],[33,-1158],[-236,-1078],[207,-161],[-181,-302],[384,-556],[-363,-640],[72,-890],[-13,-747],[226,-747],
    [-60,589],[44,680],[-192,658],[-625,-785],[-784,-978],[-664,-1010],[-117,-1134],[96,-1254],[488,-1127],[677,-316],[536,-102],[454,-20]];
  ordinary.forEach(([x,z],i)=>{const k=i%4===2?'abnormal':'normal';spawn(k,k+'-'+i,x,z,20+i);});
  function sites(a){
    if(a.art?.napeLocal)a.localNape.copy(a.art.napeLocal);
    const h=a.height;a.front.set(Math.sin(a.yaw),0,Math.cos(a.yaw));right.set(a.front.z,0,-a.front.x);
    for(const s of a.anchors){
      const n=s.id==='nape',shoulder=s.id.endsWith('Shoulder'),sign=s.id.startsWith('left')?1:-1;
      const x=n?a.localNape.x:h*(shoulder?.17:.10)*sign,y=n?a.localNape.y:h*(shoulder?(a.kind==='cart'?.68:.78):.32),
        z=n?a.localNape.z:shoulder?a.localNape.z*.48:h*.06;
      s.point.set(a.center.x+right.x*x+a.front.x*z,a.center.y+y+a.jump,a.center.z+right.z*x+a.front.z*z);
    }
  }
  function ensure(a){
    if(a.art)return;a.art=visuals.make(a.kind,a.num);root.add(a.art.group);
    if(a.art.height){a.height=a.art.height;a.bodyRadius=a.height*(a.kind==='cart'?.24:.14);}
    sites(a);
  }
  function pose(a,dt){
    const g=a.art?.group;if(!g)return;g.position.copy(a.center);g.position.y+=a.jump;g.rotation.y=a.yaw;
    if(!a.alive){g.rotation.x=-Math.min(.5,a.deadTime*.28);g.position.y-=Math.min(a.height*.8,Math.max(0,a.deadTime-1)*a.height*.30);return;}
    g.rotation.x=0;if(a.sleep)return;
    const s=a.action;a.art.animate(dt,a.phase,{speed:a.walkSpeed,attack:s?clamp(s.age/(s.warn+s.active),0,.99):0,stagger:clamp(a.stun,0,1)});
  }
  function place(a,x,z){
    if(world.wallHeightAt?.(x,z)>1)return false;
    for(const b of world.blocksAt?.(x,z)||world.blocks||[])if(Math.abs(x-b.x)<b.halfX+1&&Math.abs(z-b.z)<b.halfZ+1)return false;
    a.center.set(x,floor(x,z),z);return true;
  }
  function turn(a,x,z,dt){
    const d=Math.atan2(x-a.center.x,z-a.center.z)-a.yaw,step=(a.kind==='colossal'?.32:1.1)*dt;
    a.yaw+=clamp(Math.atan2(Math.sin(d),Math.cos(d)),-step,step);
  }
  function walk(a,p,speed,dt){
    const x=p.x-a.center.x,z=p.z-a.center.z,length=Math.hypot(x,z);
    if(length<1){a.walkSpeed=0;return;}turn(a,p.x,p.z,dt);const step=Math.min(length,speed*dt)/length;
    a.walkSpeed=place(a,a.center.x+x*step,a.center.z+z*step)?speed:0;
  }
  function clearAction(a){if(a.action){for(const m of a.action.meshes)root.remove(m);a.action=null;}a.jump=0;}
  function ring(parent,p,r,mat){
    const m=new T.Mesh(circle,mat);m.rotation.x=-Math.PI/2;m.scale.setScalar(r);
    m.position.set(p.x,floor(p.x,p.z)+.18,p.z);parent.add(m);return m;
  }
  function launch(a,f){
    const [label,range,windup,activeTime,rest,radius,damage]=moves[a.move],start=a.center.clone(),p=f.pos.clone();
    p.x+=clamp((f.vel?.x||0)*.26,-5,5);p.z+=clamp((f.vel?.z||0)*.26,-5,5);
    const v=p.clone().sub(start);v.y=0;const length=v.length();if(length<.1)v.copy(a.front);v.normalize();
    const dest=start.clone().addScaledVector(v,Math.min(range,length));dest.y=floor(dest.x,dest.z);
    const s={label,range,warn:windup,active:activeTime,rest,radius,damage,start,dest,v,age:0,hit:false,meshes:[],zones:[],oldRadius:0};
    function mark(to,r){const m=ring(root,to,r,warn);s.meshes.push(m);return m;}
    if(a.move==='charge'||a.move==='leap'||a.move==='lunge')s.mark=mark(dest,radius);
    else if(a.move==='rush'){
      s.mark=mark(dest,radius);
      s.mouth=a.art.mouthLocal||V(0,a.height*.52,a.height*.98);
      const reach=s.mouth.z,travel=Math.max(0,Math.min(length,range)-reach+1.1);
      s.dest.copy(start).addScaledVector(v,travel);
      const muzzle=start.clone().addScaledVector(v,reach);
      const stripe=new T.Mesh(lane,warn);
      stripe.position.copy(muzzle).addScaledVector(v,travel*.5);stripe.position.y=floor(stripe.position.x,stripe.position.z)+.15;
      stripe.rotation.set(-Math.PI/2,Math.atan2(v.x,v.z),0,'YXZ');stripe.scale.set(.38,travel,1);
      root.add(stripe);s.meshes.push(stripe);s.lastMouth=V();
    }else if(a.move==='rock'){
      const m=new T.Mesh(stone,granite);m.scale.setScalar(2.4);root.add(m);m.visible=false;
      s.meshes.push(m);s.zones.push({point:p,m,mark:mark(p,radius),hit:false});
    }else if(a.move==='spikes'){
      for(let i=1;i<=6;i++){
        const point=start.clone().addScaledVector(v,i*6.5);point.y=floor(point.x,point.z);
        const m=new T.Mesh(thorn,crystal);root.add(m);m.visible=false;
        s.meshes.push(m);s.zones.push({point,m,mark:mark(point,radius)});
      }
    }else{
      s.mark=mark(start,radius);
      if(a.move==='steam'){
        s.mist=new T.InstancedMesh(stone,mistMaterial,15);s.mist.visible=false;s.mist.frustumCulled=false;
        root.add(s.mist);s.meshes.push(s.mist);
      }
    }
    a.action=s;a.walkSpeed=0;a.yaw=Math.atan2(v.x,v.z);
    if(a.isShifter||a.move==='leap')onEvent({type:'message',id:a.id,text:a.name+' · '+label+' 준비'});
  }
  function hurt(a,f,p){
    push.copy(f.pos).sub(p);push.y=0;if(push.lengthSq()<.1)push.copy(a.front);
    push.normalize().multiplyScalar(a.kind==='colossal'?16:11);push.y=6;
    f.takeDamage?.(a.action.damage,push,a.name+' · '+a.action.label);
  }
  function area(a,f,p,r,maxY,minY=-2){
    const s=a.action,h=f.pos.y-p.y;
    if(!s.hit&&Math.hypot(f.pos.x-p.x,f.pos.z-p.z)<r&&h>=minY&&h<maxY){s.hit=true;hurt(a,f,p);}
  }
  function perform(a,dt,f){
    const s=a.action;s.age+=dt;const u=clamp((s.age-s.warn)/s.active,0,1);
    a.status=s.age<s.warn?s.label+' 준비':s.label;
    if(s.age<s.warn){if(s.mark)s.mark.scale.setScalar(s.radius*(.8+.2*s.age/s.warn));return;}
    if(['charge','leap','lunge'].includes(a.move)){
      diff.lerpVectors(s.start,s.dest,u*u*(3-2*u));place(a,diff.x,diff.z);
      a.jump=a.move==='leap'?Math.sin(Math.PI*u)*Math.min(11,a.height*.8):0;a.walkSpeed=12;
      if(a.move!=='leap'||u>.55)area(a,f,a.center,s.radius,a.height+a.jump+2);
    }else if(a.move==='rush'){
      s.mark.material=shock;
      const next=diff.lerpVectors(s.start,s.dest,u*u*(3-2*u));
      const x=next.x-a.center.x,z=next.z-a.center.z,steps=Math.max(1,Math.ceil(Math.hypot(x,z)));
      for(let i=0;i<steps&&!s.blocked;i++)s.blocked=!place(a,a.center.x+x/steps,a.center.z+z/steps);
      a.walkSpeed=s.blocked?0:14;
    }else if(a.move==='rock'){
      s.zones.forEach(zone=>{
        const q=u;if(q<=0)return;
        const src=diff.copy(s.start);src.y+=a.height*.84;zone.m.visible=q<1;
        zone.m.position.lerpVectors(src,zone.point,q);zone.m.position.y+=Math.sin(Math.PI*q)*14;zone.m.rotation.x+=dt*5;
        if(q>=.92&&!zone.hit){zone.hit=true;zone.mark.material=shock;if(f.pos.distanceTo(zone.point)<s.radius)hurt(a,f,zone.point);}
      });
    }else if(a.move==='spikes'){
      s.zones.forEach((z,i)=>{
        const h=clamp((u-i*.09)/.3,0,1)*17;z.m.visible=h>.05;z.m.scale.set(2,h,2);
        z.m.position.copy(z.point);z.m.position.y+=h/2;if(h>3)area(a,f,z.point,s.radius,h+1);
      });
    }else if(a.move==='pulse'){
      const rad=2+u*s.radius,flat=Math.hypot(f.pos.x-s.start.x,f.pos.z-s.start.z);
      s.mark.scale.setScalar(rad);s.mark.material=shock;
      if(!s.hit&&f.pos.y-a.center.y<9&&flat>=s.oldRadius-2.6&&flat<=rad+2.6){s.hit=true;hurt(a,f,s.start);}s.oldRadius=rad;
    }else if(a.move==='steam'){
      const rad=6+u*s.radius;s.mark.material=shock;s.mark.scale.setScalar(rad);
      s.mist.visible=true;
      for(let i=0;i<s.mist.count;i++){
        const az=i*2.39996,spread=rad*(.56+(i%4)*.10);
        puffMatrix.position.set(s.start.x+Math.cos(az)*spread,s.start.y+6+((i*13)%47)+u*5,s.start.z+Math.sin(az)*spread);
        puffMatrix.scale.setScalar(2+7*u);puffMatrix.updateMatrix();s.mist.setMatrixAt(i,puffMatrix.matrix);
      }
      s.mist.instanceMatrix.needsUpdate=true;area(a,f,s.start,rad,a.height+6,3);
    }else if(a.move==='spin'){
      a.yaw+=Math.PI*2*dt/s.active;s.mark.material=shock;area(a,f,s.start,s.radius,a.height*.94,1);
    }else area(a,f,diff.copy(a.front).multiplyScalar(a.height*.30).add(a.center),s.radius,a.height*.95);
    if(a.move!=='rush'&&s.age>=s.warn+s.active){a.rest=s.rest;clearAction(a);a.status='빈틈';}
  }
  function rushContact(a,f){
    const s=a.action,local=s.mouth;
    // Sample after the ground position, heading and original gallop have all advanced.
    const tip=diff.set(a.center.x+a.front.z*local.x+a.front.x*local.z,a.center.y+local.y,
      a.center.z-a.front.x*local.x+a.front.z*local.z);
    if(s.age>=s.warn&&!s.hit){
      const segment=dir.copy(tip).sub(s.lastMouth);
      const u=clamp(right.copy(f.pos).sub(s.lastMouth).dot(segment)/Math.max(.0001,segment.lengthSq()),0,1);
      const contact=right.copy(s.lastMouth).addScaledVector(segment,u);
      if(f.pos.distanceToSquared(contact)<=s.radius*s.radius){s.hit=true;hurt(a,f,contact);}
    }
    s.lastMouth.copy(tip);
    if(s.age>=s.warn+s.active){a.rest=s.rest;clearAction(a);a.walkSpeed=0;a.status='빈틈';}
  }
  function tickActor(a,dt,f,day){
    const d=a.center.distanceTo(f.pos),visible=d<(a.kind==='colossal'?465:a.isShifter?255:165);
    if(a.alive&&visible)ensure(a);if(a.art)a.art.group.visible=visible&&(a.alive||a.deadTime<4);
    if(!a.alive){a.deadTime+=dt;if(visible&&a.deadTime<4.1)pose(a,0);if(!a.isShifter&&a.deadTime>110&&d>165)revive(a);return;}
    if(!visible){if(a.action)clearAction(a);a.alert=false;return;}
    a.sleep=a.kind==='normal'&&!day;
    if(a.sleep){if(a.action)clearAction(a);a.status='야간 휴면';a.walkSpeed=0;a.alert=false;pose(a,0);sites(a);return;}
    a.clock+=dt;a.phase+=dt;a.rest=Math.max(0,a.rest-dt);a.stun=Math.max(0,a.stun-dt);a.resist=Math.max(0,a.resist-dt);
    const flat=Math.hypot(a.center.x-f.pos.x,a.center.z-f.pos.z),distanceHome=a.origin.distanceTo(f.pos);
    const notice=a.isShifter?100:a.kind==='abnormal'?76:48;a.alert=flat<notice && distanceHome<notice+54;
    if(a.stun>0){a.walkSpeed=0;a.status='자세 무너짐';}
    else if(a.action)perform(a,dt,f);
    else if(a.alert){
      const m=moves[a.move],alt=f.pos.y-a.center.y;
      if(a.rest<=0&&flat<m[1]&&alt<(a.move==='rock'?a.height*3:a.move==='rush'?a.height+1:a.height+10))launch(a,f);
      else if(flat>Math.max(4,Math.min(m[1]*.63,14))){a.status='추적';walk(a,f.pos,a.speed,dt);}
      else {a.walkSpeed=0;a.status=a.rest>m[4]*.55?'빈틈':'경계';turn(a,f.pos.x,f.pos.z,dt);}
    }else{
      a.status='배회';a.patrolTime-=dt;
      if(a.patrolTime<=0){const n=a.clock*.24+a.num*1.57,r=9+(a.num%4)*2;
        a.way.set(a.origin.x+Math.sin(n)*r,0,a.origin.z+Math.cos(n)*r);a.patrolTime=6+a.num%4;}
      walk(a,a.way,a.speed*.38,dt);
    }
    pose(a,dt);sites(a);
    if(a.action&&a.move==='rush')rushContact(a,f);
  }
  function revive(a){
    clearAction(a);a.center.copy(a.origin);a.hp=a.maxHp;a.alive=true;a.deadTime=0;
    a.status='배회';a.stun=a.resist=a.walkSpeed=0;a.rest=1.6;a.alert=false;
    a.sleep=a.kind==='normal'&&!lastDay;a.yaw=a.num*2.4;a.way.copy(a.origin);a.patrolTime=0;
    if(a.art){a.art.group.rotation.x=0;pose(a,0);}
    sites(a);
  }
  function dropSample(a){
    const group=new T.Group(),point=a.center.clone();point.y=floor(point.x,point.z)+1.15;
    const bottle=new T.Mesh(vial,gold),cap=new T.Mesh(lid,crystal),light=new T.Mesh(beam,glow);
    const halo=new T.Mesh(circle,gold);halo.rotation.x=-Math.PI/2;halo.position.y=-.86;
    cap.position.y=.44;light.position.y=3.4;group.position.copy(point);group.add(bottle,cap,halo,light);root.add(group);
    drops.push({id:a.id,name:a.name,point,group,bottle,cap,halo,grace:.75});
  }
  function tickDrops(dt,time,f){
    for(let i=drops.length-1;i>=0;i--){
      const p=drops[i];p.grace-=dt;p.bottle.position.y=.18*Math.sin(time*2.4);p.cap.position.y=.44+p.bottle.position.y;
      p.halo.scale.setScalar(1.55+.16*Math.sin(time*2.1));p.group.visible=p.point.distanceToSquared(f.pos)<320*320;
      if(p.grace>0||p.point.distanceToSquared(f.pos)>6.5*6.5)continue;
      root.remove(p.group);drops.splice(i,1);collected.add(p.id);
      onEvent({type:'collected',id:p.id,text:p.name+'의 척수액 회수 · '+collected.size+'/9'});
    }
  }
  function nearNape(a,pos){
    if(!a.alive)return false;const r=clamp(a.height*.19+2.4,3.8,8);
    // Crawler necks sit forward of the torso. Test the back side of the neck itself.
    return pos.distanceToSquared(a.nape)<=r*r && diff.copy(pos).sub(a.nape).dot(a.front)<.65;
  }
  function canStrikeNape(pos){return active&&actors.some(a=>nearNape(a,pos));}
  function strike(pos,velocity,facing){
    const miss={zone:'miss',damage:0,stagger:false,dead:false,killed:false};if(!active)return miss;
    let a=null,zone='',best=Infinity;
    for(const actor of actors){
      if(!actor.alive||pos.distanceToSquared(actor.center)>(actor.height+13)**2)continue;
      if(nearNape(actor,pos)){
        const score=pos.distanceToSquared(actor.nape)-1000;if(score<best){best=score;a=actor;zone='nape';}
      }else for(let i=1;i<actor.anchors.length;i++){
        const score=pos.distanceToSquared(actor.anchors[i].point),reach=clamp(actor.height*.12+2.4,3.5,6.4);
        if(score<reach*reach&&score<best){a=actor;zone='limb';best=score;}
      }
    }
    if(!a)return miss;
    const pace=clamp(velocity.length(),0,58),angle=facing?Math.max(0,facing.dot(dir.copy(a.nape).sub(pos).normalize())):.5;
    const raw=zone==='nape'?Math.round(15+.66*pace+angle*5+(a.stun?5:0)):Math.round((a.kind==='armored'?2:5)+pace*.115);
    const damage=Math.min(zone==='nape'?a.hp:Math.max(0,a.hp-1),raw);a.hp-=damage;let stagger=false;
    if(zone==='limb' && a.resist<=0&&!a.sleep){clearAction(a);a.stun=2.45;a.resist=5.5;a.rest=2.6;stagger=true;a.status='자세 무너짐';}
    if(a.hp<=0){
      clearAction(a);a.alive=false;a.deadTime=0;a.status='토벌';a.alert=false;
      if(a.isShifter&&!collected.has(a.id))dropSample(a);
      onEvent({type:'kill',id:a.id,text:a.name+' 토벌'+(a.isShifter?' · 지상에 떨어진 척수액을 회수하세요':'')});
    }
    // Only the campaign finale can end a run. A successful field kill leaves flight active.
    return {zone,damage,stagger,dead:false,killed:!a.alive,id:a.id,actor:a};
  }
  function update(dt,time,f,daylight=true){
    if(!active||!f)return;dt=clamp(dt,0,.22);lastDay=!!daylight;
    let nearest=null,best=Infinity;anchors.length=0;
    for(const a of actors){
      tickActor(a,dt,f,lastDay);if(!a.alive)continue;
      const d=a.nape.distanceTo(f.pos);if(d<155)anchors.push(...a.anchors);
      const score=d-(a.alert?6:0);if(score<best){nearest=a;best=score;}
    }
    api.target=nearest;tickDrops(dt,time,f);
  }
  function setActive(value){active=!!value;root.visible=active;if(!active){anchors.length=0;api.target=null;}}
  function resetProgress(ids=[]){
    for(const p of drops)root.remove(p.group);drops.length=0;collected.clear();
    for(const id of ids)if(shifters.includes(id))collected.add(id);
    for(const a of actors){revive(a);if(collected.has(a.id)){a.hp=0;a.alive=false;a.deadTime=1000;a.status='회수 완료';if(a.art)a.art.group.visible=false;}}
    anchors.length=0;api.target=null;
  }
  return api;
}
