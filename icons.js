const shapes={
  home:'<path d="m3 10 9-7 9 7v10H6V10m4 10v-6h5v6"/>',
  overview:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  yield:'<path d="M4 19V9m6 10V5m6 14v-7m5 7H2"/>',
  crop:'<path d="M20.5 3.5C12 4 5 6 5 12.5a6 6 0 0 0 6 6C17.2 18.5 20 11.5 20.5 3.5Z"/><path d="M3 21 15 10"/>',
  truck:'<path d="M2 6h12v11H7m7-8h4l4 4v4h-3M2 11v6h1"/><circle cx="5" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  file:'<path d="M5 3h9l5 5v13H5Z"/><path d="M14 3v6h5M8 13h8m-8 4h5"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4m9-4v4M3 10h18"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/>',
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
