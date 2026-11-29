/* Shared skinned models. Cart Titan skin from The Shifter.
 * Copyright (c) 2022 gallametirf / Someone.
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
window.ODMFieldModels=(()=>{
  const cache=new Map(),parents=[-1,0,1,1,3,1,5,0,7,0,9];
  const license='CC BY 4.0',licenseUrl='https://creativecommons.org/licenses/by/4.0/';
  const credits=[
    {author:'HiGuys920',title:'Porco Galliard Jaw Titan · 턱 거인',url:'https://sketchfab.com/3d-models/aot-4-porco-galliard-jaw-titan-3d-model-38ba8a362dfb44c4bf402adee9188bcd',changes:'원본 색을 메시로 옮기고 네발 보행과 도약에 맞춰 자세와 골격을 조정했습니다.'},
    {author:'tuaniikun',title:'Human Titan · 일반 거인·기행종·차력 거인 몸체',url:'https://sketchfab.com/3d-models/human-titan-969fcc7621464b8caa44a5f4208f9f70',changes:'체형과 보행을 변형하고 차력용 몸체는 네발 자세에 맞춰 골격과 얼굴을 바꿨습니다.'},
    {author:'Sidaivan',title:'Colossal Titan · 땅울림의 벽 거인',url:'https://sketchfab.com/3d-models/colossal-titan-e031a57fd4bf411f8e893361676b4544',changes:'행진 대열을 위한 저해상도 메시와 독립 보행 골격을 만들었습니다.'}
  ].map(c=>({...c,license,licenseUrl}));
  credits.push({author:'gallametirf / Someone',title:'The Shifter · 차력 거인 스킨',url:'https://www.curseforge.com/minecraft/customization/the-shifter/files/3684019',license:'MIT',licenseUrl:'https://opensource.org/license/mit',changes:'차력 거인 스킨을 몸체에 다시 입히고 짐틀과 포대를 장착했습니다.'});
  function unpack(raw,Type){return new Type(Uint8Array.from(atob(raw),v=>v.charCodeAt(0)).buffer);}
  function geometry(kind,T){
    if(cache.has(kind))return cache.get(kind);
    const d=window.ODMFieldGeometry[kind],p=unpack(d.p,Int16Array),c=unpack(d.c,Uint8Array);
    const pairs=unpack(d.bones,Uint8Array),weights=unpack(d.weight,Uint8Array);
    const indices=new Uint16Array(weights.length*4),blend=new Float32Array(weights.length*4);
    for(let i=0;i<weights.length;i++){
      indices[i*4]=pairs[i*2];indices[i*4+1]=pairs[i*2+1];
      blend[i*4+1]=weights[i]/255;blend[i*4]=1-blend[i*4+1];
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(Float32Array.from(p,v=>v/18000),3));
    g.setAttribute('color',new T.BufferAttribute(Float32Array.from(c,v=>{const s=v/255;return s<=.04045?s/12.92:Math.pow((s+.055)/1.055,2.4);}),3));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
    g.setAttribute('skinWeight',new T.BufferAttribute(blend,4));
    g.setIndex(new T.BufferAttribute(unpack(d.i,Uint16Array),1));g.computeVertexNormals();g.computeBoundingSphere();
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,skinning:true,side:T.DoubleSide});
    const shared={g,mat,piv:d.piv};cache.set(kind,shared);return shared;
  }
  function create(kind,T,variant=0){
    const key=kind==='normal'||kind==='abnormal'?'human':kind;
    if(!window.ODMFieldGeometry[key])return null;
    const {g,mat,piv}=geometry(key,T),group=new T.Group(),bones=[];
    const skin=new T.SkinnedMesh(g,mat);skin.frustumCulled=false;skin.castShadow=true;skin.receiveShadow=true;
    for(let i=0;i<piv.length;i++){
      const b=new T.Bone(),parent=parents[i];b.position.fromArray(piv[i]);
      if(parent>=0){b.position.sub(new T.Vector3().fromArray(piv[parent]));bones[parent].add(b);}else skin.add(b);
      bones.push(b);
    }
    skin.bind(new T.Skeleton(bones));group.add(skin);
    const fourFeet=kind==='jaw'||kind==='cart';
    if(kind==='normal'||kind==='abnormal'){
      skin.scale.x=kind==='abnormal'?.87:[.88,1.13,1.01,1.22][Math.abs(variant)%4];
      skin.scale.z=kind==='abnormal'?.94:skin.scale.x;
    }
    if(kind==='cart'){
      const gear=new T.Group();gear.position.y=-.105;gear.rotation.x=-.19;bones[1].add(gear);
      const piece=(shape,x,y,z,color,parent=gear)=>{
        const mat=new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear(),roughness:.8});
        const item=new T.Mesh(shape,mat);item.castShadow=true;item.position.set(x,y,z);parent.add(item);return item;
      };
      const box=(w,h,d,x,y,z,color)=>piece(new T.BoxGeometry(w,h,d),x,y,z,color);
      box(.49,.057,.49,0,.202,-.045,0x423e35);
      for(const side of [-1,1]){
        box(.133,.134,.35,side*.207,.259,-.04,0x7f7966);
        box(.14,.017,.36,side*.207,.33,-.04,0x484e44);
        for(const z of [-.145,.075])box(.138,.139,.013,side*.207,.26,z,0x484b40);
      }
      piece(new T.CylinderGeometry(.105,.142,.085,8),0,.296,-.04,0x616b60);
      box(.17,.079,.17,0,.362,-.025,0x566056);
      const barrel=piece(new T.CylinderGeometry(.013,.021,.39,8),0,.369,.187,0x3d4641);barrel.rotation.x=Math.PI/2;
      const hair=piece(new T.SphereGeometry(1,12,9),0,.137,-.014,0x302725,bones[2]);
      hair.scale.set(.066,.065,.084);hair.rotation.x=-.25;
    }
    const napeLocal=new T.Vector3().fromArray(piv[2]);napeLocal.z-=fourFeet?.05:.06;
    let phase=variant*1.29;
    function animate(dt,time,m={}){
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
