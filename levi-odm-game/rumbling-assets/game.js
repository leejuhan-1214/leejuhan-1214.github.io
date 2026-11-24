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
    const scene=new T.Scene(), cam=new T.PerspectiveCamera(59,1,.12,680);
    const world=buildDistrict(T,scene), hero=createLevi(T), titan=createColossal(T);
    scene.add(hero.group,titan.group);
    const centre=V(0,0,-62), cameraFocus=V();
    titan.group.position.copy(centre);hero.group.scale.setScalar(1.60/1.85);
    const keys=new Set(), stick={x:0,z:0};
    let mode='brief', returnMode='brief', renderTime=0, last=0, modelReady=false, messageTime=0;
    let stickId=null, drag=null, lookUntil=0, muted=false, audioContext=null, uiClock=0;
    let aim=null, hitFlash=0, resultDelay=0, wind=null, shadowTick=0, slowFrames=0;
    let focusEnemy=false;
    const cursor=new T.Vector2(), lastPointer=new T.Vector2();
    let hasMousePoint=false;
    function paintCursor(){
      $('hud').style.setProperty('--aim-x',((cursor.x+1)*50)+'%');
      $('hud').style.setProperty('--aim-y',((1-cursor.y)*50)+'%');
    }
    function centerAim(){hasMousePoint=false;cursor.set(0,0);paintCursor();}
    function aimAtClient(x,y){
      const rect=canvas.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      hasMousePoint=true;lastPointer.set(x,y);
      cursor.set(clamp((x-rect.left)/rect.width*2-1,-1,1),clamp(1-(y-rect.top)/rect.height*2,-1,1));
      paintCursor();
    }
    const boss=createBoss(T,scene,titan,centre,banner), nape=boss.nape;
    const flight=createFlight(T,world,nape,{onMessage:banner,onSound:sound,onFinish:finish},boss);
    const findTarget=createWireSight(T,world,boss),drawMap=createTacticalMap($('radar'),world);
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
      const notes={hook:[800,140,.18],slash:[650,110,.17],hit:[160,43,.32],warn:[260,520,.3],steam:[110,40,.46],hurt:[150,48,.37],win:[440,880,.55],lose:[170,40,.55],start:[330,630,.24]};
      const [a,b,d]=notes[type]||[420,200,.14],c=audioContext,o=c.createOscillator(),g=c.createGain();
      o.type=['slash','hook','steam'].includes(type)?'sawtooth':'triangle';
      o.frequency.setValueAtTime(a,c.currentTime);o.frequency.exponentialRampToValueAtTime(b,c.currentTime+d);
      g.gain.setValueAtTime(.045,c.currentTime);g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+d);
      o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+d);
    }
    $('audio').onclick=()=>{muted=!muted;$('audio').textContent=muted?'소리 끔':'소리 켬';$('audio').setAttribute('aria-pressed',String(!muted));if(!muted){unlockAudio();sound('start');}};
    function banner(msg,secs=2){$('alert').textContent=msg;messageTime=secs;}
    function drawHUD(){
      $('hp').value=flight.hp;$('gas').value=flight.gas;$('hpN').textContent=Math.ceil(flight.hp);$('gasN').textContent=Math.ceil(flight.gas);
      $('time').textContent=[Math.floor(flight.elapsed/60),Math.floor(flight.elapsed%60)].map(n=>String(n).padStart(2,'0')).join(':');
      const health=clamp(boss.hp/boss.maxHp*100,0,100);
      $('bossBar').style.width=health+'%';$('bossBar').parentElement.setAttribute('aria-valuenow',Math.round(health));
      $('objective').textContent=boss.status;drawMap(flight,boss);
    }
    function setMode(next){
      mode=next;$('game').dataset.mode=next;
      $('brief').hidden=$('briefFoot').hidden=next!=='brief';$('hud').hidden=next!=='play'&&next!=='pause';
      $('pause').hidden=next!=='play';$('menu').hidden=next!=='pause'&&next!=='result';
      if(next!=='play'){
        if(wind)wind.gain.setTargetAtTime(0,audioContext.currentTime,.06);
        keys.clear();stick.x=stick.z=0;stickId=null;$('stick').firstElementChild.style.transform='';drag=null;
      }
    }
    function showMenu(kind){
      if(mode==='result')return;if(mode!=='pause')returnMode=mode;setMode('pause');
      $('menuKicker').textContent='조사병단 · 작전본부';$('menuRestart').hidden=returnMode!=='play';
      $('menuGuide').hidden=kind!=='pause';
      const content={
        help:['입체기동 조작','<dl><div><dt>이동 · 공중 선회</dt><dd>WASD / 터치 스틱</dd></div><div><dt>와이어 조준</dt><dd>마우스로 표적 가리키기</dd></div><div><dt>시점 회전</dt><dd>오른쪽 버튼 드래그 · 방향키 / 터치 드래그</dd></div><div><dt>와이어 발사 · 해제</dt><dd>E / 왼쪽 클릭 / 와이어</dd></div><div><dt>새 표적으로 와이어 교체</dt><dd>Q / 교체</dd></div><div><dt>가스 가속</dt><dd>Space 길게 / 가속</dd></div><div><dt>참격</dt><dd>F / 오른쪽 클릭 / 참격</dd></div><div><dt>일시정지</dt><dd>Esc / P</dd></div></dl><p>표식이 뜬 곳에 와이어를 걸고 A·D로 원호를 그리세요. 줄을 놓으면 관성으로 날아갑니다. 팔다리를 베어 빈틈을 만들거나 속도를 실어 목덜미를 노리세요. 착지하면 가스가 회복됩니다.</p>'],
        credits:['제작 출처','<p>초대형 거인 모델은 Sidaivan의 <a href="https://sketchfab.com/3d-models/colossal-titan-e031a57fd4bf411f8e893361676b4544" target="_blank" rel="noopener noreferrer">Colossal Titan</a>입니다. <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>에 따라 크기와 텍스처를 조정하고 전투 동작을 추가했습니다.</p><p id="pilotCredit"></p><p>시간시나 시가지 · Three.js 기반 실시간 렌더링</p>'],
        pause:['작전 일시정지','<p>현재 위치에서 작전을 이어갈 수 있습니다.</p>']
      }[kind];
      $('menuTitle').textContent=content[0];$('menuBody').innerHTML=content[1];$('menuContinue').innerHTML=(returnMode==='play'?'작전 계속':'돌아가기')+' <span>→</span>';$('menuContinue').focus();
      if(kind==='credits' && hero.credit){
        const p=$('pilotCredit'),link=document.createElement('a'),lic=document.createElement('a');
        link.href=hero.credit.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=hero.credit.title;
        lic.href=hero.credit.licenseUrl;lic.target='_blank';lic.rel='noopener noreferrer';lic.textContent=hero.credit.license;
        p.append('리바이 모델 · '+hero.credit.author+' / ',link,' · ',lic,'. 게임에 맞게 크기와 재질, 움직임을 조정했습니다.');
      }
      if(kind==='help'){
        const row=document.createElement('div');row.innerHTML='<dt>거인 주시 · 해제</dt><dd>R / 미니맵 터치</dd>';$('menuBody').querySelector('dl').appendChild(row);
      }
    }
    function closeMenu(){setMode(returnMode);canvas.focus({preventScroll:true});}
    function finish(win,why){
      drawHUD();setMode('result');$('menuKicker').textContent='작전 결과';$('menuTitle').textContent=win?'토벌 성공':'작전 실패';
      drawEffects(0,flight,false);
      $('menuBody').textContent=why+'  ·  유효타 '+flight.hits+'회  ·  교전 시간 '+$('time').textContent;
      resultDelay=win?1.55:.35;$('menu').hidden=true;
      $('menuContinue').innerHTML='다시 출격 <span>→</span>';$('menuRestart').hidden=$('menuGuide').hidden=true;sound(win?'win':'lose');
    }
    function start(){
      if(!modelReady)return;unlockAudio();keys.clear();boss.reset();flight.reset();lookUntil=0;hitFlash=0;aim=null;
      centerAim();setFocus(false);setMode('play');drawHUD();cameraView(1,true);
      banner(matchMedia('(pointer:coarse)').matches?'표식에 와이어를 걸고 스틱으로 선회하세요':'마우스로 지붕이나 거인을 가리킨 뒤 클릭해 와이어를 거세요',3.2);
      sound('start');canvas.focus({preventScroll:true});
    }
    $('start').onclick=start;$('pause').onclick=()=>showMenu('pause');$('info').onclick=()=>showMenu('help');$('credits').onclick=()=>showMenu('credits');
    $('menuContinue').onclick=()=>mode==='result'?start():closeMenu();$('menuRestart').onclick=start;$('menuGuide').onclick=()=>showMenu('help');
    const drawEffects=createMissionEffects(T,scene,hero.group,centre,boss);
    function setFocus(enabled){
      focusEnemy=enabled;$('focusBoss').setAttribute('aria-pressed',String(enabled));
      $('focusBoss').lastElementChild.textContent=enabled?'거인 주시 중':matchMedia('(pointer:coarse)').matches?'거인 주시':'R · 거인 주시';
    }
    function followPoint(){
      const dx=flight.pos.x-centre.x,dz=flight.pos.z-centre.z;
      if(dx*boss.front.x+dz*boss.front.z<-.55)return nape;
      const side=dx*boss.front.z-dz*boss.front.x>=0?'leftShoulder':'rightShoulder';
      return boss.anchors.find(a=>a.id===side).point;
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
        const wall=(sample.z< -98.55 && sample.y<32.6)||(Math.abs(sample.x)>99.7 && sample.y<30.8);
        if(wall || world.blocks.some(b=>Math.abs(sample.x-b.x)<b.halfX&&Math.abs(sample.z-b.z)<b.halfZ&&sample.y<b.top-(b.roofRise||0)*Math.min(1,Math.abs(sample.z-b.z)/b.halfZ)+.2)){
          desired.lerpVectors(focus,desired,Math.max(.12,(i-1)/7));break;
        }
      }
      const target=focus.clone().addScaledVector(forward,10).addScaledVector(right,.55);
      target.y+=10*Math.tan(pitch)+.8;
      if(watch)target.copy(watch);
      if(snap){cam.position.copy(desired);cameraFocus.copy(target);}
      else{cam.position.lerp(desired,1-Math.exp(-13*dt));cameraFocus.lerp(target,1-Math.exp(-15*dt));}
      if(cam.position.y<32.6)cam.position.z=Math.max(cam.position.z,-98.5);
      if(cam.position.y<30.8)cam.position.x=clamp(cam.position.x,-99.6,99.6);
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
      if(mode!=='pause'&&mode!=='result'){
        renderTime+=dt;boss.update(dt,renderTime,flight,mode==='play');
        if(mode==='play'){
          const input={side:Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+stick.x,
            fore:Number(keys.has('KeyW'))-Number(keys.has('KeyS'))+stick.z,
            boost:keys.has('Space'),turn:Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')),
            manualLook:!!drag||now<lookUntil};
          flight.pitch=clamp(flight.pitch+(Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown')))*1.25*dt,-1.1,1.18);
          flight.step(dt,input);
          messageTime-=dt;if(messageTime<=0)$('alert').textContent=flight.inRange()?'F · 목덜미 참격':'';
          uiClock-=dt;if(uiClock<=0){uiClock=.09;drawHUD();}
        }
        cameraView(dt);visuals(dt);
      } else if(mode==='result' && resultDelay>0){
        renderTime+=dt;boss.update(dt,renderTime,flight,false);resultDelay-=dt;
        if(resultDelay<=0){$('menu').hidden=false;$('menuContinue').focus();}
      }
      if(mode!=='pause' && (mode!=='result'||resultDelay>0)){
        shadowTick-=dt;if(shadowTick<=0){renderer.shadowMap.needsUpdate=true;shadowTick=renderer.getPixelRatio()<.85 ? .22 : .10;}
        renderer.render(scene,cam);
      }
      requestAnimationFrame(frame);
    }
    function resize(){renderer.setSize(stage.clientWidth,stage.clientHeight,false);cam.aspect=stage.clientWidth/Math.max(1,stage.clientHeight);cam.updateProjectionMatrix();if(hasMousePoint)aimAtClient(lastPointer.x,lastPointer.y);if(mode==='pause'||mode==='result')renderer.render(scene,cam);}
    window.addEventListener('resize',resize);resize();
    function look(dx,dy){if(focusEnemy && Math.abs(dx)+Math.abs(dy)>2)setFocus(false);flight.yaw-=dx*.0036;flight.pitch=clamp(flight.pitch-dy*.0032,-1.1,1.18);lookUntil=performance.now()+80;}
    function shoot(swap=false){
      if(mode!=='play')return;
      cam.updateMatrixWorld();const target=findTarget(cam,flight,cursor);
      if(swap)flight.switchHook(target);else flight.grapple(target);
    }
    canvas.addEventListener('pointerdown',e=>{
      if(mode!=='play'||drag)return;
      const touch=e.pointerType==='touch';
      if(touch)centerAim();else aimAtClient(e.clientX,e.clientY);
      if(!touch && e.button===0){shoot();return;}
      if(!touch && e.button!==2)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,total:0,touch};canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      if(mode!=='play')return;
      if(e.pointerType!=='touch')aimAtClient(e.clientX,e.clientY);
      if(!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.total+=Math.hypot(dx,dy);
      if(drag.total>=4)look(dx,dy);
      drag.x=e.clientX;drag.y=e.clientY;
    });
    canvas.addEventListener('pointerup',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      if(drag.total<4){if(drag.touch)shoot();else flight.cut();}
      drag=null;
    });
    canvas.addEventListener('pointercancel',()=>{drag=null;});canvas.addEventListener('contextmenu',e=>e.preventDefault());
    function key(e,down){
      if(down&&!e.repeat&&(e.code==='Escape'||e.code==='KeyP')){if(mode==='play')showMenu('pause');else if(mode==='pause')closeMenu();return;}
      if(mode!=='play')return;
      if(down && !e.repeat && e.code==='KeyR'){setFocus(!focusEnemy);return;}
      if(down && focusEnemy && e.code.startsWith('Arrow'))setFocus(false);
      if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyE','KeyF'].includes(e.code))e.preventDefault();
      if(down){keys.add(e.code);if(!e.repeat&&e.code==='KeyE')shoot();if(!e.repeat&&e.code==='KeyQ')shoot(true);if(!e.repeat&&e.code==='KeyF')flight.cut();}else keys.delete(e.code);
    }
    window.addEventListener('keydown',e=>key(e,true));window.addEventListener('keyup',e=>key(e,false));
    window.addEventListener('blur',()=>{if(mode==='play')showMenu('pause');});
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')showMenu('pause');});
    $('touchWire').onclick=()=>{centerAim();shoot();};$('touchSwap').onclick=()=>{centerAim();shoot(true);};$('touchCut').onclick=()=>flight.cut();
    const boostBtn=$('touchBoost');boostBtn.onpointerdown=e=>{boostBtn.setPointerCapture(e.pointerId);keys.add('Space');};
    boostBtn.onpointerup=boostBtn.onpointercancel=()=>keys.delete('Space');
    const pad=$('stick');
    function stickMove(e){if(e.pointerId!==stickId)return;const r=pad.getBoundingClientRect();stick.x=clamp((e.clientX-r.left-r.width*.5)/35,-1,1);stick.z=clamp((r.top+r.height*.5-e.clientY)/35,-1,1);pad.firstElementChild.style.transform='translate('+stick.x*24+'px,'+(-stick.z*24)+'px)';}
    pad.onpointerdown=e=>{stickId=e.pointerId;pad.setPointerCapture(stickId);stickMove(e);};pad.onpointermove=stickMove;
    pad.onpointerup=pad.onpointercancel=()=>{stickId=null;stick.x=stick.z=0;pad.firstElementChild.style.transform='';};
    Promise.all([titan.ready,hero.ready]).then(()=>{
      boss.update(0,0,flight,false);modelReady=true;
      $('start').disabled=false;$('start').innerHTML='작전 시작 <span>→</span>';
    }).catch(err=>fault('캐릭터 모델을 불러오지 못했습니다. rumbling-assets 폴더를 확인해 주세요.',err));
    cameraView(0,true);requestAnimationFrame(frame);
  }
})();
