/* Survey Corps presets from AoTTG2. Source attribution and license are in ally-data.js. */
window.ODMAllyModels = (() => {
  const presets = {
    mikasa: {height: 1.71, crown: .68, eye: 2, tint: 0x323139, uniform: 'female'},
    armin: {height: 1.64, crown: .68, eye: 11, tint: 0xf3d291, uniform: 'male'},
    jean: {height: 1.79, crown: .69, eye: 7, tint: 0xa07751, uniform: 'jeanUniform'}
  };
  const geometry = new Map(), materials = new Map(), textures = new Map();
  function unpack(value, Type) {
    const encoded = atob(value);
    const bytes = new Uint8Array(encoded.length);
    for (let i = 0; i < encoded.length; i++) bytes[i] = encoded.charCodeAt(i);
    return new Type(bytes.buffer);
  }
  function shape(T, name) {
    if (geometry.has(name)) return geometry.get(name);
    const [positions, uv, indices] = window.ODMAllyData.parts[name];
    const mesh = new T.BufferGeometry();
    mesh.setAttribute('position', new T.BufferAttribute(Float32Array.from(unpack(positions, Int16Array), n => n / 20000), 3));
    mesh.setAttribute('uv', new T.BufferAttribute(Float32Array.from(unpack(uv, Int16Array), n => n / 10000), 2));
    mesh.setIndex(new T.BufferAttribute(unpack(indices, Uint16Array), 1));
    mesh.computeVertexNormals();
    geometry.set(name, mesh);
    return mesh;
  }
  function material(T, source, tint = 0xffffff, eye = -1) {
    const id = source + ':' + tint + ':' + eye;
    if (materials.has(id)) return materials.get(id);
    let map;
    if (source) {
      const key = source + ':' + eye;
      map = textures.get(key);
      if (!map) {
        map = new T.TextureLoader().load(window.ODMAllyData.images[source]);
        map.encoding = T.sRGBEncoding;
        if (eye >= 0) {
          map.wrapS = map.wrapT = T.RepeatWrapping;
          map.offset.set(Math.floor(eye / 8) / 8, (1 - eye % 8) / 8);
        }
        textures.set(key, map);
      }
    }
    const mat = new T.MeshLambertMaterial({color: tint, map: map || null, side: T.DoubleSide, alphaTest: .32});
    if (eye >= 0) {
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = -2;
      mat.polygonOffsetUnits = -2;
    }
    materials.set(id, mat);
    return mat;
  }
  function create(name, T) {
    const p = presets[name];
    if (!p || !window.ODMAllyData) return null;
    const group = new T.Group(), body = new T.Group();
    group.name = 'scout-' + name;
    group.add(body);
    const scale = p.height / (p.crown - .009);
    body.scale.setScalar(scale);
    body.position.y = -.009 * scale;
    const joint = (x, y, z) => {
      const node = new T.Group();
      node.position.set(x, y, z);
      body.add(node);
      return node;
    };
    function add(name, mat, parent = body) {
      const mesh = new T.Mesh(shape(T, name), mat);
      mesh.name = name;
      if (parent !== body) mesh.position.copy(parent.position).multiplyScalar(-1);
      parent.add(mesh);
      return mesh;
    }
    const skin = material(T, 'skin', 0xebd5c7), outfit = material(T, p.uniform);
    const gear = material(T, 'gear'), cape = material(T, 'cape');
    const head = joint(0, .425, 0);
    add('char_chest', skin);
    add('char_head', skin, head);
    add('char_eyes', material(T, 'eyes', 0xffffff, p.eye), head);
    // The source's FaceNone preset has no mouth decal. Fit a short ink line along its jaw.
    const lip = new T.BufferGeometry(), ridge = [];
    for (const [x, z] of [[-.015,.0928],[-.007,.0959],[0,.0983],[.007,.0959],[.015,.0928]]) {
      const y = .45 + Math.abs(x) * .08 - head.position.y;
      ridge.push(x, y-.00125, z+.0015, x, y+.00125, z+.0015);
    }
    lip.setAttribute('position', new T.Float32BufferAttribute(ridge, 3));
    lip.setIndex([0,1,2,1,3,2,2,3,4,3,5,4,4,5,6,5,7,6,6,7,8,7,9,8]);
    head.add(new T.Mesh(lip, new T.MeshBasicMaterial({color: 0x875e50, side: T.DoubleSide})));
    add('hair_' + name, material(T, name + 'Hair', p.tint), head);
    add(name === 'mikasa' ? 'uniform_FA' : 'uniform_MA', outfit);
    add('cape_0', cape);
    if (name === 'mikasa') {
      const scarf = material(T, '', 0x973c42);
      add('scarf_uni_0', scarf);
      const collar = new T.Mesh(new T.TorusGeometry(.051, .014, 6, 14), scarf);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, .412, .005);
      collar.scale.y = .8;
      body.add(collar);
    }
    add('3dmg', gear);
    const limbs = [];
    for (const [side, sign] of [['L', 1], ['R', -1]]) {
      const arm = joint(sign * .065, .37, 0), leg = joint(sign * .041, .203, 0);
      add('uniform_arm_' + side, outfit, arm);
      add('hand_' + side.toLowerCase() + '_0', skin, arm);
      add('blade_' + side, gear, arm);
      add('leg_' + side, outfit, leg);
      add('scabbard_' + side, gear);
      limbs.push({sign, arm, leg});
    }
    return {group, height: p.height, animate(dt, t, motion = {}) {
      const stride = Math.sin(t * 8.5) * Math.min(1, (motion.speed || 0) / 4);
      const attack = Math.min(1, motion.attack || 0), airborne = !!motion.airborne;
      body.rotation.x = airborne ? .27 : .04;
      head.rotation.x = -body.rotation.x * .65;
      for (const {arm, leg, sign} of limbs) {
        arm.rotation.order = 'YXZ';
        arm.rotation.z = -sign * (.91 - .65 * attack);
        arm.rotation.x = -sign * stride * .45 - attack * .82;
        arm.rotation.y = sign * (.14 + .78 * attack);
        leg.rotation.x = sign * stride * .51 + (airborne ? .32 : 0);
      }
    }};
  }
  const credits = [{
    title: '미카사 아커만 · 아르민 알레르토 · 장 키르슈타인',
    author: 'Attack on Titan Tribute Game 2 Team',
    url: 'https://github.com/AoTTG-2/Aottg2-Unity4/tree/main/AssetBundle/Assets/MainAssets/Characters/Human',
    license: 'MIT',
    licenseUrl: 'https://github.com/AoTTG-2/Aottg2-Unity4/blob/main/LICENSE',
    changes: '세 동료의 이름별 헤어·얼굴, 조사병단 군복과 입체기동장치를 조합하고 질감을 압축했습니다. 원정용 자세와 동작, 미카사의 목도리와 얼굴 선을 추가했습니다.'
  }];
  return {create, credits};
})();
