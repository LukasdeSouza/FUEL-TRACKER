import { Refueling, ConsumptionCycle, Vehicle, FuelStationPerformance, FuelStation, AnomalyReport, ConfidenceLevel } from '@/types';

/**
 * Core Fuel Consumption Engine (Full-Tank to Full-Tank Methodology)
 * 
 * Rules:
 * 1. A full tank refueling starts a potential cycle.
 * 2. Any subsequent partial refuelings accumulate liters and costs.
 * 3. The next full tank refueling closes the cycle.
 * 4. Total liters = sum of liters of all intermediate partial refuelings + end full refueling.
 *    (Note: The start full refueling filled the tank to the top before the driving started;
 *     the intermediate partial refuelings + closing full refueling represent exactly what was consumed!)
 * 5. Total distance = end_odometer - start_odometer.
 * 6. Consumption = Total distance / Total liters refueled.
 * 7. Mixed fuel rule: If fuel types differ in the cycle, marked as 'mixed' and not attributed to one fuel alone.
 * 8. Odometer validation: Flag inconsistent odometers.
 * 9. Confidence level:
 *    - High: complete cycle, consistent odometer, uniform fuel type.
 *    - Medium: complete cycle with partial refuelings or minor odometer flag.
 *    - Low: mixed fuel, high variance, or low distance (< 50 km).
 */

export interface CycleCalculationResult {
  cycles: ConsumptionCycle[];
  pendingPartialCount: number;
  anomalies: AnomalyReport[];
}

export function calculateConsumptionCycles(
  refuelings: Refueling[],
  vehicle?: Vehicle
): CycleCalculationResult {
  const anomalies: AnomalyReport[] = [];
  
  if (!refuelings || refuelings.length < 2) {
    return { cycles: [], pendingPartialCount: 0, anomalies: [] };
  }

  // Sort chronologically by date_time and odometer ascending
  const sorted = [...refuelings].sort((a, b) => {
    const timeDiff = new Date(a.date_time).getTime() - new Date(b.date_time).getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.odometer - b.odometer;
  });

  const cycles: ConsumptionCycle[] = [];
  let currentStartRefueling: Refueling | null = null;
  let intermediatePartials: Refueling[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i];

    if (!currentStartRefueling) {
      if (current.is_full_tank) {
        currentStartRefueling = current;
        intermediatePartials = [];
      }
      // If the very first refuelings are partial, they cannot form a measured cycle yet.
      continue;
    }

    if (!current.is_full_tank) {
      // Partial refueling during an active cycle
      intermediatePartials.push(current);
      continue;
    }

    // Now current is a full-tank refueling that closes the cycle!
    const startRefueling = currentStartRefueling;
    const endRefueling = current;

    const startOdometer = Number(startRefueling.odometer);
    const endOdometer = Number(endRefueling.odometer);
    const distance = endOdometer - startOdometer;

    // Check odometer consistency
    let isOdometerInconsistent = false;
    if (distance <= 0) {
      isOdometerInconsistent = true;
      anomalies.push({
        id: `odo-err-${endRefueling.id}`,
        type: 'odometer_inconsistency',
        title: 'Hodômetro Inconsistente',
        description: `Hodômetro no abastecimento de ${new Date(endRefueling.date_time).toLocaleDateString('pt-BR')} (${endOdometer} km) é menor ou igual ao anterior (${startOdometer} km).`,
        severity: 'alert',
        date: endRefueling.date_time,
        vehicle_id: endRefueling.vehicle_id,
        refueling_id: endRefueling.id
      });
    }

    // Total liters consumed = intermediate partials + end full refueling
    // (The start refueling brought the tank to full. The gas used to travel between start and end
    // is replaced by any partial additions along the way plus the final fill-up to the top)
    const partialLiters = intermediatePartials.reduce((sum, r) => sum + Number(r.liters), 0);
    const totalLiters = partialLiters + Number(endRefueling.liters);

    const partialCost = intermediatePartials.reduce((sum, r) => sum + Number(r.total_amount), 0);
    const totalCost = partialCost + Number(endRefueling.total_amount);

    // Fuel types in cycle
    const allRefuelingsInCycle = [...intermediatePartials, endRefueling];
    const fuelTypes = Array.from(new Set(allRefuelingsInCycle.map(r => r.fuel_type)));
    const isMixed = fuelTypes.length > 1;
    const finalFuelType = isMixed ? 'mixed' : endRefueling.fuel_type;

    if (isMixed) {
      anomalies.push({
        id: `mixed-fuel-${endRefueling.id}`,
        type: 'fuel_type_mixed',
        title: 'Ciclo com Combustível Misto',
        description: `Ciclo entre ${new Date(startRefueling.date_time).toLocaleDateString('pt-BR')} e ${new Date(endRefueling.date_time).toLocaleDateString('pt-BR')} utilizou mais de um combustível. Consumo calculado como média mista.`,
        severity: 'info',
        date: endRefueling.date_time,
        vehicle_id: endRefueling.vehicle_id,
        refueling_id: endRefueling.id
      });
    }

    if (distance > 0 && totalLiters > 0) {
      const consumptionKml = Number((distance / totalLiters).toFixed(2));
      const costPerKm = Number((totalCost / distance).toFixed(2));

      // Determine confidence level
      let confidence: ConfidenceLevel = 'high';
      if (isOdometerInconsistent || distance < 30 || totalLiters > (vehicle?.tank_capacity ? vehicle.tank_capacity * 1.5 : 100)) {
        confidence = 'low';
      } else if (isMixed || intermediatePartials.length > 2) {
        confidence = 'medium';
      }

      // Check for consumption anomalies against reference or realistic range
      if (consumptionKml < 3.0) {
        anomalies.push({
          id: `cons-low-${endRefueling.id}`,
          type: 'consumption_low',
          title: 'Consumo Anormalmente Baixo (Alto gasto)',
          description: `Consumo registrado de ${consumptionKml} km/L está muito abaixo do padrão normal de veículos leves.`,
          severity: 'warning',
          date: endRefueling.date_time,
          vehicle_id: endRefueling.vehicle_id,
          refueling_id: endRefueling.id
        });
      } else if (consumptionKml > 35.0) {
        anomalies.push({
          id: `cons-high-${endRefueling.id}`,
          type: 'consumption_high',
          title: 'Consumo Anormalmente Alto',
          description: `Consumo registrado de ${consumptionKml} km/L é incomum para combustíveis tradicionais. Verifique se o hodômetro foi preenchido corretamente.`,
          severity: 'warning',
          date: endRefueling.date_time,
          vehicle_id: endRefueling.vehicle_id,
          refueling_id: endRefueling.id
        });
      }

      // Compare with official vehicle references if available
      if (vehicle) {
        const refCity = finalFuelType === 'ethanol' ? vehicle.reference_city_ethanol : vehicle.reference_city_gasoline;
        if (refCity && refCity > 0) {
          const diffPercent = ((consumptionKml - refCity) / refCity) * 100;
          if (diffPercent < -30) {
            anomalies.push({
              id: `ref-divergence-${endRefueling.id}`,
              type: 'consumption_low',
              title: 'Consumo 30%+ abaixo da referência',
              description: `O rendimento (${consumptionKml} km/L) ficou ${Math.abs(diffPercent).toFixed(0)}% abaixo da referência oficial de cidade (${refCity} km/L). Condições de tráfego, peso ou calibragem podem ser a causa.`,
              severity: 'info',
              date: endRefueling.date_time,
              vehicle_id: endRefueling.vehicle_id,
              refueling_id: endRefueling.id
            });
          }
        }
      }

      const cycle: ConsumptionCycle = {
        id: `cycle-${startRefueling.id}-${endRefueling.id}`,
        user_id: endRefueling.user_id,
        vehicle_id: endRefueling.vehicle_id,
        start_refueling_id: startRefueling.id,
        end_refueling_id: endRefueling.id,
        start_refueling: startRefueling,
        end_refueling: endRefueling,
        start_odometer: startOdometer,
        end_odometer: endOdometer,
        total_distance: distance,
        total_liters: Number(totalLiters.toFixed(2)),
        total_cost: Number(totalCost.toFixed(2)),
        consumption_kml: consumptionKml,
        cost_per_km: costPerKm,
        fuel_type: finalFuelType,
        is_mixed_fuel: isMixed,
        confidence_level: confidence,
        partial_refuelings_count: intermediatePartials.length,
        cycle_notes: intermediatePartials.length > 0 
          ? `Ciclo inclui ${intermediatePartials.length} abastecimento(s) parcial(is).`
          : undefined,
        created_at: endRefueling.created_at || new Date().toISOString(),
        updated_at: endRefueling.updated_at || new Date().toISOString(),
      };

      cycles.push(cycle);
    }

    // Set the end full refueling as the start of the next cycle!
    currentStartRefueling = endRefueling;
    intermediatePartials = [];
  }

  return {
    cycles,
    pendingPartialCount: intermediatePartials.length,
    anomalies,
  };
}

/**
 * Gas Station Performance Engine
 * Evaluates performance per station based on associated cycles without
 * making rash accusations (following business rule in Section 5).
 */
export function analyzeStationPerformance(
  stations: FuelStation[],
  cycles: ConsumptionCycle[],
  refuelings: Refueling[]
): FuelStationPerformance[] {
  const stationMap = new Map<string, FuelStation>();
  stations.forEach(s => stationMap.set(s.id, s));

  // Map refueling to station
  const refuelingStationMap = new Map<string, string>();
  refuelings.forEach(r => {
    if (r.fuel_station_id) {
      refuelingStationMap.set(r.id, r.fuel_station_id);
    }
  });

  // Calculate overall vehicle average consumption across all cycles
  const totalKm = cycles.reduce((acc, c) => acc + c.total_distance, 0);
  const totalL = cycles.reduce((acc, c) => acc + c.total_liters, 0);
  const globalAverageConsumption = totalL > 0 ? totalKm / totalL : 0;

  const stationStats = new Map<string, {
    cycles: ConsumptionCycle[];
    refuelings: Refueling[];
  }>();

  // Populate stations
  stations.forEach(s => {
    stationStats.set(s.id, { cycles: [], refuelings: [] });
  });

  // Assign refuelings
  refuelings.forEach(r => {
    if (r.fuel_station_id && stationStats.has(r.fuel_station_id)) {
      stationStats.get(r.fuel_station_id)!.refuelings.push(r);
    }
  });

  // Assign cycles: A cycle is attributed to the station of the end_refueling (where fuel was paid for the cycle)
  // or if intermediate refuelings occurred at the same station.
  cycles.forEach(c => {
    const endStationId = refuelingStationMap.get(c.end_refueling_id);
    if (endStationId && stationStats.has(endStationId)) {
      stationStats.get(endStationId)!.cycles.push(c);
    }
  });

  const results: FuelStationPerformance[] = [];

  stationStats.forEach((stats, stationId) => {
    const station = stationMap.get(stationId);
    if (!station) return;

    const cycleCount = stats.cycles.length;
    const refuelingCount = stats.refuelings.length;

    let avgConsumption = 0;
    let avgCostPerKm = 0;
    if (cycleCount > 0) {
      const sumDist = stats.cycles.reduce((acc, c) => acc + c.total_distance, 0);
      const sumLiters = stats.cycles.reduce((acc, c) => acc + c.total_liters, 0);
      const sumCost = stats.cycles.reduce((acc, c) => acc + c.total_cost, 0);

      avgConsumption = sumLiters > 0 ? Number((sumDist / sumLiters).toFixed(2)) : 0;
      avgCostPerKm = sumDist > 0 ? Number((sumCost / sumDist).toFixed(2)) : 0;
    }

    let avgPricePerLiter = 0;
    if (refuelingCount > 0) {
      const sumPrice = stats.refuelings.reduce((acc, r) => acc + Number(r.price_per_liter), 0);
      avgPricePerLiter = Number((sumPrice / refuelingCount).toFixed(3));
    }

    const fuelTypesUsed = Array.from(new Set(stats.refuelings.map(r => r.fuel_type)));

    // Historical comparison
    let diffPercent = 0;
    if (globalAverageConsumption > 0 && avgConsumption > 0) {
      diffPercent = Number((((avgConsumption - globalAverageConsumption) / globalAverageConsumption) * 100).toFixed(1));
    }

    // Anomaly identification with sufficient sample size (min 3 cycles)
    // IMPORTANT: As per guidelines, never classify as adulterated; highlight external factors.
    let anomalyDetected = false;
    let anomalyMessage: string | undefined = undefined;

    if (cycleCount >= 3 && Math.abs(diffPercent) >= 15) {
      anomalyDetected = true;
      if (diffPercent < 0) {
        anomalyMessage = `Rendimento ${Math.abs(diffPercent)}% menor que a média histórica. Lembre-se que fatores como trânsito intenso, ar-condicionado e relevo podem influenciar.`;
      } else {
        anomalyMessage = `Rendimento ${diffPercent}% superior à média histórica do veículo.`;
      }
    }

    results.push({
      station,
      cycleCount,
      refuelingCount,
      averageConsumption: avgConsumption,
      averageCostPerKm: avgCostPerKm,
      averagePricePerLiter: avgPricePerLiter,
      fuelTypesUsed,
      historicalDiffPercent: diffPercent,
      anomalyDetected,
      anomalyMessage,
    });
  });

  return results.sort((a, b) => b.cycleCount - a.cycleCount);
}
