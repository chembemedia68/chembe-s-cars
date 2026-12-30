import type { Vehicle } from '../types/fleet';

function isBrokenLegacyImage(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/assets/')) return true;
  if (trimmed.includes('lh3.googleusercontent.com/aida/')) return true;
  return false;
}

/**
 * Replaces stale/broken legacy seed URLs (empty, /assets/*, or expired
 * lh3.googleusercontent.com/aida/* links) with the fresh bundled seed photo
 * while preserving real user/admin uploads (Supabase Storage paths or custom URLs).
 */
export function healSeededVehicleImages(vehicles: Vehicle[], seedFleet: Vehicle[]): Vehicle[] {
  const seedMap = new Map(seedFleet.map((v) => [v.id, v]));
  return vehicles.map((vehicle) => {
    const seed = seedMap.get(vehicle.id);
    if (!seed) return vehicle;
    if (isBrokenLegacyImage(vehicle.image)) {
      return { ...vehicle, image: seed.image };
    }
    return vehicle;
  });
}

/**
 * Hydrates Supabase rows safely:
 * 1) Heals broken legacy image URLs on matching seeded vehicles.
 * 2) When the database still only contains the original 4-row seed (ZM-101..ZM-104)
 *    with none of the expanded catalog IDs (ZM-105+), appends the expanded seed cars
 *    so shoppers see the full showroom catalog without overriding future admin deletes.
 */
export function hydrateFleetFromRemote(remoteVehicles: Vehicle[], seedFleet: Vehicle[]): Vehicle[] {
  const healed = healSeededVehicleImages(remoteVehicles, seedFleet);
  const remoteIds = new Set(healed.map((v) => v.id));
  const expandedSeedCars = seedFleet.filter((v) => !['ZM-101', 'ZM-102', 'ZM-103', 'ZM-104'].includes(v.id));
  const hasAnyExpandedRow = expandedSeedCars.some((v) => remoteIds.has(v.id));

  if (hasAnyExpandedRow) {
    return healed;
  }
  const missingExpanded = expandedSeedCars.filter((v) => !remoteIds.has(v.id));
  return [...healed, ...missingExpanded];
}

export const ANY_PRICE_THRESHOLD_ZMW = 2_000_000;

/**
 * Treats the default "Any price" ceiling as unlimited so vehicles priced above
 * ZMW 2,000,000 always appear in Live Inventory unless a lower cap is chosen.
 */
export function matchesFleetPriceFilter(priceZmw: number, maxPriceZmw: number): boolean {
  if (maxPriceZmw >= ANY_PRICE_THRESHOLD_ZMW) return true;
  return priceZmw <= maxPriceZmw;
}

/**
 * Computes the next unused ZM-<number> ID so deleting vehicles or gaps in the
 * catalog can never cause duplicate primary-key collisions on upload.
 */
export function getNextVehicleId(vehicles: ReadonlyArray<Pick<Vehicle, 'id'>>): string {
  let maxNumber = 104;
  for (const vehicle of vehicles) {
    const match = /^ZM-(\d+)$/i.exec(vehicle.id.trim());
    if (!match) continue;
    const parsed = Number.parseInt(match[1], 10);
    if (Number.isFinite(parsed) && parsed > maxNumber) {
      maxNumber = parsed;
    }
  }
  return `ZM-${maxNumber + 1}`;
}

