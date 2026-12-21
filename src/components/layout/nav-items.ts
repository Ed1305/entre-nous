import { BookOpen, History, LayoutDashboard, LayoutGrid, Play, Settings, Sprout, Star, Target, type LucideIcon } from "lucide-react";

export interface NavItem { href: string; label: string; short: string; icon: LucideIcon }

export const NAV_ITEMS: NavItem[] = [
  { href: "/tableau-de-bord", label: "Tableau de bord", short: "Accueil", icon: LayoutDashboard },
  { href: "/jouer", label: "Jouer maintenant", short: "Jouer", icon: Play },
  { href: "/categories", label: "Catégories", short: "Catégories", icon: LayoutGrid },
  { href: "/defis", label: "Défis", short: "Défis", icon: Target },
  { href: "/avenir", label: "Notre avenir", short: "Avenir", icon: Sprout },
  { href: "/favoris", label: "Nos favoris", short: "Favoris", icon: Star },
  { href: "/journal", label: "Notre journal", short: "Journal", icon: BookOpen },
  { href: "/historique", label: "Historique", short: "Historique", icon: History },
  { href: "/parametres", label: "Paramètres", short: "Paramètres", icon: Settings },
];

export const MOBILE_PRIMARY = ["/tableau-de-bord", "/jouer", "/categories", "/journal"];
