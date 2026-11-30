import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { FuelType, ConfidenceLevel, DrivingCondition } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Format currency in BRL (R$ 0,00)
export function formatCurrency(value: number): string {
  if (value === undefined || value === null || isNaN(value)) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

// Format numbers with pt-BR separators
export function formatNumber(value: number, decimals: number = 2): string {
  if (value === undefined || value === null || isNaN(value)) return '0';
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

// Format distance (km)
export function formatDistance(km: number): string {
  return `${formatNumber(km, 1)} km`;
}

// Format liters (L)
export function formatLiters(liters: number): string {
  return `${formatNumber(liters, 2)} L`;
}

// Format consumption (km/L)
export function formatConsumption(kml: number): string {
  if (!kml || isNaN(kml)) return '-';
  return `${formatNumber(kml, 2)} km/L`;
}

// Format dates in pt-BR
export function formatDate(dateStr: string, includeTime: boolean = false): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  
  const options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {})
  };
  return new Intl.DateTimeFormat('pt-BR', options).format(date);
}

// Fuel type translation and badge color
export function getFuelTypeInfo(fuelType: FuelType | 'mixed' | string) {
  switch (fuelType) {
    case 'gasoline':
      return { label: 'Gasolina Comum', color: 'bg-blue-500/10 text-blue-400 border-blue-500/20' };
    case 'additive_gasoline':
      return { label: 'Gasolina Aditivada', color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' };
    case 'ethanol':
      return { label: 'Etanol', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' };
    case 'diesel':
      return { label: 'Diesel', color: 'bg-amber-500/10 text-amber-400 border-amber-500/20' };
    case 'cng':
      return { label: 'GNV', color: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20' };
    case 'mixed':
      return { label: 'Combustível Misto', color: 'bg-purple-500/10 text-purple-400 border-purple-500/20' };
    default:
      return { label: 'Outro', color: 'bg-slate-500/10 text-slate-400 border-slate-500/20' };
  }
}

// Driving condition translation
export function getConditionInfo(condition: DrivingCondition) {
  switch (condition) {
    case 'city':
      return { label: 'Urbano (Cidade)', color: 'text-amber-400' };
    case 'highway':
      return { label: 'Rodoviário (Estrada)', color: 'text-emerald-400' };
    case 'mixed':
      return { label: 'Misto', color: 'text-blue-400' };
  }
}

// Confidence level badge
export function getConfidenceBadge(level: ConfidenceLevel) {
  switch (level) {
    case 'high':
      return { label: 'Alta Confiança', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' };
    case 'medium':
      return { label: 'Média Confiança', color: 'bg-amber-500/15 text-amber-400 border-amber-500/30' };
    case 'low':
      return { label: 'Baixa Confiança', color: 'bg-rose-500/15 text-rose-400 border-rose-500/30' };
  }
}

// Haversine formula to calculate distance between two GPS coordinates in kilometers
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
