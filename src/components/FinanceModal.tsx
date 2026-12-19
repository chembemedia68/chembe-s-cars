import { useEffect, useState } from 'react';
import { Calculator, X } from 'lucide-react';
import { formatMoney } from '../utils/currency';
import type { CurrencyCode, Vehicle } from '../types/fleet';
import { FinanceCalculator } from './FinanceCalculator';

interface FinanceModalProps {
  open: boolean;
  vehicles: Vehicle[];
  currency: CurrencyCode;
  exchangeRate?: number;
  showTradeIn?: boolean;
  tradeInCreditZmw: number;
  onClearTradeIn: () => void;
  onOpenTradeIn: () => void;
  onClose: () => void;
}

export function FinanceModal({
  open,
  vehicles,
  currency,
  exchangeRate,
  showTradeIn = true,
  tradeInCreditZmw,
  onClearTradeIn,
  onOpenTradeIn,
  onClose,
}: FinanceModalProps) {
  const [selectedId, setSelectedId] = useState(vehicles[0]?.id ?? '');

  useEffect(() => {
    if (open && !vehicles.some((v) => v.id === selectedId)) {
      setSelectedId(vehicles[0]?.id ?? '');
    }
  }, [open, vehicles, selectedId]);

  if (!open) return null;

  const selectedVehicle = vehicles.find((v) => v.id === selectedId) ?? vehicles[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-light-scrim/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="finance-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 md:p-7 shadow-2xl flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-light-outline-variant pb-4">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
            <div>
              <h2
                id="finance-modal-title"
                className="font-headline text-[20px] md:text-[22px] leading-tight font-bold text-light-on-surface"
              >
                Monthly Finance Calculator
              </h2>
              <p className="font-body text-[12px] text-light-on-surface-variant">
                Indicative installment plans in {currency} with optional trade-in credit
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close finance calculator"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
          >
            <X className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-[12px] font-semibold text-light-on-surface">
            Select vehicle
          </span>
          <select
            value={selectedVehicle?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
          >
            {vehicles.map((car) => (
              <option key={car.id} value={car.id}>
                {car.title} — {formatMoney(car.priceZmw, currency, exchangeRate)} ({car.yard})
              </option>
            ))}
          </select>
        </label>

        {selectedVehicle && (
          <FinanceCalculator
            vehiclePriceZmw={selectedVehicle.priceZmw}
            currency={currency}
            exchangeRate={exchangeRate}
            tradeInCreditZmw={tradeInCreditZmw}
            onClearTradeIn={onClearTradeIn}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {showTradeIn ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTradeIn();
              }}
              className="font-label text-[13px] font-semibold text-light-primary hover:underline cursor-pointer"
            >
              Have a car to trade in? Estimate value →
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 min-h-[42px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
