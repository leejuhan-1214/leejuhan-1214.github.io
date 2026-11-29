/* Art for the expedition. Imported derivative meshes and full source attribution are
   in powers-data.js; original field models use shared geometry and joint-local batches. */
function createTitanArt(T){
  const heights={normal:11,abnormal:13,founding:15,attack:15,colossal:60,armored:15,female:14,beast:17,jaw:5.5,cart:5.5,warhammer:15,eren:65,wall:50};
  const ball=new T.SphereGeometry(1,12,10), box=new T.BoxGeometry(2,2,2);
  const spike=new T.ConeGeometry(1,2,6), wedge=new T.IcosahedronGeometry(1,0);
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:0});
  const palette=new Map(), shapes=new Map(), ghosts=new Map(), silhouettes=new Map();
  const tmp=new T.Object3D(), vec=new T.Vector3(), normal=new T.Vector3(), nm=new T.Matrix3();
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  function pigment(hex){if(!palette.has(hex))palette.set(hex,new T.Color(hex).convertSRGBToLinear());return palette.get(hex);}
  function build(){
    const root=new T.Group(), joints={}, batches=new Map();
    function joint(name,parent,x,y,z){const g=new T.Group();g.position.set(x,y,z);g.name=name;parent.add(g);joints[name]=g;return g;}
    function part(base,shape,color,x,y,z,a,b,c,rx=0,ry=0,rz=0){
      if(!batches.has(base))batches.set(base,{p:[],n:[],c:[],i:[]});
      const data=batches.get(base),start=data.p.length/3,tint=pigment(color);
      tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz);tmp.scale.set(a,b,c);tmp.updateMatrix();nm.getNormalMatrix(tmp.matrix);
      const p=shape.attributes.position,n=shape.attributes.normal;
      for(let i=0;i<p.count;i++){
        vec.fromBufferAttribute(p,i).applyMatrix4(tmp.matrix);normal.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();
        data.p.push(vec.x,vec.y,vec.z);data.n.push(normal.x,normal.y,normal.z);data.c.push(tint.r,tint.g,tint.b);
      }
      if(shape.index)for(let i=0;i<shape.index.count;i++)data.i.push(start+shape.index.getX(i));
      else for(let i=0;i<p.count;i++)data.i.push(start+i);
    }
    function finish(){
      for(const [parent,data] of batches){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(data.n,3));g.setAttribute('color',new T.Float32BufferAttribute(data.c,3));g.setIndex(data.i);g.computeBoundingSphere();const m=new T.Mesh(g,material);m.castShadow=true;m.receiveShadow=true;parent.add(m);}
      return root;
    }
    return {root,joints,joint,part,finish};
  }
  const palettes={
    founding:[0xbb8477,0xe2b2a3,0x242024],attack:[0xa76751,0xcf9874,0x2a211e],
    armored:[0x71372b,0xd8ab62,0xdfc68e],female:[0xa44b48,0xe3a39a,0xd9b76f],
    beast:[0x73513b,0xa28163,0x473327],warhammer:[0xd0c9b4,0xebe9d9,0xb9ae98],
    jaw:[0xb39377,0xdeceb0,0xd3ae68],cart:[0x926b5c,0xb7907f,0x42332e],
    wall:[0x994a3f,0xe7b89a,0xe4d4ab],colossal:[0x994a3f,0xe7b89a,0xe4d4ab],
    normal:[0xc0977e,0xe3b59b,0x56392f],abnormal:[0xb3846d,0xd4a28d,0x694636]
  };
  function humanoid(kind,variant){
    const b=build(),J=b.joint,P=b.part,root=b.root;
    const isArmor=kind==='armored',isWhite=kind==='warhammer',isWall=kind==='colossal'||kind==='wall',isBeast=kind==='beast',isFemale=kind==='female';
    const [skin,light,hair]=palettes[kind],dark=0x592f2c,tooth=0xe4d8bd;
    const hips=J('hips',root,0,.48,0),chest=J('chest',hips,0,.10,0),head=J('head',chest,0,.275,.012);
    const stout=kind==='normal'?[.91,1.1,.98,1.24][Math.abs(variant)%4]:isArmor?1.16:isFemale?.88:1;
    P(hips,ball,skin,0,-.012,0,.118*stout,.11,.087);
    P(hips,ball,skin,0,.075,0,.10*stout,.12,.081);
    P(chest,ball,skin,0,.11,0,.161*stout,.145,.087);
    if(kind==='normal'&&variant%3===1)P(hips,ball,light,0,.06,.036,.113,.122,.075);
    for(const s of [-1,1]){
      P(chest,ball,light,s*.066*stout,.145,.045,.083*stout,.063,.056,0,0,-s*.15);
      P(chest,ball,light,s*.061,.196,-.031,.086,.054,.055,.18,0,-s*.29);
      for(let i=0;i<3;i++)P(chest,ball,isWall?dark:light,s*.032,.07-i*.031,.071,.032,.023,.018);
      if(isArmor){for(let i=0;i<3;i++)P(chest,wedge,light,s*(.077+i*.02),.145-i*.035,.075,.077-i*.012,.049,.032,0,0,s*.18);}
      if(isWall||isFemale)for(let i=0;i<5;i++)P(chest,ball,isWall?0xe4bd95:0xce8175,s*(.105-i*.006),.11-i*.028,.049,.038,.007,.02,0,0,s*.4);
      const arm=J('arm'+s,chest,s*.165*stout,.162,0),elbow=J('elbow'+s,arm,s*.013,-.149,0);
      const len=isBeast?1.4:1;
      P(arm,ball,isArmor?light:skin,s*.008,-.019,0,.055,.064,.055);
      P(arm,ball,skin,s*.014,-.083,.003,.043,.092,.041,0,0,s*.08);
      P(elbow,ball,skin,0,-.065*len,.013,.037,.083*len,.038,-.13);
      P(elbow,ball,light,0,-.145*len,.025,.031,.043,.021);
      for(let j=0;j<4;j++)P(elbow,ball,skin,s*(j-1.5)*.011,-.178*len,.029,.006,.023,.008,.15);
      const leg=J('leg'+s,hips,s*.064,-.04,0),knee=J('knee'+s,leg,0,-.212,.006);
      P(leg,ball,skin,0,-.096,0,.060,.133,.06,.04);
      P(knee,ball,isArmor?light:skin,0,-.014,.02,.041,.043,.04);
      P(knee,ball,skin,0,-.101,-.009,.040,.108,.04,.035);
      P(knee,ball,light,0,-.191,.021,.037,.035,.059);
      if(isArmor){P(arm,wedge,light,s*.024,-.032,.009,.073,.074,.065);P(elbow,wedge,light,0,-.067,.015,.048,.089,.048);P(leg,wedge,light,0,-.10,.046,.053,.108,.027);P(knee,wedge,light,0,-.095,.033,.031,.115,.022);}
      if(isWhite){P(arm,ball,light,0,-.09,.034,.016,.075,.011);P(leg,ball,light,0,-.083,.047,.017,.10,.014);}
      if(isBeast){P(arm,ball,hair,0,-.055,0,.068,.12,.065);P(chest,ball,hair,s*.11,.14,-.025,.098,.114,.07);}
    }
    P(head,ball,skin,0,.053,.001,.069,.09,.06);P(head,ball,light,0,.016,.027,.053,.050,.043);
    P(head,ball,skin,0,.052,.064,.013,.024,.017,.12);
    P(head,ball,dark,0,.006,.062,.037,.012,.006);
    for(let j=-3;j<=3;j++)P(head,box,tooth,j*.008,.010,.068,.0036,.0049,.0028);
    for(const s of [-1,1]){
      P(head,ball,kind==='founding'?0xe9c9fe:0xe8e1bd,s*.027,.064,.052,.017,.008,.008);
      P(head,ball,kind==='founding'?0x7f40aa:0x3f493b,s*.026,.064,.059,.005,.006,.003);
      P(head,ball,isArmor?light:isWall?skin:hair,s*.030,.079,.054,.028,.007,.009,0,0,s*.22);
      P(head,ball,skin,s*.065,.045,.003,.012,.021,.013);
      if(isWhite)for(let j=0;j<5;j++)P(head,ball,0x867e70,s*(.009+j*.009),.019+j*.005,.065-j*.004,.0025,.021,.002,0,0,-s*.22);
    }
    if(!isWall&&!isWhite){
      P(head,ball,hair,0,.092,-.01,.072,.059,.064);
      for(let j=0;j<9;j++){const a=j*2.39996,side=Math.sin(a),back=Math.cos(a);
        if(isArmor){P(head,spike,hair,.053*side,.136,.039*back,.017,.026,.016,-.35,0,-side*.3);}
        else{const length=kind==='founding'?.128:isFemale?.055:.038;P(head,wedge,hair,.061*side,.071-length*.15,.050*back,.019,length,.024,back*.18,0,side*.2);}
      }
    }else if(isWall){for(let i=0;i<3;i++)for(const s of [-1,1])P(head,ball,light,s*.04,.094-i*.033,.039,.009,.026,.011,0,0,-s*.4);}
    if(isWhite){const hand=b.joints.elbow1;P(hand,ball,light,0,-.159,.107,.014,.015,.255);P(hand,box,light,0,-.159,.343,.11,.064,.062);P(hand,wedge,0xa9a397,-.117,-.151,.343,.069,.041,.057);}
    if(kind==='founding'){for(const s of [-1,1])P(chest,wedge,hair,s*.083,.151,-.082,.055,.157,.028);}
    return b.finish();
  }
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
  const derived=new Map();
  function powerGeometry(kind){
    if(imports[kind])return imports[kind];
    if(!['armored','warhammer','founding','female'].includes(kind)||!imports.attack)return null;
    if(derived.has(kind))return derived.get(kind);
    const g=imports.attack.clone(),p=g.attributes.position,c=g.attributes.color;
    const colors={
      armored:[0x944c3c,0xd0aa80,0xc3ab79],female:[0xa4524d,0xcaa497,0xcaad76],
      warhammer:[0xccc9bc,0xdfd9c8,0xcac9bb],founding:[0xb3907a,0xcdac94,0x322b32]
    }[kind].map(pigment);
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),x=p.getX(i),z=p.getZ(i),hair=c.getX(i)<.059&&y>.825;
      const tone=hair?colors[2]:y>.85?colors[1]:colors[0];
      let shade=.98;
      if(kind==='female' && !hair && y<.83){
        const striations=Math.sin(y*163+x*66+.65*Math.sin(z*87));
        shade=.89+.13*Math.max(-.5,striations);
        p.setX(i,x*(1-.115*Math.max(0,1-Math.abs(y-.79)*7)));
      }
      if(kind==='armored'&&y<.85)p.setX(i,x*(1+.06*Math.max(0,1-Math.abs(y-.76)*5)));
      c.setXYZ(i,tone.r*shade,tone.g*shade,tone.b*shade);
    }
    g.computeVertexNormals();derived.set(kind,g);return g;
  }
  function gearUp(kind,j,skin){
    if(!['armored','warhammer','founding','female'].includes(kind))return;
    const b=build(),P=b.part,parts=[],anchor=()=>{
      const group=new T.Group();b.root.add(group);return group;
    };
    const skull=anchor(),chest=anchor();parts.push([skull,j.head],[chest,j.spine]);
    const ivory=0xcfc0a4,plate=0xc49e70,thick=0xb18a62,white=0xd6d5cc;
    if(kind==='armored'){
      for(const s of [-1,1]){
        P(chest,wedge,plate,s*.062,.267,.065,.074,.057,.022,0,0,s*.10);
        for(let k=0;k<4;k++)P(chest,wedge,k%2?thick:plate,s*.043,.201-k*.038,.058,.046,.028,.021,0,0,s*.18);
        P(skull,wedge,ivory,s*.038,.051,.040,.027,.018,.012,0,0,s*.29);
        P(skull,wedge,plate,s*.035,.015,.033,.018,.029,.017,0,0,-s*.24);
        const arm=anchor(),fore=anchor(),thigh=anchor(),shin=anchor();
        parts.push([arm,j['arm'+s]],[fore,j['elbow'+s]],[thigh,j['leg'+s]],[shin,j['knee'+s]]);
        P(arm,wedge,plate,s*.024,.001,.005,.069,.059,.060);
        P(arm,wedge,thick,s*.105,-.002,.005,.067,.040,.040);
        P(fore,wedge,plate,s*.083,-.008,.018,.088,.040,.035);
        P(thigh,wedge,plate,0,-.102,.035,.055,.096,.024);
        P(shin,wedge,ivory,0,-.017,.033,.039,.044,.023);P(shin,wedge,thick,0,-.113,.027,.032,.087,.020);
      }
      for(let k=0;k<11;k++){const a=k*2.39996;P(skull,spike,ivory,Math.sin(a)*.042,.102,.015+Math.cos(a)*.046,.015,.029,.015,-.38,0,-.2*Math.sin(a));}
    }else if(kind==='warhammer'){
      P(skull,ball,white,0,.066,.002,.054,.068,.059);
      for(const s of [-1,1]){
        P(skull,ball,0x594f4c,s*.022,.067,.055,.018,.006,.004,0,0,s*.13);
        for(let k=0;k<4;k++)P(skull,ball,0x807972,s*(.006+k*.008),.028+k*.003,.051-k*.002,.0019,.014,.002,0,0,-s*.32);
        for(let k=0;k<3;k++)P(chest,ball,0xe2dfd1,s*(.055+k*.017),.255-k*.031,.064,.043,.004,.012,0,0,s*.22);
      }
      const hammer=anchor();parts.push([hammer,j.elbow1]);
      P(hammer,ball,white,.15,0,.113,.012,.011,.296,-.26);
      P(hammer,box,0xe2e0d5,.15,.062,.390,.094,.061,.057,-.26);
      P(hammer,wedge,0xbdbaae,.046,.062,.390,.059,.042,.05);
    }else if(kind==='founding'){
      for(let i=0;i<14;i++){const a=i*2.39996;P(skull,wedge,0x31282e,Math.sin(a)*.054,.047,Math.cos(a)*.042-.014,.014,.080,.015,-.13,0,Math.sin(a)*.15);}
      for(const s of [-1,1])P(skull,ball,0xc48dcc,s*.019,.056,.05,.008,.004,.003);
    }else{
      for(const s of [-1,1]){
        P(chest,ball,0xc17469,s*.047,.249,.058,.054,.037,.028,0,0,-s*.20);
        P(skull,wedge,0xc9aa74,s*.045,.066,.021,.018,.048,.023,.16,0,s*.29);
      }
    }
    b.finish();for(const [g,joint] of parts)joint.add(g);
  }
  function importBody(kind){
    const g=powerGeometry(kind);if(!g)return null;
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
    gearUp(kind,joints,skin);
    const group=new T.Group();group.add(skin);
    return {group,joints};
  }
  function getTemplate(kind,variant){
    const key=kind+'-'+(kind==='normal'?variant%4:0);
    if(!shapes.has(key))shapes.set(key,(kind==='cart'||kind==='jaw'?crawler(kind):humanoid(kind,variant)));
    return shapes.get(key).clone(true);
  }
  // Marching formations can fill the valley. Distant models retain their outline
  // and distinct colours but cost one draw call instead of one per moving joint.
  function silhouette(key,model){
    if(!silhouettes.has(key)){
      model.updateMatrixWorld(true);
      const inverse=new T.Matrix4().copy(model.matrixWorld).invert(),relative=new T.Matrix4();
      const points=[],colors=[],counts=[],indices=[],cells=new Map();
      model.traverse(mesh=>{
        if(!mesh.isMesh)return;
        relative.multiplyMatrices(inverse,mesh.matrixWorld);
        const g=mesh.geometry,p=g.attributes.position,c=g.attributes.color,remap=new Int32Array(p.count);
        for(let i=0;i<p.count;i++){
          vec.fromBufferAttribute(p,i).applyMatrix4(relative);
          const r=c.getX(i),gr=c.getY(i),bl=c.getZ(i);
          const slot=Math.round(vec.x*48)+','+Math.round(vec.y*48)+','+Math.round(vec.z*48)+','+Math.round((r+gr+bl)*8);
          let j=cells.get(slot);
          if(j===undefined){j=counts.length;cells.set(slot,j);counts.push(0);points.push(0,0,0);colors.push(0,0,0);}
          remap[i]=j;counts[j]++;
          points[j*3]+=vec.x;points[j*3+1]+=vec.y;points[j*3+2]+=vec.z;
          colors[j*3]+=r;colors[j*3+1]+=gr;colors[j*3+2]+=bl;
        }
        for(let i=0;i<g.index.count;i+=3){const a=remap[g.index.getX(i)],b=remap[g.index.getX(i+1)],c=remap[g.index.getX(i+2)];if(a!==b&&b!==c&&a!==c)indices.push(a,b,c);}
      });
      for(let i=0;i<points.length;i++){const n=counts[Math.floor(i/3)];points[i]/=n;colors[i]/=n;}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();silhouettes.set(key,g);
    }
    return new T.Mesh(silhouettes.get(key),material);
  }
  const credits=[
    {title:'Eren Founding Titan',author:'self-study',url:'https://sketchfab.com/3d-models/eren-founding-titan-78ea8238926145bc8af89d82aca49e8a'},
    {title:'Attack on Titan',author:'pickacode17',url:'https://sketchfab.com/3d-models/attack-on-titan-ba6ae277fcbb4352af37947c56250ee8'},
    {title:'Beast Titan',author:'pickacode17',url:'https://sketchfab.com/3d-models/beast-titan-4b9628ca1c734709ba44c01ef6c983d9'}
  ].map(c=>({...c,license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',changes:'메시 경량화, 게임용 색상·골격 및 애니메이션 적용'}));
  const ready=Promise.resolve();
  let colossal=null;
  function make(kind,variant=0){
    kind=({armour:'armored',armourered:'armored',armor:'armored','war-hammer':'warhammer',ordinary:'normal',aberrant:'abnormal',founder:'founding'})[kind]||kind;
    const height=heights[kind]||heights.normal;
    if(kind==='colossal' && typeof globalThis.createColossal==='function' && T.GLTFLoader){
      if(!colossal)colossal=globalThis.createColossal(T);
      const view=colossal;return {group:view.group,height,napeLocal:view.weakPoint,ready:view.ready,animate(dt,t,m={}){view.animate(dt,t,{phase:t*1.5,stride:Math.min(1,(m.speed||0)/4),hunch:(m.attack||0)*.16});}};
    }
    const source=importBody(kind),model=source?source.group:getTemplate(palettes[kind]?kind:'normal',variant);
    const joints=source?source.joints:{};if(!source)model.traverse(o=>{if(o.name&&!o.isMesh)joints[o.name]=o;});
    const group=new T.Group();group.name=kind;group.add(model);
    const isCrawler=kind==='cart'||kind==='jaw',isEren=kind==='eren';
    const bounds=source?null:new T.Box3().setFromObject(model);
    const scale=source?height:height/Math.max(.1,bounds.max.y-bounds.min.y);
    model.scale.setScalar(scale);if(bounds)model.position.y=-bounds.min.y*scale;
    const napeLocal=(isEren?V(0,.559,1.095):isCrawler?V(0,.64,.44):V(0,source ? .865 : .852,-.055)).multiplyScalar(scale);
    napeLocal.y+=model.position.y;
    let phase=variant*1.236;
    function animate(dt,time,motion={}){
      const speed=Math.max(0,motion.speed||0),walk=Math.min(1,speed/Math.max(1,height*.21));
      const attack=Math.sin(Math.PI*T.MathUtils.clamp(motion.attack||0,0,1)),stagger=motion.stagger||0;
      phase+=dt*(.65+Math.min(7,speed*4/Math.max(1,height*.2)));
      if(isEren && source){
        for(let i=0;i<12;i++){const b=joints['rib'+i];b.rotation.x=.006*Math.sin(phase*.65+i*.37);b.rotation.z=.005*Math.sin(phase*.7+i*.78);b.position.y=.2+(.001+.002*walk)*Math.sin(phase+i*.46);}return;
      }
      const torso=joints.chest||joints.spine;
      if(torso){torso.rotation.x=(kind==='abnormal'?.31:0)+.05*walk+.22*stagger-.13*attack;torso.rotation.z=.033*Math.sin(phase)*walk;}
      if(joints.head)joints.head.rotation.y=.08*Math.sin(phase*.65+variant);
      for(const s of [-1,1]){
        const leg=joints['leg'+s],arm=joints['arm'+s],elbow=joints['elbow'+s],knee=joints['knee'+s];
        const a=s*Math.sin(phase)*walk;
        if(leg)leg.rotation.x=a*(isCrawler?.62:.48);
        if(knee)knee.rotation.x=Math.max(0,-a)*.43;
        if(arm){arm.rotation.z=source?-s*(kind==='beast'?1.12:1.27):s*.075;arm.rotation.x=-a*(isCrawler?.61:.46)-attack*(s===1?.92:.43);}
        if(elbow)elbow.rotation.x=-.13-Math.max(0,a)*.19-attack*.28;
      }
    }
    animate(0,0);
    if(!source){
      const far=silhouette(kind+'-'+(kind==='normal'?variant%4:0),model);
      far.position.copy(model.position);far.scale.copy(model.scale);
      const lod=new T.LOD();group.add(lod);lod.addLevel(model,0);lod.addLevel(far,Math.max(75,height*4.4));
    }
    return {group,height,napeLocal,animate,ready};
  }
  function makeFriend(name){
    const key=String(name).toLowerCase(),mikasa=key==='mikasa'||key==='미카사',armin=key==='armin'||key==='아르민';
    if(!ghosts.has(key)){
      const b=build(),P=b.part,J=b.joint,body=J('torso',b.root,0,.92,0);
      const face=0xdcb192,hair=mikasa?0x252326:armin?0xd6b069:0x755844,coat=0x816044,cloak=0x3b5142;
      P(body,ball,coat,0,.27,0,.208,.33,.121);P(body,box,0xd0bc9e,0,.23,.109,.08,.208,.015);
      P(body,box,0x493e38,0,.012,0,.177,.042,.119);P(body,wedge,cloak,0,.17,-.09,.302,.405,.102,-.15);
      const head=J('head',body,0,.59,.005);P(head,ball,face,0,.10,0,.12,.149,.107);
      P(head,ball,hair,0,.17,-.024,.13,.10,.11);
      for(let i=0;i<7;i++){const a=i*.94;P(head,wedge,hair,Math.sin(a)*.111,.122-.018*Math.cos(a),Math.cos(a)*.087,.042,mikasa?.114:.066,.044,-.14,0,.11*Math.cos(a));}
      for(const s of [-1,1]){
        P(head,ball,0x3d3633,s*.043,.114,.096,.025,.008,.006);
        const arm=J('arm'+s,body,s*.19,.419,0);P(arm,ball,coat,s*.009,-.14,0,.066,.188,.07);
        P(arm,ball,face,0,-.355,.023,.047,.105,.046);P(arm,box,0xb8c4c4,s*.029,-.53,.243,.023,.027,.33,.52,0,s*.15);
        const leg=J('leg'+s,body,s*.087,-.007,0);P(leg,ball,0xb3a99b,0,-.235,0,.087,.275,.093);
        P(leg,ball,0x494039,0,-.65,-.008,.072,.211,.075);P(leg,ball,0x403731,0,-.865,.05,.077,.068,.122);
        P(body,box,0x667172,s*.214,-.126,-.008,.073,.098,.175);P(body,box,0x394046,s*.216,-.12,.16,.056,.041,.025);
      }
      if(mikasa){P(body,ball,0x99433d,0,.536,.002,.148,.064,.131);P(body,wedge,0x9a3b35,.087,.37,-.131,.044,.195,.034,-.24);}
      ghosts.set(key,b.finish());
    }
    const group=ghosts.get(key).clone(true),j={};group.traverse(o=>{if(o.name)j[o.name]=o;});
    const height=armin?1.64:mikasa?1.71:1.79;
    group.scale.setScalar(height/1.78);
    return {group,height,animate(dt,t,m={}){
      const swing=Math.sin(t*8.5)*Math.min(1,(m.speed||0)/4);
      j.torso.rotation.x=m.airborne?.31:.04;for(const s of [-1,1]){j['arm'+s].rotation.x=-s*swing*.52-(m.attack||0)*1.3;j['leg'+s].rotation.x=s*swing*.59+(m.airborne?.32:0);}
    }};
  }
  function crawler(kind){
    const b=build(),P=b.part,J=b.joint,skin=palettes[kind][0],pale=palettes[kind][1],hair=palettes[kind][2];
    const jaw=kind==='jaw',hips=J('hips',b.root,0,.43,-.23),back=J('chest',hips,0,.12,.29),head=J('head',back,0,.04,.40);
    P(hips,ball,skin,0,.02,.07,.19,.19,.32);P(back,ball,skin,0,.025,.02,.21,.207,.349);
    P(head,ball,skin,0,.03,.08,.151,.171,.195);P(head,ball,jaw?0xe7d0a7:skin,0,-.045,.20,.139,.1,.142);
    P(head,ball,0x512a29,0,-.031,.292,.107,.034,.051);
    for(let i=-3;i<=3;i++)P(head,spike,0xf5e5bf,i*.025,-.029,.328-.033*Math.abs(i)/3,.012,.026,.012,Math.PI);
    for(const s of [-1,1]){
      P(head,ball,0xf1d7a5,s*.094,.081,.222,.041,.019,.02);
      P(head,ball,0x35402b,s*.097,.081,.237,.012,.015,.012);
      if(jaw){P(head,wedge,0xebe0ba,s*.124,.01,.186,.036,.081,.104);for(let j=0;j<5;j++)P(head,spike,hair,s*(.09+j*.012),.14-j*.018,.022-j*.035,.046,.12,.07,-.52,0,-s*.40);}
      else{P(head,ball,hair,s*.102,.107,-.013,.075,.12,.10);P(back,box,0x596158,s*.232,.114,-.02,.083,.15,.21);P(back,box,0x72786b,s*.232,.27,-.02,.085,.017,.213);}
      const arm=J('arm'+s,back,s*.164,-.008,.182),elbow=J('elbow'+s,arm,s*.05,-.191,.14);
      P(arm,ball,skin,s*.021,-.105,.065,.07,.151,.08,-.48);
      P(elbow,ball,pale,s*.016,-.14,-.012,.055,.173,.052,.07);
      P(elbow,ball,pale,s*.014,-.302,.024,.069,.038,.096);
      const leg=J('leg'+s,hips,s*.15,.015,-.077),knee=J('knee'+s,leg,s*.02,-.203,-.112);
      P(leg,ball,skin,s*.015,-.093,-.056,.095,.152,.111,.46);
      P(knee,ball,skin,0,-.12,.021,.049,.143,.055,-.23);P(knee,ball,pale,0,-.208,.058,.053,.034,.097);
    }
    if(!jaw){P(back,box,0x444e48,0,.23,-.012,.19,.10,.24);P(back,box,0x798274,0,.36,-.04,.125,.09,.15);P(back,ball,0x424a45,0,.37,.16,.03,.03,.243);}
    else P(back,ball,hair,0,.19,.17,.165,.14,.276);
    return b.finish();
  }
  return {make,makeFriend,credits,ready};
}
