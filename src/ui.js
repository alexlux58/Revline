import {
  UserRound,
  Radio,
  SkipBack,
  SkipForward,
  Download,
  Upload,
  LogOut,
  HardDrive,
  GraduationCap,
  Footprints,
  PersonStanding,
  ArrowUpDown,
  Layers,
  Orbit,
  Box,
  Expand,
  ZoomIn,
  ZoomOut,
  Move3d,
  Eye,
  Sun,
  Droplets,
  Minus,
  MapPin,
  Warehouse,
  Wrench,
  Store,
  Settings,
  SlidersHorizontal,
  ChevronRight,
  ChevronLeft,
  Check,
  Plus,
  X,
  ArrowRight,
  ArrowLeft,
  Gauge,
  Weight,
  Zap,
  Paintbrush,
  Laptop,
  Cpu,
  Disc3,
  PanelTop,
  Boxes,
  Thermometer,
  CircleHelp,
  AudioLines,
  Pencil,
  RotateCcw,
  CircleCheck,
  Info,
  Trophy,
  Joystick,
  Volume2,
  VolumeX,
  ShoppingCart,
  CircleAlert,
  Camera,
  Pause,
  Timer,
  Play,
  Route,
  Search,
  CircleGauge,
  Hammer,
  LockKeyhole,
  Banknote,
  Wind,
  Wallet,
  Activity,
  Package,
  Keyboard,
  CarFront,
  Bolt,
  SlidersVertical,
  Milestone,
  Flag,
  ArrowUpRight,
  ChevronsRight,
  Menu,
  Ruler,
  Settings2
} from 'lucide'
const icons = {
  UserRound,
  Radio,
  SkipBack,
  SkipForward,
  Download,
  Upload,
  LogOut,
  HardDrive,
  GraduationCap,
  Footprints,
  PersonStanding,
  ArrowUpDown,
  Layers,
  Orbit,
  Box,
  Expand,
  ZoomIn,
  ZoomOut,
  Move3d,
  Eye,
  Sun,
  Droplets,
  Minus,
  MapPin,
  Warehouse,
  Wrench,
  Store,
  Settings,
  SlidersHorizontal,
  ChevronRight,
  ChevronLeft,
  Check,
  Plus,
  X,
  ArrowRight,
  ArrowLeft,
  Gauge,
  Weight,
  Zap,
  Paintbrush,
  Laptop,
  Cpu,
  Disc3,
  PanelTop,
  Boxes,
  Thermometer,
  CircleHelp,
  AudioLines,
  Pencil,
  RotateCcw,
  CircleCheck,
  Info,
  Trophy,
  Joystick,
  Volume2,
  VolumeX,
  ShoppingCart,
  CircleAlert,
  Camera,
  Pause,
  Timer,
  Play,
  Route,
  Search,
  CircleGauge,
  Hammer,
  LockKeyhole,
  Banknote,
  Wind,
  Wallet,
  Activity,
  Package,
  Keyboard,
  CarFront,
  Bolt,
  SlidersVertical,
  Milestone,
  Flag,
  ArrowUpRight,
  ChevronsRight,
  Menu,
  Ruler,
  Settings2
}
const custom = {
  Wheel:
    '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="1"/><path d="M2.5 10Q12 7 21.5 10M3 13q7 0 7.5 8M21 13q-7 0-7.5 8"/>',
  Race: '<path d="M4 22V3c6-4 10 4 17 0v11c-7 4-11-4-17 0"/><path fill="currentColor" stroke="none" d="M4 3q2-1 4-.5V8q-2-.5-4 .5zm4 5 4.4 1.3v5.5L8 13.5zm4.4-4.2 4.2.8v5.5l-4.2-.8zm4.2 6.3q2 0 4.4-1.6V14q-2.4 1.6-4.4 1.6z"/>',
  Engine:
    '<path d="M2 9v7m0-3.5h3M8 4h7m-3.5 0v3M5 9h2l1.5-2h7l2 3H19v2l3-2v7l-3-2v3h-2l-1.5 2h-5L7 16H5z"/>',
  Drive:
    '<rect x="3" y="2" width="4" height="6" rx="1"/><rect x="17" y="2" width="4" height="6" rx="1"/><rect x="3" y="16" width="4" height="6" rx="1"/><rect x="17" y="16" width="4" height="6" rx="1"/><path d="M7 5h10M7 19h10M12 5v14"/>',
  Gear:
    '<path d="M5 5v14M12 5v14M19 5v7H5"/>' +
    [
      [5, 4],
      [12, 4],
      [19, 4],
      [5, 20],
      [12, 20]
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4"/>`)
      .join(''),
  Credits:
    '<ellipse cx="10" cy="6" rx="8" ry="3"/><path d="M2 6v5c0 3.4 11 3.9 14.5 1M2 11v5c0 2 5.4 3.5 10 2.6M18 6v4"/><circle cx="17.5" cy="16.5" r="5"/>'
}
export function icon(name, size = 20) {
  const inner =
    custom[name] ||
    icons[name]
      .map(
        ([tag, attrs]) =>
          `<${tag} ${Object.entries(attrs)
            .map(([k, v]) => `${k}="${v}"`)
            .join(' ')}/>`
      )
      .join('')
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" fill="none">${inner}</svg>`
}
export const money = n => '$' + n.toLocaleString('en-US')
export const esc = s =>
  String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  )
export const btn = (action, text, cls = 'btn', disabled = false) =>
  `<button class="${cls}" data-do="${action}" ${disabled ? 'disabled' : ''}>${text}</button>`
export const ibtn = (action, i, label) =>
  `<button class="iconbtn" data-do="${action}" title="${label}" aria-label="${label}">${icon(i, 21)}</button>`
export const asset = name => globalThis.revlineAssets?.[name] || './art/' + name
export const art = (id, custom) =>
  `<img class="bay-listing" alt="" src="${typeof custom === 'string' && /^data:image\/webp;base64,[a-zA-Z0-9+/=]+$/.test(custom) ? custom : asset('bay-' + id + '.webp')}">`
export const carName = c => c.make + ' ' + c.model
export const speed = (v, metric) => (Math.abs(v) * (metric ? 3.6 : 2.23694)).toFixed(0)
export const clock = t => {
  const ms = Math.round(t * 1000)
  return t == null ? '—' : Math.floor(ms / 60000) + ':' + ((ms % 60000) / 1000).toFixed(3).padStart(6, '0')
}
export const gearName = s =>
  s.ratios.length +
  '-speed ' +
  (s.manual
    ? 'manual'
    : s.gearbox.id === 'isr7'
      ? 'automated manual'
      : s.gearbox.id === 'k7'
        ? 'paddle shift'
        : s.gearbox.name.includes('DCT')
          ? 'dual-clutch'
          : 'automatic')
export const torque = (s, metric) => (metric ? s.torque + ' N·m' : Math.round(s.torque * 0.737562) + ' lb-ft')
export const mass = (s, metric) =>
  Math.round(s.mass * (metric ? 1 : 2.204623)).toLocaleString('en-US') + (metric ? ' kg' : ' lb')
export function formatDelta(n) {
  return (n > 0 ? '+' : '') + n
}
