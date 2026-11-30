import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useVehicle } from '@/context/VehicleContext';
import { useTheme } from '@/context/ThemeContext';
import { DatabaseStatusModal } from '@/components/DatabaseStatusModal';
import { Button } from '@/components/ui/Button';
import {
  Car,
  Fuel,
  Sun,
  Moon,
  LogOut,
  ChevronDown,
  Database,
  Plus,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

export const Header: React.FC = () => {
  const { user, profile, signOut, isDemoUser } = useAuth();
  const { vehicles, selectedVehicle, selectVehicle } = useVehicle();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [dbModalOpen, setDbModalOpen] = useState(false);
  const [vehicleDropdownOpen, setVehicleDropdownOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
        <div className="flex h-16 items-center justify-between px-4 sm:px-6">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
                <Fuel className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div className="flex flex-col">
                <span className="font-extrabold text-base tracking-tight text-white flex items-center gap-1.5">
                  AutoFuel
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    POC
                  </span>
                </span>
                <span className="text-[11px] text-slate-400 -mt-0.5 font-medium hidden sm:inline-block">
                  Monitoramento & Eficiência
                </span>
              </div>
            </Link>

            {/* Vehicle Switcher in Header */}
            <div className="relative ml-4 sm:ml-8">
              <button
                onClick={() => setVehicleDropdownOpen(!vehicleDropdownOpen)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200 transition-all text-xs font-medium max-w-[200px] sm:max-w-xs truncate"
              >
                <Car className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">
                  {selectedVehicle
                    ? `${selectedVehicle.brand} ${selectedVehicle.model} (${selectedVehicle.year})`
                    : 'Selecionar Veículo'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {vehicleDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setVehicleDropdownOpen(false)}
                  />
                  <div className="absolute left-0 mt-2 w-64 rounded-xl bg-slate-900 border border-slate-800 shadow-xl py-1.5 z-30 text-xs">
                    <div className="px-3 py-1.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                      Meus Veículos ({vehicles.length})
                    </div>
                    {vehicles.map(v => (
                      <button
                        key={v.id}
                        onClick={() => {
                          selectVehicle(v.id);
                          setVehicleDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-800/80 transition-colors ${
                          selectedVehicle?.id === v.id
                            ? 'text-emerald-400 bg-emerald-500/10 font-semibold'
                            : 'text-slate-300'
                        }`}
                      >
                        <span className="truncate">
                          {v.brand} {v.model}
                        </span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          {v.license_plate || `${v.year}`}
                        </span>
                      </button>
                    ))}
                    <div className="border-t border-slate-800 mt-1 pt-1 px-1">
                      <button
                        onClick={() => {
                          setVehicleDropdownOpen(false);
                          navigate('/vehicles');
                        }}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/10 transition-colors flex items-center gap-1.5 font-medium"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Cadastrar novo veículo
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Database status pill */}
            <button
              onClick={() => setDbModalOpen(true)}
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 hover:text-white hover:border-slate-700 transition-colors"
              title="Status do Banco Supabase"
            >
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[11px] font-medium">Supabase DB</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </button>

            {/* Theme Toggle */}
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="w-9 h-9 rounded-xl text-slate-400 hover:text-white"
              title={theme === 'dark' ? 'Alternar para Modo Claro' : 'Alternar para Modo Escuro'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>

            {/* User Profile & Menu */}
            {user && (
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors"
                >
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold text-xs flex items-center justify-center">
                    {(profile?.full_name || user.email || 'U')[0].toUpperCase()}
                  </div>
                  <span className="text-xs font-medium text-slate-200 hidden lg:inline-block max-w-[120px] truncate">
                    {profile?.full_name || user.email?.split('@')[0]}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {userMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setUserMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-56 rounded-xl bg-slate-900 border border-slate-800 shadow-xl py-2 z-30 text-xs">
                      <div className="px-3.5 py-2 border-b border-slate-800">
                        <p className="font-semibold text-white truncate">
                          {profile?.full_name || 'Usuário'}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
                        {isDemoUser && (
                          <span className="inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-semibold border border-emerald-500/20">
                            Modo Demonstração Ativo
                          </span>
                        )}
                      </div>
                      <div className="py-1">
                        <button
                          onClick={() => {
                            setUserMenuOpen(false);
                            setDbModalOpen(true);
                          }}
                          className="w-full text-left px-3.5 py-2 text-slate-300 hover:bg-slate-800 flex items-center gap-2"
                        >
                          <Database className="w-3.5 h-3.5 text-emerald-400" />
                          Configurações do Banco
                        </button>
                        <button
                          onClick={() => {
                            setUserMenuOpen(false);
                            signOut();
                          }}
                          className="w-full text-left px-3.5 py-2 text-rose-400 hover:bg-rose-500/10 flex items-center gap-2"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          Sair da Conta
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <DatabaseStatusModal isOpen={dbModalOpen} onClose={() => setDbModalOpen(false)} />
    </>
  );
};
