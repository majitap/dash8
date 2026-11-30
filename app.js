import {fields, modes} from './data.js';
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
const initial = {mode: 'overview', selected: null, view: '3d', irrigating: false, dispatched: false, delivered: false, contracted: false};
const state = {...initial, fields};
let scene;
let toastTimer;

for (const slot of document.querySelectorAll('[data-icon]')) slot.innerHTML = icon(slot.dataset.icon);
for (const mode of modes) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.mode = mode.id;
  button.innerHTML = icon(mode.icon) + '<span>' + mode.label + '</span>';
  tabs.append(button);
  byId('tour-stops').append(document.createElement('i'));
}

function notify(message) {
  const toast = byId('toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('visible');
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2500);
}

function update(changes = {}) {
  const before = {...state};
  Object.assign(state, changes);
  byId('app').dataset.mode = state.mode;
  frameFilm();
  if (state.mode === 'crop' && !state.selected) state.selected = 4;
  if (state.mode !== before.mode) scene?.setMode(state.mode);
  if (state.selected !== before.selected) scene?.selectField(state.selected ?? 4);
  if (state.view !== before.view) scene?.setView(state.view);
  if (state.irrigating !== before.irrigating) scene?.setIrrigating(state.irrigating);
  if (state.dispatched !== before.dispatched || state.delivered !== before.delivered) scene?.setShipment?.(state.delivered ? 'delivered' : state.dispatched ? 'transit' : 'ready');
  if (state.contracted !== before.contracted) scene?.setContracted?.(state.contracted);
  tabs.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode)));
  syncRenderer();
  document.querySelectorAll('.utility-rail button').forEach(button => button.classList.toggle('active', button.dataset.modeShortcut === state.mode || (state.mode === 'overview' && button.dataset.command === 'home')));
  byId('tour-stops').querySelectorAll('i').forEach((stop,index) => stop.classList.toggle('current', modes[index].id === state.mode));
  renderPanels(panels, state, actions);
  if (state.mode !== before.mode) panels.scrollTop = 0;
}

function changeMode(mode, fieldId, writeAddress = true) {
  if (!modes.some(option => option.id === mode)) return;
  takeControl();
  update({mode, selected: fieldId ?? (mode === 'overview' ? null : state.selected)});
  if (writeAddress && location.hash.slice(1) !== mode) history.replaceState(null, '', '#' + mode);
}
const actions = {
  setMode: changeMode,
  selectField(id) {
    if (!fields.some(f => f.id === id)) return;
    takeControl();
    update({selected: id});
  },
  irrigate() {
    if (state.selected !== 4 || state.irrigating) return;
    takeControl();
    update({irrigating: true});
    notify('Pivot 1 started on Field 04.');
  },
  dispatch() {
    if (state.dispatched) return;
    takeControl();
    update({dispatched: true});
    notify('TRK-03 dispatched from Field 09.');
  },
  deliver() {
    if (!state.dispatched || state.delivered) return;
    takeControl();
    update({delivered: true});
    notify('32 t received at Silo C.');
  },
  contract() {
    if (state.contracted) return;
    takeControl();
    update({contracted: true});
    notify('Forward contract confirmed.');
  }
};

// Tour timings follow the supplied film. Restore the visitor's own farm after playback.
const cues = [
  [1850,{mode:'yield'}],
  [4650,{mode:'crop', selected:4}],
  [6650,{irrigating:true}],
  [8300,{mode:'logistics'}],
  [8870,{dispatched:true}],
  [10000,{delivered:true}],
  [10450,{mode:'contracts'}],
  [11500,{contracted:true}],
  [12700,{mode:'overview', selected:null}]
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
  const framing = {overview:[1,0], yield:[1.29,.66], crop:[1.68,-.90], logistics:[1.20,-.64], contracts:[1.46,-.91]};
  const [magnification,bias] = framing[state.mode];
  stage.style.setProperty('--film-scale', base * magnification);
  stage.style.setProperty('--film-shift', ((magnification - 1) * 379 * base * bias) + 'px');
  stage.style.setProperty('--film-height', (535 * base) + 'px');
  stage.style.setProperty('--frame-height', (535 * base * magnification) + 'px');
}
window.addEventListener('resize', frameFilm);
function tourUI() {
  const labels = {idle:['play','Play tour'], running:['pause','Pause tour'], paused:['play','Resume tour'], finished:['replay','Replay tour']};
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
    const target = cue.mode ? tabs.querySelector('[aria-pressed=true]') : panels.querySelector('.ap-context .ap-done,.ap-context .ap-action');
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

const rows = entries => '<dl class="sheet-rows">' + entries.map(([name,value]) => '<div><dt>' + name + '</dt><dd>' + value + '</dd></div>').join('') + '</dl>';
function openSheet(key) {
  takeControl();
  let title, content;
  if (key === 'weather') {
    title = 'Weather snapshot';
    content = '<p class="sheet-text">Santa Aurora Farm · Sorriso, Mato Grosso</p>' + rows([['Temperature','31 °C'],['Rainfall','0.4 mm'],['Season','26/27 · Soy']]) + '<p class="sheet-text">Conditions shown in the farm simulation.</p>';
  } else if (key === 'help') {
    title = 'Workspace controls';
    content = rows([['1 – 5','Switch operation view'],['Tap a field','Inspect its data'],['Orbit','Rotate the farm'],['2D map','Inspect fields from above'],['Esc','Close this panel']]);
  } else if (key === 'info') {
    title = 'About this workspace';
    content = '<p class="sheet-text">Explore Santa Aurora Farm in Sorriso, Brazil. Field readings, shipments and contracts are simulated for this session.</p>' + rows([['Farm manager','Rafael M.'],['Design reference','FELVRA · Arvora concept']]) + '<button class="sheet-link" data-command="help">Workspace controls</button><button class="sheet-link" data-command="reset">Reset simulation</button>';
  } else {
    title = 'Santa Aurora Farm';
    content = '<p class="sheet-text">Sorriso, MT · 9 soybean fields · 1,240 ha</p>' + fields.map(f => '<button class="field-entry" data-directory-field="' + f.id + '"><b>' + f.name + '</b><span>' + f.area + ' ha</span><small>' + f.yield.toFixed(1) + ' t/ha</small></button>').join('');
  }
  byId('sheet-content').innerHTML = '<div class="sheet-head"><h2 id="sheet-title">' + title + '</h2><button class="sheet-close" aria-label="Close" data-command="close">' + icon('close') + '</button></div>' + content;
  if (!sheet.open) sheet.showModal();
  sheet.querySelector('.sheet-close').focus();
}
const app = byId('app');
function syncFullscreen() {
  const expanded = !!document.fullscreenElement || app.classList.contains('expanded');
  const button = document.querySelector('[data-command=expand]');
  button.title = expanded ? 'Exit expanded workspace' : 'Expand workspace';
  button.setAttribute('aria-label', button.title);
}
function syncRenderer() {
  const mapOnly = host.dataset.fallback === 'true';
  for (const button of document.querySelectorAll('[data-view]')) {
    button.disabled = mapOnly && button.dataset.view !== '2d';
    button.setAttribute('aria-pressed', String(button.dataset.view === (mapOnly ? '2d' : state.view)));
    if (button.disabled) button.title = '3D rendering is unavailable on this device';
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
  const {command,mode,modeShortcut,view,directoryField} = button.dataset;
  if (mode || modeShortcut) changeMode(mode || modeShortcut);
  else if (directoryField) {
    sheet.close();
    changeMode('crop', Number(directoryField));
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
  } else if (command === 'home') changeMode('overview');
  else if (command === 'expand') toggleFullscreen();
  else if (command === 'close') sheet.close();
  else if (command === 'reset') {
    sheet.close();
    takeControl();
    update(initial);
    history.replaceState(null, '', location.pathname + location.search);
    notify('Farm simulation reset.');
  } else if (['farm','fields','info','weather','help'].includes(command)) openSheet(command);
});
host.addEventListener('pointerdown', takeControl, {passive:true});
host.addEventListener('wheel', takeControl, {passive:true});
sheet.addEventListener('click', event => {
  if (event.target === sheet) {
    const box = sheet.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) sheet.close();
  }
});
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || sheet.open) return;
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
window.addEventListener('hashchange', () => changeMode(modeFromAddress() || 'overview', null, false));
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
async function mountFarm() {
  const options = {fields, reducedMotion:reduced.matches, onFieldSelect:actions.selectField};
  try {
    const {createFarmScene} = await import('./scene.js');
    scene = await createFarmScene(host, options);
  } catch {
    const {createFarmMap} = await import('./scene-map.js');
    host.replaceChildren();
    scene = await createFarmMap(host, options);
    host.dataset.renderer = 'map';
    host.dataset.fallback = 'true';
  }
  scene.setMode(state.mode);
  scene.selectField(state.selected ?? 4);
  scene.setView(state.view);
  scene.setIrrigating(state.irrigating);
  scene.setShipment?.(state.delivered ? 'delivered' : state.dispatched ? 'transit' : 'ready');
  scene.setContracted?.(state.contracted);
  syncRenderer();
  byId('scene-loading').hidden = true;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!reduced.matches && !document.hidden && !interacted && !modeFromAddress()) startTour();
    else if (app.dataset.tour === 'opening') tourUI();
  }));
}
mountFarm().catch(() => {
  takeControl();
  byId('scene-loading').textContent = 'Farm view unavailable. Use the field directory to inspect each plot.';
});
