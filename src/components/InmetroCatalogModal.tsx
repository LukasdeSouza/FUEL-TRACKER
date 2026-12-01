import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  INMETRO_VEHICLES_DATABASE,
  InmetroVehiclePreset,
  searchInmetroVehicles,
  getAvailableBrands,
} from '@/data/inmetroVehicles';
import {
  Search,
  Sparkles,
  Car,
  ShieldCheck,
  Check,
  Fuel,
  Gauge,
} from 'lucide-react';

interface InmetroCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (preset: InmetroVehiclePreset) => void;
}

export const InmetroCatalogModal: React.FC<InmetroCatalogModalProps> = ({
  isOpen,
  onClose,
  onSelect,
}) => {
  const [search, setSearch] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');

  const brands = getAvailableBrands();

  let filtered = searchInmetroVehicles(search);
  if (selectedBrand !== 'all') {
    filtered = filtered.filter(v => v.brand === selectedBrand);
  }

  const handleSelectPreset = (preset: InmetroVehiclePreset) => {
    onSelect(preset);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Catálogo Oficial Inmetro / PBEV"
      description="Escolha seu veículo para carregar instantaneamente especificações técnicas e médias de consumo oficiais."
      size="xl"
    >
      <div className="space-y-4">
        {/* Search bar */}
        <div className="relative">
          <Input
            placeholder="Buscar por marca, modelo ou versão (ex: Onix, Polo, Corolla, HB20, Compass)..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4" />}
            className="pl-10"
            autoFocus
          />
        </div>

        {/* Brand filter tags */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none text-xs">
          <button
            type="button"
            onClick={() => setSelectedBrand('all')}
            className={`px-3 py-1.5 rounded-xl font-semibold shrink-0 transition-colors ${
              selectedBrand === 'all'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Todas as Marcas ({INMETRO_VEHICLES_DATABASE.length})
          </button>
          {brands.map(b => {
            const count = INMETRO_VEHICLES_DATABASE.filter(v => v.brand === b).length;
            return (
              <button
                key={b}
                type="button"
                onClick={() => setSelectedBrand(b)}
                className={`px-3 py-1.5 rounded-xl font-semibold shrink-0 transition-colors ${
                  selectedBrand === b
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                {b} ({count})
              </button>
            );
          })}
        </div>

        {/* Vehicle Results Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto pr-1">
          {filtered.map(item => (
            <div
              key={item.id}
              onClick={() => handleSelectPreset(item)}
              className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 hover:border-emerald-500/60 hover:bg-slate-900/90 transition-all cursor-pointer group flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      {item.brand}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {item.category}
                    </Badge>
                  </div>
                  {item.isPopular && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                      Popular no Brasil
                    </span>
                  )}
                </div>

                <h3 className="text-base font-bold text-white group-hover:text-emerald-300 transition-colors">
                  {item.model}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    {item.version}
                  </span>
                </h3>

                <p className="text-xs text-slate-400 mt-1">
                  {item.engine} • {item.transmission} • Tanque {item.tank_capacity}L
                </p>
              </div>

              {/* Inmetro Numbers Preview */}
              <div className="grid grid-cols-2 gap-2 text-[11px] p-2.5 rounded-lg bg-slate-900/90 border border-slate-800/80">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-semibold">
                    Gasolina (Inmetro)
                  </span>
                  <span className="text-emerald-400 font-bold font-mono">
                    {item.reference_city_gasoline || '-'} cid / {item.reference_highway_gasoline || '-'} est
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-semibold">
                    Etanol (Inmetro)
                  </span>
                  <span className="text-emerald-400 font-bold font-mono">
                    {item.reference_city_ethanol || '-'} cid / {item.reference_highway_ethanol || '-'} est
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Referência PBEV
                </span>
                <span className="text-xs font-bold text-emerald-400 group-hover:translate-x-1 transition-transform flex items-center gap-1">
                  Selecionar <Check className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          ))}

          {filtered.length === 0 && (
            <div className="col-span-2 py-12 text-center text-xs text-slate-500">
              Nenhum veículo encontrado com o termo "{search}". Você também pode cadastrar seu modelo manualmente.
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-800">
          <span className="text-[11px] text-slate-400">
            Dados aferidos pelo Programa Brasileiro de Etiquetagem Veicular (PBEV / Inmetro)
          </span>
          <Button variant="outline" size="sm" onClick={onClose}>
            Fechar
          </Button>
        </div>
      </div>
    </Modal>
  );
};
