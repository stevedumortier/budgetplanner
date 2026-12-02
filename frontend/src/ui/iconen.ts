// Lucide-iconen (ISC-licentie). Alleen de iconen die we gebruiken worden meegebundeld.
import { // haalt uit de Lucide-bibliotheek:
  ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, Banknote, Check, ChevronDown, CircleCheck, CircleX, // iconen (pijlen, geld, vinkjes, ...)
  createIcons, Info, Landmark, LayoutDashboard, LogOut, Pencil, PiggyBank, Plus, RotateCcw, Search, // de functie createIcons en nog iconen
  ShieldCheck, Tags, Target, Trash2, TriangleAlert, User, Users, Wallet, X, // de overige iconen
} from 'lucide' // het npm-pakket met de iconen

const iconen = { // lijst die createIcons gebruikt om namen als 'piggy-bank' op te zoeken
  ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, Banknote, Check, ChevronDown, CircleCheck, CircleX, // dezelfde iconen als hierboven ...
  Info, Landmark, LayoutDashboard, LogOut, Pencil, PiggyBank, Plus, RotateCcw, Search, // ... zonder createIcons ...
  ShieldCheck, Tags, Target, Trash2, TriangleAlert, User, Users, Wallet, X, // ... zodat alleen deze iconen in de bundel komen
} // einde lijst

export function tekenIconen(root: Element | Document = document): void { // zet alle <i data-lucide="naam"> in (een deel van) de pagina om naar SVG
  createIcons({ icons: iconen, root: root as HTMLElement, attrs: { 'aria-hidden': 'true' } }) // vervangt de <i>-elementen door SVG's; aria-hidden zodat schermlezers ze overslaan
} // einde tekenIconen

export const icoon = (naam: string): string => `<i data-lucide="${naam}"></i>` // HTML voor een icoon; wordt later omgezet door tekenIconen()
