import {asOf, catalog, incidents, mergeRequests, pipelines, runners} from './telemetry.js';

export const modes = [
  {id:'overview',label:'개요',icon:'overview'}, {id:'pipelines',label:'파이프라인',icon:'pipeline'},
  {id:'runners',label:'러너',icon:'runner'}, {id:'deployments',label:'배포',icon:'deploy'},
  {id:'reviews',label:'병합 요청',icon:'merge'}
];
export const activityLabels = {
  overview:['전체','실패','인시던트'], pipelines:['전체','실행 중','실패'], runners:['전체','작업 중','유휴'],
  deployments:['전체','프로덕션','스테이징'], reviews:['전체','열림','병합']
};
export const statuses = {
  success:'성공',failed:'실패',running:'실행 중',pending:'대기',created:'예정',skipped:'건너뜀',canceled:'취소',
  online:'온라인',paused:'일시 정지',opened:'검토 대기',merged:'병합됨',closed:'닫힘',
  investigating:'조사 중',monitoring:'관찰 중',resolved:'해결됨'
};
export const stageNames={validate:'검증',test:'테스트',build:'빌드',deploy:'배포'};
export const environments={production:'프로덕션',staging:'스테이징'};
const triggers={push:'푸시',merge_request_event:'병합 요청',web:'수동 실행',schedule:'예약 실행'};
const shortNames=['코어 API','웹 콘솔','결제','인프라','스트림','모바일'];
const dates=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const timestamp=Date.parse(asOf);
const day=86_400_000;
const kst=9*3_600_000;
const firstDay=Math.floor((timestamp+kst)/day)-6;
export const when=value=>value?dates.format(new Date(value)):'—';
export const duration=sec=>sec==null?'—':sec<60?`${sec}초`:`${Math.floor(sec/60)}분 ${String(sec%60).padStart(2,'0')}초`;

const deployments=pipelines.filter(p=>p.environment).map(run=>{
  const job=run.jobs.find(j=>j.stage==='deploy');
  return {id:run.id,projectId:run.projectId,title:run.title,environment:run.environment,ref:run.ref,sha:run.sha,
    status:job.status,startedAt:job.startedAt,createdAt:run.createdAt,duration:job.duration};
}).sort((a,b)=>Date.parse(b.startedAt||b.createdAt)-Date.parse(a.startedAt||a.createdAt));

function subset(slug) {
  const belongs=item=>!slug||item.projectId===slug;
  return {pipelines:pipelines.filter(belongs),runners:runners.filter(r=>!slug||r.projects.includes(slug)),
    reviews:mergeRequests.filter(belongs),deployments:deployments.filter(belongs),incidents:incidents.filter(belongs)};
}
function aggregate(records) {
  const {pipelines:runs,runners:pools,reviews,deployments:releases,incidents:alerts}=records;
  const totals={success:0,failed:0,running:0,pending:0,canceled:0};
  const series=Array(7).fill(0);
  let elapsed=0;
  for(const run of runs){
    totals[run.status]++;
    if(run.status==='success'||run.status==='failed')elapsed+=run.duration;
    const dateIndex=Math.floor((Date.parse(run.createdAt)+kst)/day)-firstDay;
    if(dateIndex>=0&&dateIndex<series.length)series[dateIndex]++;
  }
  const finished=totals.success+totals.failed;
  const online=pools.filter(r=>r.status==='online');
  return {...totals,runs:runs.length,finished,successRate:finished?Math.round(1000*totals.success/finished)/10:0,
    avgDuration:finished?Math.round(elapsed/finished):0,series,deploys:releases.filter(r=>r.status==='success').length,
    mrs:reviews.filter(m=>m.status==='opened').length,openIncidents:alerts.filter(a=>a.status!=='resolved').length,
    onlineRunners:online.length,activeSlots:online.reduce((n,r)=>n+r.active,0),capacity:online.reduce((n,r)=>n+r.capacity,0)};
}
const allRecords=subset(null);
const byProject=new Map();
export const projects=catalog.map((p,i)=>{
  const records=subset(p.id);
  byProject.set(i+1,records);
  return {id:i+1,slug:p.id,name:p.name,short:shortNames[i],group:p.group,description:p.description,color:p.color,...aggregate(records)};
});
export const workspace={name:'majitap',asOf,period:7,...aggregate(allRecords)};
export function getScope(id) {
  return byProject.get(Number(id))||allRecords;
}
function findById(list,id) { return list.find(item=>String(item.id)===String(id)); }
const poolName=id=>findById(runners,id)?.name||'미배정';

export function getRecord(kind,id) {
  if(kind==='job'){
    const [runId,stage]=String(id).split(':');
    const run=findById(pipelines,runId), job=run?.jobs.find(j=>j.stage===stage);
    if(!job)return null;
    return {title:`${stageNames[stage]} 작업`,subtitle:`${run.projectId} · #${run.id}`,
      rows:[['상태',statuses[job.status]],['파이프라인',run.title],['브랜치',run.ref],['커밋',run.sha],['러너',job.startedAt?poolName(run.runnerId):'미배정'],
        ['시작 시각',when(job.startedAt)],['소요 시간',job.startedAt?duration(job.duration):'—']]};
  }
  if(kind==='pipeline'){
    const r=findById(pipelines,id); if(!r)return null;
    const rows=[['상태',statuses[r.status]],['브랜치',r.ref],['커밋',r.sha],['실행자',r.author],['트리거',triggers[r.source]],
      ['러너',poolName(r.runnerId)],['생성 시각',when(r.createdAt)],['종료 시각',when(r.finishedAt)],['소요 시간',r.status==='pending'?'—':duration(r.duration)]];
    for(const j of r.jobs)rows.push([stageNames[j.stage],statuses[j.status]+(j.startedAt?' · '+duration(j.duration):'')]);
    return {title:r.title,subtitle:`${r.projectId} · #${r.id}`,rows};
  }
  if(kind==='runner'){
    const r=findById(runners,id);if(!r)return null;
    const active=pipelines.filter(p=>p.runnerId===r.id&&p.status==='running');
    return {title:r.name,subtitle:`${r.region} · ${r.pool}`,rows:[['상태',statuses[r.status]],['실행기',r.executor],['사용 슬롯',`${r.active} / ${r.capacity}`],
      ['연결 프로젝트',r.projects.join(', ')],['태그',r.tags.join(', ')],['실행 중',active.map(p=>'#'+p.id+' '+p.projectId).join(', ')||'없음']]};
  }
  if(kind==='deployment'){
    const r=findById(deployments,id);if(!r)return null;
    return {title:`${environments[r.environment]} 배포`,subtitle:`${r.projectId} · #${r.id}`,rows:[['배포 단계',statuses[r.status]],['변경 사항',r.title],['환경',r.environment],
      ['브랜치',r.ref],['커밋',r.sha],['파이프라인 생성',when(r.createdAt)],['배포 시작',when(r.startedAt)],['배포 소요',r.startedAt?duration(r.duration):'—']]};
  }
  if(kind==='review'){
    const r=findById(mergeRequests,id);if(!r)return null;
    return {title:r.title,subtitle:`${r.projectId} · !${r.id}`,rows:[['상태',statuses[r.status]],['원본 브랜치',r.ref],['대상 브랜치',r.target],
      ['작성자',r.author],['검토자',r.reviewer],['등록 시각',when(r.createdAt)],[r.status==='merged'?'병합 시각':'종료 시각',when(r.closedAt)]]};
  }
  if(kind==='incident'){
    const r=findById(incidents,id);if(!r)return null;
    return {title:r.title,subtitle:`${r.projectId} · INC-${r.id}`,rows:[['상태',statuses[r.status]],['심각도',r.severity==='critical'?'높음':'보통'],['담당자',r.owner],
      ['발생 시각',when(r.createdAt)],['해결 시각',when(r.resolvedAt)]]};
  }
  return null;
}
