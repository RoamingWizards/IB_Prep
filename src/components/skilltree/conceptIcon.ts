import {
  Anchor, ArrowUpDown, BadgePercent, Banknote, BarChart3, Bell, BookOpen, Briefcase, Building, Building2, Calculator, CalendarClock,
  Clock, Cloud, Combine, Construction, CreditCard, Database, Droplets, Factory, FilePen, FileSpreadsheet, FileText, Fuel, Gavel, Gem,
  Handshake, HeartPulse, History, Home, Hourglass, Infinity as InfinityIcon, KeyRound, Landmark, Layers, Lightbulb, Link, ListChecks,
  Lock, Mail, Merge, Pickaxe, PieChart, PiggyBank, Puzzle, Receipt, RefreshCw, Repeat, Route, Scale, Search, ShoppingCart, Split, Sprout,
  TrendingDown, TrendingUp, Users, Wallet, Wind, Wrench, Zap, type LucideIcon,
} from "lucide-react"

// A picture for each concept, chosen from words in its name, so concepts from imported packs get one too.
// First match wins; order puts the specific before the general.
const RULES: [RegExp, LucideIcon][] = [
  [/renewable/, Wind], [/power|utilit/, Zap], [/oil|gas\b/, Fuel], [/metal|mining/, Pickaxe], [/industrial/, Factory],
  [/health|biotech/, HeartPulse], [/consumer|retail/, ShoppingCart], [/saas/, Cloud], [/reit/, Building], [/property/, Home],
  [/project finance/, Construction], [/secondar/, Repeat], [/private compan/, Lock], [/sum-of-the-parts|sotp/, Combine],
  [/net asset value/, Database], [/financial institutions|fig\b/, Landmark], [/sponsor/, Briefcase], [/restructur/, Wrench],
  [/credit|bond/, CreditCard], [/accretion|dilution/, ArrowUpDown], [/diluted share/, Split], [/merger|m&a/, Merge],
  [/lbo returns|irr and moic|returns|roe|internal rate/, TrendingUp], [/leveraged buyout/, Anchor],
  [/terminal|perpetuit/, InfinityIcon], [/wacc|cost of capital|discount rate/, BadgePercent], [/present/, Clock],
  [/discounted cash flow/, Hourglass], [/free cash flow/, Droplets], [/ev \/ ebitda|multiple|metrics/, BarChart3],
  [/comparable|comps/, Scale], [/precedent/, History], [/bridge/, Route], [/enterprise value/, Building2],
  [/equity value/, PieChart], [/net debt/, Landmark], [/capital structure/, Layers], [/tax/, Receipt],
  [/goodwill|acquisition accounting/, Puzzle], [/lease/, KeyRound], [/working capital/, RefreshCw], [/linkage/, Link],
  [/non-cash/, TrendingDown], [/accrual/, CalendarClock], [/retained/, PiggyBank], [/cash reconciliation/, Wallet],
  [/statement/, FileSpreadsheet], [/valuation/, Gem], [/greenshoe/, Sprout], [/oversubscri/, Users], [/bookbuild/, BookOpen],
  [/registration/, FileText], [/underwrit/, Handshake], [/ipo|equity issuance|ecm/, Bell], [/non-disclosure|nda\b/, Lock],
  [/information memorandum/, FileText], [/indication of interest/, Mail], [/due diligence/, Search],
  [/purchase agreement/, FilePen], [/closing/, ListChecks], [/sell-side/, Gavel], [/banking process/, Route],
  [/fundamental|finance/, Calculator], [/cash/, Banknote],
]

export function conceptIcon(name: string): LucideIcon {
  const n = name.toLowerCase()
  return RULES.find(([re]) => re.test(n))?.[1] ?? Lightbulb
}
