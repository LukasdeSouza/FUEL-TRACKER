import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Car,
  Fuel,
  Navigation,
  MapPin,
  BarChart3,
  Sparkles,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Painel Geral', icon: LayoutDashboard },
  { to: '/vehicles', label: 'Meus Veículos', icon: Car },
  { to: '/refuelings', label: 'Abastecimentos', icon: Fuel },
  { to: '/trips', label: 'Viagens & GPS', icon: Navigation },
  { to: '/stations', label: 'Postos de Gasolina', icon: MapPin },
  { to: '/analytics', label: 'Análises & Métricas', icon: BarChart3 },
];

export const Sidebar: React.FC = () => {
  return (
    <aside className="hidden md:flex flex-col w-64 border-r border-slate-800/80 bg-slate-950/60 p-4 shrink-0">
      <div className="space-y-1.5 flex-1">
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Menu Principal
        </p>
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/80'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>

      {/* Automotive Tip Box */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800/80 text-xs text-slate-400 space-y-2">
        <div className="flex items-center gap-2 text-emerald-400 font-semibold">
          <Sparkles className="w-4 h-4" />
          <span>Metodologia Tanque Cheio</span>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-400">
          Abasteça até o automático duas vezes consecutivas para medições de alta precisão sem erros de estimativa.
        </p>
      </div>
    </aside>
  );
};
