import React from 'react';
import { NavLink } from 'react-router-dom';
import { Car, Fuel } from 'lucide-react';

export const MobileNav: React.FC = () => {
  return (
    <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 px-4 py-2 flex items-center justify-around shadow-lg">
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          `flex-1 flex flex-col items-center justify-center py-1.5 rounded-xl text-xs font-bold transition-colors ${
            isActive ? 'text-red-600 bg-red-50' : 'text-slate-500 hover:text-slate-900'
          }`
        }
      >
        <Fuel className="w-4 h-4 mb-0.5" />
        <span>Consumo</span>
      </NavLink>

      <NavLink
        to="/vehicles"
        className={({ isActive }) =>
          `flex-1 flex flex-col items-center justify-center py-1.5 rounded-xl text-xs font-bold transition-colors ${
            isActive ? 'text-red-600 bg-red-50' : 'text-slate-500 hover:text-slate-900'
          }`
        }
      >
        <Car className="w-4 h-4 mb-0.5" />
        <span>Veículos</span>
      </NavLink>
    </nav>
  );
};
