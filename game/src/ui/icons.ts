import {
  createElement,
  Play,
  BookOpen,
  Volume2,
  VolumeX,
  Settings,
  House,
  ArrowUp,
  ChevronsUp,
  LockKeyhole,
  LockKeyholeOpen,
  Trophy,
  Gift,
  RotateCw,
  Hand,
  Orbit,
  Compass,
  ChartNoAxesCombined,
  TrendingDown,
  TrendingUp,
  ShieldCheck,
  ShieldAlert,
  Waves,
  Clock3,
  TimerReset,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  ArrowDownToLine,
  Menu,
  CircleHelp,
  X,
  Store,
  MapPin,
  PackageOpen,
  Wallet,
  Coins,
  Star,
  Sparkles,
  Camera,
  Send,
  Download,
  Copy,
  Share2,
  Check,
  Eye,
  Rocket,
  Layers,
  UserRound,
  Footprints,
  ShoppingBag,
  Landmark,
  Flame,
  Bot,
  ArrowUpCircle,
  Navigation,
  Target,
  ChevronRight,
  ChevronLeft,
  Maximize2,
  Info,
  CalendarDays,
  Users,
  DoorOpen,
  Link2,
} from 'lucide'
const icons = {
  Play,
  BookOpen,
  Volume2,
  VolumeX,
  Settings,
  House,
  ArrowUp,
  ChevronsUp,
  LockKeyhole,
  LockKeyholeOpen,
  Trophy,
  Gift,
  RotateCw,
  Hand,
  Orbit,
  Compass,
  ChartNoAxesCombined,
  TrendingDown,
  TrendingUp,
  ShieldCheck,
  ShieldAlert,
  Waves,
  Clock3,
  TimerReset,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  ArrowDownToLine,
  Menu,
  CircleHelp,
  X,
  Store,
  MapPin,
  PackageOpen,
  Wallet,
  Coins,
  Star,
  Sparkles,
  Camera,
  Send,
  Download,
  Copy,
  Share2,
  Check,
  Eye,
  Rocket,
  Layers,
  UserRound,
  Footprints,
  ShoppingBag,
  Landmark,
  Flame,
  Bot,
  ArrowUpCircle,
  Navigation,
  Target,
  ChevronRight,
  ChevronLeft,
  Maximize2,
  Info,
  CalendarDays,
  Users,
  DoorOpen,
  Link2,
}
export type Icon = keyof typeof icons
const svg = new Map<string, string>()
export function icon(k: Icon, n = 22) {
  const id = k + n
  if (!svg.has(id))
    svg.set(
      id,
      createElement(icons[k], { width: n, height: n, 'stroke-width': 2.7, 'aria-hidden': 'true' })
        .outerHTML,
    )
  return svg.get(id)!
}
export const btn = (go: string, label: string, cls = '', off = false) =>
  '<button data-go="' +
  go +
  '" class="' +
  cls +
  '" ' +
  (off ? 'disabled' : '') +
  '>' +
  label +
  '</button>'
export const ico = (go: string, title: string, k: Icon, cls = '') =>
  '<button data-go="' +
  go +
  '" aria-label="' +
  title +
  '" title="' +
  title +
  '" class="icon ' +
  cls +
  '">' +
  icon(k, 24) +
  '</button>'
