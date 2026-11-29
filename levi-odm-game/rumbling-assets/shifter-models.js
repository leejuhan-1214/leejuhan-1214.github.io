/* Rigged fan sculpts and textured AoTTG2 shifter models. */
(() => {
  const licenseUrl = 'https://creativecommons.org/licenses/by/4.0/';
  const credits = [
    ['갑옷 거인 · Reiner vs Eren', 'thunderexe27', 'https://sketchfab.com/3d-models/reiner-vs-eren-787836d479f5424db8a021119eafebff', '라이너 형상을 분리하고 갑주 채색과 전투용 관절을 적용했습니다.'],
    ['전퇴의 거인 · Hammer Titan', 'nicolasarroyav', 'https://sketchfab.com/3d-models/hammer-titan-9abd3172d99d4e0ebcc3f38bdb6e4b56', '원본 조각을 경량화하고 무기를 쥐는 관절과 전투 동작을 추가했습니다.'],
    ['전퇴의 전쟁망치', 'Bladeofsteel5', 'https://sketchfab.com/3d-models/warhammer-titanss-warhammer-caa28a76bd9d494591bf68f1f871e77c', '크기와 손잡이 중심을 조정해 전퇴의 거인에 장착했습니다.'],
    ['시조 거인 · Ymir Founding Titan', 'HiGuys920', 'https://sketchfab.com/3d-models/aot-4-ymir-founding-titan-fv-3d-model-fcb80738045449cab453a32555932dc9', '작가가 공개한 2024판 PMX의 색을 메시로 옮기고 전투 관절을 적용했습니다.']
  ].map(([title,author,url,changes]) => ({title,author,url,changes,license:'CC BY 4.0',licenseUrl}));
  credits.push({title:'애니의 여성형 거인 · 에렌의 진격의 거인',author:'Attack on Titan Tribute Game 2 Team',
    url:'https://github.com/AoTTG-2/Aottg2-Unity4/tree/main/AssetBundle/Assets/MainAssets/Characters/Shifters',
    license:'MIT',licenseUrl:'https://github.com/AoTTG-2/Aottg2-Unity4/blob/main/LICENSE',
    changes:'원본의 얼굴, 머리, 근육 텍스처와 관절 가중치를 유지하고 게임용 신체 비율과 전투 자세를 적용했습니다.'});
  const dataCache = new WeakMap();
  function decode(text, Type) {
    const bytes = Uint8Array.from(atob(text), ch => ch.charCodeAt(0));
    return new Type(bytes.buffer);
  }
  function bindGeometry(T, kind, data) {
    const positions = Float32Array.from(decode(data.p,Int16Array), n => n/20000);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3));
    geometry.setIndex(new T.BufferAttribute(decode(data.i,Uint16Array),1));
    geometry.computeVertexNormals();geometry.computeBoundingSphere();
    if(data.uv){
      geometry.setAttribute('uv',new T.BufferAttribute(Float32Array.from(decode(data.uv,Int16Array),v=>v/12000),2));
      geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(decode(data.j,Uint8Array),4));
      geometry.setAttribute('skinWeight',new T.BufferAttribute(Float32Array.from(decode(data.w,Uint8Array),v=>v/255),4));
      return geometry;
    }
    const colors = Float32Array.from(decode(data.c,Uint8Array), n => {
      const s = n/255;
      return s <= .04045 ? s/12.92 : ((s+.055)/1.055)**2.4;
    });
    geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    if(kind==='hammer')return geometry;
    const pos=geometry.attributes.position, ids=new Uint16Array(pos.count*4), weights=new Float32Array(pos.count*4);
    // Bone order matches the two mirrored chains created below.
    const pose = proportions[kind];
    const smooth=(x)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
    function weightsAt(i,b1,b2,t){
      const u=smooth(t);ids[4*i]=b1;ids[4*i+1]=b2;weights[4*i]=1-u;weights[4*i+1]=u;
    }
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i), y=pos.getY(i), a=Math.abs(x);
      const base=x<0?3:7, shoulder=pose.shoulder[0], elbow=pose.elbow[0];
      if(a>shoulder-.036 && y>pose.hand[1]-.058){
        if(a<shoulder+.044)weightsAt(i,1,base,(a-shoulder+.036)/.080);
        else {
          const dx=elbow-shoulder,dy=pose.elbow[1]-pose.shoulder[1];
          const projection=((a-elbow)*dx+(y-pose.elbow[1])*dy)/(dx*dx+dy*dy);
          weightsAt(i,base,base+1,(projection+.18)/.35);
        }
      }else if(y<pose.hip+.035){
        if(y>pose.hip-.056)weightsAt(i,base+2,0,(y-pose.hip+.056)/.091);
        else weightsAt(i,base+3,base+2,(y-pose.knee+.026)/.061);
      }else if(y>pose.neck-.035)weightsAt(i,1,2,(y-pose.neck+.035)/.061);
      else weightsAt(i,0,1,(y-pose.hip)/.09);
    }
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
    geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    return geometry;
  }
  const proportions={
    armored:{shoulder:[.169,.793],elbow:[.372,.791],hand:[.557,.783],hip:.47,knee:.242,neck:.873,nape:[0,.878,-.045],lower:1.13},
    warhammer:{shoulder:[.109,.808],elbow:[.213,.678],hand:[.300,.544],hip:.484,knee:.263,neck:.883,nape:[.009,.881,-.008],lower:.15},
    founding:{shoulder:[.126,.767],elbow:[.307,.765],hand:[.472,.754],hip:.45,knee:.224,neck:.832,nape:[0,.837,-.037],lower:1.14}
  };
  function create(kind,T){
    const data=globalThis.ODMShifterData, src=data?.[kind];if(!src)return null;
    const native=src.piv;
    const pose=native?{shoulder:native.upper_arm_l,elbow:native.forearm_l,hand:native.hand_l,
      hip:native.thigh_l[1],knee:native.shin_l[1],neck:native.head[1],nape:[0,native.neck[1],native.neck[2]-.055],
      lower:kind==='female'?.84:1.0}:proportions[kind];
    if(!pose)return null;
    if(!dataCache.has(T))dataCache.set(T,{geometry:new Map(),
      textures:new Map(),
      skin:new T.MeshStandardMaterial({vertexColors:true,skinning:true,roughness:.85,side:T.DoubleSide}),
      prop:new T.MeshStandardMaterial({vertexColors:true,roughness:.82,side:T.DoubleSide})});
    const cache=dataCache.get(T);
    function geometry(name){
      if(!cache.geometry.has(name))cache.geometry.set(name,bindGeometry(T,name,data[name]));
      return cache.geometry.get(name);
    }
    const joints={},bones=[];
    function bone(name,parent,x,y,z){
      const b=new T.Bone();b.name=name;b.position.set(x,y,z);
      parent?.add(b);joints[name]=b;bones.push(b);return b;
    }
    const root=bone('root',null,0,0,0);
    const spine=bone('spine',root,0,pose.hip,0);
    bone('head',spine,pose.nape[0],pose.neck-pose.hip,pose.nape[2]+.042);
    for(const side of [-1,1]){
      const arm=bone('arm'+side,spine,side*pose.shoulder[0],pose.shoulder[1]-pose.hip,0);
      bone('elbow'+side,arm,side*(pose.elbow[0]-pose.shoulder[0]),pose.elbow[1]-pose.shoulder[1],0);
      const leg=bone('leg'+side,root,side*.064,pose.hip,0);
      bone('knee'+side,leg,0,pose.knee-pose.hip,0);
    }
    let material=cache.skin;
    if(src.image){
      if(!cache.textures.has(kind)){
        const map=new T.TextureLoader().load(src.image);map.encoding=T.sRGBEncoding;map.anisotropy=4;
        cache.textures.set(kind,new T.MeshStandardMaterial({map,skinning:true,roughness:.86,side:T.DoubleSide}));
      }
      material=cache.textures.get(kind);
    }
    const body=new T.SkinnedMesh(geometry(kind),material);
    body.add(root);body.bind(new T.Skeleton(bones));body.castShadow=true;body.receiveShadow=true;body.frustumCulled=false;
    const group=new T.Group();group.name=kind+'-fan-model';group.add(body);
    if(kind==='warhammer' && data.hammer){
      const hammer=new T.Mesh(geometry('hammer'),cache.prop);
      hammer.name='War Hammer';hammer.castShadow=true;
      hammer.position.set(pose.hand[0]-pose.elbow[0],pose.hand[1]-pose.elbow[1],.028);
      hammer.rotation.set(.65,0,-.86);hammer.scale.setScalar(.71);joints.elbow1.add(hammer);
    }
    let phase=0;
    function animate(dt,time,motion={}){
      const walk=Math.min(1,(motion.speed||0)/3.0);
      phase+=dt*(1.4+walk*4.1);
      const attack=Math.sin(Math.PI*Math.max(0,Math.min(1,motion.attack||0)));
      spine.rotation.x=.039*walk+.19*(motion.stagger||0)-.13*attack;
      spine.rotation.z=.027*Math.sin(phase)*walk;spine.rotation.y=.065*attack;
      joints.head.rotation.y=.061*Math.sin(phase*.55);
      for(const side of [-1,1]){
        const stride=Math.sin(phase)*walk*side;
        const arm=joints['arm'+side],elbow=joints['elbow'+side];
        arm.rotation.z=-side*(pose.lower+.035*walk);
        arm.rotation.x=-stride*.51-attack*(side===1?.98:.42);
        elbow.rotation.x=-.105-Math.max(0,stride)*.195-attack*.25;
        if(kind==='female'){
          arm.rotation.y=-side*(.33+attack*.44);
          elbow.rotation.y=-side*(.95+.16*stride-.67*attack);
        }
        joints['leg'+side].rotation.x=stride*.46;
        joints['knee'+side].rotation.x=Math.max(0,-stride)*.42;
      }
    }
    animate(0,0);
    return {group,joints,napeLocal:new T.Vector3(...pose.nape),animate};
  }
  globalThis.ODMShifterModels={create,credits};
})();
