const shapes={
  home:'<path d="m3 10 9-7 9 7v10H6V10m4 10v-6h5v6"/>',
  overview:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  pipeline:'<rect x="2" y="4" width="7" height="6" rx="2"/><rect x="15" y="14" width="7" height="6" rx="2"/><path d="M9 7h4a3 3 0 0 1 3 3v4M6 10v4a3 3 0 0 0 3 3h6"/>',
  runner:'<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>',
  deploy:'<path d="m4 15 7.9-11a1.4 1.4 0 0 1 2.2 0L21 15l-8-2-9 2Z"/><path d="M7 20h12m-6-7v4"/>',
  merge:'<circle cx="6" cy="4" r="2"/><circle cx="6" cy="20" r="2"/><circle cx="18" cy="6" r="2"/><path d="M6 6v12m12-10v2a5 5 0 0 1-5 5h-2c-3 0-5-2-5-5"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4m9-4v4M3 10h18"/>',
  snapshot:'<ellipse cx="12" cy="5.5" rx="8" ry="3.2"/><path d="M4 5.5V12c0 4.2 16 4.2 16 0V5.5M4 12v6c0 4.3 16 4.3 16 0v-6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M9.6 8.9a2.5 2.5 0 1 1 4.1 2.4c-1 .7-1.7 1.2-1.7 2.6m0 2.9v.2"/>',
  folder:'<path d="M3 7V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z"/>',
  search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  down:'<path d="m6 9 6 6 6-6"/>',close:'<path d="m5 5 14 14M19 5 5 19"/>',
  layers:'<path d="m3 8 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5m-18 5 9 5 9-5"/>',
  controls:'<path d="M4 6h6m4 0h6M4 12h12m4 0h1M4 18h2m4 0h10"/><circle cx="12" cy="6" r="2"/><circle cx="18" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  cube:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 10v10m-9-15 9 5 9-5"/>',
  orbit:'<ellipse cx="12" cy="12" rx="11" ry="5" transform="rotate(-27 12 12)"/><circle cx="12" cy="12" r="3"/>',
  map:'<path d="m2 5 7-2 6 3 7-2v15l-7 2-6-3-7 2V5Zm7-2v15m6-12v15"/>',
  play:'<path d="m8 5 11 7-11 7Z" fill="currentColor" stroke="none"/>',pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  replay:'<path d="M3 10a9 9 0 1 1 1 8M3 4v6h6"/>',arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  pin:'<path d="M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 1 1 14 0Z"/><circle cx="12" cy="9" r="2.4"/>'
};
export function icon(name){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(shapes[name]||'')+'</svg>';}
