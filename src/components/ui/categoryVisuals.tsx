import React from 'react';
import {
  Car,
  Home,
  Package,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import { ExpenseCategory } from '../../types/finance';

export type CategoryKey = ExpenseCategory | 'Income';

export interface CategoryVisual {
  key: CategoryKey;
  label: string;
  emoji: string;
  icon: React.FC<{ className?: string }>;
  chartColor: string;
  softBg: string;
  borderColor: string;
  inkColor: string;
}

export const CATEGORY_VISUALS: Record<CategoryKey, CategoryVisual> = {
  Food: {
    key: 'Food',
    label: 'Food',
    emoji: '🍜',
    icon: Utensils,
    chartColor: '#e38933',
    softBg: '#fff3e4',
    borderColor: '#f6d5aa',
    inkColor: '#9a4d09',
  },
  Travel: {
    key: 'Travel',
    label: 'Travel',
    emoji: '🛵',
    icon: Car,
    chartColor: '#5e34ae',
    softBg: '#eee7fa',
    borderColor: '#d6c7f2',
    inkColor: '#47228c',
  },
  Rent: {
    key: 'Rent',
    label: 'Rent',
    emoji: '🏠',
    icon: Home,
    chartColor: '#260f52',
    softBg: '#eae4f6',
    borderColor: '#cbc0e6',
    inkColor: '#260f52',
  },
  Shopping: {
    key: 'Shopping',
    label: 'Shopping',
    emoji: '🛍️',
    icon: ShoppingBag,
    chartColor: '#d45879',
    softBg: '#fdf0f4',
    borderColor: '#f4cdd9',
    inkColor: '#9f2a4c',
  },
  Bills: {
    key: 'Bills',
    label: 'Bills',
    emoji: '⚡',
    icon: Receipt,
    chartColor: '#47228c',
    softBg: '#eee7fa',
    borderColor: '#d6c7f2',
    inkColor: '#47228c',
  },
  Other: {
    key: 'Other',
    label: 'Other',
    emoji: '📦',
    icon: Package,
    chartColor: '#7a6c72',
    softBg: '#f5f0e6',
    borderColor: '#e3dac8',
    inkColor: '#4a4044',
  },
  Income: {
    key: 'Income',
    label: 'Income',
    emoji: '💸',
    icon: TrendingUp,
    chartColor: '#15803d',
    softBg: '#eafbf0',
    borderColor: '#b7ebc9',
    inkColor: '#15803d',
  },
};

export function getCategoryVisual(category: string): CategoryVisual {
  return CATEGORY_VISUALS[category as CategoryKey] ?? CATEGORY_VISUALS.Other;
}

export const CategoryIconDisc: React.FC<{
  category: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ category, size = 'md', className = '' }) => {
  const vis = getCategoryVisual(category);
  const Icon = vis.icon;
  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 rounded-xl'
      : size === 'lg'
        ? 'w-11 h-11 rounded-2xl'
        : 'w-9 h-9 rounded-xl';
  const iconClass = size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 border transition-transform duration-200 ${sizeClass} ${className}`}
      style={{
        backgroundColor: vis.softBg,
        borderColor: vis.borderColor,
        color: vis.inkColor,
      }}
      aria-hidden="true"
    >
      <Icon className={iconClass} />
    </span>
  );
};

export const CategoryBadge: React.FC<{
  category: string;
  showEmoji?: boolean;
  className?: string;
}> = ({ category, showEmoji = true, className = '' }) => {
  const vis = getCategoryVisual(category);
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${className}`}
      style={{
        backgroundColor: vis.softBg,
        borderColor: vis.borderColor,
        color: vis.inkColor,
      }}
    >
      {showEmoji && (
        <span aria-hidden="true" className="text-[11px] leading-none">
          {vis.emoji}
        </span>
      )}
      <span>{vis.label}</span>
    </span>
  );
};
