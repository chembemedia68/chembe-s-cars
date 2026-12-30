import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHoldSummary,
  buildSpecSheetFilename,
  buildVehicleSpecRows,
  buildVehicleWhatsappUrl,
  COMPANY_CONTACT,
  computeCoverCrop,
  fitContain,
  sanitizePdfText,
} from './specSheetData';
import type { Vehicle } from '../types/fleet';

const SAMPLE_VEHICLE: Vehicle = {
  id: 'ZM-101',
  title: '2022 Toyota Hilux GD-6',
  shortTitle: '2022 Toyota Hilux GD-6',
  year: 2022,
  make: 'Toyota',
  model: 'Hilux GD-6',
  specs: '2.8L Turbo Diesel · Automatic · 4WD',
  shortSpecs: '2.8L Diesel · Auto · 4WD',
  category: 'Pickup 4x4',
  yard: 'Lusaka',
  yardAddress: 'Plot 4820, Great East Road, Lusaka',
  priceZmw: 795000,
  mileageKm: 48200,
  fuel: 'Turbo Diesel',
  transmission: '6-Speed Automatic',
  drivetrain: '4WD High/Low Range',
  engine: '2.8L 1GD-FTV',
  color: 'Glacier White',
  seats: 5,
  image: '/test.jpg',
  description: 'Clean GD-6 Raider double cab.',
  inspectionHighlights: ['Passed chassis test'],
  documents: ['ZRA Customs Paid'],
};

test('buildSpecSheetFilename produces clean PDF filename', () => {
  assert.equal(
    buildSpecSheetFilename(SAMPLE_VEHICLE),
    'ZM-101-Toyota-Hilux-GD-6-Spec-Sheet.pdf'
  );
  assert.equal(
    buildSpecSheetFilename({ id: 'ZM-202', make: 'Land Rover', model: 'Defender 110 / SE' }),
    'ZM-202-Land-Rover-Defender-110-SE-Spec-Sheet.pdf'
  );
});

test('buildHoldSummary calculates 10% hold deposit and remaining balance', () => {
  const summary = buildHoldSummary(SAMPLE_VEHICLE, 'Available', 'ZMW');
  assert.equal(summary.statusLabel, 'AVAILABLE');
  assert.equal(summary.priceFormatted, 'ZMW 795,000');
  assert.equal(summary.depositFormatted, 'ZMW 79,500');
  assert.equal(summary.balanceFormatted, 'ZMW 715,500');
  assert.equal(buildHoldSummary(SAMPLE_VEHICLE, 'Sold', 'ZMW').statusLabel, 'SOLD');
  assert.equal(buildHoldSummary(SAMPLE_VEHICLE, 'Reserved', 'ZMW').statusLabel, 'RESERVED');
  assert.equal(buildHoldSummary(SAMPLE_VEHICLE, 'Confirmed', 'ZMW').statusLabel, 'CONFIRMED');
});

test('buildVehicleSpecRows returns all 10 structured specification rows', () => {
  const rows = buildVehicleSpecRows(SAMPLE_VEHICLE);
  assert.equal(rows.length, 10);
  assert.equal(rows[0].label, 'Category');
  assert.equal(rows[2].value, '48,200 km');
  assert.equal(rows[9].value, 'Lusaka Yard');
});

test('buildVehicleWhatsappUrl encodes contact number and stock id', () => {
  const url = buildVehicleWhatsappUrl(SAMPLE_VEHICLE, 'ZMW');
  assert.ok(url.startsWith(`https://wa.me/${COMPANY_CONTACT.whatsappNumber}?text=`));
  assert.ok(url.includes('ZM-101'));
});

test('fitContain preserves aspect ratio within bounding box', () => {
  const size = fitContain(1536, 1024, 36, 22);
  assert.equal(Number(size.height.toFixed(2)), 22);
  assert.equal(Number(size.width.toFixed(2)), 33);
});

test('computeCoverCrop center-crops wide and tall images accurately', () => {
  const wide = computeCoverCrop(1600, 800, 100, 100);
  assert.equal(wide.x, 400);
  assert.equal(wide.y, 0);
  assert.equal(wide.width, 800);
  assert.equal(wide.height, 800);

  const tall = computeCoverCrop(800, 1600, 100, 100);
  assert.equal(tall.x, 0);
  assert.equal(tall.y, 400);
  assert.equal(tall.width, 800);
  assert.equal(tall.height, 800);
});

test('sanitizePdfText normalizes unsupported punctuation cleanly', () => {
  assert.equal(sanitizePdfText("Chembe’s — “clean” ✅"), "Chembe's - \"clean\" ");
});

test('collectUniqueVehiclePhotos keeps cover first and removes blanks and duplicates', async () => {
  const { collectUniqueVehiclePhotos } = await import('./specSheetData');
  const photos = collectUniqueVehiclePhotos({
    image: 'user/vehicles/ZM-119/cover.jpg',
    galleryImages: [
      '',
      'user/vehicles/ZM-119/cover.jpg',
      'user/vehicles/ZM-119/side.jpg',
      '  https://example.com/interior.jpg  ',
      'user/vehicles/ZM-119/side.jpg',
    ],
  });
  assert.deepEqual(photos, [
    'user/vehicles/ZM-119/cover.jpg',
    'user/vehicles/ZM-119/side.jpg',
    'https://example.com/interior.jpg',
  ]);
});

