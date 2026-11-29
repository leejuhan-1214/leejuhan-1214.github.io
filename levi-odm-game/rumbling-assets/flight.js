/* World units are metres. The pilot faces -Z at yaw zero; positive pitch looks up. */
function createFlight(THREE, world, nape, callbacks = {}, boss) {
  const vec = () => new THREE.Vector3();
  const pos = vec(), vel = vec(), previous = vec(), heading = vec(), toward = vec();
  const anchorVelocity = vec(), normal = vec(), view = vec(), blade = vec(), right = vec();
  const clamp = THREE.MathUtils.clamp;
  const message = (text, seconds = 1.35) => callbacks.onMessage?.(text, seconds);
  const sound = name => callbacks.onSound?.(name);
  const cableMax = 124, cutDuration = .44, maxBandages = 3;
  let ended, cutStart, hitThisCut, boostPressed, invulnerableUntil;
  const s = {
    pos, vel, maxCableLength: cableMax, maxBandages, reset, step, grapple, switchHook, cut, takeDamage,
    useBandage, resupply, inRange
  };

  function reset() {
    pos.set(0, 22.03, 52); vel.set(0, 0, 0);
    previous.copy(pos); ended = false; cutStart = -1; hitThisCut = false;
    boostPressed = false; invulnerableUntil = 0;
    Object.assign(s, {yaw: 0, pitch: .205, facing: 0, elapsed: 0, hits: 0,
      grounded: true, boost: false, hook: null, attack: 0, hurtFlash: 0, steamPulse: 0});
    resupply();
  }
  function resupply() { s.hp = 100; s.gas = 100; s.bandages = maxBandages; }
  function useBandage() {
    if (ended || s.hp <= 0) return false;
    if (s.hp >= 100) { message('체력이 가득 찼습니다.'); return false; }
    if (s.bandages <= 0) { message('붕대가 없습니다. 원정 지도에서 야영해 보급하세요.', 3); return false; }
    const restored = Math.min(35, 100 - s.hp);
    s.hp += restored; s.bandages--;
    sound('heal'); message('붕대 사용 · 체력 +' + Math.round(restored), 2);
    return true;
  }
  function finish(win, reason) {
    if (ended) return;
    ended = true; s.hook = null; s.boost = false;
    callbacks.onFinish?.(win, reason);
  }

  // The hook owns its rope length. A moving skeletal anchor remains attached to its joint.
  function attach(target) {
    if (ended) return false;
    const p = target?.point;
    if (!p || !Number.isFinite(p.x + p.y + p.z)) {
      message('지붕, 성벽 또는 거인에 조준하세요'); return false;
    }
    const distance = Math.hypot(p.x-pos.x, p.y-pos.y-1.05, p.z-pos.z);
    if (distance > cableMax || distance < 1.5) {
      message(distance > cableMax ? '와이어 사거리 밖입니다' : '다른 고정점을 조준하세요'); return false;
    }
    if (s.gas < 2.5) { message('가스 부족 · 지면이나 지붕에서 충전'); return false; }
    const type = target.type || target.kind || 'roof';
    const point = type === 'titan' ? p : new THREE.Vector3(p.x, p.y, p.z);
    s.hook = {type, actor:target.actor, id: target.id, label: target.label, point, previousPoint: vec().copy(point),
      length: distance, tension: 0};
    if (s.grounded) { vel.y = Math.max(vel.y, 11); s.grounded = false; }
    s.gas -= 2.5;
    sound('hook');
    return true;
  }
  function grapple(target) {
    if (ended) return false;
    if (s.hook) { s.hook = null; sound('release'); return false; }
    return attach(target);
  }
  function switchHook(target) {
    // Keep the old cable until the new shot has a valid point to latch onto.
    return attach(target);
  }

  function inRange() {
    blade.copy(pos).y += 1.15;
    return !!boss?.canStrikeNape(blade);
  }
  function hitTest() {
    if (hitThisCut || !boss || ended) return;
    const planar = Math.cos(s.pitch);
    view.set(-Math.sin(s.yaw)*planar, Math.sin(s.pitch), -Math.cos(s.yaw)*planar);
    blade.copy(pos).y += 1.15;
    const contact = boss.strike(blade, vel, view);
    if (!contact || contact.zone === 'miss' || !(contact.damage > 0)) return;
    hitThisCut = true; s.hits++; sound('hit');
    message((contact.zone === 'nape' ? '목덜미 명중' : '부위 타격') + '  −' + Math.round(contact.damage), 1);
    if (contact.killed) s.hook=null;
  }
  function cut() {
    if (ended || s.elapsed-cutStart < cutDuration+.09) return;
    cutStart = s.elapsed; s.attack = .001; hitThisCut = false;
    sound('slash'); hitTest();
  }
  function takeDamage(amount, impulse, reason) {
    if (ended || s.elapsed < invulnerableUntil || !(amount > 0)) return false;
    invulnerableUntil = s.elapsed + .72; s.hp = Math.max(0, s.hp-amount); s.hurtFlash = .78;
    s.hook = null; s.grounded = false;
    if (impulse) vel.add(impulse);
    sound('hurt');
    if (s.hp === 0) finish(false, reason || '거인의 공격에 쓰러졌습니다.');
    else {
      if (reason) message(reason, 1.6);
      callbacks.onDamage?.();
    }
    return true;
  }

  function pushOutOfBuilding(block) {
    const dx = pos.x-block.x, dz = pos.z-block.z;
    const lx = block.halfX+.28, lz = block.halfZ+.28;
    const depthX = lx-Math.abs(dx), depthZ = lz-Math.abs(dz);
    if (depthX < depthZ) {
      const sign = Math.sign(dx) || Math.sign(previous.x-block.x) || 1;
      pos.x = block.x+sign*lx;
      if (vel.x*sign < 0) vel.x = 0;
    } else {
      const sign = Math.sign(dz) || Math.sign(previous.z-block.z) || 1;
      pos.z = block.z+sign*lz;
      if (vel.z*sign < 0) vel.z = 0;
    }
  }
  function resolveCity() {
    let floor = world.groundY;
    for (const block of world.blocksAt(pos.x,pos.z)) {
      if (Math.abs(pos.x-block.x) > block.halfX+.28 || Math.abs(pos.z-block.z) > block.halfZ+.28) continue;
      const rise = block.roofRise || 0, ridge = block.top+(rise ? .12 : 0);
      const surface = ridge-rise*Math.min(1,Math.abs(pos.z-block.z)/block.halfZ);
      const lastSurface = ridge-rise*Math.min(1,Math.abs(previous.z-block.z)/block.halfZ);
      if (previous.y >= lastSurface-.24 || pos.y >= surface) floor = Math.max(floor, surface);
      else pushOutOfBuilding(block);
    }
    s.grounded = pos.y <= floor+.04 && vel.y <= 0;
    if (s.grounded) { pos.y = floor+.03; vel.y = 0; }
    if(world.resolveWallCollision(pos,previous,vel))s.grounded=true;
    const bounds = world.bounds;
    const limitedX = clamp(pos.x,bounds.minX,bounds.maxX), limitedZ = clamp(pos.z,bounds.minZ,bounds.maxZ);
    if (pos.x !== limitedX) { pos.x = limitedX; vel.x = 0; }
    if (pos.z !== limitedZ) { pos.z = limitedZ; vel.z = 0; }
    if (pos.y > 88) { pos.y = 88; vel.y = Math.min(0,vel.y); }
  }
  function avoidBody() {
    const actor=boss.target;
    if(!actor || !actor.alive)return;
    const center=actor.center,front=actor.front,h=actor.height,nape=actor.nape;
    const height=pos.y-center.y;
    if(height<h*.13 || height>nape.y-center.y+h*.09)return;
    const neck=clamp((pos.y-(nape.y-h*.13))/(h*.10),0,1);
    const width=(actor.bodyRadius||h*.12)*(1-.55*neck);
    const depth=width*.62;
    right.set(front.z, 0, -front.x);
    const dx = pos.x-center.x, dz = pos.z-center.z;
    const x = dx*right.x+dz*right.z, z = dx*front.x+dz*front.z;
    const radius = Math.hypot(x/width, z/depth);
    if (radius >= 1) return;
    const edgeX = radius > .001 ? x/radius : width, edgeZ = radius > .001 ? z/radius : 0;
    pos.x = center.x+right.x*edgeX+front.x*edgeZ;
    pos.z = center.z+right.z*edgeX+front.z*edgeZ;
    normal.copy(right).multiplyScalar(edgeX/(width*width)).addScaledVector(front,edgeZ/(depth*depth)).normalize();
    const inward = vel.dot(normal);
    if (inward < 0) vel.addScaledVector(normal,-inward);
  }

  // A taut cable removes only motion away from its anchor. Tangential velocity survives.
  function constrainCable(dt) {
    const cable = s.hook;
    toward.copy(cable.point).sub(pos).y -= 1.05;
    const distance = toward.length();
    if (distance < .0001) return;
    toward.multiplyScalar(1/distance);
    const reelSpeed = s.gas > .05 ? (s.boost ? 30 : 19) : 0;
    const oldLength = cable.length;
    cable.length = Math.max(Math.min(oldLength,3.4),oldLength-reelSpeed*dt);
    const excess = distance-cable.length;
    cable.tension = clamp(excess/(dt*24)+.1,0,1);
    if (excess > 0) {
      const correction = Math.min(excess, 64*dt);
      pos.addScaledVector(toward,correction);
      const reel = (oldLength-cable.length)/dt;
      const radialSpeed = (vel.x-anchorVelocity.x)*toward.x +
        (vel.y-anchorVelocity.y)*toward.y + (vel.z-anchorVelocity.z)*toward.z;
      if (radialSpeed < reel) vel.addScaledVector(toward,Math.min(reel-radialSpeed, 125*dt+correction/dt));
    }
    if (distance > cableMax+6) { s.hook = null; message('사거리 초과 · 와이어 해제'); }
  }
  function integrate(dt, input, justBoosted) {
    const fore = clamp(Number(input.fore)||0,-1,1), side = clamp(Number(input.side)||0,-1,1);
    const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
    heading.set(-sn*fore+cs*side,0,-cs*fore-sn*side);
    if (heading.lengthSq() > 1) heading.normalize();
    previous.copy(pos);
    if (s.grounded && justBoosted && s.gas > 0) { vel.y = 12; s.grounded = false; }
    s.boost = !!input.boost && s.gas > .05;
    if (s.grounded && !s.hook && !s.boost) {
      const response = 1-Math.exp(-14*dt);
      vel.x += (heading.x*10-vel.x)*response;
      vel.z += (heading.z*10-vel.z)*response;
      vel.y -= 18*dt;
    } else {
      const drag = Math.exp(-dt*(s.boost ? .30 : .19));
      vel.multiplyScalar(drag);
      vel.addScaledVector(heading,(s.hook ? 30 : 18)*dt);
      vel.y -= 18*dt;
      if (s.boost) {
        // Forward boost follows the view elevation; strafing retains a lifting component.
        if (heading.lengthSq() < .002) heading.set(-sn,0,-cs);
        heading.normalize();
        const pitch = clamp(s.pitch,-.95,1.16);
        vel.addScaledVector(heading,49*Math.cos(pitch)*dt);
        vel.y += (23+53*Math.sin(pitch))*dt;
      }
      vel.clampLength(0, s.boost ? 61 : 55);
    }
    const gasRate = s.boost ? -12 : s.grounded && !s.hook ? 24 : 0;
    s.gas = clamp(s.gas+(gasRate-(s.hook && s.hook.length>3.5 ? 1.1 : 0))*dt,0,100);
    pos.addScaledVector(vel,dt);
    if (s.hook) constrainCable(dt);
    avoidBody(); resolveCity();
    const speedSq = vel.x*vel.x+vel.z*vel.z;
    const face = s.attack > 0 ? s.yaw : speedSq>2 ? Math.atan2(-vel.x,-vel.z) : s.yaw;
    s.facing += Math.atan2(Math.sin(face-s.facing),Math.cos(face-s.facing))*(1-Math.exp(-11*dt));
  }
  function step(dt, input={}) {
    if (ended || !Number.isFinite(dt) || dt <= 0) return;
    dt = Math.min(.16,dt); s.elapsed += dt;
    s.hurtFlash = Math.max(0,s.hurtFlash-dt);
    s.yaw -= (Number(input.turn)||0)*1.85*dt;
    const cutAge = s.elapsed-cutStart;
    s.attack = cutAge < cutDuration ? clamp(cutAge/cutDuration,.001,1) : 0;
    if (s.hook?.actor && !s.hook.actor.alive) s.hook = null;
    if (s.hook) {
      anchorVelocity.copy(s.hook.point).sub(s.hook.previousPoint).multiplyScalar(1/dt).clampLength(0,28);
      s.hook.previousPoint.copy(s.hook.point);
    } else anchorVelocity.set(0,0,0);
    const substeps = Math.ceil(dt*100), subdt = dt/substeps;
    for (let i=0; i<substeps && !ended; i++) {
      integrate(subdt,input,i===0 && !!input.boost && !boostPressed);
      if (!hitThisCut && s.attack > 0 && cutAge < .34) hitTest();
    }
    boostPressed = !!input.boost;
  }
  reset();
  return s;
}
