const $=id=>document.getElementById(id);
// [분류, 피해, 발/초, 탄창, 장전초, 사거리, 반동, 탄퍼짐, 속도, 배율, 산탄, 이름들]
const F=[
['돌격소총',28,9,30,2.2,60,.014,.014,1,1.4,1,'Vanta,Kestrel,Ridge,Onyx,Talon,Harrier,Bastion,Comet,Sable,Argon'],
['기관단총',21,13,32,1.8,32,.010,.026,1.1,1.25,1,'Wasp,Flicker,Mako,Zip,Hornet,Pulse,Sprite,Viper'],
['산탄총',13,1.3,7,2.8,18,.05,.08,.98,1.15,8,'Breaker,Maul,Thud,Ram,Anvil,Quake'],
['저격총',95,.8,5,3,160,.07,.001,.88,4,1,'Longeye,Meridian,Polar,Zenith,Needle,Apex'],
['지정사수',48,3.5,15,2.4,100,.03,.005,.95,2.2,1,'Warden,Lancer,Heron,Scout,Arbiter'],
['경기관총',25,11,90,4.5,55,.016,.032,.82,1.3,1,'Grinder,Mammoth,Torrent,Bulwark'],
['권총',30,4.5,12,1.4,30,.022,.018,1.15,1.15,1,'Pip,Nova,Duke,Echo,Flint,Rook'],
['특수',60,2,8,2.6,45,.03,.012,1,1.5,1,'Railspike,Arcbow,Burstcore,Sunlance,Gravhammer']];
const W=[];
F.forEach((f,c)=>f[11].split(',').forEach((name,i,a)=>{const k=i/(a.length-1)-.5; // 같은 분류 안에서 화력↔연사 교환
W.push({name,type:f[0],c,dmg:Math.round(f[1]*(1+k*.3)),rate:f[2]*(1-k*.3),mag:Math.round(f[3]*(1-k*.25)),rel:f[4]*(1+k*.2),range:f[5],kick:f[6]*(1+k*.3),spread:f[7]*(1-k*.2),speed:f[8],zoom:f[9],pel:f[10]})}));

const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(75,innerWidth/innerHeight,.1,400),ren=new THREE.WebGLRenderer({antialias:true});
ren.setSize(innerWidth,innerHeight);ren.shadowMap.enabled=true;ren.toneMapping=THREE.ACESFilmicToneMapping;ren.toneMappingExposure=1.15;document.body.prepend(ren.domElement);
onresize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();ren.setSize(innerWidth,innerHeight)};
cam.rotation.order='YXZ';scene.add(cam);
const gunMesh=new THREE.Group();cam.add(gunMesh);
const mat=(color,map,m=.1,r=.8)=>new THREE.MeshStandardMaterial({color,map:map||null,metalness:m,roughness:r});
const part=(g,w,h,d,x,y,z,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o};
const dark=mat(0x20272e,null,.7,.35),tan=mat(0x8a7a5c);
const flash=new THREE.PointLight(0xffb347,0,9);flash.position.set(.3,-.2,-1.4);cam.add(flash);
const tex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');for(let i=0;i<128;i+=2)for(let j=0;j<128;j+=2){const v=200+Math.random()*55|0;x.fillStyle=`rgb(${v},${v},${v})`;x.fillRect(i,j,2,2)}x.strokeStyle='#777';x.lineWidth=3;x.strokeRect(0,0,128,128);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t})();
let fx=[],peer,conns=[],host,netT=0;
const online=()=>!!peer,client=()=>!!host,send=(c,m)=>c.open&&c.send(m),all=m=>conns.forEach(c=>send(c,m));
function tracer(a,b){const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a),new THREE.Vector3(...b)]),new THREE.LineBasicMaterial({color:0xffd27a}));const h=new THREE.Mesh(new THREE.SphereGeometry(.07,6,4),new THREE.MeshBasicMaterial({color:0xfff0b0}));h.position.set(...b);scene.add(l,h);fx.push([l,.06],[h,.12]);impact(b)}
const ray=new THREE.Raycaster(),keys={};
let walls=[],boxes=[],people=[],me,mode,playing=false,paused=true,T,scores,round,bomb,prog,slot,guns,firing=false,ads=false,yaw=0,pitch=0,last=0,cool=0,reload=0;

function box(x,z,w,d,h,color){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),surface(color,h>2.6?'brick':'metal',Math.max(w,d)/3,h/3));m.position.set(x,h/2,z);m.castShadow=m.receiveShadow=true;scene.add(m);walls.push(m);boxes.push({x,z,w:w/2,d:d/2,h})}
function build(name){
 [...scene.children].forEach(o=>o!==cam&&scene.remove(o));walls=[];boxes=[];
 const [sky,ground,wall,crate]={INDUSTRIAL:[0x9fb4c0,0x5b6166,0x7a6a58,0xb5722f],DISTRICT:[0xbfd6ee,0x4a4d52,0xa8a29a,0x3f6f8f],UNDERGROUND:[0x0e1418,0x30363a,0x485258,0x6d7a3a]}[name];
 scene.background=new THREE.Color(sky);scene.fog=new THREE.Fog(sky,30,110);
 scene.add(new THREE.HemisphereLight(0xffffff,0x333333,.8));const sun=new THREE.DirectionalLight(0xffffff,.6);sun.position.set(20,40,10);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45});scene.add(sun);
 const g=new THREE.Mesh(new THREE.PlaneGeometry(70,70),surface(ground,'concrete',14,14));g.rotation.x=-Math.PI/2;g.receiveShadow=true;scene.add(g);walls.push(g);
 [[0,-35,70,1],[0,35,70,1],[-35,0,1,70],[35,0,1,70]].forEach(a=>box(...a,6,wall));
 const L={INDUSTRIAL:[[-15,-12,8,8,4],[15,12,8,8,4],[0,-18,14,2,3],[0,18,14,2,3],[-18,12,3,3,1.2],[18,-12,3,3,1.2],[-7,0,2,6,2.5],[7,0,2,6,2.5]],
 DISTRICT:[[-18,-18,10,10,6],[18,-18,10,10,6],[-18,18,10,10,6],[18,18,10,10,6],[0,-9,8,2,1.2],[0,9,8,2,1.2],[-12,0,2,10,3],[12,0,2,10,3]],
 UNDERGROUND:[[-20,-10,22,1,5],[20,-10,22,1,5],[-20,10,22,1,5],[20,10,22,1,5],[0,-22,1,14,5],[0,22,1,14,5],[-9,0,3,3,1.2],[9,0,3,3,1.2]]}[name];
 L.forEach((b,i)=>box(...b,i%2?wall:crate));
 decor(name,sky,wall);props(name);sun.shadow.mapSize.set(2048,2048);
}
const blocked=(x,z,y=0)=>boxes.some(b=>y<b.h&&Math.abs(x-b.x)<b.w+.4&&Math.abs(z-b.z)<b.d+.4);
function move(p,dx,dz){if(!blocked(p.x+dx,p.z,p.y))p.x+=dx;if(!blocked(p.x,p.z+dz,p.y))p.z+=dz}
function spawn(p){let x,z;do{x=Math.random()*60-30;z=mode==='ffa'?Math.random()*60-30:(p.team?-1:1)*(24+Math.random()*7)}while(blocked(x,z));Object.assign(p,{x,z,y:0,vy:0,hp:100,dead:0,goal:null});p.sp++;p.mesh.visible=p!==me;p.mesh.position.set(x,0,z)}
function person(i){const team=mode==='ffa'?i:i<5?0:1,p={i,team,name:i?`봇${i}`:'나',k:0,d:0,cd:1,sp:0,last:0,shot:0,w:W[[0,10,24,35,1,11,30][i%7]]};
 p.mesh=soldier(p,team);
 scene.add(p.mesh);spawn(p);return p}

let ac;function sound(freq,len=.1,vol=.15){ac=ac||new AudioContext();const b=ac.createBuffer(1,ac.sampleRate*len,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)**3;const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;f.frequency.value=freq;g.gain.value=vol;s.connect(f).connect(g).connect(ac.destination);s.start()}
function feed(t){if(peer&&!host)all({t:'f',m:t});const d=document.createElement('div');d.textContent=t;$('feed').append(d);setTimeout(()=>d.remove(),3000)}
function hurt(v,dmg,by){if(v.dead||!playing)return;v.hp-=dmg;if(v===me)sound(300,.15,.3);if(v.hp>0)return;
 v.dead=mode==='sd'?1e9:3;v.d++;by.k++;if(v.mesh)v.mesh.visible=false;feed(`${by.name} ▸ ${v.name}`);
 if(mode==='tdm'&&++scores[by.team]>=30)end(by.team);
 if(mode==='ffa'&&by.k>=20)end(by.team)}
function end(team){all({t:'end',team});const win=me.team===team;if(win)save.coins+=500;if(rankedNow){const d=(win?25:-15)+Math.min(15,me.k);save.rp=Math.max(0,save.rp+d);setTimeout(()=>$('result').textContent+=`  랭크 ${d>0?'+':''}${d} RP (${tier()})`)}store();playing=false;document.exitPointerLock();showMenu(`${win?'승리':'패배'}! 내 기록 ${me.k}킬 ${me.d}데스`)}
function showMenu(t){$('start').textContent=!peer?'혼자 출격':playing?'대전 중':client()?'방장을 기다리는 중':'다시 하기';paused=true;firing=ads=false;for(const k in keys)keys[k]=false;$('menu').style.display='flex';$('result').textContent=t;$('resume').hidden=!playing}
function newRound(){people.forEach(spawn);bomb=null;prog=0;T=100;guns.forEach(g=>g.ammo=g.w.mag);reload=0}
function roundEnd(t){scores[t]++;feed(t?'수비팀 라운드 승리':'공격팀 라운드 승리');if(scores[t]>=4)end(t);else newRound()}
function equip(i){slot=i;reload=0;cool=.3;const w=guns[i].w;drawGun(gunMesh,w)}

function start(id=0){mode=$('mode').value;build($('map').value);people=[];for(let i=0;i<10;i++)people.push(person(i));me=people[id];me.mesh.visible=false;
 guns=[W[save.gun],W[39]].map(w=>({w,ammo:w.mag}));if(save.admin)[3,5].forEach(c=>{const w=W.find(x=>x.c===c);guns.push({w,ammo:w.mag})});rankedNow=$('ranked').checked;equip(0);scores=[0,0];T=300;bomb=null;prog=0;yaw=0;pitch=0;$('feed').textContent='';
 if(mode==='sd'&&!client())newRound();
 if(mode==='koth'){const r=new THREE.Mesh(new THREE.RingGeometry(4.6,5,40),new THREE.MeshBasicMaterial({color:0xffe14d}));r.rotation.x=-Math.PI/2;r.position.y=.03;scene.add(r)}
 playing=true;lastK=0;resume()}
function resume(){$('menu').style.display='none';paused=false;sound(900,.05);ren.domElement.requestPointerLock()}
$('start').onclick=()=>{if(!peer)start();else if(!client()&&!playing)rematch()};$('resume').onclick=resume;
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&playing)showMenu('일시정지')});
onkeydown=e=>{if(paused)return;keys[e.code]=true;e.preventDefault();if(e.code==='Digit1')equip(0);if(e.code==='Digit2')equip(1);if(e.code==='Digit3'&&guns[2])equip(2);if(e.code==='Digit4'&&guns[3])equip(3);const g=guns[slot];if(e.code==='KeyR'&&!reload&&g.ammo<g.w.mag){reload=g.w.rel;sound(1500,.08)}};
onkeyup=e=>keys[e.code]=false;oncontextmenu=e=>e.preventDefault();
onmousedown=e=>{if(!paused){if(e.button===0)firing=true;if(e.button===2)ads=true}};onmouseup=e=>{if(e.button===0)firing=false;if(e.button===2)ads=false};
onmousemove=e=>{if(!paused){const s=.0022/(ads?guns[slot].w.zoom:1);yaw-=e.movementX*s;pitch=Math.max(-1.5,Math.min(1.5,pitch-e.movementY*s))}};

function shoot(){const g=guns[slot],w=g.w;if(!g.ammo){reload=w.rel;return}g.ammo--;cool=1/w.rate;sound([2500,3500,900,1200,1800,2000,4000,6000][w.c]*(1+w.dmg%7/20),w.c==3?.35:.12);
 scene.updateMatrixWorld();flash.intensity=3;const hits=[],from=[me.x,me.y+1.35,me.z];
 for(let i=0;i<w.pel;i++){const s=w.spread*(ads?.35:1)*(keys.KeyC?.7:1);ray.setFromCamera({x:(Math.random()-.5)*s*2,y:(Math.random()-.5)*s*2},cam);
  const hit=ray.intersectObjects([...walls,...people.filter(p=>p!==me&&!p.dead).map(p=>p.mesh)],true)[0],v=hit&&hit.object.userData.p;
  if(hit){const to=hit.point.toArray();tracer(from,to);all({t:'x',a:from,b:to})}
  if(v&&v.team!==me.team){headAt=hit.object.userData.head?performance.now():0;tone(headAt?1800:1100,.06);client()?hits.push([v.i,hit.object.userData.head?1:0]):hurt(v,w.dmg*(hit.object.userData.head?2:1)*(hit.distance>w.range?.5:1),me);$('cross').className='hit';setTimeout(()=>$('cross').className='',90)}}
 if(hits.length)send(host,{t:'h',w:W.indexOf(w),hits});
 pitch+=w.kick*(ads?.6:1);yaw+=(Math.random()-.5)*w.kick}
function sees(a,b){const from=new THREE.Vector3(a.x,a.y+1.5,a.z),d=new THREE.Vector3(b.x,b.y+1,b.z).sub(from),len=d.length();ray.set(from,d.normalize());const h=ray.intersectObjects(walls)[0];return !h||h.distance>len}
function bot(p,dt){const foe=people.filter(o=>o.team!==p.team&&!o.dead&&Math.hypot(o.x-p.x,o.z-p.z)<45&&sees(p,o))[0];
 p.cd-=dt;if(foe){p.mesh.rotation.y=Math.atan2(foe.x-p.x,foe.z-p.z);if(p.cd<0){p.cd=Math.max(1.3,2/p.w.rate)+Math.random()*1.2;sound(1500,.08,.04);const dist=Math.hypot(foe.x-p.x,foe.z-p.z);if(Math.random()<.45-dist/120)hurt(foe,Math.min(34,p.w.dmg*(p.w.pel>1?3:1)),p)}const a=[p.x,1.2,p.z],b=[foe.x+Math.random()-.5,foe.y+1,foe.z+Math.random()-.5];tracer(a,b);all({t:'x',a,b})}
 else p.cd=Math.max(p.cd,.9);
 if(!p.goal||Math.hypot(p.goal[0]-p.x,p.goal[1]-p.z)<2||Math.random()<dt*.15){const obj=mode==='koth'?[0,0]:bomb?[bomb.x,bomb.z]:null;p.goal=obj&&Math.random()<.7?obj:[Math.random()*60-30,Math.random()*60-30]}
 const a=Math.atan2(p.goal[0]-p.x,p.goal[1]-p.z),s=(foe?1.2:3.5)*dt,ox=p.x,oz=p.z;move(p,Math.sin(a)*s,Math.cos(a)*s);
 if(Math.hypot(p.x-ox,p.z-oz)<s*.3)p.goal=null;if(!foe)p.mesh.rotation.y=a;p.mesh.position.set(p.x,0,p.z)}

function objective(dt){
 if(mode==='koth'){const on=[0,1].map(t=>people.some(p=>p.team===t&&!p.dead&&Math.hypot(p.x,p.z)<5));if(on[0]!==on[1]){const t=on[0]?0:1;scores[t]+=dt;if(scores[t]>=100)end(t)}}
 if(mode==='sd'){const alive=t=>people.some(p=>p.team===t&&!p.dead);
  // 봇: 파랑팀(공격)은 중앙에 설치, 주황팀은 해제
  const near=(p,o)=>!p.dead&&Math.hypot(p.x-o.x,p.z-o.z)<3;
  const site={x:0,z:0},t=bomb?1:0,acting=people.some(p=>p.team===t&&near(p,bomb||site)&&(p===me?keys.KeyE:p.conn?p.e:true));
  prog=acting?prog+dt:0;
  if(prog>4){prog=0;if(bomb)return roundEnd(1);bomb={x:0,z:0};T=35;feed('폭탄 설치됨')}
  if(bomb){if(!alive(1)||T<=0)roundEnd(0)}else{if(!alive(0)||T<=0)roundEnd(1);else if(!alive(1))roundEnd(0)}}
 else if(T<=0)end(mode==='ffa'?[...people].sort((a,b)=>b.k-a.k)[0].team:scores[0]>=scores[1]?0:1)}

function loop(t){requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1000);last=t;
 if(!playing){preview(dt);return}
 if(paused)preview(dt);if(me.k>lastK){save.coins+=(me.k-lastK)*100;lastK=me.k;store()}
 fx=fx.filter(f=>(f[1]-=dt)>0||(scene.remove(f[0]),false));flash.intensity*=.6;
 if(!paused||online()){if(!client())T-=dt;cool-=dt;const g=guns[slot],w=g.w;
  if(reload&&(reload-=dt)<=0){reload=0;g.ammo=w.mag;sound(2200,.06)}
  if(!client())people.forEach(p=>{if(p.dead){if((p.dead-=dt)<=0)spawn(p)}else if(p!==me&&!p.conn&&playing)bot(p,dt)});
  if(!me.dead){const f=(keys.KeyW?1:0)-(keys.KeyS?1:0),r=(keys.KeyD?1:0)-(keys.KeyA?1:0),n=Math.hypot(f,r)||1,s=(keys.KeyC?2.5:keys.ShiftLeft&&!ads?8:5)*w.speed*dt/n;
   move(me,(-Math.sin(yaw)*f+Math.cos(yaw)*r)*s,(-Math.cos(yaw)*f-Math.sin(yaw)*r)*s);
   if(keys.Space&&!me.y)me.vy=6;me.vy-=18*dt;me.y=Math.max(0,me.y+me.vy*dt);
   cam.position.set(me.x,me.y+(keys.KeyC?1.1:1.65),me.z);if(firing&&cool<=0&&!reload)shoot()}
  cam.rotation.set(pitch,yaw,0);cam.fov=ads?75/w.zoom:75;cam.updateProjectionMatrix();
  gunMesh.position.set(ads?0:.3,ads?-.17:-.25,-.6+Math.max(0,cool)*.1);gunMesh.rotation.x=reload?-.7:0;gunMesh.visible=!me.dead&&!(ads&&w.c==3);
  if(playing&&!client())objective(dt);
  if(online()&&(netT+=dt)>.05){netT=0;sync()}
  const sc=mode==='ffa'?`내 ${me.k}킬 / 1등 ${Math.max(...people.map(p=>p.k))}킬`:`파랑 ${Math.floor(scores[0])} : ${Math.floor(scores[1])} 주황`;
  $('score').textContent=`${sc}  ${Math.max(0,Math.ceil(T))}초${prog?`  진행 ${Math.floor(prog*25)}%`:''}`;
  $('hp').textContent=me.dead?(mode==='sd'?'사망, 다음 라운드 대기':'부활 대기'):Math.ceil(me.hp);
  $('ammo').textContent=`${w.name}  ${reload?'장전 중':g.ammo+' / '+w.mag}`}
 juice(dt);real(dt);bloomOn&&composer?composer.render():ren.render(scene,cam)}
requestAnimationFrame(loop);

// ── 멀티플레이 (방장이 판정) ──
const nick=()=>$('nick').value.trim().slice(0,10)||'친구';
function sync(){if(client())return send(host,{t:'m',x:me.x,y:me.y,z:me.z,r:yaw,e:!!keys.KeyE,sp:me.sp});
 all({t:'s',T,scores,bomb,prog,p:people.map(p=>[p.x,p.y,p.z,p.mesh.rotation.y,p.hp,p.dead,p.k,p.d,p.name,p.sp])})}
function fromGuest(c,m){const p=c.p;if(!p||!playing)return;
 if(m.t==='m'){p.e=m.e===true;const now=performance.now(),dt=Math.min(1,(now-p.last)/1000);if(p.dead||m.sp!==p.sp||![m.x,m.y,m.z,m.r].every(Number.isFinite))return;
  if(Math.hypot(m.x-p.x,m.z-p.z)>12*dt+1.5||blocked(m.x,m.z,m.y))return void p.sp++; // 순간이동·속도핵 되돌림
  p.last=now;p.x=m.x;p.z=m.z;p.y=Math.max(0,Math.min(2,m.y));p.mesh.position.set(p.x,p.y,p.z);p.mesh.rotation.y=m.r+Math.PI}
 if(m.t==='h'&&!p.dead){const w=W[m.w],now=performance.now();if(!w||!Array.isArray(m.hits)||now-p.shot<800/w.rate)return;p.shot=now;scene.updateMatrixWorld();
  m.hits.slice(0,w.pel).forEach(([i,head])=>{const v=people[i];if(v&&v.team!==p.team&&sees(p,v))hurt(v,w.dmg*(head?2:1)*(Math.hypot(v.x-p.x,v.z-p.z)>w.range?.5:1),p)})}}
function fromHost(m){
 if(m.t==='start'){$('mode').value=m.mode;$('map').value=m.map;$('ranked').checked=m.ranked;start(m.id);showMenu('접속 완료. 계속하기를 누르세요.')}
 if(!playing)return;
 if(m.t==='f')feed(m.m);if(m.t==='x')tracer(m.a,m.b);if(m.t==='end')end(m.team);
 if(m.t==='s'){({T,scores,bomb,prog}=m);m.p.forEach((a,i)=>{const p=people[i],[x,y,z,r,hp,dead,k,d,name,sp]=a;
  if(p===me){if(hp<me.hp)sound(300,.15,.3);if(sp!==me.sp){me.x=x;me.y=y;me.z=z;me.vy=0;if(hp===100)guns.forEach(g=>g.ammo=g.w.mag)}}
  else{p.x=x;p.y=y;p.z=z;p.mesh.position.lerp(new THREE.Vector3(x,y,z),.6);p.mesh.rotation.y=r}
  Object.assign(p,{hp,dead,k,d,name,sp});p.mesh.visible=!dead&&p!==me})}}
function status(t){$('result').textContent=t}
$('enter').onclick=()=>{const code=$('code').value.trim();if(peer)return;if(!/^\d{1,6}$/.test(code))return status('방 번호를 숫자 1~6자리로 입력하세요.');
 peer=new Peer('vantor-room-'+code);status('접속 중');
 peer.on('open',()=>{start();me.name=nick();showMenu(`${code}번 방을 만들었습니다. 계속하기를 누르세요.`);$('room').textContent=`방 번호 ${code}`});
 peer.on('error',e=>{if(e.type==='unavailable-id'){peer.destroy();joinRoom(code)}else status('연결하지 못했습니다. 새로고침 후 다시 시도하세요.')});
 peer.on('connection',c=>{c.on('data',m=>{if(m.t==='join'&&!c.p){const p=[5,1,6,2,7,3,8,4,9].map(i=>people[i]).find(p=>!p.conn);if(!p||!playing)return c.close();
   c.p=p;p.conn=c;p.name=String(m.name).slice(0,10);p.last=performance.now();conns.push(c);spawn(p);send(c,{t:'start',mode,map:$('map').value,ranked:rankedNow,id:p.i});feed(`${p.name} 입장`)}else fromGuest(c,m)});
  c.on('close',()=>{conns=conns.filter(x=>x!==c);if(c.p){feed(`${c.p.name} 퇴장`);c.p.conn=null;c.p.name=`봇${c.p.i}`}})})};
function joinRoom(code){peer=new Peer();
 peer.on('open',()=>{host=peer.connect('vantor-room-'+code,{reliable:true});host.on('open',()=>send(host,{t:'join',name:nick()}));host.on('data',fromHost);host.on('close',()=>{alert('방 연결이 끊겼습니다');location.reload()})});
 peer.on('error',()=>{alert('방에 접속하지 못했습니다. 번호를 확인하세요.');location.reload()})};

// ── 배경 장식 ──
function paint(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));return new THREE.CanvasTexture(c)}
function deco(w,h,d,x,y,z,m){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);scene.add(o);return o}
function decor(name,sky,wall){const cave=name==='UNDERGROUND',glow=new THREE.MeshBasicMaterial({color:{INDUSTRIAL:0xffa23a,DISTRICT:0x46d9ff,UNDERGROUND:0x8cff66}[name]});
 const grad=paint(2,256,x=>{const g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,cave?'#05070a':'#152a52');g.addColorStop(.5,'#'+sky.toString(16).padStart(6,'0'));g.addColorStop(1,'#222');x.fillStyle=g;x.fillRect(0,0,2,256)});
 scene.add(new THREE.Mesh(new THREE.SphereGeometry(180,24,16),new THREE.MeshBasicMaterial({map:grad,side:THREE.BackSide,fog:false})));
 [-34.4,34.4].forEach(v=>{deco(68,.12,.1,0,3,v,glow);deco(.1,.12,68,v,3,0,glow)});
 [-24,0,24].forEach(x=>deco(.2,.02,60,x,.02,0,glow));
 [[-26,-20],[26,-20],[-26,20],[26,20]].forEach(([x,z])=>{deco(.25,6,.25,x,3,z,dark);deco(1,.3,1,x,6,z,glow);const l=new THREE.PointLight(glow.color,.9,22);l.position.set(x,5.5,z);scene.add(l)});
 if(cave){for(let z=-30;z<=30;z+=12){deco(70,.5,.5,0,7,z,dark);deco(8,.15,.3,0,6.6,z,glow)}return}
 const win=paint(64,128,x=>{x.fillStyle='#1a2230';x.fillRect(0,0,64,128);for(let i=4;i<60;i+=10)for(let j=4;j<124;j+=10)if(Math.random()<.4){x.fillStyle='#ffd98a';x.fillRect(i,j,5,6)}}),m=new THREE.MeshBasicMaterial({map:win});
 for(let i=0;i<48;i++){const a=i/48*Math.PI*2,r=55+Math.random()*25,h=10+Math.random()*28;deco(6+Math.random()*5,h,6,Math.cos(a)*r,h/2,Math.sin(a)*r,m)}}
// ── 총 모델 ──
const SKINS=[['기본 건메탈',0x252d36,0x8a7a5c,0],['사막 위장',0xb39a6b,0x5b4a30,800],['핏빛 카본',0x17171b,0xd3202f,1500],['네온 펄스',0x1b2140,0x22e6ff,2500],['황금 제왕',0xd9a62b,0x221a0a,6000]];
function drawGun(g,w){g.clear();const k=SKINS[save.skin],body=mat(k[1],null,.8,.3),ac2=mat(k[2],null,.5,.4),c=w.c,n=W.indexOf(w)%4*.02;
 if(c===3||c===7||save.skin===3){ac2.emissive.set(k[2]);ac2.emissiveIntensity=c===7?.9:.35}
 const L=[.5,.36,.46,.56,.54,.6,.24,.46][c],B=[.34,.18,.46,.76,.56,.5,.08,.3][c],p=(...a)=>part(g,...a);
 p(.1,.12,L,0,0,0,body);p(.104,.025,L*.8,0,.025,0,ac2);p(.07,.035,L,0,.078,0,dark);
 p(.04,.04,B,0,.02,-L/2-B/2,dark);p(.06,.06,.08,0,.02,-L/2-B,body);
 p(.065,.17,.09,0,-.13,.14,dark);p(.1,.09,.12,0,-.15,.16,mat(0xc99a78));
 if(c!==6){p(.085,.11,.2+n,0,-.015,L/2+.1,body);p(.09,.16,.04,0,-.02,L/2+.2+n,ac2);p(.085,.075,L*.55,0,-.03,-L*.4,ac2);p(.1,.09,.1,-.02,-.09,-L*.45,mat(0xc99a78))}
 if(c===5)p(.17,.17,.17,0,-.14,-.05,ac2);else if(c===2)p(.05,.05,B*.8,0,-.045,-L/2-B*.4,body);else if(c!==6)p(.06,.2+n*3,.1,0,-.15,-.06,ac2).rotation.x=.18;
 if(c===3||c===4){p(.07,.07,.3,0,.15,0,dark);p(.09,.09,.04,0,.15,-.17,ac2);p(.03,.05,.05,0,.1,0,body)}else{p(.025,.05,.02,0,.12,-L*.35,ac2);p(.07,.045,.03,0,.115,L*.3,dark)}
 if(c===7)[-.06,.06].forEach(x=>p(.02,.03,L+B*.7,x,.01,-.2,ac2))}
// ── 저장·상점 ──
let save={coins:1000,own:[0,10,39],skins:[0],gun:0,skin:0,rp:0,admin:false},lastK=0,rankedNow=false;
try{Object.assign(save,JSON.parse(localStorage.getItem('vantor')||'{}'))}catch(e){}
function store(){try{localStorage.setItem('vantor',JSON.stringify(save))}catch(e){}$('coins').textContent=`${tier()} ${save.rp} RP, ${save.coins.toLocaleString()} VC`}
const price=i=>[800,600,700,1200,1000,1500,300,2000][W[i].c]+W.filter((w,j)=>w.c===W[i].c&&j<i).length*150;
let cat=0,view=save.gun;
const pr=new THREE.WebGLRenderer({canvas:$('preview'),alpha:true,antialias:true}),ps=new THREE.Scene(),pc=new THREE.PerspectiveCamera(32,2,.1,20),pg=new THREE.Group();
pc.position.set(0,.25,2.6);pc.lookAt(0,0,0);pr.setSize(640,320,false);ps.add(pg,new THREE.HemisphereLight(0xbfd8ff,0x40220a,1));const key=new THREE.DirectionalLight(0xffffff,1.2);key.position.set(2,3,2);ps.add(key);
function preview(dt){pg.rotation.y+=dt*.7;pr.render(ps,pc)}
function btn(box,html,cls,fn){const b=document.createElement('button');b.innerHTML=html;b.className=cls;b.onclick=fn;$(box).append(b)}
function buy(cost,list,id,key){if(!save[list].includes(id)){if(save.coins<cost)return void($('result').textContent=`코인이 ${cost-save.coins} VC 부족합니다. 적을 처치하면 100 VC를 받습니다.`);save.coins-=cost;save[list].push(id)}save[key]=id;store();shop()}
function shop(){['cats','guns','skins'].forEach(i=>$(i).textContent='');
 F.forEach((f,c)=>btn('cats',f[0],c===cat?'on':'',()=>{cat=c;shop()}));
 W.forEach((w,i)=>w.c===cat&&btn('guns',`<b>${w.name}</b><span>${i===save.gun?'장착 중':save.own.includes(i)?'보유':price(i)+' VC'}</span>`,i===save.gun?'on':'',()=>{view=i;buy(price(i),'own',i,'gun')}));
 SKINS.forEach((k,i)=>btn('skins',`<b>${k[0]}</b><span>${i===save.skin?'적용 중':save.skins.includes(i)?'보유':k[3]+' VC'}</span>`,i===save.skin?'on':'',()=>buy(k[3],'skins',i,'skin')));
 const w=W[view];drawGun(pg,w);$('gname').textContent=`${w.name} · ${w.type}`;
 $('stats').innerHTML=[['화력',w.dmg*w.pel/110],['연사',w.rate/15],['사거리',w.range/160],['탄창',w.mag/100]].map(([n,v])=>`<div>${n}<i><u style="width:${Math.min(100,v*100)}%"></u></i></div>`).join('')}
store();shop();

// ── 타격감·레이더 ──
let headAt=0,seenK=0,seenHp=100,streak=0,streakT=0,flashT=0,bannerT=0,walk=0,px=0,pz=0;
const radar=$('radar').getContext('2d');
function tone(f,len){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.setValueAtTime(.12,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+len);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+len)}
function rematch(){const guests=conns.map(c=>[c,c.p.i,c.p.name]);start();me.name=nick();
 guests.forEach(([c,i,name])=>{const p=people[i];c.p=p;Object.assign(p,{conn:c,name,last:performance.now()});send(c,{t:'start',mode,map:$('map').value,ranked:rankedNow,id:i})})}
function juice(dt){
 if(!client()&&mode!=='sd')people.forEach(p=>{p.calm=p.hp<p.prev?0:(p.calm||0)+dt;if(!p.dead&&p.calm>5)p.hp=Math.min(100,p.hp+18*dt);p.prev=p.hp});
 if(me.hp<seenHp)flashT=.5;seenHp=me.hp;flashT=Math.max(0,flashT-dt);
 $('hurt').style.opacity=Math.max(flashT*2,me.hp<35&&!me.dead?.5:0);
 streakT-=dt;bannerT-=dt;if(me.k<seenK)seenK=me.k;
 if(me.k>seenK){seenK=me.k;streak=streakT>0?streak+1:1;streakT=4;bannerT=1.6;
  const head=performance.now()-headAt<500;$('banner').textContent=(streak>1?`${streak}연속 처치`:head?'헤드샷 처치':'처치')+'  +100 VC';
  [660,880,head?1320:1100].forEach((f,i)=>setTimeout(()=>tone(f,.15),i*70))}
 $('banner').style.opacity=bannerT>0?1:0;
 const moved=Math.hypot(me.x-px,me.z-pz);px=me.x;pz=me.z;
 if(moved>.01&&moved<1&&!me.y){const before=Math.floor(walk/Math.PI);walk+=moved*2.2;if(Math.floor(walk/Math.PI)!==before)sound(250,.07,.06)}
 gunMesh.position.x+=Math.cos(walk)*(ads?.002:.014);gunMesh.position.y+=Math.abs(Math.sin(walk))*(ads?.002:.016);
 const c=radar;c.clearRect(0,0,180,180);c.save();c.translate(90,90);c.rotate(yaw);c.scale(3,3);c.fillStyle='#8aa4bd88';
 boxes.forEach(b=>c.fillRect(b.x-b.w-me.x,b.z-b.d-me.z,b.w*2,b.d*2));
 const dot=(x,z,col,r=1.2)=>{c.fillStyle=col;c.beginPath();c.arc(x-me.x,z-me.z,r,0,7);c.fill()};
 if(mode==='koth')dot(0,0,'#ffe14d88',5);if(bomb)dot(bomb.x,bomb.z,'#ff3030',2);
 people.forEach(p=>{if(p!==me&&!p.dead&&(p.team===me.team||Math.hypot(p.x-me.x,p.z-me.z)<18))dot(p.x,p.z,p.team===me.team?'#46d9ff':'#ff5a36')});
 c.restore();c.fillStyle='#fff';c.beginPath();c.moveTo(90,82);c.lineTo(96,97);c.lineTo(84,97);c.fill()}

// ── 사실감: 표면 질감, 소품, 파편 ──
ren.shadowMap.type=THREE.PCFSoftShadowMap;
const bases={};
function surface(color,kind,rx,ry){
 bases[kind]=bases[kind]||paint(256,256,x=>{x.fillStyle='#d8d8d8';x.fillRect(0,0,256,256);
  for(let i=0;i<5000;i++){const v=120+Math.random()*135|0;x.fillStyle=`rgba(${v},${v},${v},.35)`;x.fillRect(Math.random()*256,Math.random()*256,3,3)}
  for(let i=0;i<14;i++){const a=Math.random()*256,b=Math.random()*256,g=x.createRadialGradient(a,b,0,a,b,40);g.addColorStop(0,'rgba(40,30,20,.3)');g.addColorStop(1,'rgba(40,30,20,0)');x.fillStyle=g;x.fillRect(a-40,b-40,80,80)}
  x.fillStyle='#555';
  if(kind==='brick')for(let y=0;y<256;y+=32){x.fillRect(0,y,256,3);for(let a=y%64?32:0;a<256;a+=64)x.fillRect(a,y,3,32)}
  if(kind==='metal'){for(let a=0;a<256;a+=32){x.fillRect(a,0,4,256);x.fillStyle='#eee';x.fillRect(a+4,0,3,256);x.fillStyle='#555'}x.fillRect(0,0,256,10);x.fillRect(0,246,256,10)}
  if(kind==='concrete'){x.strokeStyle='#666';x.lineWidth=2;x.strokeRect(0,0,256,256);x.beginPath();x.moveTo(20,200);x.lineTo(70,170);x.lineTo(90,120);x.lineTo(140,100);x.stroke()}});
 const t=bases[kind].clone();t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(Math.max(1,rx),Math.max(1,ry));t.anisotropy=8;
 return new THREE.MeshStandardMaterial({color,map:t,bumpMap:t,bumpScale:.06,roughness:kind==='metal'?.5:.95,metalness:kind==='metal'?.45:0})}
let dust;
function props(name){
 const barrel=surface(name==='DISTRICT'?0x2e5f8a:0x8a3b24,'metal',3,1),sand=surface(0x9a8a62,'concrete',1,1);
 [[-27,5],[27,-5],[-5,-27],[5,27]].forEach(([x,z])=>{[[0,0],[1,.2],[.4,1]].forEach(([a,b])=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(.45,.45,1.3,16),barrel);o.position.set(x+a,.65,z+b);o.castShadow=o.receiveShadow=true;scene.add(o);walls.push(o);boxes.push({x:x+a,z:z+b,w:.45,d:.45,h:1.3})})});
 [[-25,-9],[25,9]].forEach(([x,z])=>{for(let row=0;row<3;row++)for(let i=0;i<4-row%2;i++){const o=new THREE.Mesh(new THREE.BoxGeometry(.95,.33,.6),sand);o.position.set(x+i+(row%2)*.5,.17+row*.33,z);o.castShadow=true;scene.add(o);walls.push(o)}boxes.push({x:x+1.5,z,w:2,d:.3,h:1})});
 const a=new Float32Array(1500).map((v,i)=>i%3===1?Math.random()*12:Math.random()*60-30),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));
 dust=new THREE.Points(g,new THREE.PointsMaterial({color:0xfff2d0,size:.05,transparent:true,opacity:.6}));scene.add(dust)}
const soft=paint(64,64,x=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,.8)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});
let bits=[];
function bit(obj,life,vx,vy,vz,grav,grow){scene.add(obj);bits.push({obj,life,v:new THREE.Vector3(vx,vy,vz),grav,grow})}
const rnd=n=>(Math.random()-.5)*n;
function impact(p){const smoke=new THREE.Sprite(new THREE.SpriteMaterial({map:soft,color:0xb8aa98,transparent:true,depthWrite:false}));smoke.position.set(...p);smoke.scale.setScalar(.25);bit(smoke,.6,0,.5,0,0,1.6);
 for(let i=0;i<4;i++){const o=new THREE.Mesh(new THREE.BoxGeometry(.05,.05,.05),new THREE.MeshBasicMaterial({color:0xffc36b}));o.position.set(...p);bit(o,.35,rnd(5),Math.random()*3,rnd(5),12,0)}}
let lastAmmo=0,lastSlot=0,kick=0,step=0;
function real(dt){
 const g=guns[slot];
 if(slot===lastSlot&&g.ammo<lastAmmo){kick=1;const o=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.06,6),mat(0xd8a640,null,.9,.25));o.position.copy(cam.localToWorld(new THREE.Vector3(.33,-.2,-.6)));bit(o,.8,Math.cos(yaw)*2+rnd(.6),1.8,-Math.sin(yaw)*2+rnd(.6),9,0)}
 lastAmmo=g.ammo;lastSlot=slot;kick*=Math.pow(.001,dt);
 gunMesh.position.z+=kick*.09;gunMesh.rotation.x+=kick*.09;gunMesh.rotation.z=reload?.5:0;
 bits=bits.filter(b=>{b.life-=dt;if(b.life<=0){scene.remove(b.obj);return false}b.v.y-=b.grav*dt;b.obj.position.addScaledVector(b.v,dt);if(b.grow){b.obj.scale.addScalar(b.grow*dt);b.obj.material.opacity=b.life}else b.obj.rotation.x+=dt*12;return true});
 if(dust)dust.rotation.y+=dt*.01;
 step+=dt*9;people.forEach(p=>{const m=p.mesh.position,moving=p.old&&Math.hypot(m.x-p.old[0],m.z-p.old[1])>.01;p.old=[m.x,m.z];
  p.mesh.children.slice(0,2).forEach((leg,i)=>leg.rotation.x=moving?Math.sin(step+i*Math.PI)*.6:0)})}

// ── 블룸(빛 번짐). B 키로 끄고 켜기 ──
let composer=null,bloomOn=true;
if(THREE.EffectComposer&&THREE.UnrealBloomPass){composer=new THREE.EffectComposer(ren);composer.addPass(new THREE.RenderPass(scene,cam));
 composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth/2,innerHeight/2),.65,.4,.82))}
addEventListener('resize',()=>composer&&composer.setSize(innerWidth,innerHeight));
addEventListener('keydown',e=>{if(e.code==='KeyB'&&!paused)bloomOn=!bloomOn});

// ── 랭크·관리자 ──
function tier(){return ['브론즈','실버','골드','플래티넘','다이아','챌린저'][Math.min(5,save.rp/100|0)]}
// 비밀번호는 해시로 비교 (소스를 고치면 우회할 수 있음)
const hash=t=>[...t].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);
$('admin').onclick=()=>{if(hash($('pw').value)!==3370812084)return void($('result').textContent='비밀번호가 틀렸습니다.');
 Object.assign(save,{admin:true,coins:999999,own:W.map((w,i)=>i),skins:SKINS.map((k,i)=>i)});$('pw').value='';store();shop();$('result').textContent='관리자 모드: 모든 무기와 스킨 해제. 다음 판부터 3번 저격총, 4번 기관총.'};
// ── 캐릭터 ──
function soldier(p,team){const g=new THREE.Group(),cloth=mat(team===0?0x35567a:0x8a5a2e,tex),vest=mat(team===0?0x1d3550:0x553016,tex),skin=mat(0xc99a78),band=mat(team===0?0x2f9cff:0xff7a1a);
 const add=(to,geo,x,y,z,m,head)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;o.userData={p,head};to.add(o);return o};
 const cyl=(a,b,h)=>new THREE.CylinderGeometry(a,b,h,12),box=(w,h,d)=>new THREE.BoxGeometry(w,h,d),ball=r=>new THREE.SphereGeometry(r,16,12);
 [-.17,.17].forEach(x=>{const leg=new THREE.Group();leg.position.set(x,.82,0);g.add(leg);add(leg,cyl(.14,.11,.4),0,-.2,0,cloth);add(leg,cyl(.11,.09,.36),0,-.56,0,cloth);add(leg,box(.2,.14,.32),0,-.75,.05,dark);add(leg,box(.16,.12,.1),0,-.4,.1,dark)});
 add(g,cyl(.26,.23,.16),0,.86,0,dark);add(g,cyl(.3,.24,.6),0,1.2,0,cloth);add(g,box(.52,.42,.44),0,1.24,0,vest);
 [-.16,0,.16].forEach(x=>add(g,box(.13,.16,.08),x,1.1,.25,dark));add(g,box(.4,.4,.18),0,1.24,-.3,dark);
 [-.36,.36].forEach(x=>{add(g,ball(.14),x,1.42,0,band);add(g,cyl(.09,.08,.34),x,1.24,.04,cloth).rotation.x=-.4;const f=add(g,cyl(.075,.065,.36),x*.75,1.1,.26,cloth);f.rotation.set(-1.35,0,x>0?-.35:.35);add(g,ball(.075),x*.55,1.12,.43,skin)});
 add(g,box(.1,.14,.7),.1,1.16,.5,dark);add(g,cyl(.025,.025,.35),.1,1.18,1,dark).rotation.x=1.57;add(g,box(.07,.2,.1),.1,1.03,.55,vest);
 add(g,cyl(.08,.09,.12),0,1.55,0,skin,true);add(g,ball(.19),0,1.71,0,skin,true);
 add(g,new THREE.SphereGeometry(.23,16,10,0,6.3,0,1.6),0,1.76,0,vest,true);add(g,box(.3,.08,.06),0,1.73,.18,mat(0x0a1a22,null,.9,.1),true);add(g,cyl(.235,.235,.04),0,1.77,0,band,true);
 scene.add(g);return g}
