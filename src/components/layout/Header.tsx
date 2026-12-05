import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useVehicle } from '@/context/VehicleContext';
import {
  Car,
  Fuel,
  LogOut,
  ChevronDown,
  Plus,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';

export const Header: React.FC = () => {
  const { user, profile, signOut, isDemoUser } = useAuth();
  const { vehicles, selectedVehicle, selectVehicle } = useVehicle();
  const navigate = useNavigate();

  const [vehicleDropdownOpen, setVehicleDropdownOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b-2 border-red-600 bg-white shadow-sm">
      <div className="max-w-3xl mx-auto flex h-16 items-center justify-between px-4 gap-3">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shadow-md shadow-red-600/20">
            <Fuel className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div className="flex flex-col">
            <span className="font-black text-base tracking-tight text-slate-900 leading-none">
              Auto<span className="text-red-600">Fuel</span>
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">
              Simples
            </span>
          </div>
        </Link>

        {/* Desktop 2-tab nav */}
        <nav className="hidden sm:flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                isActive
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`
            }
          >
            Consumo
          </NavLink>
          <NavLink
            to="/vehicles"
            className={({ isActive }) =>
              `px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                isActive
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`
            }
          >
            Veículos ({vehicles.length})
          </NavLink>
        </nav>

        {/* Vehicle Switcher + User */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              onClick={() => setVehicleDropdownOpen(!vehicleDropdownOpen)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-yellow-100 hover:bg-yellow-200 border border-yellow-300 text-slate-900 transition-colors text-xs font-bold max-w-[155px] sm:max-w-[200px]"
            >
              <Car className="w-3.5 h-3.5 text-red-600 shrink-0" />
              <span className="truncate">
                {selectedVehicle
                  ? `${selectedVehicle.brand} ${selectedVehicle.model}`
                  : 'Escolher carro'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            </button>

            {vehicleDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setVehicleDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-60 rounded-xl bg-white border border-slate-200 shadow-xl py-1.5 z-30 text-xs">
                  <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                    Meus Carros ({vehicles.length})
                  </div>
                  {vehicles.map(v => (
                    <button
                      key={v.id}
                      onClick={() => {
                        selectVehicle(v.id);
                        setVehicleDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-50 transition-colors ${
                        selectedVehicle?.id === v.id
                          ? 'text-red-600 bg-red-50 font-bold'
                          : 'text-slate-700'
                      }`}
                    >
                      <span className="truncate">
                        {v.brand} {v.model}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {v.year}
                      </span>
                    </button>
                  ))}
                  <div className="border-t border-slate-100 mt-1 pt-1 px-1">
                    <button
                      onClick={() => {
                        setVehicleDropdownOpen(false);
                        navigate('/vehicles');
                      }}
                      className="w-full text-left px-3 py-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors flex items-center gap-1.5 font-bold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Gerenciar carros
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {user && (
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-red-50 border border-slate-200 text-slate-700 font-extrabold text-xs flex items-center justify-center transition-colors"
                title="Conta"
              >
                {(profile?.full_name || user.email || 'U')[0].toUpperCase()}
              </button>

              {userMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-52 rounded-xl bg-white border border-slate-200 shadow-xl py-2 z-30 text-xs">
                    <div className="px-3.5 py-2 border-b border-slate-100">
                      <p className="font-bold text-slate-900 truncate">
                        {profile?.full_name || 'Usuário'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                      {isDemoUser && (
                        <span className="inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded bg-yellow-100 text-amber-900 font-bold border border-yellow-300">
                          Modo Demonstração
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setUserMenuOpen(false);
                        signOut();
                      }}
                      className="w-full text-left px-3.5 py-2 text-red-600 hover:bg-red-50 flex items-center gap-2 font-bold mt-1"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sair da Conta
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
