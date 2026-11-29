// The flight controller faces local -Z; the shared Survey Corps skeleton faces +Z.
function createLevi(THREE) {
  const scout = window.ODMAllyModels.create('levi', THREE);
  const group = new THREE.Group();
  group.name = 'Levi_Ackerman';
  scout.group.rotation.y = Math.PI;
  group.add(scout.group);

  let time = 0;
  function animate(dt, state = {}) {
    const step = THREE.MathUtils.clamp(dt || 0, 0, .12);
    time = Number.isFinite(state.time) ? state.time : time + step;
    const attack = Math.sin(Math.PI * THREE.MathUtils.clamp(state.attack || 0, 0, 1));
    scout.animate(step, time, {
      speed: state.speed,
      airborne: state.airborne,
      hooked: state.hooked,
      boost: state.boost,
      attack
    });
  }

  const credit = {
    title: '리바이 · 전용 헤어, 조사병단 군복과 망토',
    author: 'Attack on Titan Tribute Game 2 Team',
    url: 'https://github.com/AoTTG-2/Aottg2-Unity4/tree/main/AssetBundle/Assets/MainAssets/Characters/Human',
    license: 'MIT',
    licenseUrl: 'https://github.com/AoTTG-2/Aottg2-Unity4/blob/main/LICENSE',
    changes: '리바이의 전용 머리 메시와 텍스처, 군복·망토·입체기동장치를 성인 체형에 맞췄습니다. 흰 크라바트를 만들고 망토와 손검에 입체기동 동작을 적용했습니다. 전신 바탕 메시의 출처는 아래 미카사 항목에 있습니다.'
  };
  animate(0);
  group.updateMatrixWorld(true);
  return {group, animate, ready: Promise.resolve(group), credit};
}
