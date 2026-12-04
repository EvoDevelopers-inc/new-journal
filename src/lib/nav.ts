import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  MessageSquareQuote,
  Newspaper,
  Trophy,
  UserRound,
} from '@lucide/svelte';
import type { Component } from 'svelte';
import type { Route } from './state.svelte';

export type Icon = Component<{ class?: string; 'aria-hidden'?: 'true' | boolean }>;

export type NavItem = { route: Route; label: string; icon: Icon; key: string; group: 'main' | 'more' };

/** Порядок важен: первые четыре живут в нижней панели на телефоне. Клавиша работает после «g». */
export const NAV: NavItem[] = [
  { route: 'dashboard', label: 'Сегодня', icon: LayoutDashboard, key: 'd', group: 'main' },
  { route: 'schedule', label: 'Расписание', icon: CalendarDays, key: 's', group: 'main' },
  { route: 'homework', label: 'Домашние задания', icon: ClipboardCheck, key: 'h', group: 'main' },
  { route: 'progress', label: 'Успеваемость', icon: GraduationCap, key: 'o', group: 'main' },
  { route: 'library', label: 'Библиотека', icon: BookOpen, key: 'l', group: 'more' },
  { route: 'news', label: 'Новости', icon: Newspaper, key: 'n', group: 'more' },
  { route: 'rewards', label: 'Награды', icon: Trophy, key: 'r', group: 'more' },
  { route: 'feedback', label: 'Отзывы преподавателей', icon: MessageSquareQuote, key: 'f', group: 'more' },
  { route: 'payment', label: 'Оплата', icon: CreditCard, key: 'p', group: 'more' },
  { route: 'settings', label: 'Профиль', icon: UserRound, key: 'u', group: 'more' },
];

export const TITLES: Record<Route, string> = Object.fromEntries(NAV.map((n) => [n.route, n.label])) as Record<Route, string>;
