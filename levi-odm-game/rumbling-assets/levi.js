/*
 * Feirion, "Levi ackerman nendoroid", CC BY 4.0.
 * Source https://sketchfab.com/3d-models/levi-ackerman-nendoroid-a36a9e373dc04df48fb1a87f3f78b4b6
 * Archive https://huggingface.co/datasets/allenai/objaverse/blob/main/glbs/000-010/a36a9e373dc04df48fb1a87f3f78b4b6.glb
 * Adapted for this game: full-size proportions, humanoid skeleton, cloak and gear
 * weighting, blade grips and movement poses. Source textures and UVs retained.
 */
function createLevi(THREE) {
  const group = new THREE.Group();
  group.name = 'Levi Ackerman';
  const credit = {
    title: 'Levi ackerman nendoroid',
    author: 'Feirion',
    url: 'https://sketchfab.com/3d-models/levi-ackerman-nendoroid-a36a9e373dc04df48fb1a87f3f78b4b6',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/'
  };
  const bones = {};
  let model, phase = 0, flight = 0, pace = 0;
  const clamp = THREE.MathUtils.clamp;
  function animate(dt, state = {}) {
    if (!model) return;
    const step = Math.min(.12, Math.max(dt || 0, 0));
    const speed = Math.max(0, state.speed || 0);
    const stride = clamp(speed / 8, 0, 1);
    pace += (stride - pace) * (1 - Math.exp(-12 * step));
    flight += (Number(!!(state.airborne || state.hooked)) - flight) * (1 - Math.exp(-11 * step));
    phase += step * (4 + 9 * pace);
    const walk = pace * (1 - flight), rush = Number(!!state.boost);
    const swing = Math.sin(Math.PI * clamp(state.attack || 0, 0, 1));
    const follow = Math.sin(2 * Math.PI * clamp(state.attack || 0, 0, 1));
    const clock = Number.isFinite(state.time) ? state.time : phase;
    bones.Pelvis.position.y = .9 + .018 * Math.abs(Math.sin(phase)) * walk - .025 * flight;
    bones.Pelvis.rotation.set(-.075 * walk - (.16 + rush * .21) * flight, .20 * swing, 0);
    bones.Spine.rotation.set(-.045 * walk - .14 * flight, .46 * swing + .15 * follow, .025 * Math.sin(phase) * walk + .12 * swing);
    bones.Neck.rotation.x = .1 * flight + .04 * walk;
    bones.Head.rotation.y = -.3 * swing;
    bones.Cloak.rotation.set(-.12 - flight * (.44 + rush * .35) -.07 * Math.sin(clock*9) * (walk+flight), 0, .04*Math.sin(clock*7)*flight);
    for (const [suffix, side] of [['R', 1], ['L', -1]]) {
      const kick = side * Math.sin(phase) * walk;
      const upper = bones['UpperArm'+suffix], elbow = bones['Forearm'+suffix], hand = bones['Hand'+suffix];
      // Local +X/-X is the T-pose arm. Z lowers the shoulder; Y brings the hand forward.
      upper.rotation.order = 'XYZ';
      upper.rotation.set(-kick*.48 + flight*(side*.09+.14), side*(.10 + flight*.20 + swing*(side*.64+.59)),
        -side*(1.27 - flight*.28 - swing*.92));
      elbow.rotation.set(0, side*(.34 + flight*.13 + swing*.54 + .21*Math.max(0,-kick)), -side*.04);
      hand.rotation.set(-.07 + follow*.48, -side*.18, side*.07);
      bones['Thigh'+suffix].rotation.set(kick*.73 + flight*(side*.24+.13), 0, side*(.014+flight*.15));
      bones['Shin'+suffix].rotation.set(-Math.max(0,kick)*.86 - flight*(.49+side*.23),0,0);
      bones['Foot'+suffix].rotation.x = -.18*kick + flight*.09;
    }
  }
  function prepare(asset) {
    model = asset.scene;
    const names = ['Pelvis','Spine','Neck','Head','Cloak'];
    for (const s of ['R','L']) for (const n of ['UpperArm','Forearm','Hand','Thigh','Shin','Foot']) names.push(n+s);
    names.forEach(name => { bones[name] = model.getObjectByName(name); });
    model.traverse(node => {
      if (!node.isMesh) return;
      node.frustumCulled = false;
      node.castShadow = node.receiveShadow = true;
      node.material.roughness = .82;
      node.material.metalness = 0;
    });
    group.add(model);
    animate(0, {});
    group.updateMatrixWorld(true);
    return group;
  }
  const loader = new THREE.GLTFLoader();
  const ready = new Promise((resolve,reject) => {
    if (window.leviPilotGLB) {
      const text = atob(window.leviPilotGLB), bytes = new Uint8Array(text.length);
      for (let i=0; i<text.length; i++) bytes[i]=text.charCodeAt(i);
      loader.parse(bytes.buffer,'',resolve,reject);
    } else {
      loader.load('rumbling-assets/pilot-levi.glb', resolve, undefined, reject);
    }
  }).then(prepare);
  return {group, animate, ready, credit};
}