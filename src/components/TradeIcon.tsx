import { Droplets, Flame, Hammer, KeyRound, Refrigerator, Zap, type LucideIcon } from "lucide-react";
import { TRADES, type Trade } from "@/lib/catalog";

const ICONS: Record<Trade, LucideIcon> = { plumbing: Droplets, heating: Flame, electrical: Zap, appliance: Refrigerator, locks: KeyRound, general: Hammer };

export function TradeIcon({ trade }: { trade: Trade }) {
  const Icon = ICONS[trade];
  return <span className="trade" role="img" aria-label={TRADES[trade]}><Icon /></span>;
}
