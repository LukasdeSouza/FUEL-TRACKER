// Type definitions for AutoFuel System

export type FuelType = 'gasoline' | 'additive_gasoline' | 'ethanol' | 'diesel' | 'cng' | 'other';

export type DrivingCondition = 'city' | 'highway' | 'mixed';

export type TrackingMethod = 'manual' | 'gps';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface Profile {
  id: string;
  email: string;
  full_name?: string | null;
  avatar_url?: string | null;
  preferred_currency: string;
  distance_unit: string;
  volume_unit: string;
  created_at: string;
  updated_at: string;
}

export interface Vehicle {
  id: string;
  user_id: string;
  brand: string;
  model: string;
  year: number;
  version?: string;
  engine?: string;
  transmission?: string;
  tank_capacity: number;
  compatible_fuels: FuelType[];
  reference_city_gasoline?: number | null;
  reference_highway_gasoline?: number | null;
  reference_city_ethanol?: number | null;
  reference_highway_ethanol?: number | null;
  license_plate?: string;
  color?: string;
  initial_odometer?: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface FuelStation {
  id: string;
  user_id: string;
  name: string;
  brand?: string;
  address?: string;
  city?: string;
  state?: string;
  latitude?: number | null;
  longitude?: number | null;
  created_at: string;
  updated_at: string;
}

export interface Refueling {
  id: string;
  user_id: string;
  vehicle_id: string;
  fuel_station_id?: string | null;
  fuel_station?: FuelStation;
  date_time: string;
  fuel_type: FuelType;
  liters: number;
  total_amount: number;
  price_per_liter: number;
  odometer: number;
  is_full_tank: boolean;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Trip {
  id: string;
  user_id: string;
  vehicle_id: string;
  start_date_time: string;
  end_date_time?: string;
  initial_odometer?: number | null;
  final_odometer?: number | null;
  total_distance: number;
  driving_conditions: DrivingCondition;
  tracking_method: TrackingMethod;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface GpsPoint {
  id: string;
  user_id: string;
  trip_id: string;
  timestamp: string;
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  altitude?: number | null;
  speed?: number | null;
  heading?: number | null;
  created_at: string;
}

export interface ConsumptionCycle {
  id: string;
  user_id: string;
  vehicle_id: string;
  start_refueling_id: string;
  end_refueling_id: string;
  start_refueling?: Refueling;
  end_refueling?: Refueling;
  start_odometer: number;
  end_odometer: number;
  total_distance: number;
  total_liters: number;
  total_cost: number;
  consumption_kml: number;
  cost_per_km: number;
  fuel_type: FuelType | 'mixed';
  is_mixed_fuel: boolean;
  confidence_level: ConfidenceLevel;
  partial_refuelings_count: number;
  cycle_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface FuelStationPerformance {
  station: FuelStation;
  cycleCount: number;
  refuelingCount: number;
  averageConsumption: number;
  averageCostPerKm: number;
  averagePricePerLiter: number;
  fuelTypesUsed: FuelType[];
  historicalDiffPercent: number; // e.g. -4.5% or +2.1%
  anomalyDetected: boolean;
  anomalyMessage?: string;
}

export interface AnomalyReport {
  id: string;
  type: 'consumption_high' | 'consumption_low' | 'odometer_inconsistency' | 'fuel_type_mixed' | 'station_variance';
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'alert';
  date: string;
  vehicle_id: string;
  refueling_id?: string;
}
