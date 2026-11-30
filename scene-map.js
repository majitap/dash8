/* A top-down survey of the same nine parcels shown by the 3D farm. */
const NS='http://www.w3.org/2000/svg';
let mapCount=0;
const plots=Array.from({length:9},(_,i)=>({
  id:i+1,x:141+(i%3)*198,y:177+Math.floor(i/3)*108,w:181,h:91
}));
const beds=[
  ['#263d2c','#658545','#9eb56a'],['#32432a','#7c9344','#abbc65'],['#1e392d','#518458','#84a46d'],
  ['#324432','#769550','#b1c77c'],['#253a26','#668044','#96ad62'],['#223b2b','#4c7e4e','#85a572'],
  ['#263d29','#668c4f','#99b86c'],['#34432a','#829844','#b1b964'],['#20382b','#537f53','#8aa264']
];
const modes=new Set(['overview','yield','crop','logistics','contracts']);
const quality=v=>Number.isFinite(Number(v))&&v!==null&&v!==''?Number(v):null;
const shortId=id=>String(id).padStart(2,'0');
const path=(d,fill,other='')=>`<path d="${d}" fill="${fill}" ${other}/>`;
function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function treeBelt(prefix){
  const next=random(8241),trees=[];
  const add=(x,y,r)=>trees.push({x,y,r,form:next()>.58?'pine':'oak',angle:Math.round(next()*355)});
  for(let i=0;i<98;i++){
    const side=i%5;
    const t=next();
    if(side<2)add(85+17*Math.sin(i*.8)+next()*17,124+t*374,5+next()*11);
    else if(side===2)add(750+next()*20,173+t*269,6+next()*10);
    else if(side===3)add(129+t*565,63+next()*14,5+next()*9);
    else if(t<.35||t>.58)add(131+t*560,513+next()*14,5+next()*8);
  }
  return trees.sort((a,b)=>a.y-b.y).map(t=>`<g transform="translate(${t.x.toFixed(1)} ${t.y.toFixed(1)}) scale(${(t.r/12).toFixed(2)})"><ellipse cx="4" cy="5" rx="12" ry="9" fill="#07150f" opacity=".63"/><use href="#${prefix}-${t.form}" transform="rotate(${t.angle})"/></g>`).join('');
}
function definitions(p){
  const patterns=beds.map(([soil,leaf,light],i)=>{
    const spacing=7+(i%3),pitch=9+(i%2)*2;
    return `<pattern id="${p}-crop${i+1}" width="${pitch}" height="${spacing}" patternUnits="userSpaceOnUse" patternTransform="rotate(${[-1,-2,1,0,2,-1,1,-2,0][i]})"><rect width="${pitch}" height="${spacing}" fill="${soil}"/><path d="M0 1H${pitch}" stroke="#101f16" stroke-width="2"/><path d="M0 ${spacing-2}H${pitch}" stroke="${leaf}" opacity=".52" stroke-width="2"/><ellipse cx="2.5" cy="4" rx="2.7" ry="2.05" fill="${leaf}"/><ellipse cx="7.4" cy="4.6" rx="2.4" ry="1.8" fill="${leaf}"/><path d="M1.2 3.7q1-1.5 2.9-1m2.7 1.1 1.6-.4" fill="none" stroke="${light}" stroke-width="1" opacity=".78"/></pattern>`;
  }).join('');
  return `<defs>
    <linearGradient id="${p}-land" x2=".8" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#344c37"/><stop offset=".6" stop-color="#263b2d"/><stop offset="1" stop-color="#1d3025"/></linearGradient>
    <linearGradient id="${p}-roof" x1="0" x2=".8" y1="0" y2="1"><stop stop-color="#a1b9ac"/><stop offset=".43" stop-color="#708d80"/><stop offset=".48" stop-color="#4b6a59"/><stop offset="1" stop-color="#3b5147"/></linearGradient>
    <linearGradient id="${p}-metal" x2="1" y2=".8"><stop stop-color="#bdd0bd"/><stop offset=".4" stop-color="#819b87"/><stop offset="1" stop-color="#506d5a"/></linearGradient>
    <radialGradient id="${p}-water" cx=".35" cy=".3" r=".9"><stop stop-color="#70bca4"/><stop offset=".5" stop-color="#347d70"/><stop offset="1" stop-color="#2a544d"/></radialGradient>
    <pattern id="${p}-grid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" stroke="#92bba4" stroke-opacity=".07" fill="none" stroke-width=".8"/></pattern>
    <pattern id="${p}-gravel" width="13" height="9" patternUnits="userSpaceOnUse"><path d="m2 3 2-.3m5 4h1m1-5 1 .2" stroke="#bab492" stroke-width="1" opacity=".27"/></pattern>
    <pattern id="${p}-ribs" width="7" height="8" patternUnits="userSpaceOnUse"><path d="M1 0V8m2-8v8" fill="none" stroke="#223c31" stroke-width=".8" opacity=".55"/></pattern>
    <g id="${p}-oak"><path d="M-11-3-7-9-1-11 4-9 9-7 12-2 10 4 5 8-1 11-7 9-11 4Z" fill="#254334"/><path d="m-10-3 4-6 6-1 5 2 3 5-2 5-6 4-7-2-3-3Z" fill="#3c6042"/><path d="m-6-6 5-2 5 1 2 3-3 2-5-1Z" fill="#56744e"/></g>
    <g id="${p}-pine"><path d="m0-13 5 6 5 2-2 5 4 7-8 1-4 5-4-5-8-1 4-7-2-5 6-3Z" fill="#233f31"/><path d="m0-11 2 7 5 1-3 4 2 4-6-2-5 2 2-5-4-3 5-2Z" fill="#496b4b"/><path d="m0-10-2 8-3 3 3-1-1 3 4-3Z" fill="#68865a"/></g>
    ${patterns}
  </defs>`;
}
const boundary='M127 78Q141 66 164 69L701 68Q733 68 743 94L761 161 766 473Q762 509 736 522L141 525Q110 524 103 502L94 413 104 155Q105 103 127 78Z';
const road='M126 158H734V495H126ZM329 158V495M527 158V495M126 276H734M126 384H734M197 158V112H289M405 158V118M650 158V106M734 479H787L836 505';
function landscape(p){
  const contours=Array.from({length:6},(_,i)=>`<path d="M${-88+i*17} 527Q79 380 ${49+i*5} 218T${188+i*23} 16M${668+i*18} 16Q779 44 ${850+i*14} 161T${805+i*25} 521"/>`).join('');
  const edge=boundary;
  return `<rect x="-180" y="-200" width="1260" height="1000" fill="#0b1914"/><rect x="-180" y="-200" width="1260" height="1000" fill="url(#${p}-grid)"/>
    <g fill="none" stroke="#617e66" stroke-width="1" opacity=".19">${contours}</g>
    <g transform="translate(3 8)">${path(edge,'#07110d','stroke="#07110d" stroke-width="9" opacity=".7"')}</g>
    ${path(edge,`url(#${p}-land)`,'stroke="#47624a" stroke-width="1.7"')}
    <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${road}" stroke="#1a2a20" stroke-width="18"/><path d="${road}" stroke="#615e47" stroke-width="12"/><path d="${road}" stroke="#8f8563" stroke-width="8"/><path d="${road}" stroke="url(#${p}-gravel)" stroke-width="10"/><path d="M734 479H787L836 505" stroke="#c6bea3" stroke-dasharray="4 7" stroke-width="1"/></g>
    <g fill="none" stroke="#b2ac8c" stroke-opacity=".45" stroke-width="1"><path d="M135 514h589m18-34V174M112 474V170"/>${Array.from({length:29},(_,i)=>`<path d="M${139+i*20} 512v4"/>`).join('')}</g>
    ${treeBelt(p)}`;
}
function facilities(p){
  const silo=(x,y,r)=>`<g transform="translate(${x} ${y})"><circle cx="4" cy="5" r="${r+1}" fill="#12271b" opacity=".8"/><circle r="${r}" fill="url(#${p}-metal)" stroke="#b5c8b0" stroke-width="1.5"/><circle r="${r-4}" fill="none" stroke="#4e6a55" stroke-width=".8"/><g stroke="#526e57" opacity=".65">${Array.from({length:12},(_,i)=>`<path d="M0 0V-${r}" transform="rotate(${i*30})"/>`).join('')}</g><circle r="3.3" fill="#c2d1b9" stroke="#5d775f"/></g>`;
  return `<g><path d="M151 92h116v50H151z" fill="#53654d" opacity=".8"/><path d="M207 105h77v8h-77z" fill="#445548"/><path d="M213 107h71" stroke="#adbba0" stroke-width="2"/>${silo(179,113,20)}${silo(222,108,17)}${silo(249,126,12)}</g>
    <g><path d="M353 87h107v47H353z" fill="#162b20"/><rect x="347" y="83" width="110" height="44" rx="2" fill="url(#${p}-roof)" stroke="#95ae92"/><rect x="350" y="85" width="104" height="40" fill="url(#${p}-ribs)"/><path d="M348 105h108" stroke="#b4c8ac" stroke-width="2"/><rect x="362" y="128" width="86" height="5" fill="#9ba087"/><path d="M370 129v12m16-12v12m16-12v12m16-12v12" stroke="#c1b99a" opacity=".65"/>
    ${[0,1,2,3].map(i=>`<g transform="translate(${473+(i%2)*15} ${93+Math.floor(i/2)*14})"><rect x="2" y="2" width="11" height="9" rx="1" fill="#152c21"/><rect width="11" height="9" rx="1" fill="#84917a" stroke="#a6b39a" stroke-width=".7"/><path d="M3 1v7m5-7v7" stroke="#566951"/></g>`).join('')}</g>
    <g><rect x="616" y="85" width="81" height="44" rx="20" fill="#18352a" stroke="#799887" stroke-width="4"/><rect x="620" y="88" width="73" height="36" rx="17" fill="url(#${p}-water)" stroke="#a8c7ac" stroke-width="1.2"/><path d="M632 103q12-4 23 0t20 0m-38 7q10-2 20 0" fill="none" stroke="#9ec8b7" opacity=".45"/><path d="M662 89v34" stroke="#b9cbb6" stroke-width="2"/><path d="M649 129v10h30" fill="none" stroke="#718d76" stroke-width="3"/></g>`;
}

function parcel(p,plot){
  const {id,x,y,w,h}=plot;
  const furrows=Array.from({length:4},(_,i)=>{
    const a=28+i*41;
    return `<path d="M${a} 5v${h-10}" stroke="#354833" stroke-width="2" opacity=".7"/>`;
  }).join('');
  return `<g class="fm-parcel" data-parcel="${id}" transform="translate(${x} ${y})" role="button" tabindex="-1">
    <title></title><rect x="2" y="3" width="${w}" height="${h}" rx="3" fill="#0c1b12" opacity=".7"/>
    <rect width="${w}" height="${h}" rx="3" fill="#394333" stroke="#181f16" stroke-width="2.3"/>
    <rect x="4" y="4" width="${w-8}" height="${h-8}" rx="1.4" fill="url(#${p}-crop${id})"/>${furrows}
    <rect class="fm-halo" x="1" y="1" width="${w-2}" height="${h-2}" rx="3" fill="none" stroke-width="3"/>
    <path class="fm-brackets" d="M0 14V0h15m${w-30} 0h15v14m0 ${h-28}v14h-15m-${w-30} 0H0v-14" fill="none" stroke-width="4"/>
    <g class="fm-tag" transform="translate(9 9)"><rect width="47" height="25" rx="6"/><text x="23.5" y="17.5" text-anchor="middle">F${shortId(id)}</text></g>
    <g data-reading="${id}" class="fm-reading" aria-hidden="true"></g>
  </g>`;
}
function yieldMark(value,max) {
  if(value===null)return '';
  const width=Math.round(value/max*73);
  return `<g transform="translate(86 42)"><rect width="83" height="38" rx="7" fill="#13291f" stroke="#6ba085"/><rect x="5" y="29" width="73" height="3.6" rx="2" fill="#345540"/><rect x="5" y="29" width="${width}" height="3.6" rx="2" fill="#aaffbb"/><text x="9" y="21" class="fm-number">${value.toFixed(1)}</text><text x="44" y="20" class="fm-unit">t/ha</text></g>`;
}
function waterMark(value,stressed) {
  if(value===null)return '';
  const stroke=stressed?'#fad991':'#abcdb6';
  return `<g transform="translate(112 58)"><rect width="59" height="24" rx="5" fill="#172b22" stroke="${stroke}"/><path d="M10 5q-5 6-5 8a5 5 0 0 0 10 0q0-2-5-8Z" fill="none" stroke="${stroke}" stroke-width="1.5"/><text x="19" y="17" class="fm-measure" fill="${stroke}">${Math.round(value)}%</text></g>`;
}
function drone(x,y,irrigating){
  return `<g transform="translate(${x+94} ${y+43})"><ellipse rx="45" ry="35" fill="${irrigating?'#70ecb4':'#ccefa3'}" fill-opacity=".17" stroke="${irrigating?'#94f3bc':'#caeb9c'}" stroke-dasharray="3 4"/>
    <path d="M6-19 41 12-18 21Z" fill="#9affc0" opacity=".24"/>
    ${irrigating?'<g stroke="#c5fae3" fill="none" opacity=".84"><path class="fm-sprinkler" d="M-4 0q-12-22-24-4m24 4q14-28 26-7m-26 7q10 8 20 4"/><circle cx="-4" r="3" fill="#dfffea"/></g>':''}
    <g transform="translate(4 -22) rotate(-12)"><path d="m-13-8 26 16m-26 0 26-16" stroke="#0d221b" stroke-width="6"/><path d="m-13-8 26 16m-26 0 26-16" stroke="#99b6a7" stroke-width="2"/>
    ${[[-14,-9],[14,-9],[-14,9],[14,9]].map(([a,b])=>`<g transform="translate(${a} ${b})"><circle r="6.5" fill="#233b30" stroke="#b5d7bf"/><path d="m-4-1 8 2" stroke="#d5edd6" stroke-width="1.5"/></g>`).join('')}
    <rect x="-5" y="-6" width="10" height="13" rx="3" fill="#dde7cb" stroke="#203c2e"/><rect x="-2" y="-3" width="4" height="5" fill="#4b6753"/></g></g>`;
}
function labelAt(x,y,text){
  const w=text.length*7.2+19;
  return `<g transform="translate(${x} ${y})"><rect x="-${w/2}" y="-11" width="${w}" height="22" rx="5" fill="#11281f" stroke="#729880"/><text y="4" text-anchor="middle" class="fm-annotation">${text}</text></g>`;
}
function operation(mode,selected,irrigating,shipment,contracted,animate){
  if(mode==='crop')return drone(selected.x,selected.y,irrigating&&selected.id===4);
  if(mode==='logistics'){
    const route='M527 438V158H197V134';
    const truck=`<rect x="-17" y="-8" width="26" height="16" rx="2" fill="#adc1a0" stroke="#203b2c"/><path d="M-13-5h17m-17 3h17m-17 3h17m-17 3h17" stroke="#778d74"/><rect x="10" y="-7" width="10" height="14" rx="2" fill="#d5dfbc" stroke="#344936"/><path d="M17-4v8" stroke="#5d786a" stroke-width="2.5"/><path d="M-12-8h5m-5 16h5m20-15h4m-4 14h4" stroke="#101d17" stroke-width="2.8"/>`;
    const position=shipment==='delivered'?'translate(197 134) rotate(-90)':shipment==='transit'?'translate(527 305) rotate(-90)':'translate(527 438) rotate(-90)';
    const moving=shipment==='transit'&&animate;
    return `<path d="${route}" fill="none" stroke="#61dba3" opacity=".35" stroke-width="9"/><path d="${route}" fill="none" stroke="#c4f5c3" stroke-width="2" stroke-dasharray="5 6"/><circle cx="527" cy="438" r="5" fill="#a6f5ba"/><circle cx="197" cy="134" r="5" fill="#a6f5ba"/>${labelAt(192,65,'Silo C')}${moving?`<g>${truck}<animateMotion dur="9s" fill="freeze" rotate="auto" path="${route}"/></g>`:`<g transform="${position}">${truck}</g>`}`;
  }
  if(mode==='contracts')return `<path d="M183 111V64h107" fill="none" stroke="#afcdb4" stroke-width="1.4" stroke-dasharray="4 3"/>${labelAt(325,64,contracted?'Contract confirmed':'Sales contract')}<g transform="translate(271 82) rotate(7)"><rect x="6" y="-5" width="27" height="32" rx="2" fill="#5e8f72" stroke="#bcdec2"/><rect width="27" height="32" rx="2" fill="#c5d9bf" stroke="#64846a"/><path d="M5 7h16M5 12h16M5 17h9" fill="none" stroke="#526d56" stroke-width="1.5"/>${contracted?'<circle cx="20" cy="24" r="6" fill="#43785a"/><path d="m17 24 2 2 4-5" fill="none" stroke="#e2f9db" stroke-width="1.4"/>':''}</g>`;
  return '';
}

const mapCSS=`
.farm-plan{position:relative;isolation:isolate;width:100%;height:100%;min-height:0;overflow:hidden;container-type:inline-size;background:#0b1914;color:#e6f3e9;font-family:Inter,system-ui,sans-serif}
.farm-plan svg.fm-surface{display:block;width:100%;height:100%;overflow:hidden;touch-action:manipulation}
.farm-plan .fm-parcel{cursor:pointer;outline:none}
.farm-plan .fm-tag{pointer-events:none}.farm-plan .fm-tag rect{fill:#0f241b;stroke:#789780;stroke-width:1}
.farm-plan .fm-tag text{fill:#d9e8d8;font:600 14px/1 Inter,system-ui,sans-serif;letter-spacing:.3px}
.farm-plan .fm-halo{stroke:transparent;pointer-events:none}.farm-plan .fm-brackets{stroke:transparent;pointer-events:none}
.farm-plan .fm-parcel:hover .fm-halo{stroke:#b1cdb0}.farm-plan .fm-parcel[aria-pressed=true] .fm-brackets{stroke:#cdffc6}
.farm-plan .fm-parcel[aria-pressed=true] .fm-halo{stroke:#a1e5ac;fill:#b9ffbc;fill-opacity:.075}
.farm-plan .fm-parcel[aria-pressed=true] .fm-tag rect{fill:#d0f4bc;stroke:#e2ffd5}.farm-plan .fm-parcel[aria-pressed=true] .fm-tag text{fill:#1a3224}
.farm-plan .fm-parcel:focus-visible .fm-halo{stroke:white;stroke-width:5;stroke-dasharray:5 4}
.farm-plan .fm-reading,.farm-plan .fm-operation{pointer-events:none}
.farm-plan .fm-number{fill:#e4f9de;font:650 19px/1 Inter,system-ui,sans-serif}.farm-plan .fm-unit{fill:#b5cdbb;font:500 12px/1 Inter,system-ui,sans-serif}
.farm-plan .fm-measure{font:650 14px/1 Inter,system-ui,sans-serif}.farm-plan .fm-annotation{font:600 12px/1 Inter,system-ui,sans-serif;fill:#ddf5e1}
@container (max-width:550px){.farm-plan .fm-tag rect{width:49px;height:29px}.farm-plan .fm-tag text{font-size:20px;transform:translateY(3px)}.farm-plan .fm-number{font-size:23px}.farm-plan .fm-unit{font-size:13px}.farm-plan .fm-measure{font-size:18px}.farm-plan .fm-parcel:focus-visible .fm-halo{stroke-width:3}}
`;

export function createFarmMap(host,{onFieldSelect,fields=[],reducedMotion=false}={}){
  const p='farm-plan-'+(++mapCount);
  const data=new Map(fields.map(field=>[Number(field.id),field]));
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const root=document.createElement('div');root.className='farm-plan';
  const style=document.createElement('style');style.textContent=mapCSS;
  const svg=document.createElementNS(NS,'svg');
  svg.classList.add('fm-surface');svg.setAttribute('viewBox','22 20 835 535');
  svg.setAttribute('role','group');svg.setAttribute('aria-label','Farm parcel map');
  svg.innerHTML=`${definitions(p)}${landscape(p)}${facilities(p)}${plots.map(plot=>parcel(p,plot)).join('')}<g class="fm-operation" aria-hidden="true"></g>
  <g aria-hidden="true" transform="translate(795 90)" opacity=".76"><path d="M0-12 5 3 0 0-5 3Z" fill="#d9e7d7"/><text y="-17" text-anchor="middle" class="fm-annotation">N</text></g>`;
  root.append(style,svg);host.append(root);
  const buttons=[...svg.querySelectorAll('[data-parcel]')];
  const operationLayer=svg.querySelector('.fm-operation');
  const maxYield=Math.max(1,...fields.map(f=>quality(f.yield)??0));
  let selected=4,mode='overview',irrigating=false,shipment='ready',contracted=false,active=true;
  function render() {
    if(!active)return;
    for(const button of buttons){
      const id=Number(button.dataset.parcel);
      const field=data.get(id)||{},value=quality(field.yield),moisture=quality(field.moisture);
      const water=moisture===null?null:moisture+(irrigating&&id===4?4:0);
      const detail=mode==='yield'&&value!==null?`, yield ${value.toFixed(1)} tonnes per hectare`:mode==='crop'&&water!==null?`, soil moisture ${water}%`:'';
      const description=(field.name||'Field '+shortId(id))+(field.crop?', '+field.crop:'')+detail;
      button.setAttribute('aria-pressed',String(id===selected));button.setAttribute('tabindex',id===selected?'0':'-1');
      button.setAttribute('aria-label',description);button.querySelector('title').textContent=description;
      button.querySelector('.fm-reading').innerHTML=mode==='yield'?yieldMark(value,maxYield):mode==='crop'?waterMark(water,id===4&&!irrigating):'';
    }
    operationLayer.innerHTML=operation(mode,plots[selected-1],irrigating,shipment,contracted,!reducedMotion&&!media.matches);
  }
  function selectField(id){
    const n=Number(id);if(!Number.isInteger(n)||n<1||n>9||n===selected)return;
    const focused=buttons.includes(document.activeElement);
    selected=n;render();if(focused)buttons[n-1].focus({preventScroll:true});
  }
  function choose(n,focus=false){
    selectField(n);if(focus)buttons[n-1].focus({preventScroll:true});
    onFieldSelect?.(n);
  }
  function click(e){
    const b=e.target.closest('[data-parcel]');if(!b)return;
    choose(Number(b.dataset.parcel));
  }
  function key(e){
    const target=e.target.closest('[data-parcel]');if(!target)return;
    const id=Number(target.dataset.parcel);
    const moves={Home:1,End:9,ArrowUp:id>3?id-3:id,ArrowDown:id<7?id+3:id,ArrowLeft:id%3!==1?id-1:id,ArrowRight:id%3!==0?id+1:id};
    const n=['Enter',' '].includes(e.key)?id:moves[e.key];
    if(n===undefined)return;e.preventDefault();e.stopPropagation();choose(n,true);
  }
  const resize=new ResizeObserver(([entry])=>{
    const {width,height}=entry.contentRect;
    svg.setAttribute('viewBox',width/Math.max(1,height)<1.55?'63 41 747 506':'22 20 835 535');
  });
  resize.observe(root);svg.addEventListener('click',click);svg.addEventListener('keydown',key);
  media.addEventListener('change',render);render();
  return {
    setMode(next){if(modes.has(next)&&next!==mode){mode=next;render();}},
    selectField,
    setView(view){root.dataset.perspective=String(view??'map');},
    setIrrigating(value){const next=Boolean(value);if(next!==irrigating){irrigating=next;render();}},
    setShipment(next){if(['ready','transit','delivered'].includes(next)&&next!==shipment){shipment=next;render();}},
    setContracted(value){const next=Boolean(value);if(next!==contracted){contracted=next;render();}},
    destroy(){active=false;resize.disconnect();media.removeEventListener('change',render);svg.removeEventListener('click',click);svg.removeEventListener('keydown',key);root.remove();}
  };
}
