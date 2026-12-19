import type { CurrencyCode } from '../types/fleet';

export const USD_EXCHANGE_RATE = 27.5; // Default indicative rate (editable by Admin)

export function formatMoney(
  amountZmw: number,
  currency: CurrencyCode,
  exchangeRate: number = USD_EXCHANGE_RATE
): string {
  const safeRate = exchangeRate > 0 ? exchangeRate : USD_EXCHANGE_RATE;
  if (currency === 'USD') {
    const usd = Math.round(amountZmw / safeRate);
    return `USD ${usd.toLocaleString('en-US')}`;
  }
  return `ZMW ${Math.round(amountZmw).toLocaleString('en-US')}`;
}

export function formatZmw(amount: number): string {
  return `ZMW ${Math.round(amount).toLocaleString('en-US')}`;
}

export function formatKm(km: number): string {
  return `${km.toLocaleString('en-US')} km`;
}

export function calculateMonthlyLoanZmw(params: {
  priceZmw: number;
  downPaymentPct: number;
  tradeInCreditZmw: number;
  annualRatePct: number;
  termMonths: number;
}) {
  const downPaymentZmw = Math.round(params.priceZmw * (params.downPaymentPct / 100));
  const principalZmw = Math.max(0, params.priceZmw - downPaymentZmw - params.tradeInCreditZmw);
  const monthlyRate = params.annualRatePct / 100 / 12;

  let monthlyPaymentZmw = 0;
  if (principalZmw > 0 && params.termMonths > 0) {
    if (monthlyRate === 0) {
      monthlyPaymentZmw = principalZmw / params.termMonths;
    } else {
      const factor = Math.pow(1 + monthlyRate, params.termMonths);
      monthlyPaymentZmw = (principalZmw * (monthlyRate * factor)) / (factor - 1);
    }
  }

  const totalRepaymentZmw = monthlyPaymentZmw * params.termMonths;
  const totalInterestZmw = Math.max(0, totalRepaymentZmw - principalZmw);

  return {
    downPaymentZmw,
    principalZmw,
    monthlyPaymentZmw: Math.round(monthlyPaymentZmw),
    totalInterestZmw: Math.round(totalInterestZmw),
    totalCostZmw: Math.round(downPaymentZmw + params.tradeInCreditZmw + totalRepaymentZmw),
  };
}
