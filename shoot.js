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
W.forEach((w,i)=>$('gun').add(new Option(`${w.name} (${w.type}, 피해 ${w.dmg})`,i)));

const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(75,innerWidth/innerHeight,.1,400),ren=new THREE.WebGLRenderer({antialias:true});
ren.setSize(innerWidth,innerHeight);ren.shadowMap.enabled=true;document.body.prepend(ren.domElement);
onresize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();ren.setSize(innerWidth,innerHeight)};
cam.rotation.order='YXZ';scene.add(cam);
const gunMesh=new THREE.Group();cam.add(gunMesh);
const mat=(color,map,m=.1,r=.8)=>new THREE.MeshStandardMaterial({color,map,metalness:m,roughness:r});
const part=(g,w,h,d,x,y,z,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o};
const dark=mat(0x20272e,null,.7,.35),tan=mat(0x8a7a5c);
[[.1,.13,.5,0,0,0,dark],[.045,.045,.4,0,.02,-.42,dark],[.07,.22,.1,0,-.16,-.05,tan],[.08,.16,.09,0,-.13,.18,dark],[.09,.11,.22,0,-.02,.33,tan],[.03,.06,.05,0,.1,-.15,dark],[.14,.1,.14,0,-.09,-.22,mat(0xc99a78)]].forEach(a=>part(gunMesh,...a));
const flash=new THREE.PointLight(0xffb347,0,9);flash.position.set(.3,-.2,-1.4);cam.add(flash);
const tex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');for(let i=0;i<128;i+=2)for(let j=0;j<128;j+=2){const v=200+Math.random()*55|0;x.fillStyle=`rgb(${v},${v},${v})`;x.fillRect(i,j,2,2)}x.strokeStyle='#777';x.lineWidth=3;x.strokeRect(0,0,128,128);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t})();
let fx=[],peer,conns=[],host,netT=0;
const online=()=>!!peer,client=()=>!!host,send=(c,m)=>c.open&&c.send(m),all=m=>conns.forEach(c=>send(c,m));
function tracer(a,b){const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a),new THREE.Vector3(...b)]),new THREE.LineBasicMaterial({color:0xffd27a}));const h=new THREE.Mesh(new THREE.SphereGeometry(.07,6,4),new THREE.MeshBasicMaterial({color:0xfff0b0}));h.position.set(...b);scene.add(l,h);fx.push([l,.06],[h,.12])}
const ray=new THREE.Raycaster(),keys={};
let walls=[],boxes=[],people=[],me,mode,playing=false,paused=true,T,scores,round,bomb,prog,slot,guns,firing=false,ads=false,yaw=0,pitch=0,last=0,cool=0,reload=0;

function box(x,z,w,d,h,color){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color,tex));m.position.set(x,h/2,z);m.castShadow=m.receiveShadow=true;scene.add(m);walls.push(m);boxes.push({x,z,w:w/2,d:d/2,h})}
function build(name){
 [...scene.children].forEach(o=>o!==cam&&scene.remove(o));walls=[];boxes=[];
 const [sky,ground,wall,crate]={INDUSTRIAL:[0x9fb4c0,0x5b6166,0x7a6a58,0xb5722f],DISTRICT:[0xbfd6ee,0x4a4d52,0xa8a29a,0x3f6f8f],UNDERGROUND:[0x0e1418,0x30363a,0x485258,0x6d7a3a]}[name];
 scene.background=new THREE.Color(sky);scene.fog=new THREE.Fog(sky,30,110);
 scene.add(new THREE.HemisphereLight(0xffffff,0x333333,.8));const sun=new THREE.DirectionalLight(0xffffff,.6);sun.position.set(20,40,10);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45});scene.add(sun);
 const g=new THREE.Mesh(new THREE.PlaneGeometry(70,70),mat(ground,tex));g.rotation.x=-Math.PI/2;g.receiveShadow=true;scene.add(g);walls.push(g);
 [[0,-35,70,1],[0,35,70,1],[-35,0,1,70],[35,0,1,70]].forEach(a=>box(...a,6,wall));
 const L={INDUSTRIAL:[[-15,-12,8,8,4],[15,12,8,8,4],[0,-18,14,2,3],[0,18,14,2,3],[-18,12,3,3,1.2],[18,-12,3,3,1.2],[-7,0,2,6,2.5],[7,0,2,6,2.5]],
 DISTRICT:[[-18,-18,10,10,6],[18,-18,10,10,6],[-18,18,10,10,6],[18,18,10,10,6],[0,-9,8,2,1.2],[0,9,8,2,1.2],[-12,0,2,10,3],[12,0,2,10,3]],
 UNDERGROUND:[[-20,-10,22,1,5],[20,-10,22,1,5],[-20,10,22,1,5],[20,10,22,1,5],[0,-22,1,14,5],[0,22,1,14,5],[-9,0,3,3,1.2],[9,0,3,3,1.2]]}[name];
 L.forEach((b,i)=>box(...b,i%2?wall:crate));
}
const blocked=(x,z,y=0)=>boxes.some(b=>y<b.h&&Math.abs(x-b.x)<b.w+.4&&Math.abs(z-b.z)<b.d+.4);
function move(p,dx,dz){if(!blocked(p.x+dx,p.z,p.y))p.x+=dx;if(!blocked(p.x,p.z+dz,p.y))p.z+=dz}
function spawn(p){let x,z;do{x=Math.random()*60-30;z=mode==='ffa'?Math.random()*60-30:(p.team?-1:1)*(24+Math.random()*7)}while(blocked(x,z));Object.assign(p,{x,z,y:0,vy:0,hp:100,dead:0,goal:null});p.sp++;p.mesh.visible=p!==me;p.mesh.position.set(x,0,z)}
function person(i){const team=mode==='ffa'?i:i<5?0:1,p={i,team,name:i?`봇${i}`:'나',k:0,d:0,cd:1,sp:0,last:0,shot:0,w:W[[0,10,24,35,1,11,30][i%7]]};
 p.mesh=new THREE.Group();const c=mat(team===0?0x2f8cff:0xff7a1a,tex),skin=mat(0xc99a78);
 [[.28,.75,.3,-.18,.38,0,dark],[.28,.75,.3,.18,.38,0,dark],[.75,.7,.42,0,1.1,0,c],[.5,.4,.12,0,1.15,.25,dark],[.18,.65,.22,-.48,1.1,0,c],[.18,.65,.22,.48,1.1,0,c],[.12,.14,.85,.28,1.12,.45,dark],[.36,.36,.36,0,1.66,0,skin],[.42,.18,.42,0,1.86,0,c]].forEach((a,n)=>{const o=part(p.mesh,...a);o.userData={p,head:n>6}});
 scene.add(p.mesh);spawn(p);return p}

let ac;function sound(freq,len=.1,vol=.15){ac=ac||new AudioContext();const b=ac.createBuffer(1,ac.sampleRate*len,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)**3;const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;f.frequency.value=freq;g.gain.value=vol;s.connect(f).connect(g).connect(ac.destination);s.start()}
function feed(t){if(peer&&!host)all({t:'f',m:t});const d=document.createElement('div');d.textContent=t;$('feed').append(d);setTimeout(()=>d.remove(),3000)}
function hurt(v,dmg,by){if(v.dead||!playing)return;v.hp-=dmg;if(v===me)sound(300,.15,.3);if(v.hp>0)return;
 v.dead=mode==='sd'?1e9:3;v.d++;by.k++;if(v.mesh)v.mesh.visible=false;feed(`${by.name} ▸ ${v.name}`);
 if(mode==='tdm'&&++scores[by.team]>=30)end(by.team);
 if(mode==='ffa'&&by.k>=20)end(by.team)}
function end(team){all({t:'end',team});const win=me.team===team;playing=false;document.exitPointerLock();showMenu(`${win?'승리':'패배'}! 내 기록 ${me.k}킬 ${me.d}데스`)}
function showMenu(t){paused=true;firing=ads=false;for(const k in keys)keys[k]=false;$('menu').style.display='flex';$('result').textContent=t;$('resume').hidden=!playing}
function newRound(){people.forEach(spawn);bomb=null;prog=0;T=100;guns.forEach(g=>g.ammo=g.w.mag);reload=0}
function roundEnd(t){scores[t]++;feed(t?'수비팀 라운드 승리':'공격팀 라운드 승리');if(scores[t]>=4)end(t);else newRound()}
function equip(i){slot=i;reload=0;cool=.3;const w=guns[i].w;gunMesh.scale.set(1+(w.c==2||w.c==5),1,[1,.7,1.1,1.6,1.3,1.4,.4,1.2][w.c])}

function start(id=0){mode=$('mode').value;build($('map').value);people=[];for(let i=0;i<10;i++)people.push(person(i));me=people[id];me.mesh.visible=false;
 guns=[W[$('gun').value],W[39]].map(w=>({w,ammo:w.mag}));equip(0);scores=[0,0];T=300;bomb=null;prog=0;yaw=0;pitch=0;$('feed').textContent='';
 if(mode==='sd'&&!client())newRound();
 if(mode==='koth'){const r=new THREE.Mesh(new THREE.RingGeometry(4.6,5,40),new THREE.MeshBasicMaterial({color:0xffe14d}));r.rotation.x=-Math.PI/2;r.position.y=.03;scene.add(r)}
 playing=true;resume()}
function resume(){$('menu').style.display='none';paused=false;sound(900,.05);ren.domElement.requestPointerLock()}
$('start').onclick=()=>{if(!peer)start()};$('resume').onclick=resume;
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&playing)showMenu('일시정지')});
onkeydown=e=>{if(paused)return;keys[e.code]=true;e.preventDefault();if(e.code==='Digit1')equip(0);if(e.code==='Digit2')equip(1);const g=guns[slot];if(e.code==='KeyR'&&!reload&&g.ammo<g.w.mag){reload=g.w.rel;sound(1500,.08)}};
onkeyup=e=>keys[e.code]=false;oncontextmenu=e=>e.preventDefault();
onmousedown=e=>{if(!paused){if(e.button===0)firing=true;if(e.button===2)ads=true}};onmouseup=e=>{if(e.button===0)firing=false;if(e.button===2)ads=false};
onmousemove=e=>{if(!paused){const s=.0022/(ads?guns[slot].w.zoom:1);yaw-=e.movementX*s;pitch=Math.max(-1.5,Math.min(1.5,pitch-e.movementY*s))}};

function shoot(){const g=guns[slot],w=g.w;if(!g.ammo){reload=w.rel;return}g.ammo--;cool=1/w.rate;sound([2500,3500,900,1200,1800,2000,4000,6000][w.c]*(1+w.dmg%7/20),w.c==3?.35:.12);
 scene.updateMatrixWorld();flash.intensity=3;const hits=[],from=[me.x,me.y+1.35,me.z];
 for(let i=0;i<w.pel;i++){const s=w.spread*(ads?.35:1)*(keys.KeyC?.7:1);ray.setFromCamera({x:(Math.random()-.5)*s*2,y:(Math.random()-.5)*s*2},cam);
  const hit=ray.intersectObjects([...walls,...people.filter(p=>p!==me&&!p.dead).map(p=>p.mesh)],true)[0],v=hit&&hit.object.userData.p;
  if(hit){const to=hit.point.toArray();tracer(from,to);all({t:'x',a:from,b:to})}
  if(v&&v.team!==me.team){client()?hits.push([v.i,hit.object.userData.head?1:0]):hurt(v,w.dmg*(hit.object.userData.head?2:1)*(hit.distance>w.range?.5:1),me);$('cross').className='hit';setTimeout(()=>$('cross').className='',90)}}
 if(hits.length)send(host,{t:'h',w:W.indexOf(w),hits});
 pitch+=w.kick*(ads?.6:1);yaw+=(Math.random()-.5)*w.kick}
function sees(a,b){const from=new THREE.Vector3(a.x,a.y+1.5,a.z),d=new THREE.Vector3(b.x,b.y+1,b.z).sub(from),len=d.length();ray.set(from,d.normalize());const h=ray.intersectObjects(walls)[0];return !h||h.distance>len}
function bot(p,dt){const foe=people.filter(o=>o.team!==p.team&&!o.dead&&Math.hypot(o.x-p.x,o.z-p.z)<45&&sees(p,o))[0];
 p.cd-=dt;if(foe){p.mesh.rotation.y=Math.atan2(foe.x-p.x,foe.z-p.z);if(p.cd<0){p.cd=Math.max(.45,1/p.w.rate)+Math.random()*.5;sound(1500,.08,.04);const dist=Math.hypot(foe.x-p.x,foe.z-p.z);if(Math.random()<.55-dist/110)hurt(foe,Math.min(34,p.w.dmg*(p.w.pel>1?3:1)),p)}const a=[p.x,1.2,p.z],b=[foe.x+Math.random()-.5,foe.y+1,foe.z+Math.random()-.5];tracer(a,b);all({t:'x',a,b})}
 else p.cd=Math.max(p.cd,.5);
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
 if(!playing){return}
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
 ren.render(scene,cam)}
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
 if(m.t==='start'){$('mode').value=m.mode;$('map').value=m.map;start(m.id);showMenu('접속 완료. 계속하기를 누르세요.')}
 if(!playing)return;
 if(m.t==='f')feed(m.m);if(m.t==='x')tracer(m.a,m.b);if(m.t==='end')end(m.team);
 if(m.t==='s'){({T,scores,bomb,prog}=m);m.p.forEach((a,i)=>{const p=people[i],[x,y,z,r,hp,dead,k,d,name,sp]=a;
  if(p===me){if(hp<me.hp)sound(300,.15,.3);if(sp!==me.sp){me.x=x;me.y=y;me.z=z;me.vy=0;if(hp===100)guns.forEach(g=>g.ammo=g.w.mag)}}
  else{p.x=x;p.y=y;p.z=z;p.mesh.position.lerp(new THREE.Vector3(x,y,z),.6);p.mesh.rotation.y=r}
  Object.assign(p,{hp,dead,k,d,name,sp});p.mesh.visible=!dead&&p!==me})}}
function status(t){$('result').textContent=t}
$('host').onclick=()=>{if(peer)return;const code=String(100000+Math.random()*9e5|0);peer=new Peer('vantor-room-'+code);status('방 만드는 중');
 peer.on('open',()=>{start();me.name=nick();showMenu('방이 열렸습니다. 계속하기를 누르세요.');$('room').textContent=`방 번호 ${code}`});
 peer.on('error',()=>{status('방을 만들지 못했습니다. 새로고침 후 다시 시도하세요.')});
 peer.on('connection',c=>{c.on('data',m=>{if(m.t==='join'&&!c.p){const p=[5,1,6,2,7,3,8,4,9].map(i=>people[i]).find(p=>!p.conn);if(!p||!playing)return c.close();
   c.p=p;p.conn=c;p.name=String(m.name).slice(0,10);p.last=performance.now();conns.push(c);spawn(p);send(c,{t:'start',mode,map:$('map').value,id:p.i});feed(`${p.name} 입장`)}else fromGuest(c,m)});
  c.on('close',()=>{conns=conns.filter(x=>x!==c);if(c.p){feed(`${c.p.name} 퇴장`);c.p.conn=null;c.p.name=`봇${c.p.i}`}})})};
$('join').onclick=()=>{if(peer)return;peer=new Peer();status('접속 중');
 peer.on('open',()=>{host=peer.connect('vantor-room-'+$('code').value.trim(),{reliable:true});host.on('open',()=>send(host,{t:'join',name:nick()}));host.on('data',fromHost);host.on('close',()=>{alert('방 연결이 끊겼습니다');location.reload()})});
 peer.on('error',()=>{alert('방에 접속하지 못했습니다. 번호를 확인하세요.');location.reload()})};
