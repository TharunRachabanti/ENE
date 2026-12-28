/**
 * ENE Custom Inline SVG Icon Library
 * Unified 2px rounded stroke, warm indie-game feel, inherits `currentColor`.
 * Replaces raw Unicode emojis across all buttons, HUD pills, and modals.
 */
export type IconName =
  | "play"
  | "join"
  | "solo"
  | "info"
  | "profile"
  | "musicOn"
  | "musicOff"
  | "settings"
  | "map"
  | "chat"
  | "send"
  | "quickChat"
  | "emotes"
  | "journal"
  | "interact"
  | "door"
  | "fullscreen"
  | "shield"
  | "exit"
  | "lock"
  | "key"
  | "trophy"
  | "camera"
  | "clock"
  | "film"
  | "close"
  | "copy"
  | "share"
  | "check"
  | "download"
  | "refresh"
  | "rotate"
  | "users"
  | "arrowLeft"
  | "arrowRight"
  | "crown"
  | "undo"
  | "trash"
  | "bolt"
  | "chair"
  | "mail"
  | "chef"
  | "brush"
  | "eye"
  | "micOn"
  | "micOff"
  | "headphones"
  | "radio";

const PATHS: Record<IconName, string> = {
  play: `<polygon points="7 5 19 12 7 19 7 5" fill="currentColor" stroke="currentColor" stroke-width="1.6"/>`,
  join: `<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/>`,
  solo: `<circle cx="12" cy="5.5" r="2.5"/><path d="M9 21l1.8-6-1.8-3.5L12 9l3.2 2.5 2.8 1"/><path d="M12.5 15l3 6"/>`,
  info: `<circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><circle cx="12" cy="7.8" r="0.9" fill="currentColor" stroke="none"/>`,
  profile: `<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>`,
  musicOn: `<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>`,
  musicOff: `<path d="M9 18V9m3.2-3.6L20 4v10.5"/><circle cx="6.5" cy="18" r="2.5"/><line x1="3" y1="3" x2="21" y2="21"/>`,
  settings: `<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M2.8 12h2.4M18.8 12h2.4M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7"/>`,
  map: `<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21 3 6"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/>`,
  chat: `<path d="M21 11.5a8 8 0 0 1-8.5 8 8.3 8.3 0 0 1-3.6-.8L3 20.5l1.6-5.1A8 8 0 0 1 3 11.5a8 8 0 0 1 8.5-8h1A8 8 0 0 1 21 11.5z"/>`,
  send: `<line x1="21" y1="3" x2="10" y2="14"/><polygon points="21 3 14 21 10 14 3 10 21 3"/>`,
  quickChat: `<path d="M21 14a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="12.5" x2="13" y2="12.5"/>`,
  emotes: `<circle cx="12" cy="12" r="9"/><path d="M8.5 14.2a4.2 4.2 0 0 0 7 0"/><circle cx="9" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1" fill="currentColor" stroke="none"/>`,
  journal: `<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 5.5v16"/><line x1="9" y1="8" x2="16" y2="8"/><line x1="9" y1="12" x2="15" y2="12"/>`,
  interact: `<path d="M12 11V4.5a1.5 1.5 0 0 1 3 0V10"/><path d="M9 11V6a1.5 1.5 0 0 1 3 0"/><path d="M15 10V7.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-1a6 6 0 0 1-5.6-3.9L3.8 12a1.4 1.4 0 0 1 2.4-1.3L9 13V11"/>`,
  door: `<path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16"/><line x1="2" y1="21" x2="22" y2="21"/><circle cx="15" cy="12" r="1.2" fill="currentColor" stroke="none"/>`,
  fullscreen: `<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>`,
  shield: `<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z"/><path d="M9.5 12.2l1.8 1.8 3.6-3.8"/>`,
  exit: `<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>`,
  lock: `<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>`,
  key: `<circle cx="8" cy="12" r="4"/><path d="M12 12h9M17 12v3M20 12v2.5"/>`,
  trophy: `<path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/><line x1="12" y1="14" x2="12" y2="19"/><line x1="8" y1="20" x2="16" y2="20"/>`,
  camera: `<path d="M4 8h3.5l2-2.5h5L16.5 8H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"/><circle cx="12" cy="13.5" r="3.5"/>`,
  clock: `<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>`,
  film: `<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="4" x2="7" y2="20"/><line x1="17" y1="4" x2="17" y2="20"/><line x1="3" y1="9" x2="7" y2="9"/><line x1="3" y1="15" x2="7" y2="15"/><line x1="17" y1="9" x2="21" y2="9"/><line x1="17" y1="15" x2="21" y2="15"/>`,
  close: `<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>`,
  copy: `<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>`,
  share: `<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><line x1="8.2" y1="10.8" x2="15.8" y2="6.7"/><line x1="8.2" y1="13.2" x2="15.8" y2="17.3"/>`,
  check: `<polyline points="5 12.5 10 17.5 19 7"/>`,
  download: `<path d="M12 4v11"/><polyline points="7 11 12 16 17 11"/><path d="M4 19h16"/>`,
  refresh: `<path d="M20 11a8 8 0 1 0 2 5.3"/><polyline points="20 4 20 11 13 11"/>`,
  rotate: `<rect x="5" y="4" width="9" height="16" rx="2"/><path d="M17.5 8a6 6 0 0 1 2.5 8"/>`,
  users: `<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16.5 19a4.5 4.5 0 0 1 4.5-4.5"/>`,
  arrowLeft: `<line x1="19" y1="12" x2="5" y2="12"/><polyline points="11 6 5 12 11 18"/>`,
  arrowRight: `<line x1="5" y1="12" x2="19" y2="12"/><polyline points="13 6 19 12 13 18"/>`,
  crown: `<path d="M3 17l2-9 4.5 4L12 6l2.5 6L19 8l2 9z"/><line x1="4" y1="20" x2="20" y2="20"/>`,
  undo: `<polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>`,
  trash: `<polyline points="3 6 5 6 21 6"/><path d="M8 6V4h8v2M6 6l1 14h10l1-14"/>`,
  bolt: `<polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2"/>`,
  chair: `<path d="M6 12V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v7"/><path d="M4 12h16v4H4z"/><line x1="6" y1="16" x2="6" y2="21"/><line x1="18" y1="16" x2="18" y2="21"/>`,
  mail: `<rect x="3" y="5" width="18" height="14" rx="2"/><polyline points="3 7 12 13.5 21 7"/>`,
  chef: `<path d="M6 14v5h12v-5"/><path d="M7 14a4 4 0 0 1-1-7.8A4.5 4.5 0 0 1 12 4a4.5 4.5 0 0 1 6 2.2A4 4 0 0 1 17 14"/>`,
  brush: `<path d="M18 3l3 3-9.5 9.5L8 16l.5-3.5z"/><path d="M8 16c-2 0-3.5 1.5-4 4 2.5-.5 4-2 4-4z"/>`,
  eye: `<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>`,
  micOn: `<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><line x1="12" y1="18" x2="12" y2="21"/><line x1="8.5" y1="21" x2="15.5" y2="21"/>`,
  micOff: `<line x1="3" y1="3" x2="21" y2="21"/><path d="M9 9v2a3 3 0 0 0 5.1 2.1M15 9.4V6a3 3 0 0 0-5.9-.7"/><path d="M5 11a7 7 0 0 0 11.9 5"/><line x1="12" y1="18" x2="12" y2="21"/>`,
  headphones: `<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13.5" width="4" height="6.5" rx="2"/><rect x="17" y="13.5" width="4" height="6.5" rx="2"/>`,
  radio: `<circle cx="12" cy="12" r="2.5"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.2 5.2a9.5 9.5 0 0 0 0 13.6M18.8 5.2a9.5 9.5 0 0 1 0 13.6"/>`,
};

export function icon(name: IconName, size = 16, className = ""): string {
  const body = PATHS[name] ?? "";
  return `<svg class="ene-ico ${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
