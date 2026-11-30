import {activityLabels, duration, environments, getScope, projects, stageNames, statuses, when, workspace} from './data.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const symbols={
  folder:'<path d="M1.5 4.1V3h4l1.2 1.5h7.8V13H1.5z"/>',
  arrow:'<path d="m6 3.3 4.6 4.7L6 12.7"/>',
  prev:'<path d="m10 3.3-4.6 4.7 4.6 4.7"/>',
  search:'<circle cx="7" cy="7" r="4.6"/><path d="m10.8 10.8 3.2 3.2"/>',
  directory:'<path d="M2 3h4v4H2zM10 3h4v4h-4zM2 10h4v4H2zM10 10h4v4h-4z"/>',
  down:'<path d="m4.2 6.3 3.8 3.8 3.8-3.8"/>'
};
const svg=(name,size=14)=>`<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[name]||''}</svg>`;
const tone=status=>['failed','investigating'].includes(status)?'bad':['running','opened'].includes(status)?'active':
  ['pending','monitoring'].includes(status)?'warn':['success','online','merged','resolved'].includes(status)?'good':'neutral';
const badge=(status,label=statuses[status])=>`<span class="op-badge op-${tone(status)}"><i></i>${esc(label??status)}</span>`;
const n=v=>Number(v).toLocaleString('ko-KR');
const pageSize=4;
const sessions=new WeakMap();

function spark(values) {
  if(!values?.length)return '';
  const peak=Math.max(...values,1);
  const points=values.map((v,i)=>`${3+i*94/(values.length-1)},${18-v/peak*15}`).join(' ');
  return `<svg class="op-spark" viewBox="0 0 100 21" aria-hidden="true" preserveAspectRatio="none"><polyline points="${points}" /></svg>`;
}
function metric(label,value,unit,note,graph=''){
  return `<div class="op-metric"><dt>${esc(label)}</dt><dd class="op-number">${esc(value)}<small>${esc(unit)}</small></dd><dd class="op-note">${esc(note)}${graph}</dd></div>`;
}
function summary(mode,s,r) {
  if(mode==='runners'){
    const idle=r.runners.filter(x=>x.status==='online'&&!x.active).length;
    const offline=r.runners.length-s.onlineRunners;
    return [
      metric('온라인 러너',s.onlineRunners,'대',`연결된 러너 ${r.runners.length}대`),
      metric('사용 슬롯',s.activeSlots,'개',`온라인 용량 ${s.capacity}개`),
      metric('가용 슬롯',s.capacity-s.activeSlots,'개','공유 러너 기준'),
      metric('유휴 러너',idle,'대',`일시 정지 ${offline}대`)
    ];
  }
  if(mode==='deployments'){
    const prod=r.deployments.filter(x=>x.environment==='production'&&x.status==='success').length;
    const active=r.deployments.filter(x=>x.status==='running').length;
    const failed=r.deployments.filter(x=>x.status==='failed').length;
    return [metric('성공한 배포',s.deploys,'회',`배포 단계 ${r.deployments.length}건`),metric('프로덕션',prod,'회','성공한 배포'),
      metric('스테이징',s.deploys-prod,'회','성공한 배포'),metric('배포 중',active,'건',`배포 단계 실패 ${failed}건`)];
  }
  if(mode==='reviews'){
    const merged=r.reviews.filter(x=>x.status==='merged').length;
    const closed=r.reviews.filter(x=>x.status==='closed').length;
    const people=new Set(r.reviews.filter(x=>x.status==='opened').map(x=>x.reviewer));
    return [metric('열린 요청',s.mrs,'건','검토 대기'),metric('병합됨',merged,'건','기간 내 완료'),
      metric('닫힌 요청',closed,'건','병합 전 종료'),metric('지정 검토자',people.size,'명','열린 요청 기준')];
  }
  if(mode==='pipelines'){
    return [metric('전체 실행',n(s.runs),'건','7일간',spark(s.series)),metric('실행 중',s.running,'건',`러너 대기 ${s.pending}건`),
      metric('실패',s.failed,'건',`취소 ${s.canceled}건`),metric('평균 실행 시간',Math.floor(s.avgDuration/60)+':'+String(s.avgDuration%60).padStart(2,'0'),'','분:초 · 종료된 실행')];
  }
  return [metric('파이프라인',n(s.runs),'건','7일간',spark(s.series)),metric('실행 성공률',s.successRate.toFixed(1),'%',`종료 ${s.finished}건 중 성공 ${s.success}건`),
    metric('실행 중',s.running,'건',`러너 대기 ${s.pending}건`),metric('성공한 배포',s.deploys,'회',`열린 병합 요청 ${s.mrs}건`)];
}
const headings={overview:'운영 요약',pipelines:'파이프라인 현황',runners:'러너 자원',deployments:'환경별 배포',reviews:'코드 리뷰'};
const listTitles={overview:'확인할 기록',pipelines:'파이프라인 기록',runners:'러너 인스턴스',deployments:'배포 기록',reviews:'병합 요청'};
const searchHints={overview:'제목·프로젝트 검색',pipelines:'번호·커밋·브랜치 검색',runners:'이름·리전·태그 검색',deployments:'번호·환경·커밋 검색',reviews:'제목·작성자·검토자 검색'};
function menu(state,p,records){
  const s=p||workspace;
  return `<section class="op-card" aria-label="${headings[state.mode]}"><header class="op-heading"><h2>${headings[state.mode]}</h2><span class="op-period">최근 7일</span></header>
    <div class="op-scope"><label>${svg('folder')}<select aria-label="프로젝트 필터" data-op-scope><option value="">전체 프로젝트</option>${projects.map(x=>`<option value="${x.id}" ${x.id===p?.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select>${svg('down',12)}</label><button type="button" data-op-directory aria-label="프로젝트 목록 열기" title="프로젝트 목록 열기">${svg('directory',16)}</button></div>
    <dl class="op-grid">${summary(state.mode,s,records).join('')}</dl></section>`;
}
function group(mode,records,step) {
  const as=(kind,list)=>list.map(item=>({kind,item}));
  if(mode==='overview'){
    const incidents=as('incident',records.incidents.filter(x=>x.status!=='resolved'))
      .sort((a,b)=>Number(b.item.severity==='critical')-Number(a.item.severity==='critical'));
    const failed=as('pipeline',records.pipelines.filter(x=>x.status==='failed'));
    return step===1?failed:step===2?incidents:[...incidents,...failed];
  }
  if(mode==='pipelines')return as('pipeline',records.pipelines.filter(x=>step===1?x.status==='running':step===2?x.status==='failed':true));
  if(mode==='runners')return as('runner',records.runners.filter(x=>step===1?x.active>0:step===2?x.status==='online'&&x.active===0:true));
  if(mode==='deployments')return as('deployment',records.deployments.filter(x=>step===1?x.environment==='production':step===2?x.environment==='staging':true));
  return as('review',records.reviews.filter(x=>step===1?x.status==='opened':step===2?x.status==='merged':true));
}
function matching(item,query) {
  if(!query)return true;
  const values=[item.id,item.title,item.name,item.projectId,item.ref,item.target,item.sha,item.author,item.reviewer,item.owner,item.region,item.pool,
    item.executor,item.environment,environments[item.environment],statuses[item.status],...(item.tags||[])].filter(Boolean);
  const haystack=values.join(' ').toLocaleLowerCase();
  return query.toLocaleLowerCase().trim().split(/\s+/).every(word=>haystack.includes(word.replace(/^[#!]/,'')));
}
function rowButton(kind,id,title,sub,status,heading='') {
  return `<button class="op-record" type="button" data-op-kind="${kind}" data-op-key="${esc(id)}" aria-label="${esc([title,sub,statuses[status],'상세 보기'].join(', '))}"><span class="op-record-top"><span>${esc(heading)}</span>${badge(status)}</span><strong>${esc(title)}</strong><small>${esc(sub)} ${svg('arrow',11)}</small></button>`;
}
function slots(item) {
  return `<div class="op-slots" aria-label="전체 ${item.capacity}개 중 ${item.active}개 사용">${Array.from({length:item.capacity},(_,i)=>`<i class="${i<item.active?'busy':''}"></i>`).join('')}<small>${item.active} / ${item.capacity}</small></div>`;
}
function entry({kind,item},mode) {
  if(kind==='runner'){
    return `<li>${rowButton(kind,item.id,item.name,`${item.pool} · ${item.executor}`,item.status,item.region+' 리전')}${slots(item)}</li>`;
  }
  if(kind==='review'){
    return `<li>${rowButton(kind,item.id,item.title,item.ref+' → '+item.target,item.status,item.projectId+' · !'+item.id)}<p class="op-byline">작성 ${esc(item.author)} <i></i> 검토 ${esc(item.reviewer)}</p></li>`;
  }
  if(kind==='incident'){
    return `<li>${rowButton(kind,item.id,item.title,`담당 ${item.owner} · 심각도 ${item.severity==='critical'?'높음':'보통'}`,item.status,item.projectId+' · INC-'+item.id)}</li>`;
  }
  if(kind==='deployment'){
    const note=item.startedAt?when(item.startedAt)+' · '+duration(item.duration):'배포 작업 미시작';
    return `<li>${rowButton(kind,item.id,item.title,note,item.status,environments[item.environment]+' · '+item.projectId+' · #'+item.id)}</li>`;
  }
  const failed=item.jobs.find(j=>j.status==='failed');
  const sub=mode==='overview'&&failed?`${stageNames[failed.stage]} 실패 · ${when(item.createdAt)}`:`${item.ref} · ${item.sha}`;
  const stages=mode==='pipelines'?`<div class="op-jobs" aria-label="파이프라인 #${item.id}의 작업 단계">${item.jobs.map(j=>`<button type="button" class="op-job op-${tone(j.status)}" data-op-kind="job" data-op-key="${item.id}:${j.stage}" aria-label="${stageNames[j.stage]} ${statuses[j.status]} 작업 상세" title="${stageNames[j.stage]} · ${statuses[j.status]}"><span><i></i>${stageNames[j.stage]}</span><small>${statuses[j.status]}</small></button>`).join('')}</div>`:'';
  return `<li>${rowButton(kind,item.id,item.title,sub,item.status,item.projectId+' · #'+item.id)}${stages}</li>`;
}

function results(host,ctx) {
  const selected=group(ctx.mode,ctx.records,ctx.activity).filter(r=>matching(r.item,ctx.query));
  const pageCount=Math.max(1,Math.ceil(selected.length/pageSize));
  ctx.page=Math.min(pageCount,Math.max(1,ctx.page));
  const from=(ctx.page-1)*pageSize;
  const visible=selected.slice(from,from+pageSize);
  const output=host.querySelector('[data-op-results]');
  output.innerHTML=visible.length?`<ul class="op-rows">${visible.map(r=>entry(r,ctx.mode)).join('')}</ul>`:
    '<p class="op-empty">이 조건에 해당하는 기록이 없습니다.</p>';
  if(pageCount>1)output.insertAdjacentHTML('beforeend',`<nav class="op-pages" aria-label="기록 페이지"><span>${from+1}–${from+visible.length} / ${n(selected.length)}건</span><div><button type="button" data-op-page="-1" aria-label="이전 기록" ${ctx.page===1?'disabled':''}>${svg('prev')}</button><button type="button" data-op-page="1" aria-label="다음 기록" ${ctx.page===pageCount?'disabled':''}>${svg('arrow')}</button></div></nav>`);
  host.querySelector('[data-op-count]').textContent=n(selected.length)+'건';
}
export function renderPanels(host,state,actions) {
  if(!host)return;
  const p=projects.find(x=>x.id===Number(state.selected)), mode=state.mode;
  if(!headings[mode])return;
  const activity=Number(state.activity)||0;
  const signature=[mode,p?.id||0,activity].join(':');
  const prior=sessions.get(host);
  const ctx={mode,activity,signature,records:getScope(p?.id),query:signature===prior?.signature?prior.query:'',page:signature===prior?.signature?prior.page:1};
  const focused=host.contains(document.activeElement)?document.activeElement:null;
  const active=focused?.dataset.opStep;
  const scope=focused?.matches('[data-op-scope]');
  sessions.set(host,ctx);
  host.innerHTML=`<div class="ap-stack op-stack">${menu(state,p,ctx.records)}<section class="op-card op-list ${prior&&prior.mode!==mode?'op-enter':''}"><header class="op-heading"><h2>${listTitles[mode]}</h2><span data-op-count class="op-count"></span></header>
    <div class="op-segment" role="group" aria-label="${listTitles[mode]} 필터">${activityLabels[mode].map((label,i)=>`<button type="button" data-op-step="${i}" aria-pressed="${i===activity}">${label}</button>`).join('')}</div>
    <label class="op-search">${svg('search')}<input type="search" data-op-query value="${esc(ctx.query)}" placeholder="${searchHints[mode]}" aria-label="${searchHints[mode]}"></label>
    <div data-op-results></div></section></div>`;
  results(host,ctx);
  if(scope)host.querySelector('[data-op-scope]').focus({preventScroll:true});
  else if(active!==undefined)host.querySelector(`[data-op-step="${activity}"]`)?.focus({preventScroll:true});
  host.onchange=event=>{
    if(event.target.matches('[data-op-scope]'))actions.selectProject(event.target.value?Number(event.target.value):null);
  };
  host.oninput=event=>{
    if(!event.target.matches('[data-op-query]'))return;
    ctx.query=event.target.value;ctx.page=1;results(host,ctx);
  };
  host.onclick=event=>{
    const b=event.target.closest('button');if(!b||!host.contains(b))return;
    if(b.hasAttribute('data-op-directory')){actions.openDirectory();return;}
    if(b.hasAttribute('data-op-step')){actions.setActivity(Number(b.dataset.opStep));return;}
    if(b.hasAttribute('data-op-kind')){actions.openRecord(b.dataset.opKind,b.dataset.opKey);return;}
    if(b.hasAttribute('data-op-page')){
      const delta=Number(b.dataset.opPage);
      ctx.page+=delta;results(host,ctx);
      const next=host.querySelector(`[data-op-page="${delta}"]:not(:disabled)`)||host.querySelector('.op-pages button:not(:disabled)');
      next?.focus({preventScroll:true});
    }
  };
}
