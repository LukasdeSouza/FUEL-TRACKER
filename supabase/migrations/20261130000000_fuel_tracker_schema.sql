-- ==============================================================================
-- AutoFuel — Vehicle Fuel Consumption Tracking System
-- Schema Migration: 20261130000000_fuel_tracker_schema.sql
-- ==============================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- 1. PROFILES TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  preferred_currency TEXT DEFAULT 'BRL',
  distance_unit TEXT DEFAULT 'km',
  volume_unit TEXT DEFAULT 'L',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger for profiles updated_at
DROP TRIGGER IF EXISTS trigger_profiles_updated_at ON public.profiles;
CREATE TRIGGER trigger_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Automatically create profile when a new user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 2. VEHICLES TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  year INTEGER NOT NULL CHECK (year >= 1900 AND year <= 2100),
  version TEXT,
  engine TEXT,
  transmission TEXT,
  tank_capacity NUMERIC NOT NULL CHECK (tank_capacity > 0),
  compatible_fuels TEXT[] NOT NULL DEFAULT '{"gasoline", "ethanol"}',
  reference_city_gasoline NUMERIC CHECK (reference_city_gasoline IS NULL OR reference_city_gasoline > 0),
  reference_highway_gasoline NUMERIC CHECK (reference_highway_gasoline IS NULL OR reference_highway_gasoline > 0),
  reference_city_ethanol NUMERIC CHECK (reference_city_ethanol IS NULL OR reference_city_ethanol > 0),
  reference_highway_ethanol NUMERIC CHECK (reference_highway_ethanol IS NULL OR reference_highway_ethanol > 0),
  license_plate TEXT,
  color TEXT,
  initial_odometer NUMERIC DEFAULT 0 CHECK (initial_odometer >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trigger_vehicles_updated_at ON public.vehicles;
CREATE TRIGGER trigger_vehicles_updated_at
  BEFORE UPDATE ON public.vehicles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_vehicles_user_id ON public.vehicles(user_id);

-- ------------------------------------------------------------------------------
-- 3. FUEL STATIONS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fuel_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  brand TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  latitude NUMERIC,
  longitude NUMERIC,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trigger_fuel_stations_updated_at ON public.fuel_stations;
CREATE TRIGGER trigger_fuel_stations_updated_at
  BEFORE UPDATE ON public.fuel_stations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_fuel_stations_user_id ON public.fuel_stations(user_id);
CREATE INDEX IF NOT EXISTS idx_fuel_stations_city_state ON public.fuel_stations(city, state);

-- ------------------------------------------------------------------------------
-- 4. REFUELINGS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.refuelings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  fuel_station_id UUID REFERENCES public.fuel_stations(id) ON DELETE SET NULL,
  date_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fuel_type TEXT NOT NULL CHECK (fuel_type IN ('gasoline', 'additive_gasoline', 'ethanol', 'diesel', 'cng', 'other')),
  liters NUMERIC NOT NULL CHECK (liters > 0),
  total_amount NUMERIC NOT NULL CHECK (total_amount > 0),
  price_per_liter NUMERIC NOT NULL CHECK (price_per_liter > 0),
  odometer NUMERIC NOT NULL CHECK (odometer >= 0),
  is_full_tank BOOLEAN NOT NULL DEFAULT TRUE,
  latitude NUMERIC,
  longitude NUMERIC,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trigger_refuelings_updated_at ON public.refuelings;
CREATE TRIGGER trigger_refuelings_updated_at
  BEFORE UPDATE ON public.refuelings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_refuelings_user_id ON public.refuelings(user_id);
CREATE INDEX IF NOT EXISTS idx_refuelings_vehicle_id ON public.refuelings(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_refuelings_date_time ON public.refuelings(date_time);
CREATE INDEX IF NOT EXISTS idx_refuelings_station_id ON public.refuelings(fuel_station_id);

-- ------------------------------------------------------------------------------
-- 5. TRIPS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  start_date_time TIMESTAMPTZ NOT NULL,
  end_date_time TIMESTAMPTZ,
  initial_odometer NUMERIC CHECK (initial_odometer IS NULL OR initial_odometer >= 0),
  final_odometer NUMERIC CHECK (final_odometer IS NULL OR final_odometer >= 0),
  total_distance NUMERIC NOT NULL CHECK (total_distance >= 0),
  driving_conditions TEXT NOT NULL CHECK (driving_conditions IN ('city', 'highway', 'mixed')),
  tracking_method TEXT NOT NULL DEFAULT 'manual' CHECK (tracking_method IN ('manual', 'gps')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT check_odometer_consistency CHECK (
    final_odometer IS NULL OR initial_odometer IS NULL OR final_odometer >= initial_odometer
  )
);

DROP TRIGGER IF EXISTS trigger_trips_updated_at ON public.trips;
CREATE TRIGGER trigger_trips_updated_at
  BEFORE UPDATE ON public.trips
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_trips_user_id ON public.trips(user_id);
CREATE INDEX IF NOT EXISTS idx_trips_vehicle_id ON public.trips(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_trips_start_time ON public.trips(start_date_time);

-- ------------------------------------------------------------------------------
-- 6. GPS POINTS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gps_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  latitude NUMERIC NOT NULL,
  longitude NUMERIC NOT NULL,
  accuracy NUMERIC,
  altitude NUMERIC,
  speed NUMERIC,
  heading NUMERIC,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gps_points_trip_id ON public.gps_points(trip_id);
CREATE INDEX IF NOT EXISTS idx_gps_points_user_id ON public.gps_points(user_id);
CREATE INDEX IF NOT EXISTS idx_gps_points_timestamp ON public.gps_points(timestamp);

-- ------------------------------------------------------------------------------
-- 7. CONSUMPTION CYCLES TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.consumption_cycles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  start_refueling_id UUID NOT NULL REFERENCES public.refuelings(id) ON DELETE CASCADE,
  end_refueling_id UUID NOT NULL REFERENCES public.refuelings(id) ON DELETE CASCADE,
  start_odometer NUMERIC NOT NULL,
  end_odometer NUMERIC NOT NULL,
  total_distance NUMERIC NOT NULL CHECK (total_distance > 0),
  total_liters NUMERIC NOT NULL CHECK (total_liters > 0),
  total_cost NUMERIC NOT NULL CHECK (total_cost > 0),
  consumption_kml NUMERIC NOT NULL CHECK (consumption_kml > 0),
  cost_per_km NUMERIC NOT NULL CHECK (cost_per_km > 0),
  fuel_type TEXT NOT NULL,
  is_mixed_fuel BOOLEAN NOT NULL DEFAULT FALSE,
  confidence_level TEXT NOT NULL CHECK (confidence_level IN ('high', 'medium', 'low')),
  partial_refuelings_count INTEGER NOT NULL DEFAULT 0,
  cycle_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trigger_consumption_cycles_updated_at ON public.consumption_cycles;
CREATE TRIGGER trigger_consumption_cycles_updated_at
  BEFORE UPDATE ON public.consumption_cycles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_cycles_user_id ON public.consumption_cycles(user_id);
CREATE INDEX IF NOT EXISTS idx_cycles_vehicle_id ON public.consumption_cycles(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_cycles_end_refueling ON public.consumption_cycles(end_refueling_id);

-- ------------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

-- Profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Vehicles
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own vehicles" ON public.vehicles
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own vehicles" ON public.vehicles
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own vehicles" ON public.vehicles
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own vehicles" ON public.vehicles
  FOR DELETE USING (auth.uid() = user_id);

-- Fuel Stations
ALTER TABLE public.fuel_stations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own stations" ON public.fuel_stations
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own stations" ON public.fuel_stations
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own stations" ON public.fuel_stations
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own stations" ON public.fuel_stations
  FOR DELETE USING (auth.uid() = user_id);

-- Refuelings
ALTER TABLE public.refuelings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own refuelings" ON public.refuelings
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own refuelings" ON public.refuelings
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own refuelings" ON public.refuelings
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own refuelings" ON public.refuelings
  FOR DELETE USING (auth.uid() = user_id);

-- Trips
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own trips" ON public.trips
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own trips" ON public.trips
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own trips" ON public.trips
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own trips" ON public.trips
  FOR DELETE USING (auth.uid() = user_id);

-- GPS Points
ALTER TABLE public.gps_points ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own gps points" ON public.gps_points
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own gps points" ON public.gps_points
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own gps points" ON public.gps_points
  FOR DELETE USING (auth.uid() = user_id);

-- Consumption Cycles
ALTER TABLE public.consumption_cycles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own consumption cycles" ON public.consumption_cycles
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own consumption cycles" ON public.consumption_cycles
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own consumption cycles" ON public.consumption_cycles
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own consumption cycles" ON public.consumption_cycles
  FOR DELETE USING (auth.uid() = user_id);
