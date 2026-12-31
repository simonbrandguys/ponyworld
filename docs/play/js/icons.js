// Spelets egna ikoner. Alla är ritade i samma stil: mjuka linjer med rundade ändar i textens färg, och en varm accentfärg där det hjälper.
// Varje ikon är en liten teckning på en yta om 24 × 24.
const A = 'var(--gold,#e0a92b)', G = 'var(--green,#5b8a3a)';
const P = {
  horse: '<path fill="currentColor" stroke="none" d="M15.2 2.4l1.1 2.9c2.5 1.3 4 3.7 4.2 6.7l.4 7.2c.1 1.100-.800 2-1.900 2h-7.200c-.700 0-1.100-.500-1-1.200l.700-3.200-3.300 2.700c-.700.600-1.700.600-2.300.100l-1.700-1.400c-.700-.600-.800-1.600-.200-2.300l4.900-6.200c.3-2.700 1.600-4.900 3.700-6.200l.9-3.100c.2-.7 1.200-.700 1.700 0z"/><circle cx="14.2" cy="9.6" r="1" fill="#fff" stroke="none"/>',
  rider: '<path d="M6.5 10a5.500 5.500 0 0 1 11 0"/><path d="M5 10h14.500"/><circle cx="12" cy="11.200" r="3.300" fill="currentColor" fill-opacity=".14"/><path d="M5 21c.600-3.600 3.300-5.500 7-5.500s6.400 1.900 7 5.500"/>',
  stable: '<path d="M3 11.500L12 4l9 7.500"/><path d="M5 10v10h14V10"/><path d="M9.500 20v-6h5v6"/><path d="M9.500 14l5 6M14.500 14l-5 6" stroke-width="1.400"/>',
  friends: '<circle cx="8.500" cy="8.500" r="3"/><circle cx="16.500" cy="9.500" r="2.500"/><path d="M2.500 19.500c.500-3.300 2.800-5 6-5s5.500 1.700 6 5"/><path d="M16 15c2.900 0 4.900 1.500 5.500 4.500"/>',
  book: '<path d="M12 6.500C10 5 7 4.500 3.500 5v13c3.500-.500 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500z"/><path d="M12 6.500v13"/>',
  quests: '<path d="M6 21V3.500"/><path d="M6 4.500h12l-3 4 3 4H6" fill="' + A + '" fill-opacity=".9"/>',
  more: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  map: '<path d="M3 6.500l6-2.500 6 2.500 6-2.500v13.500l-6 2.500-6-2.500-6 2.500z"/><path d="M9 4v13.500M15 6.500V20"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16" stroke-width="2.400"/>',
  full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.400"/>',
  pat: '<path d="M8 12.500V6.500a1.500 1.500 0 0 1 3 0V11M11 11V4.800a1.500 1.500 0 0 1 3 0V11M14 11V6.300a1.500 1.500 0 0 1 3 0v6.200"/><path d="M17 11.500a1.500 1.500 0 0 1 3 0V15a6.500 6.500 0 0 1-6.500 6.500h-1.300a6 6 0 0 1-5-2.700L4 14.200a1.500 1.500 0 0 1 2.400-1.800L8 14.200"/>',
  g_skrapa: '<ellipse cx="12" cy="12" rx="9" ry="7" fill="#4c8a58" fill-opacity=".9"/><ellipse cx="12" cy="12" rx="5.800" ry="4.200"/><ellipse cx="12" cy="12" rx="2.400" ry="1.500"/>',
  g_rotborste: '<path d="M2.500 11.500c0-3 3.500-4.500 9.500-4.500s9.500 1.500 9.500 4.500z" fill="#b9773f"/><path d="M4 12v6M6.300 12v7M8.600 12v7M10.900 12v7M13.200 12v7M15.500 12v7M17.800 12v7M20 12v6" stroke="#c99a45"/>',
  g_mjuk: '<rect x="3" y="7" width="18" height="6.500" rx="3.200" fill="#8a2f38"/><path d="M4.500 14h15v3.500h-15z" fill="currentColor" fill-opacity=".55"/><path d="M7 7c0-3.500 10-3.500 10 0"/>',
  g_svamp: '<path d="M5 9c1-3 4-3.500 7-3.200 3.500-.600 6.500.700 7.300 3.700.900 3.500-.300 7-3.800 7.800-3 .700-6 .700-8.500-.300C3.800 15.700 4 12 5 9z" fill="#eac85c"/><path d="M8.500 9.500h.01M12.500 8.700h.01M15.500 11h.01M10 12.800h.01M14 14.200h.01" stroke-width="2.200"/><path d="M8 19.500v1M12 20v1.500M16 19.500v1" stroke="#5a8fd6"/>',
  g_kam: '<rect x="3" y="5" width="18" height="4.500" rx="1.800" fill="#b9773f"/><path d="M5 9.500V18M7.300 9.500V18M9.700 9.500V18M12 9.500V18M14.300 9.500V18M16.700 9.500V18M19 9.500V18" stroke-width="1.300"/>',
  g_hov: '<path d="M13 11l6.500-6.500a1.900 1.900 0 0 1 2.600 2.700L15.500 13.500z" fill="#c23a30" transform="translate(-1.500 0)"/><path d="M12.500 12.500L6 18.500c-1.200 1-2.700.300-2.500-1.300l.200-1.700"/>',
  rug: '<path d="M3 7.500c2 .800 3.600-1.500 6.500-1.500 4 0 7.500 0 11 1.500V17c-3 1-6.500 1.300-9.500 1.200L8.500 15 4 14z" fill="' + A + '" fill-opacity=".85"/><path d="M4 14l-1.500 1M12 12.200h8.500M12 9.200v9"/>',
  klia: '<path d="M7 20c-2-2-3.500-5-3.500-7 0-1.500 2-1.500 2.600 0L7 14.500V6.500c0-1.600 2.200-1.600 2.200 0V11 5c0-1.600 2.300-1.600 2.300 0v6-5c0-1.600 2.300-1.600 2.300 0v5.500-3.500c0-1.500 2.200-1.500 2.200 0V15c0 2-.800 3.800-2 5z" fill="' + A + '" fill-opacity=".85"/><path d="M18.500 4.500l2-1.500M19.500 8h2.300M18.800 11.300l2 1.200"/>',
  heart: '<path d="M12 20s-7.500-4.600-7.500-10.200A4.200 4.200 0 0 1 12 7.400a4.200 4.200 0 0 1 7.500 2.400C19.500 15.400 12 20 12 20z" fill="' + A + '" fill-opacity=".95"/>',
  bolt: '<path d="M13 3L5 13.500h6L10 21l8.500-11h-6z" fill="' + A + '" fill-opacity=".9"/>',
  brush: '<rect x="3.500" y="8" width="17" height="6" rx="3" fill="' + A + '" fill-opacity=".85"/><path d="M6 14v4.500M9 14v5.500M12 14v5.500M15 14v5.500M18 14v4.500"/><path d="M7 8c0-3 10-3 10 0"/>',
  dog: '<path d="M5 9.500 3.200 5.400c-.300-.800.500-1.500 1.200-1.100L8 6.300c2.500-1 5.500-1 8 0l3.600-2c.700-.400 1.500.300 1.200 1.100L19 9.500c.700 1.300 1 2.700 1 4.200 0 4.200-3.600 7.300-8 7.300s-8-3.100-8-7.300c0-1.500.300-2.900 1-4.200z" fill="#c98a4b" stroke="#8a5a2a" stroke-width="1.400"/><path d="M12 14.500c-2.400 0-3.800 1.600-3.800 3.300 0 1.500 1.700 2.400 3.800 2.400s3.800-.900 3.800-2.400c0-1.700-1.400-3.300-3.800-3.300z" fill="#f4e6cf" stroke="none"/><circle cx="9" cy="11.500" r="1" fill="#2a2018" stroke="none"/><circle cx="15" cy="11.500" r="1" fill="#2a2018" stroke="none"/><path d="M10.800 15.600h2.400L12 17z" fill="#2a2018" stroke="#2a2018" stroke-width="1"/>',
  saddle: '<path d="M3.500 9.500c1.600-2.600 3.800-3.700 6.200-3.400 1.300.200 2.200.900 3 1.800 1 1.100 2.300 1.600 4 1.500 1.400-.100 2.700.300 3.800 1.400-.300 2.700-1.900 4.300-4.700 4.600H8.400C5.500 15.200 3.800 13.200 3.500 9.500z" fill="currentColor" fill-opacity=".18"/><path d="M9.500 15.400v3.100m0 0a1.900 1.900 0 1 0 3.800 0 1.900 1.900 0 0 0-3.800 0zM14.800 15.400l.400 1.600"/>',
  key: '<circle cx="8" cy="8" r="4.800" fill="#f3c44a" stroke="#b8860b" stroke-width="1.600"/><circle cx="8" cy="8" r="1.500" fill="#fff8e0" stroke="none"/><path d="M11.500 11.500 20 20M16.500 16.500l2.300-2.300M19 19l2-2" stroke="#b8860b" stroke-width="2.400"/>',
  carrot: '<path d="M14.500 2.500c-1 1.600-1.200 3-.600 4.400M18.500 3.500c-1.800.600-3 1.700-3.600 3.400M21 7.500c-2-.400-3.700 0-5.200 1" stroke="' + G + '"/><path d="M15.800 8.200c1.900 1.900 1.400 4.300-.500 6.200l-8.800 7.400c-1.400 1.100-3.300-.800-2.200-2.200l7.400-8.800c1.300-1.600 2.700-3.700 4.100-2.600z" fill="#ef8a2e" stroke="#c9641a" stroke-width="1.400"/>',
  basket: '<path d="M4 10h16l-1.500 9.500h-13z" fill="' + A + '" fill-opacity=".8"/><path d="M7.500 10l3-6M16.500 10l-3-6M9 13v4M12 13v4M15 13v4"/>',
  hoof: '<path d="M7 4v8.500a5 5 0 0 0 10 0V4" stroke-width="3.400"/><path d="M4 20.500h16" stroke-width="1.600"/>',
  talk: '<path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500v7a2.500 2.500 0 0 1-2.500 2.500H12l-4.500 4v-4h-1A2.500 2.500 0 0 1 4 13.500z"/>',
  say: '<path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500v7a2.500 2.500 0 0 1-2.500 2.500H12l-4.500 4v-4h-1A2.500 2.500 0 0 1 4 13.500z"/><path d="M8.500 10h.01M12 10h.01M15.500 10h.01" stroke-width="2.800"/>',
  drink: '<path d="M12 3.500c3.500 4.300 5.500 7.300 5.500 10a5.500 5.500 0 0 1-11 0c0-2.700 2-5.700 5.500-10z" fill="#5a8fd6" fill-opacity=".75"/><path d="M9.500 14.500a2.500 2.500 0 0 0 2.500 2.500"/>',
  door: '<path d="M6 21V4.500A1.500 1.500 0 0 1 7.500 3h9A1.500 1.500 0 0 1 18 4.500V21"/><path d="M3.500 21h17"/><path d="M14.500 12.500h.01" stroke-width="2.800"/>',
  home: '<path d="M3.500 11.500L12 4l8.500 7.500"/><path d="M5.500 10v10h13V10"/><path d="M10 20v-5.500h4V20"/>',
  shop: '<path d="M5 8h14l-1 12.500H6z"/><path d="M9 8V6.500a3 3 0 0 1 6 0V8"/>',
  star: '<path d="M12 3.500l2.600 5.300 5.900.800-4.300 4.100 1 5.800-5.200-2.800-5.200 2.800 1-5.800-4.300-4.100 5.900-.800z" fill="' + A + '" fill-opacity=".9"/>',
  call: '<path d="M4 10v4l3 .800V9.200z"/><path d="M7 9.200L16 5v14l-9-4.200"/><path d="M19 9.500c1 1.500 1 3.500 0 5"/>',
  swap: '<path d="M4 8h13l-3.500-3.500M20 16H7l3.500 3.500"/>',
  x: '<path d="M6 6l12 12M18 6L6 18" stroke-width="2.600"/>',
  mount: '<path d="M4 17c2.500-3 5-4 8-4s5.500 1 8 4" /><path d="M12 11V3.500M8.500 7L12 3.500 15.500 7"/><path d="M7 20.500h10"/>',
  dismount: '<path d="M4 9c2.500-3 5-4 8-4s5.500 1 8 4"/><path d="M12 9v8.500M8.500 14l3.500 3.500 3.500-3.500"/><path d="M6 21h12"/>',
  wild: '<path d="M13 2.500L6 13h5l-1 8.500 8-11.500h-5.500z" fill="' + A + '" fill-opacity=".9"/>',
  point: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/>',
  target: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.800"/><circle cx="12" cy="12" r="1.400" fill="#d8452f" stroke="#d8452f"/>',
  gift: '<rect x="4" y="10" width="16" height="10.500" rx="1.500" fill="#d8452f" fill-opacity=".85"/><path d="M3 7.500h18v3H3z" fill="#d8452f" fill-opacity=".85"/><path d="M12 7.500v13" stroke="' + A + '" stroke-width="2.600"/><path d="M12 7.500C10 3 5.500 4 7 6.500c.800 1.300 3 1 5 1zM12 7.500C14 3 18.500 4 17 6.500c-.800 1.300-3 1-5 1z" stroke="' + A + '"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7.500" stroke-width="2.800"/>',
  trophy: '<path d="M7.500 4h9v5.500a4.500 4.500 0 0 1-9 0z" fill="' + A + '" fill-opacity=".9"/><path d="M7.500 5.500H4.500c0 3 1.200 4.500 3.300 4.800M16.500 5.500h3c0 3-1.200 4.500-3.300 4.800M12 14v3.500M8.500 20.500h7M9.500 17.500h5"/>',
  lock: '<rect x="5.500" y="10.500" width="13" height="9.500" rx="2"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>',
};
export function icon(name, cls = 'ico') {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.point}</svg>`;
  return t.content.firstChild;
}
export const hasIcon = name => !!P[name];
