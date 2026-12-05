import React, { useState } from 'react';
import { useVehicle } from '@/context/VehicleContext';
import { useAuth } from '@/context/AuthContext';
import { Vehicle } from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { InmetroCatalogModal } from '@/components/InmetroCatalogModal';
import { INMETRO_VEHICLES_DATABASE, InmetroVehiclePreset } from '@/data/inmetroVehicles';
import {
  Car,
  Plus,
  Trash2,
  CheckCircle2,
  BookOpen,
  Sparkles,
  Edit2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const Vehicles: React.FC = () => {
  const { vehicles, selectedVehicle, selectVehicle, addVehicle, editVehicle, removeVehicle } = useVehicle();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [deleteConfirmVehicle, setDeleteConfirmVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(false);

  // Simple Vehicle Form State
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [tankCapacity, setTankCapacity] = useState<number>(48);
  const [refGasoline, setRefGasoline] = useState<string>('12.0');
  const [refEthanol, setRefEthanol] = useState<string>('8.5');

  const openCreateModal = () => {
    setEditingVehicle(null);
    setBrand('');
    setModel('');
    setYear(new Date().getFullYear());
    setTankCapacity(48);
    setRefGasoline('12.0');
    setRefEthanol('8.5');
    setIsModalOpen(true);
  };

  const openEditModal = (vehicle: Vehicle) => {
    setEditingVehicle(vehicle);
    setBrand(vehicle.brand);
    setModel(vehicle.model);
    setYear(vehicle.year);
    setTankCapacity(vehicle.tank_capacity);
    setRefGasoline(vehicle.reference_city_gasoline ? String(vehicle.reference_city_gasoline) : '');
    setRefEthanol(vehicle.reference_city_ethanol ? String(vehicle.reference_city_ethanol) : '');
    setIsModalOpen(true);
  };

  const handleQuickAddPreset = async (preset: InmetroVehiclePreset) => {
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
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    try {
      const payload = {
        user_id: user.id,
        brand: brand.trim(),
        model: model.trim(),
        year: Number(year),
        tank_capacity: Number(tankCapacity) || 48,
        compatible_fuels: ['gasoline', 'additive_gasoline', 'ethanol'] as Vehicle['compatible_fuels'],
        reference_city_gasoline: refGasoline ? Number(refGasoline) : null,
        reference_city_ethanol: refEthanol ? Number(refEthanol) : null,
        is_active: true,
      };

      if (editingVehicle) {
        await editVehicle(editingVehicle.id, payload);
      } else {
        await addVehicle(payload);
      }
      setIsModalOpen(false);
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
    } finally {
      setLoading(false);
    }
  };

  const popularPresets = INMETRO_VEHICLES_DATABASE.filter(v => v.isPopular).slice(0, 4);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <Car className="w-5 h-5 text-red-600" />
            Meus Veículos
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Selecione um carro pronto do Inmetro ou cadastre o seu em segundos.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsCatalogOpen(true)}
            className="gap-1.5"
          >
            <BookOpen className="w-4 h-4" />
            Catálogo Inmetro
          </Button>
          <Button size="sm" onClick={openCreateModal} className="gap-1.5">
            <Plus className="w-4 h-4" />
            Novo Carro
          </Button>
        </div>
      </div>

      {/* Quick Inmetro Strip */}
      <Card className="bg-yellow-50 border-yellow-300 p-4 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950">
          <Sparkles className="w-4 h-4 text-red-600" />
          Adicionar em 1 clique (com consumo oficial Inmetro):
        </div>
        <div className="flex flex-wrap gap-2">
          {popularPresets.map(preset => (
            <button
              key={preset.id}
              onClick={() => handleQuickAddPreset(preset)}
              disabled={loading}
              className="px-3 py-1.5 rounded-xl bg-white border border-yellow-400 hover:border-red-500 hover:bg-red-50 text-xs font-bold text-slate-900 transition-colors flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5 text-red-600" />
              {preset.brand} {preset.model}
            </button>
          ))}
        </div>
      </Card>

      {vehicles.length === 0 ? (
        <EmptyState
          icon={Car}
          title="Nenhum veículo cadastrado"
          description="Escolha um modelo no catálogo Inmetro ou cadastre manualmente."
          actionLabel="Abrir Catálogo Inmetro"
          onAction={() => setIsCatalogOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {vehicles.map(v => {
            const isSelected = selectedVehicle?.id === v.id;
            return (
              <Card
                key={v.id}
                className={`p-4 flex flex-col justify-between gap-4 relative ${
                  isSelected ? 'border-2 border-red-600 shadow-md' : 'border-slate-200'
                }`}
              >
                {isSelected && (
                  <span className="absolute top-3 right-3 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-red-600 text-white">
                    Ativo
                  </span>
                )}

                <div className="space-y-1.5 pr-12">
                  <span className="text-[11px] font-extrabold uppercase text-red-600 block">
                    {v.brand}
                  </span>
                  <h3 className="text-lg font-black text-slate-900 leading-tight">
                    {v.model} <span className="text-slate-400 font-semibold text-sm">{v.year}</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tanque: {v.tank_capacity}L • Ref. Gasolina:{' '}
                    <strong>{v.reference_city_gasoline || '-'} km/L</strong>
                    {v.reference_city_ethanol ? ` • Etanol: ${v.reference_city_ethanol} km/L` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  {!isSelected ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        selectVehicle(v.id);
                        navigate('/');
                      }}
                      className="flex-1"
                    >
                      Usar este carro
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => navigate('/')}
                      className="flex-1 gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Ir para Consumo
                    </Button>
                  )}

                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => openEditModal(v)}
                    className="w-8 h-8"
                    title="Editar veículo"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setDeleteConfirmVehicle(v)}
                    className="w-8 h-8 text-red-600 hover:bg-red-50"
                    title="Excluir veículo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Simple Add/Edit Vehicle Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingVehicle ? 'Editar Veículo' : 'Cadastrar Veículo'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Marca"
              placeholder="Ex: Chevrolet, Fiat"
              value={brand}
              onChange={e => setBrand(e.target.value)}
              required
            />
            <Input
              label="Modelo"
              placeholder="Ex: Onix, Argo"
              value={model}
              onChange={e => setModel(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Ano"
              type="number"
              value={year}
              onChange={e => setYear(Number(e.target.value))}
              required
              min={1960}
              max={2030}
            />
            <Input
              label="Tanque (Litros)"
              type="number"
              value={tankCapacity}
              onChange={e => setTankCapacity(Number(e.target.value))}
              required
              min={10}
              max={200}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Consumo Gasolina (km/L)"
              type="number"
              step="0.1"
              placeholder="Ex: 12.5"
              value={refGasoline}
              onChange={e => setRefGasoline(e.target.value)}
            />
            <Input
              label="Consumo Etanol (km/L)"
              type="number"
              step="0.1"
              placeholder="Ex: 8.8"
              value={refEthanol}
              onChange={e => setRefEthanol(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" isLoading={loading}>
              {editingVehicle ? 'Salvar' : 'Cadastrar'}
            </Button>
          </div>
        </form>
      </Modal>

      <InmetroCatalogModal
        isOpen={isCatalogOpen}
        onClose={() => setIsCatalogOpen(false)}
        onSelect={handleQuickAddPreset}
      />

      <ConfirmationModal
        isOpen={!!deleteConfirmVehicle}
        onClose={() => setDeleteConfirmVehicle(null)}
        onConfirm={handleDelete}
        title="Excluir Veículo"
        message={`Tem certeza que deseja excluir ${deleteConfirmVehicle?.brand} ${deleteConfirmVehicle?.model}?`}
        confirmText="Excluir"
        isLoading={loading}
      />
    </div>
  );
};
