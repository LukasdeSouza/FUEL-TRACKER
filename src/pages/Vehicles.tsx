import React, { useState } from 'react';
import { useVehicle } from '@/context/VehicleContext';
import { useAuth } from '@/context/AuthContext';
import { Vehicle, FuelType } from '@/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { InmetroCatalogModal } from '@/components/InmetroCatalogModal';
import { InmetroVehiclePreset, INMETRO_VEHICLES_DATABASE } from '@/data/inmetroVehicles';
import {
  Car,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Gauge,
  Fuel,
  Settings,
  Shield,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { getFuelTypeInfo } from '@/lib/utils';
import confetti from 'canvas-confetti';

export const Vehicles: React.FC = () => {
  const { vehicles, selectedVehicle, selectVehicle, addVehicle, editVehicle, removeVehicle } = useVehicle();
  const { user } = useAuth();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [deleteConfirmVehicle, setDeleteConfirmVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(false);

  // Form states
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [version, setVersion] = useState('');
  const [engine, setEngine] = useState('');
  const [transmission, setTransmission] = useState('Automático');
  const [tankCapacity, setTankCapacity] = useState<number>(50);
  const [compatibleFuels, setCompatibleFuels] = useState<FuelType[]>(['gasoline', 'ethanol']);
  const [refCityGasoline, setRefCityGasoline] = useState<string>('');
  const [refHighwayGasoline, setRefHighwayGasoline] = useState<string>('');
  const [refCityEthanol, setRefCityEthanol] = useState<string>('');
  const [refHighwayEthanol, setRefHighwayEthanol] = useState<string>('');
  const [licensePlate, setLicensePlate] = useState('');
  const [color, setColor] = useState('');

  const openCreateModal = () => {
    setEditingVehicle(null);
    setBrand('');
    setModel('');
    setYear(new Date().getFullYear());
    setVersion('');
    setEngine('');
    setTransmission('Automático');
    setTankCapacity(50);
    setCompatibleFuels(['gasoline', 'ethanol']);
    setRefCityGasoline('');
    setRefHighwayGasoline('');
    setRefCityEthanol('');
    setRefHighwayEthanol('');
    setLicensePlate('');
    setColor('');
    setIsModalOpen(true);
  };

  const handleApplyPreset = (preset: InmetroVehiclePreset) => {
    setBrand(preset.brand);
    setModel(preset.model);
    setYear(preset.year);
    setVersion(preset.version);
    setEngine(preset.engine);
    setTransmission(preset.transmission);
    setTankCapacity(preset.tank_capacity);
    setCompatibleFuels(preset.compatible_fuels);
    setRefCityGasoline(preset.reference_city_gasoline ? String(preset.reference_city_gasoline) : '');
    setRefHighwayGasoline(preset.reference_highway_gasoline ? String(preset.reference_highway_gasoline) : '');
    setRefCityEthanol(preset.reference_city_ethanol ? String(preset.reference_city_ethanol) : '');
    setRefHighwayEthanol(preset.reference_highway_ethanol ? String(preset.reference_highway_ethanol) : '');
    setIsModalOpen(true);
  };

  const handleQuickAddFromCatalog = async (preset: InmetroVehiclePreset) => {
    if (!user) return;
    setLoading(true);
    try {
      await addVehicle({
        user_id: user.id,
        brand: preset.brand,
        model: preset.model,
        year: preset.year,
        version: preset.version,
        engine: preset.engine,
        transmission: preset.transmission,
        tank_capacity: preset.tank_capacity,
        compatible_fuels: preset.compatible_fuels,
        reference_city_gasoline: preset.reference_city_gasoline,
        reference_highway_gasoline: preset.reference_highway_gasoline,
        reference_city_ethanol: preset.reference_city_ethanol,
        reference_highway_ethanol: preset.reference_highway_ethanol,
        is_active: true,
      });

      confetti({
        particleCount: 40,
        spread: 60,
        origin: { y: 0.8 },
      });
    } catch (e) {
      console.error('Error adding vehicle from preset', e);
    } finally {
      setLoading(false);
    }
  };

  const openEditModal = (vehicle: Vehicle) => {
    setEditingVehicle(vehicle);
    setBrand(vehicle.brand);
    setModel(vehicle.model);
    setYear(vehicle.year);
    setVersion(vehicle.version || '');
    setEngine(vehicle.engine || '');
    setTransmission(vehicle.transmission || 'Manual');
    setTankCapacity(vehicle.tank_capacity);
    setCompatibleFuels(vehicle.compatible_fuels || ['gasoline', 'ethanol']);
    setRefCityGasoline(vehicle.reference_city_gasoline ? String(vehicle.reference_city_gasoline) : '');
    setRefHighwayGasoline(vehicle.reference_highway_gasoline ? String(vehicle.reference_highway_gasoline) : '');
    setRefCityEthanol(vehicle.reference_city_ethanol ? String(vehicle.reference_city_ethanol) : '');
    setRefHighwayEthanol(vehicle.reference_highway_ethanol ? String(vehicle.reference_highway_ethanol) : '');
    setLicensePlate(vehicle.license_plate || '');
    setColor(vehicle.color || '');
    setIsModalOpen(true);
  };

  const handleFuelToggle = (fuel: FuelType) => {
    if (compatibleFuels.includes(fuel)) {
      if (compatibleFuels.length === 1) return;
      setCompatibleFuels(compatibleFuels.filter(f => f !== fuel));
    } else {
      setCompatibleFuels([...compatibleFuels, fuel]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);

    try {
      const payload = {
        user_id: user.id,
        brand,
        model,
        year: Number(year),
        version: version || undefined,
        engine: engine || undefined,
        transmission: transmission || undefined,
        tank_capacity: Number(tankCapacity),
        compatible_fuels: compatibleFuels,
        reference_city_gasoline: refCityGasoline ? Number(refCityGasoline) : null,
        reference_highway_gasoline: refHighwayGasoline ? Number(refHighwayGasoline) : null,
        reference_city_ethanol: refCityEthanol ? Number(refCityEthanol) : null,
        reference_highway_ethanol: refHighwayEthanol ? Number(refHighwayEthanol) : null,
        license_plate: licensePlate.toUpperCase().trim() || undefined,
        color: color || undefined,
        is_active: true,
      };

      if (editingVehicle) {
        await editVehicle(editingVehicle.id, payload);
      } else {
        await addVehicle(payload);
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Failed to save vehicle', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirmVehicle) return;
    setLoading(true);
    try {
      await removeVehicle(deleteConfirmVehicle.id);
      setDeleteConfirmVehicle(null);
    } catch (err) {
      console.error('Failed to delete vehicle', err);
    } finally {
      setLoading(false);
    }
  };

  const popularPresets = INMETRO_VEHICLES_DATABASE.filter(v => v.isPopular).slice(0, 4);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <Car className="w-6 h-6 text-emerald-400" />
            Garagem de Veículos
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Cadastre veículos manualmente ou escolha direto do nosso catálogo Inmetro com médias oficiais já preenchidas.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            onClick={() => setIsCatalogOpen(true)}
            variant="outline"
            className="gap-2 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10 shadow-sm"
          >
            <BookOpen className="w-4 h-4 text-emerald-400" />
            Catálogo Inmetro / PBEV
          </Button>
          <Button onClick={openCreateModal} className="gap-2">
            <Plus className="w-4 h-4" />
            Cadastrar Manual
          </Button>
        </div>
      </div>

      {/* Instant Inmetro Shortcut Banner */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-slate-900 to-slate-900 border border-emerald-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Adição Rápida sem Digitação
            </span>
            <Badge variant="success" className="text-[10px]">
              Tabela Inmetro Integrada
            </Badge>
          </div>
          <h3 className="text-sm font-bold text-white">
            Adicione modelos populares do Brasil em 1 clique
          </h3>
          <p className="text-xs text-slate-400 max-w-xl leading-relaxed">
            Todas as médias oficiais de consumo (cidade e estrada para gasolina e etanol), capacidade do tanque e motorização já vêm configuradas.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {popularPresets.map(preset => (
            <button
              key={preset.id}
              onClick={() => handleQuickAddFromCatalog(preset)}
              disabled={loading}
              className="px-3 py-1.5 rounded-xl bg-slate-950/80 border border-slate-700/80 hover:border-emerald-500 hover:bg-emerald-500/10 text-xs text-slate-200 transition-all font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              {preset.brand} {preset.model}
            </button>
          ))}
        </div>
      </div>

      {/* Vehicle Grid */}
      {vehicles.length === 0 ? (
        <EmptyState
          icon={Car}
          title="Nenhum veículo cadastrado"
          description="Selecione um modelo no catálogo Inmetro acima ou cadastre manualmente para começar a acompanhar seu consumo."
          actionLabel="Abrir Catálogo Inmetro"
          onAction={() => setIsCatalogOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {vehicles.map(v => {
            const isSelected = selectedVehicle?.id === v.id;
            return (
              <Card
                key={v.id}
                className={`p-5 transition-all duration-200 relative overflow-hidden flex flex-col justify-between ${
                  isSelected ? 'border-emerald-500/60 shadow-glow-primary bg-slate-900' : 'border-slate-800'
                }`}
              >
                {isSelected && (
                  <div className="absolute top-0 right-0 bg-emerald-500 text-slate-950 font-bold text-[10px] uppercase tracking-wider px-3 py-0.5 rounded-bl-xl flex items-center gap-1 shadow-sm">
                    <CheckCircle2 className="w-3 h-3" /> Ativo no Painel
                  </div>
                )}

                <div className="space-y-4">
                  {/* Vehicle Title & Plate */}
                  <div className="pr-16">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                        {v.brand}
                      </span>
                      {v.license_plate && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                          {v.license_plate}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-black text-white mt-0.5">
                      {v.model}{' '}
                      <span className="text-slate-400 font-normal text-sm">
                        {v.year}
                      </span>
                    </h3>
                    {v.version && (
                      <p className="text-xs text-slate-400 mt-0.5">{v.version}</p>
                    )}
                  </div>

                  {/* Vehicle Specs Grid */}
                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
                    <div>
                      <span className="text-[10px] uppercase text-slate-500 font-semibold block">Motor</span>
                      <span className="text-slate-200 font-medium">{v.engine || 'Padrão'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-slate-500 font-semibold block">Câmbio</span>
                      <span className="text-slate-200 font-medium">{v.transmission || 'Manual'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-slate-500 font-semibold block">Tanque</span>
                      <span className="text-slate-200 font-medium">{v.tank_capacity} Litros</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-slate-500 font-semibold block">Cor</span>
                      <span className="text-slate-200 font-medium">{v.color || 'Não informada'}</span>
                    </div>
                  </div>

                  {/* Compatible Fuels */}
                  <div>
                    <span className="text-[10px] uppercase text-slate-500 font-semibold block mb-1.5">
                      Combustíveis Compatíveis
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {v.compatible_fuels?.map(fuel => {
                        const info = getFuelTypeInfo(fuel);
                        return (
                          <span
                            key={fuel}
                            className={`text-[10px] font-medium px-2 py-0.5 rounded border ${info.color}`}
                          >
                            {info.label}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Official Reference Consumption Box */}
                  <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/70 text-xs space-y-1.5">
                    <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                      <Shield className="w-3 h-3 text-emerald-400" /> Referência Oficial (Inmetro)
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                      <div>
                        <span className="text-slate-500">Gasolina:</span>{' '}
                        {v.reference_city_gasoline || v.reference_highway_gasoline
                          ? `${v.reference_city_gasoline || '-'} cid / ${v.reference_highway_gasoline || '-'} est`
                          : 'Sem dados'}
                      </div>
                      <div>
                        <span className="text-slate-500">Etanol:</span>{' '}
                        {v.reference_city_ethanol || v.reference_highway_ethanol
                          ? `${v.reference_city_ethanol || '-'} cid / ${v.reference_highway_ethanol || '-'} est`
                          : 'Sem dados'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  {!isSelected ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => selectVehicle(v.id)}
                      className="text-xs flex-1"
                    >
                      Selecionar Veículo
                    </Button>
                  ) : (
                    <div className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5 flex-1">
                      <CheckCircle2 className="w-4 h-4" /> Selecionado
                    </div>
                  )}

                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEditModal(v)}
                      className="w-8 h-8 rounded-lg text-slate-400 hover:text-white"
                      title="Editar veículo"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setDeleteConfirmVehicle(v)}
                      className="w-8 h-8 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                      title="Excluir veículo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Vehicle Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingVehicle ? 'Editar Veículo' : 'Cadastrar Novo Veículo'}
        description="Preencha os dados do veículo e suas médias de referência de consumo oficiais."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Inmetro Auto-fill button */}
          {!editingVehicle && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-semibold text-emerald-300">
                  Deseja preencher automaticamente com dados do Inmetro?
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setIsCatalogOpen(true)}
                className="text-xs border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/20"
              >
                Abrir Catálogo
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Marca"
              placeholder="Ex: Toyota, Honda, Volkswagen"
              value={brand}
              onChange={e => setBrand(e.target.value)}
              required
            />
            <Input
              label="Modelo"
              placeholder="Ex: Corolla, Civic, Polo"
              value={model}
              onChange={e => setModel(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Ano Modelo"
              type="number"
              placeholder="Ex: 2024"
              value={year}
              onChange={e => setYear(Number(e.target.value))}
              required
              min={1950}
              max={2030}
            />
            <Input
              label="Versão"
              placeholder="Ex: Altis 2.0, EXL, Highline"
              value={version}
              onChange={e => setVersion(e.target.value)}
            />
            <Input
              label="Motorização"
              placeholder="Ex: 1.0 TSI, 2.0 Flex"
              value={engine}
              onChange={e => setEngine(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Câmbio"
              placeholder="Ex: Automático, Manual, CVT"
              value={transmission}
              onChange={e => setTransmission(e.target.value)}
            />
            <Input
              label="Capacidade do Tanque (Litros)"
              type="number"
              step="0.5"
              placeholder="Ex: 50"
              value={tankCapacity}
              onChange={e => setTankCapacity(Number(e.target.value))}
              required
              min={10}
              max={300}
            />
            <Input
              label="Placa (Opcional)"
              placeholder="Ex: BRA2E24"
              value={licensePlate}
              onChange={e => setLicensePlate(e.target.value.toUpperCase())}
            />
          </div>

          {/* Compatible Fuel Checkboxes */}
          <div className="space-y-2 pt-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Combustíveis Compatíveis
            </label>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'gasoline' as FuelType, label: 'Gasolina Comum' },
                { id: 'additive_gasoline' as FuelType, label: 'Gasolina Aditivada' },
                { id: 'ethanol' as FuelType, label: 'Etanol' },
                { id: 'diesel' as FuelType, label: 'Diesel' },
                { id: 'cng' as FuelType, label: 'GNV' },
              ].map(f => {
                const active = compatibleFuels.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleFuelToggle(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                      active
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reference Consumption Fields (Section 4) */}
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3 mt-4">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                Referência Oficial de Consumo (Inmetro / Fabricante)
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Permite comparar o consumo medido real do condutor com as referências técnicas do veículo.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <Input
                label="Gasolina - Cidade"
                type="number"
                step="0.1"
                placeholder="Ex: 11.9"
                value={refCityGasoline}
                onChange={e => setRefCityGasoline(e.target.value)}
                helperText="km/L"
              />
              <Input
                label="Gasolina - Estrada"
                type="number"
                step="0.1"
                placeholder="Ex: 14.2"
                value={refHighwayGasoline}
                onChange={e => setRefHighwayGasoline(e.target.value)}
                helperText="km/L"
              />
              <Input
                label="Etanol - Cidade"
                type="number"
                step="0.1"
                placeholder="Ex: 8.3"
                value={refCityEthanol}
                onChange={e => setRefCityEthanol(e.target.value)}
                helperText="km/L"
              />
              <Input
                label="Etanol - Estrada"
                type="number"
                step="0.1"
                placeholder="Ex: 9.8"
                value={refHighwayEthanol}
                onChange={e => setRefHighwayEthanol(e.target.value)}
                helperText="km/L"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(false)}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button type="submit" isLoading={loading}>
              {editingVehicle ? 'Salvar Alterações' : 'Cadastrar Veículo'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Inmetro Catalog Preset Modal */}
      <InmetroCatalogModal
        isOpen={isCatalogOpen}
        onClose={() => setIsCatalogOpen(false)}
        onSelect={handleApplyPreset}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={!!deleteConfirmVehicle}
        onClose={() => setDeleteConfirmVehicle(null)}
        onConfirm={handleDelete}
        title="Excluir Veículo"
        message={`Tem certeza que deseja excluir o veículo ${deleteConfirmVehicle?.brand} ${deleteConfirmVehicle?.model}? Todos os abastecimentos e viagens deste veículo também serão removidos.`}
        confirmText="Sim, Excluir"
        variant="danger"
        isLoading={loading}
      />
    </div>
  );
};
