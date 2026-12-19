import { useMemo, useState } from 'react';
import { calculateMonthlyLoanZmw, formatMoney } from '../utils/currency';
import type { CurrencyCode } from '../types/fleet';

interface FinanceCalculatorProps {
  vehiclePriceZmw: number;
  currency: CurrencyCode;
  exchangeRate?: number;
  tradeInCreditZmw: number;
  onClearTradeIn?: () => void;
}

const TERM_OPTIONS = [12, 24, 36, 48, 60, 72];

export function FinanceCalculator({
  vehiclePriceZmw,
  currency,
  exchangeRate,
  tradeInCreditZmw,
  onClearTradeIn,
}: FinanceCalculatorProps) {
  const [downPaymentPct, setDownPaymentPct] = useState(20);
  const [annualRatePct, setAnnualRatePct] = useState(19.5);
  const [termMonths, setTermMonths] = useState(48);

  const summary = useMemo(
    () =>
      calculateMonthlyLoanZmw({
        priceZmw: vehiclePriceZmw,
        downPaymentPct,
        tradeInCreditZmw,
        annualRatePct,
        termMonths,
      }),
    [vehiclePriceZmw, downPaymentPct, tradeInCreditZmw, annualRatePct, termMonths]
  );

  return (
    <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-4 md:p-5 flex flex-col gap-4">
      {/* Live Monthly Estimate Banner */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-light-outline-variant pb-3.5">
        <div>
          <p className="font-label text-[12px] font-semibold text-light-on-surface-variant">
            Estimated monthly payment
          </p>
          <p className="font-mono text-[24px] md:text-[28px] leading-tight font-semibold text-light-primary tabular-nums">
            {formatMoney(summary.monthlyPaymentZmw, currency, exchangeRate)}
            <span className="text-[13px] font-medium text-light-on-surface-variant"> / mo</span>
          </p>
        </div>

        <div className="text-left sm:text-right">
          <p className="font-label text-[11px] font-semibold text-light-on-surface-variant">
            Loan principal
          </p>
          <p className="font-mono text-[14px] font-semibold text-light-on-surface tabular-nums">
            {formatMoney(summary.principalZmw, currency, exchangeRate)}
          </p>
        </div>
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-label font-semibold text-light-on-surface">Deposit</span>
            <span className="font-mono font-semibold text-light-primary tabular-nums">
              {downPaymentPct}% ({formatMoney(summary.downPaymentZmw, currency, exchangeRate)})
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={60}
            step={5}
            value={downPaymentPct}
            onChange={(e) => setDownPaymentPct(Number(e.target.value))}
            className="w-full accent-light-primary cursor-pointer"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-label font-semibold text-light-on-surface">Annual rate (APR)</span>
            <span className="font-mono font-semibold text-light-primary tabular-nums">
              {annualRatePct.toFixed(1)}%
            </span>
          </div>
          <input
            type="range"
            min={8}
            max={32}
            step={0.5}
            value={annualRatePct}
            onChange={(e) => setAnnualRatePct(Number(e.target.value))}
            className="w-full accent-light-primary cursor-pointer"
          />
        </label>
      </div>

      {/* Term Selector */}
      <div className="flex flex-col gap-1.5">
        <span className="font-label text-[12px] font-semibold text-light-on-surface">
          Repayment term (months)
        </span>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {TERM_OPTIONS.map((term) => {
            const active = termMonths === term;
            return (
              <button
                key={term}
                type="button"
                aria-pressed={active}
                onClick={() => setTermMonths(term)}
                className={`py-2 rounded-lg font-mono text-[12px] font-semibold tabular-nums transition-colors cursor-pointer ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface'
                }`}
              >
                {term}m
              </button>
            );
          })}
        </div>
      </div>

      {/* Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-light-outline-variant text-[12px]">
        <div className="flex justify-between sm:flex-col gap-0.5">
          <span className="font-body text-light-on-surface-variant">Total interest</span>
          <span className="font-mono font-semibold text-light-on-surface tabular-nums">
            {formatMoney(summary.totalInterestZmw, currency, exchangeRate)}
          </span>
        </div>
        <div className="flex justify-between sm:flex-col gap-0.5">
          <span className="font-body text-light-on-surface-variant">Applied trade-in</span>
          <span className="font-mono font-semibold text-light-tertiary tabular-nums">
            {tradeInCreditZmw > 0
              ? `- ${formatMoney(tradeInCreditZmw, currency, exchangeRate)}`
              : 'None'}
          </span>
        </div>
        <div className="flex justify-between sm:flex-col gap-0.5">
          <span className="font-body text-light-on-surface-variant">Total payable</span>
          <span className="font-mono font-semibold text-light-on-surface tabular-nums">
            {formatMoney(summary.totalCostZmw, currency, exchangeRate)}
          </span>
        </div>
      </div>

      {tradeInCreditZmw > 0 && onClearTradeIn && (
        <button
          type="button"
          onClick={onClearTradeIn}
          className="self-start font-label text-[12px] font-semibold text-light-error hover:underline cursor-pointer"
        >
          Remove applied trade-in credit
        </button>
      )}
    </div>
  );
}
