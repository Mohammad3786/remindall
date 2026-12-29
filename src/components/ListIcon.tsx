import {
  Book,
  Bookmark,
  Briefcase,
  Car,
  Flame,
  Gift,
  Heart,
  Home,
  Receipt,
  ShoppingCart,
  Star,
  User,
} from 'lucide-react';
import type { ListIconName } from '../types/reminder';

interface ListIconProps {
  name: ListIconName;
  size?: number;
  color?: string;
}

export function ListIcon({ name, size = 15, color }: ListIconProps) {
  const props = { size, color, strokeWidth: 2 };
  switch (name) {
    case 'user':
      return <User {...props} />;
    case 'briefcase':
      return <Briefcase {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'receipt':
      return <Receipt {...props} />;
    case 'gift':
      return <Gift {...props} />;
    case 'flame':
      return <Flame {...props} />;
    case 'shopping-cart':
      return <ShoppingCart {...props} />;
    case 'home':
      return <Home {...props} />;
    case 'car':
      return <Car {...props} />;
    case 'book':
      return <Book {...props} />;
    case 'star':
      return <Star {...props} />;
    case 'bookmark':
    default:
      return <Bookmark {...props} />;
  }
}
