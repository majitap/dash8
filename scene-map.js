/* Orthographic workspace view. The same project IDs and activity filters drive the 3D scene. */
import {getScope} from './data.js';
const ns='http://www.w3.org/2000/svg';
const modes=['overview','pipelines','runners','deployments','reviews'];
const colors=['#9fe9cb','#a8d3ee','#cbbdf5','#ead19c','#88dddd','#b6d69c'];
const positions=Array.from({length:6},(_,i)=>({x:102+i%3*232,y:211+Math.floor(i/3)*142}));
const projectSymbols=[
  '<path d="m10 4-6 6 6 6m4-12 6 6-6 6"/>',
  '<rect x="3" y="3" width="18" height="14" rx="2"/><path d="M3 7h18m-14-2h1"/>',
  '<rect x="2" y="4" width="20" height="13" rx="3"/><path d="M3 9h18m-14 4h4"/>',
  '<path d="m12 2 8 4-8 4-8-4Zm-8 8 8 4 8-4M4 14l8 4 8-4"/>',
  '<path d="M2 11h5l3-7 4 12 3-6h5"/>',
  '<rect x="6.5" y="1.5" width="11" height="17" rx="2.5"/><path d="M10 4h4m-3 12h2"/>'
];
const titles={overview:'프로젝트',pipelines:'파이프라인',runners:'러너 풀',deployments:'배포 환경',reviews:'병합 요청'};
const channelOrder=['runners','reviews','deployments'];
const channels={runners:['작업 중','유휴'],reviews:['열림','병합'],deployments:['프로덕션','스테이징']};
const num=v=>Number.isFinite(Number(v))&&v!==null&&v!==''?Number(v).toLocaleString('ko-KR'):'—';
const esc=v=>String(v??'').replace(/[<>&"']/g,ch=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[ch]));
const cut=(x,y,w,h,c=7)=>`M${x+c} ${y}h${w-c*2}l${c} ${c}v${h-c*2}l-${c} ${c}h-${w-c*2}l-${c} -${c}v-${h-c*2}Z`;
let sequence=0;

function definitions(id){
  return `<defs>
  <linearGradient id="${id}-board" x1="0" y1="0" x2=".75" y2="1"><stop stop-color="#172c27"/><stop offset=".6" stop-color="#10221d"/><stop offset="1" stop-color="#0e1d19"/></linearGradient>
  <linearGradient id="${id}-lid" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#263b34"/><stop offset=".52" stop-color="#172b24"/><stop offset="1" stop-color="#14261f"/></linearGradient>
  <radialGradient id="${id}-back"><stop stop-color="#182f24"/><stop offset="1" stop-color="#08140f"/></radialGradient>
  <pattern id="${id}-grid" width="19" height="19" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".95" fill="#82b39b" opacity=".18"/></pattern>
  <pattern id="${id}-fins" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M2 1v3" stroke="#8ba794" stroke-width="1" opacity=".45"/></pattern>
  <g id="${id}-eye"><circle r="5" fill="#0e1713" stroke="#739483" stroke-width="1.1"/><circle r="2.3" fill="#374d40"/><path d="m-1.5 1.3 3-2.6" stroke="#90a790" stroke-width=".7"/></g>
  </defs>`;
}
function board(id){
  const shield=cut(45,33,800,456,20);
  const sockets=[[67,54],[821,54],[67,465],[821,465]].map(([x,y])=>`<use href="#${id}-eye" x="${x}" y="${y}"/>`).join('');
  let contacts='';
  for(let i=0;i<23;i++){
    const x=99+i*30;
    contacts+=`<path d="M${x} 478v-4m4 4v-4" stroke="#728772" opacity=".6"/>`;
  }
  const traces=[
    'M64 82v60l17 17v142l-13 13v111','M71 82v55l18 18v145l-13 13v107','M78 83v49l18 18v144',
    'M805 83v45l-20 20v141l16 16v120','M812 83v51l-20 20v133l16 16v120','M819 84v55l-20 20v122l16 16v129',
    'M95 445v8l8 8h165','M795 439v9l-12 12H607'
  ].map(d=>`<path d="${d}"/>`).join('');
  return `<rect x="-180" y="-200" width="1240" height="900" fill="url(#${id}-back)"/>
    <g transform="translate(0 8)"><path d="${shield}" fill="#060e0a" stroke="#080f0c" stroke-width="9"/></g>
    <path d="${shield}" fill="url(#${id}-board)" stroke="#405b4e" stroke-width="2"/>
    <path d="${cut(51,39,788,444,16)}" fill="url(#${id}-grid)" stroke="#20382b"/>
    <g fill="none" stroke="#426b55" stroke-width="1.3" opacity=".65">${traces}</g>${sockets}${contacts}`;
}
function ioArtwork(kind){
  if(kind==='runners')return `<g stroke="#94c5ae" fill="#233e34"><rect x="1" y="1" width="55" height="11" rx="2"/><rect x="1" y="16" width="55" height="11" rx="2"/><path d="M11 5h28m-28 15h28" stroke-width="1.7"/></g><g fill="#9deab6"><circle cx="47" cy="6" r="2.5"/><circle cx="47" cy="21" r="2.5"/></g>`;
  if(kind==='reviews')return `<g stroke="#a7d4c1" stroke-width="2.1" fill="none"><path d="M5 5h30q8 0 13 8l4 6M5 23h15q6 0 11-5l5-5"/><circle cx="5" cy="5" r="3.6" fill="#233d31"/><circle cx="5" cy="23" r="3.6" fill="#233d31"/><circle cx="52" cy="20" r="3.7" fill="#9ee4b9"/></g>`;
  return `<g fill="#203b30" stroke="#a2c6b3" stroke-width="1.6"><path d="M4 9 15 3l11 6v12l-11 6-11-6ZM4 9l11 6 11-6m-11 6v12M34 6l9-4 10 4v10l-10 5-9-5ZM34 6l9 5 10-5m-10 5v10"/></g>`;
}
function ioModule(id,kind,i){
  const x=103+i*232;
  return `<g class="wm-io" data-io="${kind}" transform="translate(${x} 63)" role="img" aria-label="${titles[kind]}">
    <path d="${cut(1,2,194,81,7)}" fill="#08130d" stroke="#283e32" stroke-width="2"/>
    <path class="wm-frame" d="${cut(0,0,194,78,7)}" fill="#172a22" stroke="#4b6656"/>
    <g transform="translate(12 13)">${ioArtwork(kind)}</g><text x="81" y="32" class="wm-io-name">${titles[kind]}</text>
    <path d="M10 47h174" stroke="#344d3d"/>${channels[kind].map((channel,j)=>`<g class="wm-channel" data-band="${j+1}" transform="translate(${12+j*83} 61)"><circle r="2.7"/><text x="7" y="4">${channel}</text></g>`).join('')}
    <path d="M86 79v8m5-8v8m5-8v8m5-8v8m5-8v8" stroke="#708c75" stroke-width="2"/>
  </g>`;
}
const trunk='M85 173H799';
function wiring(){
  const pairs=[];
  positions.forEach(({x,y},i)=>{
    const sx=x+96;
    const d=i<3?`M${sx} ${y}v-21l12-12v-5`:`M${sx} ${y}v-13l-11-11h-83l-14-14V201l-9-9v-19`;
    pairs.push(`<g class="wm-circuit" data-circuit="${i+1}"><path class="wm-wire" d="${d}"/><path class="wm-pulse" d="${d}" pathLength="100"/></g>`);
  });
  channelOrder.forEach((key,i)=>{
    const x=199+232*i,d=`M${x} 142v14l-9 9v8`;
    pairs.push(`<g class="wm-circuit" data-link="${key}"><path class="wm-wire" d="${d}"/><path class="wm-pulse" d="${d}" pathLength="100"/></g>`);
  });
  return `<g fill="none"><path d="${trunk}" stroke="#335440" stroke-width="5"/><path d="${trunk}" stroke="#83ac8e" stroke-width="1"/> ${pairs.join('')}</g>
  <g fill="#12241a" stroke="#a2c5a8" stroke-width="1.2">${[85,190,210,306,422,442,538,654,674,799].map(x=>`<circle cx="${x}" cy="173" r="2.5"/>`).join('')}</g>`;
}
function chip(id,project,index){
  const {x,y}=positions[index],name=project.slug||project.name;
  const pins=Array.from({length:10},(_,i)=>`<path d="M${17+i*17} -4v6m0 88v6" stroke="#7c9480" stroke-width="2.4"/>`).join('');
  return `<g class="wm-chip" role="button" tabindex="-1" aria-pressed="false" data-project-node="${Number(project.id)}" transform="translate(${x} ${y})" style="--project-color:${colors[index]}">
    <title></title><path d="${cut(2,4,194,90,9)}" fill="#080f0b" stroke="#08130e" stroke-width="4"/>${pins}
    <path class="wm-casing" d="${cut(0,0,194,90,9)}" fill="url(#${id}-lid)" stroke="#53745f" stroke-width="1.5"/>
    <path d="M10 2h40m84 85h50" stroke="#899c88" opacity=".6"/>
    <g transform="translate(13 11)"><rect width="29" height="28" rx="5" fill="#10251b" stroke="#567760"/><g transform="translate(3 4)" fill="none" stroke="var(--project-color)" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">${projectSymbols[index]}</g></g>
    <text class="wm-name wm-long" x="52" y="31">${esc(name)}</text><text class="wm-name wm-short" x="52" y="31">${esc(project.short||name)}</text>
    <g transform="translate(13 52)"><path d="M0 0h167" stroke="#3b5644"/><text class="wm-value" x="0" y="25"></text><text class="wm-caption" x="167" y="24" text-anchor="end"></text></g>
    <path class="wm-select" d="M1 20V10l9-9h15m145 88h14l9-9V69" fill="none" stroke-width="3"/>
    <path class="wm-focus" d="${cut(-3,-3,200,96,10)}" fill="none" stroke-width="2.5"/>
  </g>`;
}

const css=`
.workspace-schematic{position:relative;width:100%;height:100%;min-height:0;isolation:isolate;container-type:inline-size;background:#091610;color:#def2e3;font-family:inherit}
.workspace-schematic svg.wm-surface{width:100%;height:100%;display:block;overflow:hidden;touch-action:manipulation}
.workspace-schematic text{font-family:inherit}
.workspace-schematic .wm-io-name{fill:#cbdfd0;font-size:16px;font-weight:650}
.workspace-schematic .wm-channel{fill:#92a998}.workspace-schematic .wm-channel text{font-size:12px;font-weight:500}
.workspace-schematic .wm-io.is-active .wm-frame{stroke:#92dfbb;stroke-width:2;fill:#1a3227}
.workspace-schematic .wm-channel.is-active{fill:#b6ffce}
.workspace-schematic .wm-wire{stroke:#527661;stroke-width:1.4}.workspace-schematic .wm-pulse{display:none;stroke:#c7ffdc;stroke-width:2.7;stroke-linecap:round;stroke-dasharray:5 95}
.workspace-schematic .wm-circuit.is-active .wm-wire{stroke:#93e9b3;stroke-width:2.4}
.workspace-schematic .wm-circuit.is-active .wm-pulse{display:block;animation:wm-signal 3.4s linear infinite}
.workspace-schematic .wm-circuit.is-warn .wm-wire{stroke:#eba78b}
.workspace-schematic .wm-chip{cursor:pointer;outline:none}
.workspace-schematic .wm-chip:hover .wm-casing,.workspace-schematic .wm-chip[aria-pressed=true] .wm-casing{stroke:#c4efce;stroke-width:2.2}
.workspace-schematic .wm-chip.is-muted .wm-casing{stroke:#3a5142}
.workspace-schematic .wm-select,.workspace-schematic .wm-focus{stroke:transparent;pointer-events:none}
.workspace-schematic .wm-chip[aria-pressed=true] .wm-select{stroke:#ccffce}
.workspace-schematic .wm-chip:focus-visible .wm-focus{stroke:#f3ffe7;stroke-dasharray:6 3}
.workspace-schematic .wm-name{fill:#e5f1e7;font-size:15.5px;font-weight:650;letter-spacing:-.3px}
.workspace-schematic .wm-short{display:none}
.workspace-schematic .wm-value{fill:var(--project-color);font-size:20px;font-weight:650;font-variant-numeric:tabular-nums}
.workspace-schematic .wm-caption{fill:#a8c5b0;font-size:13.8px;font-weight:500}
.workspace-schematic .wm-chip.is-warn .wm-value{fill:#ffbdab}
@keyframes wm-signal{to{stroke-dashoffset:-100}}
@media(prefers-reduced-motion:reduce){.workspace-schematic .wm-circuit.is-active .wm-pulse{display:none}}
.workspace-schematic[data-reduced] .wm-pulse,.workspace-schematic[data-offscreen] .wm-pulse{animation-play-state:paused!important}
@container(max-width:560px){
 .workspace-schematic .wm-short{display:block}.workspace-schematic .wm-long{display:none}
 .workspace-schematic .wm-name{font-size:21px}.workspace-schematic .wm-value{font-size:25px}
 .workspace-schematic .wm-caption{font-size:17px}.workspace-schematic .wm-io-name{font-size:19px}
 .workspace-schematic .wm-channel text{font-size:14px}
}`;

function readingsFor(project){
  const {runners,deployments,reviews}=getScope(project.id);
  return {
    overview:[[project.successRate,'성공률'],[project.failed,'실패'],[project.openIncidents,'미해결']],
    pipelines:[[project.runs,'전체 실행'],[project.running,'실행 중'],[project.failed,'실패']],
    runners:[[runners.length,'연결 러너'],[runners.filter(r=>r.active>0).length,'작업 중'],[runners.filter(r=>r.status==='online'&&!r.active).length,'유휴']],
    deployments:[[deployments.length,'배포 기록'],[deployments.filter(r=>r.environment==='production').length,'프로덕션'],[deployments.filter(r=>r.environment==='staging').length,'스테이징']],
    reviews:[[reviews.length,'전체 요청'],[project.mrs,'열림'],[reviews.filter(r=>r.status==='merged').length,'병합']]
  };
}

export function createWorkspaceMap(host,{projects=[],onProjectSelect,reducedMotion=false}={}){
  const id='workspace-map-'+(++sequence);
  const root=document.createElement('div');root.className='workspace-schematic';
  const style=document.createElement('style');style.textContent=css;
  const svg=document.createElementNS(ns,'svg');
  svg.classList.add('wm-surface');svg.setAttribute('role','group');svg.setAttribute('aria-label','프로젝트 연결 지도');svg.setAttribute('viewBox','24 17 842 488');
  const ordered=projects.filter(p=>Number.isInteger(Number(p.id))&&Number(p.id)>=1&&Number(p.id)<=6).sort((a,b)=>a.id-b.id);
  const readings=new Map(ordered.map(project=>[Number(project.id),readingsFor(project)]));
  svg.innerHTML=definitions(id)+board(id)+wiring()+channelOrder.map((kind,i)=>ioModule(id,kind,i)).join('')+ordered.map(p=>chip(id,p,Number(p.id)-1)).join('');
  root.append(style,svg);host.append(root);
  const nodes=new Map([...svg.querySelectorAll('[data-project-node]')].map(el=>[Number(el.dataset.projectNode),el]));
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  let selected=null,mode='overview',activity=0,disposed=false;
  function draw(){
    if(disposed)return;
    root.toggleAttribute('data-reduced',Boolean(reducedMotion||media.matches));
    const current=nodes.has(selected)?selected:Number(ordered[0]?.id);
    for(const project of ordered){
      const pid=Number(project.id),node=nodes.get(pid),wire=svg.querySelector('[data-circuit="'+pid+'"]');
      const [count,caption]=readings.get(pid)[mode][activity];
      const value=num(count)+(mode==='overview'&&activity===0?'%':'');
      const warning=count>0&&(mode==='pipelines'&&activity===2||mode==='overview'&&activity!==0);
      const active=selected===null?(mode==='overview'&&activity===0?Number(project.running)>0:count>0):pid===selected;
      node.querySelector('.wm-value').textContent=value;node.querySelector('.wm-caption').textContent=caption;
      const description=[project.name||project.slug,caption,value].join(' ');
      node.querySelector('title').textContent=description;node.setAttribute('aria-label',description);
      node.setAttribute('aria-pressed',String(pid===selected));node.setAttribute('tabindex',pid===current?'0':'-1');
      node.classList.toggle('is-warn',warning);node.classList.toggle('is-muted',!active);
      wire.classList.toggle('is-active',active);wire.classList.toggle('is-warn',warning);
    }
    for(const key of channelOrder){
      const io=svg.querySelector('[data-io="'+key+'"]'),highlight=mode===key;
      io.classList.toggle('is-active',highlight);
      io.querySelectorAll('[data-band]').forEach(b=>b.classList.toggle('is-active',highlight&&(activity===0||Number(b.dataset.band)===activity)));
      svg.querySelector('[data-link="'+key+'"]').classList.toggle('is-active',highlight||mode==='overview');
    }
  }
  function selectProject(value){
    const next=value===null?null:Number(value);
    if(next!==null&&!nodes.has(next)||next===selected)return;
    const hadFocus=svg.contains(document.activeElement);
    selected=next;draw();
    if(hadFocus)(nodes.get(next)||nodes.values().next().value)?.focus({preventScroll:true});
  }
  function choose(id,focus=false){
    selectProject(id);if(focus)nodes.get(id)?.focus({preventScroll:true});onProjectSelect?.(id);
  }
  function click(e){
    const el=e.target.closest('[data-project-node]');if(el)choose(Number(el.dataset.projectNode));
  }
  function key(e){
    const node=e.target.closest('[data-project-node]');if(!node)return;
    const n=Number(node.dataset.projectNode);
    const moves={ArrowUp:n>3?n-3:n,ArrowDown:n<=3?n+3:n,ArrowLeft:n%3!==1?n-1:n,ArrowRight:n%3!==0?n+1:n,Home:Number(ordered[0]?.id),End:Number(ordered.at(-1)?.id)};
    const next=e.key==='Enter'||e.key===' '?n:moves[e.key];
    if(!nodes.has(next))return;e.preventDefault();e.stopPropagation();choose(next,true);
  }
  const resize=new ResizeObserver(([entry])=>{const {width,height}=entry.contentRect;svg.setAttribute('viewBox',width/Math.max(1,height)<1.65?'65 39 740 433':'24 17 842 488');});
  const visibility=new IntersectionObserver(([entry])=>root.toggleAttribute('data-offscreen',!entry.isIntersecting));
  resize.observe(root);visibility.observe(root);
  svg.addEventListener('click',click);svg.addEventListener('keydown',key);media.addEventListener('change',draw);draw();
  return {
    setMode(value){if(modes.includes(value)&&value!==mode){mode=value;draw();}},
    selectProject,
    setView(value){root.dataset.perspective=String(value??'2d');},
    setActivity(value){const next=Number(value);if([0,1,2].includes(next)&&next!==activity){activity=next;draw();}},
    destroy(){disposed=true;resize.disconnect();visibility.disconnect();media.removeEventListener('change',draw);svg.removeEventListener('click',click);svg.removeEventListener('keydown',key);root.remove();}
  };
}
