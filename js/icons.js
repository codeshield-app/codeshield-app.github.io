/* CodeShield icon set: glossy "app icon" tiles drawn in SVG (no emoji, no image files),
   so they look the same on every device, match the navy + green identity and work offline.
   tile(name, tone) -> a rounded 3D-looking tile with a white glyph.
   glyph(name)      -> the bare line glyph in currentColor, for inline use in text. */

const G = {
  shield:  '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/>',
  shieldok:'<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M8.6 12.2l2.3 2.3 4.5-4.8"/>',
  search:  '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  wrench:  '<path d="M14.5 5.5a4.2 4.2 0 00-5.6 5.3L3.8 16a2 2 0 002.8 2.8l5.1-5.1a4.2 4.2 0 005.3-5.6l-2.6 2.6-2.4-.4-.4-2.4z"/>',
  box:     '<path d="M3.5 7.5L12 3.5l8.5 4L12 11.5z"/><path d="M3.5 7.5v9L12 20.5l8.5-4v-9M12 11.5v9"/>',
  target:  '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r=".9" fill="currentColor"/>',
  star:    '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  db:      '<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v12c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8V6M5 12c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8"/>',
  code:    '<path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5M13.2 5l-2.4 14"/>',
  flow:    '<circle cx="5" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 6h7a3 3 0 010 6h-4a3 3 0 000 6h7"/>',
  book:    '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5z"/><path d="M4 20.5A2.5 2.5 0 016.5 23H20v-5"/>',
  cap:     '<path d="M2.5 9L12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v4.5c0 1.6 2.5 3 5.5 3s5.5-1.4 5.5-3V11M21.5 9v5"/>',
  flame:   '<path d="M12 3c.8 3.3 5 5 5 10a5 5 0 01-10 0c0-2.4 1.3-3.9 2.4-4.8.2 1.6.9 2.5 1.9 3C11.3 8.4 11 5.8 12 3z"/>',
  medal:   '<circle cx="12" cy="14.5" r="5.5"/><path d="M8.5 3.5l3.5 5.5 3.5-5.5M12 12.3v4.4"/>',
  crown:   '<path d="M3.5 8l4.2 4 4.3-6.5 4.3 6.5 4.2-4-1.8 10.5H5.3z"/>',
  gem:     '<path d="M7 4h10l4 5-9 11L3 9z"/><path d="M3 9h18M9.5 4L12 20l2.5-16"/>',
  key:     '<circle cx="8" cy="15" r="4"/><path d="M11 12l8.5-8.5M16.5 6.5l2.5 2.5M14 9l2 2"/>',
  unlock:  '<rect x="5" y="11" width="14" height="9.5" rx="2.2"/><path d="M8.5 11V7.5a3.5 3.5 0 016.8-1.2"/>',
  lock:    '<rect x="5" y="11" width="14" height="9.5" rx="2.2"/><path d="M8.5 11V7.5a3.5 3.5 0 017 0V11"/>',
  bomb:    '<circle cx="11" cy="14" r="6.5"/><path d="M15.5 9.5L18 7M17 4.5l1 1M20.5 6l-1 .3M19 2.8l-.3 1"/>',
  trophy:  '<path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 6H4.5a3 3 0 003.6 3.5M16 6h3.5a3 3 0 01-3.6 3.5M12 13v4M8.5 20.5h7M10 17h4"/>',
  party:   '<path d="M4 20l4.5-12 7.5 7.5z"/><path d="M14 4.5c.6 1 .6 2 0 3M18.5 9.5c-1-.6-2-.6-3 0M17 3.5l.5 1.5M20.5 6.5l-1.5.5M19.5 13l1 1"/>',
  bolt:    '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
  flask:   '<path d="M9.5 3h5M10.5 3v6L5 19a1.5 1.5 0 001.3 2.2h11.4A1.5 1.5 0 0019 19l-5.5-10V3"/><path d="M7.5 15h9"/>',
  chart:   '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  play:    '<path d="M8 5.5v13l10.5-6.5z"/>',
  hand:    '<path d="M8 13V6.5a1.5 1.5 0 013 0V11M11 10.5V5a1.5 1.5 0 013 0v5.5M14 10.5V6.5a1.5 1.5 0 013 0V14a6 6 0 01-6 6h-1a5 5 0 01-4.3-2.5L4 13.2a1.5 1.5 0 012.6-1.5L8 13.5"/>',
  folder:  '<path d="M3 6.5A1.5 1.5 0 014.5 5h4.5l2 2.5h8.5A1.5 1.5 0 0121 9v9.5a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 18.5z"/>',
  link:    '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
  copy:    '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0014.5 4h-9A1.5 1.5 0 004 5.5v9A1.5 1.5 0 005.5 16H8"/>',
  sound:   '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/>',
  mute:    '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  pause:   '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  prev:    '<path d="M6 5.5v13M18 5.5L9 12l9 6.5z"/>',
  next:    '<path d="M18 5.5v13M6 5.5L15 12l-9 6.5z"/>',
  clock:   '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.2l2.8 1.8M9.5 3h5"/>',
  sword:   '<path d="M14.5 3.5H20v5.5L9.5 19.5 4.5 14.5zM7 17l-3 3M5.5 12.5l6 6"/>'
};

/* tone -> [top colour, bottom colour] of the tile gradient */
const TONES = {
  green:  ["#2fb47a", "#126b43"], navy:   ["#33435c", "#111927"], gold:   ["#f5c451", "#c98a12"],
  silver: ["#dbe2ea", "#8c99a8"], bronze: ["#e3a36b", "#9c5a26"], teal:   ["#5ee0d0", "#178a8a"],
  purple: ["#a78bfa", "#5b3fc4"], red:    ["#f87171", "#b42318"], amber:  ["#fbbf24", "#c2620a"]
};

let uid = 0;
export function tile(name, tone = "green"){
  const [a, b] = TONES[tone] || TONES.green, id = "csg" + (++uid);
  return `<svg class="ic3d" viewBox="0 0 48 48" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <rect x="3" y="5" width="42" height="42" rx="12" fill="#000" opacity=".14"/>
    <rect x="3" y="2" width="42" height="42" rx="12" fill="url(#${id})"/>
    <rect x="5" y="3.5" width="38" height="18" rx="10" fill="url(#${id}h)"/>
    <g transform="translate(11 9) scale(1.083)" color="#fff" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${G[name] || G.shield}</g>
  </svg>`;
}

export function glyph(name){
  return `<svg class="ic-g" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${G[name] || G.shield}</svg>`;
}
