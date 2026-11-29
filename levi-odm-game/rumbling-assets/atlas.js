function createScoutAtlas(world, field, finale, flight, travel, track, rest, close) {
  const byId = id => document.getElementById(id);
  const panel = byId('atlas'), map = byId('atlasMap'), ctx = map.getContext('2d');
  const bounds = world.bounds, sites = world.namedSites;
  const shifters = field.actors.filter(actor => actor.isShifter);
  const list = byId('huntList'), camps = byId('campList'), detail = byId('huntDetail');
  const colors = { titan: '#eaaa78', vial: '#ffe071', eren: '#ff8776', normal: '#99a48f', abnormal: '#c29cce' };
  const directions = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  let selected = null;

  function project(p) {
    const scale = Math.min((map.width - 40) / (bounds.maxX - bounds.minX), (map.height - 48) / (bounds.maxZ - bounds.minZ));
    return { x: map.width / 2 + (p.x - (bounds.minX + bounds.maxX) / 2) * scale,
      y: map.height / 2 + (p.z - (bounds.minZ + bounds.maxZ) / 2) * scale };
  }
  function bearing(from, to) {
    const dx = to.x - from.x, dz = to.z - from.z;
    const index = (Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8;
    const metres = Math.round(Math.hypot(dx, dz));
    return metres ? directions[index] + ' ' + metres + ' m' : '현재 위치';
  }
  function entry(actor, index) {
    const drop = field.drops.find(vial => vial.id === actor.id);
    const done = field.collected.has(actor.id);
    const point = done ? null : drop?.point || (actor.alive ? actor.center : null);
    const type = drop ? 'vial' : 'titan';
    return { id: actor.id, name: actor.name, number: index + 1, type, point, done,
      state: done ? '회수 완료' : drop ? '척수액 회수 대기' : actor.alive ? '활동 중' : '토벌 완료' };
  }
  function entries() {
    const result = shifters.map(entry);
    if (finale.active) result.push({ id: 'eren', name: '에렌 예거', number: '!', type: 'eren', point: finale.enemy.center, state: '땅울림 진행 중' });
    return result;
  }
  function objective(id) {
    if (id === 'eren' && finale.active) return { label: '동료 합류 · 에렌', point: finale.enemy.nape };
    const actor = shifters.find(a => a.id === id);
    if (!actor) return null;
    const e = entry(actor, shifters.indexOf(actor));
    if (!e.point) return null;
    return { label: e.name + (e.type === 'vial' ? ' 척수액 · 접근하여 회수' : ''), point: e.point };
  }
  function area(p) {
    const landmarks = [...sites, ...(world.exteriorRegions || [])];
    let nearest = null, best = Infinity;
    for (const site of landmarks) {
      const distance = Math.hypot(site.x - p.x, site.z - p.z);
      if (distance < best) { best = distance; nearest = site; }
    }
    return nearest ? nearest.name + '에서 ' + bearing(nearest, p) : '';
  }
  function circle(x, y, r, fill) {
    ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  function draw(records) {
    ctx.fillStyle = '#1c2926'; ctx.fillRect(0, 0, map.width, map.height);
    ctx.lineWidth = 1; ctx.strokeStyle = '#32403a';
    for (let x = 0; x < map.width; x += 38) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, map.height); ctx.stroke(); }
    for (let y = 0; y < map.height; y += 38) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(map.width, y); ctx.stroke(); }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.strokeStyle = '#9e9e82'; ctx.lineWidth = 2; ctx.beginPath();
    for (const s of world.wallSegments) { const a = project(s.a), b = project(s.b); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    ctx.stroke(); ctx.font = '13px sans-serif'; ctx.fillStyle = '#b9bda7';
    for (const w of world.walls) { const p = project({ x: w.x, z: w.z - w.radius }); ctx.fillText(w.name, p.x + 6, p.y + 15); }
    for (const site of sites) { const p = project(site); ctx.fillStyle = '#91b9aa'; ctx.fillRect(p.x - 3, p.y - 3, 6, 6); }
    for (const a of field.actors) {
      if (!a.alive || a.isShifter) continue;
      const p = project(a.center); circle(p.x, p.y, 2.8, a.kind === 'abnormal' ? colors.abnormal : colors.normal);
    }
    const player = project(flight.pos), current = records.find(e => e.id === selected && e.point);
    if (current) {
      const p = project(current.point); ctx.save(); ctx.strokeStyle = '#f3d899aa'; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(player.x, player.y); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.restore();
    }
    ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const e of records) {
      if (!e.point) continue;
      const p = project(e.point), color = colors[e.type];
      if (e.id === selected) { ctx.strokeStyle = '#fff4c9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 14.5, 0, Math.PI * 2); ctx.stroke(); }
      if (e.type === 'vial') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.PI / 4); ctx.fillStyle = color; ctx.fillRect(-8.2, -8.2, 16.4, 16.4); ctx.restore();
      } else circle(p.x, p.y, 10.3, color);
      ctx.fillStyle = '#17221d'; ctx.fillText(e.number, p.x, p.y + .7);
    }
    ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(-flight.yaw);
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6); ctx.closePath();
    ctx.fillStyle = '#e4fff7'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = '#28433a'; ctx.stroke(); ctx.restore();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#d2d7c2'; ctx.fillText('N ↑', 16, 23);
  }
  function choose(id) {
    selected = id; track(id); renderHunts();
  }
  function renderHunts() {
    const records = entries(), active = records.find(e => e.id === selected && e.point);
    list.replaceChildren();
    for (const e of records) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.target = e.id; b.disabled = !e.point;
      b.classList.toggle('picked', !!active && e.id === active.id);
      b.setAttribute('aria-pressed', String(!!active && e.id === active.id));
      b.setAttribute('aria-label', e.number + ' ' + e.name + ' ' + e.state);
      const number = document.createElement('span'), name = document.createElement('span');
      number.className = 'huntNumber ' + e.type; number.textContent = e.done ? '✓' : e.number;
      name.textContent = e.name; b.append(number, name);
      if (e.type === 'vial' || e.done) { const status = document.createElement('small'); status.textContent = e.done ? '회수 완료' : '척수액'; b.append(status); }
      b.onclick = () => { choose(e.id); list.querySelector('[data-target="' + e.id + '"]')?.focus({ preventScroll: true }); };
      list.append(b);
    }
    if (active) {
      const headline = document.createElement('strong'), location = document.createElement('span');
      headline.textContent = active.name + ' · ' + active.state;
      location.textContent = '내 위치에서 ' + bearing(flight.pos, active.point) + '　|　' + area(active.point);
      detail.replaceChildren(headline, location);
    } else detail.textContent = field.collected.size === 9 ? '아홉 거인의 척수액을 모두 회수했습니다.' : '지도 번호나 목록에서 추적할 거인을 선택하세요.';
    byId('atlasCount').textContent = field.collected.size + ' / 9'; draw(records);
  }
  map.addEventListener('click', event => {
    const rect = map.getBoundingClientRect(), scaleX = map.clientWidth / map.width, scaleY = map.clientHeight / map.height;
    const x = event.clientX - rect.left - map.clientLeft, y = event.clientY - rect.top - map.clientTop;
    let closest = null, distance = Infinity;
    for (const e of entries()) {
      if (!e.point) continue;
      const p = project(e.point), d = Math.hypot(x - p.x * scaleX, y - p.y * scaleY);
      if (d < distance && d < Math.max(12, 12 * scaleX)) { closest = e; distance = d; }
    }
    if (closest) choose(closest.id);
  });
  for (const site of sites) {
    if (!site.travel) continue;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = site.name;
    b.onclick = () => { travel(site); close(); }; camps.append(b);
  }
  byId('rest').onclick = () => { rest(); close(); };
  byId('atlasClose').onclick = close;
  return { open() { panel.hidden = false; renderHunts(); }, hide() { panel.hidden = true; },
    setTracked(id) { selected = id; }, objective, bearing };
}
