import test from 'node:test';
import assert from 'node:assert/strict';
import { healSeededVehicleImages, hydrateFleetFromRemote } from './fleetHydration';
import type { Vehicle } from '../types/fleet';

function makeVehicle(id: string, image: string): Vehicle {
  return {
    id,
    title: `Car ${id}`,
    shortTitle: `Car ${id}`,
    year: 2022,
    make: 'Toyota',
    model: 'Test',
    specs: '2.8L · Auto',
    shortSpecs: '2.8L · Auto',
    category: 'SUV',
    yard: 'Lusaka',
    yardAddress: 'Great East Road',
    priceZmw: 500000,
    mileageKm: 20000,
    fuel: 'Diesel',
    transmission: 'Auto',
    drivetrain: '4WD',
    engine: '2.8L',
    color: 'White',
    seats: 5,
    image,
    description: 'Test vehicle',
    inspectionHighlights: [],
    documents: [],
  };
}

test('healSeededVehicleImages replaces expired lh3 URLs but preserves Storage uploads', () => {
  const seed = [
    makeVehicle('ZM-101', '/fresh/hilux.jpg'),
    makeVehicle('ZM-102', '/fresh/prado.jpg'),
    makeVehicle('ZM-103', '/fresh/harrier.jpg'),
  ];
  const remote = [
    makeVehicle('ZM-101', 'https://lh3.googleusercontent.com/aida/expired-token'),
    makeVehicle('ZM-102', 'vehicles/ZM-102/admin-upload.jpg'),
    makeVehicle('ZM-103', ''),
    makeVehicle('USR-999', 'https://example.com/custom.jpg'),
  ];

  const result = healSeededVehicleImages(remote, seed);
  assert.equal(result[0].image, '/fresh/hilux.jpg');
  assert.equal(result[1].image, 'vehicles/ZM-102/admin-upload.jpg');
  assert.equal(result[2].image, '/fresh/harrier.jpg');
  assert.equal(result[3].image, 'https://example.com/custom.jpg');
});

test('hydrateFleetFromRemote appends expanded catalog only when none are present in remote DB', () => {
  const seed = [
    makeVehicle('ZM-101', '/fresh/hilux.jpg'),
    makeVehicle('ZM-102', '/fresh/prado.jpg'),
    makeVehicle('ZM-105', '/fresh/fortuner.jpg'),
    makeVehicle('ZM-106', '/fresh/rav4.jpg'),
  ];
  const legacyRemote = [
    makeVehicle('ZM-101', 'https://lh3.googleusercontent.com/aida/old'),
    makeVehicle('ZM-102', 'https://lh3.googleusercontent.com/aida/old2'),
  ];

  const hydratedLegacy = hydrateFleetFromRemote(legacyRemote, seed);
  assert.equal(hydratedLegacy.length, 4);
  assert.equal(hydratedLegacy[0].image, '/fresh/hilux.jpg');

  // When an admin already has expanded rows and intentionally deleted ZM-106, do not resurrect it
  const modernRemote = [
    makeVehicle('ZM-101', '/fresh/hilux.jpg'),
    makeVehicle('ZM-105', '/fresh/fortuner.jpg'),
  ];
  const hydratedModern = hydrateFleetFromRemote(modernRemote, seed);
  assert.equal(hydratedModern.length, 2);
});
