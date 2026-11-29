/* Compressed map of the Walls and southern expedition route. Dimensions in metres. */
function buildFrontier(T,scene,world,lights){
  const root=new T.Group();root.name='Paradis expedition';scene.add(root);
  const centerZ=-588,TAU=2*Math.PI,clamp=T.MathUtils.clamp;
  const bounds={minX:-900,maxX:900,minZ:-1380,maxZ:825};
  const walls=[['마리아',492],['로제',325],['시나',170]].map(([name,radius])=>({name,x:0,z:centerZ,radius,height:50}));
  const locations={attack:[10,210],colossal:[-104,689],armored:[585,-90],female:[-743,-900],beast:[-550,-302],jaw:[421,-1195],cart:[645,-532],warhammer:[-204,-1240],founding:[78,-641]};
  for(const [id,[x,z]] of Object.entries(locations))locations[id]={x,y:0,z};
  locations.armor=locations.armored;locations.warHammer=locations.warhammer;
  const namedSites=[
    ['shiganshina','시간시나 구',0,52,22.05],['southwatch','벽 밖 남부 전초지',-34,187],['rally','남부 원정 집결지',100,420],
    ['maria','마리아 남문',0,-123],['eastfarm','동부 풍차 마을',155,-263],['rose','로제 남문',0,-285],
    ['forest','거대나무 숲',-260,-535],['sina','시나 남문',0,-440],['mitras','미트라스 왕도',18,-594],
    ['quarry','북부 채석장',-192,-808],['west','서부 성외 목장',-545,-261],['east','동부 마차역',538,-496],
    ['north','북동부 망루',354,-813],['harbor','남쪽 바다 · 조사선 부두',-48,743],
    ['abbey','서부 숲 · 수도원 폐허',-714,-854],['pass','북부 고개 · 봉화대',-159,-1191],
    ['stockade','동부 평원 · 마차 요새',606,-143]
  ].map(([id,name,x,z,y=.05])=>({id,name,x,z,travel:{x,y,z}}));
  const blocks=world.blocks,anchors=world.anchors,wallSegments=[],wallAnchors=[];
  const cube=new T.BoxGeometry(1,1,1),cone=new T.ConeGeometry(1,1,6),pine=new T.ConeGeometry(1,1,8);
  const cylinder=new T.CylinderGeometry(1,1,1,9),leaf=new T.IcosahedronGeometry(1,0);
  const batches=new Map(),pose=new T.Object3D(),color=new T.Color();
  let seed=83947;function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function pick(a){return a[Math.floor(rng()*a.length)];}
  function add(geo,x,y,z,w,h,d,tint,yaw=0,roll=0,bank=0){
    if(!batches.has(geo))batches.set(geo,[]);
    pose.position.set(x,y,z);pose.rotation.set(bank,yaw,roll,'YXZ');pose.scale.set(w,h,d);pose.updateMatrix();
    batches.get(geo).push([pose.matrix.clone(),tint]);
  }
  function block(x,z,w,d,h){
    blocks.push({x,z,halfX:w/2,halfZ:d/2,top:h,roofRise:0});
    for(const s of [-1,1])anchors.push({x:x+s*w*.43,y:h,z});
  }
  function box(x,y,z,w,h,d,tint,yaw=0,roll=0,bank=0){add(cube,x,y,z,w,h,d,tint,yaw,roll,bank);}
  const masonryPts=[],masonryUV=[],masonryColors=[];
  function quad(a,b,c,d,u,v,tint){
    const rgb=color.setHex(tint).convertSRGBToLinear();
    for(const point of [a,b,d,b,c,d]){masonryPts.push(...point);masonryColors.push(rgb.r,rgb.g,rgb.b);}
    masonryUV.push(0,0,u,0,0,v,u,0,u,v,0,v);
  }
  function wallBox(a,b,name,height=50,bottom=0,thick=8,trim=true){
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);if(length<.05)return;
    const tx=dx/length,tz=dz/length,nx=-tz,nz=tx,x=(a.x+b.x)/2,z=(a.z+b.z)/2,yaw=Math.atan2(-tz,tx);
    const s={a,b,x,z,length,tx,tz,nx,nz,halfDepth:thick*.5,height,bottom,name};wallSegments.push(s);
    for(const side of [1,-1]){
      const offX=side*nx*thick*.5,offZ=side*nz*thick*.5;
      const p=[a.x+offX,bottom,a.z+offZ],q=[b.x+offX,bottom,b.z+offZ],r=[q[0],height,q[2]],t=[p[0],height,p[2]];
      quad(p,q,r,t,length/18,(height-bottom)/12,pick([0xccc4b2,0xc5bfaf,0xc8c1b1,0xcac3b1]));
      if(trim){
        for(const h of [height*.66,height-.8])if(h>bottom)box(x+offX,h,z+offZ,length+.27,.38,.4,0xb4ab99,yaw);
        const count=Math.ceil(length/13);
        for(let j=0;j<count;j++){const f=(j+.5)/count,px=a.x+dx*f+offX,pz=a.z+dz*f+offZ;
          box(px,height+.48,pz,2.5,.95,.85,0xc0b8a5,yaw);
          if(j%2===0&&bottom===0)box(px,height*.43,pz,1.7,height*.86,1.25,0xb4aa96,yaw);
          wallAnchors.push({x:px,y:height+.25,z:pz});
        }
      }
    }
    box(x,height-.24,z,length+.18,.62,thick+.4,0xc6bdac,yaw);
    if(bottom>0)box(x,bottom,z,length,.25,thick,0x817c70,yaw);
  }
  function gate(x,z,tx,tz,name){
    const yaw=Math.atan2(-tz,tx),nx=-tz,nz=tx,half=10.2;
    const at=d=>({x:x+tx*d,z:z+tz*d});
    wallBox(at(-half),at(half),name+' 성문',50,23,9,false);
    for(const side of [-1,1]){
      const p=at(side*(half+2.7));
      wallBox(at(side*half),at(side*(half+5.4)),name+' 문루',51.7,0,12.3,false);
      for(const h of [7,28,47,51.5])box(p.x,h,p.z,6.1,.74,13,0xd2c7b3,yaw);
      for(const d of [-4,0,4])for(const w of [-2.2,2.2])box(p.x+tx*w+nx*d,52.6,p.z+tz*w+nz*d,1.2,1.9,1.5,0xcac1ae,yaw);
    }
    for(let i=0;i<17;i++){const a=(i+.5)*Math.PI/17,d=half*Math.cos(a),y=13.1+10*Math.sin(a);
      for(const side of [-1,1])box(x+tx*d+nx*side*4.55,y,z+tz*d+nz*side*4.55,2.18,1.8,.86,0xdfd4be,yaw,a-Math.PI/2);}
    for(const side of [-1,1]){
      box(x+nx*side*4.7,36,z+nz*side*4.7,8,8.4,.3,0x6e776e,yaw);
      box(x+nx*side*4.92,36,z+nz*side*4.92,1.65,4.6,.14,0xc3bf9b,yaw,.42);
    }
  }
  for(const w of walls)for(let q=0;q<4;q++){
    const axis=q*Math.PI/2,gap=Math.asin(10.2/w.radius),start=axis+gap,end=axis+Math.PI/2-gap;
    const count=Math.ceil((end-start)*w.radius/26);
    const at=a=>({x:w.x+Math.sin(a)*w.radius,z:w.z+Math.cos(a)*w.radius});
    for(let i=0;i<count;i++)wallBox(at(start+(end-start)*i/count),at(start+(end-start)*(i+1)/count),w.name);
    const g=at(axis);gate(g.x,g.z,Math.cos(axis),-Math.sin(axis),w.name);
  }
  const joinZ=centerZ+Math.sqrt(492*492-112*112);
  const external=a=>({x:112*Math.sin(a),z:joinZ+(115-joinZ)*Math.cos(a)});
  const gap=Math.asin(10.2/112);
  for(const s of [-1,1])for(let i=0;i<17;i++){const a=gap+(Math.PI/2-gap)*i/17,b=gap+(Math.PI/2-gap)*(i+1)/17;
    wallBox(external(s*a),external(s*b),'시간시나 돌출구');}
  gate(0,115,1,0,'시간시나');
  const buckets=new Map(), cell=55;
  const keyFor=(i,j)=>i+','+j;
  for(const s of wallSegments){
    const m=s.halfDepth+2,x0=Math.floor((Math.min(s.a.x,s.b.x)-m)/cell),x1=Math.floor((Math.max(s.a.x,s.b.x)+m)/cell);
    const z0=Math.floor((Math.min(s.a.z,s.b.z)-m)/cell),z1=Math.floor((Math.max(s.a.z,s.b.z)+m)/cell);
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){const key=keyFor(i,j);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(s);}
  }
  const near=(x,z)=>buckets.get(keyFor(Math.floor(x/cell),Math.floor(z/cell)))||[];
  function wallHeightAt(x,z){
    let h=0;for(const s of near(x,z)){const dx=x-s.x,dz=z-s.z;
      if(Math.abs(dx*s.tx+dz*s.tz)<=s.length*.5+.15 && Math.abs(dx*s.nx+dz*s.nz)<=s.halfDepth+.15)h=Math.max(h,s.height);
    }return h;
  }
  function cameraBlocked(p){
    return near(p.x,p.z).some(s=>{const dx=p.x-s.x,dz=p.z-s.z;return p.y>s.bottom-.18&&p.y<s.height+.18&&
      Math.abs(dx*s.tx+dz*s.tz)<s.length*.5+.18&&Math.abs(dx*s.nx+dz*s.nz)<s.halfDepth+.18;});
  }
  function resolveWallCollision(p,previous,vel){
    let grounded=false;
    for(const s of near(p.x,p.z)){
      const dx=p.x-s.x,dz=p.z-s.z,t=dx*s.tx+dz*s.tz,n=dx*s.nx+dz*s.nz;
      const reach=s.length*.5+.25,width=s.halfDepth+.33;
      if(Math.abs(t)>reach||Math.abs(n)>width||p.y>s.height+.20||p.y+1.55<s.bottom)continue;
      if(previous.y>=s.height-.32 && vel.y<=1.4){p.y=s.height+.04;vel.y=Math.max(0,vel.y);grounded=true;continue;}
      if(s.bottom>0 && previous.y+1.55<=s.bottom+.15 && vel.y>0){p.y=s.bottom-1.57;vel.y=0;continue;}
      const previousN=(previous.x-s.x)*s.nx+(previous.z-s.z)*s.nz;
      const tangential=reach-Math.abs(t)<width-Math.abs(n);
      const normalX=tangential?s.tx:s.nx,normalZ=tangential?s.tz:s.nz;
      const dist=tangential?t:n,side=Math.sign(tangential?t:previousN)||Math.sign(dist)||1;
      const separation=side*(tangential?reach:width)-dist;
      p.x+=normalX*separation;p.z+=normalZ*separation;
      const vn=vel.x*normalX+vel.z*normalZ;
      if(vn*side<0){vel.x-=vn*normalX;vel.z-=vn*normalZ;}
    }return grounded;
  }
  function raycastWalls(ray,out){
    let nearest=Infinity;
    for(const s of wallSegments){
      const dx=ray.origin.x-s.x,dz=ray.origin.z-s.z;
      if(Math.abs(dx)>175||Math.abs(dz)>175)continue;
      const ox=dx*s.tx+dz*s.tz, oz=dx*s.nx+dz*s.nz;
      const vx=ray.direction.x*s.tx+ray.direction.z*s.tz,vz=ray.direction.x*s.nx+ray.direction.z*s.nz;
      let low=0,high=Math.min(nearest,170),ok=true;
      for(const [x,v,m,M] of [[ox,vx,-s.length*.5,s.length*.5],[ray.origin.y,ray.direction.y,s.bottom,s.height],[oz,vz,-s.halfDepth,s.halfDepth]]){
        if(Math.abs(v)<1e-8){if(x<m||x>M){ok=false;break;}}
        else {const t1=(m-x)/v,t2=(M-x)/v;low=Math.max(low,Math.min(t1,t2));high=Math.min(high,Math.max(t1,t2));if(high<low){ok=false;break;}}
      }if(ok&&low>.03&&low<nearest)nearest=low;
    }
    if(!Number.isFinite(nearest))return false;ray.at(nearest,out);return true;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(masonryPts,3));geo.setAttribute('color',new T.Float32BufferAttribute(masonryColors,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(masonryUV,2));geo.computeVertexNormals();
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  if(typeof document!=='undefined'){
    const tile=document.createElement('canvas');tile.width=512;tile.height=256;
    const c=tile.getContext('2d');c.fillStyle='#a19d90';c.fillRect(0,0,512,256);
    for(let row=0;row<8;row++)for(let col=-1;col<9;col++){
      const x=col*64+(row%2)*32,y=row*32,tone=216+Math.floor(rng()*22);
      c.fillStyle='rgb('+tone+','+(tone-3)+','+(tone-9)+')';c.fillRect(x+1,y+1,62,30);
      c.fillStyle='#f2eee6';c.fillRect(x+2,y+2,60,1);
      for(let i=0;i<37;i++){c.fillStyle=rng()>.4?'#69655a19':'#ffffff30';c.fillRect(x+2+rng()*59,y+3+rng()*26,2+rng()*8,1+rng()*2);}
    }
    const texture=new T.CanvasTexture(tile);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.encoding=T.sRGBEncoding;texture.anisotropy=4;material.map=texture;
  }
  const wallMesh=new T.Mesh(geo,material);wallMesh.receiveShadow=true;wallMesh.castShadow=true;root.add(wallMesh);
  const ground=new T.Mesh(new T.PlaneGeometry(2900,3050),new T.MeshLambertMaterial({color:new T.Color(0x839256).convertSRGBToLinear()}));
  ground.rotation.x=-Math.PI/2;ground.position.set(0,-.095,-350);ground.receiveShadow=true;root.add(ground);
  const paths=[];
  function road(x1,z1,x2,z2,w=9){
    paths.push([x1,z1,x2,z2,w]);const dx=x2-x1,dz=z2-z1,length=Math.hypot(dx,dz),yaw=Math.atan2(-dz,dx);
    box((x1+x2)/2,-.038,(z1+z2)/2,length,.07,w,0xac9979,yaw);
    for(const side of [-1,1])box((x1+x2)/2+side*dz/length*w*.23,.008,(z1+z2)/2-side*dx/length*w*.23,length,.025,.28,0x948367,yaw);
  }
  road(0,-1335,0,-90,10);road(0,92,0,480,10);road(-795,centerZ,785,centerZ,9);
  road(0,480,-48,743);road(-48,743,-48,807,7);
  road(-540,centerZ,-714,-854);road(-714,-854,-415,-1180,5);road(-415,-1180,-159,-1191,6);
  road(0,-1180,-159,-1191);road(0,-1180,409,-1221,6);road(409,-1221,546,-986,5);
  road(538,-496,606,-143);road(606,-143,204,160,6);road(204,160,0,270,6);
  for(const [x,z,px,pz] of [[100,420,0,330],[-34,187,0,160],[-260,-535,-260,centerZ],[155,-263,0,-204],[354,-813,330,centerZ],
    [-192,-808,-192,centerZ],[538,-496,538,centerZ],[-545,-261,-540,centerZ],[18,-594,0,-614]])road(px,pz,x,z,6.5);
  function distanceToRoad(x,z){
    let d=Infinity;for(const [x0,z0,x1,z1,w] of paths){const a=x1-x0,b=z1-z0,f=clamp(((x-x0)*a+(z-z0)*b)/(a*a+b*b),0,1);
      d=Math.min(d,Math.hypot(x-x0-a*f,z-z0-b*f)-w*.5);}return d;
  }
  function openSpace(x,z,r=4){
    return Math.abs(x)<875 && z>bounds.minZ+24 && z<bounds.maxZ-20 && !(Math.abs(x)<108&&z>-101&&z<108) &&
      wallHeightAt(x,z)===0 && walls.every(w=>Math.abs(Math.hypot(x,z-centerZ)-w.radius)>r+6) &&
      !(z>joinZ && Math.abs(Math.hypot(x/112,(z-joinZ)/(115-joinZ))-1)*112<r+5) &&
      namedSites.every(s=>Math.hypot(x-s.x,z-s.z)>r+4)&&Object.values(locations).every(p=>Math.hypot(x-p.x,z-p.z)>r+7) &&
      blocks.every(b=>Math.abs(x-b.x)>b.halfX+r||Math.abs(z-b.z)>b.halfZ+r);
  }
  function cottage(x,z,w,d,h,stone=false){
    block(x,z,w,d,h+2);box(x,h/2,z,w,h,d,stone?0xa9a38f:pick([0xd8ccb0,0xc4b794,0xe2cfab]));
    for(const edge of [-1,1]){
      box(x+edge*(w*.5-.17),h/2,z,.36,h,d+.13,0x625647);
      box(x,h*.53,z+edge*(d*.5),w+.1,.25,.18,0x75644e);
      for(let k=1;k<4;k++)box(x-w/2+k*w/4,h*.64,z+edge*(d*.5+.10),.82,1.3,.14,0x505e5a);
      box(x,h+1,z+edge*d*.26,w+.85,.36,Math.hypot(d*.5,2)+.55,pick([0x88594b,0x926454]),0,0,edge*Math.atan2(2,d*.5));
    }
    box(x+w*.23,h+2.2,z+d*.16,.8,2.15,.75,0x8b7463);
  }
  function watchtower(x,z){
    if(!openSpace(x,z,4))return;
    block(x,z,6,6,22.3);
    for(const sx of [-2.4,2.4])for(const sz of [-2.4,2.4])box(x+sx,11,z+sz,.56,22,.56,0x65523d);
    for(const y of [4,10,16,22]){
      box(x,y,z,6.3,.45,6.3,0x786148);
      for(const edge of [-1,1])box(x,y-2.5,z+edge*2.4,.37,7,.35,0x685841,0,edge*.71);
    }
    add(cone,x,24.4,z,4.8,4.1,4.8,0x69493b,Math.PI*.25);
    box(x,26.6,z,.14,4.4,.14,0x4f493f);box(x+1.05,27.4,z,2.25,1.34,.1,0x4e6b5c);
  }
  for(const site of namedSites){
    if(site.id==='shiganshina')continue;
    const city=site.id==='mitras',settlement=city?24:site.id==='eastfarm'?14:7;
    const scatter=city?73:38;
    for(let i=0;i<settlement*5;i++){
      if(i>0&&i%5!==0)continue;
      const x=site.x+(rng()-.5)*scatter*2,z=site.z+(rng()-.5)*scatter*2;
      if(openSpace(x,z,7)&&distanceToRoad(x,z)>4)cottage(x,z,5+rng()*4,5+rng()*4,city?8+rng()*6:4+rng()*3,city);
    }
    watchtower(site.x+12,site.z-18);
  }
  // A palace, working mill and expedition camp make the districts identifiable at a distance.
  function keep(x,z){
    block(x,z,16,13,28);box(x,14,z,16,28,13,0xc8c2b0);
    for(const sx of [-8,8])for(const sz of [-6,6]){
      add(cylinder,x+sx,17,z+sz,3.1,34,3.1,0xb4b1a2);add(cone,x+sx,38,z+sz,4.0,8,4.0,0x606a68);
    }
    add(cone,x,34,z,12,13,10,0x6c7770);box(x,44,z,.2,9,.2,0x595748);box(x+1.6,46,z,3.4,1.7,.12,0x8a5c45);
  }
  keep(-33,-637);
  // Beyond Maria each new camp has a landmark large enough to navigate by and grapple onto.
  const exteriorRegions=namedSites.filter(s=>['harbor','abbey','pass','stockade'].includes(s.id));
  function stonework(x,z,w,d,h,color=0x999382){
    block(x,z,w,d,h);box(x,h/2,z,w,h,d,color);
    box(x,h-.38,z,w+.48,.76,d+.48,0xb0a993);
  }
  // West cloister: open aisles and broken arches.
  for(const x of [-772,-749]){
    for(let i=0;i<5;i++){
      const z=-883+i*10,h=(i===4&&x===-749)?5:13;
      stonework(x,z,3.1,3.1,h);
      if(i<3){box(x,h+.8,z+5,2,2,9,0xb1a893);anchors.push({x,y:h+1.8,z:z+5});}
    }
  }
  stonework(-777,-885,7,7,25);stonework(-745,-885,5,5,16);
  // North pass: terraced stone pillars leave a clear route through the cut.
  for(let i=0;i<13;i++){
    const x=-280+i*22,z=-1276-Math.sin(i*.65)*12,h=9+Math.round(14*Math.abs(Math.cos(i*.48)));
    stonework(x,z,18,13,h,0x897f70);
    if(i%3===0)stonework(x,z-14,16,14,h+8,0x77776d);
  }
  for(const [x,z] of [[-192,-1180],[-85,-1221],[-12,-1197],[302,-1215],[427,-1230]])watchtower(x,z);
  // The east stockade is split for riders and the armoured titan to enter.
  for(const x of [646,704])for(let i=0;i<8;i++)stonework(x,-200+i*8,2.5,6.9,6,0x80725c);
  for(const x of [646,704])for(const z of [-199,-141])watchtower(x+7,z+6);
  for(const x of [653,689]){cottage(x,-183,8,11,6);cottage(x,-161,7,8,5);}
  // Shallow sand extends to the waterline, with a raised, traversable pier and a moored survey ship.
  box(0,-.057,815,2300,.05,155,0xcab786);
  box(0,-.016,1083,2480,.026,495,0x628d98);
  for(let i=0;i<65;i++)box((i%13-6)*128+Math.sin(i*7)*32,.016,839+Math.floor(i/13)*32+3*Math.cos(i),40+8*(i%5),.03,1.2,0xabc7bf);
  for(let i=0;i<22;i++)box(-48,.11,762+i*2.5,11,.26,2.36,0x827055);
  for(const x of [-54,-42])for(let i=0;i<6;i++){const z=763+i*10;add(cylinder,x,1.2,z,.46,2.4,.46,0x665643);anchors.push({x,y:2.4,z});}
  block(-28,794,9,27,3.3);add(leaf,-28,1.7,794,6.3,2.9,18,0x5b5247);
  box(-28,3.1,794,8.5,.4,26,0x9a8060);box(-28,4.5,786,6.5,3.2,6.2,0x8d7761);
  block(-28,797,1.2,1.2,24);add(cylinder,-28,12,797,.59,24,.59,0x77624a);
  box(-28,16,797,13,.45,.45,0x715c43);box(-28,12.2,797,11,6.8,.22,0xd3c3a0);
  for(const [x,z] of [[-80,665],[17,735],[-86,776],[246,-1227],[565,-225],[-637,-756]])watchtower(x,z);
  const millX=170,millZ=-238;
  block(millX,millZ,8,8,17);
  add(cylinder,millX,8,millZ,4.3,16,4.3,0xc6b89a);add(cone,millX,18,millZ,5.2,5,5.2,0x76543e);
  const millWheel=new T.Group();millWheel.position.set(millX,13,millZ+4.65);
  const millCloth=new T.MeshLambertMaterial({color:0xdabf85}),millWood=new T.MeshLambertMaterial({color:0x69503d});
  for(let i=0;i<4;i++){const arm=new T.Group();arm.rotation.z=i*Math.PI/2;
    const beam=new T.Mesh(cube,millWood);beam.scale.set(.28,8,.26);beam.position.y=4;arm.add(beam);
    const sail=new T.Mesh(cube,millCloth);sail.scale.set(1.63,4.9,.08);sail.position.set(.92,5.2,0);arm.add(sail);millWheel.add(arm);}
  root.add(millWheel);
  for(let i=0;i<16;i++){const x=100+(i%4)*5-12,z=420+Math.floor(i/4)*6+10;add(cone,x,2,z,2.45,4,3,0x9a8e65,Math.PI/2);}
  for(const [x,z] of [[-18,159],[24,270],[11,330],[-29,398],[11,-177],[-13,-375],[20,-753],[-25,-960],[18,-1121]])watchtower(x,z);
  // Canopies form varied groves; giant pines provide physical equipment anchor points.
  for(const [cx,cz,spread,count,tall] of [[-245,-510,92,100,1],[268,-655,102,74,0],[-130,236,94,98,0],[143,258,84,87,0],
    [-520,-387,119,90,0],[550,-682,116,100,0],[105,-1038,130,100,0],[-338,-918,74,60,0],
    [-723,-896,108,83,1],[406,-1180,81,60,0],[-170,605,107,58,0],[628,-210,93,48,0]]){
    for(let i=0;i<count;i++){const angle=rng()*TAU,r=spread*Math.sqrt(rng()),x=cx+Math.cos(angle)*r,z=cz+Math.sin(angle)*r;
      if(!openSpace(x,z,2.7)||distanceToRoad(x,z)<3)continue;
      const h=tall?28+rng()*18:9+rng()*12, trunkRadius=tall?1.65:.65;
      add(cylinder,x,h*.39,z,trunkRadius,h*.78,trunkRadius,0x695941);
      const foliage=pick([0x475e41,0x526746,0x566e47,0x62774b]);
      if((i%3)!==0){add(pine,x,h*.67,z,h*.22,h*.65,h*.22,foliage);add(pine,x,h*.86,z,h*.15,h*.45,h*.15,foliage);}
      else{add(leaf,x,h*.74,z,h*.22,h*.30,h*.23,foliage,rng()*6);}
      block(x,z,trunkRadius*1.6,trunkRadius*1.6,h*.78);
    }
  }
  for(let i=0;i<50;i++){const x=(rng()-.5)*1490,z=-1230+rng()*1740;if(!openSpace(x,z,12)||distanceToRoad(x,z)<13)continue;
    const w=18+rng()*26,h=15+rng()*26,tint=pick([0x9e9958,0xb6a463,0x839450,0xa6a05b]);
    box(x,-.068,z,w,.035,h,tint);
    for(let k=1;k<6;k++)box(x-w/2+k*w/6,-.033,z,.34,.022,h*.98,0x968d55);
  }
  for(let i=0;i<90;i++){
    const a=i*TAU/90,dist=1180+rng()*170,x=Math.cos(a)*dist,z=centerZ+Math.sin(a)*dist,h=70+rng()*150;
    if(x>bounds.minX-70&&x<bounds.maxX+70&&z>bounds.minZ-80&&z<bounds.maxZ+80)continue;
    add(cone,x,h*.32-36,z,85+rng()*57,h,80+rng()*75,pick([0x758179,0x829081,0x738270,0x91988a]),rng()*5);
  }
  const surface=new T.MeshLambertMaterial({color:0xffffff});
  for(const [shape,items] of batches){
    const m=new T.InstancedMesh(shape,surface,items.length);
    items.forEach(([matrix,hue],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color.setHex(hue).convertSRGBToLinear());});
    m.frustumCulled=false;m.receiveShadow=true;root.add(m);
  }
  const fogDay=new T.Color(0xc6b49a),fogNight=new T.Color(0x243247),lightDay=new T.Color(0xffdeaf),lightNight=new T.Color(0xbccfeb);
  function updateSky(daylight,time){
    const day=clamp(daylight,0,1);
    if(lights.sky.material.uniforms.sunAmount)lights.sky.material.uniforms.sunAmount.value=day;
    scene.fog.color.copy(fogNight).lerp(fogDay,day);scene.fog.density=.00135+(1-day)*.00054;
    scene.background.copy(scene.fog.color);
    lights.ambient.intensity=.57+day*.39;lights.ambient.color.copy(lightNight).lerp(lightDay,day);
    lights.key.intensity=.35+day*.75;lights.key.color.copy(lightNight).lerp(lightDay,day);
    lights.rim.intensity=.18+day*.28;millWheel.rotation.z=time*.28;
  }
  const buildingCells=new Map();
  for(const b of blocks){
    const xmin=Math.floor((b.x-b.halfX-1)/cell),xmax=Math.floor((b.x+b.halfX+1)/cell);
    const zmin=Math.floor((b.z-b.halfZ-1)/cell),zmax=Math.floor((b.z+b.halfZ+1)/cell);
    for(let x=xmin;x<=xmax;x++)for(let z=zmin;z<=zmax;z++){
      const k=keyFor(x,z);if(!buildingCells.has(k))buildingCells.set(k,[]);buildingCells.get(k).push(b);
    }
  }
  function blocksAt(x,z){return buildingCells.get(keyFor(Math.floor(x/cell),Math.floor(z/cell)))||[];}
  Object.assign(world,{bounds,locations,namedSites,exteriorRegions,walls,wallSegments,wallAnchors,wallHeightAt,blocksAt,
    cameraBlocked,raycastWalls,resolveWallCollision,updateSky,finale:{x:100,y:0,z:420}});
  updateSky(1,0);return world;
}
