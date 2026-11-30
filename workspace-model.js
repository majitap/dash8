import * as T from './vendor/three-0.160.1.module.min.js';
import {runners} from './telemetry.js';

export const sockets=Array.from({length:6},(_,i)=>({id:i+1,x:(i%3-1)*5.6,z:-1.68+Math.floor(i/3)*5.42}));
export const bladePositions=runners.map((runner,i)=>({runner,x:-7.30+1.04*i,z:-6.45}));
export const gates=[{key:'production',x:4.27,z:-6.38},{key:'staging',x:7.02,z:-6.38}];
export const deck={width:19.8,depth:15.52,z:-.42};
const PI=Math.PI,half=PI/2;
function texture(canvas) {
  const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;return tx;
}
function boardPaint() {
  const cv=document.createElement('canvas');cv.width=1536;cv.height=1200;
  const c=cv.getContext('2d'),w=cv.width,h=cv.height;
  const xy=(x,z)=>[(x/deck.width+.5)*w,((z-deck.z)/deck.depth+.5)*h];
  const track=(pts,color,width=1.6)=>{c.beginPath();pts.forEach(([x,z],i)=>{const [u,v]=xy(x,z);if(i)c.lineTo(u,v);else c.moveTo(u,v);});c.lineJoin='round';c.strokeStyle=color;c.lineWidth=width;c.stroke();};
  const via=(x,z,r,outer,inner)=>{const [u,v]=xy(x,z);c.beginPath();c.arc(u,v,r,0,2*PI);c.fillStyle=outer;c.fill();c.beginPath();c.arc(u,v,r*.43,0,2*PI);c.fillStyle=inner;c.fill();};
  const base=c.createLinearGradient(0,0,w,h);base.addColorStop(0,'#304038');base.addColorStop(.5,'#263630');base.addColorStop(1,'#1c2b25');c.fillStyle=base;c.fillRect(0,0,w,h);
  let seed=24777;const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  const traces=['#6d7c63','#58745f','#728064','#88977a','#577269'];
  const choose=a=>a[Math.floor(rand()*a.length)];
  // Silk and plated vias follow the board's routed lanes and the north–south trunks.
  for(const slot of sockets) {
    for(let i=0;i<10;i++){
      const side=slot.id%2?-1:1,z=slot.z-1.32+i*.264,x=slot.x+side*2.22;
      const end=slot.x+side*(2.47+i*.041);
      track([[x,z],[end-.05*side,z],[end,z+.07],[end,z+.48+i*.029]],choose(traces),1.5);
      via(end,z+.48+i*.029,2.3,'#b6a388','#26332a');
    }
    for(let k=0;k<13;k++) {
      const x=slot.x-1.85+k*.295,z=slot.z+2.28;
      track([[x,z-.48],[x,z-.09],[x+.13,z+.04],[x+.13,z+.23]],choose(traces),1.45);
      via(x+.13,z+.23,2.25,'#aa9d80','#28382e');
    }
  }
  for(let k=0;k<6;k++) {
    const dx=k*.090;track([[-8.69+dx,-7.05],[-8.69+dx,5.85-dx],[-8.16,6.38-dx],[7.8,6.38-dx],[8.55-dx,5.63],[8.55-dx,-5.65]],k===1?'#89bba0':'#718674',1.7);
    for(const sign of [-1,1])track([[sign*(2.52+dx),5.69],[sign*(2.52+dx),-3.93],[sign*(3.02+dx),-4.43],[sign*(4.5+dx),-4.43]],k===2?'#83b292':'#677762',1.4);
  }
  for(let j=0;j<260;j++){
    const x=rand()*w,y=rand()*h,r=rand()*2.1+.45;
    c.fillStyle=j%3?'#71817477':'#98a58e66';c.fillRect(x,y,r,1);
  }
  for(const [x,z,txt] of [[-8.2,-4.72,'RUNNER POOL'],[2.0,-4.76,'RELEASE GATES'],[-7.9,7.02,'GITLAB   /   CI·CD']]) {
    const [u,v]=xy(x,z);c.fillStyle='#b9c9b9';c.font='600 20px Consolas, monospace';c.fillText(txt,u,v);
  }
  return texture(cv);
}
function panelGeometry() {
  const s=new T.Shape(),pts=[[-.45,-.5],[.45,-.5],[.5,-.45],[.5,.45],[.45,.5],[-.45,.5],[-.5,.45],[-.5,-.45]];
  pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
  const geo=new T.ExtrudeGeometry(s,{depth:.91,bevelEnabled:true,bevelThickness:.035,bevelSize:.012,bevelSegments:1});
  geo.rotateX(-half);geo.translate(0,-.455,0);return geo;
}
function printPlate(text,sub='') {
  const cv=document.createElement('canvas');cv.width=640;cv.height=122;
  const c=cv.getContext('2d');
  c.fillStyle='#111b1b';c.fillRect(0,0,640,122);
  c.strokeStyle='#57615c';c.lineWidth=3;c.strokeRect(2,2,636,118);
  c.fillStyle='#f58c50';c.fillRect(17,18,6,85);
  c.textBaseline='middle';c.fillStyle='#e3eee7';c.font='bold 68px Arial, sans-serif';
  c.fillText(text,41,64,sub?228:541);
  if(sub){c.fillStyle='#acc6b9';c.textAlign='right';c.font='500 31px Consolas,monospace';c.fillText(sub,604,63,301);}
  return texture(cv);
}
function makeBatch(root,geo) {
  const mats={
    metal:new T.MeshStandardMaterial({color:'white',metalness:.55,roughness:.32}),
    matte:new T.MeshStandardMaterial({color:'white',metalness:.14,roughness:.65}),
    copper:new T.MeshStandardMaterial({color:'white',metalness:.70,roughness:.26}),
    led:new T.MeshBasicMaterial({color:'white',toneMapped:false})
  };
  const bins=new Map(),pose=new T.Object3D(),tint=new T.Color();
  function part(kind,style,x,y,z,w,h,d,color,rx=0,ry=0,rz=0) {
    const key=kind+'_'+style;if(!bins.has(key))bins.set(key,{items:[],kind,style});
    pose.position.set(x,y,z);pose.rotation.set(rx,ry,rz);pose.scale.set(w,h,d);pose.updateMatrix();
    bins.get(key).items.push([pose.matrix.clone(),color]);
  }
  const box=(...args)=>part('box',...args);
  const panel=(...args)=>part('panel',...args);
  const cylinder=(...args)=>part('cyl',...args);
  function finish() {
    for(const {kind,style,items} of bins.values()){
      const mesh=new T.InstancedMesh(geo[kind],mats[style],items.length);
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,tint.set(c));});
      mesh.castShadow=style!=='led';mesh.receiveShadow=style!=='led';root.add(mesh);
    }
  }
  return {part,box,panel,cylinder,finish};
}
function planeLabel(root,text,sub,x,y,z,w,d) {
  const mat=new T.MeshBasicMaterial({map:printPlate(text,sub),toneMapped:false});
  const mesh=new T.Mesh(new T.PlaneGeometry(w,d),mat);mesh.rotation.x=-half;mesh.position.set(x,y,z);root.add(mesh);
}
export function buildWorkspace(root,projects) {
  const g={box:new T.BoxGeometry(1,1,1),panel:panelGeometry(),cyl:new T.CylinderGeometry(1,1,1,20),ring:new T.TorusGeometry(1,.06,5,36),sphere:new T.SphereGeometry(1,8,6)};
  const {part,box,panel,cylinder,finish}=makeBatch(root,g);
  const screw=(x,y,z,r=.093)=>{
    cylinder('metal',x,y,z,r,.048,r,'#a2a9a2');
    box('matte',x,y+.026,z,r*1.3,.009,r*.24,'#283137',0,.58);
  };
  const stud=(x,y,z,r=.145,h=.2)=>cylinder('copper',x,y,z,r,h,r,'#baa47a');
  const edges=deck;
  panel('metal',0,-.42,edges.z,edges.width,.31,edges.depth,'#303a39');
  panel('copper',0,-.24,edges.z,edges.width-.04,.07,edges.depth-.04,'#9a7451');
  panel('matte',0,-.14,edges.z,edges.width-.06,.17,edges.depth-.06,'#273831');
  const plane=new T.Mesh(new T.PlaneGeometry(edges.width-.66,edges.depth-.57),new T.MeshStandardMaterial({map:boardPaint(),roughness:.72,metalness:.11}));plane.rotation.x=-half;plane.position.set(0,-.032,edges.z);plane.receiveShadow=true;root.add(plane);
  for(const x of [-9.28,9.28])for(const z of [-7.54,6.68]){
    stud(x,-.46,z,.26,.72);cylinder('metal',x,-.008,z,.26,.08,.26,'#b3aba0');cylinder('matte',x,.038,z,.135,.018,.135,'#263532');screw(x,.053,z,.117);
  }
  for(let i=0;i<36;i++)box('copper',-4.62+i*.264,-.14,7.237,.153,.075,.24,'#c8a36e');
  // Small SMD components terminate the bus routes around the six sockets.
  for(let i=0;i<36;i++){
    const x=i%2?8.96:-8.97,z=-6.9+Math.floor(i/2)*.71;
    box('matte',x,.069,z,.29,.16,.39,'#242b29');for(const dz of [-.15,.15])box('metal',x,.07,z+dz,.315,.165,.055,'#afa694');
  }
  const tops=[];
  sockets.forEach(({id,x,z},i)=>{
    const project=projects.find(p=>p.id===id)||{};
    const panelX=(m,dx,y,dz,w,h,d,c,rx=0,ry=0,rz=0)=>panel(m,x+dx,y,z+dz,w,h,d,c,rx,ry,rz);
    const boxX=(m,dx,y,dz,w,h,d,c,rx=0,ry=0,rz=0)=>box(m,x+dx,y,z+dz,w,h,d,c,rx,ry,rz);
    const cylX=(m,dx,y,dz,r,h,c)=>cylinder(m,x+dx,y,z+dz,r,h,r,c);
    panelX('metal',0,.083,0,4.83,.20,4.03,'#65726c');
    panelX('matte',0,.22,0,4.67,.22,3.88,'#1a2d29');
    for(let k=0;k<14;k++)for(const side of [-1,1])boxX('copper',-1.96+k*.297,.24,side*1.95,.095,.048,.22,'#d0ad73');
    for(let k=0;k<10;k++)for(const side of [-1,1])boxX('copper',side*2.34,.24,-1.54+k*.332,.18,.042,.083,'#bfa273');
    panelX('metal',0,.48,-.18,4.06,.49,2.90,'#76847e');panelX('matte',0,.71,-.18,3.97,.104,2.82,'#2d3938');
    for(const dx of [-2.13,2.13])for(const dz of [-1.72,1.66])screw(x+dx,.326,z+dz,.106);
    panelX('matte',0,.38,1.51,3.93,.11,.65,'#263133');
    planeLabel(root,String(project.short||String(id).padStart(2,'0')).slice(0,6),String(project.slug||project.name||''),x,.451,z+1.52,3.83,.61);
    const live=Number(project.running)>0;
    boxX('led',-1.93,.567,1.313,.095,.06,.14,live?'#78f0aa':'#7b9487');
    if(id===1){
      // Offset copper fins and nickel tie bars on the compute cartridge.
      for(let k=0;k<15;k++){
        const dx=-1.52+k*.216,ht=.63+.32*Math.sin((k+.4)/15*Math.PI);
        boxX(k%5===0?'copper':'metal',dx,.77+ht/2,-.25,.108,ht,2.24,k%5===0?'#c99e70':k%2?'#9ca7a2':'#acb7ab');
      }
      for(const dz of [-.88,.39])boxX('metal',0,.965,dz,3.76,.13,.135,'#d0d2bd');
      tops[i]=1.83;
    } else if(id===2) {
      panelX('metal',0,.94,-.22,3.79,.38,2.45,'#85928a');
      for(const dx of [-.91,.91]){
        cylX('matte',dx,1.155,-.22,.82,.09,'#17211f');
        part('ring','metal',x+dx,1.235,z-.22,.8,.8,.8,'#adb6aa',half);
        cylX('metal',dx,1.265,-.22,.195,.13,'#889c91');
        for(let n=0;n<9;n++){const a=n*2*PI/9;boxX('metal',dx+.41*Math.sin(a),1.22,-.22+.41*Math.cos(a),.24,.05,.52,'#495e57',.12,a+.37);}
      }
      tops[i]=1.42;
    } else if(id===3){
      for(let level=0;level<3;level++){
        const y=.85+level*.34;panelX('metal',0,y,-.24,3.62,.25,2.16,level===2?'#929f97':'#5b6a64');
        boxX('matte',0,y,.855,3.43,.195,.038,'#29352f');
        for(let n=0;n<9;n++)boxX('matte',-1.42+n*.285,y+.008,.882,.15,.075,.033,'#131e1c');
        boxX('led',1.42,y+.012,.885,.28,.037,.023,'#fba15a');
      }
      for(let n=0;n<9;n++)boxX('matte',-1.43+n*.355,1.665,-.25,.065,.02,1.28,'#53665b');
      tops[i]=1.79;
    } else if(id===4){
      panelX('metal',-.22,1.03,-.27,2.18,.53,1.73,'#bcc8bb');panelX('metal',-.22,1.319,-.27,1.70,.07,1.21,'#7c8d86');
      for(let k=0;k<4;k++){
        const dz=-1.03+k*.50;
        boxX('copper',1.32,.94,dz,.95,.122,.104,'#c2926f');cylX('copper',1.75,.92,dz,.090,.29,'#bd8a68');
        boxX('matte',-1.46,.872,dz,.68,.23,.27,'#35483e');
      }
      boxX('led',-.22,1.36,-.29,.74,.021,.052,'#b7eac7');
      tops[i]=1.51;
    } else if(id===5){
      for(let k=0;k<3;k++){
        const dx=-1.15+k*1.15;panelX('matte',dx,.88,-.19,.96,.24,2.27,'#315144');
        for(let n=0;n<3;n++)boxX('matte',dx,1.045,-.90+n*.51,.69,.16,.37,'#263332');
        boxX('copper',dx,1.006,.72,.70,.035,.26,'#c5a370');
        screw(x+dx,1.03,z-1.19,.066);
      }
      tops[i]=1.26;
    } else {
      for(let k=0;k<5;k++){
        const dx=-1.42+k*.713,h=1.02+(.15*(k%2));
        panelX('metal',dx,.80+h/2,-.27,.31,h,1.93,k%2?'#7e9289':'#a2ada1');
        for(let n=0;n<4;n++)boxX('matte',dx+.168,1.35,-.92+n*.45,.07,.41,.30,'#2e413b');
        boxX('led',dx,.83+h,-.95,.2,.03,.20,k===2?'#ff9c58':'#81be9d');
      }
      tops[i]=2.10;
    }
  });
  // The rear runner pool uses one physical card for every configured GitLab runner.
  panel('metal',-5.22,.19,-6.48,6.03,.42,2.25,'#667b70');
  bladePositions.forEach(({x,z,runner},i)=>{
    panel('metal',x,1.08,z,.89,1.75,1.75,i===4?'#4a5b57':'#87978c');
    box('matte',x,1.13,z+.9,.79,1.52,.092,'#283936');
    for(let k=0;k<6;k++)box('metal',x,1.47-k*.109,z+.962,.60,.034,.06,'#81978a');
    box('led',x,.56,z+.97,.40,.078,.05,runner.status==='paused'?'#c09165':runner.active?'#75ffac':'#6d967e');
    box('metal',x,1.98,z,.49,.064,.75,'#b7c4ba');
    const face=new T.Mesh(new T.PlaneGeometry(.69,.17),new T.MeshBasicMaterial({map:printPlate(runner.id.toUpperCase()),toneMapped:false}));
    face.position.set(x,.77,z+.969);root.add(face);
    for(const side of [-1,1]){
      box('metal',x+side*.298,1.78,z+.962,.088,.08,.047,'#91a699');
      box('matte',x+side*.298,1.78,z+.989,.048,.015,.003,'#202b28');
    }
  });
  planeLabel(root,'CI','RUNNER POOL',-5.16,.12,-4.84,4.56,.40);
  for(const gate of gates) {
    const {x,z,key}=gate,accent=key==='production'?'#ff9f60':'#79ecaa';
    panel('metal',x,.20,z,2.28,.41,2.12,'#677b71');
    for(const side of [-1,1]) {
      panel('metal',x+side*.75,1.15,z,.38,1.67,.87,'#8a9c91');
      box('led',x+side*.57,1.16,z+.36,.07,1.27,.09,accent);
    }
    panel('metal',x,1.99,z,1.85,.29,.96,'#a4b2a7');
    box('led',x,1.838,z+.38,1.33,.049,.086,accent);
    planeLabel(root,key==='production'?'PROD':'STAGE','',x,.439,z+.74,1.60,.35);
  }
  for(let k=0;k<8;k++){cylinder('metal',-1.85+(k%4)*.62,.32,-7.1+Math.floor(k/4)*.65,.22,.63,.22,'#89968b');cylinder('matte',-1.85+(k%4)*.62,.65,-7.1+Math.floor(k/4)*.65,.18,.028,.18,'#5d6e65');}
  const brand=printPlate('GitLab','CI / CD');
  const logo=new T.Mesh(new T.PlaneGeometry(3.62,.72),new T.MeshBasicMaterial({map:brand,toneMapped:false}));logo.rotation.x=-half;logo.position.set(0,.004,-5.15);root.add(logo);
  finish();
  return {g,tops};
}
