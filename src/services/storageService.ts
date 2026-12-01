import { supabase } from '@/lib/supabase';
import { Vehicle, FuelStation, Refueling, Trip, GpsPoint, ConsumptionCycle } from '@/types';
import { calculateConsumptionCycles } from './consumptionCalculator';

const STORAGE_KEYS = {
  VEHICLES: 'autofuel_vehicles_cache',
  STATIONS: 'autofuel_stations_cache',
  REFUELINGS: 'autofuel_refuelings_cache',
  TRIPS: 'autofuel_trips_cache',
  GPS_POINTS: 'autofuel_gps_points_cache',
  CYCLES: 'autofuel_cycles_cache',
};

// Check if tables are verified in Supabase
let supabaseTablesVerified: boolean | null = null;

export async function isSupabaseReady(): Promise<boolean> {
  if (supabaseTablesVerified !== null) return supabaseTablesVerified;
  try {
    const { error } = await supabase.from('vehicles').select('id').limit(1);
    if (!error) {
      supabaseTablesVerified = true;
      return true;
    }
    supabaseTablesVerified = false;
    return false;
  } catch {
    supabaseTablesVerified = false;
    return false;
  }
}

// Local Storage helpers
function getLocal<T>(key: string, defaultValue: T): T {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch {
    return defaultValue;
  }
}

function setLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('LocalStorage write error', err);
  }
}

// ==========================================
// VEHICLES SERVICE
// ==========================================
export async function getVehicles(userId?: string): Promise<Vehicle[]> {
  const ready = await isSupabaseReady();
  if (ready && userId) {
    try {
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        setLocal(STORAGE_KEYS.VEHICLES, data);
        return data as Vehicle[];
      }
    } catch (e) {
      console.warn('Falling back to local storage for vehicles', e);
    }
  }
  return getLocal<Vehicle[]>(STORAGE_KEYS.VEHICLES, []);
}

export async function createVehicle(vehicleData: Omit<Vehicle, 'id' | 'created_at' | 'updated_at'>): Promise<Vehicle> {
  const ready = await isSupabaseReady();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const newVehicle: Vehicle = {
    ...vehicleData,
    id,
    created_at: now,
    updated_at: now,
  };

  if (ready) {
    try {
      const { data, error } = await supabase.from('vehicles').insert([newVehicle]).select().single();
      if (!error && data) {
        const local = getLocal<Vehicle[]>(STORAGE_KEYS.VEHICLES, []);
        setLocal(STORAGE_KEYS.VEHICLES, [data as Vehicle, ...local]);
        return data as Vehicle;
      }
    } catch (e) {
      console.warn('Supabase insert failed, saving locally', e);
    }
  }

  const local = getLocal<Vehicle[]>(STORAGE_KEYS.VEHICLES, []);
  const updated = [newVehicle, ...local];
  setLocal(STORAGE_KEYS.VEHICLES, updated);
  return newVehicle;
}

export async function updateVehicle(id: string, updates: Partial<Vehicle>): Promise<Vehicle> {
  const ready = await isSupabaseReady();
  const now = new Date().toISOString();
  
  if (ready) {
    try {
      const { data, error } = await supabase
        .from('vehicles')
        .update({ ...updates, updated_at: now })
        .eq('id', id)
        .select()
        .single();
      if (!error && data) {
        const local = getLocal<Vehicle[]>(STORAGE_KEYS.VEHICLES, []);
        const updatedLocal = local.map(v => (v.id === id ? (data as Vehicle) : v));
        setLocal(STORAGE_KEYS.VEHICLES, updatedLocal);
        return data as Vehicle;
      }
    } catch (e) {
      console.warn('Supabase update failed, updating locally', e);
    }
  }

  const local = getLocal<Vehicle[]>(STORAGE_KEYS.VEHICLES, []);
  let updatedVehicle: Vehicle | null = null;
  const updated = local.map(v => {
    if (v.id === id) {
      updatedVehicle = { ...v, ...updates, updated_at: now };
      return updatedVehicle;
    }
    return v;
  });
  setLocal(STORAGE_KEYS.VEHICLES, updated);
  return updatedVehicle || ({ id, ...updates } as Vehicle);
}

export async function deleteVehicle(id: string): Promise<void> {
  const ready = await isSupabaseReady();
  if (ready) {
    try {
      await supabase.from('vehicles').delete().eq('id', id);
    } catch (e) {
      console.warn('Supabase delete failed', e);
    }
  }
  const local = getLocal<Vehicle[]>(STORAGE_KEYS.VEHICLES, []);
  setLocal(STORAGE_KEYS.VEHICLES, local.filter(v => v.id !== id));

  // Also clean up linked refuelings, trips and cycles
  const refuelings = getLocal<Refueling[]>(STORAGE_KEYS.REFUELINGS, []);
  setLocal(STORAGE_KEYS.REFUELINGS, refuelings.filter(r => r.vehicle_id !== id));

  const trips = getLocal<Trip[]>(STORAGE_KEYS.TRIPS, []);
  setLocal(STORAGE_KEYS.TRIPS, trips.filter(t => t.vehicle_id !== id));

  const cycles = getLocal<ConsumptionCycle[]>(STORAGE_KEYS.CYCLES, []);
  setLocal(STORAGE_KEYS.CYCLES, cycles.filter(c => c.vehicle_id !== id));
}

// ==========================================
// FUEL STATIONS SERVICE
// ==========================================
export async function getFuelStations(userId?: string): Promise<FuelStation[]> {
  const ready = await isSupabaseReady();
  if (ready && userId) {
    try {
      const { data, error } = await supabase
        .from('fuel_stations')
        .select('*')
        .eq('user_id', userId)
        .order('name', { ascending: true });
      if (!error && Array.isArray(data)) {
        setLocal(STORAGE_KEYS.STATIONS, data);
        return data as FuelStation[];
      }
    } catch (e) {
      console.warn('Falling back to local storage for stations', e);
    }
  }
  return getLocal<FuelStation[]>(STORAGE_KEYS.STATIONS, []);
}

export async function createFuelStation(stationData: Omit<FuelStation, 'id' | 'created_at' | 'updated_at'>): Promise<FuelStation> {
  const ready = await isSupabaseReady();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const newStation: FuelStation = {
    ...stationData,
    id,
    created_at: now,
    updated_at: now,
  };

  if (ready) {
    try {
      const { data, error } = await supabase.from('fuel_stations').insert([newStation]).select().single();
      if (!error && data) {
        const local = getLocal<FuelStation[]>(STORAGE_KEYS.STATIONS, []);
        setLocal(STORAGE_KEYS.STATIONS, [...local, data as FuelStation]);
        return data as FuelStation;
      }
    } catch (e) {
      console.warn('Supabase insert station failed, saving locally', e);
    }
  }

  const local = getLocal<FuelStation[]>(STORAGE_KEYS.STATIONS, []);
  setLocal(STORAGE_KEYS.STATIONS, [...local, newStation]);
  return newStation;
}

export async function deleteFuelStation(id: string): Promise<void> {
  const ready = await isSupabaseReady();
  if (ready) {
    try {
      await supabase.from('fuel_stations').delete().eq('id', id);
    } catch (e) {
      console.warn('Supabase station delete failed', e);
    }
  }
  const local = getLocal<FuelStation[]>(STORAGE_KEYS.STATIONS, []);
  setLocal(STORAGE_KEYS.STATIONS, local.filter(s => s.id !== id));
}

// ==========================================
// REFUELINGS & CYCLES SERVICE
// ==========================================
export async function getRefuelings(vehicleId?: string, userId?: string): Promise<Refueling[]> {
  const ready = await isSupabaseReady();
  if (ready && userId) {
    try {
      let query = supabase
        .from('refuelings')
        .select('*, fuel_station:fuel_stations(*)')
        .eq('user_id', userId)
        .order('date_time', { ascending: false });

      if (vehicleId) {
        query = query.eq('vehicle_id', vehicleId);
      }

      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        const allLocal = getLocal<Refueling[]>(STORAGE_KEYS.REFUELINGS, []);
        const filtered = vehicleId ? allLocal.filter(r => r.vehicle_id !== vehicleId) : [];
        setLocal(STORAGE_KEYS.REFUELINGS, [...data as Refueling[], ...filtered]);
        return data as Refueling[];
      }
    } catch (e) {
      console.warn('Falling back to local storage for refuelings', e);
    }
  }

  const all = getLocal<Refueling[]>(STORAGE_KEYS.REFUELINGS, []);
  if (vehicleId) {
    return all.filter(r => r.vehicle_id === vehicleId).sort((a, b) => 
      new Date(b.date_time).getTime() - new Date(a.date_time).getTime()
    );
  }
  return all.sort((a, b) => new Date(b.date_time).getTime() - new Date(a.date_time).getTime());
}

export async function createRefueling(
  refuelingData: Omit<Refueling, 'id' | 'created_at' | 'updated_at'>,
  vehicle?: Vehicle
): Promise<Refueling> {
  const ready = await isSupabaseReady();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const newRefueling: Refueling = {
    ...refuelingData,
    id,
    created_at: now,
    updated_at: now,
  };

  if (ready) {
    try {
      const { data, error } = await supabase.from('refuelings').insert([newRefueling]).select('*, fuel_station:fuel_stations(*)').single();
      if (!error && data) {
        const local = getLocal<Refueling[]>(STORAGE_KEYS.REFUELINGS, []);
        setLocal(STORAGE_KEYS.REFUELINGS, [data as Refueling, ...local]);
        // Trigger cycle recalculation
        await recalculateAndStoreCycles(newRefueling.vehicle_id, vehicle);
        return data as Refueling;
      }
    } catch (e) {
      console.warn('Supabase refueling insert failed, saving locally', e);
    }
  }

  const local = getLocal<Refueling[]>(STORAGE_KEYS.REFUELINGS, []);
  setLocal(STORAGE_KEYS.REFUELINGS, [newRefueling, ...local]);
  await recalculateAndStoreCycles(newRefueling.vehicle_id, vehicle);
  return newRefueling;
}

export async function deleteRefueling(id: string, vehicleId: string, vehicle?: Vehicle): Promise<void> {
  const ready = await isSupabaseReady();
  if (ready) {
    try {
      await supabase.from('refuelings').delete().eq('id', id);
    } catch (e) {
      console.warn('Supabase refueling delete failed', e);
    }
  }
  const local = getLocal<Refueling[]>(STORAGE_KEYS.REFUELINGS, []);
  setLocal(STORAGE_KEYS.REFUELINGS, local.filter(r => r.id !== id));
  await recalculateAndStoreCycles(vehicleId, vehicle);
}

// Recalculates and caches consumption cycles for a vehicle
export async function recalculateAndStoreCycles(vehicleId: string, vehicle?: Vehicle): Promise<ConsumptionCycle[]> {
  const refuelings = await getRefuelings(vehicleId);
  const { cycles } = calculateConsumptionCycles(refuelings, vehicle);
  
  // Cache in local storage
  const allCycles = getLocal<ConsumptionCycle[]>(STORAGE_KEYS.CYCLES, []);
  const otherVehicleCycles = allCycles.filter(c => c.vehicle_id !== vehicleId);
  setLocal(STORAGE_KEYS.CYCLES, [...cycles, ...otherVehicleCycles]);

  // If Supabase is available, sync to consumption_cycles table
  const ready = await isSupabaseReady();
  if (ready && cycles.length > 0) {
    try {
      // Upsert cycles
      await supabase.from('consumption_cycles').upsert(cycles.map(c => ({
        id: c.id,
        user_id: c.user_id,
        vehicle_id: c.vehicle_id,
        start_refueling_id: c.start_refueling_id,
        end_refueling_id: c.end_refueling_id,
        start_odometer: c.start_odometer,
        end_odometer: c.end_odometer,
        total_distance: c.total_distance,
        total_liters: c.total_liters,
        total_cost: c.total_cost,
        consumption_kml: c.consumption_kml,
        cost_per_km: c.cost_per_km,
        fuel_type: c.fuel_type,
        is_mixed_fuel: c.is_mixed_fuel,
        confidence_level: c.confidence_level,
        partial_refuelings_count: c.partial_refuelings_count,
        cycle_notes: c.cycle_notes
      })));
    } catch (e) {
      console.warn('Supabase cycles sync notice', e);
    }
  }

  return cycles;
}

export function getCycles(vehicleId?: string): ConsumptionCycle[] {
  const all = getLocal<ConsumptionCycle[]>(STORAGE_KEYS.CYCLES, []);
  if (vehicleId) {
    return all.filter(c => c.vehicle_id === vehicleId).sort((a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }
  return all;
}

// ==========================================
// TRIPS & GPS POINTS SERVICE
// ==========================================
export async function getTrips(vehicleId?: string, userId?: string): Promise<Trip[]> {
  const ready = await isSupabaseReady();
  if (ready && userId) {
    try {
      let query = supabase
        .from('trips')
        .select('*')
        .eq('user_id', userId)
        .order('start_date_time', { ascending: false });

      if (vehicleId) {
        query = query.eq('vehicle_id', vehicleId);
      }

      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        const allLocal = getLocal<Trip[]>(STORAGE_KEYS.TRIPS, []);
        const filtered = vehicleId ? allLocal.filter(t => t.vehicle_id !== vehicleId) : [];
        setLocal(STORAGE_KEYS.TRIPS, [...data as Trip[], ...filtered]);
        return data as Trip[];
      }
    } catch (e) {
      console.warn('Falling back to local storage for trips', e);
    }
  }

  const all = getLocal<Trip[]>(STORAGE_KEYS.TRIPS, []);
  if (vehicleId) {
    return all.filter(t => t.vehicle_id === vehicleId).sort((a, b) =>
      new Date(b.start_date_time).getTime() - new Date(a.start_date_time).getTime()
    );
  }
  return all.sort((a, b) => new Date(b.start_date_time).getTime() - new Date(a.start_date_time).getTime());
}

export async function createTrip(
  tripData: Omit<Trip, 'id' | 'created_at' | 'updated_at'>,
  gpsPoints?: Omit<GpsPoint, 'id' | 'created_at'>[]
): Promise<Trip> {
  const ready = await isSupabaseReady();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const newTrip: Trip = {
    ...tripData,
    id,
    created_at: now,
    updated_at: now,
  };

  if (ready) {
    try {
      const { data, error } = await supabase.from('trips').insert([newTrip]).select().single();
      if (!error && data) {
        if (gpsPoints && gpsPoints.length > 0) {
          const formattedPoints = gpsPoints.map(p => ({
            ...p,
            id: crypto.randomUUID(),
            trip_id: id,
            created_at: now,
          }));
          await supabase.from('gps_points').insert(formattedPoints);
        }
        const local = getLocal<Trip[]>(STORAGE_KEYS.TRIPS, []);
        setLocal(STORAGE_KEYS.TRIPS, [data as Trip, ...local]);
        return data as Trip;
      }
    } catch (e) {
      console.warn('Supabase trip insert failed, saving locally', e);
    }
  }

  const local = getLocal<Trip[]>(STORAGE_KEYS.TRIPS, []);
  setLocal(STORAGE_KEYS.TRIPS, [newTrip, ...local]);

  if (gpsPoints && gpsPoints.length > 0) {
    const formattedPoints: GpsPoint[] = gpsPoints.map(p => ({
      ...p,
      id: crypto.randomUUID(),
      trip_id: id,
      created_at: now,
    }));
    const localPoints = getLocal<GpsPoint[]>(STORAGE_KEYS.GPS_POINTS, []);
    setLocal(STORAGE_KEYS.GPS_POINTS, [...localPoints, ...formattedPoints]);
  }

  return newTrip;
}

export async function getGpsPointsForTrip(tripId: string): Promise<GpsPoint[]> {
  const ready = await isSupabaseReady();
  if (ready) {
    try {
      const { data, error } = await supabase
        .from('gps_points')
        .select('*')
        .eq('trip_id', tripId)
        .order('timestamp', { ascending: true });
      if (!error && data && data.length > 0) {
        return data as GpsPoint[];
      }
    } catch (e) {
      console.warn('Falling back to local storage for GPS points', e);
    }
  }
  const all = getLocal<GpsPoint[]>(STORAGE_KEYS.GPS_POINTS, []);
  return all.filter(p => p.trip_id === tripId).sort((a, b) =>
    new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
}

// ==========================================
// SEED REALISTIC INITIAL DATA (Demo Mode Only)
// ==========================================
export async function seedSampleData(userId: string, force = false): Promise<void> {
  const initKey = `autofuel_demo_initialized_${userId}`;
  if (localStorage.getItem(initKey) && !force) {
    // Already initialized once for demo; do not overwrite user changes or deletions!
    return;
  }
  localStorage.setItem(initKey, 'true');

  const existingVehicles = getLocal<Vehicle[]>(STORAGE_KEYS.VEHICLES, []);
  if (existingVehicles.length > 0 && !force) return;

  const now = new Date();
  const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

  // 1. Sample Vehicle: Toyota Corolla Altis 2.0 Flex 2023
  const vehicleId = crypto.randomUUID();
  const vehicle: Vehicle = {
    id: vehicleId,
    user_id: userId,
    brand: 'Toyota',
    model: 'Corolla',
    year: 2023,
    version: 'Altis Premium Flex 2.0',
    engine: '2.0 Dynamic Force 177cv',
    transmission: 'CVT Direct Shift',
    tank_capacity: 50,
    compatible_fuels: ['gasoline', 'additive_gasoline', 'ethanol'],
    reference_city_gasoline: 11.9,
    reference_highway_gasoline: 14.2,
    reference_city_ethanol: 8.3,
    reference_highway_ethanol: 9.8,
    license_plate: 'BRA-2E24',
    color: 'Prata Metálico',
    initial_odometer: 18400,
    is_active: true,
    created_at: daysAgo(60),
    updated_at: daysAgo(60),
  };

  // 2. Sample Fuel Stations in Brazil
  const station1Id = crypto.randomUUID();
  const station2Id = crypto.randomUUID();
  const stations: FuelStation[] = [
    {
      id: station1Id,
      user_id: userId,
      name: 'Posto Shell Select - Av. Paulista',
      brand: 'Shell',
      address: 'Av. Paulista, 1500 - Bela Vista',
      city: 'São Paulo',
      state: 'SP',
      latitude: -23.5614,
      longitude: -46.6565,
      created_at: daysAgo(60),
      updated_at: daysAgo(60),
    },
    {
      id: station2Id,
      user_id: userId,
      name: 'Posto Ipiranga Rodoanel KM 21',
      brand: 'Ipiranga',
      address: 'Rod. Mario Covas, s/n',
      city: 'Osasco',
      state: 'SP',
      latitude: -23.5329,
      longitude: -46.7917,
      created_at: daysAgo(60),
      updated_at: daysAgo(60),
    }
  ];

  // 3. Sample Real-World Refueling History demonstrating the full-tank-to-full-tank logic:
  // - Cycle 1: Started full at 18.500 km. Partial at 18.780 km (20L). Full at 19.050 km (25L). Total distance: 550 km. Total liters: 45L. Consumption: 12.22 km/L.
  // - Cycle 2: From 19.050 km to 19.580 km (530 km). Full tank: 44.5L Gasoline. Consumption: 11.91 km/L.
  // - Cycle 3: From 19.580 km to 19.960 km (380 km). Full tank: 46.0L Ethanol. Consumption: 8.26 km/L.
  const refuelings: Refueling[] = [
    {
      id: crypto.randomUUID(),
      user_id: userId,
      vehicle_id: vehicleId,
      fuel_station_id: station1Id,
      date_time: daysAgo(42),
      fuel_type: 'gasoline',
      liters: 48.0,
      total_amount: 287.52,
      price_per_liter: 5.99,
      odometer: 18500,
      is_full_tank: true,
      latitude: -23.5614,
      longitude: -46.6565,
      notes: 'Primeiro abastecimento completo para início do ciclo de controle.',
      created_at: daysAgo(42),
      updated_at: daysAgo(42),
    },
    {
      id: crypto.randomUUID(),
      user_id: userId,
      vehicle_id: vehicleId,
      fuel_station_id: station2Id,
      date_time: daysAgo(35),
      fuel_type: 'gasoline',
      liters: 20.0,
      total_amount: 119.80,
      price_per_liter: 5.99,
      odometer: 18780,
      is_full_tank: false, // Partial!
      latitude: -23.5329,
      longitude: -46.7917,
      notes: 'Abastecimento rápido antes da serra.',
      created_at: daysAgo(35),
      updated_at: daysAgo(35),
    },
    {
      id: crypto.randomUUID(),
      user_id: userId,
      vehicle_id: vehicleId,
      fuel_station_id: station1Id,
      date_time: daysAgo(28),
      fuel_type: 'gasoline',
      liters: 25.0,
      total_amount: 152.25,
      price_per_liter: 6.09,
      odometer: 19050,
      is_full_tank: true, // Completes Cycle 1!
      latitude: -23.5614,
      longitude: -46.6565,
      notes: 'Encheu o tanque no mesmo posto de origem.',
      created_at: daysAgo(28),
      updated_at: daysAgo(28),
    },
    {
      id: crypto.randomUUID(),
      user_id: userId,
      vehicle_id: vehicleId,
      fuel_station_id: station1Id,
      date_time: daysAgo(14),
      fuel_type: 'gasoline',
      liters: 44.5,
      total_amount: 271.00,
      price_per_liter: 6.09,
      odometer: 19580,
      is_full_tank: true, // Completes Cycle 2!
      latitude: -23.5614,
      longitude: -46.6565,
      notes: 'Semana com trajeto 70% estrada.',
      created_at: daysAgo(14),
      updated_at: daysAgo(14),
    },
    {
      id: crypto.randomUUID(),
      user_id: userId,
      vehicle_id: vehicleId,
      fuel_station_id: station2Id,
      date_time: daysAgo(3),
      fuel_type: 'ethanol',
      liters: 46.0,
      total_amount: 178.94,
      price_per_liter: 3.89,
      odometer: 19960,
      is_full_tank: true, // Completes Cycle 3 (Ethanol)!
      latitude: -23.5329,
      longitude: -46.7917,
      notes: 'Teste com Etanol hidratado.',
      created_at: daysAgo(3),
      updated_at: daysAgo(3),
    }
  ];

  // 4. Sample Trips
  const trips: Trip[] = [
    {
      id: crypto.randomUUID(),
      user_id: userId,
      vehicle_id: vehicleId,
      start_date_time: daysAgo(5),
      end_date_time: daysAgo(5),
      initial_odometer: 19820,
      final_odometer: 19890,
      total_distance: 70.0,
      driving_conditions: 'highway',
      tracking_method: 'manual',
      notes: 'Ida e volta para reunião em Campinas.',
      created_at: daysAgo(5),
      updated_at: daysAgo(5),
    },
    {
      id: crypto.randomUUID(),
      user_id: userId,
      vehicle_id: vehicleId,
      start_date_time: daysAgo(1),
      end_date_time: daysAgo(1),
      initial_odometer: 19960,
      final_odometer: 19985,
      total_distance: 25.0,
      driving_conditions: 'city',
      tracking_method: 'gps',
      notes: 'Trajeto casa - trabalho pela Marginal Pinheiros.',
      created_at: daysAgo(1),
      updated_at: daysAgo(1),
    }
  ];

  setLocal(STORAGE_KEYS.VEHICLES, [vehicle]);
  setLocal(STORAGE_KEYS.STATIONS, stations);
  setLocal(STORAGE_KEYS.REFUELINGS, refuelings);
  setLocal(STORAGE_KEYS.TRIPS, trips);

  // Recalculate cycles
  const { cycles } = calculateConsumptionCycles(refuelings, vehicle);
  setLocal(STORAGE_KEYS.CYCLES, cycles);
}
