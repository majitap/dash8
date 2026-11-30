import * as T from './vendor/three-0.160.1.module.min.js';
import {sockets,gates,buildWorkspace} from './workspace-model.js';
import {addWorkspaceEffects} from './workspace-effects.js';
import {createWorkspaceMap} from './scene-map.js';

const modes=new Set(['overview','pipelines','runners','deployments','reviews']);
const views=new Set(['3d','orbit','2d']);
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const corners=(x0,x1,z0,z1,y=0)=>[v3(x0,y,z0),v3(x0,y,z1),v3(x1,y,z0),v3(x1,y,z1)];
function paintFloor(world) {
  const texture=document.createElement('canvas');texture.width=texture.height=128;
  const c=texture.getContext('2d'),gr=c.createRadialGradient(64,64,10,64,64,64);
  gr.addColorStop(0,'rgba(14,47,29,.23)');gr.addColorStop(.46,'rgba(17,46,28,.10)');gr.addColorStop(.82,'rgba(12,30,18,0)');gr.addColorStop(1,'rgba(12,30,18,0)');
  c.fillStyle=gr;c.fillRect(0,0,128,128);
  const tx=new T.CanvasTexture(texture);tx.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,toneMapped:false});
  const glow=new T.Mesh(new T.PlaneGeometry(41,41),mat);glow.rotation.x=-Math.PI/2;glow.position.set(0,-1.04,-1.3);world.add(glow);
  const shade=new T.Mesh(new T.PlaneGeometry(65,65),new T.ShadowMaterial({opacity:.24,depthWrite:false}));shade.receiveShadow=true;shade.rotation.x=-Math.PI/2;shade.position.y=-1.01;world.add(shade);
}
function lightScene(world) {
  const env=document.createElement('canvas');env.width=512;env.height=256;
  const ctx=env.getContext('2d');
  const gr=ctx.createLinearGradient(0,0,0,256);gr.addColorStop(0,'#7c8989');gr.addColorStop(.24,'#546563');gr.addColorStop(.52,'#24342f');gr.addColorStop(1,'#101715');ctx.fillStyle=gr;ctx.fillRect(0,0,512,256);
  for(const [x,y,w,h,c] of [[26,50,138,29,'#e6f0ef'],[116,90,34,56,'#a5aba4'],[272,12,95,51,'#b5d8e1'],[394,64,74,18,'#eed5a7']]){ctx.fillStyle=c;ctx.fillRect(x,y,w,h);}
  world.environment=new T.CanvasTexture(env);world.environment.colorSpace=T.SRGBColorSpace;world.environment.mapping=T.EquirectangularReflectionMapping;
  world.add(new T.HemisphereLight(0xc4dbdf,0x273b33,1.12));
  const sun=new T.DirectionalLight(0xf4f2e7,2.03);sun.position.set(-12,24,10);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-21,right:21,top:22,bottom:-22,near:.5,far:78});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.033;sun.shadow.bias=-.00046;sun.shadow.radius=3.4;world.add(sun);
  const fill=new T.DirectionalLight(0x8ad6de,.93);fill.position.set(6,10,-14);world.add(fill);
}
function freeResources(world,renderer) {
  const geometries=new Set(),materials=new Set(),textures=new Set();
  world?.traverse(item=>{
    if(item.geometry)geometries.add(item.geometry);
    const list=Array.isArray(item.material)?item.material:[item.material];
    for(const mat of list)if(mat){materials.add(mat);for(const key of ['map','alphaMap','normalMap'])if(mat[key])textures.add(mat[key]);}
    item.shadow?.map?.dispose();
  });
  for(const obj of [...geometries,...materials,...textures])obj.dispose();
  world?.environment?.dispose();renderer?.dispose();
}
export function createWorkspaceScene(host,{onProjectSelect=()=>{},projects=[],reducedMotion=false}={}) {
  const opts={onProjectSelect:pick,projects,reducedMotion};
  const layer=document.createElement('div'),mapLayer=document.createElement('div'),labels=document.createElement('div');
  for(const el of [layer,mapLayer,labels])Object.assign(el.style,{position:'absolute',inset:'0',overflow:'hidden'});
  labels.style.pointerEvents='none';layer.append(labels);
  if(getComputedStyle(host).position==='static')host.style.position='relative';
  host.append(layer,mapLayer);
  const events=new AbortController(),listen={signal:events.signal};
  const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
  let mode='overview',view='3d',id=null,activity=0,map=null,unavailable=false,wasDestroyed=false;
  let renderer,world,camera,effects,pickers=[],buttons=[],visible=true,frame=0,previousTime=0;
  let width=1,height=1,initialized=false,changed=true,transition=null,drag=null;
  let yaw=.22,pitch=.92,zoom=1;
  const anchor=v3(),goalPosition=v3(),goalAnchor=v3(),projection=v3();
  const ray=new T.Raycaster(),ndc=new T.Vector2();
  function motionReduced(){return reducedMotion||mq.matches;}
  function pick(projectId){selectProject(projectId);onProjectSelect(projectId);}
  function updateRenderer() {
    const isMap=view==='2d'||unavailable;
    layer.hidden=isMap;mapLayer.hidden=!isMap;
    host.dataset.renderer=isMap?'map':'webgl';
    host.dataset.fallback=String(unavailable);
    if(isMap) {
      if(!map)map=createWorkspaceMap(mapLayer,opts);
      map.setMode(mode);map.selectProject(id);map.setActivity(activity);
      if(frame){cancelAnimationFrame(frame);frame=0;}previousTime=0;
    } else {
      if(map){map.destroy();map=null;}
      changePose(!initialized);invalidate();
    }
  }
  function positionForView() {
    const p=sockets[Number(id)-1]||sockets[0];
    let aim,points,azimuth=.32,elevation=.80;
    if(mode==='runners'){
      aim=v3(-5.25,.86,-6.42);points=[...corners(-8.54,-1.93,-7.78,-4.71),...corners(-7.85,-2.29,-7.12,-5.55,2.29)];
      azimuth=.35;elevation=.46;
    }else if(mode==='reviews'){
      const x=id?p.x:0,z=id?p.z:-4.62;
      aim=v3(x,1.77,z);points=[...corners(x-2.97,x+2.97,z-2.38,z+2.24),...corners(x-2.35,x+2.35,z-.1,z+.38,4.02)];
      azimuth=.24;elevation=.47;
    }else if(mode==='deployments'){
      const active=gates.filter((_,i)=>!activity||i===activity-1);
      const terminals=id?[p]:sockets;
      const xs=[...terminals.map(s=>s.x),...active.map(s=>s.x)],zs=[...terminals.map(s=>s.z),...active.map(s=>s.z)];
      const x0=Math.min(...xs)-2.32,x1=Math.max(...xs)+2.32,z0=Math.min(...zs)-1.27,z1=Math.max(...zs)+2.06;
      aim=v3((x0+x1)/2,.83,(z0+z1)/2);points=[...corners(x0,x1,z0,z1),...corners(x0,x1,z0+.5,z1-.5,2.17)];
      azimuth=.18;elevation=.83;
    }else{
      aim=v3(0,.50,-.42);points=[...corners(-9.99,9.99,-8.28,7.43,-.64),...corners(-8.30,8.04,-7.56,-5.32,2.23)];
      if(mode==='pipelines')for(const s of sockets)points.push(v3(s.x,5.78,s.z));
    }
    if(view==='orbit'){azimuth=yaw;elevation=pitch;}
    const dir=v3(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation));
    const right=v3().crossVectors(v3(0,1,0),dir).normalize();
    const up=v3().crossVectors(dir,right).normalize();
    const tangent=Math.tan(T.MathUtils.degToRad(camera.fov)/2),aspect=camera.aspect;
    const sidebarMargin=mode==='overview'||mode==='pipelines'?1.035:1.07;
    function fit(){
      let required=1;
      for(const point of points){
        const delta=point.clone().sub(aim),toward=delta.dot(dir);
        required=Math.max(required,toward+sidebarMargin*Math.abs(delta.dot(right))/(aspect*tangent),toward+sidebarMargin*Math.abs(delta.dot(up))/tangent);
      }
      return required;
    }
    let distance=fit();
    if(mode==='overview'||mode==='pipelines'){
      // Balance the visible margins of the perspective-projected board, including its rear I/O modules.
      let left=Infinity,rightmost=-Infinity,low=Infinity,high=-Infinity;
      for(const point of points){
        const delta=point.clone().sub(aim),range=distance-delta.dot(dir);
        const x=delta.dot(right)/range,y=delta.dot(up)/range;
        left=Math.min(left,x);rightmost=Math.max(rightmost,x);low=Math.min(low,y);high=Math.max(high,y);
      }
      aim.addScaledVector(right,(left+rightmost)*distance*.43).addScaledVector(up,(low+high)*distance*.43);distance=fit();
    }
    if(view==='orbit')distance*=zoom;
    goalAnchor.copy(aim);goalPosition.copy(aim).addScaledVector(dir,distance);
  }
  function changePose(immediate=false) {
    if(!camera||width<2||height<2)return;
    positionForView();
    if(immediate||motionReduced()) {
      anchor.copy(goalAnchor);camera.position.copy(goalPosition);camera.lookAt(anchor);transition=null;initialized=true;
    } else {
      transition={fromPosition:camera.position.clone(),fromAnchor:anchor.clone(),time:performance.now(),duration:720};
    }
    invalidate();
  }
  function placeLabels() {
    labels.hidden=mode!=='pipelines';
    if(labels.hidden)return;
    sockets.forEach((p,i)=>{
      projection.set(p.x,effects.heights[i]+.06,p.z).project(camera);
      const button=buttons[i];button.hidden=projection.z>1||projection.z<-1||Math.abs(projection.x)>1||Math.abs(projection.y)>1;
      button.style.left=(50+projection.x*50).toFixed(3)+'%';button.style.top=(50-projection.y*50).toFixed(3)+'%';
      button.style.borderColor=id===p.id?'#98ffc5':'#547d60';
      button.style.background=id===p.id?'#c8ffd8':'#11251e';button.style.color=id===p.id?'#102619':'#e7ffed';
      const amount=String(effects.values[i]);
      if(button.textContent!==amount)button.textContent=amount;
      const project=projects.find(entry=>entry.id===p.id);
      button.setAttribute('aria-label',(project?.name||p.id)+' '+['전체 실행','실행 중','실패'][activity]+' '+amount+'건');
      button.setAttribute('aria-pressed',String(id===p.id));
    });
  }
  function draw(timestamp) {
    frame=0;
    if(wasDestroyed||view==='2d'||unavailable||!visible||document.hidden)return;
    const reduced=motionReduced(),elapsed=previousTime?(timestamp-previousTime)/1000:0;
    const moving=!reduced&&(!!transition||mode!=='pipelines'||effects.barsMoving());
    if(!changed && moving && elapsed>0 && elapsed<1/29){frame=requestAnimationFrame(draw);return;}
    previousTime=timestamp;
    const dt=Math.min(Math.max(elapsed,0),.10);
    effects.update(dt,!reduced);
    if(transition) {
      const progress=clamp((timestamp-transition.time)/transition.duration,0,1),ease=progress*progress*(3-2*progress);
      camera.position.lerpVectors(transition.fromPosition,goalPosition,ease);anchor.lerpVectors(transition.fromAnchor,goalAnchor,ease);
      if(progress===1)transition=null;
    }
    camera.lookAt(anchor);camera.updateMatrixWorld();placeLabels();
    renderer.render(world,camera);changed=false;
    if(moving)frame=requestAnimationFrame(draw);
  }
  function invalidate() {
    changed=true;
    if(!frame&&!wasDestroyed&&renderer&&visible&&!unavailable&&view!=='2d'&&!document.hidden)frame=requestAnimationFrame(draw);
  }
  function measure() {
    width=host.clientWidth;height=host.clientHeight;
    if(!renderer||!camera||width<2||height<2)return;
    const pixelRatio=Math.min(window.devicePixelRatio||1,1.55,Math.sqrt(1_100_000/(width*height)));
    renderer.setPixelRatio(Math.max(.70,pixelRatio));renderer.setSize(width,height,false);
    camera.aspect=width/height;camera.updateProjectionMatrix();changePose(true);
  }
  function setMode(value) {
    if(!modes.has(value)||mode===value)return;
    mode=value;map?.setMode(value);effects?.configure(mode,id,activity);changePose();invalidate();
  }
  function selectProject(value) {
    const next=value==null?null:Number(value);if((next!==null&&!sockets[next-1])||next===id)return;
    id=next;map?.selectProject(next);effects?.configure(mode,id,activity);
    if(mode==='reviews'||mode==='deployments')changePose();invalidate();
  }
  function setView(value) {
    if(!views.has(value)||view===value)return;
    view=value;
    if(view==='orbit'){yaw=.35;pitch=.80;zoom=1;}
    if(renderer){renderer.domElement.style.cursor=view==='orbit'?'grab':'pointer';renderer.domElement.style.touchAction=view==='orbit'?'none':'pan-y';renderer.domElement.tabIndex=0;}
    updateRenderer();
  }
  function setActivity(value){
    const next=Number(value);
    if(![0,1,2].includes(next)||next===activity)return;
    activity=next;map?.setActivity(next);effects?.configure(mode,id,next);
    if(mode==='deployments')changePose();invalidate();
  }
  function hit(x,y) {
    const rect=renderer.domElement.getBoundingClientRect();
    ndc.set((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2);
    ray.setFromCamera(ndc,camera);return ray.intersectObjects(pickers,false)[0]?.object.userData.project;
  }
  function bindCanvas(canvas) {
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();unavailable=true;updateRenderer();},listen);
    canvas.addEventListener('webglcontextrestored',()=>{unavailable=false;renderer.shadowMap.needsUpdate=true;measure();updateRenderer();},listen);
    canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      drag={x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,id:e.pointerId,moved:false};
      if(view==='orbit'){canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';}
    },listen);
    canvas.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id)return;
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)drag.moved=true;
      if(view==='orbit'&&drag.moved){
        yaw-=(e.clientX-drag.px)*.007;pitch=clamp(pitch+(e.clientY-drag.py)*.006,.34,1.36);changePose(true);
      }
      drag.px=e.clientX;drag.py=e.clientY;
    },listen);
    canvas.addEventListener('pointerup',e=>{
      if(!drag||e.pointerId!==drag.id)return;
      const tapped=!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7;drag=null;
      if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
      canvas.style.cursor=view==='orbit'?'grab':'pointer';
      if(tapped){const project=hit(e.clientX,e.clientY);if(project)pick(project);}
    },listen);
    canvas.addEventListener('pointercancel',()=>{drag=null;},listen);
    canvas.addEventListener('wheel',e=>{if(view!=='orbit')return;e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.0011),.61,1.42);changePose(true);},{...listen,passive:false});
    canvas.addEventListener('keydown',e=>{
      const key=e.key;
      if(view!=='orbit'){
        const at=id||1,offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-3,ArrowDown:3};
        if(key in offset||key==='Home'||key==='End'||key==='Enter'){
          e.preventDefault();pick(key==='Home'?1:key==='End'?6:clamp(at+(offset[key]||0),1,6));
        }
        return;
      }
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(key))return;
      e.preventDefault();
      if(key==='ArrowLeft')yaw-=.14;if(key==='ArrowRight')yaw+=.14;
      if(key==='ArrowUp')pitch=clamp(pitch+.10,.34,1.36);if(key==='ArrowDown')pitch=clamp(pitch-.10,.34,1.36);
      if(key==='+'||key==='=')zoom=clamp(zoom-.11,.61,1.42);if(key==='-')zoom=clamp(zoom+.11,.61,1.42);
      if(key==='Home'){yaw=.35;pitch=.80;zoom=1;}changePose(true);
    },listen);
  }
  try {
    renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
    renderer.setClearColor(0x07130d,0);renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
    const canvas=renderer.domElement;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','GitLab 3D 워크스페이스. 방향키로 프로젝트를 선택합니다. 궤도 뷰에서는 방향키로 회전하고 더하기, 빼기 키로 확대하거나 축소합니다.');
    canvas.tabIndex=0;Object.assign(canvas.style,{display:'block',width:'100%',height:'100%',cursor:'pointer',touchAction:'pan-y'});
    layer.prepend(canvas);bindCanvas(canvas);
    world=new T.Scene();lightScene(world);paintFloor(world);
    const board=new T.Group();world.add(board);const {g,tops}=buildWorkspace(board,projects);effects=addWorkspaceEffects(board,g,tops,projects);
    camera=new T.PerspectiveCamera(37,1,.15,190);
    const blank=new T.MeshBasicMaterial({visible:false});
    pickers=sockets.map(p=>{
      const target=new T.Mesh(g.box,blank);target.scale.set(4.83,tops[p.id-1],4.05);target.position.set(p.x,tops[p.id-1]/2,p.z);target.userData.project=p.id;world.add(target);return target;
    });
    buttons=sockets.map(p=>{
      const button=document.createElement('button');button.type='button';button.tabIndex=0;button.dataset.sceneProject=p.id;
      Object.assign(button.style,{position:'absolute',transform:'translate(-50%,-100%)',pointerEvents:'auto',minWidth:'27px',fontFamily:'inherit',fontWeight:'700',fontSize:'clamp(11px,1vw,14px)',lineHeight:'1.2',letterSpacing:'-.02em',border:'1px solid #547d60',borderRadius:'5px',padding:'3px 5px',boxShadow:'0 2px 8px #06130e80',cursor:'pointer'});
      button.addEventListener('click',()=>pick(p.id),listen);labels.append(button);return button;
    });
    effects.configure(mode,id,activity);measure();
  } catch(error) {
    freeResources(world,renderer);renderer=null;unavailable=true;
    console.info('GitLab workspace uses its circuit map on this device.',error.message);
  }
  const resizer=new ResizeObserver(measure);resizer.observe(host);
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible)invalidate();else if(frame){cancelAnimationFrame(frame);frame=0;previousTime=0;}
  });
  observer.observe(host);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;previousTime=0;}else invalidate();
  },listen);
  mq.addEventListener('change',()=>{changePose(true);invalidate();},listen);
  updateRenderer();
  return {setMode,selectProject,setView,setActivity,destroy(){
    wasDestroyed=true;if(frame)cancelAnimationFrame(frame);events.abort();resizer.disconnect();observer.disconnect();
    map?.destroy();freeResources(world,renderer);layer.remove();mapLayer.remove();delete host.dataset.renderer;delete host.dataset.fallback;
  }};
}
