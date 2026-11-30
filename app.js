import {projects, modes, workspace, getRecord} from './data.js';
import {icon} from './icons.js';
import {renderPanels} from './panels.js';

const byId = id => document.getElementById(id);
const tabs = byId('mode-tabs');
const panels = byId('panels');
const host = byId('scene-host');
const tourButton = byId('tour-button');
const sheet = byId('sheet');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const portrait = window.matchMedia('(max-width: 760px) and (orientation: portrait)');
const modeFromAddress = () => modes.find(mode => mode.id === location.hash.slice(1))?.id;
const initial = {mode:'overview', selected:null, view:'3d', activity:0};
const state = {...initial, projects};
let scene;


for (const slot of document.querySelectorAll('[data-icon]')) slot.innerHTML = icon(slot.dataset.icon);
for (const mode of modes) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.mode = mode.id;
  button.innerHTML = icon(mode.icon) + '<span>' + mode.label + '</span>';
  tabs.append(button);
  byId('tour-stops').append(document.createElement('i'));
}

function update(changes = {}) {
  const before = {...state};
  Object.assign(state, changes);
  byId('app').dataset.mode = state.mode;
  frameFilm();
  if (state.mode !== before.mode) scene?.setMode(state.mode);
  if (state.selected !== before.selected) scene?.selectProject(state.selected);
  if (state.view !== before.view) scene?.setView(state.view);
  if (state.activity !== before.activity || state.mode !== before.mode) scene?.setActivity(state.activity);
  const scope = projects.find(project => project.id === state.selected);
  byId('scope-name').textContent = scope?.name || '전체 프로젝트';
  byId('scene-scope').textContent = scope ? scope.name : '프로젝트 ' + projects.length + '개';
  document.querySelector('.project-switch').setAttribute('aria-label','프로젝트 선택 · ' + (scope?.name || '전체 프로젝트'));
  tabs.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode)));
  syncRenderer();
  document.querySelectorAll('.utility-rail button').forEach(button => button.classList.toggle('active', button.dataset.modeShortcut === state.mode || (state.mode === 'overview' && button.dataset.command === 'home')));
  byId('tour-stops').querySelectorAll('i').forEach((stop,index) => stop.classList.toggle('current', modes[index].id === state.mode));
  renderPanels(panels, state, actions);
  if (state.mode !== before.mode) panels.scrollTop = 0;
}

function changeMode(mode, writeAddress = true, selected = state.selected) {
  if (!modes.some(option => option.id === mode)) return;
  takeControl();
  update({mode, selected, activity:0});
  if (writeAddress && location.hash.slice(1) !== mode) history.replaceState(null, '', '#' + mode);
}
const actions = {
  setMode:changeMode,
  selectProject(id) {
    if (id !== null && !projects.some(project => project.id === id)) return;
    takeControl();
    update({selected:id});
  },
  setActivity(step) {
    if (![0,1,2].includes(step)) return;
    takeControl();
    update({activity:step});
  },
  openRecord(kind,id) {
    const record = getRecord(kind,id);
    if (!record) return;
    takeControl();
    const note = document.createElement('p');
    note.className = 'sheet-text';
    note.textContent = record.subtitle;
    showSheet(record.title, [note, detailRows(record.rows)]);
  },
  openDirectory() { openSheet('directory'); }
};

// The tour previews the same views and filters the visitor can open manually.
const cues = [
  [1850,{mode:'pipelines', activity:0}],
  [4650,{mode:'runners', activity:0}],
  [6650,{activity:1}],
  [8300,{mode:'deployments', activity:0}],
  [9380,{activity:1}],
  [10600,{mode:'reviews', activity:0}],
  [11600,{activity:1}],
  [13100,{mode:'overview', activity:0}]
];
const duration = 14800;
let clock = {status:'idle', elapsed:0, since:0, next:0, timer:0, saved:null};
let resumeWhenVisible = false;
let interacted = false;

function frameFilm() {
  const stage = byId('app');
  const active = portrait.matches && ['opening','running','paused','finished'].includes(stage.dataset.tour);
  stage.classList.toggle('portrait-film', active);
  if (!active) return;
  const base = Math.min((document.documentElement.clientWidth - 18) / 758, innerHeight * .58 / 535);
  const framing = {overview:[1,0], pipelines:[1.29,.66], runners:[1.51,-.77], deployments:[1.20,-.64], reviews:[1.43,-.88]};
  const [magnification,bias] = framing[state.mode];
  stage.style.setProperty('--film-scale', base * magnification);
  stage.style.setProperty('--film-shift', ((magnification - 1) * 379 * base * bias) + 'px');
  stage.style.setProperty('--film-height', (535 * base) + 'px');
  stage.style.setProperty('--frame-height', (535 * base * magnification) + 'px');
}
window.addEventListener('resize', frameFilm);
function tourUI() {
  const labels = {idle:['play','투어 재생'], running:['pause','일시정지'], paused:['play','이어서 보기'], finished:['replay','투어 다시 보기']};
  const [glyph,label] = labels[clock.status];
  tourButton.innerHTML = '<i>' + icon(glyph) + '</i><span>' + label + '</span>';
  tourButton.setAttribute('aria-label', label);
  byId('app').dataset.tour = clock.status;
  frameFilm();
}
function takeControl() {
  interacted = true;
  resumeWhenVisible = false;
  if (clock.status === 'idle' && byId('app').dataset.tour !== 'opening') return;
  clearTimeout(clock.timer);
  clock.status = 'idle';
  clock.saved = null;
  tourUI();
}
function tick() {
  if (clock.status !== 'running') return;
  const time = clock.elapsed + performance.now() - clock.since;
  let cue;
  while (clock.next < cues.length && cues[clock.next][0] <= time) {
    cue = cues[clock.next++][1];
    update(cue);
  }
  if (cue) {
    const target = cue.mode ? tabs.querySelector('[aria-pressed=true]') : panels.querySelector('[data-op-step][aria-pressed=true]');
    if (target) {
      target.classList.add('tour-cue');
      setTimeout(() => target.classList.remove('tour-cue'), 760);
    }
  }
  if (time >= duration) {
    clock.status = 'finished';
    if (clock.saved) update(clock.saved);
    clock.saved = null;
    tourUI();
    return;
  }
  const nextTime = cues[clock.next]?.[0] ?? duration;
  clock.timer = setTimeout(tick, Math.max(0, Math.ceil(nextTime - time)));
}
function startTour() {
  if (clock.status === 'running') return;
  if (clock.status !== 'paused') {
    const saved = {...state};
    clock = {status:'idle', elapsed:0, since:0, next:0, timer:0, saved};
    update(initial);
  }
  clock.since = performance.now();
  clock.status = 'running';
  tourUI();
  tick();
}
function pauseTour() {
  if (clock.status !== 'running') return;
  clearTimeout(clock.timer);
  clock.elapsed += performance.now() - clock.since;
  clock.status = 'paused';
  tourUI();
}

function detailRows(entries) {
  const list = document.createElement('dl');
  list.className = 'sheet-rows';
  for (const [label,value] of entries) {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    row.append(term, detail);
    list.append(row);
  }
  return list;
}
function showSheet(title,children) {
  const heading = document.createElement('div');
  heading.className = 'sheet-head';
  const label = document.createElement('h2');
  label.id = 'sheet-title';
  label.textContent = title;
  const close = document.createElement('button');
  close.className = 'sheet-close';
  close.dataset.command = 'close';
  close.setAttribute('aria-label','닫기');
  close.innerHTML = icon('close');
  heading.append(label, close);
  byId('sheet-content').replaceChildren(heading, ...children);
  if (!sheet.open) sheet.showModal();
  (sheet.querySelector('input') || close).focus();
}
function openDirectory() {
  const search = document.createElement('label');
  search.className = 'directory-search';
  search.innerHTML = icon('search') + '<input type="search" aria-label="프로젝트 이름 또는 그룹 검색" placeholder="프로젝트 이름 또는 그룹 검색">';
  const list = document.createElement('div');
  const input = search.querySelector('input');
  function showProjects() {
    const query = input.value.trim().toLowerCase();
    const items = projects.filter(p => (p.name + ' ' + p.group).toLowerCase().includes(query));
    if (!query) items.unshift({id:0, name:'전체 프로젝트', group:'majitap', runs:workspace.runs});
    list.replaceChildren();
    for (const p of items) {
      const button = document.createElement('button');
      button.className = 'project-entry';
      button.dataset.projectId = p.id;
      button.setAttribute('aria-pressed', String(p.id === (state.selected || 0)));
      const name = document.createElement('b');
      name.textContent = p.name;
      const group = document.createElement('span');
      group.textContent = p.group;
      const activity = document.createElement('small');
      activity.textContent = '실행 ' + p.runs + '회';
      button.append(name,group,activity);
      list.append(button);
    }
    if (!items.length) {
      const empty = document.createElement('p');
      empty.className = 'sheet-text';
      empty.setAttribute('role','status');
      empty.textContent = '검색 결과가 없습니다.';
      list.append(empty);
    }
  }
  input.addEventListener('input', showProjects);
  showProjects();
  showSheet('프로젝트 선택', [search,list]);
}
function openSheet(key) {
  takeControl();
  if (key === 'directory') return openDirectory();
  if (key === 'source') {
    const text = document.createElement('p');
    text.className = 'sheet-text';
    text.textContent = 'majitap의 기존 GitLab 대시보드와 같은 예시 운영 기록을 사용합니다.';
    showSheet('데이터 기준', [text,detailRows([
      ['기준 시각','2026. 11. 30. 18:30 KST'],
      ['집계 기간','11월 24일 – 11월 30일'],
      ['성공률','성공 ÷ (성공 + 실패)'],
      ['배포','대상 환경이 있는 성공 실행'],
      ['범위',projects.length + '개 프로젝트']
    ])]);
    return;
  }
  showSheet('조작 안내', [detailRows([
    ['프로젝트 선택','회로도에서 모듈을 누르거나 상단 프로젝트 메뉴에서 검색'],
    ['실행 기록','오른쪽 목록에서 항목을 눌러 작업 단계와 상세 기록 확인'],
    ['1 – 5','운영 화면 전환'],
    ['Ctrl / ⌘ + K','프로젝트 검색'],
    ['회전 모드','드래그로 회전 · 휠로 확대'],
    ['Esc','안내 및 상세 창 닫기']
  ])]);
}
const app = byId('app');
function syncFullscreen() {
  const expanded = !!document.fullscreenElement || app.classList.contains('expanded');
  const button = document.querySelector('[data-command=expand]');
  button.title = expanded ? '전체 화면 종료' : '전체 화면';
  button.setAttribute('aria-label', button.title);
}
function syncRenderer() {
  const mapOnly = host.dataset.fallback === 'true';
  for (const button of document.querySelectorAll('[data-view]')) {
    button.disabled = mapOnly && button.dataset.view !== '2d';
    button.setAttribute('aria-pressed', String(button.dataset.view === (mapOnly ? '2d' : state.view)));
    if (button.disabled) button.title = '이 기기에서는 2D 회로도를 사용할 수 있습니다';
    else button.removeAttribute('title');
  }
}
new MutationObserver(syncRenderer).observe(host, {attributes:true, attributeFilter:['data-fallback','data-renderer']});
async function toggleFullscreen() {
  takeControl();
  if (document.fullscreenElement) await document.exitFullscreen();
  else if (app.classList.contains('expanded')) app.classList.remove('expanded');
  else {
    try { await app.requestFullscreen(); }
    catch { app.classList.add('expanded'); }
  }
  syncFullscreen();
}
document.addEventListener('fullscreenchange', syncFullscreen);
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const {command,mode,modeShortcut,view,projectId} = button.dataset;
  if (mode || modeShortcut) changeMode(mode || modeShortcut);
  else if (projectId !== undefined) {
    sheet.close();
    actions.selectProject(Number(projectId) || null);
  } else if (view) {
    takeControl();
    update({view});
  } else if (command === 'tour') {
    interacted = true;
    resumeWhenVisible = false;
    if (clock.status === 'running') pauseTour();
    else startTour();
  } else if (command === 'explore') {
    takeControl();
    tabs.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  } else if (command === 'home') changeMode('overview', true, null);
  else if (command === 'expand') toggleFullscreen();
  else if (command === 'close') sheet.close();
  else if (['directory','source','help'].includes(command)) openSheet(command);
});
host.addEventListener('pointerdown', takeControl, {passive:true});
host.addEventListener('wheel', takeControl, {passive:true});
panels.addEventListener('input', takeControl);
panels.addEventListener('click', event => {
  if (event.target.closest('[data-op-query],[data-op-page]')) takeControl();
});
sheet.addEventListener('click', event => {
  if (event.target === sheet) {
    const box = sheet.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) sheet.close();
  }
});
document.addEventListener('keydown', event => {
  if (sheet.open) return;
  if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    openSheet('directory');
    return;
  }
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input,textarea,select,[contenteditable=true]')) return;
  if (/^[1-5]$/.test(event.key)) changeMode(modes[Number(event.key) - 1].id);
  if (event.key === 'Escape' && app.classList.contains('expanded')) {
    app.classList.remove('expanded');
    syncFullscreen();
  }
  const tab = event.target.closest('#mode-tabs [data-mode]');
  if (!tab) return;
  const i = modes.findIndex(m => m.id === tab.dataset.mode);
  const target = {ArrowRight:(i + 1) % modes.length, ArrowLeft:(i + modes.length - 1) % modes.length, Home:0, End:modes.length - 1}[event.key];
  if (target !== undefined) {
    event.preventDefault();
    changeMode(modes[target].id);
    tabs.children[target].focus();
  }
});
window.addEventListener('hashchange', () => changeMode(modeFromAddress() || 'overview', false));
document.addEventListener('visibilitychange', () => {
  if (document.hidden && clock.status === 'running') {
    resumeWhenVisible = true;
    pauseTour();
  } else if (!document.hidden && resumeWhenVisible) {
    resumeWhenVisible = false;
    startTour();
  }
});
reduced.addEventListener('change', () => {
  if (reduced.matches && clock.status === 'running') pauseTour();
});

tourUI();
update({mode:modeFromAddress() || 'overview'});
if (!reduced.matches && !document.hidden && !modeFromAddress()) {
  app.dataset.tour = 'opening';
  frameFilm();
}
async function mountWorkspace() {
  const options = {projects, onProjectSelect:actions.selectProject};
  try {
    const {createWorkspaceScene} = await import('./scene.js');
    scene = await createWorkspaceScene(host, options);
  } catch {
    const {createWorkspaceMap} = await import('./scene-map.js');
    host.replaceChildren();
    scene = await createWorkspaceMap(host, options);
    host.dataset.renderer = 'map';
    host.dataset.fallback = 'true';
  }
  scene.setMode(state.mode);
  scene.selectProject(state.selected);
  scene.setView(state.view);
  scene.setActivity(state.activity);
  syncRenderer();
  byId('scene-loading').hidden = true;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!reduced.matches && !document.hidden && !interacted && !modeFromAddress()) startTour();
    else if (app.dataset.tour === 'opening') tourUI();
  }));
}
mountWorkspace().catch(() => {
  takeControl();
  byId('scene-loading').textContent = '회로도를 열 수 없습니다. 프로젝트 메뉴와 오른쪽 목록에서 기록을 확인할 수 있습니다.';
});
