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
import { Search, ShieldCheck, Check } from 'lucide-react';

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
      title="Escolher Veículo (Tabela Inmetro)"
      description="Clique no seu carro para já carregar o consumo oficial de referência."
      size="xl"
    >
      <div className="space-y-4">
        <Input
          placeholder="Buscar por marca ou modelo (ex: Onix, Polo, Corolla, HB20)..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          icon={<Search className="w-4 h-4" />}
          autoFocus
        />

        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 text-xs">
          <button
            type="button"
            onClick={() => setSelectedBrand('all')}
            className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition-colors ${
              selectedBrand === 'all'
                ? 'bg-red-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            Todas ({INMETRO_VEHICLES_DATABASE.length})
          </button>
          {brands.map(b => {
            const count = INMETRO_VEHICLES_DATABASE.filter(v => v.brand === b).length;
            return (
              <button
                key={b}
                type="button"
                onClick={() => setSelectedBrand(b)}
                className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition-colors ${
                  selectedBrand === b
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                {b} ({count})
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[55vh] overflow-y-auto pr-1">
          {filtered.map(item => (
            <div
              key={item.id}
              onClick={() => handleSelectPreset(item)}
              className="p-4 rounded-xl bg-white border border-slate-200 hover:border-red-500 hover:bg-red-50/30 transition-all cursor-pointer group flex flex-col justify-between space-y-2.5"
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-red-600">
                      {item.brand}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {item.category}
                    </Badge>
                  </div>
                  {item.isPopular && (
                    <Badge variant="warning" className="text-[10px]">
                      Popular
                    </Badge>
                  )}
                </div>

                <h3 className="text-base font-bold text-slate-900 group-hover:text-red-600 transition-colors">
                  {item.model}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    {item.version}
                  </span>
                </h3>

                <p className="text-xs text-slate-500 mt-0.5">
                  {item.engine} • Tanque {item.tank_capacity}L
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] p-2.5 rounded-lg bg-yellow-50 border border-yellow-200">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">
                    Gasolina
                  </span>
                  <span className="text-slate-900 font-bold">
                    {item.reference_city_gasoline || '-'} cid / {item.reference_highway_gasoline || '-'} est
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">
                    Etanol
                  </span>
                  <span className="text-slate-900 font-bold">
                    {item.reference_city_ethanol || '-'} cid / {item.reference_highway_ethanol || '-'} est
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-red-600" /> Inmetro PBEV
                </span>
                <span className="text-xs font-bold text-red-600 flex items-center gap-1">
                  Selecionar <Check className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          ))}

          {filtered.length === 0 && (
            <div className="col-span-2 py-12 text-center text-xs text-slate-500">
              Nenhum veículo encontrado para "{search}".
            </div>
          )}
        </div>

        <div className="flex items-center justify-end pt-3 border-t border-slate-100">
          <Button variant="outline" size="sm" onClick={onClose}>
            Fechar
          </Button>
        </div>
      </div>
    </Modal>
  );
};
