import { Bot, GraduationCap, Home, Wallet, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/**
 * Only routes that exist are listed, so there are never dead links.
 * Markets is added when its build step lands.
 */
export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/agents", label: "Agents", icon: Bot },
  { href: "/studio", label: "Studio", icon: GraduationCap },
  { href: "/wallet", label: "Wallet", icon: Wallet },
];

export function isActive(pathname: string, href: string): boolean {
  // An agent's studio lives under /agents/[id]/studio but belongs to the Studio tab.
  if (pathname.endsWith("/studio")) return href === "/studio";
  return pathname === href || pathname.startsWith(`${href}/`);
}
