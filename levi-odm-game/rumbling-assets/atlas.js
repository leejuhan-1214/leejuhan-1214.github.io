function createScoutAtlas(world,field,finale,flight,travel,track,rest,close){
  const panel=document.getElementById('atlas'),map=document.getElementById('atlasMap'),ctx=map.getContext('2d');
  const bounds=world.bounds,sites=world.namedSites,targets=()=>field.actors.filter(a=>a.isShifter);
  const list=document.getElementById('huntList'),camps=document.getElementById('campList');
  let selected=null;
  function point(p){
    const scale=Math.min((map.width-36)/(bounds.maxX-bounds.minX),(map.height-38)/(bounds.maxZ-bounds.minZ));
    return {x:map.width/2+(p.x-(bounds.minX+bounds.maxX)/2)*scale,y:map.height/2+(p.z-(bounds.minZ+bounds.maxZ)/2)*scale,scale};
  }
  function dot(p,color,r){
    const a=point(p);ctx.fillStyle=color;ctx.beginPath();ctx.arc(a.x,a.y,r,0,Math.PI*2);ctx.fill();return a;
  }
  function drawMap(){
    ctx.fillStyle='#1c2926';ctx.fillRect(0,0,map.width,map.height);
    ctx.lineWidth=1;ctx.strokeStyle='#32403a';
    for(let x=0;x<map.width;x+=38){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,map.height);ctx.stroke();}
    for(let y=0;y<map.height;y+=38){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(map.width,y);ctx.stroke();}
    ctx.strokeStyle='#9e9e82';ctx.lineWidth=2;
    for(const s of world.wallSegments){const a=point(s.a),b=point(s.b);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
    ctx.font='13px sans-serif';ctx.fillStyle='#b9bda7';
    for(const w of world.walls){const p=point({x:w.x,z:w.z-w.radius});ctx.fillText(w.name,p.x+7,p.y+16);}
    for(const site of sites){const p=point(site);ctx.fillStyle='#91b9aa';ctx.fillRect(p.x-2.5,p.y-2.5,5,5);}
    for(const a of targets())if(!field.collected.has(a.id)){const p=dot(a.alive?a.center:a.origin,'#e6b16d',4.2);
      if(selected===a.id){ctx.strokeStyle='#fff4c9';ctx.beginPath();ctx.arc(p.x,p.y,9,0,Math.PI*2);ctx.stroke();}}
    for(const drop of field.drops)dot(drop.point,'#ffe465',6);
    if(finale.active)dot(finale.enemy.center,'#ff7161',8);
    dot(flight.pos,'#e1fff5',5);
    ctx.fillStyle='#d2d7c2';ctx.fillText('N ↑',16,23);
  }
  function render(){
    list.replaceChildren();camps.replaceChildren();
    targets().forEach(a=>{
      const done=field.collected.has(a.id),b=document.createElement('button');
      b.textContent=(done?'✓ ':'◇ ')+a.name;b.disabled=done;b.className=selected===a.id?'picked':'';
      b.onclick=()=>{selected=a.id;track(a.id);close();};list.append(b);
    });
    for(const site of sites){if(!site.travel)continue;const b=document.createElement('button');b.textContent=site.name;
      b.onclick=()=>{travel(site);close();};camps.append(b);}
    document.getElementById('atlasCount').textContent=field.collected.size+' / 9';
    drawMap();
  }
  document.getElementById('rest').onclick=()=>{rest();close();};
  document.getElementById('atlasClose').onclick=close;
  return {open(){panel.hidden=false;render();},hide(){panel.hidden=true;},setTracked(id){selected=id;}};
}
