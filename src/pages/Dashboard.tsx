import React, { useState, useEffect } from 'react';
import { useVehicle } from '@/context/VehicleContext';
import { useAuth } from '@/context/AuthContext';
import { getRefuelings, getCycles } from '@/services/storageService';
import { calculateConsumptionCycles } from '@/services/consumptionCalculator';
import { Refueling, ConsumptionCycle, AnomalyReport } from '@/types';
import {
  formatCurrency,
  formatDistance,
  formatLiters,
  formatConsumption,
  formatDate,
  getFuelTypeInfo,
  getConfidenceBadge,
} from '@/lib/utils';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { InmetroCatalogModal } from '@/components/InmetroCatalogModal';
import { INMETRO_VEHICLES_DATABASE, InmetroVehiclePreset } from '@/data/inmetroVehicles';
import {
  Gauge,
  DollarSign,
  Fuel,
  Route,
  AlertTriangle,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Layers,
  ChevronRight,
  ShieldCheck,
  Plus,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Legend,
  ReferenceLine,
} from 'recharts';
import { useNavigate } from 'react-router-dom';

export const Dashboard: React.FC = () => {
  const { selectedVehicle, vehicles, addVehicle } = useVehicle();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [refuelings, setRefuelings] = useState<Refueling[]>([]);
  const [cycles, setCycles] = useState<ConsumptionCycle[]>([]);
  const [anomalies, setAnomalies] = useState<AnomalyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (!selectedVehicle) {
        setRefuelings([]);
        setCycles([]);
        setAnomalies([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const refs = await getRefuelings(selectedVehicle.id, user?.id);
        const { cycles: computedCycles, anomalies: detectedAnomalies } = calculateConsumptionCycles(
          refs,
          selectedVehicle
        );
        setRefuelings(refs);
        setCycles(computedCycles);
        setAnomalies(detectedAnomalies);
      } catch (err) {
        console.error('Error loading dashboard data', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [selectedVehicle?.id, user?.id]);

  const handleAddPresetFromDashboard = async (preset: InmetroVehiclePreset) => {
    if (!user) return;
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
    } catch (e) {
      console.error('Error adding vehicle preset', e);
    }
  };

  if (!selectedVehicle) {
    const popularPresets = INMETRO_VEHICLES_DATABASE.filter(v => v.isPopular).slice(0, 4);

    return (
      <div className="max-w-4xl mx-auto py-8 space-y-6">
        <EmptyState
          icon={Fuel}
          title="Nenhum veículo selecionado"
          description="Cadastre ou escolha seu carro direto do nosso catálogo Inmetro com médias oficiais de fábrica já preenchidas."
          actionLabel="Abrir Catálogo Inmetro / PBEV"
          onAction={() => setIsCatalogOpen(true)}
        />

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-3">
          <p className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center justify-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            Ou adicione um dos mais vendidos do Brasil em 1 clique:
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            {popularPresets.map(preset => (
              <button
                key={preset.id}
                onClick={() => handleAddPresetFromDashboard(preset)}
                className="p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 hover:bg-emerald-500/10 text-left transition-all group"
              >
                <span className="text-[10px] font-bold text-emerald-400 block uppercase">
                  {preset.brand}
                </span>
                <span className="text-xs font-bold text-white group-hover:text-emerald-300 transition-colors block">
                  {preset.model}
                </span>
                <span className="text-[10px] text-slate-500 block truncate">
                  {preset.version}
                </span>
              </button>
            ))}
          </div>
        </div>

        <InmetroCatalogModal
          isOpen={isCatalogOpen}
          onClose={() => setIsCatalogOpen(false)}
          onSelect={handleAddPresetFromDashboard}
        />
      </div>
    );
  }

  // Calculate actual metrics from real registered data
  const totalLitersPurchased = refuelings.reduce((sum, r) => sum + Number(r.liters), 0);
  const totalAmountSpent = refuelings.reduce((sum, r) => sum + Number(r.total_amount), 0);
  
  // Total distance driven across recorded cycles
  const totalDistanceCalculated = cycles.reduce((sum, c) => sum + c.total_distance, 0);

  // Average measured consumption across all cycles (km/L)
  const totalCycleLiters = cycles.reduce((sum, c) => sum + c.total_liters, 0);
  const averageConsumption = totalCycleLiters > 0 ? totalDistanceCalculated / totalCycleLiters : 0;

  // Average cost per kilometer (R$/km)
  const averageCostPerKm = totalDistanceCalculated > 0 ? totalAmountSpent / totalDistanceCalculated : 0;

  // Last refueling details
  const lastRefueling = refuelings.length > 0 ? refuelings[0] : null;
  const currentFuelType = lastRefueling ? lastRefueling.fuel_type : selectedVehicle.compatible_fuels[0] || 'gasoline';

  // Compare actual average with official reference
  const officialRefCity = currentFuelType === 'ethanol' 
    ? selectedVehicle.reference_city_ethanol 
    : selectedVehicle.reference_city_gasoline;
  const officialRefHighway = currentFuelType === 'ethanol'
    ? selectedVehicle.reference_highway_ethanol
    : selectedVehicle.reference_highway_gasoline;

  const refDiffPercent = officialRefCity && averageConsumption > 0
    ? ((averageConsumption - officialRefCity) / officialRefCity) * 100
    : null;

  // Chart 1 & 2 data: Cycles consumption & cost over time
  const cyclesChartData = [...cycles].reverse().map((c, index) => ({
    name: `Ciclo ${index + 1}`,
    date: formatDate(c.created_at),
    kml: c.consumption_kml,
    costPerKm: c.cost_per_km,
    fuelType: getFuelTypeInfo(c.fuel_type).label,
    distance: c.total_distance,
    referenceCity: officialRefCity || undefined,
  }));

  // Chart 3: Gasoline vs Ethanol comparison data
  const gasCycles = cycles.filter(c => c.fuel_type === 'gasoline' || c.fuel_type === 'additive_gasoline');
  const ethanolCycles = cycles.filter(c => c.fuel_type === 'ethanol');

  const gasAvgKml = gasCycles.length > 0
    ? gasCycles.reduce((s, c) => s + c.consumption_kml, 0) / gasCycles.length
    : 0;
  const ethanolAvgKml = ethanolCycles.length > 0
    ? ethanolCycles.reduce((s, c) => s + c.consumption_kml, 0) / ethanolCycles.length
    : 0;

  const gasAvgCostKm = gasCycles.length > 0
    ? gasCycles.reduce((s, c) => s + c.cost_per_km, 0) / gasCycles.length
    : 0;
  const ethanolAvgCostKm = ethanolCycles.length > 0
    ? ethanolCycles.reduce((s, c) => s + c.cost_per_km, 0) / ethanolCycles.length
    : 0;

  const fuelComparisonData = [
    {
      tipo: 'Gasolina',
      consumo: Number(gasAvgKml.toFixed(2)),
      custoKm: Number(gasAvgCostKm.toFixed(2)),
      amostras: gasCycles.length,
    },
    {
      tipo: 'Etanol',
      consumo: Number(ethanolAvgKml.toFixed(2)),
      custoKm: Number(ethanolAvgCostKm.toFixed(2)),
      amostras: ethanolCycles.length,
    },
  ];

  // Chart 4: Monthly expenses
  const monthlyExpensesMap = new Map<string, { totalSpent: number; totalLiters: number }>();
  refuelings.forEach(r => {
    const d = new Date(r.date_time);
    const monthKey = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    const current = monthlyExpensesMap.get(monthKey) || { totalSpent: 0, totalLiters: 0 };
    monthlyExpensesMap.set(monthKey, {
      totalSpent: current.totalSpent + Number(r.total_amount),
      totalLiters: current.totalLiters + Number(r.liters),
    });
  });

  const monthlyExpensesData = Array.from(monthlyExpensesMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-6)
    .map(([month, data]) => ({
      month,
      gasto: Number(data.totalSpent.toFixed(2)),
      litros: Number(data.totalLiters.toFixed(1)),
    }));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Banner / Selected Vehicle Card */}
      <div className="rounded-2xl p-6 bg-gradient-to-r from-slate-900 via-slate-900 to-slate-950 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Veículo Ativo
            </span>
            <Badge variant="outline" className="text-[10px] font-mono">
              {selectedVehicle.license_plate || `${selectedVehicle.year}`}
            </Badge>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">
            {selectedVehicle.brand} {selectedVehicle.model}{' '}
            <span className="text-slate-400 font-normal text-lg">
              {selectedVehicle.version || ''}
            </span>
          </h1>
          <p className="text-xs text-slate-400 flex flex-wrap items-center gap-3 pt-1">
            <span>Motor: <strong className="text-slate-300">{selectedVehicle.engine || 'Flex'}</strong></span>
            <span>•</span>
            <span>Câmbio: <strong className="text-slate-300">{selectedVehicle.transmission || 'Manual'}</strong></span>
            <span>•</span>
            <span>Tanque: <strong className="text-slate-300">{selectedVehicle.tank_capacity} L</strong></span>
            <span>•</span>
            <span>Combustível Atual: <strong className="text-emerald-300">{getFuelTypeInfo(currentFuelType).label}</strong></span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            size="sm"
            onClick={() => navigate('/refuelings')}
            className="gap-2 shadow-emerald-500/20"
          >
            <Plus className="w-4 h-4" />
            Novo Abastecimento
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate('/vehicles')}
          >
            Ver Detalhes
          </Button>
        </div>
      </div>

      {/* Primary KPI Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* Metric 1: Average Consumption */}
        <Card className="p-4 border-slate-800/90 relative overflow-hidden" glow="primary">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Consumo Médio</span>
            <Gauge className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white tracking-tight">
            {averageConsumption > 0 ? `${averageConsumption.toFixed(2)}` : '--'}
            <span className="text-xs font-normal text-slate-400 ml-1">km/L</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400 flex items-center gap-1">
            {cycles.length > 0 ? (
              <span className="text-emerald-400 flex items-center font-medium">
                {cycles.length} ciclo{cycles.length > 1 ? 's' : ''} medido{cycles.length > 1 ? 's' : ''}
              </span>
            ) : (
              <span className="text-slate-500">Aguardando 2º abastecimento</span>
            )}
          </div>
        </Card>

        {/* Metric 2: Average Cost per KM */}
        <Card className="p-4 border-slate-800/90">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Custo Médio / km</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white tracking-tight">
            {averageCostPerKm > 0 ? formatCurrency(averageCostPerKm) : '--'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            R$ por km rodado
          </div>
        </Card>

        {/* Metric 3: Total Distance */}
        <Card className="p-4 border-slate-800/90">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Distância Total</span>
            <Route className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-black text-white tracking-tight">
            {totalDistanceCalculated > 0 ? formatDistance(totalDistanceCalculated) : '0 km'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {lastRefueling ? `Hodômetro: ${lastRefueling.odometer} km` : 'Em ciclos registrados'}
          </div>
        </Card>

        {/* Metric 4: Total Spent */}
        <Card className="p-4 border-slate-800/90">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Total em Combustível</span>
            <DollarSign className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-white tracking-tight truncate">
            {formatCurrency(totalAmountSpent)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {refuelings.length} abastecimento{refuelings.length !== 1 ? 's' : ''}
          </div>
        </Card>

        {/* Metric 5: Total Liters */}
        <Card className="p-4 border-slate-800/90">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Litros Totais</span>
            <Fuel className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-black text-white tracking-tight">
            {formatLiters(totalLitersPurchased)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Abastecidos
          </div>
        </Card>

        {/* Metric 6: Official Reference Comparison */}
        <Card className="p-4 border-slate-800/90">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Vs. Referência</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black tracking-tight flex items-center">
            {officialRefCity ? (
              <>
                <span className={refDiffPercent !== null && refDiffPercent >= 0 ? 'text-emerald-400' : 'text-amber-400'}>
                  {refDiffPercent !== null ? `${refDiffPercent >= 0 ? '+' : ''}${refDiffPercent.toFixed(1)}%` : '--'}
                </span>
                {refDiffPercent !== null && (
                  refDiffPercent >= 0 ? (
                    <ArrowUpRight className="w-4 h-4 text-emerald-400 ml-1" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4 text-amber-400 ml-1" />
                  )
                )}
              </>
            ) : (
              <span className="text-slate-500 text-sm">Sem ref.</span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 truncate">
            Oficial: {officialRefCity ? `${officialRefCity} km/L` : 'Não informada'}
          </div>
        </Card>
      </div>

      {/* Anomalies & Observations Alert Section */}
      {anomalies.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Observações & Alertas de Consumo Detectados ({anomalies.length})
            </h2>
            <span className="text-[11px] text-slate-400">
              Análise baseada na metodologia tanque-cheio e tolerâncias veiculares
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {anomalies.slice(0, 4).map(anomaly => (
              <div
                key={anomaly.id}
                className={`p-3.5 rounded-xl border flex items-start gap-3 transition-colors ${
                  anomaly.severity === 'alert'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    : anomaly.severity === 'warning'
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                    : 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                }`}
              >
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="space-y-0.5 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-white">{anomaly.title}</p>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {formatDate(anomaly.date)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{anomaly.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Fuel Consumption over Time */}
        <Card className="p-5 border-slate-800">
          <CardHeader className="p-0 pb-4 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                Evolução do Consumo (km/L) ao Longo do Tempo
              </CardTitle>
              <p className="text-xs text-slate-400 mt-0.5">
                Calculado exclusivamente entre abastecimentos tanque-cheio consecutivos
              </p>
            </div>
            {officialRefCity && (
              <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-400">
                Ref. Cidade: {officialRefCity} km/L
              </Badge>
            )}
          </CardHeader>
          <CardContent className="p-0 pt-2">
            {cyclesChartData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={cyclesChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={11} domain={['dataMin - 1', 'dataMax + 1']} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                      formatter={(val: any) => [`${val} km/L`, 'Consumo']}
                    />
                    {officialRefCity && (
                      <ReferenceLine
                        y={officialRefCity}
                        stroke="#10b981"
                        strokeDasharray="4 4"
                        label={{ value: 'Ref. Cidade', fill: '#10b981', fontSize: 10, position: 'insideTopLeft' }}
                      />
                    )}
                    <Line
                      type="monotone"
                      dataKey="kml"
                      stroke="#10b981"
                      strokeWidth={3}
                      dot={{ r: 5, fill: '#10b981', stroke: '#0f172a', strokeWidth: 2 }}
                      activeDot={{ r: 7, fill: '#34d399' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-slate-500 text-xs text-center p-4">
                <Fuel className="w-8 h-8 mb-2 opacity-40 text-emerald-400" />
                <p>Nenhum ciclo concluído ainda.</p>
                <p className="text-[11px] text-slate-600 mt-1 max-w-xs">
                  Cadastre pelo menos 2 abastecimentos com tanque cheio para calcular o consumo medido.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Chart 2: Cost per KM over time */}
        <Card className="p-5 border-slate-800">
          <CardHeader className="p-0 pb-4 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-blue-400" />
                Custo por Quilômetro Rodado (R$/km)
              </CardTitle>
              <p className="text-xs text-slate-400 mt-0.5">
                Mostra a eficiência financeira real de cada ciclo de condução
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-0 pt-2">
            {cyclesChartData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={cyclesChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={11} domain={['auto', 'auto']} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                      formatter={(val: any) => [`R$ ${Number(val).toFixed(2)} / km`, 'Custo por km']}
                    />
                    <Line
                      type="monotone"
                      dataKey="costPerKm"
                      stroke="#3b82f6"
                      strokeWidth={3}
                      dot={{ r: 5, fill: '#3b82f6', stroke: '#0f172a', strokeWidth: 2 }}
                      activeDot={{ r: 7, fill: '#60a5fa' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-slate-500 text-xs text-center p-4">
                <DollarSign className="w-8 h-8 mb-2 opacity-40 text-blue-400" />
                <p>Histórico financeiro em formação.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Chart 3: Gasoline vs Ethanol Comparison */}
        <Card className="p-5 border-slate-800">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-400" />
              Comparativo de Eficiência: Gasolina vs. Etanol
            </CardTitle>
            <p className="text-xs text-slate-400 mt-0.5">
              Rendimento médio e custo por km baseado nos ciclos reais registrados
            </p>
          </CardHeader>
          <CardContent className="p-0 pt-2">
            {cycles.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fuelComparisonData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                    <XAxis dataKey="tipo" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                    <Bar dataKey="consumo" name="Consumo (km/L)" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="custoKm" name="Custo / km (R$)" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-slate-500 text-xs text-center p-4">
                <Layers className="w-8 h-8 mb-2 opacity-40 text-emerald-400" />
                <p>Sem ciclos comparativos suficientes.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Chart 4: Monthly Fuel Expenses */}
        <Card className="p-5 border-slate-800">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-purple-400" />
              Despesas Mensais com Combustível (R$)
            </CardTitle>
            <p className="text-xs text-slate-400 mt-0.5">
              Gastos consolidados mês a mês com refuelings registrados
            </p>
          </CardHeader>
          <CardContent className="p-0 pt-2">
            {monthlyExpensesData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyExpensesData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                      formatter={(val: any) => [formatCurrency(val), 'Total Gasto']}
                    />
                    <Bar dataKey="gasto" name="Total Gasto (R$)" fill="#a855f7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-slate-500 text-xs text-center p-4">
                <Calendar className="w-8 h-8 mb-2 opacity-40 text-purple-400" />
                <p>Nenhuma despesa registrada ainda.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Completed Consumption Cycles Table */}
      <Card className="p-5 border-slate-800">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Ciclos de Consumo Medidos (Tanque a Tanque)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Cada linha representa o consumo medido entre duas paradas onde o tanque foi completado
            </p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => navigate('/refuelings')}
            className="text-xs text-emerald-400 hover:text-emerald-300 gap-1"
          >
            Ver todos abastecimentos <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>

        <div className="overflow-x-auto pt-3">
          {cycles.length > 0 ? (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Data Fim</th>
                  <th className="py-2.5 px-3">Combustível</th>
                  <th className="py-2.5 px-3">Distância</th>
                  <th className="py-2.5 px-3">Litros</th>
                  <th className="py-2.5 px-3">Consumo</th>
                  <th className="py-2.5 px-3">Custo / km</th>
                  <th className="py-2.5 px-3">Parciais</th>
                  <th className="py-2.5 px-3 text-right">Confiança</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 text-slate-300">
                {cycles.slice(0, 5).map(c => {
                  const fuelInfo = getFuelTypeInfo(c.fuel_type);
                  const confBadge = getConfidenceBadge(c.confidence_level);
                  return (
                    <tr key={c.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3 font-medium text-white">
                        {formatDate(c.created_at)}
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${fuelInfo.color}`}>
                          {fuelInfo.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono">{formatDistance(c.total_distance)}</td>
                      <td className="py-3 px-3 font-mono">{formatLiters(c.total_liters)}</td>
                      <td className="py-3 px-3 font-bold text-emerald-400 font-mono text-sm">
                        {formatConsumption(c.consumption_kml)}
                      </td>
                      <td className="py-3 px-3 font-mono">{formatCurrency(c.cost_per_km)}/km</td>
                      <td className="py-3 px-3">
                        {c.partial_refuelings_count > 0 ? (
                          <span className="text-amber-400 font-medium">
                            +{c.partial_refuelings_count} parcial
                          </span>
                        ) : (
                          <span className="text-slate-500">Direto</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${confBadge.color}`}>
                          {confBadge.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="py-8 text-center text-xs text-slate-500 space-y-1">
              <p>Nenhum ciclo concluído ainda para este veículo.</p>
              <p className="text-[11px] text-slate-600">
                Ao encher o tanque novamente, o consumo exato deste intervalo será calculado aqui.
              </p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
