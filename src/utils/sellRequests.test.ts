import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSellRequestRecord,
  buildSellerWhatsappUrl,
  convertSellRequestToVehicle,
  filterSellRequests,
  getPendingSellRequestCount,
  getSellRequestStatusLabel,
} from './sellRequests';

const BASE_REQ = buildSellRequestRecord({
  id: 'SELL-201',
  sellerName: 'Mwila Banda',
  sellerEmail: 'mwila@example.com',
  sellerPhone: '+260 97 123 4567',
  make: 'Toyota',
  model: 'Fortuner 2.8',
  year: 2021,
  category: 'SUV',
  yard: 'Lusaka',
  mileageKm: 54000,
  askingPriceZmw: 720000,
  fuel: 'Turbo Diesel',
  description: 'One owner, full service record.',
  photoPaths: ['photo-1.jpg', 'photo-2.jpg'],
});

test('buildSellRequestRecord trims inputs and defaults status to pending', () => {
  assert.equal(BASE_REQ.status, 'pending');
  assert.equal(BASE_REQ.sellerName, 'Mwila Banda');
  assert.equal(BASE_REQ.askingPriceZmw, 720000);
  assert.equal(BASE_REQ.photoPaths.length, 2);
});

test('convertSellRequestToVehicle maps cover, gallery, yard address, and seller phone', () => {
  const car = convertSellRequestToVehicle(BASE_REQ);
  assert.equal(car.id, 'USR-201');
  assert.equal(car.title, '2021 Toyota Fortuner 2.8');
  assert.equal(car.image, 'photo-1.jpg');
  assert.deepEqual(car.galleryImages, ['photo-2.jpg']);
  assert.equal(car.isUserListing, true);
  assert.equal(car.sellerPhone, '+260 97 123 4567');
  assert.ok(car.yardAddress.includes('Lusaka'));
});

test('getPendingSellRequestCount counts only pending records', () => {
  const list = [
    BASE_REQ,
    { ...BASE_REQ, id: 'SELL-202', status: 'approved' as const },
    { ...BASE_REQ, id: 'SELL-203', status: 'pending' as const },
  ];
  assert.equal(getPendingSellRequestCount(list), 2);
});

test('filterSellRequests filters by status and search text', () => {
  const list = [
    BASE_REQ,
    { ...BASE_REQ, id: 'SELL-202', make: 'Ford', model: 'Ranger', yard: 'Ndola' as const, status: 'contacted' as const },
  ];
  assert.equal(filterSellRequests(list, 'pending', '').length, 1);
  assert.equal(filterSellRequests(list, 'all', 'ranger').length, 1);
  assert.equal(filterSellRequests(list, 'contacted', 'ndola')[0]?.id, 'SELL-202');
  assert.equal(filterSellRequests(list, 'approved', '').length, 0);
});

test('buildSellerWhatsappUrl normalizes local 097 numbers to +260 format', () => {
  const url = buildSellerWhatsappUrl(
    { ...BASE_REQ, sellerPhone: '0971234567' },
    'ZMW'
  );
  assert.ok(url.startsWith('https://wa.me/260971234567?text='));
  assert.ok(url.includes('SELL-201'));
});

test('getSellRequestStatusLabel returns clear human-readable labels', () => {
  assert.equal(getSellRequestStatusLabel('pending'), 'Pending Review');
  assert.equal(getSellRequestStatusLabel('contacted'), 'Contacted');
  assert.equal(getSellRequestStatusLabel('approved'), 'Approved & Live');
  assert.equal(getSellRequestStatusLabel('declined'), 'Declined');
});
