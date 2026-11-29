/* Dispatch each encounter to its credited model and expose sockets in game metres. */
function createTitanArt(T){
  const heights={normal:11,abnormal:13,founding:15,attack:15,colossal:60,armored:15,female:14,beast:17,jaw:5.5,cart:5.5,warhammer:15,eren:65,wall:50};
  function loadPacked(kind){
    const src=globalThis.odmTitanMeshes?.[kind];if(!src)return null;
    const unpack=(text,Type)=>new Type(Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer);
    const p=Float32Array.from(unpack(src.p,Int16Array),x=>x/20000);
    const c=Float32Array.from(unpack(src.c,Uint8Array),x=>{const s=x/255;return s<.04045?s/12.92:Math.pow((s+.055)/1.055,2.4);});
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));
    g.setIndex(new T.BufferAttribute(unpack(src.i,src.wide?Uint32Array:Uint16Array),1));g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
  const imports={};
  for(const k of ['attack','beast','eren'])imports[k]=loadPacked(k);
  const importedMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.87,metalness:0,side:T.DoubleSide,skinning:true});
  function importBody(kind){
    const g=imports[kind];if(!g)return null;
    const bones=[],names={},joints={};
    const bone=(name,parent,x,y,z)=>{
      const b=new T.Bone();b.name=name;b.position.set(x,y,z);if(parent)parent.add(b);
      names[name]=bones.length;bones.push(b);joints[name]=b;return b;
    };
    const root=bone('root',null,0,0,0);
    if(kind==='eren'){
      for(let i=0;i<12;i++)bone('rib'+i,root,0,.2,-1.15+(i+.5)*2.30/12);
    }else{
      const spine=bone('spine',root,0,.47,0),head=bone('head',spine,0,.394,0);
      for(const s of [-1,1]){
        const shoulder=kind==='beast'?.162:.137,elbow=kind==='beast'?.46:.31;
        const arm=bone('arm'+s,spine,s*shoulder,.322,0);
        bone('elbow'+s,arm,s*(elbow-shoulder),.006,0);
        const leg=bone('leg'+s,root,s*.065,.475,0);bone('knee'+s,leg,0,-.236,.003);
      }
    }
    if(!g.attributes.skinIndex){
      const attr=g.attributes.position,ids=new Uint16Array(attr.count*4),w=new Float32Array(attr.count*4);
      function blend(i,a,b,t){t=T.MathUtils.clamp(t,0,1);t=t*t*(3-2*t);ids[i*4]=names[a];ids[i*4+1]=names[b];w[i*4]=1-t;w[i*4+1]=t;}
      for(let i=0;i<attr.count;i++){
        const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i),s=x<0?-1:1,a=Math.abs(x);
        if(kind==='eren'){const u=T.MathUtils.clamp((z+1.15)*12/2.3-.5,0,11),index=Math.floor(u);blend(i,'rib'+index,'rib'+Math.min(index+1,11),u-index);continue;}
        const shoulder=kind==='beast'?.162:.137,elbow=kind==='beast'?.46:.31;
        if(y>.69 && a>shoulder-.023){
          if(a<shoulder+.05)blend(i,'spine','arm'+s,(a-shoulder+.023)/.073);
          else blend(i,'arm'+s,'elbow'+s,(a-elbow+.032)/.064);
        }else if(y<.49){
          if(y>.406)blend(i,'leg'+s,'root',(y-.406)/.084);
          else blend(i,'knee'+s,'leg'+s,(y-.205)/.069);
        }else if(y>.831)blend(i,'spine','head',(y-.831)/.064);
        else blend(i,'root','spine',(y-.48)/.11);
      }
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4));
    }
    const skin=new T.SkinnedMesh(g,importedMaterial);skin.add(root);skin.bind(new T.Skeleton(bones));
    skin.frustumCulled=false;skin.castShadow=true;skin.receiveShadow=true;
    const group=new T.Group();group.add(skin);
    return {group,joints};
  }
  const credits=[
    {title:'Eren Founding Titan',author:'self-study',url:'https://sketchfab.com/3d-models/eren-founding-titan-78ea8238926145bc8af89d82aca49e8a'},
    {title:'Attack on Titan',author:'pickacode17',url:'https://sketchfab.com/3d-models/attack-on-titan-ba6ae277fcbb4352af37947c56250ee8'},
    {title:'Beast Titan',author:'pickacode17',url:'https://sketchfab.com/3d-models/beast-titan-4b9628ca1c734709ba44c01ef6c983d9'}
  ].map(c=>({...c,license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',changes:'메시 경량화, 게임용 색상·골격 및 애니메이션 적용'}));
  credits.push(...ODMFieldModels.credits,...ODMShifterModels.credits,...ODMCartModel.credits,...ODMAllyModels.credits);
  const ready=Promise.resolve();
  let colossal=null;
  function make(kind,variant=0){
    kind=({armour:'armored',armourered:'armored',armor:'armored','war-hammer':'warhammer',ordinary:'normal',aberrant:'abnormal',founder:'founding'})[kind]||kind;
    const height=heights[kind]||heights.normal;
    if(kind==='colossal' && typeof globalThis.createColossal==='function' && T.GLTFLoader){
      if(!colossal)colossal=globalThis.createColossal(T);
      const view=colossal;return {group:view.group,height,napeLocal:view.weakPoint,ready:view.ready,animate(dt,t,m={}){view.animate(dt,t,{phase:t*1.5,stride:Math.min(1,(m.speed||0)/4),hunch:(m.attack||0)*.16});}};
    }
    const replacement=kind==='cart'?ODMCartModel.create(T):ODMShifterModels.create(kind,T)||ODMFieldModels.create(kind,T,variant);
    const group=new T.Group();group.name=kind;
    if(replacement){
      replacement.group.scale.multiplyScalar(height);group.add(replacement.group);
      const napeLocal=replacement.napeLocal.clone().multiplyScalar(height);
      const mouthLocal=replacement.mouthLocal?.clone().multiplyScalar(height);
      return {group,height,napeLocal,mouthLocal,ready:replacement.ready||ready,animate(dt,t,motion){
        replacement.animate(dt,t,motion);
        napeLocal.copy(replacement.napeLocal).multiplyScalar(height);
        if(mouthLocal)mouthLocal.copy(replacement.mouthLocal).multiplyScalar(height);
      }};
    }
    const original=importBody(kind);
    if(!original)throw new Error('Unknown titan model '+kind);
    const joints=original.joints;
    original.group.scale.setScalar(height);group.add(original.group);
    const napeLocal=(kind==='eren'?new T.Vector3(0,.559,1.095):new T.Vector3(0,.865,-.055)).multiplyScalar(height);
    let phase=variant*1.236;
    function animate(dt,time,motion={}){
      const speed=Math.max(0,motion.speed||0),walk=Math.min(1,speed/Math.max(1,height*.21));
      const attack=Math.sin(Math.PI*T.MathUtils.clamp(motion.attack||0,0,1)),stagger=motion.stagger||0;
      phase+=dt*(.65+Math.min(7,speed*4/Math.max(1,height*.2)));
      if(kind==='eren'){
        for(let i=0;i<12;i++){const b=joints['rib'+i];b.rotation.x=.006*Math.sin(phase*.65+i*.37);b.rotation.z=.005*Math.sin(phase*.7+i*.78);b.position.y=.2+(.001+.002*walk)*Math.sin(phase+i*.46);}return;
      }
      const torso=joints.spine;
      if(torso){torso.rotation.x=.05*walk+.22*stagger-.13*attack;torso.rotation.z=.033*Math.sin(phase)*walk;}
      if(joints.head)joints.head.rotation.y=.08*Math.sin(phase*.65+variant);
      for(const s of [-1,1]){
        const leg=joints['leg'+s],arm=joints['arm'+s],elbow=joints['elbow'+s],knee=joints['knee'+s];
        const a=s*Math.sin(phase)*walk;
        if(leg)leg.rotation.x=a*.48;
        if(knee)knee.rotation.x=Math.max(0,-a)*.43;
        if(arm){arm.rotation.z=-s*(kind==='beast'?1.12:1.27);arm.rotation.x=-a*.46-attack*(s===1?.92:.43);}
        if(elbow)elbow.rotation.x=-.13-Math.max(0,a)*.19-attack*.28;
      }
    }
    animate(0,0);
    return {group,height,napeLocal,animate,ready};
  }
  function makeFriend(name){return ODMAllyModels.create(String(name).toLowerCase(),T);}
  return {make,makeFriend,credits,ready};
}
