/* Scene, HUD and input for the local ODM mission. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  function fault(message,error){$('fault').textContent=message;$('fault').hidden=false;console.error(error);}
  try{initialize();}catch(e){fault('3D 장면을 열 수 없습니다. 하드웨어 가속이 켜진 Edge 또는 Chrome에서 다시 열어 주세요.',e);}
  function initialize(){
    const T=THREE, V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), clamp=T.MathUtils.clamp;
    const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputEncoding=T.sRGBEncoding;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
    const canvas=renderer.domElement, stage=$('viewport');canvas.tabIndex=-1;stage.appendChild(canvas);
    const scene=new T.Scene(), cam=new T.PerspectiveCamera(59,1,.17,2800);
    const world=buildDistrict(T,scene),hero=createLevi(T),art=createTitanArt(T);
    const cameraFocus=V(),centre=V(0,0,-62),preview=art.make('colossal',0);
    preview.group.position.copy(centre);scene.add(hero.group,preview.group);hero.group.scale.setScalar(1.60/1.85);
    const keys=new Set(), stick={x:0,z:0};
    let mode='brief', returnMode='brief', renderTime=0, last=0, modelReady=false, messageTime=0;
    let stickId=null, drag=null, lookUntil=0, muted=false, audioContext=null, uiClock=0;
    let aim=null, hitFlash=0, resultDelay=0, wind=null, shadowTick=0, slowFrames=0;
    let focusEnemy=false;
    const cursor=new T.Vector2();
    const field=createEncounters(T,scene,world,art,onEvent),finale=createRumbling(T,scene,world,art,onEvent);
    const combat={get target(){return finale.targetNear(flight.pos,flight.hook?.actor)||field.target;},
      get anchors(){return finale.active?field.anchors.concat(finale.anchors):field.anchors;},
      get hp(){return this.target?.hp??0;},
      canStrikeNape(p){return finale.canStrikeNape(p)||field.canStrikeNape(p);},
      strike(p,v,d){const eren=finale.strike(p,v,d);return eren.damage?eren:field.strike(p,v,d);}
    };
    const flight=createFlight(T,world,V(),{onMessage:banner,onSound:sound,onFinish:finish,onDamage:save},combat);
    const findTarget=createWireSight(T,world,combat),drawMap=createTacticalMap($('radar'),world);
    const saveKey='levi-odm-expedition-1';
    let clock=8*60,saveTick=0,tracked='attack',started=false,unsafeSave=false;
    function readSave(){try{const value=JSON.parse(localStorage.getItem(saveKey));return value?.version===1?value:null;}catch{return null;}}
    const saved=readSave();
    let cleared=!!saved?.done;
    function save(){
      if(!started)return;
      // A rescued pilot starts at the home base with fresh supplies on the next load.
      const pilot=unsafeSave?{}:{pos:flight.pos.toArray(),yaw:flight.yaw,hp:flight.hp,bandages:flight.bandages};
      try{localStorage.setItem(saveKey,JSON.stringify({version:1,ids:[...field.collected],done:cleared,
        clock,tracked,march:finale.checkpoint(),...pilot}));}catch{}
    }
    function track(id){tracked=id;save();}
    function onEvent(e){
      banner(e.text||'',e.seconds||(e.type==='message'?2:4));
      if(e.type==='collected'){
        sound('hit');if(field.collected.size===9&&!finale.completed)finale.begin();
        if(field.collected.has(tracked))tracked=field.actors.find(a=>a.isShifter&&!field.collected.has(a.id))?.id||'eren';
        save();
      }
      if(e.type==='stopped'){cleared=true;sound('win');save();showMenu('victory');}
    }
    function warp(point){flight.pos.set(point.x,point.y||.05,point.z);flight.vel.set(0,0,0);flight.hook=null;flight.boost=false;flight.grounded=false;setFocus(false);cameraView(0,true);}
    function daylight(){return T.MathUtils.clamp((Math.sin((clock/1440-.25)*Math.PI*2)+.13)/.35,0,1);}
    function toAtlas(){if(mode!=='play')return;setMode('atlas');atlas.setTracked(tracked);atlas.open();}
    function closeAtlas(){atlas.hide();setMode('play');canvas.focus({preventScroll:true});requestMouse();}
    function travel(site){
      const rally=finale.active&&site.id==='rally';
      // Form up just beyond the tents so the column is visible on arrival.
      warp(rally?{...site.travel,z:site.travel.z+41}:site.travel);
      const goal=rally?finale.formationFocus:finale.active?finale.enemy.nape:field.actors.find(a=>a.id===tracked&&a.alive)?.nape;
      if(goal){const dx=goal.x-flight.pos.x,dz=goal.z-flight.pos.z;flight.yaw=Math.atan2(-dx,-dz);flight.pitch=clamp(Math.atan2(goal.y-flight.pos.y,Math.max(1,Math.hypot(dx,dz))),-.3,.65);cameraView(0,true);}
      flight.gas=100;save();banner(site.name+' 도착',2);
    }
    const atlas=createScoutAtlas(world,field,finale,flight,travel,track,()=>{clock=daylight()>.45?21*60:8*60;flight.resupply();world.updateSky(daylight(),renderTime);save();drawHUD();
      banner((daylight()>.45?'날이 밝았습니다':'해가 졌습니다 · 일반 거인 휴면')+' · 체력 100 · 붕대 3개',3);},closeAtlas);
    $('openAtlas').onclick=toAtlas;
    function requestMouse(){
      if(mode!=='play'||!matchMedia('(pointer:fine)').matches||document.pointerLockElement===canvas)return;
      try{canvas.requestPointerLock?.()?.catch?.(()=>{});}catch{}
    }
    function unlockAudio(){
      try{
        if(!audioContext){
          audioContext=new(window.AudioContext||window.webkitAudioContext)();
          const c=audioContext,buffer=c.createBuffer(1,c.sampleRate*2,c.sampleRate),data=buffer.getChannelData(0);
          let sample=0;for(let i=0;i<data.length;i++){sample=(sample+.035*(Math.random()*2-1))/.995;if(Math.abs(sample)>.7)sample*=.62;data[i]=sample;}
          const noise=c.createBufferSource(),low=c.createBiquadFilter();wind=c.createGain();wind.gain.value=0;
          noise.buffer=buffer;noise.loop=true;low.type='lowpass';low.frequency.value=640;noise.connect(low);low.connect(wind);wind.connect(c.destination);noise.start();
        }
        audioContext.resume().catch(()=>{});
      }catch{}
    }
    function sound(type){
      if(type==='hit')hitFlash=.38;
      if(muted||!audioContext||audioContext.state!=='running')return;
      const notes={heal:[420,670,.24],hook:[800,140,.18],slash:[650,110,.17],hit:[160,43,.32],warn:[260,520,.3],steam:[110,40,.46],hurt:[150,48,.37],win:[440,880,.55],lose:[170,40,.55],start:[330,630,.24]};
      const [a,b,d]=notes[type]||[420,200,.14],c=audioContext,o=c.createOscillator(),g=c.createGain();
      o.type=['slash','hook','steam'].includes(type)?'sawtooth':'triangle';
      o.frequency.setValueAtTime(a,c.currentTime);o.frequency.exponentialRampToValueAtTime(b,c.currentTime+d);
      g.gain.setValueAtTime(.045,c.currentTime);g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+d);
      o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+d);
    }
    $('audio').onclick=()=>{muted=!muted;$('audio').textContent=muted?'소리 끔':'소리 켬';$('audio').setAttribute('aria-pressed',String(!muted));if(!muted){unlockAudio();sound('start');}};
    function banner(msg,secs=2){$('alert').textContent=msg;messageTime=secs;}
    function bandage(){
      if(mode==='play' && flight.useBandage()){save();drawHUD();}
    }
    $('bandage').onclick=bandage;
    function drawHUD(){
      $('bandageN').textContent=flight.bandages;
      $('hp').value=flight.hp;$('gas').value=flight.gas;$('hpN').textContent=Math.ceil(flight.hp);$('gasN').textContent=Math.ceil(flight.gas);
      const hours=Math.floor(clock/60)%24,minutes=Math.floor(clock)%60;
      $('time').textContent=String(hours).padStart(2,'0')+':'+String(minutes).padStart(2,'0');
      $('dayLabel').textContent=daylight()>.45?'낮 · 정찰 중':'밤 · 일반 거인 휴면';
      $('chapter').textContent=finale.completed?'땅울림 저지 완료':finale.active?'땅울림 저지 · 미카사 / 아르민 / 장':'척수액 회수  '+field.collected.size+' / 9';
      const target=combat.target,near=target&&target.alive&&target.center.distanceTo(flight.pos)<135;
      $('enemyName').textContent=near?target.name:'자유 탐사';$('objective').textContent=near?target.status:'조사병단';
      const health=near?clamp(target.hp/target.maxHp*100,0,100):0;
      $('bossBar').style.width=health+'%';$('bossBar').parentElement.setAttribute('aria-valuenow',Math.round(health));
      const targetGoal=atlas.objective(tracked) || (finale.active ? atlas.objective('eren') : null);
      const nearbyDrop=field.drops.find(d=>d.point.distanceTo(flight.pos)<45 && d.id!==tracked);
      let instruction=targetGoal?targetGoal.label+' · '+atlas.bearing(flight.pos,targetGoal.point):'M · 원정 지도';
      if(nearbyDrop)instruction+='　|　주변 척수액 · '+atlas.bearing(flight.pos,nearbyDrop.point);
      $('bearing').textContent=instruction;
      drawMap(flight,combat);
    }
    function setMode(next){
      mode=next;$('game').dataset.mode=next;$('openAtlas').hidden=next!=='play';if(next!=='play'&&document.pointerLockElement===canvas)document.exitPointerLock();
      $('brief').hidden=$('briefFoot').hidden=next!=='brief';$('hud').hidden=next!=='play'&&next!=='pause';
      $('pause').hidden=next!=='play';$('menu').hidden=next!=='pause'&&next!=='result';
      if(next!=='play'){
        if(wind)wind.gain.setTargetAtTime(0,audioContext.currentTime,.06);
        keys.clear();stick.x=stick.z=0;stickId=null;$('stick').firstElementChild.style.transform='';drag=null;
      }
    }
    function showMenu(kind){
      if(mode==='atlas')return;
      if(mode==='result')return;if(mode!=='pause')returnMode=mode;setMode('pause');
      $('menuKicker').textContent='조사병단 · 작전본부';$('menuRestart').hidden=returnMode!=='play';
      $('menuGuide').hidden=kind!=='pause';
      $('menuRematch').hidden=!finale.completed||returnMode!=='play'||(kind!=='pause'&&kind!=='victory');
      $('menuRestart').textContent='거점으로 귀환';
      const content={
        victory:['땅울림 저지','<p>미카사, 아르민, 장과 함께 에렌을 저지했습니다. 원정 기록이 저장되었습니다.</p>'],
        help:['입체기동 조작','<dl><div><dt>이동 · 공중 선회</dt><dd>WASD / 스틱</dd></div><div><dt>바라보기 · 조준</dt><dd>마우스 이동 / 터치 드래그</dd></div><div><dt>와이어 연결 · 해제</dt><dd>왼쪽 클릭 / E</dd></div><div><dt>와이어 교체 · 가속</dt><dd>Q / Space</dd></div><div><dt>쌍검 참격</dt><dd>F / 오른쪽 클릭</dd></div><div><dt>붕대 · 체력 최대 35 회복</dt><dd>H / 붕대 버튼</dd></div><div><dt>지도 · 거점 이동 · 야영</dt><dd>M / 원정 지도</dd></div><div><dt>일시정지</dt><dd>Esc / P</dd></div></dl><p>지도에서 야영하면 체력과 가스를 모두 회복하고 붕대 3개를 보급합니다. 아홉 거인을 쓰러뜨린 뒤 땅에 떨어진 척수액에 다가가면 자동으로 회수합니다. 원정 기록은 이 브라우저에 저장됩니다.</p><p>최종전에서 에렌의 몸으로부터 빛줄기가 뻗으면 역대 거인이 나타납니다. 공격 예고를 피해 목덜미를 베거나, 동료들과 에렌에게 직접 접근하세요.</p>'],
        credits:['제작 출처','<p>초대형 거인 모델은 Sidaivan의 <a href="https://sketchfab.com/3d-models/colossal-titan-e031a57fd4bf411f8e893361676b4544" target="_blank" rel="noopener noreferrer">Colossal Titan</a>입니다. <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>에 따라 크기와 텍스처를 조정하고 전투 동작을 추가했습니다.</p><p id="pilotCredit"></p><p>땅울림에 소환되는 역대 거인은 아래 전퇴·턱·갑옷 거인의 메시를 바탕으로 뼈색 경화 갑주, 엄니와 무기를 추가한 형상입니다.</p><p>시간시나 시가지 · Three.js 기반 실시간 렌더링</p>'],
        pause:['작전 일시정지','<p>현재 위치에서 작전을 이어갈 수 있습니다.</p>']
      }[kind];
      $('menuTitle').textContent=content[0];$('menuBody').innerHTML=content[1];$('menuContinue').innerHTML=(returnMode==='play'?'작전 계속':'돌아가기')+' <span>→</span>';$('menuContinue').focus();
      if(kind==='credits' && hero.credit){
        const p=$('pilotCredit'),link=document.createElement('a'),lic=document.createElement('a');
        link.href=hero.credit.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=hero.credit.title;
        lic.href=hero.credit.licenseUrl;lic.target='_blank';lic.rel='noopener noreferrer';lic.textContent=hero.credit.license;
        p.append('리바이 모델 · '+hero.credit.author+' / ',link,' · ',lic,'. 게임에 맞게 크기와 재질, 움직임을 조정했습니다.');
      }
      if(kind==='credits'){for(const c of art.credits||[]){const p=document.createElement('p'),a=document.createElement('a'),l=document.createElement('a');a.href=c.url;a.textContent=c.title;a.target='_blank';a.rel='noopener noreferrer';l.href=c.licenseUrl;l.textContent=c.license;l.target='_blank';l.rel='noopener noreferrer';p.append(c.author+' · ',a,' · ',l,'. '+(c.changes||''));$('menuBody').append(p);}}
      if(kind==='help'){
        const row=document.createElement('div');row.innerHTML='<dt>거인 주시 · 해제</dt><dd>R / 미니맵 터치</dd>';$('menuBody').querySelector('dl').appendChild(row);
      }
    }
    function closeMenu(){setMode(returnMode);canvas.focus({preventScroll:true});if(mode==='play')requestMouse();}
    function finish(win,why){
      unsafeSave=true;save();setMode('result');$('menuKicker').textContent='조사병단 · 구조';
      $('menuTitle').textContent='구조대가 도착했습니다';$('menuBody').textContent=(why||'작전 중 부상')+' · 회수한 척수액은 보관됩니다.';
      $('menuContinue').textContent='시간시나에서 재출격';$('menuRestart').hidden=$('menuGuide').hidden=$('menuRematch').hidden=true;sound('lose');
    }
    function respawn(){
      flight.reset();unsafeSave=false;atlas.hide();setFocus(false);setMode('play');cameraView(0,true);requestMouse();save();drawHUD();
    }
    function start(){
      if(!modelReady)return;unlockAudio();flight.reset();field.setActive(true);preview.group.visible=false;
      if(saved){
        field.resetProgress(Array.isArray(saved.ids)?saved.ids:[]);
        clock=Number.isFinite(saved.clock)?((saved.clock%1440)+1440)%1440:480;
        tracked=typeof saved.tracked==='string'?saved.tracked:'attack';
        if(saved.pos?.length===3&&saved.pos.every(Number.isFinite)){
          const [x,y,z]=saved.pos,b=world.bounds;if(x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ&&y>=0&&y<130)flight.pos.set(x,y,z);
        }
        flight.yaw=Number.isFinite(saved.yaw)?saved.yaw:0;
        if(Number.isFinite(saved.hp)&&saved.hp>0)flight.hp=Math.min(100,saved.hp);
        if(Number.isInteger(saved.bandages))flight.bandages=clamp(saved.bandages,0,flight.maxBandages);
        const battleInProgress=field.collected.size===9&&(!cleared||Number.isFinite(saved.march?.distance));
        finale.resume(cleared&&!battleInProgress);if(battleInProgress)finale.begin(true,saved.march);
      }
      started=true;unsafeSave=false;setFocus(false);setMode('play');cameraView(0,true);drawHUD();
      banner('M · 원정 지도에서 거점을 선택하거나 성문 밖으로 출발하세요.',5);sound('start');canvas.focus({preventScroll:true});requestMouse();
    }
    $('start').onclick=start;$('pause').onclick=()=>showMenu('pause');$('info').onclick=()=>showMenu('help');$('credits').onclick=()=>showMenu('credits');
    $('menuContinue').onclick=()=>mode==='result'?respawn():closeMenu();$('menuRestart').onclick=respawn;$('menuGuide').onclick=()=>showMenu('help');
    $('menuRematch').onclick=()=>{
      if(!finale.completed||returnMode!=='play')return;
      finale.resume(false);finale.begin(true);tracked='eren';
      closeMenu();flight.resupply();travel(world.namedSites.find(site=>site.id==='rally'));drawHUD();
    };
    const drawEffects=createMissionEffects(T,scene,hero.group,centre,combat);
    function setFocus(enabled){
      focusEnemy=enabled;$('focusBoss').setAttribute('aria-pressed',String(enabled));
      $('focusBoss').lastElementChild.textContent=enabled?'거인 주시 중':matchMedia('(pointer:coarse)').matches?'거인 주시':'R · 거인 주시';
    }
    function followPoint(){
      const target=combat.target;
      return target?.alive?target.nape:null;
    }
    $('focusBoss').onclick=()=>{if(mode==='play')setFocus(!focusEnemy);};
    function cameraView(dt,snap=false){
      const briefing=mode==='brief'||(mode==='pause'&&returnMode==='brief');
      const speed=flight.vel.length();
      const angle=briefing && cam.aspect>1?51:61+Math.min(speed*.11,8);
      const fov=snap||briefing?angle:T.MathUtils.lerp(cam.fov,angle,1-Math.exp(-dt*6));
      if(Math.abs(cam.fov-fov)>.01){cam.fov=fov;cam.updateProjectionMatrix();}
      if(briefing){
        const narrow=cam.aspect<1;
        cam.position.set(narrow?-.85:-.52,narrow?23.5:23.26,narrow?57.4:55.15);
        cam.lookAt(narrow?2.2:-24,narrow?24:27,centre.z+14);return;
      }
      const f=flight,watch=focusEnemy && mode==='play'?followPoint():null;
      if(watch){
        const dx=watch.x-f.pos.x,dz=watch.z-f.pos.z,rot=Math.atan2(-dx,-dz)-f.yaw,k=1-Math.exp(-dt*11);
        f.yaw+=Math.atan2(Math.sin(rot),Math.cos(rot))*k;
        f.pitch+=(clamp(Math.atan2(watch.y-f.pos.y-1.5,Math.max(.25,Math.hypot(dx,dz))),-1.1,1.18)-f.pitch)*k;
      }
      const yaw=-f.yaw,pitch=f.pitch,forward=V(Math.sin(yaw),0,-Math.cos(yaw)),right=V(Math.cos(yaw),0,Math.sin(yaw));
      const focus=f.pos.clone().add(V(0,1.52,0)),range=3.65+Math.min(speed*.026,1.75);
      const desired=focus.clone().addScaledVector(forward,-range*Math.cos(pitch)).addScaledVector(right,.9);
      desired.y+=.56-range*Math.sin(pitch);
      for(let i=1;i<=7;i++){
        const sample=focus.clone().lerp(desired,i/7);
        const wall=world.cameraBlocked(sample);
        if(wall || world.blocksAt(sample.x,sample.z).some(b=>Math.abs(sample.x-b.x)<b.halfX&&Math.abs(sample.z-b.z)<b.halfZ&&sample.y<b.top-(b.roofRise||0)*Math.min(1,Math.abs(sample.z-b.z)/b.halfZ)+.2)){
          desired.lerpVectors(focus,desired,Math.max(.12,(i-1)/7));break;
        }
      }
      const target=focus.clone().addScaledVector(forward,10).addScaledVector(right,.55);
      target.y+=10*Math.tan(pitch)+.8;
      if(watch)target.copy(watch);
      if(snap){cam.position.copy(desired);cameraFocus.copy(target);}
      else{cam.position.lerp(desired,1-Math.exp(-13*dt));cameraFocus.lerp(target,1-Math.exp(-15*dt));}
      if(world.cameraBlocked(cam.position))cam.position.copy(desired);
      cam.position.y=Math.max(.3,cam.position.y);
      cam.lookAt(cameraFocus);
    }
    function visuals(dt){
      const f=flight;
      hero.group.position.copy(f.pos);hero.group.rotation.y=mode==='brief'?Math.PI-.40:f.facing;
      hero.animate(dt,{speed:Math.hypot(f.vel.x,f.vel.z),boost:f.boost,hooked:!!f.hook,attack:f.attack,airborne:!f.grounded,time:renderTime});
      drawEffects(dt,f,mode==='play');$('hurt').style.opacity=clamp(f.hurtFlash||0,0,.85);
      if(mode==='play'){
        cam.updateMatrixWorld();aim=findTarget(cam,f,cursor);$('marker').hidden=!aim;
        if(aim){
          const loc=aim.point.clone().project(cam);
          $('marker').hidden=loc.z>1||loc.z< -1||Math.abs(loc.x)>.99||Math.abs(loc.y)>.99;
          $('marker').style.left=(loc.x+1)*50+'%';$('marker').style.top=(1-loc.y)*50+'%';
          $('marker').classList.toggle('titan',aim.type==='titan');
          $('markerText').textContent=aim.label+' '+Math.round(aim.point.distanceTo(f.pos))+' m';
        }
        $('sight').classList.toggle('ready',!!aim);$('sight').classList.toggle('danger',f.inRange());
        $('wireState').textContent=f.inRange()?'목덜미 참격':f.hook?'연결 · '+f.hook.label:'';
        hitFlash=Math.max(0,hitFlash-dt);$('hitCue').style.opacity=Math.min(1,hitFlash*4);
        if(wind)wind.gain.setTargetAtTime(muted?0:Math.min(.25,f.vel.length()*.0028+(f.boost ? .075 : 0)),audioContext.currentTime,.12);
      }
    }
    function frame(now){
      const frameSeconds=Math.max(0,(now-(last||now))/1000);
      const dt=Math.min(.16,frameSeconds);last=now;
      if(!document.hidden && mode==='play'){
        slowFrames=frameSeconds>.042 ? slowFrames+1 : Math.max(0,slowFrames-1);
        if(slowFrames>=22 && renderer.getPixelRatio()>.78){
          renderer.setPixelRatio(Math.max(.76,renderer.getPixelRatio()-.16));slowFrames=0;
        }
      }
      if(mode==='brief'||mode==='play'){
        renderTime+=dt;if(mode==='brief')preview.animate(dt,renderTime,{speed:0});

        if(mode==='play'){
          clock=(clock+dt*3.4)%1440;const sunlight=daylight();world.updateSky(sunlight,renderTime);
          field.update(dt,renderTime,flight,sunlight>.45);
          if(mode==='play')finale.update(dt,renderTime,flight);
          const input={side:Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+stick.x,
            fore:Number(keys.has('KeyW'))-Number(keys.has('KeyS'))+stick.z,
            boost:keys.has('Space'),turn:Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')),
            manualLook:!!drag||now<lookUntil};
          flight.pitch=clamp(flight.pitch+(Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown')))*1.25*dt,-1.1,1.18);
          if(mode==='play')flight.step(dt,input);
          if(flight.hook?.id && flight.hook.actor?.alive===false)flight.hook=null;
          saveTick+=dt;if(saveTick>=4){saveTick=0;save();}

          messageTime-=dt;if(messageTime<=0)$('alert').textContent=flight.inRange()?'F · 목덜미 참격':'';
          uiClock-=dt;if(uiClock<=0){uiClock=.09;drawHUD();}
        }
        cameraView(dt);visuals(dt);
      }
      if(mode==='play'||mode==='brief'){
        shadowTick-=dt;if(shadowTick<=0){renderer.shadowMap.needsUpdate=true;shadowTick=renderer.getPixelRatio()<.85 ? .22 : .10;}
        renderer.render(scene,cam);
      }
      requestAnimationFrame(frame);
    }
    function resize(){renderer.setSize(stage.clientWidth,stage.clientHeight,false);cam.aspect=stage.clientWidth/Math.max(1,stage.clientHeight);cam.updateProjectionMatrix();if(mode==='pause'||mode==='result')renderer.render(scene,cam);}
    window.addEventListener('resize',resize);resize();
    function look(dx,dy){if(focusEnemy && Math.abs(dx)+Math.abs(dy)>2)setFocus(false);flight.yaw-=dx*.0036;flight.pitch=clamp(flight.pitch-dy*.0032,-1.1,1.18);lookUntil=performance.now()+80;}
    function shoot(swap=false){
      if(mode!=='play')return;
      cam.updateMatrixWorld();const target=findTarget(cam,flight,cursor);
      if(swap)flight.switchHook(target);else flight.grapple(target);
    }
    let lastMouse=null,wasLocked=false;
    document.addEventListener('pointerlockchange',()=>{
      const locked=document.pointerLockElement===canvas;
      if(wasLocked&&!locked&&mode==='play')showMenu('pause');wasLocked=locked;lastMouse=null;
    });
    document.addEventListener('mousemove',e=>{
      if(mode!=='play')return;
      if(document.pointerLockElement===canvas)look(e.movementX,e.movementY);
      else if(e.target===canvas){
        // Embedded browsers may deny pointer capture; mouse motion still turns the camera.
        if(lastMouse)look(e.clientX-lastMouse.x,e.clientY-lastMouse.y);
        lastMouse={x:e.clientX,y:e.clientY};
      }else lastMouse=null;
    });
    canvas.addEventListener('pointerleave',()=>{lastMouse=null;});
    canvas.addEventListener('pointerdown',e=>{
      if(mode!=='play')return;
      if(e.pointerType==='touch'){drag={id:e.pointerId,x:e.clientX,y:e.clientY,total:0};canvas.setPointerCapture(e.pointerId);return;}
      if(e.button===2)flight.cut();
      else if(e.button===0){requestMouse();shoot();}
    });
    canvas.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id||mode!=='play')return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.total+=Math.hypot(dx,dy);
      if(drag.total>=3)look(dx,dy);drag.x=e.clientX;drag.y=e.clientY;
    });
    canvas.addEventListener('pointerup',e=>{if(drag&&drag.id===e.pointerId){if(drag.total<4)shoot();drag=null;}});
    canvas.addEventListener('pointercancel',()=>drag=null);canvas.addEventListener('contextmenu',e=>e.preventDefault());
    function key(e,down){
      if(down&&!e.repeat && (e.code==='KeyM'||mode==='atlas'&&e.code==='Escape')){if(mode==='atlas')closeAtlas();else if(mode==='play')toAtlas();return;}
      if(down&&!e.repeat&&(e.code==='Escape'||e.code==='KeyP')){if(mode==='play')showMenu('pause');else if(mode==='pause')closeMenu();return;}
      if(mode!=='play')return;
      if(down && e.code==='KeyH'){e.preventDefault();if(!e.repeat)bandage();return;}
      if(down && !e.repeat && e.code==='KeyR'){setFocus(!focusEnemy);return;}
      if(down && focusEnemy && e.code.startsWith('Arrow'))setFocus(false);
      if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyE','KeyF'].includes(e.code))e.preventDefault();
      if(down){keys.add(e.code);if(!e.repeat&&e.code==='KeyE')shoot();if(!e.repeat&&e.code==='KeyQ')shoot(true);if(!e.repeat&&e.code==='KeyF')flight.cut();}else keys.delete(e.code);
    }
    window.addEventListener('keydown',e=>key(e,true));window.addEventListener('keyup',e=>key(e,false));
    window.addEventListener('blur',()=>{if(mode==='play')showMenu('pause');});
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')showMenu('pause');});
    $('touchWire').onclick=()=>{shoot();};$('touchSwap').onclick=()=>{shoot(true);};$('touchCut').onclick=()=>flight.cut();
    const boostBtn=$('touchBoost');boostBtn.onpointerdown=e=>{boostBtn.setPointerCapture(e.pointerId);keys.add('Space');};
    boostBtn.onpointerup=boostBtn.onpointercancel=()=>keys.delete('Space');
    const pad=$('stick');
    function stickMove(e){if(e.pointerId!==stickId)return;const r=pad.getBoundingClientRect();stick.x=clamp((e.clientX-r.left-r.width*.5)/35,-1,1);stick.z=clamp((r.top+r.height*.5-e.clientY)/35,-1,1);pad.firstElementChild.style.transform='translate('+stick.x*24+'px,'+(-stick.z*24)+'px)';}
    pad.onpointerdown=e=>{stickId=e.pointerId;pad.setPointerCapture(stickId);stickMove(e);};pad.onpointermove=stickMove;
    pad.onpointerup=pad.onpointercancel=()=>{stickId=null;stick.x=stick.z=0;pad.firstElementChild.style.transform='';};
    window.addEventListener('pagehide',save);
    Promise.all([art.ready,preview.ready,hero.ready]).then(()=>{
      modelReady=true;
      $('start').disabled=false;$('start').textContent=saved?'원정 이어하기':'원정 시작';
    }).catch(err=>fault('캐릭터 모델을 불러오지 못했습니다. rumbling-assets 폴더를 확인해 주세요.',err));
    cameraView(0,true);requestAnimationFrame(frame);
  }
})();
