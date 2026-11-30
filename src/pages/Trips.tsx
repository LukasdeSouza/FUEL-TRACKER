import React, { useState, useEffect, useRef } from 'react';
import { useVehicle } from '@/context/VehicleContext';
import { useAuth } from '@/context/AuthContext';
import { getTrips, createTrip } from '@/services/storageService';
import { Trip, GpsPoint, DrivingCondition } from '@/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  Navigation,
  Plus,
  Play,
  Square,
  Pause,
  MapPin,
  Clock,
  Gauge,
  AlertTriangle,
  Info,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import {
  formatDistance,
  formatDate,
  formatNumber,
  getConditionInfo,
  calculateHaversineDistance,
} from '@/lib/utils';
import { MapContainer, TileLayer, Marker, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';

const carIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

// Helper component to auto-pan map to current GPS location
const RecenterMap: React.FC<{ lat: number; lng: number }> = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    map.panTo([lat, lng]);
  }, [lat, lng, map]);
  return null;
};

export const Trips: React.FC = () => {
  const { selectedVehicle, vehicles } = useVehicle();
  const { user } = useAuth();

  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'gps' | 'manual'>('gps');

  // Manual Trip Form states
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualVehicleId, setManualVehicleId] = useState(selectedVehicle?.id || '');
  const [manualStartDateTime, setManualStartDateTime] = useState(
    new Date(Date.now() - 60 * 60 * 1000).toISOString().slice(0, 16)
  );
  const [manualEndDateTime, setManualEndDateTime] = useState(
    new Date().toISOString().slice(0, 16)
  );
  const [manualInitialOdo, setManualInitialOdo] = useState<string>('');
  const [manualFinalOdo, setManualFinalOdo] = useState<string>('');
  const [manualTotalDistance, setManualTotalDistance] = useState<string>('');
  const [manualCondition, setManualCondition] = useState<DrivingCondition>('city');
  const [manualNotes, setManualNotes] = useState('');
  const [manualOdoError, setManualOdoError] = useState<string | null>(null);

  // Live GPS Tracking states
  const [isTracking, setIsTracking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [trackingStartTime, setTrackingStartTime] = useState<Date | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [gpsDistance, setGpsDistance] = useState(0); // in km
  const [gpsCurrentLocation, setGpsCurrentLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsSpeed, setGpsSpeed] = useState<number | null>(null);
  const [gpsPointsRecorded, setGpsPointsRecorded] = useState<Omit<GpsPoint, 'id' | 'created_at'>[]>([]);
  const [trackingError, setTrackingError] = useState<string | null>(null);

  // Stop Trip & Save Modal
  const [isSaveGpsModalOpen, setIsSaveGpsModalOpen] = useState(false);
  const [saveDistanceAdjusted, setSaveDistanceAdjusted] = useState<string>('');
  const [saveCondition, setSaveCondition] = useState<DrivingCondition>('mixed');
  const [saveNotes, setSaveNotes] = useState('');

  const watchIdRef = useRef<number | null>(null);
  const lastPointRef = useRef<{ lat: number; lng: number } | null>(null);

  const loadTrips = async () => {
    if (!selectedVehicle) return;
    setLoading(true);
    try {
      const data = await getTrips(selectedVehicle.id, user?.id);
      setTrips(data);
    } catch (err) {
      console.error('Error loading trips', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrips();
    if (selectedVehicle) {
      setManualVehicleId(selectedVehicle.id);
    }
  }, [selectedVehicle?.id, user?.id]);

  // Elapsed timer for active GPS tracking
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isTracking && !isPaused) {
      timer = setInterval(() => {
        setElapsedSeconds(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isTracking, isPaused]);

  // Handle automatic distance calculation and validation in manual form
  const handleOdometerChange = (initial: string, final: string) => {
    setManualInitialOdo(initial);
    setManualFinalOdo(final);

    const initVal = parseFloat(initial);
    const finalVal = parseFloat(final);

    if (!isNaN(initVal) && !isNaN(finalVal)) {
      if (finalVal < initVal) {
        setManualOdoError('O hodômetro final não pode ser menor que o inicial.');
        setManualTotalDistance('');
      } else {
        setManualOdoError(null);
        setManualTotalDistance((finalVal - initVal).toFixed(1));
      }
    }
  };

  // Start GPS Tracking
  const startGpsTracking = () => {
    setTrackingError(null);
    if (!navigator.geolocation) {
      setTrackingError('Geolocalização não é suportada pelo seu navegador.');
      return;
    }

    setIsTracking(true);
    setIsPaused(false);
    setTrackingStartTime(new Date());
    setElapsedSeconds(0);
    setGpsDistance(0);
    setGpsPointsRecorded([]);
    lastPointRef.current = null;

    watchIdRef.current = navigator.geolocation.watchPosition(
      pos => {
        const { latitude, longitude, accuracy, altitude, speed, heading } = pos.coords;
        const nowIso = new Date().toISOString();

        setGpsCurrentLocation({ lat: latitude, lng: longitude });
        setGpsAccuracy(accuracy);
        setGpsSpeed(speed !== null && speed >= 0 ? Number((speed * 3.6).toFixed(1)) : null); // m/s to km/h

        // DRIFT & INACCURACY FILTER (Section 2):
        // Discard points with low accuracy (> 30 meters)
        if (accuracy > 35) {
          console.warn('GPS point discarded due to high uncertainty/accuracy:', accuracy);
          return;
        }

        if (lastPointRef.current) {
          const deltaKm = calculateHaversineDistance(
            lastPointRef.current.lat,
            lastPointRef.current.lng,
            latitude,
            longitude
          );

          // Discard stationary GPS jitter / drift (less than 5 meters)
          if (deltaKm >= 0.005) {
            setGpsDistance(prev => Number((prev + deltaKm).toFixed(2)));
            lastPointRef.current = { lat: latitude, lng: longitude };

            if (user) {
              setGpsPointsRecorded(prev => [
                ...prev,
                {
                  user_id: user.id,
                  trip_id: '',
                  timestamp: nowIso,
                  latitude,
                  longitude,
                  accuracy,
                  altitude,
                  speed,
                  heading,
                },
              ]);
            }
          }
        } else {
          lastPointRef.current = { lat: latitude, lng: longitude };
          if (user) {
            setGpsPointsRecorded([
              {
                user_id: user.id,
                trip_id: '',
                timestamp: nowIso,
                latitude,
                longitude,
                accuracy,
                altitude,
                speed,
                heading,
              },
            ]);
          }
        }
      },
      err => {
        setTrackingError(`Erro de rastreamento: ${err.message}`);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  // Pause / Resume Tracking
  const togglePauseGps = () => {
    setIsPaused(prev => !prev);
  };

  // Stop GPS Tracking and open save dialog with manual distance correction
  const stopGpsTracking = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsTracking(false);
    setIsPaused(false);
    setSaveDistanceAdjusted(gpsDistance > 0 ? gpsDistance.toFixed(1) : '1.0');
    setSaveNotes(`Viagem gravada via GPS (${Math.floor(elapsedSeconds / 60)} min).`);
    setIsSaveGpsModalOpen(true);
  };

  // Save the GPS Trip
  const handleSaveGpsTrip = async () => {
    if (!user || !selectedVehicle) return;

    try {
      const nowIso = new Date().toISOString();
      const startIso = trackingStartTime ? trackingStartTime.toISOString() : nowIso;

      await createTrip(
        {
          user_id: user.id,
          vehicle_id: selectedVehicle.id,
          start_date_time: startIso,
          end_date_time: nowIso,
          total_distance: Number(saveDistanceAdjusted),
          driving_conditions: saveCondition,
          tracking_method: 'gps',
          notes: saveNotes || undefined,
        },
        gpsPointsRecorded
      );

      await loadTrips();
      setIsSaveGpsModalOpen(false);
      setGpsDistance(0);
      setGpsPointsRecorded([]);
      lastPointRef.current = null;
    } catch (err) {
      console.error('Failed to save GPS trip', err);
    }
  };

  // Save Manual Trip
  const handleSaveManualTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (manualOdoError) return;

    try {
      await createTrip({
        user_id: user.id,
        vehicle_id: manualVehicleId,
        start_date_time: new Date(manualStartDateTime).toISOString(),
        end_date_time: manualEndDateTime ? new Date(manualEndDateTime).toISOString() : undefined,
        initial_odometer: manualInitialOdo ? Number(manualInitialOdo) : null,
        final_odometer: manualFinalOdo ? Number(manualFinalOdo) : null,
        total_distance: Number(manualTotalDistance),
        driving_conditions: manualCondition,
        tracking_method: 'manual',
        notes: manualNotes || undefined,
      });

      await loadTrips();
      setIsManualModalOpen(false);
      setManualInitialOdo('');
      setManualFinalOdo('');
      setManualTotalDistance('');
      setManualNotes('');
    } catch (err) {
      console.error('Failed to save manual trip', err);
    }
  };

  // Format seconds as MM:SS or HH:MM:SS
  const formatTime = (secs: number) => {
    const hours = Math.floor(secs / 3600);
    const minutes = Math.floor((secs % 3600) / 60);
    const seconds = secs % 60;
    if (hours > 0) {
      return `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
    }
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  const polylineCoords: [number, number][] = gpsPointsRecorded.map(p => [Number(p.latitude), Number(p.longitude)]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <Navigation className="w-6 h-6 text-emerald-400" />
            Viagens & Telemetria de Distância
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Grave deslocamentos usando GPS ativo no navegador ou lance manualmente com conferência de hodômetro.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setIsManualModalOpen(true)}
            className="gap-2 text-xs"
          >
            <Plus className="w-4 h-4" />
            Lançamento Manual
          </Button>
        </div>
      </div>

      {/* Method 2: Live GPS Tracking Interface */}
      <Card className="p-6 border-slate-800 bg-slate-900/90 relative overflow-hidden" glow={isTracking ? 'primary' : 'none'}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Método 2 • Rastreamento GPS ao Vivo
              </span>
              {isTracking && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> GRAVANDO
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5">
              Gravador de Trajeto em Primeiro Plano
            </h2>
          </div>

          {/* GPS Controls */}
          <div className="flex items-center gap-2">
            {!isTracking ? (
              <Button
                onClick={startGpsTracking}
                className="gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow-lg shadow-emerald-500/25"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                Iniciar Viagem GPS
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={togglePauseGps}
                  className="gap-1.5 text-xs"
                >
                  <Pause className="w-4 h-4" />
                  {isPaused ? 'Retomar' : 'Pausar'}
                </Button>
                <Button
                  variant="danger"
                  onClick={stopGpsTracking}
                  className="gap-1.5 text-xs font-bold"
                >
                  <Square className="w-4 h-4 fill-white" />
                  Finalizar & Salvar
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Browser Suspension Disclaimer (Section 2 - Mandatory) */}
        <div className="my-4 p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs text-slate-400 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-slate-300">Nota sobre rastreamento no navegador:</strong> Dispositivos móveis e navegadores
            podem suspender a coleta de GPS se a tela for bloqueada ou a aba for para segundo plano.
            Mantenha o visor ligado durante o trajeto. Ao finalizar, você poderá corrigir a distância manualmente caso necessário.
          </p>
        </div>

        {/* Live Tracking Telemetry HUD */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
              Distância Percorrida
            </span>
            <div className="text-2xl font-black text-emerald-400 font-mono">
              {formatDistance(gpsDistance)}
            </div>
            <span className="text-[10px] text-slate-500">
              {gpsPointsRecorded.length} pontos GPS filtrados
            </span>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
              Tempo em Deslocamento
            </span>
            <div className="text-2xl font-black text-white font-mono flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-blue-400" />
              {formatTime(elapsedSeconds)}
            </div>
            <span className="text-[10px] text-slate-500">
              {isPaused ? 'Em pausa' : isTracking ? 'Contando...' : 'Parado'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
              Velocidade Atual
            </span>
            <div className="text-2xl font-black text-white font-mono flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-indigo-400" />
              {gpsSpeed !== null ? `${gpsSpeed} km/h` : '--'}
            </div>
            <span className="text-[10px] text-slate-500">Telemetria Instantânea</span>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
              Precisão do Sinal GPS
            </span>
            <div className="text-xl font-bold font-mono flex items-center gap-1.5 mt-1">
              {gpsAccuracy !== null ? (
                <span className={gpsAccuracy <= 15 ? 'text-emerald-400' : 'text-amber-400'}>
                  ± {gpsAccuracy.toFixed(0)}m
                </span>
              ) : (
                <span className="text-slate-500">--</span>
              )}
            </div>
            <span className="text-[10px] text-slate-500">
              {gpsAccuracy && gpsAccuracy <= 15 ? 'Sinal Forte' : 'Aguardando fix'}
            </span>
          </div>
        </div>

        {trackingError && (
          <div className="p-3 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
            {trackingError}
          </div>
        )}

        {/* Live Leaflet Map Container */}
        <div className="h-64 sm:h-80 w-full rounded-2xl overflow-hidden border border-slate-800 relative z-10">
          <MapContainer
            center={
              gpsCurrentLocation
                ? [gpsCurrentLocation.lat, gpsCurrentLocation.lng]
                : [-23.5505, -46.6333]
            }
            zoom={14}
            scrollWheelZoom={false}
            className="h-full w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {gpsCurrentLocation && (
              <>
                <Marker position={[gpsCurrentLocation.lat, gpsCurrentLocation.lng]} icon={carIcon} />
                <RecenterMap lat={gpsCurrentLocation.lat} lng={gpsCurrentLocation.lng} />
              </>
            )}
            {polylineCoords.length > 1 && (
              <Polyline
                positions={polylineCoords}
                color="#10b981"
                weight={4}
                opacity={0.8}
              />
            )}
          </MapContainer>
        </div>
      </Card>

      {/* Trips History List */}
      <Card className="p-5 border-slate-800">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              Histórico de Viagens & Deslocamentos
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Registros de viagens manuais e percursos gravados via GPS
            </p>
          </div>
          <Badge variant="outline" className="text-xs font-mono">
            {trips.length} viagem{trips.length !== 1 ? 's' : ''}
          </Badge>
        </div>

        <div className="divide-y divide-slate-800/60 pt-2">
          {trips.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Nenhuma viagem registrada ainda. Inicie um percurso GPS ou adicione manualmente.
            </div>
          ) : (
            trips.map(t => {
              const condInfo = getConditionInfo(t.driving_conditions);
              return (
                <div key={t.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-white">
                        {formatDate(t.start_date_time, true)}
                      </span>
                      <Badge variant="outline" className={`text-[10px] ${condInfo.color}`}>
                        {condInfo.label}
                      </Badge>
                      <Badge
                        variant={t.tracking_method === 'gps' ? 'success' : 'default'}
                        className="text-[10px]"
                      >
                        {t.tracking_method === 'gps' ? 'GPS ao Vivo' : 'Manual'}
                      </Badge>
                    </div>

                    {t.notes && <p className="text-xs text-slate-400 italic">"{t.notes}"</p>}

                    {t.initial_odometer !== null && t.final_odometer !== null && (
                      <p className="text-[11px] text-slate-500 font-mono">
                        Hodômetro: {t.initial_odometer} km → {t.final_odometer} km
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    <div className="text-base font-black text-emerald-400 font-mono">
                      {formatDistance(t.total_distance)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      {/* Save GPS Trip Modal (with manual distance correction) */}
      <Modal
        isOpen={isSaveGpsModalOpen}
        onClose={() => setIsSaveGpsModalOpen(false)}
        title="Salvar Viagem Gravada via GPS"
        description="Confira os dados coletados e ajuste a distância final se necessário."
        size="md"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs space-y-1">
            <span className="text-slate-400">Distância calculada pelas coordenadas GPS:</span>
            <p className="text-lg font-black text-emerald-400 font-mono">
              {formatDistance(gpsDistance)}
            </p>
          </div>

          <Input
            label="Distância Final (km) - Ajuste manual permitido"
            type="number"
            step="0.1"
            value={saveDistanceAdjusted}
            onChange={e => setSaveDistanceAdjusted(e.target.value)}
            helperText="Você pode calibrar o valor final de acordo com o painel do seu carro"
            required
          />

          <Select
            label="Condição de Condução Predominante"
            value={saveCondition}
            onChange={e => setSaveCondition(e.target.value as DrivingCondition)}
          >
            <option value="city" className="bg-slate-900">Urbano (Cidade)</option>
            <option value="highway" className="bg-slate-900">Rodoviário (Estrada)</option>
            <option value="mixed" className="bg-slate-900">Misto (Cidade + Estrada)</option>
          </Select>

          <Input
            label="Notas do Percurso (Opcional)"
            placeholder="Ex: Volta do trabalho com trânsito leve"
            value={saveNotes}
            onChange={e => setSaveNotes(e.target.value)}
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <Button variant="outline" onClick={() => setIsSaveGpsModalOpen(false)}>
              Descartar
            </Button>
            <Button onClick={handleSaveGpsTrip}>
              Salvar Viagem
            </Button>
          </div>
        </div>
      </Modal>

      {/* Manual Trip Registration Modal (Method 1) */}
      <Modal
        isOpen={isManualModalOpen}
        onClose={() => setIsManualModalOpen(false)}
        title="Registro Manual de Viagem"
        description="Lançamento manual com cálculo automático da distância e conferência de hodômetro."
        size="md"
      >
        <form onSubmit={handleSaveManualTrip} className="space-y-4">
          <Select
            label="Veículo"
            value={manualVehicleId}
            onChange={e => setManualVehicleId(e.target.value)}
            required
          >
            {vehicles.map(v => (
              <option key={v.id} value={v.id} className="bg-slate-900">
                {v.brand} {v.model} ({v.license_plate || v.year})
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Data/Hora Início"
              type="datetime-local"
              value={manualStartDateTime}
              onChange={e => setManualStartDateTime(e.target.value)}
              required
            />
            <Input
              label="Data/Hora Fim"
              type="datetime-local"
              value={manualEndDateTime}
              onChange={e => setManualEndDateTime(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Hodômetro Inicial (km)"
              type="number"
              placeholder="Ex: 19800"
              value={manualInitialOdo}
              onChange={e => handleOdometerChange(e.target.value, manualFinalOdo)}
            />
            <Input
              label="Hodômetro Final (km)"
              type="number"
              placeholder="Ex: 19885"
              value={manualFinalOdo}
              onChange={e => handleOdometerChange(manualInitialOdo, e.target.value)}
            />
          </div>

          {manualOdoError && (
            <p className="text-xs text-rose-400 font-semibold">{manualOdoError}</p>
          )}

          <Input
            label="Distância Total Percorrida (km)"
            type="number"
            step="0.1"
            placeholder="Ex: 85.0"
            value={manualTotalDistance}
            onChange={e => setManualTotalDistance(e.target.value)}
            helperText="Calculado automaticamente se preenchido os hodômetros"
            required
          />

          <Select
            label="Condição de Condução"
            value={manualCondition}
            onChange={e => setManualCondition(e.target.value as DrivingCondition)}
          >
            <option value="city" className="bg-slate-900">Urbano (Cidade)</option>
            <option value="highway" className="bg-slate-900">Rodoviário (Estrada)</option>
            <option value="mixed" className="bg-slate-900">Misto (Cidade + Estrada)</option>
          </Select>

          <Input
            label="Notas"
            placeholder="Ex: Viagem com ar condicionado ligado"
            value={manualNotes}
            onChange={e => setManualNotes(e.target.value)}
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsManualModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={!!manualOdoError}>
              Salvar Viagem
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
