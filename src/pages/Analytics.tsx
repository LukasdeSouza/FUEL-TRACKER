import React, { useState, useEffect } from 'react';
import { useVehicle } from '@/context/VehicleContext';
import { useAuth } from '@/context/AuthContext';
import {
  getRefuelings,
  getFuelStations,
  getCycles,
} from '@/services/storageService';
import { calculateConsumptionCycles, analyzeStationPerformance } from '@/services/consumptionCalculator';
import { Refueling, FuelStation, ConsumptionCycle, FuelType, FuelStationPerformance } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  BarChart3,
  TrendingUp,
  Award,
  AlertTriangle,
  DollarSign,
  Fuel,
  ShieldCheck,
  Filter,
  Layers,
  MapPin,
  HelpCircle,
} from 'lucide-react';
import {
  formatCurrency,
  formatDistance,
  formatLiters,
  formatConsumption,
  formatDate,
  getFuelTypeInfo,
} from '@/lib/utils';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  LineChart,
  Line,
  ReferenceLine,
} from 'recharts';

export const Analytics: React.FC = () => {
  const { selectedVehicle, vehicles, selectVehicle } = useVehicle();
  const { user } = useAuth();

  const [refuelings, setRefuelings] = useState<Refueling[]>([]);
  const [stations, setStations] = useState<FuelStation[]>([]);
  const [cycles, setCycles] = useState<ConsumptionCycle[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterFuelType, setFilterFuelType] = useState<string>('all');
  const [filterStationId, setFilterStationId] = useState<string>('all');
  const [filterDateRange, setFilterDateRange] = useState<string>('all'); // '30', '90', 'year', 'all'

  // Parity Calculator Simulator states
  const [simGasPrice, setSimGasPrice] = useState('5.99');
  const [simEthanolPrice, setSimEthanolPrice] = useState('3.89');

  const loadData = async () => {
    if (!selectedVehicle) return;
    setLoading(true);
    try {
      const [refs, stns] = await Promise.all([
        getRefuelings(selectedVehicle.id, user?.id),
        getFuelStations(user?.id),
      ]);
      const { cycles: computedCycles } = calculateConsumptionCycles(refs, selectedVehicle);

      setRefuelings(refs);
      setStations(stns);
      setCycles(computedCycles);
    } catch (err) {
      console.error('Error loading analytics', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedVehicle?.id, user?.id]);

  // Apply filters to cycles
  const filteredCycles = cycles.filter(c => {
    // Fuel type filter
    if (filterFuelType !== 'all') {
      if (filterFuelType === 'gasoline' && (c.fuel_type !== 'gasoline' && c.fuel_type !== 'additive_gasoline')) {
        return false;
      }
      if (filterFuelType === 'ethanol' && c.fuel_type !== 'ethanol') {
        return false;
      }
      if (filterFuelType === 'mixed' && c.fuel_type !== 'mixed') {
        return false;
      }
    }

    // Station filter
    if (filterStationId !== 'all') {
      const endRef = refuelings.find(r => r.id === c.end_refueling_id);
      if (endRef?.fuel_station_id !== filterStationId) {
        return false;
      }
    }

    // Date range filter
    if (filterDateRange !== 'all') {
      const cycleDate = new Date(c.created_at).getTime();
      const now = Date.now();
      const days = Number(filterDateRange);
      if (!isNaN(days) && now - cycleDate > days * 24 * 60 * 60 * 1000) {
        return false;
      }
    }

    return true;
  });

  // Analytics Metrics
  const cycleCount = filteredCycles.length;
  const consumptions = filteredCycles.map(c => c.consumption_kml);
  const bestConsumption = consumptions.length > 0 ? Math.max(...consumptions) : 0;
  const worstConsumption = consumptions.length > 0 ? Math.min(...consumptions) : 0;

  const totalDist = filteredCycles.reduce((sum, c) => sum + c.total_distance, 0);
  const totalLiters = filteredCycles.reduce((sum, c) => sum + c.total_liters, 0);
  const totalCost = filteredCycles.reduce((sum, c) => sum + c.total_cost, 0);

  const avgConsumption = totalLiters > 0 ? Number((totalDist / totalLiters).toFixed(2)) : 0;
  const avgCostPerKm = totalDist > 0 ? Number((totalCost / totalDist).toFixed(2)) : 0;

  // Station performance analysis
  const stationPerformances = analyzeStationPerformance(stations, cycles, refuelings);

  // Official Inmetro References
  const refCityGas = selectedVehicle?.reference_city_gasoline;
  const refHwyGas = selectedVehicle?.reference_highway_gasoline;
  const refCityEth = selectedVehicle?.reference_city_ethanol;
  const refHwyEth = selectedVehicle?.reference_highway_ethanol;

  // Real vehicle parity ratio vs traditional 70% rule:
  // If user has actual measured ethanol avg and gasoline avg, compute exact vehicle efficiency ratio
  const gasCycles = cycles.filter(c => c.fuel_type === 'gasoline' || c.fuel_type === 'additive_gasoline');
  const ethCycles = cycles.filter(c => c.fuel_type === 'ethanol');
  const measuredGasAvg = gasCycles.length > 0
    ? gasCycles.reduce((s, c) => s + c.consumption_kml, 0) / gasCycles.length
    : (refCityGas || 12.0);
  const measuredEthAvg = ethCycles.length > 0
    ? ethCycles.reduce((s, c) => s + c.consumption_kml, 0) / ethCycles.length
    : (refCityEth || 8.4);

  // Exact parity point for this vehicle = (Ethanol km/L) / (Gasoline km/L)
  const exactVehicleParityPercent = Number(((measuredEthAvg / measuredGasAvg) * 100).toFixed(1));

  // Current price parity in simulator
  const numSimGas = parseFloat(simGasPrice) || 5.99;
  const numSimEth = parseFloat(simEthanolPrice) || 3.89;
  const currentPriceRatio = Number(((numSimEth / numSimGas) * 100).toFixed(1));
  const isEthanolAdvantageous = currentPriceRatio < exactVehicleParityPercent;

  // Chart data: Station comparison
  const stationChartData = stationPerformances
    .filter(p => p.cycleCount > 0)
    .map(p => ({
      name: p.station.name.length > 15 ? p.station.name.slice(0, 15) + '...' : p.station.name,
      consumo: p.averageConsumption,
      custoKm: p.averageCostPerKm,
    }));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-emerald-400" />
            Análise Avançada de Eficiência
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Filtros cruzados, rendimento por posto, paridade real etanol vs. gasolina e tolerâncias oficiais.
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <Card className="p-4 border-slate-800 bg-slate-900/80">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase tracking-wider mb-3">
          <Filter className="w-4 h-4 text-emerald-400" />
          Filtros de Análise
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Select
            label="Veículo"
            value={selectedVehicle?.id || ''}
            onChange={e => selectVehicle(e.target.value)}
          >
            {vehicles.map(v => (
              <option key={v.id} value={v.id} className="bg-slate-900">
                {v.brand} {v.model} ({v.year})
              </option>
            ))}
          </Select>

          <Select
            label="Combustível"
            value={filterFuelType}
            onChange={e => setFilterFuelType(e.target.value)}
          >
            <option value="all" className="bg-slate-900">Todos os Combustíveis</option>
            <option value="gasoline" className="bg-slate-900">Gasolina (Comum / Aditivada)</option>
            <option value="ethanol" className="bg-slate-900">Etanol (Álcool)</option>
            <option value="mixed" className="bg-slate-900">Ciclos Mistos</option>
          </Select>

          <Select
            label="Posto de Gasolina"
            value={filterStationId}
            onChange={e => setFilterStationId(e.target.value)}
          >
            <option value="all" className="bg-slate-900">Todos os Postos</option>
            {stations.map(s => (
              <option key={s.id} value={s.id} className="bg-slate-900">
                {s.name}
              </option>
            ))}
          </Select>

          <Select
            label="Período"
            value={filterDateRange}
            onChange={e => setFilterDateRange(e.target.value)}
          >
            <option value="all" className="bg-slate-900">Todo o Histórico</option>
            <option value="30" className="bg-slate-900">Últimos 30 Dias</option>
            <option value="90" className="bg-slate-900">Últimos 90 Dias</option>
            <option value="365" className="bg-slate-900">Último Ano</option>
          </Select>
        </div>
      </Card>

      {/* Analytics KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <Card className="p-4 border-slate-800" glow="primary">
          <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
            Consumo Médio Filtrado
          </span>
          <div className="text-2xl font-black text-emerald-400 font-mono">
            {avgConsumption > 0 ? `${avgConsumption.toFixed(2)}` : '--'}
            <span className="text-xs text-slate-400 font-normal ml-1">km/L</span>
          </div>
          <span className="text-[10px] text-slate-500">
            {cycleCount} ciclo{cycleCount !== 1 ? 's' : ''} analisado{cycleCount !== 1 ? 's' : ''}
          </span>
        </Card>

        <Card className="p-4 border-slate-800">
          <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
            Melhor Consumo
          </span>
          <div className="text-2xl font-black text-white font-mono flex items-center gap-1">
            <Award className="w-5 h-5 text-amber-400" />
            {bestConsumption > 0 ? `${bestConsumption.toFixed(2)}` : '--'}
            <span className="text-xs text-slate-400 font-normal ml-0.5">km/L</span>
          </div>
          <span className="text-[10px] text-slate-500">Recorde registrado</span>
        </Card>

        <Card className="p-4 border-slate-800">
          <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
            Menor Consumo
          </span>
          <div className="text-2xl font-black text-white font-mono flex items-center gap-1">
            <TrendingUp className="w-5 h-5 text-rose-400 rotate-180" />
            {worstConsumption > 0 ? `${worstConsumption.toFixed(2)}` : '--'}
            <span className="text-xs text-slate-400 font-normal ml-0.5">km/L</span>
          </div>
          <span className="text-[10px] text-slate-500">Pior ciclo registrado</span>
        </Card>

        <Card className="p-4 border-slate-800">
          <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
            Custo Médio / km
          </span>
          <div className="text-2xl font-black text-white font-mono">
            {avgCostPerKm > 0 ? formatCurrency(avgCostPerKm) : '--'}
          </div>
          <span className="text-[10px] text-slate-500">Por quilômetro</span>
        </Card>

        <Card className="p-4 border-slate-800">
          <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
            Despesas Filtradas
          </span>
          <div className="text-2xl font-black text-white font-mono">
            {formatCurrency(totalCost)}
          </div>
          <span className="text-[10px] text-slate-500">
            {formatDistance(totalDist)} rodados
          </span>
        </Card>
      </div>

      {/* Official Inmetro Comparison Matrix */}
      <Card className="p-5 border-slate-800">
        <div className="pb-3 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Comparativo: Consumo Real Medido vs. Referência Oficial (Inmetro)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Valores oficiais cadastrados para este modelo específico versus dados reais aferidos
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
          {/* Gasoline Card */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <Badge variant="info" className="font-bold">Gasolina</Badge>
              <span className="text-xs text-slate-400">
                Média Real Medida: <strong className="text-white">{measuredGasAvg.toFixed(2)} km/L</strong>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-slate-500 block text-[10px] uppercase">Ref. Cidade</span>
                <span className="text-sm font-bold text-slate-200">
                  {refCityGas ? `${refCityGas} km/L` : 'Não informada'}
                </span>
                {refCityGas && (
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Diferença real: {(((measuredGasAvg - refCityGas) / refCityGas) * 100).toFixed(1)}%
                  </p>
                )}
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-slate-500 block text-[10px] uppercase">Ref. Estrada</span>
                <span className="text-sm font-bold text-slate-200">
                  {refHwyGas ? `${refHwyGas} km/L` : 'Não informada'}
                </span>
                {refHwyGas && (
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Diferença real: {(((measuredGasAvg - refHwyGas) / refHwyGas) * 100).toFixed(1)}%
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Ethanol Card */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <Badge variant="success" className="font-bold">Etanol</Badge>
              <span className="text-xs text-slate-400">
                Média Real Medida: <strong className="text-white">{measuredEthAvg.toFixed(2)} km/L</strong>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-slate-500 block text-[10px] uppercase">Ref. Cidade</span>
                <span className="text-sm font-bold text-slate-200">
                  {refCityEth ? `${refCityEth} km/L` : 'Não informada'}
                </span>
                {refCityEth && (
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Diferença real: {(((measuredEthAvg - refCityEth) / refCityEth) * 100).toFixed(1)}%
                  </p>
                )}
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-slate-500 block text-[10px] uppercase">Ref. Estrada</span>
                <span className="text-sm font-bold text-slate-200">
                  {refHwyEth ? `${refHwyEth} km/L` : 'Não informada'}
                </span>
                {refHwyEth && (
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Diferença real: {(((measuredEthAvg - refHwyEth) / refHwyEth) * 100).toFixed(1)}%
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Custom Vehicle Parity Simulator (Ethanol vs Gasoline 70% rule vs REAL vehicle ratio) */}
      <Card className="p-5 border-slate-800">
        <div className="pb-3 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Fuel className="w-4 h-4 text-emerald-400" />
              Calculadora de Paridade Real: Etanol vs. Gasolina
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              A regra popular dos 70% nem sempre é verdadeira para carros modernos. Aqui usamos a proporção exata do seu motor.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          {/* Inputs */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Simule os preços do posto
            </h4>
            <Input
              label="Preço da Gasolina (R$/L)"
              type="number"
              step="0.01"
              value={simGasPrice}
              onChange={e => setSimGasPrice(e.target.value)}
            />
            <Input
              label="Preço do Etanol (R$/L)"
              type="number"
              step="0.01"
              value={simEthanolPrice}
              onChange={e => setSimEthanolPrice(e.target.value)}
            />
          </div>

          {/* Result Card */}
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col justify-between">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
                Ponto de Paridade Real deste Veículo
              </span>
              <div className="text-3xl font-black text-emerald-400 font-mono">
                {exactVehicleParityPercent}%
              </div>
              <p className="text-xs text-slate-400 mt-1">
                (Rendimento medido: {measuredEthAvg.toFixed(1)} km/L ÷ {measuredGasAvg.toFixed(1)} km/L)
              </p>
            </div>

            <div className="pt-3 border-t border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-500 block mb-0.5">
                Relação de Preço Atual
              </span>
              <span className="text-lg font-bold text-white font-mono">
                {currentPriceRatio}%
              </span>
            </div>
          </div>

          {/* Verdict */}
          <div className={`p-4 rounded-xl border flex flex-col justify-between ${
            isEthanolAdvantageous
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-blue-500/10 border-blue-500/30 text-blue-300'
          }`}>
            <div>
              <Badge variant={isEthanolAdvantageous ? 'success' : 'info'} className="mb-2">
                Recomendação Econômica
              </Badge>
              <h3 className="text-base font-black text-white">
                {isEthanolAdvantageous ? 'Vale mais a pena abastecer com ETANOL' : 'Vale mais a pena abastecer com GASOLINA'}
              </h3>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                {isEthanolAdvantageous
                  ? `O etanol está custando ${currentPriceRatio}% do valor da gasolina, ficando abaixo do ponto de equilíbrio técnico do seu carro (${exactVehicleParityPercent}%). Você economiza dinheiro por km rodado!`
                  : `O etanol está custando ${currentPriceRatio}% do valor da gasolina, superando o limite de rendimento de ${exactVehicleParityPercent}%. A gasolina proporcionará menor custo por km neste momento.`}
              </p>
            </div>

            <div className="pt-3 text-[11px] text-slate-400 font-mono">
              Custo estimado: Etanol {formatCurrency(numSimEth / measuredEthAvg)}/km vs. Gasolina {formatCurrency(numSimGas / measuredGasAvg)}/km
            </div>
          </div>
        </div>
      </Card>

      {/* Gas Station Comparative Rankings */}
      {stationChartData.length > 0 && (
        <Card className="p-5 border-slate-800">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-400" />
              Rendimento Médio por Posto de Combustível (km/L)
            </CardTitle>
            <p className="text-xs text-slate-400 mt-0.5">
              Comparativo de km/L obtidos nos ciclos onde cada posto foi utilizado
            </p>
          </CardHeader>
          <CardContent className="p-0 pt-2">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stationChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} domain={[0, 'dataMax + 2']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                    formatter={(val: any) => [`${val} km/L`, 'Consumo Médio']}
                  />
                  <Bar dataKey="consumo" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
