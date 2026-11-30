import * as T from './vendor/three-0.160.1.module.min.js';
import {plots,bed,route,buildTruck} from './farm-model.js';

const sea='#79ffc1';
function basic(color,opacity=1) {return new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity>=1,side:T.DoubleSide});}
function item(parent,geo,mat,x,y,z,sx=1,sy=1,sz=1) {
  const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;
}
function glowTexture() {
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
  const c=canvas.getContext('2d');const grd=c.createRadialGradient(32,32,0,32,32,32);
  grd.addColorStop(0,'rgba(224,255,232,.93)');grd.addColorStop(.12,'rgba(170,255,205,.75)');
  grd.addColorStop(.32,'rgba(91,248,150,.29)');grd.addColorStop(.7,'rgba(61,243,139,.06)');grd.addColorStop(1,'rgba(61,243,139,0)');
  c.fillStyle=grd;c.fillRect(0,0,64,64);return new T.CanvasTexture(canvas);
}
function beam(color,opacity) {
  // Keep the body translucent, with a brighter emitting edge toward the top.
  return new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(color)},density:{value:opacity}},
    vertexShader:'varying float level;void main(){level=clamp(position.y+.5,0.,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'#include <common>\nuniform vec3 tint;uniform float density;varying float level;void main(){float a=density*(.34+.52*level+.6*pow(level,7.));gl_FragColor=vec4(tint,a);\n#include <colorspace_fragment>\n}',
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide
  });
}
function stroke(parent,points,color,opacity=1,closed=false) {
  const verts=points.map(p=>new T.Vector3(...p));if(closed)verts.push(verts[0].clone());
  const line=new T.Line(new T.BufferGeometry().setFromPoints(verts),new T.LineBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity>=1}));
  parent.add(line);return line;
}
function documentTexture() {
  const cv=document.createElement('canvas');cv.width=256;cv.height=160;
  const c=cv.getContext('2d');c.fillStyle='rgba(35,175,95,.74)';c.fillRect(0,0,256,160);
  c.strokeStyle='rgba(138,255,181,.96)';c.lineWidth=3;c.strokeRect(2,2,252,156);
  c.fillStyle='rgba(170,255,198,.91)';c.fillRect(23,21,28,9);c.fillRect(59,23,61,4);
  [190,151,180,111].forEach((w,i)=>c.fillRect(23,55+15*i,w,i===0?4:3));
  c.strokeStyle='rgba(143,255,183,.9)';c.beginPath();c.moveTo(178,137);c.lineTo(188,127);c.lineTo(199,129);c.lineTo(207,113);c.lineTo(224,117);c.stroke();
  const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;return tx;
}
export function addEffects(root,g,fields) {
  const group=()=>{const o=new T.Group();root.add(o);return o;};
  const glowMap=glowTexture();
  const glowMat=new T.SpriteMaterial({map:glowMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const glow=(parent,x,y,z,size)=>{const s=new T.Sprite(glowMat);s.position.set(x,y,z);s.scale.set(size,size,1);parent.add(s);return s;};
  const ring=new T.RingGeometry(.974,1,64);ring.rotateX(-Math.PI/2);
  const flatCircle=new T.CircleGeometry(1,60);flatCircle.rotateX(-Math.PI/2);
  const cone=new T.ConeGeometry(1,1,36,1,true);
  const soilY=.20;

  const lamps=group();
  for(let k=0;k<4;k++) {
    const x=-1.9+1.18*k,z=-8.795;
    item(lamps,g.box,basic('#40935f'),x,.80,z,.87,1.06,.016);
    for(let n=0;n<4;n++)item(lamps,g.box,basic('#387e55'),x,.45+n*.22,z+.012,.87,.018,.022);
    glow(lamps,x,1.57,z,.55);
  }
  item(lamps,flatCircle,new T.MeshPhongMaterial({color:'#295449',specular:'#d7ffe7',shininess:70,transparent:true,opacity:.86}),6.78,1.037,-10.26,1.36,1,1.36);
  item(lamps,ring,basic('#a5e8bc',.74),6.78,1.072,-10.26,1.41,1,1.41);
  for(const [x,z] of [[3.01,7.7],[-3.02,-5.5],[3.02,1.7],[-2.55,-8.3],[7.4,-11.98]]) {
    item(lamps,g.pole,basic('#99c6a0'),x,.47,z,.05,.73,.05);
    item(lamps,g.box,basic('#d7fff0'),x,.86,z,.16,.11,.18);glow(lamps,x,.91,z,.91);
  }
  const selection=group();
  const w=bed.width/2,d=bed.depth/2;
  stroke(selection,[[-w,.23,-d],[w,.23,-d],[w,.23,d],[-w,.23,d]],'#7af3ac',.67,true);
  for(const a of [-1,1])for(const b of [-1,1]){
    item(selection,g.box,basic('#bcffd9'),a*(w-.23),.235,b*d,.53,.028,.063);
    item(selection,g.box,basic('#bcffd9'),a*w,.235,b*(d-.23),.064,.028,.52);
  }
  const sweep=group();const scanPlane=item(sweep,g.box,beam('#7df8ad',.49),0,.29,0,5.16,.14,.17);
  const wash=item(sweep,g.box,basic('#7df6ad',.12),0,.56,0,5.1,.015,4.77);
  const glints=[];
  for(let j=0;j<5;j++)for(let i=0;i<6;i++){const spark=glow(sweep,-2.08+i*.82,.54,-1.83+j*.89,.71);glints.push(spark);}

  const harvest=group(),heights=[],pillars=[];
  const worst=Math.min(...fields.map(f=>Number(f.yield)));
  plots.forEach((p,i)=>{
    const value=Number(fields.find(f=>f.id===p.id)?.yield)||0,h=Math.max(.18,value*.88);
    heights[i]=h+soilY+.32;
    const tint=value===worst?'#fad586':'#9bffcb';
    const rise=new T.Group();rise.position.set(p.x,soilY,p.z);harvest.add(rise);pillars.push({rise,h});
    const obj=item(rise,g.box,beam(tint,.47),0,h/2,0,1.44,h,1.38);
    const edge=new T.LineSegments(new T.EdgesGeometry(g.box),new T.LineBasicMaterial({color:tint,transparent:true,opacity:.5,depthWrite:false}));obj.add(edge);
    item(rise,g.box,basic(tint,.5),0,h+.01,0,1.44,.032,1.38);
    glow(rise,0,h+.04,0,2.53);
  });

  const crop=group(),drone=new T.Group();crop.add(drone);
  const metal=new T.MeshStandardMaterial({color:'#344a45',roughness:.46,metalness:.38,flatShading:true});
  const housing=new T.MeshStandardMaterial({color:'#c2cdb6',roughness:.63,metalness:.12,flatShading:true});
  const rotor=new T.MeshBasicMaterial({color:'#89e8b0',transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide});
  item(drone,g.box,metal,0,0,0,.68,.22,.86);item(drone,g.box,housing,0,.11,-.03,.47,.08,.59);
  item(drone,g.cyl,basic('#d1ffe1'),0,-.135,.2,.11,.05,.11);
  const blades=[];
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const arm=item(drone,g.box,metal,sx*.36,.02,sz*.37,.72,.06,.065);arm.rotation.y=-sx*sz*.79;
    item(drone,g.cyl,metal,sx*.65,.08,sz*.65,.085,.15,.085);
    item(drone,flatCircle,rotor,sx*.65,.169,sz*.65,.38,1,.38);
    const blade=item(drone,g.box,basic('#a7cbb0',.77),sx*.65,.181,sz*.65,.7,.014,.074);blades.push(blade);
    item(drone,g.box,metal,sx*.22,-.22,sz*.27,.042,.32,.042);
  }
  for(const sx of [-1,1])item(drone,g.box,metal,sx*.22,-.38,0,.054,.047,.74);
  const scanCone=item(crop,cone,beam('#78ffad',.47),0,1.72,0,1.76,2.55,1.76);
  const footprint=item(crop,flatCircle,basic('#58f7aa',.14),0,.54,0,1.76,1,1.76);
  const scanRing=item(crop,ring,basic('#93ffbd',.72),0,.555,0,1.76,1,1.76);
  const scanSlice=item(crop,ring,basic('#a4ffcc',.36),0,1.4,0);
  glow(drone,0,-.22,.05,.37);
  const irrigation=group(),wet=[];
  for(let i=0;i<3;i++)wet.push(item(irrigation,ring,basic('#94f9d9',.5),0,.6,0));
  const mistMat=new T.LineBasicMaterial({color:'#b6ffe9',transparent:true,opacity:.48,depthWrite:false});
  const mist=[];
  for(let i=0;i<12;i++){
    const a=i*Math.PI*2/12,points=[];
    for(let j=0;j<=12;j++){const u=j/12,r=.12+1.97*u;points.push(new T.Vector3(r*Math.cos(a),.33+1.27*Math.sin(u*Math.PI),r*Math.sin(a)));}
    const strand=new T.Line(new T.BufferGeometry().setFromPoints(points),mistMat);irrigation.add(strand);mist.push(strand);
  }

  const contract=group();contract.position.set(.15,0,-10.43);
  const projector=item(contract,cone,beam('#74ffac',.3),0,3.8,0,1.35,2.35,1.35);projector.rotation.z=Math.PI;
  glow(contract,0,2.64,0,1.6);
  const papers=new T.Group();contract.add(papers);papers.position.y=5.35;
  const pageMat=new T.MeshBasicMaterial({map:documentTexture(),transparent:true,opacity:.86,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
  for(let j=-1;j<=1;j++){
    const page=item(papers,new T.PlaneGeometry(2.46,1.52),pageMat,j*1.09,Math.abs(j)*.12,-Math.abs(j)*.11);
    page.rotation.set(-.27,j*.27,-j*.06);
  }
  const halo=glow(contract,0,5.15,0,3.4);
  const seal=new T.Group();papers.add(seal);seal.position.set(.78,.45,.36);
  item(seal,flatCircle,basic('#a3ffc2',.90),0,0,0,.29,1,.29).rotation.x=Math.PI/2;
  stroke(seal,[[-.16,.03,.05],[-.035,-.09,.05],[.16,.14,.05]],'#154b37',1);
  const yard=group();
  const guide=new T.BufferGeometry().setFromPoints(route.map(([x,z])=>new T.Vector3(x,.102,z)));
  const routeLine=new T.Line(guide,new T.LineDashedMaterial({color:'#a7ffbe',dashSize:.32,gapSize:.20,transparent:true,opacity:.9}));
  routeLine.computeLineDistances();yard.add(routeLine);
  const truck=buildTruck(g);root.add(truck);
  const stops=[],routeLength=route.slice(1).reduce((sum,v,i)=>{const a=route[i],len=Math.hypot(v[0]-a[0],v[1]-a[1]);stops.push({a,b:v,len,start:sum});return sum+len;},0);
  function moveTruck(distance) {
    const s=Math.min(distance,routeLength),leg=stops.find(v=>s<v.start+v.len)||stops.at(-1),p=(s-leg.start)/leg.len;
    truck.position.set(leg.a[0]+(leg.b[0]-leg.a[0])*p,.087,leg.a[1]+(leg.b[1]-leg.a[1])*p);
    truck.rotation.y=Math.atan2(leg.a[0]-leg.b[0],leg.a[1]-leg.b[1]);
  }
  let current='overview',pid=4,isWet=false,travel=0,localTime=0,shipment='ready',contracted=false;
  function setShipment(value) {
    shipment=value;if(value==='ready')travel=0;if(value==='delivered')travel=routeLength;
    if(value==='transit'&&travel>=routeLength)travel=0;moveTruck(travel);
  }
  function setContracted(value) {contracted=!!value;seal.visible=contracted;}
  function configure(mode,id,watering) {
    if(current!==mode)localTime=0;
    current=mode;pid=id;isWet=watering&&id===4;
    const p=plots.find(p=>p.id===pid)||plots[3];
    selection.position.set(p.x,0,p.z);sweep.position.copy(selection.position);crop.position.copy(selection.position);irrigation.position.copy(selection.position);
    selection.visible=mode==='overview'||mode==='crop';sweep.visible=mode==='overview';
    crop.visible=mode==='crop';irrigation.visible=crop.visible&&isWet;harvest.visible=mode==='yield';yard.visible=mode==='logistics';
    contract.visible=mode==='overview'||mode==='logistics'||mode==='contracts';
    contract.scale.setScalar(mode==='contracts'?1:mode==='logistics'?.92:.84);
    contract.position.y=2.45*(1-contract.scale.y);
    moveTruck(travel);seal.visible=contracted;
  }
  function update(delta,animating) {
    if(animating)localTime+=delta;
    const t=localTime;
    if(harvest.visible)pillars.forEach(({rise,h},i)=>{
      const u=animating?Math.max(0,Math.min(1,(t-.055*i)/.68)):1;
      const fraction=Math.max(.015,1-(1-u)**3);
      rise.scale.y=fraction;heights[i]=soilY+h*fraction+.19;
    });
    if(crop.visible) {
      const ox=Math.sin(t*.38)*.35,oz=Math.cos(t*.35)*.23,y=3.07+.10*Math.sin(t*1.1);
      drone.position.set(ox,y,oz);drone.rotation.y=.34+.10*Math.sin(t*.55);
      scanCone.position.set(ox,(y+.53)/2,oz);scanCone.scale.y=y-.53;
      footprint.position.x=scanRing.position.x=ox;footprint.position.z=scanRing.position.z=oz;
      const scanProgress=.16+.83*((t*.48+.26)%1);
      scanSlice.position.set(ox,y-(y-.54)*scanProgress,oz);scanSlice.scale.set(1.76*scanProgress,1,1.76*scanProgress);
      blades.forEach((b,i)=>b.rotation.y=t*(i%2?16:-16)+i*.84);
      if(isWet)wet.forEach((o,i)=>{const phase=(t*.48+i/3)%1;const s=.3+phase*2.03;o.scale.set(s,1,s);o.material.opacity=.5*(1-phase);});
    }
    if(sweep.visible) {
      scanPlane.position.z=Math.sin(t*.72)*2.12;
      wash.material.opacity=.105+.019*Math.cos(t*1.23);
      glints.forEach((s,i)=>s.scale.setScalar(.70+.19*Math.sin(t*1.2+i*.89)));
    }
    if(contract.visible){papers.position.y=5.35+.14*Math.sin(t*.86);halo.scale.setScalar(3.3+.22*Math.sin(t*.94));}
    if(shipment==='transit'&&animating)travel=Math.min(routeLength-.1,travel+delta*1.95);
    moveTruck(travel);
  }
  return {configure,update,heights,truckPosition:truck.position,setShipment,setContracted,yieldAnimating:()=>harvest.visible&&localTime<1.35};
}
