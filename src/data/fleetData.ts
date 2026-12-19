import type { Vehicle } from '../types/fleet';

export const BRAND_LOGO_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrCR7bqtlr25wsaXJqzW-glHZk-7HQW6afAHoCbgHZ88ybqlZawnr6dPLE6H5awbP7ZTvNBm4XOhacRZo94Iu-WPQamdfMqFkUyYTjsUMbyaVw728l778nc4iJ0RnKNqSpRjSDyQ7MhvjAaiN91CEr16uslToXVPNCPu0kckq5oFU5OxjW2XBVKGgkyH0b9TsWJ_1Fq5bGOCLCQtSUwr1kKWXX5LRWlxGE37sNj9EcBV2IeOM6WUvcxrAg';

export const HERO_SHOWROOM_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrDeR6wzhaG9Mtf9TnQ5ApFMMQR5uEtZpfSbkmwgSetFKWJeHK2JJk6rrJax6GUGhg0q3nESnpAFDW8oQG7QyEOkRAGCW8JOBfFGBLSYBCdPzFFOphPhbrdGX6TIEtsdqU-GgoyeijZipOJylu1SsXhEcPSCog4BYMU9O3QJLn9wzIaflnjFNsiDUdavcn69H6gzQ1cSaV-HruhdN-Rv0YKHAfANd5FnzqvAgzL0YHUvEk0SxwsXbg';

export const INITIAL_FLEET: Vehicle[] = [
  {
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
    image:
      'https://lh3.googleusercontent.com/aida/ALJJyrAKZRnRIwG2l62q8zWwRJz9LZqlqJxHrFxDQyQx3r5x9t1JIwhRvH77dQ_jQ7MpMoHwMiqACscgcThpF93Mu6PU-2dOItNJ6-jpbujZNAmaK6qLGOb1LLjN0rggnWC5zIiqr5PUs2C6zfiXkEEfCs4T08QJEZXreASUEmsy_jFzi9r-Nbpk5qMFLqYaCZm8LePnabtVEZzyGZ_acfPP9R2QiIGH7UXOxC8Mcw75C6UM_Zw',
    description:
      'Built for both Great East Road commuting and up-country highway runs. Fully inspected GD-6 Raider double cab with rear diff lock, tow bar, and clean service history.',
    inspectionHighlights: [
      '140-point chassis, suspension & 4WD transfer case passed',
      'Fresh engine oil, diesel filter & coolant flush completed',
      'All-terrain tires with 75%+ tread depth remaining',
      'Cold A/C, reverse camera & Apple CarPlay verified',
    ],
    documents: [
      'ZRA Customs Duty Paid Clearance',
      'RTSA White Book Title Ready',
      'INTERPOL & Chassis Verification Report',
    ],
  },
  {
    id: 'ZM-102',
    title: '2021 Toyota Land Cruiser Prado TX-L',
    shortTitle: '2021 Toyota Land Cruiser Prado',
    year: 2021,
    make: 'Toyota',
    model: 'Land Cruiser Prado TX-L',
    specs: '2.8L Diesel · 7-Seater · Sunroof',
    shortSpecs: '2.8L Diesel · 7-Seater',
    category: 'SUV',
    yard: 'Lusaka',
    yardAddress: 'Plot 4820, Great East Road, Lusaka',
    priceZmw: 1180000,
    mileageKm: 39400,
    fuel: 'Turbo Diesel',
    transmission: '6-Speed Automatic',
    drivetrain: 'Full-Time 4WD',
    engine: '2.8L D-4D',
    color: 'Pearl White',
    seats: 7,
    image:
      'https://lh3.googleusercontent.com/aida/ALJJyrB7V3uFCddIzDAT2iVeXXP1kO79F-nB-IHdbjtc3zKDuDRsZQ52BLjzuDqi1nUp77SuSN9BmGcVKkp_kZJO5alwSqKdEqyCT4j-c09C3wyecpF2ftbr1xzd1B2oAknrdP5xArKmz9_IEL36HxBIPAadJERtpElpmUeLi650bu6oIiErpHTPQJ-CmxFiTW6i0SjmHyRG8PG1SQ1mjEtblTCTqnL6e6eqT_d2-1jjwvWeleCW',
    description:
      'Executive 7-seater Prado TX-L tailored for family comfort and diplomatic or corporate travel across Zambia. Features leather trim, electric sunroof, and dual-zone climate control.',
    inspectionHighlights: [
      'Full cooling system & intercooler pressure test passed',
      'KDSS suspension & brake pads inspected at 85%',
      'Three-row leather cabin professionally detailed',
      'Spare wheel & full tool kit present',
    ],
    documents: [
      'ZRA Customs Duty Paid Clearance',
      'RTSA White Book Title Ready',
      '24-Hour Transfer Package Included',
    ],
  },
  {
    id: 'ZM-103',
    title: '2020 Toyota Harrier Hybrid',
    shortTitle: '2020 Toyota Harrier Hybrid',
    year: 2020,
    make: 'Toyota',
    model: 'Harrier Hybrid',
    specs: '2.5L Hybrid · CVT · Leather Interior',
    shortSpecs: '2.5L Hybrid · CVT',
    category: 'SUV',
    yard: 'Kitwe',
    yardAddress: 'Plot 1204, Independence Avenue, Kitwe',
    priceZmw: 485000,
    mileageKm: 52100,
    fuel: 'Petrol Hybrid',
    transmission: 'e-CVT Automatic',
    drivetrain: 'E-Four AWD',
    engine: '2.5L Dynamic Force Hybrid',
    color: 'Graphite Metallic',
    seats: 5,
    image:
      'https://lh3.googleusercontent.com/aida/ALJJyrCifrAjhMXdTi1aO009S4WV7xSsUJguVf1O8MJFSKIpGuXcn6sfjUPIdW0Voc77O2PgrbrgDtmV0b9Z_ke0tu9KEd-vHsVeNkqODNiq7My8wSA5H9e4dqHOqHIoxJhYYmP4I8vsAhrTZXi187YAfBlZ2mFsAvTs2FtuQNYE0UhaVP1lS8DVhoYNyddHFSmQUIzRXznb_ymFpQVYUBqj33CFM-8bIWpK18YwWdx6IVPCmlqwa4I',
    description:
      'Refined city SUV with impressive fuel economy for Kitwe and Copperbelt daily driving. Verified hybrid battery health report, leather interior, and panoramic safety suite.',
    inspectionHighlights: [
      'Hybrid battery pack diagnostics verified at 94% health',
      'Regenerative braking & inverter cooling checked',
      'Power tailgate, lane assist & parking sensors tested',
      'Zero structural repairs confirmed on chassis scan',
    ],
    documents: [
      'ZRA Customs Duty Paid Clearance',
      'RTSA White Book Title Ready',
      'Hybrid Battery Diagnostic Certificate',
    ],
  },
  {
    id: 'ZM-104',
    title: '2022 Ford Ranger Wildtrak 4x4',
    shortTitle: '2022 Ford Ranger Wildtrak',
    year: 2022,
    make: 'Ford',
    model: 'Ranger Wildtrak 4x4',
    specs: '2.0L Bi-Turbo · 10-Speed Auto · 4x4',
    shortSpecs: '2.0L Bi-Turbo · 4x4',
    category: 'Pickup 4x4',
    yard: 'Ndola',
    yardAddress: 'Plot 885, Broadway Road, Ndola',
    priceZmw: 840000,
    mileageKm: 34800,
    fuel: 'Bi-Turbo Diesel',
    transmission: '10-Speed Automatic',
    drivetrain: '4x4 Shift-on-the-Fly',
    engine: '2.0L Bi-Turbo EcoBlue',
    color: 'Carbonized Grey',
    seats: 5,
    image:
      'https://lh3.googleusercontent.com/aida/ALJJyrA15NOhgV_SH8X6Ip2LKYieB4DSDt-7TtGLqDlaYcrXkRQDnFj-oq6y63C01lH-YQKhck9E0JvEfBcqO8PbSd3GJvtCOLLQvZAAvPGQrCER1KFEfS1NEn4UfmNF-hlp71fwtyrQdvk9i_v4uKSp9tBkzaYnNJbKqXSagPM_VG2WqSv7ugfCuJM9pX5LuIfkIrMI01G7cYQEdXB6MsooK5XCFoIt5iCocT6fewMGjVGHJiAxZQ',
    description:
      'Mine-site ready and highway poised. This Wildtrak combines 2.0L Bi-Turbo torque with a smooth 10-speed gearbox, roller shutter bed cover, and signature orange-stitched interior.',
    inspectionHighlights: [
      'Bi-turbo boost pressure & 10-speed transmission scanned',
      'Underbody skid plates & front suspension checked',
      'Factory roller shutter & bed liner intact',
      'Adaptive cruise control & 360° sensors operational',
    ],
    documents: [
      'ZRA Customs Duty Paid Clearance',
      'RTSA White Book Title Ready',
      'Complete Service History Logbook',
    ],
  },
];

export function formatZmw(amount: number): string {
  return `ZMW ${amount.toLocaleString('en-US')}`;
}

export function formatKm(km: number): string {
  return `${km.toLocaleString('en-US')} km`;
}
