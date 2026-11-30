import React, { useState, useEffect } from 'react';
import { useVehicle } from '@/context/VehicleContext';
import { useAuth } from '@/context/AuthContext';
import {
  getRefuelings,
  createRefueling,
  deleteRefueling,
  getFuelStations,
  createFuelStation,
} from '@/services/storageService';
import { Refueling, FuelStation, FuelType } from '@/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  Fuel,
  Plus,
  Trash2,
  MapPin,
  Calendar,
  Gauge,
  DollarSign,
  AlertCircle,
  CheckCircle,
  Crosshair,
  Sparkles,
} from 'lucide-react';
import { formatCurrency, formatDistance, formatLiters, formatDate, getFuelTypeInfo } from '@/lib/utils';
import confetti from 'canvas-confetti';

export const Refuelings: React.FC = () => {
  const { selectedVehicle, vehicles } = useVehicle();
  const { user } = useAuth();

  const [refuelings, setRefuelings] = useState<Refueling[]>([]);
  const [stations, setStations] = useState<FuelStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isStationModalOpen, setIsStationModalOpen] = useState(false);
  const [deleteConfirmRefueling, setDeleteConfirmRefueling] = useState<Refueling | null>(null);

  // Form states for refueling
  const [vehicleId, setVehicleId] = useState(selectedVehicle?.id || '');
  const [fuelType, setFuelType] = useState<FuelType>('gasoline');
  const [stationId, setStationId] = useState<string>('');
  const [dateTime, setDateTime] = useState<string>(
    new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  );
  const [liters, setLiters] = useState<string>('');
  const [totalAmount, setTotalAmount] = useState<string>('');
  const [pricePerLiter, setPricePerLiter] = useState<string>('');
  const [odometer, setOdometer] = useState<string>('');
  const [isFullTank, setIsFullTank] = useState<boolean>(true);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [geoLocating, setGeoLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [notes, setNotes] = useState<string>('');

  // Quick station creation form states
  const [newStationName, setNewStationName] = useState('');
  const [newStationBrand, setNewStationBrand] = useState('Shell');
  const [newStationCity, setNewStationCity] = useState('');
  const [newStationState, setNewStationState] = useState('');

  const loadData = async () => {
    if (!selectedVehicle && vehicles.length === 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const activeVehId = selectedVehicle?.id || vehicles[0]?.id;
      const [refs, stns] = await Promise.all([
        getRefuelings(activeVehId, user?.id),
        getFuelStations(user?.id),
      ]);
      setRefuelings(refs);
      setStations(stns);

      // Pre-fill latest odometer suggestion
      if (refs.length > 0 && !odometer) {
        setOdometer(String(refs[0].odometer + 300));
      }
    } catch (err) {
      console.error('Failed to load refuelings', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    if (selectedVehicle) {
      setVehicleId(selectedVehicle.id);
    }
  }, [selectedVehicle?.id, user?.id]);

  // Automatic calculation between Liters, Total, and Price Per Liter
  const handleLitersChange = (val: string) => {
    setLiters(val);
    const numLiters = parseFloat(val);
    const numTotal = parseFloat(totalAmount);
    if (!isNaN(numLiters) && numLiters > 0 && !isNaN(numTotal) && numTotal > 0) {
      setPricePerLiter((numTotal / numLiters).toFixed(3));
    } else if (!isNaN(numLiters) && numLiters > 0 && pricePerLiter) {
      const numPpl = parseFloat(pricePerLiter);
      if (!isNaN(numPpl) && numPpl > 0) {
        setTotalAmount((numLiters * numPpl).toFixed(2));
      }
    }
  };

  const handleTotalChange = (val: string) => {
    setTotalAmount(val);
    const numTotal = parseFloat(val);
    const numLiters = parseFloat(liters);
    if (!isNaN(numTotal) && numTotal > 0 && !isNaN(numLiters) && numLiters > 0) {
      setPricePerLiter((numTotal / numLiters).toFixed(3));
    }
  };

  const handlePricePerLiterChange = (val: string) => {
    setPricePerLiter(val);
    const numPpl = parseFloat(val);
    const numLiters = parseFloat(liters);
    if (!isNaN(numPpl) && numPpl > 0 && !isNaN(numLiters) && numLiters > 0) {
      setTotalAmount((numLiters * numPpl).toFixed(2));
    }
  };

  // Browser Geolocation API capture
  const handleCaptureLocation = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Geolocalização não é suportada pelo seu navegador.');
      return;
    }
    setGeoLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLatitude(pos.coords.latitude);
        setLongitude(pos.coords.longitude);
        setGeoLocating(false);
      },
      err => {
        setGeoError(`Não foi possível obter localização: ${err.message}`);
        setGeoLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const openCreateModal = () => {
    setVehicleId(selectedVehicle?.id || vehicles[0]?.id || '');
    setFuelType('gasoline');
    setStationId(stations[0]?.id || '');
    setDateTime(new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16));
    setLiters('');
    setTotalAmount('');
    setPricePerLiter('5.99');
    if (refuelings.length > 0) {
      setOdometer(String(refuelings[0].odometer + 400));
    } else if (selectedVehicle?.initial_odometer) {
      setOdometer(String(selectedVehicle.initial_odometer + 400));
    } else {
      setOdometer('');
    }
    setIsFullTank(true);
    setLatitude(null);
    setLongitude(null);
    setGeoError(null);
    setNotes('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);

    try {
      const numLiters = Number(liters);
      const numTotal = Number(totalAmount);
      const calculatedPpl = Number(pricePerLiter) || (numLiters > 0 ? numTotal / numLiters : 0);

      const payload = {
        user_id: user.id,
        vehicle_id: vehicleId,
        fuel_station_id: stationId || null,
        date_time: new Date(dateTime).toISOString(),
        fuel_type: fuelType,
        liters: numLiters,
        total_amount: numTotal,
        price_per_liter: Number(calculatedPpl.toFixed(3)),
        odometer: Number(odometer),
        is_full_tank: isFullTank,
        latitude: latitude,
        longitude: longitude,
        notes: notes || undefined,
      };

      await createRefueling(payload, selectedVehicle || undefined);
      await loadData();
      setIsModalOpen(false);

      if (isFullTank) {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#10b981', '#3b82f6', '#10b981'],
        });
      }
    } catch (err) {
      console.error('Failed to create refueling', err);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickCreateStation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newStationName.trim()) return;

    try {
      const newStn = await createFuelStation({
        user_id: user.id,
        name: newStationName.trim(),
        brand: newStationBrand,
        city: newStationCity || undefined,
        state: newStationState || undefined,
        latitude: latitude,
        longitude: longitude,
      });

      setStations(prev => [...prev, newStn]);
      setStationId(newStn.id);
      setIsStationModalOpen(false);
      setNewStationName('');
      setNewStationCity('');
      setNewStationState('');
    } catch (err) {
      console.error('Failed to create station', err);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirmRefueling) return;
    setSaving(true);
    try {
      await deleteRefueling(deleteConfirmRefueling.id, deleteConfirmRefueling.vehicle_id, selectedVehicle || undefined);
      await loadData();
      setDeleteConfirmRefueling(null);
    } catch (err) {
      console.error('Failed to delete refueling', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <Fuel className="w-6 h-6 text-emerald-400" />
            Registro de Abastecimentos
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Lance cada parada no posto. Abastecimentos parciais são permitidos e somados automaticamente ao fechar o tanque.
          </p>
        </div>
        <Button onClick={openCreateModal} className="gap-2">
          <Plus className="w-4 h-4" />
          Novo Abastecimento
        </Button>
      </div>

      {/* Info Banner: Tanque Cheio Methodology */}
      <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-start gap-3">
        <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-emerald-200">
            Como funciona o cálculo de consumo no AutoFuel:
          </p>
          <p className="text-slate-300 leading-relaxed">
            Para garantir precisão máxima sem estimativas, o consumo é medido sempre que você <strong>completa o tanque</strong>.
            Se você fizer um abastecimento parcial (sem encher), os litros e custos ficarão acumulados e serão somados
            exatamente na próxima vez que você encher o tanque!
          </p>
        </div>
      </div>

      {/* Refuelings List */}
      {refuelings.length === 0 ? (
        <EmptyState
          icon={Fuel}
          title="Nenhum abastecimento registrado"
          description="Registre o primeiro abastecimento com o tanque cheio para iniciar o ciclo de medição do veículo."
          actionLabel="Registrar Abastecimento"
          onAction={openCreateModal}
        />
      ) : (
        <div className="space-y-3">
          {refuelings.map(r => {
            const fuelInfo = getFuelTypeInfo(r.fuel_type);
            const station = stations.find(s => s.id === r.fuel_station_id) || r.fuel_station;

            return (
              <Card
                key={r.id}
                className="p-4 border-slate-800 hover:border-slate-700/80 transition-colors"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  {/* Left: Fuel type & station details */}
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0 text-emerald-400">
                      <Fuel className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${fuelInfo.color}`}>
                          {fuelInfo.label}
                        </span>
                        {r.is_full_tank ? (
                          <Badge variant="success" className="text-[10px]">
                            Tanque Cheio
                          </Badge>
                        ) : (
                          <Badge variant="warning" className="text-[10px]">
                            Abastecimento Parcial
                          </Badge>
                        )}
                        <span className="text-xs text-slate-400 font-mono flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDate(r.date_time, true)}
                        </span>
                      </div>

                      <div className="text-sm font-bold text-white flex items-center gap-2">
                        <span>{station ? station.name : 'Posto não especificado'}</span>
                        {station?.city && (
                          <span className="text-xs text-slate-400 font-normal">
                            ({station.city}/{station.state || 'BR'})
                          </span>
                        )}
                      </div>

                      {r.notes && (
                        <p className="text-xs text-slate-400 italic">"{r.notes}"</p>
                      )}
                    </div>
                  </div>

                  {/* Right: Numbers (Liters, Price, Odometer, Total) */}
                  <div className="flex items-center justify-between md:justify-end gap-6 pt-2 md:pt-0 border-t md:border-t-0 border-slate-800/60">
                    <div className="text-left md:text-right">
                      <div className="text-xs text-slate-400">Litros / Preço</div>
                      <div className="text-sm font-mono font-semibold text-slate-200">
                        {formatLiters(r.liters)}{' '}
                        <span className="text-xs text-slate-400">
                          ({formatCurrency(r.price_per_liter)}/L)
                        </span>
                      </div>
                    </div>

                    <div className="text-left md:text-right">
                      <div className="text-xs text-slate-400">Hodômetro</div>
                      <div className="text-sm font-mono font-semibold text-slate-200">
                        {formatDistance(r.odometer)}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs text-slate-400">Valor Pago</div>
                      <div className="text-base font-black text-emerald-400 font-mono">
                        {formatCurrency(r.total_amount)}
                      </div>
                    </div>

                    {/* Delete action */}
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setDeleteConfirmRefueling(r)}
                      className="w-8 h-8 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                      title="Excluir registro"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Register Refueling Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Registrar Novo Abastecimento"
        description="Lance as informações do cupom fiscal ou bomba de combustível."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Veículo"
              value={vehicleId}
              onChange={e => setVehicleId(e.target.value)}
              required
            >
              {vehicles.map(v => (
                <option key={v.id} value={v.id} className="bg-slate-900">
                  {v.brand} {v.model} ({v.license_plate || v.year})
                </option>
              ))}
            </Select>

            <Select
              label="Tipo de Combustível"
              value={fuelType}
              onChange={e => setFuelType(e.target.value as FuelType)}
              required
            >
              <option value="gasoline" className="bg-slate-900">Gasolina Comum</option>
              <option value="additive_gasoline" className="bg-slate-900">Gasolina Aditivada</option>
              <option value="ethanol" className="bg-slate-900">Etanol (Álcool)</option>
              <option value="diesel" className="bg-slate-900">Diesel</option>
              <option value="cng" className="bg-slate-900">GNV</option>
              <option value="other" className="bg-slate-900">Outro</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Posto de Combustível
                </label>
                <button
                  type="button"
                  onClick={() => setIsStationModalOpen(true)}
                  className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Cadastrar novo posto
                </button>
              </div>
              <Select
                value={stationId}
                onChange={e => setStationId(e.target.value)}
              >
                <option value="" className="bg-slate-900">Selecione o Posto (Opcional)</option>
                {stations.map(s => (
                  <option key={s.id} value={s.id} className="bg-slate-900">
                    {s.name} {s.city ? `(${s.city})` : ''}
                  </option>
                ))}
              </Select>
            </div>

            <Input
              label="Data e Hora"
              type="datetime-local"
              value={dateTime}
              onChange={e => setDateTime(e.target.value)}
              required
            />
          </div>

          {/* Liters, Total and Price Per Liter */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-950/80 border border-slate-800">
            <Input
              label="Litros Abastecidos"
              type="number"
              step="0.01"
              placeholder="Ex: 45.50"
              value={liters}
              onChange={e => handleLitersChange(e.target.value)}
              required
              helperText="Volume no bico da bomba"
            />
            <Input
              label="Total Pago (R$)"
              type="number"
              step="0.01"
              placeholder="Ex: 272.55"
              value={totalAmount}
              onChange={e => handleTotalChange(e.target.value)}
              required
              helperText="Valor total no cupom"
            />
            <Input
              label="Preço por Litro (R$/L)"
              type="number"
              step="0.001"
              placeholder="Ex: 5.99"
              value={pricePerLiter}
              onChange={e => handlePricePerLiterChange(e.target.value)}
              helperText="Calculado automaticamente"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Hodômetro Atual (km)"
              type="number"
              placeholder="Ex: 19850"
              value={odometer}
              onChange={e => setOdometer(e.target.value)}
              required
              helperText="Quilometragem exibida no painel"
            />

            {/* Full Tank Toggle */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                O Tanque Foi Completado? (Tanque Cheio)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsFullTank(true)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                    isFullTank
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500 shadow-sm'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  Sim (Até o desarmar da bomba)
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullTank(false)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                    !isFullTank
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500 shadow-sm'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  Não (Abastecimento Parcial)
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                {isFullTank
                  ? 'Garante o fechamento do ciclo de consumo com precisão.'
                  : 'Ficará acumulado até o próximo abastecimento completo.'}
              </p>
            </div>
          </div>

          {/* Location Button */}
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-400" />
              <div className="text-xs">
                <p className="font-semibold text-slate-200">Localização GPS do Abastecimento</p>
                <p className="text-[11px] text-slate-400">
                  {latitude && longitude
                    ? `Coordenadas: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
                    : 'Opcional. Clique para capturar a posição atual.'}
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleCaptureLocation}
              isLoading={geoLocating}
              className="gap-1.5 text-xs"
            >
              <Crosshair className="w-3.5 h-3.5" />
              {latitude ? 'Atualizar Local' : 'Obter GPS'}
            </Button>
          </div>
          {geoError && <p className="text-xs text-rose-400">{geoError}</p>}

          <Input
            label="Observações (Opcional)"
            placeholder="Ex: Calibrado os pneus com 32 PSI, ar ligado na estrada"
            value={notes}
            onChange={e => setNotes(e.target.value)}
          />

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button type="submit" isLoading={saving}>
              Salvar Abastecimento
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quick Add Fuel Station Modal */}
      <Modal
        isOpen={isStationModalOpen}
        onClose={() => setIsStationModalOpen(false)}
        title="Cadastrar Novo Posto de Gasolina"
        size="md"
      >
        <form onSubmit={handleQuickCreateStation} className="space-y-4">
          <Input
            label="Nome do Posto"
            placeholder="Ex: Posto Ipiranga Rodoanel"
            value={newStationName}
            onChange={e => setNewStationName(e.target.value)}
            required
          />

          <Select
            label="Bandeira"
            value={newStationBrand}
            onChange={e => setNewStationBrand(e.target.value)}
          >
            <option value="Shell" className="bg-slate-900">Shell</option>
            <option value="Ipiranga" className="bg-slate-900">Ipiranga</option>
            <option value="Petrobras / Vibra" className="bg-slate-900">Petrobras / Vibra</option>
            <option value="Ale" className="bg-slate-900">Ale</option>
            <option value="Branca / Outra" className="bg-slate-900">Bandeira Branca / Outra</option>
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Cidade"
              placeholder="Ex: São Paulo"
              value={newStationCity}
              onChange={e => setNewStationCity(e.target.value)}
            />
            <Input
              label="Estado (UF)"
              placeholder="Ex: SP"
              value={newStationState}
              onChange={e => setNewStationState(e.target.value.toUpperCase())}
              maxLength={2}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsStationModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit">Cadastrar e Selecionar</Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmationModal
        isOpen={!!deleteConfirmRefueling}
        onClose={() => setDeleteConfirmRefueling(null)}
        onConfirm={handleDelete}
        title="Excluir Abastecimento"
        message="Tem certeza que deseja excluir este abastecimento? Os ciclos de consumo tanque-cheio serão recalculados automaticamente."
        confirmText="Sim, Excluir"
        variant="danger"
        isLoading={saving}
      />
    </div>
  );
};
