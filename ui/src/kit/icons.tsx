import type { NotifyIcon, NotifyType } from '@openv/contracts';
import {
  Banknote,
  Briefcase,
  Car,
  Check,
  Clock,
  Droplet,
  Heart,
  Info,
  Key,
  Landmark,
  type LucideIcon,
  Phone,
  Shield,
  TriangleAlert,
  Utensils,
  X,
} from 'lucide-react';

export const ICONS: Record<NotifyIcon, LucideIcon> = {
  bank: Landmark,
  cash: Banknote,
  check: Check,
  alert: TriangleAlert,
  info: Info,
  x: X,
  drop: Droplet,
  food: Utensils,
  heart: Heart,
  shield: Shield,
  car: Car,
  phone: Phone,
  key: Key,
  clock: Clock,
  briefcase: Briefcase,
};

/** The heading when a notification has no title, so every notification has the same two-line look. */
export const TYPE_TITLE: Record<NotifyType, string> = {
  success: 'Success',
  warn: 'Warning',
  error: 'Error',
  info: 'Info',
  standard: 'Notice',
};

export const TYPE_ICON: Record<NotifyType, NotifyIcon> = {
  success: 'check',
  warn: 'alert',
  error: 'x',
  info: 'info',
  standard: 'info',
};
