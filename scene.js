import * as T from './vendor/three-0.160.1.module.min.js';
import {plots,bed,buildFarm} from './farm-model.js';
import {addEffects} from './farm-effects.js';
import {createFarmMap} from './scene-map.js';

const modes=new Set(['overview','yield','crop','logistics','contracts']);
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
  world.add(new T.HemisphereLight(0xc4e5cb,0x39442e,1.12));
  const sun=new T.DirectionalLight(0xf0f4d9,2.11);sun.position.set(-12,24,10);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-21,right:21,top:22,bottom:-22,near:.5,far:78});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.033;sun.shadow.bias=-.00046;sun.shadow.radius=3.4;world.add(sun);
  const fill=new T.DirectionalLight(0x8fddab,.68);fill.position.set(6,10,-14);world.add(fill);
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
  renderer?.dispose();
}
export function createFarmScene(host,{onFieldSelect=()=>{},fields=[],reducedMotion=false}={}) {
  const opts={onFieldSelect:pick,fields,reducedMotion};
  const layer=document.createElement('div'),mapLayer=document.createElement('div'),labels=document.createElement('div');
  for(const el of [layer,mapLayer,labels])Object.assign(el.style,{position:'absolute',inset:'0',overflow:'hidden'});
  labels.style.pointerEvents='none';layer.append(labels);
  if(getComputedStyle(host).position==='static')host.style.position='relative';
  host.append(layer,mapLayer);
  const events=new AbortController(),listen={signal:events.signal};
  const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
  let mode='overview',view='3d',id=4,irrigating=false,shipment='ready',contracted=false,map=null,unavailable=false,wasDestroyed=false;
  let renderer,world,camera,effects,pickers=[],buttons=[],visible=true,frame=0,previousTime=0;
  let width=1,height=1,initialized=false,changed=true,transition=null,drag=null;
  let yaw=.22,pitch=.92,zoom=1;
  const anchor=v3(),goalPosition=v3(),goalAnchor=v3(),projection=v3();
  const ray=new T.Raycaster(),ndc=new T.Vector2();
  function motionReduced(){return reducedMotion||mq.matches;}
  function pick(fieldId){selectField(fieldId);onFieldSelect(fieldId);}
  function updateRenderer() {
    const isMap=view==='2d'||unavailable;
    layer.hidden=isMap;mapLayer.hidden=!isMap;
    host.dataset.renderer=isMap?'map':'webgl';
    host.dataset.fallback=String(unavailable);
    if(isMap) {
      if(!map)map=createFarmMap(mapLayer,opts);
      map.setMode(mode);map.selectField(id);map.setIrrigating(irrigating);
      map.setShipment?.(shipment);map.setContracted?.(contracted);
      if(frame){cancelAnimationFrame(frame);frame=0;}previousTime=0;
    } else {
      if(map){map.destroy();map=null;}
      changePose(!initialized);invalidate();
    }
  }
  function positionForView() {
    const p=plots[id-1];
    let aim,points,azimuth=.22,elevation=.92;
    if(mode==='crop') {
      aim=v3(p.x,.78,p.z);points=[...corners(p.x-3.31,p.x+3.31,p.z-3.2,p.z+3.2),v3(p.x,3.85,p.z)];
      azimuth=.43;elevation=.77;
    } else if(mode==='contracts') {
      aim=v3(.10,3.1,-10.35);points=[...corners(-4.46,4.46,-12.45,-7.5),...corners(-2.55,2.55,-10.63,-10.13,6.3)];
      azimuth=.30;elevation=.38;
    } else if(mode==='logistics') {
      const truck=effects.truckPosition;
      aim=v3(truck.x*.52-.42,1,truck.z*.52-4.55);
      points=[...corners(-5.8,3.35,-12.1,-7.39),v3(.3,4.67,-10.43),...corners(truck.x-1.42,truck.x+1.42,truck.z-1.42,truck.z+1.42)];
      azimuth=.29;elevation=.68;
    } else {
      aim=v3(.05,.61,-1.05);points=[...corners(-10.05,10.05,-13.46,10.84,-.71),
        v3(-7.5,4.65,-11.2),v3(-5.3,4.92,-10.89),v3(.1,5.3,-10.45),v3(8.96,3.35,-11.84)];
      if(mode==='yield')for(const f of plots)points.push(v3(f.x,4.27,f.z));
    }
    if(view==='orbit'){azimuth=yaw;elevation=pitch;}
    const dir=v3(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation));
    const right=v3().crossVectors(v3(0,1,0),dir).normalize();
    const up=v3().crossVectors(dir,right).normalize();
    const tangent=Math.tan(T.MathUtils.degToRad(camera.fov)/2),aspect=camera.aspect;
    const sidebarMargin=mode==='overview'||mode==='yield'?1.035:1.07;
    function fit(){
      let required=1;
      for(const point of points){
        const delta=point.clone().sub(aim),toward=delta.dot(dir);
        required=Math.max(required,toward+sidebarMargin*Math.abs(delta.dot(right))/(aspect*tangent),toward+sidebarMargin*Math.abs(delta.dot(up))/tangent);
      }
      return required;
    }
    let distance=fit();
    if(mode==='overview'||mode==='yield'){
      // Balance the visible margins of the perspective-projected island, including its taller rear facilities.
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
    labels.hidden=mode!=='yield';
    if(labels.hidden)return;
    plots.forEach((p,i)=>{
      projection.set(p.x,effects.heights[i]+.06,p.z).project(camera);
      const button=buttons[i];button.hidden=projection.z>1||projection.z<-1||Math.abs(projection.x)>1||Math.abs(projection.y)>1;
      button.style.left=(50+projection.x*50).toFixed(3)+'%';button.style.top=(50-projection.y*50).toFixed(3)+'%';
      button.style.borderColor=id===p.id?'#98ffc5':'#547d60';
      button.style.background=id===p.id?'#cbffcf':'#132b20';button.style.color=id===p.id?'#102619':'#e7ffed';
    });
  }
  function draw(timestamp) {
    frame=0;
    if(wasDestroyed||view==='2d'||unavailable||!visible||document.hidden)return;
    const reduced=motionReduced(),elapsed=previousTime?(timestamp-previousTime)/1000:0;
    const moving=!reduced&&(!!transition||mode!=='yield'||effects.yieldAnimating());
    if(!changed && moving && elapsed>0 && elapsed<1/29){frame=requestAnimationFrame(draw);return;}
    previousTime=timestamp;
    const dt=Math.min(Math.max(elapsed,0),.10);
    effects.update(dt,!reduced);
    if(transition) {
      const progress=clamp((timestamp-transition.time)/transition.duration,0,1),ease=progress*progress*(3-2*progress);
      camera.position.lerpVectors(transition.fromPosition,goalPosition,ease);anchor.lerpVectors(transition.fromAnchor,goalAnchor,ease);
      if(progress===1)transition=null;
    } else if(mode==='logistics'&&view==='3d'){
      positionForView();camera.position.copy(goalPosition);anchor.copy(goalAnchor);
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
    mode=value;map?.setMode(value);effects?.configure(mode,id,irrigating);changePose();invalidate();
  }
  function selectField(value) {
    const next=Number(value);if(!plots[next-1]||next===id)return;
    id=next;map?.selectField(next);effects?.configure(mode,id,irrigating);
    if(mode==='crop')changePose();invalidate();
  }
  function setView(value) {
    if(!views.has(value)||view===value)return;
    view=value;
    if(view==='orbit'){yaw=.35;pitch=.80;zoom=1;}
    if(renderer){renderer.domElement.style.cursor=view==='orbit'?'grab':'pointer';renderer.domElement.style.touchAction=view==='orbit'?'none':'pan-y';renderer.domElement.tabIndex=view==='orbit'?0:-1;}
    updateRenderer();
  }
  function setIrrigating(value) {
    if(irrigating===!!value)return;
    irrigating=!!value;map?.setIrrigating(irrigating);effects?.configure(mode,id,irrigating);invalidate();
  }
  function setShipment(value) {
    if(!['ready','transit','delivered'].includes(value)||value===shipment)return;
    shipment=value;map?.setShipment?.(shipment);effects?.setShipment(shipment);
    if(mode==='logistics')changePose();invalidate();
  }
  function setContracted(value) {
    if(contracted===!!value)return;
    contracted=!!value;map?.setContracted?.(contracted);effects?.setContracted(contracted);invalidate();
  }
  function hit(x,y) {
    const rect=renderer.domElement.getBoundingClientRect();
    ndc.set((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2);
    ray.setFromCamera(ndc,camera);return ray.intersectObjects(pickers,false)[0]?.object.userData.field;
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
      if(tapped){const field=hit(e.clientX,e.clientY);if(field)pick(field);}
    },listen);
    canvas.addEventListener('pointercancel',()=>{drag=null;},listen);
    canvas.addEventListener('wheel',e=>{if(view!=='orbit')return;e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.0011),.61,1.42);changePose(true);},{...listen,passive:false});
    canvas.addEventListener('keydown',e=>{
      if(view!=='orbit')return;
      const key=e.key;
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
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.94;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
    const canvas=renderer.domElement;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Interactive three-dimensional soybean farm. Orbit mode supports arrow keys and plus or minus to zoom.');
    canvas.tabIndex=-1;Object.assign(canvas.style,{display:'block',width:'100%',height:'100%',cursor:'pointer',touchAction:'pan-y'});
    layer.prepend(canvas);bindCanvas(canvas);
    world=new T.Scene();lightScene(world);paintFloor(world);
    const farm=new T.Group();world.add(farm);const {g}=buildFarm(farm);effects=addEffects(farm,g,fields);
    camera=new T.PerspectiveCamera(37,1,.15,190);
    const blank=new T.MeshBasicMaterial({visible:false});
    pickers=plots.map(p=>{
      const target=new T.Mesh(g.box,blank);target.scale.set(bed.width,.52,bed.depth);target.position.set(p.x,.35,p.z);target.userData.field=p.id;world.add(target);return target;
    });
    buttons=plots.map(p=>{
      const button=document.createElement('button');button.type='button';button.tabIndex=-1;button.dataset.sceneField=p.id;
      const value=Number(fields.find(v=>v.id===p.id)?.yield)||0;button.textContent=value.toFixed(1);
      button.setAttribute('aria-label','Field '+p.id+', yield '+value.toFixed(1)+' tonnes per hectare');
      Object.assign(button.style,{position:'absolute',transform:'translate(-50%,-100%)',pointerEvents:'auto',minWidth:'27px',fontFamily:'inherit',fontWeight:'700',fontSize:'clamp(11px,1vw,14px)',lineHeight:'1.2',letterSpacing:'-.02em',border:'1px solid #547d60',borderRadius:'5px',padding:'3px 5px',boxShadow:'0 2px 8px #06130e80',cursor:'pointer'});
      button.addEventListener('click',()=>pick(p.id),listen);labels.append(button);return button;
    });
    effects.configure(mode,id,irrigating);measure();
  } catch(error) {
    freeResources(world,renderer);renderer=null;unavailable=true;
    console.info('Arvora farm uses the aerial map on this device.',error.message);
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
  return {setMode,selectField,setIrrigating,setView,setShipment,setContracted,destroy(){
    wasDestroyed=true;if(frame)cancelAnimationFrame(frame);events.abort();resizer.disconnect();observer.disconnect();
    map?.destroy();freeResources(world,renderer);layer.remove();mapLayer.remove();delete host.dataset.renderer;delete host.dataset.fallback;
  }};
}
