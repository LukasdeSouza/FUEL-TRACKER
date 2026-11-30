import React, { createContext, useContext, useEffect, useState } from 'react';
import { Vehicle } from '@/types';
import { useAuth } from './AuthContext';
import { getVehicles, createVehicle, updateVehicle, deleteVehicle } from '@/services/storageService';

interface VehicleContextType {
  vehicles: Vehicle[];
  selectedVehicle: Vehicle | null;
  loading: boolean;
  selectVehicle: (vehicleId: string) => void;
  addVehicle: (vehicleData: Omit<Vehicle, 'id' | 'created_at' | 'updated_at'>) => Promise<Vehicle>;
  editVehicle: (id: string, updates: Partial<Vehicle>) => Promise<Vehicle>;
  removeVehicle: (id: string) => Promise<void>;
  refreshVehicles: () => Promise<void>;
}

const VehicleContext = createContext<VehicleContextType | undefined>(undefined);

export const VehicleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchVehicles = async () => {
    setLoading(true);
    try {
      const data = await getVehicles(user?.id);
      setVehicles(data);

      // Check if there is a previously selected vehicle in localStorage
      const savedVehicleId = localStorage.getItem('autofuel_selected_vehicle_id');
      const found = data.find(v => v.id === savedVehicleId);
      
      if (found) {
        setSelectedVehicle(found);
      } else if (data.length > 0) {
        setSelectedVehicle(data[0]);
        localStorage.setItem('autofuel_selected_vehicle_id', data[0].id);
      } else {
        setSelectedVehicle(null);
      }
    } catch (err) {
      console.error('Error fetching vehicles', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchVehicles();
    } else {
      setVehicles([]);
      setSelectedVehicle(null);
      setLoading(false);
    }
  }, [user?.id]);

  const selectVehicle = (vehicleId: string) => {
    const found = vehicles.find(v => v.id === vehicleId);
    if (found) {
      setSelectedVehicle(found);
      localStorage.setItem('autofuel_selected_vehicle_id', vehicleId);
    }
  };

  const addVehicle = async (vehicleData: Omit<Vehicle, 'id' | 'created_at' | 'updated_at'>): Promise<Vehicle> => {
    const newVehicle = await createVehicle(vehicleData);
    setVehicles(prev => [newVehicle, ...prev]);
    setSelectedVehicle(newVehicle);
    localStorage.setItem('autofuel_selected_vehicle_id', newVehicle.id);
    return newVehicle;
  };

  const editVehicle = async (id: string, updates: Partial<Vehicle>): Promise<Vehicle> => {
    const updated = await updateVehicle(id, updates);
    setVehicles(prev => prev.map(v => (v.id === id ? updated : v)));
    if (selectedVehicle?.id === id) {
      setSelectedVehicle(updated);
    }
    return updated;
  };

  const removeVehicle = async (id: string): Promise<void> => {
    await deleteVehicle(id);
    const remaining = vehicles.filter(v => v.id !== id);
    setVehicles(remaining);
    if (selectedVehicle?.id === id) {
      const next = remaining.length > 0 ? remaining[0] : null;
      setSelectedVehicle(next);
      if (next) {
        localStorage.setItem('autofuel_selected_vehicle_id', next.id);
      } else {
        localStorage.removeItem('autofuel_selected_vehicle_id');
      }
    }
  };

  return (
    <VehicleContext.Provider
      value={{
        vehicles,
        selectedVehicle,
        loading,
        selectVehicle,
        addVehicle,
        editVehicle,
        removeVehicle,
        refreshVehicles: fetchVehicles,
      }}
    >
      {children}
    </VehicleContext.Provider>
  );
};

export const useVehicle = () => {
  const context = useContext(VehicleContext);
  if (!context) {
    throw new Error('useVehicle must be used within a VehicleProvider');
  }
  return context;
};
