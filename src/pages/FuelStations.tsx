import React, { useState, useEffect } from 'react';
import { useVehicle } from '@/context/VehicleContext';
import { useAuth } from '@/context/AuthContext';
import {
  getFuelStations,
  createFuelStation,
  deleteFuelStation,
  getRefuelings,
  getCycles,
} from '@/services/storageService';
import { analyzeStationPerformance } from '@/services/consumptionCalculator';
import { FuelStation, FuelStationPerformance } from '@/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  MapPin,
  Plus,
  Trash2,
  Crosshair,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  Info,
  ShieldCheck,
  Building,
} from 'lucide-react';
import {
  formatCurrency,
  formatConsumption,
  formatNumber,
  getFuelTypeInfo,
} from '@/lib/utils';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';

// Fix Leaflet default icon bug in React bundlers
const defaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export const FuelStations: React.FC = () => {
  const { selectedVehicle } = useVehicle();
  const { user } = useAuth();

  const [stations, setStations] = useState<FuelStation[]>([]);
  const [performances, setPerformances] = useState<FuelStationPerformance[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteConfirmStation, setDeleteConfirmStation] = useState<FuelStation | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('Shell');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('SP');
  const [latitude, setLatitude] = useState<string>('');
  const [longitude, setLongitude] = useState<string>('');
  const [capturingGps, setCapturingGps] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const stns = await getFuelStations(user?.id);
      const refs = await getRefuelings(selectedVehicle?.id, user?.id);
      const cycs = getCycles(selectedVehicle?.id);

      const perf = analyzeStationPerformance(stns, cycs, refs);
      setStations(stns);
      setPerformances(perf);
    } catch (err) {
      console.error('Error loading stations', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedVehicle?.id, user?.id]);

  const handleCaptureCoords = () => {
    if (!navigator.geolocation) return;
    setCapturingGps(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setCapturingGps(false);
      },
      () => setCapturingGps(false)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;

    try {
      await createFuelStation({
        user_id: user.id,
        name: name.trim(),
        brand: brand || undefined,
        address: address || undefined,
        city: city || undefined,
        state: state || undefined,
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
      });

      await loadData();
      setIsModalOpen(false);
      setName('');
      setAddress('');
      setCity('');
      setState('SP');
      setLatitude('');
      setLongitude('');
    } catch (err) {
      console.error('Failed to create station', err);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirmStation) return;
    try {
      await deleteFuelStation(deleteConfirmStation.id);
      await loadData();
      setDeleteConfirmStation(null);
    } catch (err) {
      console.error('Failed to delete station', err);
    }
  };

  // Center map around first station with coordinates or default to São Paulo, Brazil
  const stationsWithCoords = stations.filter(s => s.latitude && s.longitude);
  const mapCenter: [number, number] = stationsWithCoords.length > 0
    ? [Number(stationsWithCoords[0].latitude), Number(stationsWithCoords[0].longitude)]
    : [-23.5505, -46.6333];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <MapPin className="w-6 h-6 text-emerald-400" />
            Postos & Comparativo de Rendimento
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Compare o consumo real obtido com combustíveis de diferentes postos e bandeiras.
          </p>
        </div>
        <Button onClick={() => setIsModalOpen(true)} className="gap-2">
          <Plus className="w-4 h-4" />
          Cadastrar Posto
        </Button>
      </div>

      {/* Mandatory Business Rule Guidance Box (Section 5) */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-slate-300 space-y-2">
        <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase tracking-wider">
          <Info className="w-4 h-4" />
          Importante: Análise Técnica e Isenção de Acusações
        </div>
        <p className="leading-relaxed text-slate-400">
          Um menor consumo obtido em um ciclo com determinado posto <strong>não indica automaticamente combustível adulterado</strong>.
          Variações normais ocorrem por fatores como trânsito intenso, trajeto com maior altimetria, uso intenso de ar-condicionado,
          comportamento do condutor ou pressão dos pneus. O sistema apenas aponta divergências estatísticas relevantes quando houver histórico suficiente.
        </p>
      </div>

      {/* Map View of Registered Stations */}
      {stationsWithCoords.length > 0 && (
        <Card className="p-4 border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-emerald-400" /> Mapa de Postos Cadastrados
            </h3>
            <span className="text-[11px] text-slate-400">
              {stationsWithCoords.length} posto{stationsWithCoords.length > 1 ? 's' : ''} com geolocalização
            </span>
          </div>
          <div className="h-64 sm:h-80 w-full rounded-xl overflow-hidden border border-slate-800">
            <MapContainer
              center={mapCenter}
              zoom={11}
              scrollWheelZoom={false}
              className="h-full w-full"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {stationsWithCoords.map(s => (
                <Marker
                  key={s.id}
                  position={[Number(s.latitude), Number(s.longitude)]}
                  icon={defaultIcon}
                >
                  <Popup>
                    <div className="text-xs space-y-1 p-1">
                      <p className="font-bold text-slate-900">{s.name}</p>
                      <p className="text-slate-600">{s.brand} • {s.city}/{s.state}</p>
                      {s.address && <p className="text-slate-500 text-[10px]">{s.address}</p>}
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </Card>
      )}

      {/* Performance Cards per Station */}
      {stations.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="Nenhum posto cadastrado"
          description="Cadastre os postos de combustível onde você costuma abastecer para comparar consumo e custos."
          actionLabel="Cadastrar Primeiro Posto"
          onAction={() => setIsModalOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {performances.map(p => {
            const { station, cycleCount, refuelingCount, averageConsumption, averageCostPerKm, averagePricePerLiter, fuelTypesUsed, historicalDiffPercent, anomalyDetected, anomalyMessage } = p;

            return (
              <Card
                key={station.id}
                className="p-5 border-slate-800 flex flex-col justify-between hover:border-slate-700/80 transition-colors"
              >
                <div className="space-y-4">
                  {/* Station Name & Brand */}
                  <div className="flex items-start justify-between">
                    <div>
                      <Badge variant="outline" className="text-[10px] uppercase font-bold text-emerald-400 border-emerald-500/20 mb-1">
                        {station.brand || 'Posto'}
                      </Badge>
                      <h3 className="text-base font-bold text-white leading-tight">
                        {station.name}
                      </h3>
                      {(station.city || station.address) && (
                        <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                          <span className="truncate">
                            {station.address ? `${station.address}, ` : ''}
                            {station.city ? `${station.city}` : ''}
                            {station.state ? ` - ${station.state}` : ''}
                          </span>
                        </p>
                      )}
                    </div>

                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setDeleteConfirmStation(station)}
                      className="w-8 h-8 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>

                  {/* Performance Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                    <div>
                      <span className="text-[10px] uppercase text-slate-500 font-semibold block">Consumo Médio</span>
                      <span className="text-sm font-bold text-emerald-400 font-mono">
                        {averageConsumption > 0 ? formatConsumption(averageConsumption) : '--'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase text-slate-500 font-semibold block">Custo / km</span>
                      <span className="text-sm font-bold text-slate-200 font-mono">
                        {averageCostPerKm > 0 ? `${formatCurrency(averageCostPerKm)}/km` : '--'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase text-slate-500 font-semibold block">Preço Médio / L</span>
                      <span className="text-xs font-semibold text-slate-300 font-mono">
                        {averagePricePerLiter > 0 ? formatCurrency(averagePricePerLiter) : '--'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase text-slate-500 font-semibold block">Amostras</span>
                      <span className="text-xs font-semibold text-slate-300">
                        {cycleCount} ciclo{cycleCount !== 1 ? 's' : ''} ({refuelingCount} abastec.)
                      </span>
                    </div>
                  </div>

                  {/* Comparison with vehicle historical average */}
                  {cycleCount > 0 && (
                    <div className="text-xs flex items-center justify-between p-2.5 rounded-lg bg-slate-950/40 border border-slate-800/80">
                      <span className="text-slate-400">Vs. Média do Veículo:</span>
                      <div className="flex items-center gap-1 font-bold">
                        {historicalDiffPercent > 0 ? (
                          <span className="text-emerald-400 flex items-center">
                            <TrendingUp className="w-3.5 h-3.5 mr-0.5" /> +{historicalDiffPercent}%
                          </span>
                        ) : historicalDiffPercent < 0 ? (
                          <span className="text-amber-400 flex items-center">
                            <TrendingDown className="w-3.5 h-3.5 mr-0.5" /> {historicalDiffPercent}%
                          </span>
                        ) : (
                          <span className="text-slate-400">Na média</span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Anomaly note if detected */}
                  {anomalyDetected && anomalyMessage && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <p className="leading-relaxed">{anomalyMessage}</p>
                    </div>
                  )}

                  {/* Fuel types used at this station */}
                  {fuelTypesUsed.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {fuelTypesUsed.map(f => {
                        const info = getFuelTypeInfo(f);
                        return (
                          <span key={f} className={`text-[10px] px-2 py-0.5 rounded border ${info.color}`}>
                            {info.label}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Fuel Station Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Cadastrar Posto de Gasolina"
        description="Adicione postos para rastrear o histórico de preços e rendimento."
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Nome do Posto"
            placeholder="Ex: Auto Posto Ipiranga Rodoanel"
            value={name}
            onChange={e => setName(e.target.value)}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Bandeira"
              value={brand}
              onChange={e => setBrand(e.target.value)}
            >
              <option value="Shell" className="bg-slate-900">Shell</option>
              <option value="Ipiranga" className="bg-slate-900">Ipiranga</option>
              <option value="Petrobras / Vibra" className="bg-slate-900">Petrobras / Vibra</option>
              <option value="Ale" className="bg-slate-900">Ale</option>
              <option value="Branca / Outra" className="bg-slate-900">Bandeira Branca / Outra</option>
            </Select>

            <Input
              label="Endereço"
              placeholder="Ex: Av. Brasil, 1200"
              value={address}
              onChange={e => setAddress(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Cidade"
              placeholder="Ex: São Paulo"
              value={city}
              onChange={e => setCity(e.target.value)}
            />
            <Input
              label="Estado (UF)"
              placeholder="Ex: SP"
              value={state}
              onChange={e => setState(e.target.value.toUpperCase())}
              maxLength={2}
            />
          </div>

          {/* Coordinates */}
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Coordenadas Geográficas
              </label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCaptureCoords}
                isLoading={capturingGps}
                className="gap-1.5 text-xs"
              >
                <Crosshair className="w-3.5 h-3.5" />
                Obter Minha Posição
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Latitude"
                placeholder="Ex: -23.5505"
                value={latitude}
                onChange={e => setLatitude(e.target.value)}
              />
              <Input
                label="Longitude"
                placeholder="Ex: -46.6333"
                value={longitude}
                onChange={e => setLongitude(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit">Cadastrar Posto</Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmationModal
        isOpen={!!deleteConfirmStation}
        onClose={() => setDeleteConfirmStation(null)}
        onConfirm={handleDelete}
        title="Excluir Posto"
        message={`Tem certeza que deseja excluir o posto ${deleteConfirmStation?.name}?`}
        confirmText="Sim, Excluir"
        variant="danger"
      />
    </div>
  );
};
