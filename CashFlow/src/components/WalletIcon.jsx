import React from 'react';
import {
  Banknote,
  Smartphone,
  Zap,
  Building2,
  Landmark,
  CreditCard,
  Wallet,
  PiggyBank
} from 'lucide-react';

export const WALLET_ICON_OPTIONS = [
  { id: 'Banknote', label: 'Cash', component: Banknote },
  { id: 'Building2', label: 'Bank', component: Building2 },
  { id: 'Landmark', label: 'Vault', component: Landmark },
  { id: 'CreditCard', label: 'Card', component: CreditCard },
  { id: 'Smartphone', label: 'Mobile', component: Smartphone },
  { id: 'Zap', label: 'Instant', component: Zap },
  { id: 'PiggyBank', label: 'Savings', component: PiggyBank },
  { id: 'Wallet', label: 'Wallet', component: Wallet }
];

const ICON_LOOKUP = WALLET_ICON_OPTIONS.reduce((acc, item) => {
  acc[item.id] = item.component;
  return acc;
}, {});

const WalletIcon = ({ iconName = 'Wallet', color, className = 'w-5 h-5' }) => {
  const IconComp = ICON_LOOKUP[iconName] || Wallet;
  return <IconComp className={className} style={color ? { color } : undefined} />;
};

export default WalletIcon;
