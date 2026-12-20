import { useState } from 'react';
import { CheckCircle2, CreditCard, Loader2, Smartphone, Trash2, X } from 'lucide-react';
import { formatMoney } from '../utils/currency';
import type { CurrencyCode, PublicUser, ReservationOrder, Vehicle } from '../types/fleet';
import { SafeImage } from './SafeImage';

export type DepositMethod = 'none' | 'lenco' | 'airtel' | 'mtn' | 'zamtel';

export interface ReservationDepositPayload {
  depositMethod: DepositMethod;
  depositEmail?: string;
  depositPhone?: string;
  depositReference?: string;
  depositAmountZmw?: number;
  depositStatus: 'none' | 'pending' | 'confirmed';
}

interface LencoSuccessResponse {
  reference?: string;
}

interface LencoPayOptions {
  key: string;
  reference: string;
  email: string;
  amount: number;
  currency: 'ZMW';
  label: string;
  channels: Array<'card' | 'mobile-money'>;
  customer: {
    firstName: string;
    lastName: string;
    phone?: string;
  };
  onSuccess: (response: LencoSuccessResponse) => void;
  onClose: () => void;
  onConfirmationPending: () => void;
}

declare global {
  interface Window {
    LencoPay?: {
      getPaid: (options: LencoPayOptions) => void;
    };
  }
}

interface ReservedDrawerProps {
  open: boolean;
  reservedVehicles: Vehicle[];
  currency: CurrencyCode;
  exchangeRate?: number;
  tradeInCreditZmw: number;
  currentUser: PublicUser | null;
  lastOrder: ReservationOrder | null;
  onClose: () => void;
  onRemoveVehicle: (vehicleId: string) => void;
  onConfirmReservation: (deposit: ReservationDepositPayload) => void;
  onClearLastOrder: () => void;
  onPromptSignIn: () => void;
}

const DEPOSIT_METHODS: Array<{ id: DepositMethod; label: string; hint: string }> = [
  { id: 'none', label: 'Pay after inspection (Free hold)', hint: '48-hour courtesy yard hold' },
  {
    id: 'lenco',
    label: 'Pay 10% online via Lenco (Card / Mobile Money)',
    hint: 'Instant Visa, Mastercard, Airtel, MTN & Zamtel',
  },
  { id: 'airtel', label: 'Airtel Money (10% hold)', hint: 'Send to +260 767486515' },
  { id: 'mtn', label: 'MTN MoMo (10% hold)', hint: 'Send to +260 767486515' },
  { id: 'zamtel', label: 'Zamtel Kwacha (10% hold)', hint: 'Send to +260 767486515' },
];

function createLencoReference(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `CHM-HOLD-${Date.now().toString(36).toUpperCase()}-${suffix}`;
}

export function ReservedDrawer({
  open,
  reservedVehicles,
  currency,
  exchangeRate,
  tradeInCreditZmw,
  currentUser,
  lastOrder,
  onClose,
  onRemoveVehicle,
  onConfirmReservation,
  onClearLastOrder,
  onPromptSignIn,
}: ReservedDrawerProps) {
  const [depositMethod, setDepositMethod] = useState<DepositMethod>('none');
  const [depositEmail, setDepositEmail] = useState('');
  const [depositPhone, setDepositPhone] = useState('');
  const [depositReference, setDepositReference] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [lencoStage, setLencoStage] = useState<'idle' | 'checkout' | 'verifying'>('idle');
  const [lencoNotice, setLencoNotice] = useState<string | null>(null);

  if (!open) return null;

  const totalZmw = reservedVehicles.reduce((sum, car) => sum + car.priceZmw, 0);
  const depositEstimate = Math.round(totalZmw * 0.1);
  const isLenco = depositMethod === 'lenco';
  const isManualMobileMoney =
    depositMethod === 'airtel' || depositMethod === 'mtn' || depositMethod === 'zamtel';
  const isBusy = lencoStage !== 'idle';
  const effectiveEmail = depositEmail || currentUser?.email || '';

  const resetDepositForm = () => {
    setDepositEmail('');
    setDepositPhone('');
    setDepositReference('');
    setDepositMethod('none');
    setLencoStage('idle');
  };

  const handleLencoCheckout = () => {
    const cleanEmail = effectiveEmail.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setValidationError('Enter a valid email address for your Lenco payment receipt.');
      return;
    }

    const publicKey = (import.meta.env.VITE_LENCO_PUBLIC_KEY as string | undefined)?.trim();
    if (!publicKey) {
      setValidationError(
        'Online Lenco payments are not configured yet. Please choose Free hold or manual Mobile Money.'
      );
      return;
    }

    if (!window.LencoPay || typeof window.LencoPay.getPaid !== 'function') {
      setValidationError(
        'Lenco checkout failed to load. Please refresh the page or use manual Mobile Money.'
      );
      return;
    }

    setValidationError(null);
    setLencoNotice(null);
    setLencoStage('checkout');

    const reference = createLencoReference();
    const nameParts = (currentUser?.name || 'Guest Buyer').trim().split(/\s+/);
    const firstName = nameParts[0] || 'Guest';
    const lastName = nameParts.slice(1).join(' ') || 'Buyer';
    const cleanPhone = depositPhone.trim();

    try {
      window.LencoPay.getPaid({
        key: publicKey,
        reference,
        email: cleanEmail,
        amount: depositEstimate,
        currency: 'ZMW',
        label: "Chembe's Cars 10% Hold Deposit",
        channels: ['card', 'mobile-money'],
        customer: {
          firstName,
          lastName,
          ...(cleanPhone ? { phone: cleanPhone } : {}),
        },
        onSuccess: (response) => {
          const txRef = (response?.reference || reference).trim();
          setLencoStage('verifying');
          setLencoNotice('Confirming your deposit with Lenco...');

          void (async () => {
            try {
              const verifyUrl = `/api/verify-lenco-payment?reference=${encodeURIComponent(
                txRef
              )}&expectedAmount=${encodeURIComponent(String(depositEstimate))}`;
              const res = await fetch(verifyUrl, {
                method: 'GET',
                headers: { Accept: 'application/json' },
              });
              const data = (await res.json().catch(() => null)) as {
                verified?: boolean;
                message?: string;
                status?: string;
              } | null;

              if (res.ok && data?.verified === true) {
                onConfirmReservation({
                  depositMethod: 'lenco',
                  depositEmail: cleanEmail,
                  depositPhone: cleanPhone || undefined,
                  depositReference: txRef,
                  depositAmountZmw: depositEstimate,
                  depositStatus: 'confirmed',
                });
                setLencoNotice(null);
                resetDepositForm();
              } else {
                onConfirmReservation({
                  depositMethod: 'lenco',
                  depositEmail: cleanEmail,
                  depositPhone: cleanPhone || undefined,
                  depositReference: txRef,
                  depositAmountZmw: depositEstimate,
                  depositStatus: 'pending',
                });
                setLencoNotice(
                  data?.message ||
                    'Payment received, awaiting confirmation. Our Lusaka desk will verify your reference shortly.'
                );
                resetDepositForm();
              }
            } catch {
              onConfirmReservation({
                depositMethod: 'lenco',
                depositEmail: cleanEmail,
                depositPhone: cleanPhone || undefined,
                depositReference: txRef,
                depositAmountZmw: depositEstimate,
                depositStatus: 'pending',
              });
              setLencoNotice(
                'We could not verify the payment right now. Your hold is saved as pending with your Lenco reference.'
              );
              resetDepositForm();
            }
          })();
        },
        onClose: () => {
          setLencoStage((prev) => (prev === 'verifying' ? prev : 'idle'));
        },
        onConfirmationPending: () => {
          onConfirmReservation({
            depositMethod: 'lenco',
            depositEmail: cleanEmail,
            depositPhone: cleanPhone || undefined,
            depositReference: reference,
            depositAmountZmw: depositEstimate,
            depositStatus: 'pending',
          });
          setLencoNotice(
            'Payment is still awaiting confirmation from your mobile network or bank. Your hold is saved as pending.'
          );
          resetDepositForm();
        },
      });
    } catch {
      setLencoStage('idle');
      setValidationError('Could not open Lenco checkout. Please try again.');
    }
  };

  const handleConfirm = () => {
    if (reservedVehicles.length === 0 || isBusy) return;
    if (isLenco) {
      handleLencoCheckout();
      return;
    }
    if (isManualMobileMoney && !depositPhone.trim()) {
      setValidationError('Enter the mobile money phone number you are sending from.');
      return;
    }
    setValidationError(null);
    setLencoNotice(null);
    onConfirmReservation({
      depositMethod,
      depositPhone: isManualMobileMoney ? depositPhone.trim() : undefined,
      depositReference:
        isManualMobileMoney && depositReference.trim() ? depositReference.trim() : undefined,
      depositAmountZmw: isManualMobileMoney ? depositEstimate : undefined,
      depositStatus: isManualMobileMoney ? 'pending' : 'none',
    });
    resetDepositForm();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-scrim/50 backdrop-blur-[2px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-light-surface-container-lowest h-full p-5 md:p-6 flex flex-col justify-between shadow-2xl border-l border-light-outline-variant"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header + Item List */}
        <div className="flex flex-col gap-4 min-h-0 flex-1 overflow-y-auto pr-0.5">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-4 shrink-0">
            <div>
              <h2
                id="cart-modal-title"
                className="font-headline text-[22px] md:text-[24px] leading-tight font-semibold text-light-on-surface"
              >
                Reserved Vehicles
              </h2>
              <p className="font-body text-[12px] text-light-on-surface-variant">
                48-hour hold with verified yard pricing in {currency}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close reserved vehicles bag"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <X className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {lastOrder && reservedVehicles.length === 0 ? (
              <div className="rounded-xl bg-light-tertiary-container/60 border border-brand-emerald/30 p-4 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-light-tertiary">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <h3 className="font-title text-[16px] font-semibold">
                    Reservation Confirmed!
                  </h3>
                </div>
                <p className="font-mono text-[13px] font-semibold text-light-primary tabular-nums">
                  Ref: {lastOrder.reference}
                </p>
                <p className="font-body text-[13px] text-light-on-surface">
                  Held for {lastOrder.customerName} until {lastOrder.holdUntil}. Our Lusaka desk
                  has logged your reservation invoice summary.
                </p>
                {lastOrder.depositMethod && lastOrder.depositMethod !== 'none' && (
                  <div className="rounded-lg bg-light-surface border border-light-outline-variant p-2.5 text-[12px] font-body text-light-on-surface">
                    <p className="font-label font-semibold text-light-primary">
                      Deposit:{' '}
                      {lastOrder.depositMethod === 'lenco'
                        ? 'Lenco Online (Card / Mobile Money)'
                        : `${lastOrder.depositMethod.toUpperCase()} Mobile Money`}{' '}
                      ({lastOrder.depositStatus})
                    </p>
                    {lastOrder.depositAmountZmw ? (
                      <p className="font-mono tabular-nums text-[12px]">
                        Amount: {formatMoney(lastOrder.depositAmountZmw, currency, exchangeRate)}
                      </p>
                    ) : null}
                    {lastOrder.depositReference && (
                      <p className="font-mono text-[11px] text-light-on-surface-variant">
                        Txn Ref: {lastOrder.depositReference}
                      </p>
                    )}
                    {lencoNotice && (
                      <p className="mt-1 font-body text-[11px] text-light-on-surface-variant leading-snug">
                        {lencoNotice}
                      </p>
                    )}
                  </div>
                )}
                <div className="border-t border-brand-emerald/20 pt-2 mt-1 flex flex-col gap-1">
                  {lastOrder.vehicles.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between text-[12px] font-body text-light-on-surface"
                    >
                      <span>{v.title}</span>
                      <span className="font-mono tabular-nums">
                        {formatMoney(v.priceZmw, currency, exchangeRate)}
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClearLastOrder();
                    onClose();
                  }}
                  className="mt-2 self-start font-label text-[12px] font-semibold text-light-primary hover:underline cursor-pointer"
                >
                  Continue browsing fleet
                </button>
              </div>
            ) : reservedVehicles.length === 0 ? (
              <div className="py-10 text-center flex flex-col items-center gap-2">
                <p className="font-body text-[14px] text-light-on-surface-variant max-w-xs">
                  No vehicles reserved yet. Click Reserve Now on any car in the live fleet to hold
                  it for 48 hours.
                </p>
              </div>
            ) : (
              <>
                {reservedVehicles.map((car) => (
                  <div
                    key={car.id}
                    className="rounded-xl border border-light-outline-variant p-3 flex items-center gap-3 bg-light-surface"
                  >
                    <div className="w-20 h-14 rounded-lg overflow-hidden bg-light-surface-container-low shrink-0">
                      <SafeImage
                        src={car.image}
                        alt={car.title}
                        fallbackLabel={car.id}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-title text-[14px] font-semibold text-light-on-surface truncate">
                        {car.title}
                      </p>
                      <p className="font-mono text-[12px] font-semibold text-light-primary tabular-nums">
                        {formatMoney(car.priceZmw, currency, exchangeRate)} · {car.yard}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveVehicle(car.id)}
                      aria-label={`Remove ${car.title}`}
                      className="inline-flex items-center gap-1 text-light-error hover:underline font-label text-[12px] font-semibold shrink-0 cursor-pointer p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Remove</span>
                    </button>
                  </div>
                ))}

                {/* Hold Deposit Flow */}
                <div className="rounded-xl border border-light-outline-variant bg-light-surface p-3.5 flex flex-col gap-2.5 mt-1">
                  <div className="flex items-center gap-2">
                    {isLenco ? (
                      <CreditCard className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                    ) : (
                      <Smartphone className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-label text-[12px] font-semibold text-light-on-surface">
                      Hold deposit option
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="Deposit method">
                    {DEPOSIT_METHODS.map((method) => {
                      const active = depositMethod === method.id;
                      return (
                        <button
                          key={method.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          disabled={isBusy}
                          onClick={() => {
                            setDepositMethod(method.id);
                            setValidationError(null);
                            setLencoNotice(null);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                            isBusy ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                          } ${
                            active
                              ? 'border-light-primary bg-light-primary/5'
                              : 'border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low'
                          }`}
                        >
                          <p className="font-label text-[12px] font-semibold text-light-on-surface">
                            {method.label}
                          </p>
                          <p className="font-body text-[11px] text-light-on-surface-variant">
                            {method.hint}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {isLenco && (
                    <div className="pt-1 flex flex-col gap-2 border-t border-light-outline-variant/60">
                      <p className="font-body text-[11px] text-light-on-surface-variant leading-snug">
                        Pay{' '}
                        <span className="font-mono font-semibold text-light-primary">
                          {formatMoney(depositEstimate, 'ZMW')}
                        </span>{' '}
                        securely via Lenco using your card or Zambian mobile money wallet.
                      </p>
                      <input
                        type="email"
                        value={effectiveEmail}
                        onChange={(e) => setDepositEmail(e.target.value)}
                        disabled={isBusy}
                        placeholder="Receipt email address"
                        className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 min-h-[40px] font-body text-[13px] text-light-on-surface focus:border-light-primary focus:outline-none disabled:opacity-70"
                      />
                      <input
                        type="tel"
                        value={depositPhone}
                        onChange={(e) => setDepositPhone(e.target.value)}
                        disabled={isBusy}
                        placeholder="Phone number (optional, +260 97/96/95...)"
                        className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 min-h-[40px] font-body text-[13px] text-light-on-surface focus:border-light-primary focus:outline-none disabled:opacity-70"
                      />
                    </div>
                  )}

                  {isManualMobileMoney && (
                    <div className="pt-1 flex flex-col gap-2 border-t border-light-outline-variant/60">
                      <p className="font-body text-[11px] text-light-on-surface-variant leading-snug">
                        Send{' '}
                        <span className="font-mono font-semibold text-light-primary">
                          {formatMoney(depositEstimate, currency, exchangeRate)}
                        </span>{' '}
                        to <span className="font-mono font-semibold">+260 767486515</span> (Chembe&apos;s
                        Cars), then enter your details below so our desk confirms your hold.
                      </p>
                      <input
                        type="tel"
                        value={depositPhone}
                        onChange={(e) => setDepositPhone(e.target.value)}
                        placeholder="Sender phone (+260 97/96/95...)"
                        className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 min-h-[40px] font-body text-[13px] text-light-on-surface focus:border-light-primary focus:outline-none"
                      />
                      <input
                        type="text"
                        value={depositReference}
                        onChange={(e) => setDepositReference(e.target.value)}
                        placeholder="Transaction ID / Ref (optional)"
                        className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 min-h-[40px] font-mono text-[12px] text-light-on-surface focus:border-light-primary focus:outline-none"
                      />
                    </div>
                  )}

                  {lencoNotice && (
                    <p className="font-label text-[11px] font-semibold text-light-primary flex items-center gap-1.5">
                      {lencoStage === 'verifying' && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                      )}
                      <span>{lencoNotice}</span>
                    </p>
                  )}

                  {validationError && (
                    <p className="font-label text-[11px] font-semibold text-light-error">
                      {validationError}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer Totals & Confirm */}
        <div className="border-t border-light-outline-variant pt-4 flex flex-col gap-3 shrink-0 mt-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="font-label text-[14px] font-semibold text-light-on-surface">
                Total Vehicle Value
              </span>
              <span className="font-mono text-[16px] font-semibold text-light-primary tabular-nums">
                {formatMoney(totalZmw, currency, exchangeRate)}
              </span>
            </div>
            {reservedVehicles.length > 0 && tradeInCreditZmw > 0 && (
              <div className="flex items-center justify-between text-[12px] text-light-tertiary">
                <span className="font-body">Est. trade-in credit</span>
                <span className="font-mono font-semibold tabular-nums">
                  - {formatMoney(tradeInCreditZmw, currency, exchangeRate)}
                </span>
              </div>
            )}
            {reservedVehicles.length > 0 && (
              <div className="flex items-center justify-between text-[12px] text-light-on-surface-variant">
                <span className="font-body">
                  {isLenco
                    ? 'Online 10% hold deposit (ZMW)'
                    : isManualMobileMoney
                      ? 'Selected 10% MoMo deposit'
                      : 'Optional 10% hold deposit'}
                </span>
                <span className="font-mono tabular-nums font-semibold">
                  {isLenco
                    ? formatMoney(depositEstimate, 'ZMW')
                    : formatMoney(depositEstimate, currency, exchangeRate)}
                </span>
              </div>
            )}
          </div>

          {!currentUser && reservedVehicles.length > 0 && (
            <button
              type="button"
              onClick={onPromptSignIn}
              className="text-left font-label text-[12px] font-semibold text-light-primary hover:underline cursor-pointer"
            >
              Sign in to link this reservation to your buyer account →
            </button>
          )}

          <button
            type="button"
            disabled={reservedVehicles.length === 0 || isBusy}
            onClick={handleConfirm}
            className={`w-full min-h-[44px] rounded-lg font-label text-[14px] font-semibold transition-colors inline-flex items-center justify-center gap-2 ${
              reservedVehicles.length === 0 || isBusy
                ? 'bg-light-surface-container text-light-on-surface-variant cursor-not-allowed'
                : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container cursor-pointer'
            }`}
          >
            {lencoStage === 'verifying' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Verifying payment...</span>
              </>
            ) : lencoStage === 'checkout' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Processing payment...</span>
              </>
            ) : isLenco ? (
              'Pay 10% Deposit with Lenco'
            ) : isManualMobileMoney ? (
              'Confirm Hold with Mobile Money'
            ) : (
              'Confirm Live Reservation'
            )}
          </button>

          <p className="font-body text-[11px] text-light-on-surface-variant text-center">
            {isLenco
              ? 'Secured by Lenco. Charged in ZMW and verified by our server.'
              : isManualMobileMoney
                ? 'Our Lusaka desk verifies Mobile Money receipts within 15 minutes.'
                : 'No card charged online. Final payment arranged after yard inspection.'}
          </p>
        </div>
      </div>
    </div>
  );
}
