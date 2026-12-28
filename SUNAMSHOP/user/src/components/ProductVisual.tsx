import {
  Baby,
  BookOpen,
  Box,
  Coffee,
  Cookie,
  Droplets,
  Fish,
  Flame,
  Gift,
  HeartPulse,
  Lamp,
  Leaf,
  Milk,
  Package,
  Plug,
  Shirt,
  ShoppingBasket,
  Snowflake,
  Sparkles,
  SprayCan,
  Utensils,
  Wheat,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface VisualStyle {
  Icon: LucideIcon;
  bg: string;
  fg: string;
}

export function getProductVisualStyle(name: string, category: string | null | undefined): VisualStyle {
  const n = `${name} ${category ?? ''}`.toLowerCase();
  if (n.includes('পোলো') || n.includes('শার্ট') || n.includes('polo') || n.includes('shirt') || n.includes('dress') || n.includes('cloth')) {
    return { Icon: Shirt, bg: 'bg-indigo-50', fg: 'text-indigo-600' };
  }
  if (n.includes('কম্বো') || n.includes('combo') || n.includes('প্যাক') || n.includes('pack')) {
    return { Icon: Gift, bg: 'bg-violet-50', fg: 'text-violet-600' };
  }
  if (n.includes('ঘি') || n.includes('দুধ') || n.includes('ghee') || n.includes('milk') || n.includes('dairy')) {
    return { Icon: Milk, bg: 'bg-sky-50', fg: 'text-sky-600' };
  }
  if (n.includes('তেল') || n.includes('oil') || n.includes('সয়াবিন') || n.includes('soybean')) {
    return { Icon: Droplets, bg: 'bg-amber-50', fg: 'text-amber-600' };
  }
  if (n.includes('চাল') || n.includes('rice') || n.includes('ডাল') || n.includes('মসুর') || n.includes('lentil') || n.includes('wheat') || n.includes('আটা')) {
    return { Icon: Wheat, bg: 'bg-lime-50', fg: 'text-lime-700' };
  }
  if (n.includes('চা') || n.includes('কফি') || n.includes('tea') || n.includes('coffee') || n.includes('জুস') || n.includes('juice') || n.includes('পানীয়')) {
    return { Icon: Coffee, bg: 'bg-emerald-50', fg: 'text-emerald-600' };
  }
  if (n.includes('বিস্কুট') || n.includes('স্ন্যাক') || n.includes('biscuit') || n.includes('চকলেট') || n.includes('cookie')) {
    return { Icon: Cookie, bg: 'bg-orange-50', fg: 'text-orange-600' };
  }
  if (n.includes('মসলা') || n.includes('spice') || n.includes('মরিচ')) {
    return { Icon: Flame, bg: 'bg-rose-50', fg: 'text-rose-600' };
  }
  if (n.includes('মাছ') || n.includes('মাংস') || n.includes('fish') || n.includes('meat')) {
    return { Icon: Fish, bg: 'bg-cyan-50', fg: 'text-cyan-700' };
  }
  if (n.includes('সবজি') || n.includes('ফল') || n.includes('veg') || n.includes('fruit')) {
    return { Icon: Leaf, bg: 'bg-green-50', fg: 'text-green-600' };
  }
  if (n.includes('ফ্রোজেন') || n.includes('frozen') || n.includes('শীত')) {
    return { Icon: Snowflake, bg: 'bg-sky-50', fg: 'text-sky-600' };
  }
  if (n.includes('বাল্ব') || n.includes('bulb') || n.includes('led') || n.includes('light')) {
    return { Icon: Lamp, bg: 'bg-amber-50', fg: 'text-amber-600' };
  }
  if (n.includes('মাল্টিপ্লাগ') || n.includes('সকেট') || n.includes('cable') || n.includes('কেবল') || n.includes('electronic')) {
    return { Icon: Plug, bg: 'bg-indigo-50', fg: 'text-indigo-600' };
  }
  if (n.includes('সাবান') || n.includes('হ্যান্ডওয়াশ') || n.includes('ডেটল') || n.includes('clean') || n.includes('soap') || n.includes('spray')) {
    return { Icon: SprayCan, bg: 'bg-teal-50', fg: 'text-teal-600' };
  }
  if (n.includes('ডায়াপার') || n.includes('শিশু') || n.includes('baby') || n.includes('diaper')) {
    return { Icon: Baby, bg: 'bg-pink-50', fg: 'text-pink-600' };
  }
  if (n.includes('খাতা') || n.includes('পেন') || n.includes('notebook') || n.includes('book') || n.includes('stationery')) {
    return { Icon: BookOpen, bg: 'bg-violet-50', fg: 'text-violet-600' };
  }
  if (n.includes('স্বাস্থ্য') || n.includes('ফার্মেসি') || n.includes('health')) {
    return { Icon: HeartPulse, bg: 'bg-rose-50', fg: 'text-rose-600' };
  }
  if (n.includes('রান্না') || n.includes('kitchen')) {
    return { Icon: Utensils, bg: 'bg-orange-50', fg: 'text-orange-600' };
  }
  if (n.includes('মুদি') || n.includes('grocery')) {
    return { Icon: ShoppingBasket, bg: 'bg-emerald-50', fg: 'text-emerald-600' };
  }
  if (n.includes('কসমেটিক') || n.includes('স্কিন') || n.includes('beauty')) {
    return { Icon: Sparkles, bg: 'bg-fuchsia-50', fg: 'text-fuchsia-600' };
  }
  return { Icon: Box, bg: 'bg-slate-100', fg: 'text-slate-500' };
}

export function ProductPlaceholderIcon({
  name,
  category,
  size = 'md',
}: {
  name: string;
  category?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const { Icon, bg, fg } = getProductVisualStyle(name, category);
  const boxCls =
    size === 'lg'
      ? 'h-36 w-36 rounded-3xl'
      : size === 'sm'
        ? 'h-10 w-10 rounded-xl'
        : 'h-20 w-20 rounded-2xl';
  const iconCls = size === 'lg' ? 'h-16 w-16' : size === 'sm' ? 'h-5 w-5' : 'h-9 w-9';

  return (
    <div className={`flex items-center justify-center ${boxCls} ${bg} ${fg}`}>
      <Icon className={iconCls} strokeWidth={1.75} />
    </div>
  );
}

export function CategoryIcon({ name, className = 'h-3.5 w-3.5' }: { name: string; className?: string }) {
  const { Icon } = getProductVisualStyle(name, name);
  return <Icon className={className} strokeWidth={2} />;
}

export { Package };
