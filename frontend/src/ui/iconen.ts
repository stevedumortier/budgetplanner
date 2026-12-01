// Lucide-iconen (ISC-licentie). Alleen de iconen die we gebruiken worden meegebundeld.
import {
  ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, Banknote, Check, ChevronDown, CircleCheck, CircleX,
  createIcons, Info, Landmark, LayoutDashboard, LogOut, Pencil, PiggyBank, Plus, RotateCcw, Search,
  ShieldCheck, Tags, Target, Trash2, TriangleAlert, User, Users, Wallet, X,
} from 'lucide'

// Lijst die createIcons gebruikt om namen als 'piggy-bank' op te zoeken
const iconen = {
  ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, Banknote, Check, ChevronDown, CircleCheck, CircleX,
  Info, Landmark, LayoutDashboard, LogOut, Pencil, PiggyBank, Plus, RotateCcw, Search,
  ShieldCheck, Tags, Target, Trash2, TriangleAlert, User, Users, Wallet, X,
}

/** Zet alle <i data-lucide="naam"> in (een deel van) de pagina om naar SVG. */
export function tekenIconen(root: Element | Document = document): void {
  createIcons({ icons: iconen, root: root as HTMLElement, attrs: { 'aria-hidden': 'true' } })
}

/** HTML voor een icoon; wordt omgezet door tekenIconen(). */
export const icoon = (naam: string): string => `<i data-lucide="${naam}"></i>`
