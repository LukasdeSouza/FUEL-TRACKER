import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useVehicle } from '@/context/VehicleContext';
import {
  getRefuelings,
  createRefueling,
  deleteRefueling,
} from '@/services/storageService';
import { FuelType, Refueling } from '@/types';
import {
  formatConsumption,
  formatCurrency,
  formatDate,
  formatDistance,
  formatLiters,
  formatNumber,
  getFuelTypeInfo,
} from '@/lib/utils';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { MovementGpsBanner } from '@/components/MovementGpsBanner';
import { InmetroCatalogModal } from '@/components/InmetroCatalogModal';
import { INMETRO_VEHICLES_DATABASE, InmetroVehiclePreset } from '@/data/inmetroVehicles';
import {
  Car,
  CheckCircle2,
  Fuel,
  Gauge,
  Plus,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Zap,
  AlertTriangle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const FUEL_OPTIONS: { value: FuelType; label: string }[] = [
  { value: 'gasoline', label: 'Gasolina' },
  { value: 'additive_gasoline', label: 'Aditivada' },
  { value: 'ethanol', label: 'Etanol' },
  { value: 'diesel', label: 'Diesel' },
];

const CASH_PRESETS = [50, 100, 150, 200];
const KM_PRESETS = [100, 200, 300, 400];

function extractDistanceFromRefueling(
  ref: Refueling,
  prevRef?: Refueling
): number {
  if (ref.notes) {
    const match = ref.notes.match(/\[km:([\d.]+)\]/);
    if (match) {
      return parseFloat(match[1]) || 0;
    }
  }
  if (prevRef && ref.odometer > prevRef.odometer) {
    return Number((ref.odometer - prevRef.odometer).toFixed(1));
  }
  return 0;
}

function cleanNotes(notes?: string): string {
  if (!notes) return '';
  return notes.replace(/\[km:[\d.]+\]\s*/g, '').trim();
}

export const SimpleHome: React.FC = () => {
  const { user } = useAuth();
  const { selectedVehicle, vehicles, addVehicle } = useVehicle();
  const navigate = useNavigate();

  const [refuelings, setRefuelings] = useState<Refueling[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Refueling | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Fill-up form state
  const [fuelType, setFuelType] = useState<FuelType>('gasoline');
  const [totalAmount, setTotalAmount] = useState<string>('');
  const [pricePerLiter, setPricePerLiter] = useState<string>(() => {
    return localStorage.getItem('autofuel_last_price_gasoline') || '5.89';
  });
  const [liters, setLiters] = useState<string>('');
  const [isFullTank, setIsFullTank] = useState<boolean>(false);

  // Distance mode: 'km' (how many km walked) vs 'odometer'
  const [distanceMode, setDistanceMode] = useState<'km' | 'odometer'>('km');
  const [distanceInput, setDistanceInput] = useState<string>('');
  const [odometerInput, setOdometerInput] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  // Load refuelings for active vehicle
  const loadRefuelings = async () => {
    if (!selectedVehicle) {
      setRefuelings([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await getRefuelings(selectedVehicle.id, user?.id);
      setRefuelings(data);
    } catch (err) {
      console.error('Erro ao carregar abastecimentos', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRefuelings();
  }, [selectedVehicle?.id, user?.id]);

  // Remember last price when changing fuel type
  useEffect(() => {
    const savedPrice = localStorage.getItem(`autofuel_last_price_${fuelType}`);
    if (savedPrice) {
      setPricePerLiter(savedPrice);
      const cash = parseFloat(totalAmount);
      const price = parseFloat(savedPrice);
      if (cash > 0 && price > 0) {
        setLiters((cash / price).toFixed(2));
      }
    }
  }, [fuelType]);

  // Smart 2-of-3 calculation handlers
  const handleCashChange = (val: string) => {
    setTotalAmount(val);
    const cash = parseFloat(val);
    const price = parseFloat(pricePerLiter);
    const lit = parseFloat(liters);

    if (cash > 0 && price > 0) {
      setLiters((cash / price).toFixed(2));
    } else if (cash > 0 && lit > 0) {
      setPricePerLiter((cash / lit).toFixed(2));
    } else if (!val) {
      setLiters('');
    }
  };

  const handlePriceChange = (val: string) => {
    setPricePerLiter(val);
    const price = parseFloat(val);
    const cash = parseFloat(totalAmount);
    const lit = parseFloat(liters);

    if (cash > 0 && price > 0) {
      setLiters((cash / price).toFixed(2));
    } else if (lit > 0 && price > 0) {
      setTotalAmount((lit * price).toFixed(2));
    }
  };

  const handleLitersChange = (val: string) => {
    setLiters(val);
    const lit = parseFloat(val);
    const price = parseFloat(pricePerLiter);
    const cash = parseFloat(totalAmount);

    if (lit > 0 && price > 0) {
      setTotalAmount((lit * price).toFixed(2));
    } else if (lit > 0 && cash > 0) {
      setPricePerLiter((cash / lit).toFixed(2));
    } else if (!val) {
      setTotalAmount('');
    }
  };

  const handleCashPreset = (amount: number) => {
    setIsFullTank(false);
    handleCashChange(String(amount));
  };

  const handleFullTankPreset = () => {
    if (!selectedVehicle) return;
    setIsFullTank(true);
    const tankCap = selectedVehicle.tank_capacity || 45;
    const price = parseFloat(pricePerLiter) || 5.89;
    setLiters(String(tankCap));
    setTotalAmount((tankCap * price).toFixed(2));
  };

  // Compute chronological distances & consumptions for history
  const enrichedHistory = useMemo(() => {
    const asc = [...refuelings].sort(
      (a, b) => new Date(a.date_time).getTime() - new Date(b.date_time).getTime()
    );

    const items = asc.map((ref, idx) => {
      const prev = idx > 0 ? asc[idx - 1] : undefined;
      const distKm = extractDistanceFromRefueling(ref, prev);
      const consumption =
        distKm > 0 && ref.liters > 0 ? distKm / Number(ref.liters) : null;
      const costPerKm =
        distKm > 0 && ref.total_amount > 0 ? Number(ref.total_amount) / distKm : null;

      return {
        ...ref,
        distKm,
        consumption,
        costPerKm,
      };
    });

    return items.reverse(); // newest first
  }, [refuelings]);

  const lastOdometer = useMemo(() => {
    if (refuelings.length === 0) return selectedVehicle?.initial_odometer || 0;
    return Math.max(...refuelings.map(r => Number(r.odometer) || 0));
  }, [refuelings, selectedVehicle]);

  // Overall summary KPIs
  const summary = useMemo(() => {
    const withDist = enrichedHistory.filter(i => i.distKm > 0);
    const totalDist = withDist.reduce((acc, i) => acc + i.distKm, 0);
    const totalLitersMeasured = withDist.reduce((acc, i) => acc + Number(i.liters), 0);
    const totalCostMeasured = withDist.reduce((acc, i) => acc + Number(i.total_amount), 0);

    const totalAllSpent = refuelings.reduce((acc, r) => acc + Number(r.total_amount), 0);
    const totalAllLiters = refuelings.reduce((acc, r) => acc + Number(r.liters), 0);

    const avgConsumption =
      totalDist > 0 && totalLitersMeasured > 0
        ? totalDist / totalLitersMeasured
        : 0;
    const avgCostPerKm =
      totalDist > 0 && totalCostMeasured > 0 ? totalCostMeasured / totalDist : 0;

    return {
      avgConsumption,
      avgCostPerKm,
      totalDist,
      totalAllSpent,
      totalAllLiters,
      measuredCount: withDist.length,
    };
  }, [enrichedHistory, refuelings]);

  // Reference consumption for active vehicle & selected fuel
  const getReferenceKml = (fuel: FuelType) => {
    if (!selectedVehicle) return null;
    if (fuel === 'ethanol') {
      return selectedVehicle.reference_city_ethanol || selectedVehicle.reference_highway_ethanol || null;
    }
    return selectedVehicle.reference_city_gasoline || selectedVehicle.reference_highway_gasoline || null;
  };

  const activeReferenceKml = getReferenceKml(fuelType);

  // Live preview distance from inputs
  const previewDistanceKm = useMemo(() => {
    if (distanceMode === 'km') {
      return parseFloat(distanceInput) || 0;
    }
    const odo = parseFloat(odometerInput) || 0;
    return odo > lastOdometer ? Number((odo - lastOdometer).toFixed(1)) : 0;
  }, [distanceMode, distanceInput, odometerInput, lastOdometer]);

  const previewLiters = parseFloat(liters) || 0;
  const previewCash = parseFloat(totalAmount) || 0;
  const previewConsumption =
    previewDistanceKm > 0 && previewLiters > 0
      ? previewDistanceKm / previewLiters
      : 0;
  const previewCostPerKm =
    previewDistanceKm > 0 && previewCash > 0
      ? previewCash / previewDistanceKm
      : 0;

  const handleApplyGpsKm = (km: number) => {
    setDistanceMode('km');
    setDistanceInput(String(km));
  };

  const handleAddPresetVehicle = async (preset: InmetroVehiclePreset) => {
    if (!user) return;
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
  };

  const handleSaveRefueling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedVehicle) return;
    setFormError(null);
    setSaveSuccessMsg(null);

    const cashVal = parseFloat(totalAmount);
    const priceVal = parseFloat(pricePerLiter);
    const litersVal = parseFloat(liters);

    if (!cashVal || cashVal <= 0 || !litersVal || litersVal <= 0 || !priceVal || priceVal <= 0) {
      setFormError('Informe quanto pagou (R$) e o preço por litro ou litros.');
      return;
    }

    let kmDriven = 0;
    let nextOdometer = lastOdometer;

    if (distanceMode === 'km') {
      kmDriven = parseFloat(distanceInput) || 0;
      nextOdometer = Number((lastOdometer + kmDriven).toFixed(1));
    } else {
      const odoVal = parseFloat(odometerInput);
      if (isNaN(odoVal) || odoVal < 0) {
        setFormError('Informe um odômetro válido.');
        return;
      }
      if (lastOdometer > 0 && odoVal < lastOdometer) {
        setFormError(`O odômetro atual não pode ser menor que o anterior (${lastOdometer} km).`);
        return;
      }
      kmDriven = lastOdometer > 0 ? Number((odoVal - lastOdometer).toFixed(1)) : 0;
      nextOdometer = odoVal;
    }

    setSaving(true);
    try {
      localStorage.setItem(`autofuel_last_price_${fuelType}`, priceVal.toFixed(2));

      await createRefueling(
        {
          user_id: user.id,
          vehicle_id: selectedVehicle.id,
          fuel_type: fuelType,
          date_time: new Date().toISOString(),
          liters: Number(litersVal.toFixed(2)),
          total_amount: Number(cashVal.toFixed(2)),
          price_per_liter: Number(priceVal.toFixed(2)),
          odometer: nextOdometer,
          is_full_tank: isFullTank,
          notes: kmDriven > 0 ? `[km:${kmDriven}]` : undefined,
        },
        selectedVehicle
      );

      // Reset inputs nicely while keeping price/L for next time
      setTotalAmount('');
      setLiters('');
      setDistanceInput('');
      setOdometerInput('');
      setIsFullTank(false);
      setSaveSuccessMsg(
        kmDriven > 0
          ? `Salvo! Consumo registrado: ${formatNumber(kmDriven / litersVal, 1)} km/L`
          : 'Abastecimento salvo!'
      );
      await loadRefuelings();
    } catch (err) {
      console.error(err);
      setFormError('Não foi possível salvar o abastecimento.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !selectedVehicle) return;
    await deleteRefueling(deleteTarget.id, selectedVehicle.id, selectedVehicle);
    setDeleteTarget(null);
    await loadRefuelings();
  };

  // No vehicle yet: ultra-clean 1-tap onboarding
  if (!selectedVehicle) {
    const popular = INMETRO_VEHICLES_DATABASE.filter(v => v.isPopular).slice(0, 6);

    return (
      <div className="space-y-5">
        <MovementGpsBanner onApplyDistanceKm={handleApplyGpsKm} />

        <Card className="border-2 border-red-200 bg-white p-6 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-red-600 text-white flex items-center justify-center mx-auto shadow-md shadow-red-600/20">
            <Car className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-black text-slate-900">
              Qual é o seu carro?
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Escolha em 1 clique para já sabermos o consumo esperado do veículo ou cadastre manualmente.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-left">
            {popular.map(preset => (
              <button
                key={preset.id}
                onClick={() => handleAddPresetVehicle(preset)}
                className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-yellow-50 hover:border-yellow-400 transition-all group"
              >
                <span className="text-[10px] font-extrabold uppercase text-red-600 block">
                  {preset.brand}
                </span>
                <span className="text-sm font-bold text-slate-900 block">
                  {preset.model}
                </span>
                <span className="text-[11px] text-slate-500 block truncate">
                  {preset.reference_city_gasoline || '-'} km/L (Inmetro)
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            <Button onClick={() => setIsCatalogOpen(true)} className="w-full sm:w-auto gap-2">
              <Sparkles className="w-4 h-4" />
              Buscar outro modelo (70+ carros)
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate('/vehicles')}
              className="w-full sm:w-auto"
            >
              Cadastrar manualmente
            </Button>
          </div>
        </Card>

        <InmetroCatalogModal
          isOpen={isCatalogOpen}
          onClose={() => setIsCatalogOpen(false)}
          onSelect={handleAddPresetVehicle}
        />
      </div>
    );
  }

  // Compare overall average against vehicle reference
  const referenceForSummary =
    selectedVehicle.reference_city_gasoline ||
    selectedVehicle.reference_city_ethanol ||
    null;
  const diffPercent =
    summary.avgConsumption > 0 && referenceForSummary
      ? ((summary.avgConsumption - referenceForSummary) / referenceForSummary) * 100
      : null;

  return (
    <div className="space-y-5">
      {/* 1. Smart Movement & GPS Location Prompt */}
      <MovementGpsBanner
        vehicleId={selectedVehicle.id}
        onApplyDistanceKm={handleApplyGpsKm}
      />

      {/* 2. Hero Consumption Card (White + Red/Yellow accents) */}
      <Card className="border-2 border-red-100 bg-white overflow-hidden p-0">
        <div className="bg-red-600 text-white px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Car className="w-4 h-4 text-yellow-300 shrink-0" />
            <span className="font-extrabold text-sm truncate">
              {selectedVehicle.brand} {selectedVehicle.model} {selectedVehicle.year}
            </span>
          </div>
          {referenceForSummary && (
            <span className="text-[11px] font-bold bg-yellow-400 text-slate-950 px-2.5 py-0.5 rounded-full shrink-0">
              Inmetro: {formatNumber(referenceForSummary, 1)} km/L
            </span>
          )}
        </div>

        <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 items-center">
          <div className="col-span-2 sm:col-span-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Seu Consumo Real
            </span>
            <p className="text-3xl font-black text-slate-900 mt-0.5">
              {summary.avgConsumption > 0 ? (
                <>
                  {formatNumber(summary.avgConsumption, 1)}{' '}
                  <span className="text-sm font-bold text-red-600">km/L</span>
                </>
              ) : (
                <span className="text-lg font-bold text-slate-400">-- km/L</span>
              )}
            </p>
            {diffPercent !== null && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-bold mt-1 px-2 py-0.5 rounded-full ${
                  diffPercent >= -5
                    ? 'bg-yellow-100 text-amber-900'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                {diffPercent >= 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {diffPercent >= 0 ? '+' : ''}
                {diffPercent.toFixed(0)}% vs fábrica
              </span>
            )}
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Custo por Km
            </span>
            <p className="text-xl font-black text-slate-900 mt-0.5">
              {summary.avgCostPerKm > 0
                ? formatCurrency(summary.avgCostPerKm)
                : 'R$ --'}
            </p>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Km Rodados
            </span>
            <p className="text-xl font-black text-slate-900 mt-0.5">
              {formatNumber(summary.totalDist, 0)} <span className="text-xs font-semibold text-slate-500">km</span>
            </p>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Total Pago
            </span>
            <p className="text-xl font-black text-slate-900 mt-0.5">
              {formatCurrency(summary.totalAllSpent)}
            </p>
          </div>
        </div>
      </Card>

      {/* 3. Ultra-Simple Fill-Up Card */}
      <Card className="bg-white border border-slate-200 p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-red-600 text-white flex items-center justify-center">
                <Fuel className="w-4 h-4" />
              </span>
              Calcular / Registrar Abastecimento
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Preencha quanto pagou, o preço ou litros e quantos km rodou.
            </p>
          </div>
          {vehicles.length > 1 && (
            <button
              type="button"
              onClick={() => navigate('/vehicles')}
              className="text-xs font-bold text-red-600 hover:underline"
            >
              Trocar carro
            </button>
          )}
        </div>

        <form onSubmit={handleSaveRefueling} className="space-y-4">
          {/* Fuel selector pills */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
              1. Combustível
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FUEL_OPTIONS.map(opt => {
                const active = fuelType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFuelType(opt.value)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                      active
                        ? 'bg-red-600 text-white border-red-600 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-red-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cash Paid + Quick Fill Options */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
              2. Quanto pagou (R$) e Preço / Litros
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                  Valor pago (R$)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Ex: 150,00"
                  value={totalAmount}
                  onChange={e => handleCashChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base font-bold text-slate-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
              </div>

              <div>
                <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                  Preço por Litro (R$)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Ex: 5,89"
                  value={pricePerLiter}
                  onChange={e => handlePriceChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base font-bold text-slate-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
              </div>

              <div>
                <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                  Litros (L) — automático
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Ex: 25,47"
                  value={liters}
                  onChange={e => handleLitersChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-yellow-50/60 px-3.5 py-2.5 text-base font-bold text-slate-900 focus:border-yellow-500 focus:outline-none focus:ring-2 focus:ring-yellow-400/30"
                />
              </div>
            </div>

            {/* Quick cash fill presets */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-slate-400 font-medium mr-1">
                Atalhos:
              </span>
              {CASH_PRESETS.map(val => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleCashPreset(val)}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-yellow-100 hover:bg-yellow-200 text-amber-950 border border-yellow-300 transition-colors"
                >
                  R$ {val}
                </button>
              ))}
              <button
                type="button"
                onClick={handleFullTankPreset}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                  isFullTank
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200'
                }`}
              >
                Tanque Cheio ({selectedVehicle.tank_capacity}L)
              </button>
            </div>
          </div>

          {/* Km Driven / Odometer */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                3. Quantos km rodou?
              </label>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setDistanceMode('km')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    distanceMode === 'km'
                      ? 'bg-white text-red-600 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Km rodados
                </button>
                <button
                  type="button"
                  onClick={() => setDistanceMode('odometer')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    distanceMode === 'odometer'
                      ? 'bg-white text-red-600 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Odômetro
                </button>
              </div>
            </div>

            {distanceMode === 'km' ? (
              <>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  placeholder="Ex: 250 km rodados com esse combustível"
                  value={distanceInput}
                  onChange={e => setDistanceInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base font-bold text-slate-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-400 font-medium mr-1">
                    Atalhos:
                  </span>
                  {KM_PRESETS.map(km => (
                    <button
                      key={km}
                      type="button"
                      onClick={() => setDistanceInput(String(km))}
                      className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 hover:bg-yellow-100 text-slate-700 border border-slate-200 transition-colors"
                    >
                      {km} km
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div>
                <input
                  type="number"
                  step="1"
                  min="0"
                  placeholder={`Maior que ${lastOdometer} km`}
                  value={odometerInput}
                  onChange={e => setOdometerInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base font-bold text-slate-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Último odômetro registrado: <strong>{formatNumber(lastOdometer, 0)} km</strong>
                  {previewDistanceKm > 0 && (
                    <span className="text-red-600 font-bold ml-2">
                      (+{formatNumber(previewDistanceKm, 1)} km rodados)
                    </span>
                  )}
                </p>
              </div>
            )}
          </div>

          {/* Live Consumption Preview Strip (Yellow/White) */}
          {previewConsumption > 0 && (
            <div className="rounded-xl bg-yellow-50 border-2 border-yellow-400 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-yellow-400 text-slate-950 flex items-center justify-center shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase text-amber-900 block">
                    Consumo Estimado Agora
                  </span>
                  <p className="text-base font-black text-slate-900">
                    {formatNumber(previewConsumption, 1)} km/L{' '}
                    <span className="text-xs font-semibold text-slate-600">
                      • {formatCurrency(previewCostPerKm)} / km
                    </span>
                  </p>
                </div>
              </div>

              {activeReferenceKml && (
                <Badge
                  variant={
                    previewConsumption >= activeReferenceKml * 0.9
                      ? 'warning'
                      : 'danger'
                  }
                >
                  {previewConsumption >= activeReferenceKml * 0.9
                    ? `Dentro do esperado (${activeReferenceKml} km/L)`
                    : `Abaixo do veículo (${activeReferenceKml} km/L)`}
                </Badge>
              )}
            </div>
          )}

          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {formError}
            </div>
          )}

          {saveSuccessMsg && (
            <div className="p-3 rounded-xl bg-yellow-50 border border-yellow-300 text-amber-950 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-red-600 shrink-0" />
              {saveSuccessMsg}
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            className="w-full gap-2 text-base"
            isLoading={saving}
          >
            <Plus className="w-5 h-5" />
            Salvar Abastecimento
          </Button>
        </form>
      </Card>

      {/* 4. Simple Refueling History */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
            Histórico ({enrichedHistory.length})
          </h3>
        </div>

        {loading ? (
          <div className="text-center py-8 text-xs text-slate-400">
            Carregando histórico...
          </div>
        ) : enrichedHistory.length === 0 ? (
          <Card className="p-6 text-center text-xs text-slate-500 border-dashed">
            Nenhum abastecimento registrado para {selectedVehicle.brand} {selectedVehicle.model} ainda.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {enrichedHistory.map(item => {
              const fuelInfo = getFuelTypeInfo(item.fuel_type);
              const noteText = cleanNotes(item.notes);

              return (
                <Card
                  key={item.id}
                  className="p-4 flex items-center justify-between gap-3 hover:border-red-200"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${fuelInfo.color}`}
                      >
                        {fuelInfo.label}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">
                        {formatDate(item.date_time)}
                      </span>
                      {item.is_full_tank && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                          Tanque Cheio
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-base font-black text-slate-900">
                        {formatCurrency(item.total_amount)}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatLiters(item.liters)} ({formatCurrency(item.price_per_liter)}/L)
                      </span>
                    </div>

                    <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                      {item.distKm > 0 ? (
                        <span className="font-semibold text-slate-700">
                          Rodou {formatDistance(item.distKm)}
                        </span>
                      ) : (
                        <span>Odômetro: {formatNumber(item.odometer, 0)} km</span>
                      )}
                      {noteText && <span className="text-slate-400">• {noteText}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.consumption ? (
                      <div className="text-right px-3 py-1.5 rounded-xl bg-yellow-100 border border-yellow-300">
                        <span className="text-sm font-black text-slate-950 block leading-tight">
                          {formatNumber(item.consumption, 1)} km/L
                        </span>
                        {item.costPerKm && (
                          <span className="text-[10px] font-bold text-amber-900 block">
                            {formatCurrency(item.costPerKm)}/km
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="text-right px-2.5 py-1 rounded-xl bg-slate-100 text-[11px] font-semibold text-slate-500">
                        Marco inicial
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Excluir abastecimento"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmationModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Excluir abastecimento?"
        message="Tem certeza que deseja remover este registro?"
        confirmText="Excluir"
      />
    </div>
  );
};
