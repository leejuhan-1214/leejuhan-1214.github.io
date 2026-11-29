/* Shared field models. Source attribution is listed with each model. */
window.ODMFieldModels=(()=>{
  const cache=new Map(),parents=[-1,0,1,1,3,1,5,0,7,0,9,8,10];
  const license='CC BY 4.0',licenseUrl='https://creativecommons.org/licenses/by/4.0/';
  const credits=[
    {author:'HiGuys920',title:'Porco Galliard Jaw Titan · 턱 거인',url:'https://sketchfab.com/3d-models/aot-4-porco-galliard-jaw-titan-3d-model-38ba8a362dfb44c4bf402adee9188bcd',changes:'원본의 머리카락과 얼굴 텍스처를 적용하고 네발 보행과 도약에 맞춰 골격을 조정했습니다.'},
    {author:'tuaniikun',title:'Human Titan · 일반 거인·기행종',url:'https://sketchfab.com/3d-models/human-titan-969fcc7621464b8caa44a5f4208f9f70',changes:'원본의 피부·근육 텍스처를 복원하고 체형과 보행에 변화를 주었습니다.'},
    {author:'Sidaivan',title:'Colossal Titan · 땅울림의 벽 거인',url:'https://sketchfab.com/3d-models/colossal-titan-e031a57fd4bf411f8e893361676b4544',changes:'행진 대열을 위한 저해상도 메시와 독립 보행 골격을 만들었습니다.'}
  ].map(c=>({...c,license,licenseUrl}));
  function unpack(raw,Type){return new Type(Uint8Array.from(atob(raw),v=>v.charCodeAt(0)).buffer);}
  function geometry(kind,T){
    if(cache.has(kind))return cache.get(kind);
    const d=window.ODMFieldGeometry[kind],p=unpack(d.p,Int16Array);
    const pairs=unpack(d.bones,Uint8Array),weights=unpack(d.weight,Uint8Array);
    const indices=new Uint16Array(weights.length*4),blend=new Float32Array(weights.length*4);
    for(let i=0;i<weights.length;i++){
      indices[i*4]=pairs[i*2];indices[i*4+1]=pairs[i*2+1];
      blend[i*4+1]=weights[i]/255;blend[i*4]=1-blend[i*4+1];
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(Float32Array.from(p,v=>v/18000),3));
    const materials={roughness:.89,skinning:true,side:T.DoubleSide};
    if(d.atlas){
      g.setAttribute('uv',new T.BufferAttribute(Float32Array.from(unpack(d.uv,Uint16Array),v=>v/32000),2));
      const loader=new T.TextureLoader(),map=loader.load(d.atlas);map.encoding=T.sRGBEncoding;map.flipY=false;map.anisotropy=4;
      materials.map=map;materials.alphaTest=.27;
      if(d.normalMap){materials.normalMap=loader.load(d.normalMap);materials.normalMap.flipY=false;materials.normalScale=new T.Vector2(.52,-.52);}
    }else{
      const c=unpack(d.c,Uint8Array);
      g.setAttribute('color',new T.BufferAttribute(Float32Array.from(c,v=>{const s=v/255;return s<=.04045?s/12.92:Math.pow((s+.055)/1.055,2.4);}),3));
      materials.vertexColors=true;
    }
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
    g.setAttribute('skinWeight',new T.BufferAttribute(blend,4));
    g.setIndex(new T.BufferAttribute(unpack(d.i,Uint16Array),1));g.computeVertexNormals();g.computeBoundingSphere();
    const mat=new T.MeshStandardMaterial(materials);
    const shared={g,mat,piv:d.piv};cache.set(kind,shared);return shared;
  }
  function create(kind,T,variant=0){
    const key=kind==='normal'||kind==='abnormal'?'human':kind;
    if(!window.ODMFieldGeometry[key])return null;
    const {g,mat,piv}=geometry(key,T),group=new T.Group(),bones=[];
    const skin=new T.SkinnedMesh(g,mat);skin.frustumCulled=false;skin.castShadow=true;skin.receiveShadow=true;
    for(let i=0;i<piv.length;i++){
      const b=new T.Bone(),parent=parents[i];b.position.fromArray(piv[i]);
      if(kind==='wall'&&i>=11)b.name=i===11?'wall-ankle-left':'wall-ankle-right';
      if(parent>=0){b.position.sub(new T.Vector3().fromArray(piv[parent]));bones[parent].add(b);}else skin.add(b);
      bones.push(b);
    }
    skin.bind(new T.Skeleton(bones));group.add(skin);
    const fourFeet=kind==='jaw';
    if(kind==='normal'||kind==='abnormal'){
      skin.scale.x=kind==='abnormal'?.87:[.88,1.13,1.01,1.22][Math.abs(variant)%4];
      skin.scale.z=kind==='abnormal'?.94:skin.scale.x;
    }
    const napeLocal=new T.Vector3().fromArray(piv[2]);napeLocal.z-=fourFeet?.05:.06;
    let phase=variant*1.29;
    // Targets are planted sole positions in height-normalized body coordinates.
    // Solve hip, knee and ankle together so the sole remains flat in stance.
    function march(m){
      const stride=m.phase*Math.PI*2,weightShift=Math.cos(stride);
      const hipHeight=piv[0][1]-.037+.010*Math.cos(stride*2);
      bones[0].position.set(.006*weightShift,hipHeight,0);
      bones[1].rotation.set(.038,-.055*Math.sin(stride),.038*weightShift);
      bones[2].rotation.set(-.025,.022*Math.sin(stride),-.025*weightShift);
      for(let i=0;i<2;i++){
        const sign=i===0?1:-1,leg=i===0?7:9,arm=i===0?3:5;
        const sole=m.feet[i],dx=sole.x-(piv[leg][0]+bones[0].position.x);
        const ankleHeight=piv[11+i][1],down=hipHeight-(sole.y+ankleHeight),vertical=Math.hypot(down,dx);
        const upper=piv[leg][1]-piv[leg+1][1],lower=piv[leg+1][1]-ankleHeight;
        const distance=T.MathUtils.clamp(Math.hypot(vertical,sole.z),Math.abs(upper-lower)+.001,upper+lower-.0001);
        const cosine=x=>Math.acos(T.MathUtils.clamp(x,-1,1));
        const hip=-Math.atan2(sole.z,vertical)-cosine((upper*upper+distance*distance-lower*lower)/(2*upper*distance));
        const knee=Math.PI-cosine((upper*upper+lower*lower-distance*distance)/(2*upper*lower));
        const roll=Math.atan2(dx,down);
        bones[leg].rotation.set(hip,0,roll,'ZXY');
        bones[leg+1].rotation.x=knee;
        const ankle=bones[11+i];
        ankle.rotation.set(-hip-knee,0,-roll,'XYZ');
        const swing=sign*Math.cos(stride-2*Math.PI*.28);
        bones[arm].rotation.set(.24*swing,.02*swing,-sign*.31);
        bones[arm+1].rotation.x=-.17-.12*Math.max(0,-swing);
      }
    }
    function animate(dt,time,m={}){
      if(kind==='wall'&&m.feet){march(m);return;}
      const walk=Math.min(1,(m.speed||0)/(kind==='wall'?3:fourFeet?6:3.8));
      const hit=Math.sin(Math.PI*T.MathUtils.clamp(m.attack||0,0,1)),stagger=m.stagger||0;
      phase+=dt*(kind==='wall'?1.4:2+walk*(fourFeet?6:3.2));
      bones[1].rotation.x=(kind==='abnormal'?.29:0)+.075*walk+.21*stagger-.15*hit;
      bones[1].rotation.z=.028*walk*Math.sin(phase);bones[2].rotation.y=.04*Math.sin(phase*.55);
      for(const [side,arm,leg] of [[1,3,7],[-1,5,9]]){
        const swing=side*Math.sin(phase)*walk;
        bones[arm].rotation.z=fourFeet?0:-side*(kind==='wall'?.30:1.26);
        bones[arm].rotation.x=-swing*(fourFeet?.43:.39)-hit*.72;
        bones[arm+1].rotation.x=-.08-Math.max(0,swing)*.24;
        bones[leg].rotation.x=swing*(fourFeet?.48:.4);
        bones[leg+1].rotation.x=.05+Math.max(0,-swing)*.38;
      }
    }
    animate(0,0);
    return {group,napeLocal,animate};
  }
  return {create,credits};
})();
