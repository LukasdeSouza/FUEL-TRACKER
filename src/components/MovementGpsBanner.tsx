import React, { useEffect, useRef, useState } from 'react';
import { calculateHaversineDistance, formatNumber } from '@/lib/utils';
import { MapPin, Navigation, Radio, X, CheckCircle2, RotateCcw, AlertCircle } from 'lucide-react';
import { Button } from './ui/Button';

interface MovementGpsBannerProps {
  vehicleId?: string;
  onApplyDistanceKm: (km: number) => void;
}

const GPS_DISTANCE_STORAGE_KEY = 'autofuel_live_gps_km';

export const MovementGpsBanner: React.FC<MovementGpsBannerProps> = ({
  vehicleId,
  onApplyDistanceKm,
}) => {
  const storageKey = `${GPS_DISTANCE_STORAGE_KEY}_${vehicleId || 'default'}`;

  const [isTracking, setIsTracking] = useState(false);
  const [movementDetected, setMovementDetected] = useState(false);
  const [dismissedPrompt, setDismissedPrompt] = useState(false);
  const [distanceKm, setDistanceKm] = useState<number>(() => {
    const saved = localStorage.getItem(storageKey);
    return saved ? parseFloat(saved) || 0 : 0;
  });
  const [speedKmh, setSpeedKmh] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const lastCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const motionHitsRef = useRef<number[]>([]);

  // Sync saved distance when vehicle changes
  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    setDistanceKm(saved ? parseFloat(saved) || 0 : 0);
  }, [storageKey]);

  // Persist distance
  useEffect(() => {
    localStorage.setItem(storageKey, distanceKm.toFixed(3));
  }, [distanceKm, storageKey]);

  // Detect vehicle movement via DeviceMotion accelerometer
  useEffect(() => {
    if (isTracking || dismissedPrompt) return;
    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return;

    const handleMotion = (event: DeviceMotionEvent) => {
      const acc = event.acceleration;
      const accG = event.accelerationIncludingGravity;

      let netMag = 0;
      if (acc && acc.x !== null && acc.y !== null && acc.z !== null) {
        netMag = Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z);
      } else if (accG && accG.x !== null && accG.y !== null && accG.z !== null) {
        const total = Math.sqrt(accG.x * accG.x + accG.y * accG.y + accG.z * accG.z);
        netMag = Math.abs(total - 9.81);
      }

      // Detect sustained motion (> 1.8 m/s² multiple times in 6s)
      if (netMag > 1.8) {
        const now = Date.now();
        motionHitsRef.current = motionHitsRef.current.filter(t => now - t < 6000);
        motionHitsRef.current.push(now);

        if (motionHitsRef.current.length >= 4) {
          setMovementDetected(true);
        }
      }
    };

    window.addEventListener('devicemotion', handleMotion);
    return () => window.removeEventListener('devicemotion', handleMotion);
  }, [isTracking, dismissedPrompt]);

  // Cleanup GPS watch on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const startGpsTracking = () => {
    setGpsError(null);

    if (!('geolocation' in navigator)) {
      setGpsError('Seu navegador não suporta localização (GPS).');
      return;
    }

    setIsTracking(true);
    setMovementDetected(false);

    watchIdRef.current = navigator.geolocation.watchPosition(
      pos => {
        const { latitude, longitude, accuracy: acc, speed } = pos.coords;
        setAccuracy(acc ? Math.round(acc) : null);

        if (speed !== null && speed >= 0) {
          const kmh = Math.round(speed * 3.6);
          setSpeedKmh(kmh);
        }

        // Ignore very inaccurate points (> 60m)
        if (acc && acc > 60) return;

        if (lastCoordsRef.current) {
          const deltaKm = calculateHaversineDistance(
            lastCoordsRef.current.lat,
            lastCoordsRef.current.lng,
            latitude,
            longitude
          );

          // Ignore micro-drift (< 15m) and unrealistic GPS jumps (> 2km in single tick)
          if (deltaKm >= 0.015 && deltaKm < 2.0) {
            setDistanceKm(prev => prev + deltaKm);
            lastCoordsRef.current = { lat: latitude, lng: longitude };
          }
        } else {
          lastCoordsRef.current = { lat: latitude, lng: longitude };
        }
      },
      err => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError('Permissão de localização negada. Ative o GPS nas configurações do navegador.');
          stopGpsTracking();
        } else {
          setGpsError('Buscando sinal de GPS...');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 4000,
        timeout: 15000,
      }
    );
  };

  const stopGpsTracking = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    lastCoordsRef.current = null;
    setSpeedKmh(null);
    setIsTracking(false);
  };

  const resetGpsDistance = () => {
    setDistanceKm(0);
    localStorage.setItem(storageKey, '0');
  };

  // State 1: GPS Actively Tracking
  if (isTracking) {
    return (
      <div className="rounded-2xl bg-red-600 text-white p-4 shadow-md shadow-red-600/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-yellow-400 text-slate-950 flex items-center justify-center shrink-0 animate-pulse">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-yellow-300">
                GPS Ativo
              </span>
              {accuracy !== null && (
                <span className="text-[11px] bg-red-700 px-2 py-0.5 rounded-full text-red-100">
                  ±{accuracy}m
                </span>
              )}
              {speedKmh !== null && speedKmh > 0 && (
                <span className="text-[11px] bg-yellow-400 text-slate-950 font-bold px-2 py-0.5 rounded-full">
                  {speedKmh} km/h
                </span>
              )}
            </div>
            <p className="text-xl font-black tracking-tight mt-0.5">
              {formatNumber(distanceKm, 1)} km <span className="text-xs font-normal text-red-100">rodados</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {distanceKm > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onApplyDistanceKm(Number(distanceKm.toFixed(1)))}
              className="gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Usar {formatNumber(distanceKm, 1)} km
            </Button>
          )}
          {distanceKm > 0 && (
            <button
              type="button"
              onClick={resetGpsDistance}
              className="p-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs transition-colors"
              title="Zerar quilometragem do GPS"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={stopGpsTracking}
            className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors"
          >
            Parar
          </button>
        </div>
      </div>
    );
  }

  // State 2: Movement Detected Prompt (Yellow/White/Red Alert)
  if (movementDetected && !dismissedPrompt) {
    return (
      <div className="rounded-2xl bg-yellow-50 border-2 border-yellow-400 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-yellow-400 text-slate-950 flex items-center justify-center shrink-0">
            <Navigation className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-extrabold text-slate-900">
              Detectamos movimento! Você está rodando?
            </h4>
            <p className="text-xs text-slate-600 mt-0.5">
              Ative a localização para contar os quilômetros rodados automaticamente.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button type="button" size="sm" onClick={startGpsTracking} className="gap-1.5">
            <MapPin className="w-3.5 h-3.5" />
            Ativar Localização
          </Button>
          <button
            type="button"
            onClick={() => setDismissedPrompt(true)}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-yellow-100 transition-colors"
            title="Dispensar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // State 3: Clean compact idle bar
  return (
    <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-sm">
      <div className="flex items-center gap-2.5 text-xs text-slate-600">
        <div className="w-8 h-8 rounded-xl bg-yellow-100 text-red-600 flex items-center justify-center shrink-0">
          <MapPin className="w-4 h-4" />
        </div>
        <div>
          <span className="font-bold text-slate-800 block">Localização (GPS)</span>
          <span className="text-[11px] text-slate-500">
            {gpsError ? (
              <span className="text-red-600 font-medium inline-flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {gpsError}
              </span>
            ) : distanceKm > 0 ? (
              `Última distância medida: ${formatNumber(distanceKm, 1)} km`
            ) : (
              'Pede automaticamente ao detectar movimento ou ative abaixo'
            )}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-center">
        {distanceKm > 0 && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onApplyDistanceKm(Number(distanceKm.toFixed(1)))}
          >
            Usar {formatNumber(distanceKm, 1)} km
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={startGpsTracking}
          className="border-red-200 text-red-600 hover:bg-red-50 gap-1.5"
        >
          <Navigation className="w-3.5 h-3.5" />
          Ativar GPS
        </Button>
      </div>
    </div>
  );
};
