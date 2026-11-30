import * as T from './vendor/three-0.160.1.module.min.js';

export const plots=Array.from({length:9},(_,i)=>({id:i+1,x:(i%3-1)*6.04,z:-4.65+Math.floor(i/3)*5.68}));
export const bed={width:5.32,depth:4.94};
export const route=[[3.02,7.35],[3.02,-7.21],[2.72,-7.53],[-5.62,-7.53],[-6.0,-7.9],[-6.0,-8.82]];
const halfPi=Math.PI/2;
const olive=['#568349','#618e49','#73974d','#4c7c43','#75a151'];
const foliage=['#264d32','#345c36','#3f6439','#547944','#486d3a'];
function random(seed) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function cropGeometry() {
  const pos=[],colors=[];
  const tri=(a,b,c,k)=>{pos.push(...a,...b,...c);colors.push(k,k,k,k,k,k,k,k,k);};
  // Each crown has three full soybean leaflets and a smaller apex. Their faceted,
  // rounded shoulders overlap when planted, while furrows remain visible between rows.
  for(let j=0;j<4;j++) {
    const angle=j*2.09+.24,stem=j===3?.07:.24,w=j===3?.23:.27,length=j===3?.30:.36;
    const center=j===3?.66:.46+j*.033;
    const p=(r,y,t=0)=>[r*Math.cos(angle)-t*Math.sin(angle),y,r*Math.sin(angle)+t*Math.cos(angle)];
    const bottom=[],shoulder=[],crown=p(stem,center+.25);
    for(let k=0;k<6;k++) {
      const a=k*Math.PI/3;
      const radial=length*Math.cos(a),cross=w*Math.sin(a),tilt=radial*.25;
      bottom.push(p(stem+radial,center+tilt-.08,cross));
      shoulder.push(p(stem+radial*.80,center+tilt+.13,cross*.79));
    }
    for(let k=0;k<6;k++) {
      const n=(k+1)%6,shade=.86+.025*((j+k)%4);
      tri(bottom[k],shoulder[k],shoulder[n],shade*.78);tri(bottom[k],shoulder[n],bottom[n],shade*.82);
      tri(shoulder[k],crown,shoulder[n],shade+.05);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}
function lit(color) {return new T.MeshStandardMaterial({color,roughness:.89,metalness:.045,flatShading:true});}
function localMesh(group,geometry,colorOrMat,x,y,z,sx=1,sy=1,sz=1) {
  const mesh=new T.Mesh(geometry,typeof colorOrMat==='string'?lit(colorOrMat):colorOrMat);
  mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
function gableGeometry() {
  const shape=new T.Shape();shape.moveTo(-.5,0);shape.lineTo(0,1);shape.lineTo(.5,0);shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});geo.translate(0,0,-.5);return geo;
}
function land(group,width,depth,elevation,thickness,color,inset=0) {
  const x=width/2-inset,z=depth/2-inset,cut=.59;
  const outline=[[-x+cut,-z],[x-cut,-z],[x,-z+cut],[x,z-cut],[x-cut,z],[-x+cut,z],[-x,z-cut],[-x,-z+cut]];
  const sh=new T.Shape();outline.forEach(([a,b],i)=>i?sh.lineTo(a,-b):sh.moveTo(a,-b));sh.closePath();
  const g=new T.ExtrudeGeometry(sh,{depth:thickness,bevelEnabled:true,bevelThickness:.09,bevelSize:.09,bevelSegments:1});g.rotateX(-halfPi);
  return localMesh(group,g,color,0,elevation-thickness,-1.33);
}
function buildBatch(group,geo) {
  const buckets=new Map(),dummy=new T.Object3D(),color=new T.Color();
  const place=(type,x,y,z,sx,sy,sz,tint,rx=0,ry=0,rz=0)=>{
    if(!buckets.has(type))buckets.set(type,[]);
    dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();
    buckets.get(type).push([dummy.matrix.clone(),tint]);
  };
  function finish() {
    for(const [type,records] of buckets) {
      const plants=type==='crop';
      const mat=new T.MeshStandardMaterial({color:'#ffffff',roughness:plants?.82:.86,metalness:0,flatShading:true,side:plants?T.DoubleSide:T.FrontSide,vertexColors:plants});
      if(type==='path'||type==='ridge') {
        mat.onBeforeCompile=shader=>{
          shader.vertexShader='varying vec2 farmGround;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n farmGround=(instanceMatrix*vec4(position,1.)).xz;');
          shader.fragmentShader='varying vec2 farmGround;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n vec2 grain=floor(farmGround*39.);float speck=fract(sin(dot(grain,vec2(12.9898,78.233)))*43758.5453);diffuseColor.rgb*=.89+.19*speck;');
        };
        mat.customProgramCacheKey=()=>'farm-ground-1';
      }
      const mesh=new T.InstancedMesh(geo[type],mat,records.length);
      records.forEach(([matrix,tint],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.set(tint));});
      mesh.castShadow=!['soilgrain','path','ridge','spark'].includes(type);mesh.receiveShadow=true;
      group.add(mesh);
    }
  }
  return {place,finish};
}
export function buildFarm(root) {
  const g={
    box:new T.BoxGeometry(1,1,1),path:new T.BoxGeometry(1,1,1),ridge:new T.BoxGeometry(1,1,1),
    cone:new T.ConeGeometry(1,1,20),cyl:new T.CylinderGeometry(1,1,1,20),pole:new T.CylinderGeometry(1,1,1,7),
    canopy:new T.IcosahedronGeometry(1,0),rock:new T.DodecahedronGeometry(1,0),
    crop:cropGeometry(),soilgrain:new T.IcosahedronGeometry(1,0),gable:gableGeometry(),
    trim:new T.TorusGeometry(1,.023,4,28),thickrim:new T.TorusGeometry(1,.075,5,30)
  };
  const rng=random(24127),swatch=items=>items[Math.floor(rng()*items.length)];
  const {place:p,finish}=buildBatch(root,g);
  const box=(x,y,z,w,h,d,c,rx=0,ry=0,rz=0)=>p('box',x,y,z,w,h,d,c,rx,ry,rz);
  const cylinder=(x,y,z,r,h,c)=>p('cyl',x,y,z,r,h,r,c);
  const pole=(x,y,z,r,h,c)=>p('pole',x,y,z,r,h,r,c);
  const hoop=(x,y,z,r,color,thick=false)=>p(thick?'thickrim':'trim',x,y,z,r,r,r,color,halfPi);
  land(root,20.35,24.12,-.47,.35,'#302d20',.12);
  land(root,20.35,24.12,-.19,.26,'#554936');
  land(root,20.35,24.12,-.05,.12,'#53603d',.035);
  // Warm compacted lanes tie all nine beds to the packing yard.
  for(const x of [-9.08,-3.02,3.02,9.08])p('path',x,.024,-.35,.69,.052,20.5,'#655941');
  for(const z of [-7.5,-1.8,3.88,9.58])p('path',0,.027,z,18.63,.054,.71,'#655941');
  box(0,.028,-10.47,18.35,.07,5.37,'#4d5342');
  for(let k=0;k<420;k++) {
    const x=(rng()-.5)*18.15,z=(rng()-.5)*17.5+.65;
    const path=[-3.02,3.02,-9.08,9.08].some(v=>Math.abs(v-x)<.32)||[-7.5,-1.8,3.88,9.58].some(v=>Math.abs(v-z)<.28);
    if(path)p('soilgrain',x,.065,z,.025+rng()*.027,.015,.029,swatch(['#958367','#b1a080','#7e745a']));
  }
  // Slight differences in leaf colour, size and orientation come from one seeded field layout.
  plots.forEach(({id,x,z})=>{
    box(x,.054,z,bed.width+.08,.12,bed.depth+.07,'#544127');
    box(x,.117,z,bed.width,.068,bed.depth,'#4e432e');
    const rows=13,cols=18;
    for(let row=0;row<rows;row++) {
      const zz=z+(row-(rows-1)/2)*.365;
      p('ridge',x,.152,zz,bed.width-.11,.047,.18,row%3?'#4f432c':'#59492e');
      for(let col=0;col<cols;col++) {
        const xx=x+(col-(cols-1)/2)*.283+(rng()-.5)*.045;
        const rz=zz+(rng()-.5)*.055;
        const stress=id===4 && ((xx-x+.7)**2*1.8+(rz-z-.28)**2<.68);
        const vigor=.84+.29*rng(),h=(id===7?.37:.40)*vigor;
        const palette=stress?['#b6ac50','#a6a74d','#c2aa57']:(id===2||id===6?['#638947','#759a4e','#769849']:olive);
        p('crop',xx,.156,rz,.37*vigor,h,.30*vigor,swatch(palette),0,(rng()-.5)*.83+row%2*Math.PI);
      }
    }
    // Buried header pipe and valve at the corner of each field.
    pole(x-bed.width/2+.1,.26,z+bed.depth/2-.08,.073,.3,'#50645b');
    hoop(x-bed.width/2+.1,.425,z+bed.depth/2-.08,.086,'#acc1a5',true);
  });
  function tree(x,z,size) {
    const spin=rng()*6.28;
    pole(x,.44*size,z,.105*size,.82*size,'#4e4831');
    p('canopy',x,.98*size,z,size*.53,size*.68,size*.55,swatch(foliage),.09,spin);
    p('canopy',x+.13*size,1.4*size,z-.05*size,size*.36,size*.46,size*.39,swatch(foliage),-.04,spin+.9);
  }
  for(let k=0;k<23;k++) {
    const zz=-12.65+k*1.01;
    if(k%6!==2)tree(-9.71+(rng()-.5)*.35,zz,.63+rng()*.6);
    if(k%4!==1)tree(9.72+(rng()-.5)*.3,zz+.25,.64+rng()*.53);
  }
  for(let k=0;k<12;k++)if(k%4!==0)tree(-9+k*1.5,-12.8+rng()*.16,.66+rng()*.5);
  for(let k=0;k<16;k++) {
    const x=-9.45+k*1.23;
    if(k%4===0)tree(x,10.28,.4+rng()*.25);
    else p('canopy',x,.19,10.15,.3,.25,.28,swatch(foliage),0,rng()*6);
  }
  for(let k=0;k<90;k++){
    const x=(rng()-.5)*19.5,z=rng()>.5?10.32-rng()*.25:-12.96+rng()*.25;
    p('rock',x,.12,z,.08+rng()*.12,.08+rng()*.09,.08+rng()*.1,swatch(['#627154','#807c62','#7c876f']),0,rng()*6.28);
  }
  const silo=(x,z,r,h)=>{
    cylinder(x,.13,z,r+.26,.25,'#707b6d');
    cylinder(x,h/2+.23,z,r,h,'#b6c6b4');
    for(let i=0;i<10;i++)hoop(x,.28+i*(h-.12)/10,z,r+.012,i%3?'#9eafa5':'#728d82');
    cylinder(x,.7,z,r+.014,.61,'#648c7b');
    hoop(x,1.04,z,r+.02,'#d4dcc4');
    p('cone',x,h+.7,z,r+.14,.92,r+.14,'#c2c8ab',0,.14);
    cylinder(x,h+1.17,z,.12,.14,'#e5e0bd');
    for(const dx of [-.135,.135])pole(x+dx,h*.5+.27,z+r+.07,.026,h,'#67776f');
    for(let k=.4;k<h+.17;k+=.38)box(x,k,z+r+.08,.28,.032,.048,'#c6c8b0');
  };
  silo(-7.48,-10.28,.95,3.25);silo(-5.30,-10.88,.91,3.56);
  silo(-7.24,-12.09,.62,2.77);
  box(-6.32,3.59,-10.68,2.0,.12,.3,'#71877b',0,-.26);
  // Gabled machinery shed, individual loading shutters, standing seams and dock guards.
  const shedX=.0,shedZ=-10.72,sw=5.74,sd=3.7;
  box(shedX,.15,shedZ,sw+.48,.24,sd+.44,'#7d806d');
  box(shedX,.87,shedZ,sw,1.53,sd,'#56665c');
  p('gable',shedX,1.63,shedZ,sw+.25,.86,sd+.23,'#4b5d54');
  const slope=Math.atan(.88/(sw/2)),panelW=Math.hypot(sw/2+.17,.88);
  box(shedX-sw/4-.05,2.08,shedZ,panelW,.11,sd+.37,'#364b47',0,0,slope);
  box(shedX+sw/4+.05,2.08,shedZ,panelW,.11,sd+.37,'#505f51',0,0,-slope);
  for(let k=0;k<12;k++){
    const zz=shedZ-sd/2+k*sd/11;
    box(shedX-sw/4-.05,2.15,zz,panelW,.03,.027,'#5b6c61',0,0,slope);
    box(shedX+sw/4+.05,2.15,zz,panelW,.03,.027,'#708071',0,0,-slope);
  }
  const front=shedZ+sd/2+.012;
  for(let k=0;k<4;k++){
    const cx=-1.9+1.18*k;
    box(cx,.83,front,1.02,1.28,.075,'#243e36');
    box(cx,.81,front+.05,.89,1.1,.027,k===1?'#719d79':'#5a8e6d');
    for(let l=0;l<6;l++)box(cx,.36+l*.175,front+.069,.88,.021,.016,'#4c735c');
    box(cx,1.57,front+.1,.55,.064,.12,'#d6ebbb');
  }
  box(2.47,.61,front+.04,.47,.91,.055,'#273b34');
  box(2.48,.78,front+.085,.29,.3,.02,'#83a99a');
  box(0,.14,front+.37,sw+.16,.19,.68,'#979b84');
  for(const x of [-2.6,-1.2,.12,1.5,2.76]){pole(x,.32,front+.68,.058,.6,'#b4ad72');pole(x,.4,front+.68,.061,.105,'#4e5442');}
  for(let k=0;k<6;k++) {
    const xx=3.67+(k%2)*.49,zz=-9.07-Math.floor(k/2)*.53;
    box(xx,.25,zz,.46,.42,.47,'#918767');box(xx,.45,zz,.43,.04,.042,'#cbc1a1');
  }
  // Open reservoir, luminous waterline and piping. The circular opening stays visible from above.
  cylinder(6.78,.19,-10.26,1.78,.31,'#627f74');
  cylinder(6.78,.61,-10.26,1.45,.77,'#94b6a8');
  cylinder(6.78,1.013,-10.26,1.39,.034,'#315c50');
  hoop(6.78,1.036,-10.26,1.43,'#c4d7bd',true);
  for(let i=0;i<11;i++){
    const a=i*2*Math.PI/11;p('pole',6.78+Math.cos(a)*1.435,.62,-10.26+Math.sin(a)*1.435,.032,.73,.032,'#628d7d');
  }
  box(7.51,.58,-12.32,2.65,1.02,.93,'#99b5a2');
  box(7.51,1.14,-12.32,2.82,.14,1.04,'#bfd1b9');
  pole(8.95,1.58,-11.84,.055,3.12,'#939a87');
  box(8.95,3.05,-11.84,.64,.06,.09,'#99a28e');
  box(5.07,.61,-11.43,1.4,.13,.12,'#b5c0a5');
  box(4.43,.40,-11.43,.13,.57,.12,'#9aa78c');
  finish();
  return {g,localMesh};
}

export function buildTruck(g) {
  const truck=new T.Group(),at=(geo,c,x,y,z,sx,sy,sz)=>localMesh(truck,geo,c,x,y,z,sx,sy,sz);
  at(g.box,'#243a31',0,.25,.05,.63,.18,1.5);
  at(g.box,'#a5cdb7',0,.46,-.53,.65,.4,.49);
  at(g.box,'#d4ddc3',0,.69,-.49,.66,.071,.5);
  at(g.box,'#355856',0,.55,-.785,.53,.17,.022);
  for(const side of [-1,1]){
    at(g.box,'#456963',side*.329,.54,-.53,.023,.17,.3);
    at(g.box,'#f1e7aa',side*.205,.365,-.793,.13,.085,.028);
  }
  at(g.box,'#76836c',0,.47,.31,.72,.31,.98);
  at(g.box,'#a89a66',0,.64,.32,.61,.065,.89);
  for(let i=0;i<5;i++)at(g.box,'#9da38a',0,.46,-.13+i*.225,.742,.33,.035);
  for(const side of [-1,1])for(const zz of [-.53,.53]) {
    const wheel=at(g.cyl,'#283028',side*.335,.20,zz,.178,.105,.178);wheel.rotation.z=halfPi;
    const hub=at(g.cyl,'#8a9483',side*.397,.20,zz,.085,.02,.085);hub.rotation.z=halfPi;
  }
  truck.scale.setScalar(1.15);
  return truck;
}
