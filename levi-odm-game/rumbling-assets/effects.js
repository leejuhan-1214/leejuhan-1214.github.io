function createMissionEffects(T,scene,hero,centre,boss){
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=T.MathUtils.clamp;
  const site=id=>boss?.anchors.find(a=>a.id===id);
  const ankles=[site('leftAnkle'),site('rightAnkle')],shoulders=[site('leftShoulder'),site('rightShoulder')];
  function lines(name,count,color,segmented=false){
    const geo=new T.BufferGeometry(),points=new T.Float32BufferAttribute(new Float32Array(count*3),3);
    geo.setAttribute('position',points.setUsage(T.DynamicDrawUsage));
    const material=new T.LineBasicMaterial({color,transparent:true,depthWrite:false});
    const mesh=segmented?new T.LineSegments(geo,material):new T.Line(geo,material);
    mesh.name=name;mesh.visible=false;mesh.frustumCulled=false;scene.add(mesh);return {mesh,points};
  }
  const wires=[lines('left cable',10,0xdfecf2),lines('right cable',10,0xdfecf2)];
  const wind=lines('flight wake',16,0xc2ecfb,true),impact=lines('blade sparks',32,0xffd482,true);
  const spark=new T.Mesh(new T.OctahedronGeometry(.27),new T.MeshBasicMaterial({color:0xffdf92}));
  scene.add(spark);spark.visible=false;
  const arc=new T.Mesh(new T.RingGeometry(1.55,2.15,24,1,-1.6,3.45),
    new T.MeshBasicMaterial({color:0xd6fbff,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.82}));
  hero.add(arc);arc.position.y=1.1;arc.visible=false;

  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'rgba(255,255,255,.8)');grad.addColorStop(.45,'rgba(255,255,255,.35)');grad.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  const map=new T.CanvasTexture(canvas),puffs=[];
  function contactShadow(width,length){
    const mat=new T.MeshBasicMaterial({map,color:0x211b18,opacity:.82,transparent:true,depthWrite:false});
    const mesh=new T.Mesh(new T.PlaneGeometry(width,length),mat);
    mesh.rotation.order='YXZ';mesh.rotation.x=-Math.PI/2;scene.add(mesh);return mesh;
  }
  const bodyShadow=contactShadow(27,32),footShadows=[contactShadow(7,10),contactShadow(7,10)],pilotShadow=contactShadow(2.8,3.5);
  for(let i=0;i<34;i++){
    const sprite=new T.Sprite(new T.SpriteMaterial({map,color:0xffead5,depthWrite:false,transparent:true}));
    sprite.visible=false;scene.add(sprite);puffs.push({sprite,life:0,total:1,size:1,v:V()});
  }
  const inlet=V(),outlet=V(),point=V(),forward=V(),right=V(),up=V(),impactOrigin=V(),flow=V();
  let index=0,smokeTick=0,phase=0,impactTime=0,previousHp=boss?.hp;
  const sparkVectors=[];
  for(let i=0;i<16;i++){
    const y=2*(i+.5)/16-1,r=Math.sqrt(1-y*y),angle=i*2.39996;
    sparkVectors.push(V(r*Math.cos(angle),y,r*Math.sin(angle)));
  }
  function shadows(f){
    const yaw=boss?.yaw||0;
    bodyShadow.position.set(centre.x+3,.083,centre.z-5);bodyShadow.rotation.y=yaw;
    ankles.forEach((ankle,i)=>{
      const mesh=footShadows[i],lift=ankle?clamp((ankle.point.y-4.8)/6,0,1):0;
      if(ankle)mesh.position.set(ankle.point.x+Math.sin(yaw)*.9,.091,ankle.point.z+Math.cos(yaw)*.9);
      else mesh.position.set(centre.x+(i?-4:4),.091,centre.z+.9);
      mesh.rotation.y=yaw;mesh.material.opacity=.8-lift*.4;mesh.scale.setScalar(1+.14*lift);
    });
    const onSpawn=Math.abs(f.pos.x)<5.1 && Math.abs(f.pos.z-52)<6.6, floor=onSpawn?22.15:.095;
    pilotShadow.visible=f.pos.y-floor<4;
    if(pilotShadow.visible){
      pilotShadow.position.set(f.pos.x+.18,floor,f.pos.z-.15);
      pilotShadow.material.opacity=.72*(1-Math.max(0,f.pos.y-floor)/4);
    }
  }
  function streaks(f,playing){
    const speed=f.vel.length();
    wind.mesh.visible=playing && !f.grounded && speed>20;
    if(!wind.mesh.visible)return;
    forward.copy(f.vel).normalize();right.set(forward.z,0,-forward.x);
    if(right.lengthSq()<.01)right.set(1,0,0);else right.normalize();
    up.crossVectors(forward,right).normalize();
    const intensity=clamp((speed-20)/30,0,1);wind.mesh.material.opacity=.10+.26*intensity;
    for(let i=0;i<8;i++){
      const a=(i+.5)*Math.PI/4,cycle=(phase*3+i*.43)%1,spread=1.3+(i%3)*.53;
      point.copy(f.pos).addScaledVector(up,Math.sin(a)*spread).addScaledVector(right,Math.cos(a)*spread);
      point.y+=1;point.addScaledVector(forward,1.5-cycle*5);
      wind.points.setXYZ(2*i,point.x,point.y,point.z);
      point.addScaledVector(forward,-(.45+intensity*.85));wind.points.setXYZ(2*i+1,point.x,point.y,point.z);
    }
    wind.points.needsUpdate=true;
  }
  function hitFlash(dt,f){
    if(boss && previousHp>boss.hp){
      impactTime=.32;impactOrigin.copy(f.pos);impactOrigin.y+=1.4;
      let nearest=null,range=Infinity;
      for(const anchor of boss.anchors){
        const dist=anchor.point.distanceToSquared(impactOrigin);
        if(dist<range){nearest=anchor;range=dist;}
      }
      if(nearest)impactOrigin.lerp(nearest.point,.45);
    }
    if(boss)previousHp=boss.hp;
    impact.mesh.visible=impactTime>0;
    if(!impact.mesh.visible)return;
    const u=1-impactTime/.32;impact.mesh.material.opacity=1-u;
    for(let i=0;i<16;i++){
      const line=sparkVectors[i],r=(i%3+.7)*1.3;
      point.copy(impactOrigin).addScaledVector(line,u*r);impact.points.setXYZ(2*i,point.x,point.y,point.z);
      point.addScaledVector(line,.4+.65*(1-u));impact.points.setXYZ(2*i+1,point.x,point.y,point.z);
    }
    impact.points.needsUpdate=true;impactTime=Math.max(0,impactTime-dt);
  }
  function puff(at,v,size,life){
    const p=puffs[index++%puffs.length];p.life=p.total=life;p.size=size;p.v.copy(v);
    p.sprite.position.copy(at);p.sprite.scale.setScalar(size);p.sprite.visible=true;
  }
  function vapor(dt,f,playing){
    smokeTick-=dt;
    if(smokeTick<=0){
      smokeTick=.14;const side=Math.random()>.5?1:-1,shoulder=shoulders[side>0?0:1];
      if(shoulder)inlet.copy(shoulder.point);else inlet.set(centre.x+side*6,47,centre.z);
      flow.set(side*1.4,3.5+Math.random()*2,.5);if(boss?.target?.kind==='colossal'){inlet.copy(boss.target.nape);puff(inlet,flow,3.3,2.15);}
      if(playing && f.boost){
        flow.copy(f.vel).multiplyScalar(-.22);
        for(const s of [-1,1]){
          inlet.set(f.pos.x+s*.4*Math.cos(f.facing),f.pos.y+.94,f.pos.z-s*.4*Math.sin(f.facing));
          puff(inlet,flow,.62,.44);
        }
      }
    }
    for(const p of puffs)if(p.life>0){
      p.life-=dt;p.sprite.visible=p.life>0;p.sprite.position.addScaledVector(p.v,dt);
      const u=clamp(1-p.life/p.total,0,1);p.sprite.scale.setScalar(p.size*(.6+u*2.2));p.sprite.material.opacity=.6*Math.sin(u*Math.PI);
    }
  }
  function cables(f,playing){
    for(let i=0;i<wires.length;i++){
      const wire=wires[i];wire.mesh.visible=playing && !!f.hook;if(!wire.mesh.visible)continue;
      const a=wire.points,s=i?1:-1;
      inlet.set(f.pos.x+s*.43*Math.cos(f.facing),f.pos.y+1.05,f.pos.z-s*.43*Math.sin(f.facing));
      outlet.copy(f.hook.point);outlet.x+=s*.11;
      const distance=inlet.distanceTo(outlet),slack=Math.max(0,(f.hook.length||distance)-distance);
      const sag=Math.min(5.5,Math.sqrt(slack*distance*.22))*(1-clamp(f.hook.tension||0,0,1))+.045;
      for(let j=0;j<a.count;j++){
        const t=j/(a.count-1);point.lerpVectors(inlet,outlet,t);point.y-=4*t*(1-t)*sag;
        a.setXYZ(j,point.x,point.y,point.z);
      }
      a.needsUpdate=true;
    }
    spark.visible=playing && !!f.hook;if(spark.visible){spark.position.copy(f.hook.point);spark.rotation.y=phase*5;}
  }
  return function update(dt,f,playing){
    phase+=dt;shadows(f);bodyShadow.visible=false;footShadows.forEach(m=>m.visible=false);streaks(f,playing);hitFlash(dt,f);vapor(dt,f,playing);cables(f,playing);
    arc.visible=playing && f.attack>0;arc.rotation.set(1.08,0,f.attack*4-.4);
  };
}