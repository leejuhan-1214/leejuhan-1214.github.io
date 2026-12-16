/* Pieck's Cart Titan uses the four textured surfaces and two motion clips from its source prefab. */
(() => {
  const credits = [{
    title: 'Pieck Cart Titan · AoTTG2-Prolonpo',
    author: 'Prolonpo / AoTTG2',
    url: 'https://github.com/Prolonpo/AoTTG2-Prolonpo/releases/tag/V.9.0.3',
    license: 'MIT',
    licenseUrl: 'https://github.com/Prolonpo/AoTTG2-Prolonpo/blob/main/LICENSE',
    changes: '피크 전용 프리팹의 몸체·얼굴·눈·머리카락과 대기·질주 애니메이션을 웹용으로 변환했습니다.'
  }];
  const instances = new WeakMap();

  function unpack(text, Type) {
    const bytes = Uint8Array.from(atob(text), ch => ch.charCodeAt(0));
    return new Type(bytes.buffer);
  }

  function resources(T) {
    if (instances.has(T)) return instances.get(T);
    const data = globalThis.ODMCartData;
    const tasks = [];
    const loader = new T.TextureLoader();
    const materials = data.textures.map(url => {
      let onLoad, onError;
      tasks.push(new Promise((resolve, reject) => { onLoad = resolve; onError = reject; }));
      const texture = loader.load(url, onLoad, undefined, onError);
      texture.encoding = T.sRGBEncoding;
      texture.anisotropy = 2;
      return new T.MeshStandardMaterial({map: texture, roughness: .94, side: T.DoubleSide});
    });
    const parts = data.parts.map(p => ({
      uv: Float32Array.from(unpack(p.uv, Uint16Array), value => value / 65535),
      triangles: unpack(p.triangles, Uint16Array),
      idle: unpack(p.idle, Int16Array),
      run: unpack(p.run, Int16Array),
      idleNormals: unpack(p.idleNormals, Int8Array),
      runNormals: unpack(p.runNormals, Int8Array),
      material: materials[p.texture]
    }));
    const assets = {parts, idle: data.idle, run: data.run, ready: Promise.all(tasks)};
    instances.set(T, assets);
    return assets;
  }

  function frameAt(time, clip) {
    const frame = (time % clip.duration) / clip.duration * clip.count;
    const a = Math.floor(frame);
    return {a, b: (a + 1) % clip.count, fraction: frame - a};
  }

  function updateAttribute(attribute, idle, run, idleFrame, runFrame, blend, divisor) {
    const out = attribute.array, n = out.length;
    const a = idleFrame.a*n, b = idleFrame.b*n, c = runFrame.a*n, d = runFrame.b*n;
    const wa = (1-idleFrame.fraction)*(1-blend)/divisor, wb = idleFrame.fraction*(1-blend)/divisor;
    const wc = (1-runFrame.fraction)*blend/divisor, wd = runFrame.fraction*blend/divisor;
    for (let i = 0; i < n; i++) out[i] = idle[a+i]*wa + idle[b+i]*wb + run[c+i]*wc + run[d+i]*wd;
    attribute.needsUpdate = true;
  }

  function create(T) {
    const assets = resources(T);
    const group = new T.Group();
    group.name = 'Pieck_Cart_Titan';
    const names = ['Eyes', 'Hair', 'Head', 'Body'];
    const meshes = assets.parts.map((p,i) => {
      const geometry = new T.BufferGeometry();
      const length = p.uv.length / 2 * 3;
      for (const key of ['position', 'normal']) {
        geometry.setAttribute(key, new T.BufferAttribute(new Float32Array(length), 3).setUsage(T.DynamicDrawUsage));
      }
      geometry.setAttribute('uv', new T.BufferAttribute(p.uv, 2));
      geometry.setIndex(new T.BufferAttribute(p.triangles, 1));
      const mesh = new T.Mesh(geometry, p.material);
      mesh.name = 'Cart_' + names[i];
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    });
    const napeLocal = new T.Vector3(...assets.idle.nape[0]);
    const mouthLocal = new T.Vector3();
    // Opposite lip corners and lower centre in the source Cart_head.002 mesh.
    const lipIndices = [269, 251, 24];
    let blend = 0, idleTime = 0, runTime = 0;
    function animate(dt, _time, motion = {}) {
      const speed = Math.max(0, motion.speed || 0);
      const moving = Math.min(1, speed / 2);
      const delta = Math.max(0, dt || 0);
      blend += (moving - blend) * (1 - Math.exp(-delta * 8));
      idleTime += delta;
      runTime += delta * Math.min(1.35, .48 + .095*speed);
      const idle = frameAt(idleTime, assets.idle), run = frameAt(runTime, assets.run);
      meshes.forEach((mesh,i) => {
        const g = mesh.geometry, p = assets.parts[i];
        updateAttribute(g.attributes.position, p.idle, p.run, idle, run, blend, 8192);
        updateAttribute(g.attributes.normal, p.idleNormals, p.runNormals, idle, run, blend, 127);
      });
      for (let axis=0; axis<3; axis++) {
        const i = assets.idle.nape, r = assets.run.nape;
        const n = i[idle.a][axis]*(1-idle.fraction) + i[idle.b][axis]*idle.fraction;
        const m = r[run.a][axis]*(1-run.fraction) + r[run.b][axis]*run.fraction;
        napeLocal.setComponent(axis, n + (m-n)*blend);
      }
      const face = meshes[2].geometry.attributes.position;
      mouthLocal.set(0,0,0);
      for (const index of lipIndices) {
        mouthLocal.x += face.getX(index);
        mouthLocal.y += face.getY(index);
        mouthLocal.z += face.getZ(index);
      }
      mouthLocal.multiplyScalar(1/lipIndices.length);
    }
    animate(0, 0);
    return {group, napeLocal, mouthLocal, animate, ready: assets.ready};
  }

  globalThis.ODMCartModel = {create, credits};
})();
