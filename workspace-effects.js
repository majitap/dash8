import * as T from './vendor/three-0.160.1.module.min.js';
import {sockets,bladePositions,gates} from './workspace-model.js';
import {getScope} from './data.js';

const mint='#7affb3',orange='#ff9957',ice='#b2ecff';
const v=(x,y,z)=>new T.Vector3(x,y,z);
const basic=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1,toneMapped:false});
function mesh(parent,geo,mat,x,y,z,sx=1,sy=1,sz=1){
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;
}
function cable(parent,pts,color,r=.026){
  const group=new T.Group(),mat=basic(color),up=v(0,1,0);
  const geo=new T.CylinderGeometry(r,r,1,7);parent.add(group);
  for(let n=1;n<pts.length;n++){
    const a=pts[n-1],b=pts[n],diff=b.clone().sub(a),len=diff.length();
    if(!len)continue;
    const pipe=new T.Mesh(geo,mat);pipe.scale.y=len;pipe.position.lerpVectors(a,b,.5);
    pipe.quaternion.setFromUnitVectors(up,diff.normalize());group.add(pipe);
  }
  return group;
}
function ribbon(parent,pts,color,r){
  const path=new T.CurvePath();
  for(let n=1;n<pts.length;n++)path.add(new T.LineCurve3(pts[n-1],pts[n]));
  cable(parent,pts,color,r);
  return path;
}
function glowMap(){
  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'rgba(255,255,255,.95)');grad.addColorStop(.22,'rgba(255,255,255,.55)');grad.addColorStop(.62,'rgba(255,255,255,.10)');grad.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  return new T.CanvasTexture(c);
}
function glow(parent,map,color,size) {
  const sp=new T.Sprite(new T.SpriteMaterial({color,map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  sp.scale.set(size,size,1);parent.add(sp);return sp;
}
function plateLoop(parent,dx,dz,y,color,r){
  const b=.23;
  const pts=[[-dx+b,-dz],[dx-b,-dz],[dx,-dz+b],[dx,dz-b],[dx-b,dz],[-dx+b,dz],[-dx,dz-b],[-dx,-dz+b],[-dx+b,-dz]];
  return cable(parent,pts.map(([x,z])=>v(x,y,z)),color,r);
}
function hologram(){
  return new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{uColor:{value:new T.Color(mint)}},
    vertexShader:'varying vec3 vPos; void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform vec3 uColor; varying vec3 vPos; void main(){float y=vPos.y+.5;float edge=max(smoothstep(.44,.493,abs(vPos.x))*smoothstep(.44,.493,abs(vPos.z)),smoothstep(.46,.497,abs(vPos.y))); float band=step(.94,fract(y*11.0))*.20;gl_FragColor=vec4(uColor,.11+.16*y+edge*.48+band);}'});
}
export function addWorkspaceEffects(root,g,tops,projects){
  const light=glowMap(),selection=new T.Group();root.add(selection);
  plateLoop(selection,2.47,2.07,.30,mint,.039);
  for(const sign of [-1,1])for(const side of [-1,1]){
    const marker=mesh(selection,g.box,basic('#c3ffd6'),sign*2.3,.32,side*2.08,.27,.05,.068);
    marker.rotation.y=0;
  }
  const columnsGroup=new T.Group(),runnersGroup=new T.Group(),transfers=new T.Group(),reviews=new T.Group();root.add(columnsGroup,runnersGroup,transfers,reviews);
  const columns=sockets.map((s,i)=>{
    const material=hologram(),pole=mesh(columnsGroup,g.box,material,s.x,tops[i],s.z,1,.01,.91);
    const ringMat=basic(mint),cap=mesh(columnsGroup,g.box,ringMat,s.x,tops[i],s.z,1.04,.035,.94);
    return {material,pole,cap};
  });
  const scans=bladePositions.map(({x,z,runner})=>{
    const group=new T.Group();runnersGroup.add(group);group.position.set(x,0,z);
    const ring=plateLoop(group,.50,.93,1,mint,.030);
    const beam=mesh(group,g.box,basic(mint,.13),0,1,0,.98,.16,1.83);
    const point=glow(group,light,mint,.64);point.position.set(0,1,.95);return {group,ring,beam,point,runner};
  });
  const routes=sockets.map((socket,i)=>gates.map(({x:gx,z:gz,key},j)=>{
    const group=new T.Group();transfers.add(group);
    const {x,z}=socket,sign=x>0?-1:1,edge=x+sign*2.38,alley=x+sign*(2.71+j*.11),lane=-4.11-j*.17;
    const positions=[v(edge,.28,z),v(alley,.24,z-sign*.14),v(alley,.24,lane+.25),v(alley+.26,.24,lane),v(gx-.28,.24,lane),v(gx,.24,lane-.28),v(gx,.51,gz+.95),v(gx,.61,gz-.32)];
    const color=j?mint:orange,path=ribbon(group,positions,color,.033);
    const packets=Array.from({length:2},()=>{
      const packet=new T.Group();group.add(packet);
      mesh(packet,g.sphere,basic('#f5fff7'),0,0,0,.092,.092,.092);glow(packet,light,color,.69);return packet;
    });
    return {group,path,packets,key,i,j};
  }));
  // The graph stands in the X/Y plane. Each split represents the selected project's actual review states.
  const head=v(-1.93,.29,0),origin=v(-1.07,.29,0),trunk=v(1.56,.29,0),tip=v(2.13,.29,0);
  cable(reviews,[head,tip],mint,.045);
  const mr={
    opened:[origin,v(-.47,1.37,0),v(.91,1.37,0)],
    merged:[origin,v(-.49,.78,.28),v(.73,.78,.28),trunk]
  };
  const reviewBranches={};
  for(const [status,points] of Object.entries(mr)){
    const group=new T.Group();reviews.add(group);
    const color=status==='opened'?orange:ice,path=ribbon(group,points,color,.046);
    for(const p of points.slice(1)){
      const m=mesh(group,g.sphere,basic(color),p.x,p.y,p.z,.102,.102,.102);glow(m,light,color,2.1);
    }
    const packet=glow(group,light,color,.63);reviewBranches[status]={group,path,packet};
  }
  for(const p of [head,origin,trunk,tip])mesh(reviews,g.sphere,basic('#c7ffe0'),p.x,p.y,p.z,.11,.11,.11);
  let current='overview',activity=0,time=0,elapsed=2;
  const heights=tops.slice(),values=sockets.map(()=>0),from=sockets.map(()=>0),target=from.slice(),rises=from.slice();
  function configure(mode,id,filter){
    const changeBars=mode==='pipelines'&&(mode!==current||filter!==activity);
    const previousMode=current;current=mode;activity=filter;
    const s=sockets[Number(id)-1]||sockets[0],scope=getScope(id);
    selection.position.set(s.x,0,s.z);selection.visible=!!id&&mode!=='runners';
    columnsGroup.visible=mode==='pipelines';runnersGroup.visible=mode==='runners';reviews.visible=mode==='reviews';
    transfers.visible=mode==='overview'||mode==='deployments';
    const metric=['runs','running','failed'][filter]||'runs';
    sockets.forEach(({id},i)=>{values[i]=Number(projects.find(p=>p.id===id)?.[metric])||0;});
    const max=Math.max(1,...values);
    columns.forEach((c,i)=>{
      c.material.uniforms.uColor.value.set([mint,ice,orange][filter]||mint);c.cap.material.color.set([mint,ice,orange][filter]||mint);
      if(changeBars){from[i]=elapsed>=1.45||mode!==previousMode?0:rises[i];target[i]=3.45*values[i]/max;}
    });
    if(changeBars)elapsed=0;
    scans.forEach(({group,runner})=>{group.visible=scope.runners.some(r=>r.id===runner.id)&&(filter===0||(filter===1?runner.active>0:runner.active===0&&runner.status==='online'));});
    routes.forEach((pair,i)=>{
      const records=getScope(i+1),matches=mode==='overview'?(filter===0?projects.find(p=>p.id===i+1)?.running:filter===1?records.pipelines.some(p=>p.status==='failed'):records.incidents.some(p=>p.status!=='resolved')):true;
      pair.forEach(({group,key,j})=>{group.visible=Boolean(matches)&&(!id||i===id-1)&&
        (mode==='overview'?j===i%2:filter===0||filter===j+1)&&records.deployments.some(p=>p.environment===key);});
    });
    reviews.position.set(id?s.x:0,id?tops[s.id-1]+.37:1.52,id?s.z:-4.62);
    Object.entries(reviewBranches).forEach(([status,{group}])=>{group.visible=(filter===0||(filter===1?'opened':'merged')===status)&&scope.reviews.some(r=>r.status===status);});
  }
  function update(dt,animate){
    if(animate)time+=dt;
    if(current==='pipelines'){
      elapsed=animate?elapsed+dt:2;
      columns.forEach(({pole,cap},i)=>{
        const p=Math.max(0,Math.min(1,(elapsed-i*.061)/.9));
        const h=from[i]+(target[i]-from[i])*(1-Math.pow(1-p,3));rises[i]=h;
        pole.visible=cap.visible=h>.02;pole.scale.y=Math.max(.005,h);pole.position.y=tops[i]+h/2;
        cap.position.y=tops[i]+h;heights[i]=cap.position.y+.16;
      });
    }
    if(current==='runners')scans.forEach(({ring,beam,point,runner},i)=>{
      const y=runner.active > 0 ? .87+.61*Math.sin(time*2.45+i*.68) : .42;
      ring.position.y=y-.84;beam.position.y=y+.16;point.position.y=y+.16;
      beam.visible=point.visible=runner.active>0;
    });
    if(transfers.visible)routes.forEach(pair=>pair.forEach(({group,path,packets,i,j})=>{
      if(group.visible)packets.forEach((packet,k)=>packet.position.copy(path.getPointAt((time*.19+i*.16+j*.08+k*.5)%1)));
    }));
    if(reviews.visible)Object.values(reviewBranches).forEach(({group,packet,path})=>{if(group.visible)packet.position.copy(path.getPointAt((.24+time*.3)%1));});
  }
  return {configure,update,heights,values,barsMoving:()=>elapsed<1.35};
}
