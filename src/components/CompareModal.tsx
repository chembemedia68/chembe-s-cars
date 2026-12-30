import { useMemo, useState } from 'react';
import { Check, Plus, Scale, X } from 'lucide-react';
import { formatKm, formatMoney } from '../utils/currency';
import type { CurrencyCode, Vehicle, VehicleStatus } from '../types/fleet';
import { SafeImage } from './SafeImage';

interface CompareModalProps {
  open: boolean;
  vehicles: Vehicle[];
  allVehicles: Vehicle[];
  currency: CurrencyCode;
  exchangeRate?: number;
  maxCount: number;
  getVehicleStatus: (id: string) => VehicleStatus;
  onClose: () => void;
  onAddVehicle: (vehicle: Vehicle) => void;
  onRemoveVehicle: (vehicleId: string) => void;
  onToggleReserve: (vehicle: Vehicle) => void;
  onRequestTestDrive: (vehicle: Vehicle) => void;
}

interface SpecRow {
  key: string;
  label: string;
  renderValue: (car: Vehicle, currency: CurrencyCode, exchangeRate?: number) => string;
  isDifferent: (cars: Vehicle[]) => boolean;
  highlightMode?: 'min-price' | 'min-mileage' | 'max-year';
}

const SPEC_ROWS: SpecRow[] = [
  {
    key: 'price',
    label: 'Price',
    renderValue: (car, currency, exchangeRate) =>
      formatMoney(car.priceZmw, currency, exchangeRate),
    isDifferent: (cars) => new Set(cars.map((c) => c.priceZmw)).size > 1,
    highlightMode: 'min-price',
  },
  {
    key: 'deposit',
    label: 'Est. 10% hold deposit',
    renderValue: (car, currency, exchangeRate) =>
      formatMoney(Math.round(car.priceZmw * 0.1), currency, exchangeRate),
    isDifferent: (cars) => new Set(cars.map((c) => c.priceZmw)).size > 1,
  },
  {
    key: 'mileage',
    label: 'Mileage',
    renderValue: (car) => formatKm(car.mileageKm),
    isDifferent: (cars) => new Set(cars.map((c) => c.mileageKm)).size > 1,
    highlightMode: 'min-mileage',
  },
  {
    key: 'year',
    label: 'Model Year',
    renderValue: (car) => String(car.year),
    isDifferent: (cars) => new Set(cars.map((c) => c.year)).size > 1,
    highlightMode: 'max-year',
  },
  {
    key: 'category',
    label: 'Body Style',
    renderValue: (car) => car.category,
    isDifferent: (cars) => new Set(cars.map((c) => c.category)).size > 1,
  },
  {
    key: 'yard',
    label: 'Yard Location',
    renderValue: (car) => car.yard,
    isDifferent: (cars) => new Set(cars.map((c) => c.yard)).size > 1,
  },
  {
    key: 'engine',
    label: 'Engine',
    renderValue: (car) => car.engine,
    isDifferent: (cars) => new Set(cars.map((c) => c.engine)).size > 1,
  },
  {
    key: 'fuel',
    label: 'Fuel Type',
    renderValue: (car) => car.fuel,
    isDifferent: (cars) => new Set(cars.map((c) => c.fuel)).size > 1,
  },
  {
    key: 'transmission',
    label: 'Transmission',
    renderValue: (car) => car.transmission,
    isDifferent: (cars) => new Set(cars.map((c) => c.transmission)).size > 1,
  },
  {
    key: 'drivetrain',
    label: 'Drivetrain',
    renderValue: (car) => car.drivetrain,
    isDifferent: (cars) => new Set(cars.map((c) => c.drivetrain)).size > 1,
  },
  {
    key: 'seats',
    label: 'Seating Capacity',
    renderValue: (car) => `${car.seats} seats`,
    isDifferent: (cars) => new Set(cars.map((c) => c.seats)).size > 1,
  },
  {
    key: 'color',
    label: 'Exterior Color',
    renderValue: (car) => car.color,
    isDifferent: (cars) => new Set(cars.map((c) => c.color)).size > 1,
  },
  {
    key: 'documents',
    label: 'ZRA & RTSA Docs',
    renderValue: (car) => `${car.documents.length} verified records`,
    isDifferent: (cars) => new Set(cars.map((c) => c.documents.length)).size > 1,
  },
];

export function CompareModal({
  open,
  vehicles,
  allVehicles,
  currency,
  exchangeRate,
  maxCount,
  getVehicleStatus,
  onClose,
  onAddVehicle,
  onRemoveVehicle,
  onToggleReserve,
  onRequestTestDrive,
}: CompareModalProps) {
  const [onlyDifferences, setOnlyDifferences] = useState(false);

  const availableToAdd = useMemo(
    () => allVehicles.filter((car) => !vehicles.some((v) => v.id === car.id)),
    [allVehicles, vehicles]
  );

  const showAddColumn = vehicles.length < maxCount && availableToAdd.length > 0;

  const stats = useMemo(() => {
    if (vehicles.length < 2) {
      return { minPrice: null, minMileage: null, maxYear: null };
    }
    const prices = vehicles.map((v) => v.priceZmw);
    const mileages = vehicles.map((v) => v.mileageKm);
    const years = vehicles.map((v) => v.year);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const minMileage = Math.min(...mileages);
    const maxMileage = Math.max(...mileages);
    const maxYear = Math.max(...years);
    const minYear = Math.min(...years);

    return {
      minPrice: minPrice !== maxPrice ? minPrice : null,
      minMileage: minMileage !== maxMileage ? minMileage : null,
      maxYear: maxYear !== minYear ? maxYear : null,
    };
  }, [vehicles]);

  const visibleRows = useMemo(() => {
    if (!onlyDifferences || vehicles.length < 2) return SPEC_ROWS;
    return SPEC_ROWS.filter((row) => row.isDifferent(vehicles));
  }, [onlyDifferences, vehicles]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-light-scrim/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[92vh] rounded-t-2xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 md:px-7 py-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3 shrink-0 bg-light-surface-container-lowest">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
            <div>
              <h2
                id="compare-modal-title"
                className="font-headline text-[20px] md:text-[24px] leading-tight font-bold text-light-on-surface"
              >
                Compare Vehicles
              </h2>
              <p className="font-body text-[12px] md:text-[13px] text-light-on-surface-variant tabular-nums">
                Side-by-side specs, mileage, and {currency} pricing ({vehicles.length} of {maxCount})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {vehicles.length >= 2 && (
              <button
                type="button"
                aria-pressed={onlyDifferences}
                onClick={() => setOnlyDifferences((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border font-label text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  onlyDifferences
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
                }`}
              >
                {onlyDifferences && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                <span>Differences only</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <X className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="flex-1 overflow-auto">
          {vehicles.length === 0 ? (
            <div className="p-10 text-center flex flex-col items-center gap-3">
              <Scale className="w-8 h-8 text-light-on-surface-variant" aria-hidden="true" />
              <p className="font-body text-[14px] text-light-on-surface-variant">
                Select up to {maxCount} vehicles from the fleet to compare them side by side.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 min-h-[42px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold cursor-pointer"
              >
                Browse Fleet
              </button>
            </div>
          ) : (
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-light-outline-variant align-top bg-light-surface">
                  <th
                    scope="col"
                    className="sticky left-0 z-10 bg-light-surface w-[150px] md:w-[190px] px-4 md:px-6 py-4 font-label text-[12px] font-semibold text-light-on-surface-variant border-r border-light-outline-variant"
                  >
                    Vehicle Overview
                  </th>

                  {vehicles.map((car) => {
                    const status = getVehicleStatus(car.id);
                    return (
                      <th
                        key={car.id}
                        scope="col"
                        className="px-4 md:px-5 py-4 min-w-[200px] border-r last:border-r-0 border-light-outline-variant font-normal"
                      >
                        <div className="flex flex-col gap-2.5">
                          <div className="relative aspect-video w-full rounded-lg overflow-hidden bg-light-surface-container-low border border-light-outline-variant">
                            <SafeImage
                              src={car.image}
                              alt={car.title}
                              fallbackLabel={car.title}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => onRemoveVehicle(car.id)}
                              aria-label={`Remove ${car.title} from comparison`}
                              className="absolute top-1.5 right-1.5 inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-surface-container-lowest/95 border border-light-outline-variant text-light-on-surface hover:text-light-error cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="flex flex-col gap-0.5">
                            <span className="font-mono text-[11px] font-medium text-light-on-surface-variant tabular-nums">
                              {car.id} · {status}
                            </span>
                            <span className="font-title text-[15px] leading-snug font-semibold text-light-on-surface">
                              {car.title}
                            </span>
                          </div>
                        </div>
                      </th>
                    );
                  })}

                  {showAddColumn && (
                    <th
                      scope="col"
                      className="px-4 md:px-5 py-4 min-w-[200px] font-normal align-top bg-light-surface-container-low/40"
                    >
                      <div className="flex flex-col gap-2.5 h-full">
                        <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
                          Add another vehicle
                        </span>
                        <div className="flex flex-col gap-2">
                          {availableToAdd.map((car) => (
                            <button
                              key={car.id}
                              type="button"
                              onClick={() => onAddVehicle(car)}
                              className="flex items-center justify-between gap-2 text-left rounded-lg border border-dashed border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 hover:border-light-primary hover:bg-light-surface-container-low transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="font-label text-[12px] font-semibold text-light-on-surface truncate">
                                  {car.title}
                                </p>
                                <p className="font-mono text-[11px] text-light-primary tabular-nums">
                                  {formatMoney(car.priceZmw, currency, exchangeRate)}
                                </p>
                              </div>
                              <Plus
                                className="w-4 h-4 text-light-primary shrink-0"
                                aria-hidden="true"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    </th>
                  )}
                </tr>
              </thead>

              <tbody>
                {visibleRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={vehicles.length + 1 + (showAddColumn ? 1 : 0)}
                      className="px-6 py-8 text-center font-body text-[14px] text-light-on-surface-variant"
                    >
                      All compared specifications match. Toggle &ldquo;Differences only&rdquo; off
                      to see every specification.
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((row, rowIndex) => {
                    const isNumeric =
                      row.key === 'price' || row.key === 'deposit' || row.key === 'mileage' || row.key === 'year';

                    return (
                      <tr
                        key={row.key}
                        className={`border-b border-light-outline-variant/70 ${
                          rowIndex % 2 === 0
                            ? 'bg-light-surface-container-lowest'
                            : 'bg-light-surface/60'
                        }`}
                      >
                        <th
                          scope="row"
                          className="sticky left-0 z-10 bg-inherit px-4 md:px-6 py-3 font-label text-[12px] md:text-[13px] font-semibold text-light-on-surface-variant border-r border-light-outline-variant"
                        >
                          {row.label}
                        </th>

                        {vehicles.map((car) => {
                          let bestTag: string | null = null;
                          if (row.highlightMode === 'min-price' && stats.minPrice === car.priceZmw) {
                            bestTag = 'Lowest price';
                          } else if (
                            row.highlightMode === 'min-mileage' &&
                            stats.minMileage === car.mileageKm
                          ) {
                            bestTag = 'Lowest mileage';
                          } else if (row.highlightMode === 'max-year' && stats.maxYear === car.year) {
                            bestTag = 'Newest';
                          }

                          return (
                            <td
                              key={`${row.key}-${car.id}`}
                              className="px-4 md:px-5 py-3 border-r last:border-r-0 border-light-outline-variant align-middle"
                            >
                              <div className="flex flex-col gap-0.5">
                                <span
                                  className={`${
                                    isNumeric
                                      ? 'font-mono text-[13px] md:text-[14px] font-semibold tabular-nums'
                                      : 'font-body text-[13px] md:text-[14px]'
                                  } ${
                                    row.key === 'price'
                                      ? 'text-light-primary'
                                      : 'text-light-on-surface'
                                  }`}
                                >
                                  {row.renderValue(car, currency, exchangeRate)}
                                </span>
                                {bestTag && (
                                  <span className="font-label text-[11px] font-semibold text-light-tertiary">
                                    {bestTag}
                                  </span>
                                )}
                              </div>
                            </td>
                          );
                        })}

                        {showAddColumn && (
                          <td className="px-4 md:px-5 py-3 bg-light-surface-container-low/20 text-light-outline font-body text-[13px]">
                            —
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}

                {/* Action Row */}
                <tr className="bg-light-surface">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 bg-light-surface px-4 md:px-6 py-4 font-label text-[12px] font-semibold text-light-on-surface-variant border-r border-light-outline-variant align-middle"
                  >
                    Actions
                  </th>

                  {vehicles.map((car) => {
                    const status = getVehicleStatus(car.id);
                    const isReserved = status === 'Reserved';
                    const isConfirmed = status === 'Confirmed';
                    const isSold = status === 'Sold';
                    const isUnavailable = isConfirmed || isSold;

                    return (
                      <td
                        key={`action-${car.id}`}
                        className="px-4 md:px-5 py-4 border-r last:border-r-0 border-light-outline-variant align-middle"
                      >
                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            disabled={isUnavailable}
                            onClick={() => onToggleReserve(car)}
                            className={`w-full min-h-[40px] px-3 py-2 rounded-lg font-label text-[13px] font-semibold transition-colors whitespace-nowrap ${
                              isUnavailable
                                ? 'bg-light-surface-container text-light-on-surface-variant cursor-not-allowed'
                                : isReserved
                                ? 'bg-light-secondary-container text-light-on-secondary-container hover:bg-brand-gold cursor-pointer'
                                : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container cursor-pointer'
                            }`}
                          >
                            {isSold
                              ? 'Sold'
                              : isConfirmed
                              ? 'Hold Confirmed'
                              : isReserved
                              ? 'Reserved (Remove)'
                              : 'Reserve Now'}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onRequestTestDrive(car);
                            }}
                            className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-[13px] font-semibold hover:bg-light-surface-container-low transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Test Drive
                          </button>
                        </div>
                      </td>
                    );
                  })}

                  {showAddColumn && <td className="px-4 py-4 bg-light-surface-container-low/20" />}
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
