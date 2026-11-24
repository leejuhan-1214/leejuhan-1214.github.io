// Shiganshina district. Dimensions are in metres; the north gate faces -Z.
function buildDistrict(THREE, scene) {
  const district = new THREE.Group();
  district.name = "Shiganshina District";
  scene.add(district);
  const blocks = [], anchors = [];
  const bounds = { minX: -96, maxX: 96, minZ: -101, maxZ: 87 };
  let seed = 724571;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function pick(array) { return array[Math.floor(random() * array.length)]; }

  scene.fog = new THREE.FogExp2(0xd0aa92, 0.0042);
  scene.background = new THREE.Color(0xe6b99c);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(510, 36, 22), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: [
      "varying vec3 vDirection;",
      "void main(){vDirection=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}"
    ].join("\n"),
    fragmentShader: [
      "varying vec3 vDirection;",
      "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }",
      "float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}",
      "float cloud(vec2 p){return .56*noise(p)+.27*noise(p*2.1)+.12*noise(p*4.3)+.05*noise(p*8.4);}",
      "void main(){vec3 d=normalize(vDirection); float h=clamp(d.y,0.,1.);",
      "vec3 c=mix(vec3(.96,.73,.55),vec3(.30,.44,.56),smoothstep(.02,.85,h));",
      "float sd=max(0.,dot(d,normalize(vec3(-.55,.34,-1.))));",
      "c+=vec3(.21,.13,.055)*pow(sd,12.);",
      "if(h>.015){vec2 cloudUV=d.xz/(h+.12)*vec2(1.25,3.3)+vec2(3.1,.7); float n=cloud(cloudUV);",
      "float mask=smoothstep(.54,.66,n)*smoothstep(.02,.16,h); c=mix(c,mix(vec3(.62,.58,.61),vec3(.98,.83,.68),smoothstep(.50,.72,n)),mask*.79);}",
      "c=mix(c,vec3(1.,.94,.78),smoothstep(.9991,.9995,sd)); gl_FragColor=vec4(c,1.);}"
    ].join("\n")
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  district.add(sky);
  const ambient = new THREE.HemisphereLight(0xffe6c8, 0x786b78, 0.95);
  const key = new THREE.DirectionalLight(0xffdfb1, 1.05);
  key.position.set(-65, 100, 60);
  key.castShadow=true;
  key.shadow.mapSize.set(1536,1536);
  Object.assign(key.shadow.camera,{left:-116,right:116,top:110,bottom:-110,near:1,far:330});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=.09;key.shadow.bias=-.0003;
  const rim = new THREE.DirectionalLight(0xffac79, 0.52);
  rim.position.set(48, 44, -100);
  district.add(ambient, key, rim);

  // Reuse one instance batch per shape, including the trim and roof tiles.
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 10);
  const cone = new THREE.ConeGeometry(1, 1, 4);
  const palette = new THREE.MeshLambertMaterial({color: 0xffffff});
  const batches = new Map();
  const transform = new THREE.Object3D();
  function put(shape, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
    let batch = batches.get(shape);
    if (!batch) { batch = []; batches.set(shape, batch); }
    transform.position.set(x,y,z);
    transform.scale.set(w,h,d);
    transform.rotation.set(rx,ry,rz);
    transform.updateMatrix();
    batch.push([transform.matrix.clone(), color]);
  }
  function box(x,y,z,w,h,d,color,rx=0,ry=0,rz=0) {
    put(cube,x,y,z,w,h,d,color,rx,ry,rz);
  }
  function bindBlock(x,z,w,d,top,roofRise=0) {
    blocks.push({x,z,halfX:w/2,halfZ:d/2,top,roofRise});
    for (const dx of [-w*.4,w*.4]) for (const dz of [-d*.4,d*.4]) {
      anchors.push({x:x+dx,y:top-.4,z:z+dz});
    }
  }
  const plaster = [0xe4cfad,0xdebf97,0xd5c7aa,0xe8cdaa,0xc9b99b,0xdcbf9f];
  const tile = [0x934f3d,0xa76149,0xaf6c50,0x814738,0x946050,0x76534b,0x8a5043];
  const timbers = [0x6b5446,0x604d42,0x725947,0x685446];
  const gablePoints=[], gableColors=[];
  function gable(x,y,z,d,rise,color,sign) {
    const points = [[x,y,z-d/2],[x,y,z+d/2],[x,y+rise,z]];
    if(sign>0) points.reverse();
    const tint = new THREE.Color(color).convertSRGBToLinear();
    for (const p of points) { gablePoints.push(...p); gableColors.push(tint.r,tint.g,tint.b); }
  }
  function facade(x,z,w,d,eave,levels,wood,side) {
    const alongX = side === 0 || side === 1;
    const sign = side%2 === 0 ? 1 : -1;
    const span = alongX ? w : d;
    const face = (alongX ? d : w)*.5;
    function detail(u,y,inset,bw,bh,bd,color) {
      if (alongX) box(x+u,y,z+sign*(face+inset),bw,bh,bd,color);
      else box(x+sign*(face+inset),y,z+u,bd,bh,bw,color);
    }
    const count=Math.max(2,Math.floor(span/3.8));
    const floorH=(eave-.75)/levels;
    for(let l=0;l<levels;l++){
      const y=1.25+floorH*(l+.40);
      detail(0,(l+1)*floorH+.33,.045,span+.09,.17,.14,wood);
      for(let i=0;i<count;i++){
        const u=((i+.5)/count-.5)*span;
        if(l===0 && i===Math.floor(count/2) && side===0){
          detail(u,1.58,.065,1.72,3.09,.16,wood);
          detail(u,1.43,.158,1.37,2.80,.10,0x493d37);
          detail(u,.14,.50,2.13,.28,.94,0xb8a78d);
          continue;
        }
        detail(u,y,.06,1.34,1.84,.14,wood);
        detail(u,y,.142,1.11,1.53,.06,pick([0x4b5959,0x465252,0x737b70,0xa49a78]));
        detail(u,y,.189,.08,1.53,.055,0x99856a);
        detail(u,y+.17,.19,1.15,.078,.056,0x99856a);
        detail(u,y-.94,.12,1.56,.14,.31,0xa3957d);
      }
    }
    for(let i=0;i<=count;i++){
      detail((i/count-.5)*(span-.14),eave/2,.05,.16,eave,.16,wood);
    }
  }
  function house(x,z,w,d,levels) {
    const eave=levels*3.35+.5+random()*.95;
    const rise=d*(.24+random()*.13), peak=eave+rise;
    const stucco=pick(plaster), wood=pick(timbers), roof=pick(tile);
    const tileDark=new THREE.Color(roof).multiplyScalar(.85).getHex();
    bindBlock(x,z,w,d,peak,rise);
    box(x,eave/2,z,w,eave,d,stucco);
    box(x,.43,z,w+.17,.86,d+.17,0xa7977f);
    for(let side=0;side<4;side++) facade(x,z,w,d,eave,levels,wood,side);
    const theta=Math.atan2(rise,d/2);
    const len=Math.hypot(rise,d/2);
    for(const s of [-1,1]){
      box(x,eave+rise/2,z+s*d/4,w+.88,.31,len+.65,roof,s*theta);
      const courses=Math.max(3,Math.ceil(len/.98));
      for(let k=1;k<=courses;k++){
        const f=k/courses;
        box(x,peak-rise*f+.15,z+s*d*f/2,w+.83,.105,.12,tileDark,s*theta);
      }
    }
    box(x,peak+.12,z,w+.9,.30,.46,tileDark);
    for(const s of [-1,1]){
      gable(x+s*w/2,eave,z,d,rise,stucco,s);
      box(x+s*(w/2+.03),eave+rise*.48,z,.13,rise*.96,.18,wood);
      box(x+s*(w/2+.04),eave+rise*.32,z,.13,.16,d*.63,wood);
      for(const k of [-1,1]) {
        box(x+s*(w/2+.05),eave+rise*.48,z+k*d*.252,.16,.15,len,wood,k*theta);
      }
    }
    const cx=x+(random()-.5)*w*.65,cz=z+(random()-.5)*d*.44;
    const base=peak-2*rise*Math.abs(cz-z)/d;
    box(cx,base+.65,cz,.89,2,.95,0x9f7964);
    box(cx,base+1.64,cz,1.07,.18,1.13,0x725f53);
    box(cx,base+1.73,cz,.55,.05,.59,0x4f4844);
    if(random()<.23){
      const awningColor=pick([0x8c714e,0x66827a,0xa95f43,0xad8a55]);
      box(x,3.45,z+d/2+.77,w*.57,.15,1.65,awningColor,.21);
      for (const s of [-1,1]) box(x+s*w*.26,1.62,z+d/2+1.50,.12,3.25,.12,wood);
    }
  }

  box(0,-.66,0,400,1.2,350,0x948677);
  const road=0xb1a292, curb=0xcabb9f;
  box(0,-.055,-9,16,.13,195,road);
  for(const s of [-1,1]){
    box(s*8,.08,-9,.26,.27,195,curb);
    box(s*8.9,.045,-9,1.6,.15,195,0xb9aa94);
  }
  for(const z of [73,37,5,-30,-66,-91]){
    box(0,.003,z,193,.11,5.7,road);
  }
  // Irregular paving marks concentrate along the playable central street.
  for(let i=0;i<390;i++){
    const x=(random()-.5)*15.4,z=-100+random()*189;
    box(x,.021,z,.38+random()*.72,.035,.12+random()*.21,pick([0x968b7e,0xc1b19c,0xa69a88]));
  }

  for(const row of [-80,-49,-14,22,56,82]){
    for(const col of [-83,-61,-40,-20,20,40,61,83]){
      const w=12+random()*5,d=11+random()*7;
      const levels = Math.max(2,Math.min(5,Math.floor(2+random()*3.6)));
      house(col+(random()-.5)*3,row+(random()-.5)*4,w,d,levels);
    }
  }
  // Flat patrol roof at the starting position.
  bindBlock(0,52,10.6,13.8,22);
  box(0,10.65,52,10.4,21.3,13.6,0xc4b59a);
  box(0,21.62,52,10.6,.76,13.8,0x968a7c);
  for(let j=0;j<7;j++) box(0,22.015,46+j*2,10.3,.032,.037,0x796f63);
  for(let s of [-1,1]){
    box(s*5.05,10.65,52,.29,21.3,13.7,0xa99a83);
    for(let z of [46.95,50.35,53.75,57.15]) {
      box(s*5.26,14.3,z,.18,3.25,1.30,0x605a50);
      box(s*5.35,12.63,z,.32,.20,1.62,0xb8aa92);
    }
  }
  for (let s of [-1,1]) for (let y of [6.5,12,17.5]){
    box(s*2.7,y,45.16,1.48,2.82,.16,0x5b5750);
    box(s*2.7,y,58.84,1.48,2.82,.16,0x5b5750);
  }
  for (let y of [1.1,10.7,19.2]) box(0,y,52,10.7,.38,13.9,0xa69884);

  // The north wall rises behind the titan. The gatehouse includes a vaulted opening.
  const gateZ=-103, wallH=32;
  function masonry(x,y,z,w,h,d,mortar) {
    box(x,y,z,w,h,d,mortar);
    for(let row=0;row<Math.floor(h/3);row++){
      const count=Math.ceil(w/6);
      for(let col=0;col<count;col++){
        const x0=Math.max(-w/2,-w/2+(col-(row%2)*.43)*w/count);
        const x1=Math.min(w/2,-w/2+(col+1-(row%2)*.43)*w/count);
        if(x1-x0>.2) box(x+(x0+x1)/2,y-h/2+(row+.5)*3,z+d/2+.037,x1-x0-.13,2.86,.12,pick([0xc7bdac,0xb7af9e,0xc0b6a4,0xbeb3a1,0xb9ad9b]));
      }
    }
  }
  for(const s of [-1,1]){
    masonry(s*66,wallH/2,gateZ,108,wallH,8.5,0xaa9f8d);
    box(s*66,wallH,gateZ,109,.77,9.25,0xcfc3ae);
    for(let x=14;x<=119;x+=5.3) box(x*s,wallH+1.2,gateZ+3.28,2.7,2.1,1.6,0xbeb29f);
    for(const x of [14,44,74,104]) {
      const towerH = x===14 ? 36 : 33;
      masonry(s*x,towerH/2,gateZ+.7,6.8,towerH,10.5,0xa49988);
      box(s*x,towerH,gateZ+.7,7.35,1.0,11.0,0xd4c9b4);
      box(s*x,towerH-3.2,gateZ+6.04,.6,2.35,.10,0x716b60);
      for(const off of [-2.7,0,2.7]) box(s*x+off,towerH+1.3,gateZ+5.3,1.6,1.95,1.55,0xc5baa7);
    }
    box(s*103,15,-5,6,30,194,0xb7ae9c);
    box(s*103,30.1,-5,6.6,1.05,194,0xc8beab);
    for(let z=-93;z<89;z+=16){
      box(s*100,15,z,3.3,31,4.3,0xa59c8c);
      box(s*100,31,z,4.1,.75,4.7,0xc6bca8);
      box(s*102,31.6,z+6,2.6,2.3,3.2,0xbdb09c);
    }
  }
  masonry(0,25.5,gateZ,24,13,8.5,0xb0a694);
  box(0,8.1,gateZ-3,23.8,16.2,.8,0x514942);
  for(let i=0;i<=22;i++) box(-11+i,8.1,gateZ-2.5,.15,16.2,.3,0x706155);
  for(let i=0;i<13;i++) {
    const a=(i+.5)*Math.PI/13;
    box(8.9*Math.cos(a),10.3+8.9*Math.sin(a),gateZ+4.36,2.29,2.3,.56,0xd1c3ac,0,0,a-Math.PI/2);
  }
  for(const s of [-1,1]) box(s*8.9,5.15,gateZ+4.38,2.28,10.3,.55,0xc7b9a2);
  box(0,wallH,gateZ,24.2,.77,9.25,0xcfc3ae);
  for(let x=-10;x<=10;x+=5) box(x,wallH+1.15,gateZ+3.28,2.7,2.1,1.6,0xbeb29f);

  for(let i=0;i<27;i++) {
    const x=-285+i*23+(random()-.5)*13, h=29+random()*55;
    put(cone,x,h*.36,-170-random()*90,25+random()*25,h,30+random()*29,
      pick([0x929394,0x8b9290,0x9a9996,0x8d908d]),0,random()*Math.PI);
  }
  // Street lanterns, market crates and planted trees give the town scale.
  for(const s of [-1,1]){
    for(let z=-87;z<87;z+=18){
      const x=s*8.9;
      put(cylinder,x,2.4,z,.105,4.8,.105,0x575451);
      box(x,4.64,z,.45,.62,.45,0xd9b77f);
      box(x,4.33,z,.54,.13,.54,0x605b50);
      put(cone,x,5.06,z,.50,.35,.50,0x62594c,0,Math.PI/4);
      if(random()<.45){
        box(s*10.1,.52,z+2,1.15,1.0,1.20,0x967652);
        for(const v of [-.40,.4]) box(s*10.1+v,.52,z+2.61,.09,.97,.045,0x665b48);
      }
    }
  }
  const leafShape = new THREE.IcosahedronGeometry(1,0);
  for (let i=0;i<30;i++) {
    const x=pick([-73,-53,-30,30,53,73])+(random()-.5)*2;
    const z=-89+random()*173;
    if (blocks.some(b => Math.abs(b.x-x)<b.halfX+1.7 && Math.abs(b.z-z)<b.halfZ+1.7)) continue;
    const ht=4.5+random()*3;
    put(cylinder,x,ht*.28,z,.21,ht*.56,.21,0x716652);
    put(leafShape,x,ht*.69,z,2.3,ht*.44,2.1,pick([0x797a51,0x747b58,0x888352]),0,random()*5);
  }
  if (gablePoints.length) {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(gablePoints,3));
    geo.setAttribute("color",new THREE.Float32BufferAttribute(gableColors,3));
    geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
    district.add(mesh);
  }
  for(const [geometry,instances] of batches) {
    const mesh=new THREE.InstancedMesh(geometry,palette,instances.length);
    const color=new THREE.Color();
    for(let i=0;i<instances.length;i++){
      mesh.setMatrixAt(i,instances[i][0]);
      mesh.setColorAt(i,color.setHex(instances[i][1]).convertSRGBToLinear());
    }
    mesh.receiveShadow=true;
    mesh.frustumCulled=false;
    district.add(mesh);
  }
  // A single draw of the building silhouettes casts the streets' long afternoon shadows.
  const shadowBlocks=new THREE.InstancedMesh(cube,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}),blocks.length);
  blocks.forEach((b,i)=>{
    const height=b.top-(b.roofRise||0)*.5;
    transform.position.set(b.x,height/2,b.z);transform.rotation.set(0,0,0);
    transform.scale.set(b.halfX*2,height,b.halfZ*2);transform.updateMatrix();
    shadowBlocks.setMatrixAt(i,transform.matrix);
  });
  shadowBlocks.frustumCulled=false;shadowBlocks.castShadow=true;district.add(shadowBlocks);
  return { blocks, anchors, groundY:0, bounds };
}
