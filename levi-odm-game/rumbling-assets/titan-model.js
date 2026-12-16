/*
 * Colossal Titan by Sidaivan (https://sketchfab.com/Sidaivan).
 * Model: https://sketchfab.com/3d-models/colossal-titan-e031a57fd4bf411f8e893361676b4544
 * License: https://creativecommons.org/licenses/by/4.0/
 * Source GLB distributed by Allen Institute for AI's Objaverse collection:
 * https://huggingface.co/datasets/allenai/objaverse/blob/main/glbs/000-028/e031a57fd4bf411f8e893361676b4544.glb
 * Game adaptation: JPEG texture compression, 60 m scale, nonmetallic
 * material response, procedural skeletal animation and a nape marker.
 */
window.createColossal = function createColossal(THREE) {
  const group = new THREE.Group();
  group.name = 'Colossal Titan';
  // Bounds measured from the skin in its posed state, including the feet.
  const modelFloor = -0.02666722;
  const scale = 60 / (19.002508 - modelFloor);
  const footOrigin = new THREE.Vector3(0.42, modelFloor, 0);
  const neckSurface = new THREE.Vector3(0.40, 17.08, -0.82);
  const weakPoint = neckSurface.clone().sub(footOrigin).multiplyScalar(scale);
  const pose = {};
  const rotation = new THREE.Quaternion();
  const angles = new THREE.Euler();
  const points = {};
  const restPoints = {};
  const bones = {};
  const materials = new Set();
  const qFrom = new THREE.Quaternion(), qTo = new THREE.Quaternion(), qDelta = new THREE.Quaternion();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), end = new THREE.Vector3();
  const toward = new THREE.Vector3(), bend = new THREE.Vector3(), middle = new THREE.Vector3(), goal = new THREE.Vector3();
  const from = new THREE.Vector3(), to = new THREE.Vector3(), footGoal = new THREE.Vector3();
  let nape;

  function animateBone(key, x, y, z) {
    const joint = pose[key];
    rotation.setFromEuler(angles.set(x, y, z));
    joint.bone.quaternion.copy(joint.rest).multiply(rotation);
  }

  function directBone(bone, child, target) {
    bone.getWorldPosition(a);
    child.getWorldPosition(from).sub(a).normalize();
    to.copy(target).sub(a).normalize();
    qDelta.setFromUnitVectors(from, to);
    bone.getWorldQuaternion(qFrom);
    bone.parent.getWorldQuaternion(qTo).invert();
    bone.quaternion.copy(qTo.multiply(qDelta).multiply(qFrom)).normalize();
  }

  // Aim the actual skinned wrist/foot so the visible limb and its hit volume coincide.
  function poseChain(k0, k1, k2, localTarget, bx, by, bz) {
    const upper=bones[k0], lower=bones[k1], tip=bones[k2];
    upper.getWorldPosition(a); lower.getWorldPosition(b); tip.getWorldPosition(end);
    const l1=a.distanceTo(b), l2=b.distanceTo(end);
    group.localToWorld(goal.copy(localTarget));
    toward.copy(goal).sub(a);
    const distance=THREE.MathUtils.clamp(toward.length(), Math.abs(l1-l2)+.01, l1+l2-.01);
    toward.normalize(); goal.copy(a).addScaledVector(toward,distance);
    group.getWorldQuaternion(qFrom); bend.set(bx,by,bz).applyQuaternion(qFrom);
    bend.addScaledVector(toward,-bend.dot(toward)).normalize();
    const along=(distance*distance+l1*l1-l2*l2)/(2*distance);
    middle.copy(a).addScaledVector(toward,along).addScaledVector(bend,Math.sqrt(Math.max(0,l1*l1-along*along)));
    directBone(upper,lower,middle); directBone(lower,tip,goal);
  }

  function animate(dt, time, motion={}) {
    if (!nape) return;
    const breath = Math.sin(time * 0.86);
    animateBone('chest', breath * 0.022+(motion.hunch||0), Math.sin(time * 0.47) * 0.028+(motion.twist||0), 0);
    animateBone('head', breath * 0.026-(motion.hunch||0)*.5, Math.sin(time * 0.4) * 0.08+(motion.look||0), 0);
    animateBone('left', breath * 0.035, 0, Math.sin(time * 0.56) * 0.042);
    animateBone('right', -breath * 0.024, 0, -Math.sin(time * 0.65) * 0.053);
    ['leftElbow','rightElbow','leftHip','rightHip','leftKnee','rightKnee'].forEach(key=>bones[key].quaternion.copy(pose[key].rest));
    for (const side of ['left','right']) {
      const sign=side==='left'?1:-1;
      const leg=motion.stride||0, phase=(motion.phase||0)+(sign>0?0:Math.PI);
      const stomp=motion.stompSide===side?(motion.lift||0):0;
      if(leg>0 || stomp>0){
        footGoal.copy(restPoints[side+'Ankle']);
        footGoal.y+=Math.max(0,Math.sin(phase))*leg*1.35+stomp*6;
        footGoal.z+=Math.cos(phase)*leg*2.65+stomp*1.55;
        poseChain(side+'Hip',side+'Knee',side+'Ankle',footGoal,sign*.15,0,1);
      }
    }
    if(motion.handSide && motion.handTarget) {
      const side=motion.handSide;
      poseChain(side+'Shoulder',side+'Elbow',side+'Hand',motion.handTarget,side==='left'?1:-1,-.45,-.18);
    }
    group.worldToLocal(nape.getWorldPosition(weakPoint));
    for(const key of Object.keys(points))bones[key].getWorldPosition(points[key]);
    for(const material of materials)material.emissiveIntensity=motion.flash||0;
  }

  function prepare(asset) {
    const model = asset.scene;
    model.updateMatrixWorld(true);
    const joints = {
      chest: 'mixamorig_Spine2_04', head: 'mixamorig_Head_06',
      left: 'mixamorig_LeftArm_09', right: 'mixamorig_RightArm_033'
    };
    for (const [key, name] of Object.entries(joints)) {
      const bone = model.getObjectByName(name);
      pose[key] = { bone, rest: bone.quaternion.clone() };
    }
    const pointNames={leftShoulder:'LeftArm_09',leftElbow:'LeftForeArm_010',leftHand:'LeftHand_011',
      rightShoulder:'RightArm_033',rightElbow:'RightForeArm_034',rightHand:'RightHand_035',
      leftHip:'LeftUpLeg_056',leftKnee:'LeftLeg_057',leftAnkle:'LeftFoot_058',
      rightHip:'RightUpLeg_060',rightKnee:'RightLeg_061',rightAnkle:'RightFoot_062'};
    for(const [key,name] of Object.entries(pointNames)){
      const bone=model.getObjectByName('mixamorig_'+name);
      bones[key]=bone;pose[key]={bone,rest:bone.quaternion.clone()};
      points[key]=new THREE.Vector3();
    }
    const neck = model.getObjectByName('mixamorig_Neck_05');
    nape = new THREE.Object3D();
    nape.position.copy(neck.worldToLocal(neckSurface.clone()));
    neck.add(nape);
    model.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.frustumCulled = false; // The GLB bind pose differs from its visible pose.
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.material.metalness = 0;
      mesh.material.roughness = 0.75;
      if(mesh.material.emissive){mesh.material.emissive.setHex(0xff691b);mesh.material.emissiveIntensity=0;materials.add(mesh.material);}
    });
    model.scale.setScalar(scale);
    model.position.copy(footOrigin).multiplyScalar(-scale);
    group.add(model);
    for(const key of Object.keys(points))restPoints[key]=group.worldToLocal(bones[key].getWorldPosition(new THREE.Vector3()));
    animate(0, 0);
    return group;
  }

  const loader = new THREE.GLTFLoader();
  const ready = new Promise((resolve, reject) => {
    if (window.colossalTitanGLB) {
      const packed = atob(window.colossalTitanGLB);
      const bytes = new Uint8Array(packed.length);
      for (let i = 0; i < bytes.length; i++) bytes[i] = packed.charCodeAt(i);
      loader.parse(bytes.buffer, '', resolve, reject);
    } else {
      loader.load('rumbling-assets/titan.glb', resolve, undefined, reject);
    }
  }).then(prepare);
  return { group, weakPoint, points, restPoints, animate, ready };
};
