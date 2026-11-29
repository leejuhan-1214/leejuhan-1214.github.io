/* Survey Corps expedition rigs. The height-one bind pose uses +Z forward. */
window.ODMAllyModels = (() => {
  const presets = {
    levi: {height:1.60, shoulder:1.11, waist:1.08, chin:1.045, nose:1.04, iris:0x757e84, hair:0x514b50, coat:0x876346},
    mikasa: {height:1.71, shoulder:1, waist:1, chin:1, nose:1, iris:0x5e6169, hair:0x261f24, coat:0x946440},
    armin: {height:1.68, shoulder:1.04, waist:1.09, chin:.95, nose:.98, iris:0x56808c, hair:0xd6ac61, coat:0xaa7950},
    jean: {height:1.80, shoulder:1.15, waist:1.14, chin:1.10, nose:1.13, iris:0x817357, hair:0x80664f, coat:0x896448}
  };
  const geometryCache = new Map(), materialCache = new Map(), textureCache = new Map();
  const parts = ['skin','face','teeth','eyes','irisR','irisL','pupilR','pupilL','glintR','glintL','brow-1','brow1','lid-1','lid1','lipline','mouth',
    'boots','trousers','beltApron','thighStraps','legStraps','3dmg','scabbard_L','scabbard_R','blade_L','blade_R'];
  const baseColors = {skin:0xd2a589,face:0xd6aa93,teeth:0xbc9e91,eyes:0xe6dfd7,pupil:0x232629,glint:0xf8f2db,
    lipline:0x9b6764,mouth:0x86524c,cheekScar:0xb87971,boots:0x4a3934,trousers:0xc3bbac,beltApron:0x665048,harness:0x453a36,
    thighStraps:0x443b37,legStraps:0x493b34,shirt:0xaea797,scarf:0x813b42};
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  const smooth = x => {const t=clamp(x,0,1);return t*t*(3-2*t);};
  // Skeleton order is shared by all meshes, including the blades and scabbards.
  const bonespec = [
    ['hips',-1,0,.527,.003], ['chest',0,0,.675,.005], ['head',1,0,.869,-.002],
    ['leftArm',1,.088,.837,-.005], ['leftElbow',3,.176,.736,.002], ['leftHand',4,.251,.619,.022],
    ['rightArm',1,-.088,.837,-.005], ['rightElbow',6,-.176,.736,.002], ['rightHand',7,-.251,.619,.022],
    ['leftThigh',0,.045,.532,.005], ['leftShin',9,.058,.294,.008], ['leftFoot',10,.061,.071,.001],
    ['rightThigh',0,-.045,.532,.005], ['rightShin',12,-.058,.294,.008], ['rightFoot',13,-.061,.071,.001]
  ];
  function shaped(x,y,z,p) {
    if (y>.862) {
      const chin = Math.max(0,1-Math.abs(y-.892)/.063);
      x *= 1 + (p.chin-1)*chin;
      if(z>.02)z*=1+(p.nose-1)*chin;
    } else {
      const chest = smooth((y-.52)/.25)*smooth((.88-y)/.055);
      const waist = Math.max(0,1-Math.abs(y-.55)/.16);
      x *= 1 + (p.shoulder-1)*chest + (p.waist-1)*waist;
      if(y>.68 && y<.82 && Math.abs(x)<.079 && z>.015)z-=.011*Math.sin((y-.68)*Math.PI/.14);
    }
    return [x,y,z];
  }
  function unpack(text,Type) {return new Type(Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer);}
  function weights(part,x,y) {
    const a=Math.abs(x),arm=x>=0?3:6,leg=x>=0?9:12;
    if(part.startsWith('blade')){const hand=part.endsWith('L')?5:8;return [hand,hand,0];}
    if(part==='3dmg'||part.startsWith('scabbard')||part==='beltApron')return [0,0,0];
    if(['face','mikasaHair','teeth','mouth','cheekScar','lipline','eyes'].includes(part)||/^(hair_|brow|lid|iris|pupil|glint)|Fringe$/.test(part))return [2,2,0];
    if(part==='scarf'||part==='cape_0'||part==='back')return [1,1,0];
    if(part==='skin'&&y>.858&&a<.075)return [1,2,smooth((y-.842)/.034)];
    const shoulderEdge=.068+.048*smooth((.803-y)/.15);
    const armField = a>shoulderEdge && y>.55 && y<.86 && (part==='jacket'||part==='coatSleeves'||part==='skin'||part==='shirt');
    if(armField){
      if(a<shoulderEdge+.037)return [1,arm,smooth((a-shoulderEdge)/.037)];
      if(a<.215)return [arm,arm+1,smooth((a-.153)/.05)];
      return [arm+1,arm+2,smooth((a-.235)/.045)];
    }
    if(y<.546){
      if(y>.45)return [leg,0,smooth((y-.45)/.105)];
      if(y>.14)return [leg+1,leg,smooth((y-.264)/.061)];
      return [leg+2,leg+1,smooth((y-.044)/.05)];
    }
    return [0,1,smooth((y-.54)/.16)];
  }
  function geometry(T,part,key){
    const cacheKey=key+'/'+part;if(geometryCache.has(cacheKey))return geometryCache.get(cacheKey);
    const packed=window.ODMAllyData.parts[part],src=unpack(packed[0],Int16Array);
    const vertices=new Float32Array(src.length),indices=new Uint16Array(src.length/3*4),skin=new Float32Array(indices.length);
    for(let k=0;k<src.length;k+=3){
      const x=src[k]/22000,y=src[k+1]/22000,z=src[k+2]/22000;
      const pos=shaped(x,y,z,presets[key]);
      if(key==='levi'&&part.startsWith('brow'))pos[1]-=.0033*(1-Math.min(1,Math.abs(x)/.034));
      vertices.set(pos,k);
      const cloak=key==='levi'&&part==='cape_0';
      const [a,b,w]=cloak?[1,15,smooth((.847-y)/.17)]:weights(part,x,y),i=k/3*4;
      indices[i]=a;indices[i+1]=b;skin[i]=1-w;skin[i+1]=w;
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(vertices,3));g.setIndex(new T.BufferAttribute(unpack(packed[1],Uint16Array),1));
    if(packed[2])g.setAttribute('uv',new T.BufferAttribute(Float32Array.from(unpack(packed[2],Int16Array),v=>v/10000),2));
    g.setAttribute('skinIndex',new T.BufferAttribute(indices,4));g.setAttribute('skinWeight',new T.BufferAttribute(skin,4));
    g.computeVertexNormals();g.computeBoundingSphere();geometryCache.set(cacheKey,g);return g;
  }
  function material(T,part,key){
    const cacheKey=key+'/'+part;if(materialCache.has(cacheKey))return materialCache.get(cacheKey);
    const p=presets[key]; let hue=baseColors[part],mapName='';
    if(part==='jacket'||part==='back'||part==='coatSleeves')hue=p.coat;
    if(part==='leviCravat')hue=0xeee7d9;
    if(part.startsWith('iris'))hue=p.iris;
    if(part.startsWith('brow'))hue=key==='armin'?0x9d794b:key==='jean'?0x594537:0x34292c;
    if(part.startsWith('lid'))hue=0x473a36;
    if(part.startsWith('pupil'))hue=baseColors.pupil;
    if(part.startsWith('glint'))hue=baseColors.glint;
    if(part==='mikasaHair'||part.startsWith('hair_')){hue=p.hair;if(part!=='mikasaHair')mapName=key+'Hair';}
    if(part.endsWith('Fringe'))hue=p.hair;
    if(part==='cape_0'){mapName='cape';hue=0xeae3d1;}
    if(part==='uniform_MA'){mapName=key==='jean'?'jeanUniform':'male';hue=0xe5dcd2;}
    if(part==='char_chest'){mapName='skin';hue=0xd4b4a0;}
    if(part==='3dmg'||part.startsWith('scabbard')||part.startsWith('blade')){mapName='gear';hue=0xdbdce0;}
    let map=null;
    if(mapName){
      if(!textureCache.has(mapName)){
        const t=new T.TextureLoader().load(window.ODMAllyData.images[mapName]);t.encoding=T.sRGBEncoding;textureCache.set(mapName,t);
      }
      map=textureCache.get(mapName);
    }
    const material=new T.MeshLambertMaterial({color:new T.Color(hue).convertSRGBToLinear(),map,side:T.DoubleSide,skinning:true});
    if(map)material.alphaTest=.35;
    materialCache.set(cacheKey,material);return material;
  }
  function create(key,T){
    const p=presets[key];if(!p)return null;
    const group=new T.Group(),body=new T.Group(),rig=[];
    group.name='scout-'+key;group.add(body);
    for(let i=0;i<bonespec.length;i++){
      const [name,parent,x,y,z]=bonespec[i],b=new T.Bone();b.name=name;
      b.position.fromArray(shaped(x,y,z,p));
      if(parent>=0){
        const [,,a,c,d]=bonespec[parent];b.position.sub(new T.Vector3(...shaped(a,c,d,p)));rig[parent].add(b);
      }else body.add(b);
      rig.push(b);
    }
    if(key==='levi'){
      const cloak=new T.Bone();cloak.name='cloak';cloak.position.set(0,.157,-.058);
      rig[1].add(cloak);rig.push(cloak);
    }
    body.updateMatrixWorld(true);const skeleton=new T.Skeleton(rig);
    const list=parts.concat(key==='mikasa'?['mikasaHair','shirt','back','scarf','jacket','harness','cheekScar']:
      ['hair_'+key,key==='levi'?'leviCravat':key+'Fringe','uniform_MA','char_chest','coatSleeves','cape_0']);
    for(const part of list){
      const mesh=new T.SkinnedMesh(geometry(T,part,key),material(T,part,key));mesh.name=part;
      body.add(mesh);mesh.bind(skeleton);mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
    }
    for(const [side,hand] of [[1,5],[-1,8]]){
      const grip=new T.Group(), pivot=bonespec[hand].slice(2);
      const pos=shaped(.270*side,.595,.028,p);
      grip.position.set(pos[0]-pivot[0],pos[1]-pivot[1],pos[2]-pivot[2]);rig[hand].add(grip);
      const leather=new T.MeshLambertMaterial({color:0x342e2b}), metal=new T.MeshLambertMaterial({color:0x686c68});
      const handle=new T.Mesh(new T.CylinderGeometry(.0055,.006,.065,8),leather);handle.rotation.x=Math.PI/2;grip.add(handle);
      const guard=new T.Mesh(new T.BoxGeometry(.029,.012,.014),metal);guard.position.z=.025;grip.add(guard);
    }
    body.scale.setScalar(p.height);
    const offset=key==='armin'?.7:key==='jean'?2.1:0;
    let phase=offset,flight=0;
    function animate(dt,t,m={}){
      const pace=clamp((m.speed||0)/5,0,1),air=!!(m.airborne||m.hooked),cut=clamp(m.attack||0,0,1);
      phase+=dt*(2.6+pace*6);const stride=Math.sin(phase),breath=Math.sin(t*2+offset);
      body.rotation.x=air?.28+.13*cut:pace*.11;body.position.y=p.height*(air?.008*breath:.01*pace*Math.abs(stride));
      rig[1].rotation.set(-.035+.028*breath-.16*cut,.058*pace*stride+.38*cut,.025*pace*stride);
      rig[2].rotation.set(-body.rotation.x*.63-.03,.04*Math.sin(t*.8+offset)-.20*cut,-.03*stride*pace);
      for(const [side,arm,leg] of [[1,3,9],[-1,6,12]]){
        const s=side*stride*pace,lead=side===1;
        rig[arm].rotation.order='YXZ';
        rig[arm].rotation.set(-.06-s*.52-(lead?1.42:.68)*cut,side*(.09+.24*cut),-side*((air?.13:.53)-(lead?.66:.3)*cut));
        rig[arm+1].rotation.set(-.17-Math.max(0,-s)*.61-cut*(lead?.34:.45),0,-side*.07);
        rig[arm+2].rotation.set((air?.26:.77)-cut*.46,side*(air?.26:.08),side*(lead?.36:-.16)*cut);
        rig[leg].rotation.set(s*(air?.26:.60)-(air?(lead?.49:.18):0),side*.03,side*.027);
        rig[leg+1].rotation.x=.035+Math.max(0,-s)*.78+(air?(lead?.79:.52):0);
        rig[leg+2].rotation.x=air?.2:-.2*Math.max(0,-s);
      }
      if(key==='levi'){
        flight+=(Number(air)-flight)*(1-Math.exp(-11*dt));
        const thrust=flight*Number(!!m.boost), hook=flight*Number(!!m.hooked);
        body.rotation.x=.095*pace*(1-flight)+flight*.32+thrust*.32;
        rig[2].rotation.x=-body.rotation.x*.7-.025;
        rig[1].rotation.y+=.35*cut;
        rig[3].rotation.x-=.36*hook;
        rig[6].rotation.x-=.27*thrust;
        rig[8].rotation.y-=.22*flight+.22*cut;
        rig[15].rotation.set(.08+.10*pace+flight*.44+thrust*.33+.035*Math.sin(t*9)*(pace+flight),0,.035*Math.sin(t*6)*flight);
      }
    }
    animate(0,0);return {group,height:p.height,animate};
  }
  const credits=[
    {title:'미카사 · Mikasa – Anime-',author:'juanmanyazpr',url:'https://sketchfab.com/3d-models/mikasa-anime-42cb2f542200479481e2817a09d09d37',
      license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',changes:'공개 원본의 미카사 전신과 군복을 분리하고 색상, 얼굴의 세부 표현과 전투 골격을 적용했습니다. 리바이·아르민·장의 얼굴형과 체형에도 이 메시를 맞췄습니다.'},
    {title:'아르민·장 헤어, 조사병단 장비와 망토',author:'Attack on Titan Tribute Game 2 Team',url:'https://github.com/AoTTG-2/Aottg2-Unity4/tree/main/AssetBundle/Assets/MainAssets/Characters/Human',
      license:'MIT',licenseUrl:'https://github.com/AoTTG-2/Aottg2-Unity4/blob/main/LICENSE',changes:'아르민과 장의 캐릭터별 머리·남성 군복·망토와 쌍검·입체기동장치를 전신 비율에 맞춰 조정했습니다. 머리카락을 덧조형하고 손잡이는 손목 골격에 연결했습니다.'}
  ];
  return {create,credits};
})();
