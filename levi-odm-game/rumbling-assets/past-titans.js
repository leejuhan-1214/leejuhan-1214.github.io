/* Eren's summoned shifters live in the final battle and use its moving front. */
function createPastTitans(T, parent, world, art, onEvent) {
  const V = () => new T.Vector3(), clamp = T.MathUtils.clamp;
  const forms = {
    warhammer: {name:'역대 전퇴의 거인', hp:47, speed:7.6, reach:84, warn:1.65, duration:.85, damage:16, move:'경화 창'},
    jaw: {name:'역대 턱 거인', hp:36, speed:12, reach:27, warn:1.1, duration:.82, damage:13, move:'도약'},
    armored: {name:'역대 갑옷 거인', hp:62, speed:8.2, reach:39, warn:1.4, duration:1.25, damage:19, move:'돌진'}
  };
  const kinds = Object.keys(forms), actors = [], anchors = [], pool = new Map();
  const root = new T.Group(); root.name = '역대 아홉 거인'; root.visible = false; parent.add(root);
  const ringGeometry = new T.RingGeometry(.88, 1, 48), spear = new T.ConeGeometry(1, 6, 6);
  const ringGold = new T.MeshBasicMaterial({color:0xffdf8a, transparent:true, opacity:.82, side:T.DoubleSide, depthWrite:false});
  const danger = new T.MeshBasicMaterial({color:0xff925a, transparent:true, opacity:.8, side:T.DoubleSide, depthWrite:false});
  const light = new T.LineBasicMaterial({color:0xffe2a0, transparent:true, opacity:.95});
  const aimLine = new T.LineBasicMaterial({color:0xffa268, transparent:true, opacity:.78});
  const hardening = new T.MeshStandardMaterial({color:0xf3ead5, emissive:0x5a412e, roughness:.45});
  const up = new T.Vector3(0,1,0), dir = V(), matPos = V(), goal = V(), playerChest = V(), impulse = V(), oldTip = V();
  const emergeTime = 2.25, nearRange = 210;
  let running = false, wave = 0, countdown = 4, attackGap = 0;

  function ring(material) {
    const m = new T.Mesh(ringGeometry, material); m.rotation.x = -Math.PI/2; m.visible = false; root.add(m); return m;
  }
  function line(material, count) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(count*3), 3).setUsage(T.DynamicDrawUsage));
    const m = new T.Line(geo,material); m.frustumCulled = false; m.visible = false; root.add(m); return m;
  }
  function putLine(m, a, b, lift) {
    const attr = m.geometry.attributes.position;
    for(let i=0;i<attr.count;i++){
      const p=i/(attr.count-1);
      attr.setXYZ(i,a.x+(b.x-a.x)*p,a.y+(b.y-a.y)*p+Math.sin(p*Math.PI)*lift,a.z+(b.z-a.z)*p);
    }
    attr.needsUpdate = true; m.visible = true;
  }
  function obtain(kind) {
    if(pool.has(kind))return pool.get(kind);
    const spec=forms[kind], model=window.ODMPastModels.create(T,art,kind,kinds.indexOf(kind));
    const group=model.group; group.visible=false; group.name=spec.name; root.add(group);
    const missile=new T.Mesh(spear,hardening); missile.visible=false; root.add(missile);
    const a={kind,id:'past-'+kind,isPast:true,name:spec.name,maxHp:spec.hp,height:model.height,bodyRadius:model.height*.17,
      model,group,missile,center:V(),front:V(),nape:V(),shoulder:V(),start:V(),aim:V(),anchors:[],
      circle:ring(ringGold),mark:ring(danger),thread:line(light,12),sight:line(aimLine,2),alive:false};
    for(const [id,point,label] of [['nape',a.nape,'목덜미'],['shoulder',a.shoulder,'어깨']])
      a.anchors.push({id:a.id+'-'+id,key:a.id+'-'+id,type:'titan',point,label:a.name+' · '+label,actor:a});
    pool.set(kind,a); return a;
  }
  function removeAnchors(a) {
    for(const s of a.anchors){const i=anchors.indexOf(s);if(i>=0)anchors.splice(i,1);}
  }
  function hideAttack(a) { a.mark.visible=a.sight.visible=a.missile.visible=false; }
  function retire(a) {
    removeAnchors(a); a.alive=false; a.phase='gone'; a.group.visible=a.thread.visible=a.circle.visible=false; hideAttack(a);
    const i=actors.indexOf(a); if(i>=0)actors.splice(i,1);
  }
  function stop() {
    while(actors.length)retire(actors[actors.length-1]);
    running=false; root.visible=false;
  }
  function ground(x,z){return world.groundAt?.(x,z)??world.groundY??0;}
  function open(x,z) {
    const b=world.bounds;
    if(b&&(x<b.minX+2||x>b.maxX-2||z<b.minZ+2||z>b.maxZ-2))return false;
    if(world.wallHeightAt?.(x,z)>1)return false;
    return !(world.blocksAt?.(x,z)||[]).some(o=>Math.abs(x-o.x)<o.halfX+1 && Math.abs(z-o.z)<o.halfZ+1);
  }
  function sockets(a) {
    a.group.position.copy(a.center); a.group.rotation.y=a.yaw; a.front.set(Math.sin(a.yaw),0,Math.cos(a.yaw));
    a.group.updateMatrixWorld(true); a.nape.copy(a.model.napeLocal).applyMatrix4(a.group.matrixWorld);
    a.shoulder.set(a.height*.16,a.height*.72,0).applyMatrix4(a.group.matrixWorld);
  }
  function ready(a) {
    a.phase='pursuit'; a.alive=true; a.status='에렌을 엄호하는 중'; a.group.scale.copy(a.baseScale);
    a.circle.visible=a.thread.visible=false; anchors.push(...a.anchors); sockets(a);
  }
  function spawn(kind,x,z,yaw,age=0,hp=forms[kind].hp,emerging=true) {
    const a=obtain(kind);
    a.baseScale ||= a.group.scale.clone();
    a.group.scale.copy(a.baseScale); a.group.visible=true; a.center.set(x,ground(x,z),z); a.yaw=yaw;
    a.hp=hp; a.age=age; a.phase='emerging'; a.status='길에서 실체화 중'; a.alive=false;
    a.cooldown=1.2+kinds.indexOf(kind)*.5; a.stagger=0; a.cutWait=0; a.landed=false;
    actors.push(a); sockets(a);
    if(!emerging)ready(a);
    return a;
  }
  function checkpoint() {
    if(!running)return undefined;
    return {wave,countdown,units:actors.filter(a=>a.phase==='emerging'||a.alive).map(a=>({
      kind:a.kind,x:a.center.x,z:a.center.z,yaw:a.yaw,hp:a.hp,emerging:a.phase==='emerging',
      age:a.phase==='emerging'?a.age:0
    }))};
  }
  function reset(saved) {
    stop(); running=root.visible=true; wave=0; countdown=4; attackGap=0;
    if(!saved||!Number.isFinite(saved.countdown)||!Number.isInteger(saved.wave))return;
    wave=clamp(saved.wave,0,1000000); countdown=clamp(saved.countdown,0,24);
    for(const s of Array.isArray(saved.units)?saved.units.slice(0,3):[]){
      if(!s||!kinds.includes(s.kind)||actors.some(a=>a.kind===s.kind)||![s.x,s.z,s.yaw,s.hp].every(Number.isFinite)||s.hp<=0||!open(s.x,s.z))continue;
      spawn(s.kind,s.x,s.z,s.yaw,clamp(Number(s.age)||0,0,emergeTime),clamp(s.hp,1,forms[s.kind].hp),s.emerging===true);
    }
  }
  function callWave(enemy,f) {
    const free=kinds.filter(k=>!actors.some(a=>a.kind===k));
    if(!free.length)return false;
    const dx=f.pos.x-enemy.center.x,dz=f.pos.z-enemy.center.z;
    const bearing=Math.hypot(dx,dz)>2?Math.atan2(dx,dz):Math.atan2(enemy.front.x,enemy.front.z);
    let summoned=0;
    for(let i=0;i<kinds.length && summoned<(wave===0?2:1);i++){
      const k=kinds[(wave*2+i)%kinds.length]; if(!free.includes(k))continue;
      const side=summoned===1?-1:wave%2?-1:1;
      for(let j=0;j<10;j++){
        const angle=bearing+side*(.47+j*.27),dist=clamp(Math.hypot(dx,dz)*.55,27,71);
        const x=enemy.center.x+Math.sin(angle)*dist,z=enemy.center.z+Math.cos(angle)*dist;
        if(!open(x,z)||Math.hypot(x-f.pos.x,z-f.pos.z)<16||actors.some(a=>Math.hypot(x-a.center.x,z-a.center.z)<12))continue;
        spawn(k,x,z,Math.atan2(f.pos.x-x,f.pos.z-z));summoned++;break;
      }
    }
    if(!summoned)return false;
    wave++; onEvent?.({type:'message',text:'에렌이 길을 열었다! 역대 아홉 거인이 나타난다.',seconds:2.1}); return true;
  }
  function emerge(a,enemy,time) {
    const p=clamp(a.age/emergeTime,0,1);
    a.circle.visible=true; a.circle.position.set(a.center.x,a.center.y+.25,a.center.z);
    a.circle.scale.setScalar((1+.11*Math.sin(time*8))*(2+a.height*.38*p));
    const lift=clamp((p-.18)/.82,0,1);
    a.group.scale.copy(a.baseScale).multiplyScalar(.001+.999*lift*lift*(3-2*lift));
    matPos.copy(a.center); matPos.y+=a.height*(.12+.76*lift);
    putLine(a.thread,enemy.nape,matPos,6+4*Math.sin(p*Math.PI));
    if(p===1)ready(a);
  }
  function move(a,x,z,maximum) {
    const dx=x-a.center.x,dz=z-a.center.z,d=Math.hypot(dx,dz); if(d<.1)return 0;
    const step=Math.min(maximum,d),nx=a.center.x+dx/d*step,nz=a.center.z+dz/d*step;
    if(open(nx,nz)){a.center.x=nx;a.center.z=nz;}
    else if(open(nx,a.center.z))a.center.x=nx;
    else if(open(a.center.x,nz))a.center.z=nz;
    else return 0;
    a.center.y=ground(a.center.x,a.center.z);return step;
  }
  function pursue(a,destination,maxStep,hold) {
    const dx=destination.x-a.center.x,dz=destination.z-a.center.z,d=Math.hypot(dx,dz);
    const step=hold?0:Math.min(maxStep,d);
    let x=d?dx*step/d:0,z=d?dz*step/d:0;
    for(const other of actors){
      if(other===a||!other.alive)continue;
      const sx=a.center.x-other.center.x,sz=a.center.z-other.center.z,gap=Math.hypot(sx,sz);
      const clearance=3.2+(a.height+other.height)*.21;
      if(gap>=clearance)continue;
      const away=maxStep*2.4*(1-gap/clearance);
      x+=away*(gap?sx/gap:(kinds.indexOf(a.kind)<kinds.indexOf(other.kind)?-1:1));
      z+=away*(gap?sz/gap:0);
    }
    return move(a,a.center.x+x,a.center.z+z,maxStep);
  }
  function aimAt(a,x,z,dt) {
    const desired=Math.atan2(x-a.center.x,z-a.center.z),delta=desired-a.yaw;
    a.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*5.8);
  }
  function attack(a,f) {
    const spec=forms[a.kind]; a.phase='windup'; a.age=0; a.landed=false;a.status=spec.move+' 준비';
    a.aim.copy(f.pos); a.start.copy(a.center); a.yaw=Math.atan2(a.aim.x-a.center.x,a.aim.z-a.center.z);
    if(a.kind==='warhammer'){
      a.aim.y+=1; a.start.y+=a.height*.78;
    }else a.aim.y=ground(a.aim.x,a.aim.z);
    a.mark.visible=true; a.mark.position.copy(a.aim);a.mark.position.y+=.2;
    a.mark.scale.setScalar(a.kind==='warhammer'?3.5:a.kind==='jaw'?4.3:5.5);
    attackGap=1.8;
  }
  function hurt(a,f,point) {
    if(a.landed)return; a.landed=true;
    impulse.copy(f.pos).sub(point); impulse.y=0;
    if(impulse.lengthSq()<.01)impulse.copy(a.front);
    impulse.normalize().multiplyScalar(7);impulse.y=5;
    f.takeDamage?.(forms[a.kind].damage,impulse,a.name+' · '+forms[a.kind].move);
  }
  function playAttack(a,f) {
    const spec=forms[a.kind];
    if(a.phase==='windup'){
      const p=clamp(a.age/spec.warn,0,1); putLine(a.sight,a.start,a.aim,a.kind==='jaw'?6:a.kind==='armored'?.7:0);
      if(p<1)return {speed:0,attack:p*.48};
      a.phase='attack';a.age=Math.max(0,a.age-spec.warn);a.status=spec.move; a.sight.visible=false;
      if(a.kind==='warhammer'){
        a.missile.visible=true;a.missile.position.copy(a.start);dir.copy(a.aim).sub(a.start).normalize();a.missile.quaternion.setFromUnitVectors(up,dir);
      }
    }
    const p=clamp(a.age/spec.duration,0,1);
    playerChest.copy(f.pos);playerChest.y+=1;
    if(a.kind==='warhammer'){
      oldTip.copy(a.missile.position);a.missile.position.lerpVectors(a.start,a.aim,p);
      dir.copy(a.missile.position).sub(oldTip);
      const u=clamp(goal.copy(playerChest).sub(oldTip).dot(dir)/(dir.lengthSq()||1),0,1);
      goal.copy(oldTip).addScaledVector(dir,u);
      if(playerChest.distanceToSquared(goal)<3.6**2)hurt(a,f,goal);
    }else{
      goal.lerpVectors(a.start,a.aim,p*p*(3-2*p));move(a,goal.x,goal.z,100);
      if(a.kind==='jaw')a.center.y=ground(a.center.x,a.center.z)+Math.sin(Math.PI*p)*7;
      const dz=playerChest.z-a.center.z,dx=playerChest.x-a.center.x,above=playerChest.y-a.center.y;
      if((a.kind!=='jaw'||p>.48)&&Math.hypot(dx,dz)<(a.kind==='jaw'?4.7:5.7)&&above>-1&&above<a.height*.85)hurt(a,f,a.center);
    }
    if(p>=1){a.phase='pursuit';a.cooldown=a.kind==='warhammer'?7:5;a.center.y=ground(a.center.x,a.center.z);hideAttack(a);}
    return {speed:a.kind==='warhammer'?0:8,attack:.48+p*.51};
  }
  function update(dt,time,f,enemy) {
    if(!running)return;
    const near=f.pos.distanceToSquared(enemy.center)<nearRange**2;
    if(near)countdown-=dt;
    if(near && countdown<=0)countdown=callWave(enemy,f)?23:2;
    attackGap=Math.max(0,attackGap-dt);
    for(let i=actors.length-1;i>=0;i--){
      const a=actors[i];a.age+=dt;
      if(a.phase==='emerging'){emerge(a,enemy,time);continue;}
      if(a.phase==='fading'){
        a.group.scale.copy(a.baseScale).multiplyScalar(Math.max(.001,1-a.age/.8));
        if(a.age>=.8)retire(a);continue;
      }
      if(a.center.distanceToSquared(enemy.center)>220**2){retire(a);continue;}
      a.cutWait=Math.max(0,a.cutWait-dt);a.cooldown=Math.max(0,a.cooldown-dt);a.stagger=Math.max(0,a.stagger-dt);
      const dx=f.pos.x-a.center.x,dz=f.pos.z-a.center.z,d=Math.hypot(dx,dz),spec=forms[a.kind];
      let motion;
      if(a.phase==='attack'||a.phase==='windup')motion=playAttack(a,f);
      else if(a.stagger>0){motion={speed:0,stagger:a.stagger};a.status='자세가 무너졌다';}
      else {
        const follow=near&&d<150;
        const k=kinds.indexOf(a.kind)-1;
        goal.set(follow?f.pos.x:enemy.center.x+enemy.front.z*k*29,0,follow?f.pos.z:enemy.center.z-enemy.front.x*k*29);
        const alt=f.pos.y-a.center.y;
        // Hold distinct flanks below an airborne pilot while waiting for a strike.
        if(follow && alt>a.height*.72){
          const side=a.kind==='jaw'?-11:a.kind==='armored'?13:0,forward=a.kind==='warhammer'?-27:3;
          goal.x+=enemy.front.z*side+enemy.front.x*forward;
          goal.z+=-enemy.front.x*side+enemy.front.z*forward;
        }
        const inRange=follow&&(a.kind==='warhammer'?Math.hypot(d,alt-a.height*.78)<spec.reach:d<spec.reach&&alt<a.height+4);
        a.status=follow?'리바이 추적 중':'에렌을 엄호하는 중';
        aimAt(a,follow?f.pos.x:goal.x,follow?f.pos.z:goal.z,dt);
        if(inRange&&a.cooldown<=0&&attackGap<=0){attack(a,f);motion=playAttack(a,f);}
        else {
          const atFlank=alt<=a.height*.72||Math.hypot(goal.x-a.center.x,goal.z-a.center.z)<2.5;
          const hold=inRange&&d<=(a.kind==='warhammer'?49:9)&&atFlank;
          const step=pursue(a,goal,dt*spec.speed,hold);
          motion={speed:dt?step/dt:0};
        }
      }
      a.model.animate(dt,time,motion);sockets(a);
    }
  }
  function nearNape(a,p) {
    return a.alive && p.distanceToSquared(a.nape)<(a.kind==='jaw'?3.9:4.9)**2 && dir.copy(p).sub(a.nape).dot(a.front)<.9;
  }
  function canStrikeNape(p){return running&&actors.some(a=>nearNape(a,p));}
  function strike(p,velocity) {
    if(!running)return null;
    let best=null,score=Infinity,weak=false;
    for(const a of actors){
      if(!a.alive||a.cutWait>0)continue;
      const n=nearNape(a,p),d=n?p.distanceToSquared(a.nape)-100:p.distanceToSquared(a.shoulder);
      if((n||d<12)&&d<score){best=a;score=d;weak=n;}
    }
    if(!best)return null;
    const a=best,damage=Math.min(weak?a.hp:Math.max(0,a.hp-1),weak?19+Math.round(Math.min(25,velocity.length()*.55)):7);
    if(!damage)return null;
    a.hp-=damage;a.cutWait=.32;hideAttack(a);
    if(a.hp<=0){a.alive=false;a.phase='fading';a.age=0;removeAnchors(a);}
    else {a.phase='pursuit';a.stagger=1.05;a.cooldown=2.4;a.center.y=ground(a.center.x,a.center.z);}
    return {zone:weak?'nape':'limb',damage,dead:false,killed:!a.alive};
  }
  return {actors,anchors,reset,stop,update,checkpoint,canStrikeNape,strike};
}
