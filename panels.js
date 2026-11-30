const icons = {
  check:'<path d="m4 8 2.5 2.5L12 5"/>',
  trend:'<path d="m2 11 4-4 3 2 5-6m-4 0h4v4"/>',
  droplet:'<path d="M8 2c1.4 2.5 4.2 5 4.2 7.6A4.2 4.2 0 0 1 3.8 9.6C3.8 7 6.6 4.5 8 2Z"/>',
  truck:'<path d="M1.5 3.7h8.2v6.8H1.5zM9.7 6h2.4l2.3 2.5v2h-1.2m-3.5 0h.5"/><circle cx="4.3" cy="11.3" r="1.5"/><circle cx="11.8" cy="11.3" r="1.5"/>',
  arrow:'<path d="M3 8h9m-3.5-3.5L12 8l-3.5 3.5"/>',
  target:'<path d="M2 6V3h3m6 0h3v3m0 4v3h-3m-6 0H2v-3"/><circle cx="8" cy="8" r="2.2"/>',
  alert:'<path d="m8 2 6 10.7H2L8 2Z"/><path d="M8 6v3m0 1.5v.1"/>',
  contract:'<path d="M3.5 2h6l3 3v9h-9zM9.5 2v3h3M6 8h4m-4 2.5h3"/>',
  clock:'<circle cx="8" cy="8" r="5.5"/><path d="M8 4.7v3.5l2.5 1.4"/>',
  sprout:'<path d="M8 13V8c0-3 2.6-5.1 6-5.1 0 3.3-2 5.3-5.6 5.3m-.5 1C5 9.3 2.4 7.6 2.1 4.8c3.3 0 5.4 1.7 5.8 4.4Z"/>'
};
const icon = (name,size=15)=>`<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||''}</svg>`;
const escape = text=>String(text??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const number = value=>Number(value).toLocaleString('en-US');
const fieldName = id=>'Field '+String(id).padStart(2,'0');
const limit = (value,min,max)=>Math.min(max,Math.max(min,value));
const previousMode = new WeakMap();
const trendData=[2,4,3,6,5,8,7,9,8,11,14,12,15,14,17,19,18,21];

function badge(text,tone='mint',symbol='') {
  return `<span class="ap-badge ap-${tone}">${symbol?icon(symbol,11):'<i></i>'}${escape(text)}</span>`;
}
function sparkline(values,description='') {
  const min=Math.min(...values), range=Math.max(...values)-min||1;
  const points=values.map((v,i)=>`${(i*100/(values.length-1)).toFixed(1)},${(18-(v-min)*15/range).toFixed(1)}`).join(' ');
  return `<svg class="ap-spark" viewBox="0 0 100 21" preserveAspectRatio="none" ${description?`role="img" aria-label="${escape(description)}"`:'aria-hidden="true"'}><polyline points="${points}" vector-effect="non-scaling-stroke" /></svg>`;
}
const track = value=>`<span class="ap-meter" aria-hidden="true"><i style="--ap-fill:${limit(Number(value),0,100)}%"></i></span>`;
function metric(label,value,unit='',detail='') {
  return `<div class="ap-metric"><dt>${label}</dt><dd>${value}${unit?`<small>${unit}</small>`:''}</dd><dd class="ap-annotation">${detail}</dd></div>`;
}
function season(state) {
  const capacity=3600, stored=2380+(state.delivered?32:0), sold=state.contracted?44:28;
  const projection=state.contracted?'1.92':'1.83';
  return `<section class="ap-card ap-season" aria-label="Season performance"><header class="ap-heading"><h2>Season 26/27</h2>${badge('On track','mint','check')}</header>
    <dl class="ap-metrics">
      ${metric('Projected revenue','$'+projection+'M','',`<span class="ap-change">${icon('trend',10)} +4.8%</span>`)}
      ${metric('Stored in silos',number(stored),'t',track(stored/capacity*100))}
      ${metric('Avg. yield',state.irrigating?'3.66':'3.62','t/ha',sparkline(trendData,'Projected yield trend across the season'))}
      ${metric('Sold forward',sold,'%',track(sold))}
    </dl></section>`;
}

function fieldData(field,state) {
  const isIrrigating=Boolean(state.irrigating&&Number(field.id)===4);
  const health=Number(field.health);
  const ndvi=Number.isFinite(health)?(health>1?health/100:health):.79;
  const moisture=Number(field.moisture);
  return {
    irrigating:isIrrigating,
    moisture:Math.round((Number.isFinite(moisture)?moisture:24)+(isIrrigating?4:0)),
    ndvi:limit(ndvi+(isIrrigating?.08:0),0,1),
    stress:Number(field.id)===4?(isIrrigating?7:14):Math.max(1,Math.round((.89-ndvi)*45))
  };
}
function action(label,name,symbol,variant='') {
  return `<button type="button" class="ap-action ${variant}" data-ap-action="${name}">${icon(symbol,14)}<span>${escape(label)}</span></button>`;
}
function overview(field,state) {
  if(!field)return '';
  const data=fieldData(field,state);
  const stress=Number(field.id)===4&&!data.irrigating;
  return `<section class="ap-card ap-field-brief"><header class="ap-heading"><h2>${fieldName(field.id)} <span>· Soy</span></h2>${badge(data.irrigating?'Irrigating':stress?'Water stress':'Healthy',stress?'amber':'mint',stress?'droplet':'')}</header>
    <dl class="ap-mini"><div><dt>Area</dt><dd>${number(field.area)} <small>ha</small></dd></div><div><dt>Soil moisture</dt><dd>${data.moisture}<small>%</small></dd></div><div><dt>Est. yield</dt><dd>${Number(field.yield).toFixed(1)} <small>t/ha</small></dd></div></dl>
    ${action('Inspect crop health','crop','target','ap-quiet')}</section>`;
}
function yieldCard(state) {
  const rows=[...state.fields].sort((a,b)=>b.yield-a.yield||a.id-b.id);
  const max=Math.max(1,...rows.map(f=>f.yield));
  const average=state.irrigating?3.66:3.62;
  const lowest=rows.at(-1);
  const deficit=lowest?Math.max(0,Math.round((average-lowest.yield)/average*100)):0;
  return `<section class="ap-card ap-yield"><header class="ap-heading"><h2>Yield by field</h2><span class="ap-unit">t/ha</span></header><div class="ap-yield-rows">
    ${rows.map(field=>`<button type="button" class="ap-yield-row ${field.id===lowest.id?'ap-low':''}" data-ap-field="${Number(field.id)}" aria-pressed="${Number(field.id)===Number(state.selected)}" aria-label="Select ${fieldName(field.id)}, ${Number(field.yield).toFixed(1)} tonnes per hectare"><span>${fieldName(field.id)}</span>${track(field.yield/max*100)}<strong>${Number(field.yield).toFixed(1)}</strong></button>`).join('')}</div>
    ${deficit?`<p class="ap-footnote">${icon('alert',13)} ${fieldName(lowest.id)} is ${deficit}% below the farm average.</p>`:''}</section>`;
}
function healthCard(field,state) {
  if(!field)return '';
  const status=fieldData(field,state), hasPivot=Number(field.id)===4;
  const name=fieldName(field.id);
  const cta=status.irrigating?`<div class="ap-done" role="status">${icon('check',15)} Pivot 1 irrigating</div>`:
    hasPivot?action('Start irrigation','irrigate','droplet'):action('Inspect pivot on Field 04','locate','target','ap-quiet');
  return `<section class="ap-card ap-health"><header class="ap-heading"><h2>${name} <span>· Soy</span></h2>${badge(status.irrigating?'Irrigating':hasPivot?'Water stress':'Healthy',!hasPivot||status.irrigating?'mint':'amber','droplet')}</header>
    <div class="ap-scan"><canvas width="112" height="31" role="img" aria-label="Vegetation index map of ${name}; yellow areas show lower canopy health."></canvas><div class="ap-scan-rules"></div><div class="ap-scan-line"></div><span class="ap-scan-id">NDVI / F${String(field.id).padStart(2,'0')}</span></div>
    <dl class="ap-mini"><div><dt>Soil moisture</dt><dd>${status.moisture}<small>%</small></dd></div><div><dt>Stressed area</dt><dd>${status.stress}<small>%</small></dd></div><div><dt>NDVI</dt><dd>${status.ndvi.toFixed(2)}</dd></div></dl>${cta}
    </section>`;
}
// A stable field-specific multispectral mosaic. Irrigation reduces the low-NDVI patch.
function drawScan(canvas,id,irrigating) {
  if(!canvas)return;
  const ctx=canvas.getContext('2d'); if(!ctx)return;
  const {width:w,height:h}=canvas;
  const image=ctx.createImageData(w,h);
  let seed=Number(id)*16807+1337;
  const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const center=.35+Number(id)%5*.072;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w, v=y/h;
    const cx=u-center+.045*Math.sin(v*11+id),cy=v-.51;
    const patch=Math.exp(-(cx*cx/.024+cy*cy/.078));
    const planting=Math.sin(v*107+u*8)*.075;
    const severity=Number(id)===4?(irrigating?.68:1):.38;
    const healthGap=limit((patch*severity+planting+noise()*.18-.10)*1.23,0,1);
    const texture=noise()*9;
    const pix=(y*w+x)*4;
    image.data[pix]=18+180*healthGap+texture;
    image.data[pix+1]=67+117*healthGap+texture;
    image.data[pix+2]=40+21*healthGap+texture;
    image.data[pix+3]=255;
  }
  ctx.putImageData(image,0,0);
}
function logistics(state,canDeliver) {
  const delivered=Boolean(state.delivered), onRoad=Boolean(state.dispatched&&!delivered);
  const progress=delivered?100:onRoad?77:7;
  const cta=delivered?`<div class="ap-done" role="status">${icon('check',15)} 32 t received at Silo C</div>`:
    onRoad?(canDeliver?action('Confirm delivery','deliver','check','ap-quiet'):`<div class="ap-done" role="status">${icon('truck',15)} En route to Silo C</div>`):action('Dispatch TRK-03','dispatch','truck');
  return `<section class="ap-card ap-logistics"><header class="ap-heading"><h2>Logistics</h2>${badge(onRoad?'3 trucks active':'2 trucks active')}</header>
    <div class="ap-freight"><span class="ap-truck-icon">${icon('truck',21)}</span><span><strong>TRK-03 <i>·</i> 32 t soy</strong><small>${delivered?'Unloaded at Silo C':onRoad?'In transit to Silo C':'Ready at Field 09'}</small></span><span class="ap-eta"><strong>${delivered?'Done':onRoad?'1 min':'4 min'}</strong><small>${delivered?'Delivery':'ETA'}</small></span></div>
    <div class="ap-route"><span class="ap-route-path"><i style="--ap-fill:${progress}%"></i></span><span>Field 09</span><span>Silo C</span></div>
    <dl class="ap-fleet"><div><dt>TRK-01 · 30 t</dt><dd>Loading · Field 02</dd></div><div><dt>TRK-02 · 31 t</dt><dd>En route · 11 min</dd></div></dl>${cta}</section>`;
}
function contracts(state) {
  const confirmed=state.contracted;
  return `<section class="ap-card ap-contract"><header class="ap-heading"><h2>Sales contract</h2>${badge(confirmed?'Confirmed':'In review',confirmed?'mint':'muted','contract')}</header>
    <div class="ap-ticket"><header><div><small>SOYBEAN FORWARD</small><h3>Soy · Season 26/27</h3></div>${icon('contract',19)}</header>
      <dl><div><dt>Volume</dt><dd>12,000 bags · 720 t</dd></div><div><dt>Price</dt><dd>$28.40 / bag</dd></div><div><dt>Buyer</dt><dd>Agro Norte Trading</dd></div></dl>
      <div class="ap-ticket-total"><span>Total</span><strong>$340,800</strong></div></div>
    <div class="ap-quotes"><div><span>Cash price</span>${sparkline([8,9,8,11,13,10,9,12,14,12,13,12,15,16],'Cash price trend')}</div><div><span>Forward price</span>${sparkline([5,6,7,6,6,8,7,9,12,13,12,10,11,12],'Forward price trend')}</div></div>
    ${confirmed?`<div class="ap-done" role="status">${icon('check',15)} Contract confirmed</div>`:action('Confirm contract','contract','check')}</section>`;
}
export function renderPanels(host,state,actions) {
  if(!host)return;
  const selected=state.fields.find(f=>Number(f.id)===Number(state.selected));
  const field=selected||state.fields.find(f=>Number(f.id)===4)||state.fields[0];
  const mode=state.mode;
  const previous=previousMode.get(host);
  const last=document.activeElement;
  const focused=host.contains(last)?(last.dataset.apAction?`[data-ap-action="${last.dataset.apAction}"]`:last.dataset.apField?`[data-ap-field="${last.dataset.apField}"]`:''):'';
  let card;
  switch(mode){
    case 'yield':card=yieldCard(state);break;
    case 'crop':case 'crop-health':case 'health':card=healthCard(field,state);break;
    case 'logistics':card=logistics(state,typeof actions.deliver==='function');break;
    case 'contracts':card=contracts(state);break;
    default:card=overview(selected,state);
  }
  host.innerHTML=`<div class="ap-stack">${season(state)}${card?`<div class="ap-context ${previous&&previous!==mode?'ap-enter':''}">${card}</div>`:''}</div>`;
  previousMode.set(host,mode);
  if(field)drawScan(host.querySelector('.ap-scan canvas'),field.id,Boolean(state.irrigating&&Number(field.id)===4));
  if(focused){
    const next=host.querySelector(focused)||host.querySelector('.ap-context .ap-action,.ap-context .ap-done');
    if(next){if(!next.matches('button'))next.tabIndex=-1;next.focus({preventScroll:true});}
  }
  host.onclick=e=>{
    const button=e.target.closest('button');
    if(!button||!host.contains(button))return;
    if(button.hasAttribute('data-ap-field')){actions.selectField(Number(button.dataset.apField));return;}
    const key=button.dataset.apAction;
    if(key==='locate')actions.selectField(4);
    else if(key==='crop')actions.setMode('crop');
    else if(['irrigate','dispatch','deliver','contract'].includes(key))actions[key]?.();
  };
}
