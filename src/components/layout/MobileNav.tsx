import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Car,
  Fuel,
  Navigation,
  MapPin,
  BarChart3,
} from 'lucide-react';

const MOBILE_NAV_ITEMS = [
  { to: '/', label: 'Painel', icon: LayoutDashboard },
  { to: '/vehicles', label: 'Veículos', icon: Car },
  { to: '/refuelings', label: 'Abastecer', icon: Fuel },
  { to: '/trips', label: 'Viagens', icon: Navigation },
  { to: '/stations', label: 'Postos', icon: MapPin },
  { to: '/analytics', label: 'Análises', icon: BarChart3 },
];

export const MobileNav: React.FC = () => {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-950/95 border-t border-slate-800/90 backdrop-blur-lg px-2 py-1.5 flex items-center justify-around">
      {MOBILE_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2 rounded-xl text-[10px] font-medium transition-colors ${
              isActive ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`
          }
        >
          <Icon className="w-4 h-4 mb-1" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
};
