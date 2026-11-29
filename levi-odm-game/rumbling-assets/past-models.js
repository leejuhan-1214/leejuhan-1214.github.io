/* Historical shells use the existing fan sculpts and their live combat skeletons. */
window.ODMPastModels = (() => {
  const engines = new WeakMap();

  // Keep the source texture detail (including the Jaw's masked hair) and skin weights.
  // The transfer runs after texture and vertex colours have both been read in linear space.
  function fossilMaterial(cache, source, kind) {
    let variants = cache.materials.get(source);
    if (!variants) { variants = new Map(); cache.materials.set(source, variants); }
    if (variants.has(kind)) return variants.get(kind);
    const material = source.clone();
    material.name = 'Paths · ' + kind;
    material.roughness = .9;
    material.metalness = 0;
    material.customProgramCacheKey = () => 'past-titan-' + kind;
    const pigment = {
      armored: 'mix(vec3(.054,.044,.039),vec3(.78,.66,.48),smoothstep(.18,.80,tone))',
      jaw: 'mix(vec3(.043,.055,.056),vec3(.72,.74,.65),smoothstep(.13,.85,tone))',
      warhammer: 'mix(vec3(.080,.064,.059),vec3(.87,.81,.69),smoothstep(.14,.95,tone))'
    }[kind];
    const face = kind==='warhammer' ? `
          float faceFront=smoothstep(.078,.096,vBoneSurface.z);
          float orbit=1.0-smoothstep(.003,.011,abs(vBoneSurface.y-.938-abs(vBoneSurface.x-.015)*.095));
          float mouthBand=smoothstep(.889,.898,vBoneSurface.y)*(1.0-smoothstep(.916,.922,vBoneSurface.y));
          float slots=1.0-smoothstep(.24,.48,abs(sin((vBoneSurface.x-.015)*520.0)));
          stone=mix(stone,vec3(.042,.042,.046),faceFront*max(orbit,mouthBand*slots*.93));` : '';
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>','#include <common>\nvarying vec3 vBoneSurface;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvBoneSurface=position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>','#include <common>\nvarying vec3 vBoneSurface;')
        .replace('#include <color_fragment>',`#include <color_fragment>
          float tone=sqrt(clamp(dot(diffuseColor.rgb,vec3(.25,.60,.15)),0.,1.));
          vec3 stone=${pigment};
          ${face}
          float layer=sin(vBoneSurface.y*147.0+sin(vBoneSurface.x*47.0+vBoneSurface.z*28.0)*1.65);
          diffuseColor.rgb=stone*(1.0+.045*layer);`);
    };
    variants.set(kind,material);
    return material;
  }

  // Each ring is [x, y, z, width, depth], in the body or weapon's bind space.
  // All crests and plates share one mesh per skeleton.
  function sculpt(T, kind) {
    const positions=[], colors=[], indices=[], joints=[], weights=[];
    const chalk = [0xe8dfc4,0xc5bca5,0x988e75];
    const armor = [0xd5b78b,0xbd9e76,0x82705a];
    const flint = [0x5b5c5a,0x84817a,0xcac2a9];
    function ridge(bone, rings, palette=chalk, sides=10) {
      const first=positions.length/3;
      rings.forEach((r,i)=>{
        const before=rings[Math.max(0,i-1)], after=rings[Math.min(rings.length-1,i+1)];
        const direction=new T.Vector3(after[0]-before[0],after[1]-before[1],after[2]-before[2]).normalize();
        const across=Math.abs(direction.x)<.88?new T.Vector3(1,0,0):new T.Vector3(0,0,1);
        across.addScaledVector(direction,-across.dot(direction)).normalize();
        const depth=new T.Vector3().crossVectors(direction,across);
        const pigment=new T.Color(palette[i===0?2:i===1?1:0]).convertSRGBToLinear();
        for(let j=0;j<sides;j++) {
          const angle=2*Math.PI*j/sides, w=Math.cos(angle)*r[3], d=Math.sin(angle)*r[4];
          positions.push(r[0]+across.x*w+depth.x*d,r[1]+across.y*w+depth.y*d,r[2]+across.z*w+depth.z*d);
          colors.push(pigment.r,pigment.g,pigment.b);
          joints.push(bone,0,0,0);weights.push(1,0,0,0);
          if(i+1<rings.length){
            const a=first+i*sides+j, b=first+i*sides+(j+1)%sides;
            indices.push(a,b,a+sides,b,b+sides,a+sides);
          }
        }
      });
    }
    function mirror(bone, rings, palette, sides) {
      for (const sign of [-1,1]) ridge(bone,rings.map(([x,y,z,w,d])=>[x*sign,y,z,w,d]),palette,sides);
    }
    if(kind==='armored') {
      // Broad segmented cuirass and an upturned pair of brow horns.
      for(let i=0;i<5;i++){
        const y=.805-i*.044, span=.164-i*.011, z=.095-i*.004;
        mirror(1,[[.012,y-.032,z,.004,.005],[.040,y-.010,z+.004,.018,.013],
          [span*.68,y+.017,z-.017,.026,.019],[span,y+.035,-.013,.023,.016],
          [span*.84,y+.018,-.086,.015,.008],[span*.47,y-.008,-.113,.003,.005]],armor,8);
      }
      mirror(2,[[.030,.943,.007,.030,.024],[.055,.947,.002,.031,.027],
        [.084,.961,-.010,.024,.024],[.102,.984,-.026,.016,.015],[.105,1.017,-.041,.001,.001]],chalk);
      for(const side of [-1,1]){
        const joint=side<0?3:7;
        for(let i=0;i<3;i++){
          const x=side*(.174+i*.045), lift=.017-i*.004;
          ridge(joint,[[x,.790,-.005,.037,.055],[x,.812,-.001,.059,.077],
            [x+side*.014,.837+lift,-.007,.041,.053],[x+side*.036,.863+lift,-.029,.004,.009]],armor,8);
        }
      }
    }else if(kind==='jaw') {
      // Long swept lower tusks, a second inner pair of teeth, and a vertebral crest.
      mirror(2,[[.098,.677,.726,.054,.046],[.141,.603,.779,.046,.043],
        [.163,.586,.864,.034,.036],[.165,.617,.930,.024,.024],[.148,.683,.956,.012,.014],
        [.124,.737,.942,.001,.001]],chalk,12);
      mirror(2,[[.077,.603,.762,.026,.023],[.080,.588,.819,.022,.022],[.083,.621,.858,.014,.013],
        [.081,.65,.862,.001,.001]],chalk);
      for(let i=0;i<6;i++){
        const z=-.232+i*.118, y=.835-.025*i;
        ridge(1,[[0,y-.05,z,.053,.060],[0,y+.025,z,.052,.065],
          [0,y+.08,z-.024,.034,.044],[0,y+.125,z-.081,.009,.016],[0,y+.127,z-.098,.001,.001]],flint);
      }
    }else if(kind==='warhammer'){
      // A folded helmet frame leaves the slit of the original face exposed.
      for(let i=0;i<4;i++){
        const y=.898+i*.019;
        for(const side of [-1,1]){
          ridge(2,[[.015+side*.006,y,.108,.003,.005],[.015+side*.031,y+.008,.099,.008,.008],
            [.015+side*.046,y+.014,.066,.009,.008],[.015+side*.046,y+.024,.031,.010,.007],
            [.015+side*.030,y+.036,.016,.003,.003]],flint);
        }
      }
      for(let i=0;i<4;i++){
        const y=.77-i*.038;
        mirror(1,[[.016,y-.017,.045,.008,.008],[.047,y+.002,.049,.014,.011],
          [.102-i*.006,y+.012,.008,.017,.011],[.107-i*.006,y+.007,-.045,.013,.009],
          [.065,y-.004,-.088,.004,.004]],chalk);
      }
      ridge(2,[[.015,.965,.054,.021,.052],[.015,.998,.049,.015,.040],
        [.015,1.018,.034,.009,.029],[.015,1.028,-.018,.001,.001]],chalk);
    }else if(kind==='hammerHead'){
      // The hooked flukes stay on the original hand-held weapon through the swing.
      mirror(0,[[.022,.627,0,.030,.051],[.073,.648,0,.039,.065],[.135,.641,0,.038,.058],
        [.181,.608,0,.026,.045],[.213,.559,0,.014,.024],[.216,.518,0,.001,.001]],chalk,10);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    if(kind!=='hammerHead'){
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    }
    g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }

  function create(T,art,kind,variant=0) {
    if (!engines.has(T)){
      engines.set(T,{materials:new WeakMap(),shapes:new Map(),
        plates:new T.MeshStandardMaterial({vertexColors:true,roughness:.83,skinning:true}),
        flukes:new T.MeshStandardMaterial({vertexColors:true,roughness:.83})});
    }
    const cache=engines.get(T), view=art.make(kind,variant);
    function shape(name) {
      if(!cache.shapes.has(name))cache.shapes.set(name,sculpt(T,name));
      return cache.shapes.get(name);
    }
    let skin,hammer;
    view.group.traverse(node=>{
      if(!node.isMesh)return;
      if(node.isSkinnedMesh)skin=node;
      if(node.name==='War Hammer')hammer=node;
      node.material=fossilMaterial(cache,node.material,kind);
    });
    const plates=new T.SkinnedMesh(shape(kind),cache.plates);
    plates.name='Historical '+kind+' · hardening';
    plates.bind(skin.skeleton,skin.bindMatrix);
    plates.frustumCulled=false;plates.castShadow=plates.receiveShadow=true;
    skin.parent.add(plates);
    if(hammer){
      const flukes=new T.Mesh(shape('hammerHead'),cache.flukes);
      flukes.name='Historical War Hammer · hooked head';
      flukes.castShadow=true;hammer.add(flukes);
    }
    view.group.name='Past '+kind+' titan';
    return view;
  }
  return {create};
})();
