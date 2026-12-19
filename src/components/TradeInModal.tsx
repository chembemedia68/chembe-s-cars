import { useState } from 'react';
import { ArrowLeftRight, CheckCircle2, X } from 'lucide-react';
import { estimateTradeIn } from '../data/marketplaceData';
import { formatMoney } from '../utils/currency';
import type { CurrencyCode, TradeInResult, YardLocation } from '../types/fleet';

interface TradeInModalProps {
  open: boolean;
  currency: CurrencyCode;
  exchangeRate?: number;
  onClose: () => void;
  onApplyCredit: (result: TradeInResult) => void;
  onSendAppraisalInquiry: (result: TradeInResult) => void;
}

export function TradeInModal({
  open,
  currency,
  exchangeRate,
  onClose,
  onApplyCredit,
  onSendAppraisalInquiry,
}: TradeInModalProps) {
  const [makeModel, setMakeModel] = useState('Toyota Corolla');
  const [year, setYear] = useState(2018);
  const [mileageKm, setMileageKm] = useState(78000);
  const [condition, setCondition] = useState<'Excellent' | 'Good' | 'Fair'>('Good');
  const [yard, setYard] = useState<Exclude<YardLocation, 'all'>>('Lusaka');
  const [result, setResult] = useState<TradeInResult | null>(null);

  if (!open) return null;

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!makeModel.trim()) return;
    setResult(
      estimateTradeIn({
        makeModel,
        year,
        mileageKm,
        condition,
        yard,
      })
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-scrim/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tradein-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 md:p-7 shadow-2xl flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-light-outline-variant pb-4">
          <div className="flex items-center gap-2.5">
            <ArrowLeftRight className="w-5 h-5 text-light-secondary shrink-0" aria-hidden="true" />
            <div>
              <h2
                id="tradein-modal-title"
                className="font-headline text-[20px] md:text-[22px] leading-tight font-bold text-light-on-surface"
              >
                Trade-In Valuation Estimator
              </h2>
              <p className="font-body text-[12px] text-light-on-surface-variant">
                Instant indicative credit toward any vehicle in our yards
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close trade-in estimator"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
          >
            <X className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleCalculate} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="sm:col-span-2 flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Current make &amp; model
            </span>
            <input
              type="text"
              required
              value={makeModel}
              onChange={(e) => setMakeModel(e.target.value)}
              placeholder="e.g. Toyota Hilux, Corolla, RAV4, Ford Ranger"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Model year
            </span>
            <input
              type="number"
              required
              min={2005}
              max={2026}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-mono text-[14px] tabular-nums text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Mileage (km)
            </span>
            <input
              type="number"
              required
              min={0}
              max={600000}
              step={1000}
              value={mileageKm}
              onChange={(e) => setMileageKm(Number(e.target.value))}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-mono text-[14px] tabular-nums text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Condition
            </span>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as 'Excellent' | 'Good' | 'Fair')}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              <option value="Excellent">Excellent (mint service history)</option>
              <option value="Good">Good (normal wear)</option>
              <option value="Fair">Fair (needs minor repairs)</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Preferred appraisal yard
            </span>
            <select
              value={yard}
              onChange={(e) => setYard(e.target.value as Exclude<YardLocation, 'all'>)}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              <option value="Lusaka">Lusaka</option>
              <option value="Kitwe">Kitwe</option>
              <option value="Ndola">Ndola</option>
            </select>
          </label>

          <div className="sm:col-span-2 pt-1">
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors cursor-pointer"
            >
              Estimate Trade-In Value
            </button>
          </div>
        </form>

        {result && (
          <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-light-tertiary">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-label text-[12px] font-semibold">
                Estimated trade-in range for {result.vehicleLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-mono text-[22px] font-semibold text-light-primary tabular-nums">
                {formatMoney(result.midZmw, currency, exchangeRate)}
              </p>
              <p className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                Range: {formatMoney(result.lowZmw, currency, exchangeRate)} –{' '}
                {formatMoney(result.highZmw, currency, exchangeRate)}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onApplyCredit(result);
                  onClose();
                }}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-light-secondary-container text-light-on-secondary-container font-label text-[13px] font-semibold hover:bg-brand-gold transition-colors cursor-pointer"
              >
                Apply Credit to Calculator
              </button>

              <button
                type="button"
                onClick={() => {
                  onSendAppraisalInquiry(result);
                  onClose();
                }}
                className="min-h-[42px] px-4 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-[13px] font-semibold hover:bg-light-surface transition-colors cursor-pointer"
              >
                Book Yard Appraisal
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
