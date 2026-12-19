import { CheckCircle2, Trash2, X } from 'lucide-react';
import { formatMoney } from '../utils/currency';
import type { CurrencyCode, PublicUser, ReservationOrder, Vehicle } from '../types/fleet';
import { SafeImage } from './SafeImage';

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
  onConfirmReservation: () => void;
  onClearLastOrder: () => void;
  onPromptSignIn: () => void;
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
  if (!open) return null;

  const totalZmw = reservedVehicles.reduce((sum, car) => sum + car.priceZmw, 0);
  const depositEstimate = Math.round(totalZmw * 0.1);

  return (
    <div
      className="fixed inset-0 z-50 bg-light-scrim/50 backdrop-blur-[2px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-light-surface-container-lowest h-full p-5 md:p-7 flex flex-col justify-between shadow-2xl border-l border-light-outline-variant"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header + Item List */}
        <div className="flex flex-col gap-5 min-h-0 flex-1">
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

          <div className="flex-1 overflow-y-auto flex flex-col gap-3 pr-0.5">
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
              reservedVehicles.map((car) => (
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
              ))
            )}
          </div>
        </div>

        {/* Footer Totals & Confirm */}
        <div className="border-t border-light-outline-variant pt-4 flex flex-col gap-3 shrink-0">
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
                <span className="font-body">Optional 10% hold deposit</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(depositEstimate, currency, exchangeRate)}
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
            disabled={reservedVehicles.length === 0}
            onClick={onConfirmReservation}
            className={`w-full min-h-[44px] rounded-lg font-label text-[14px] font-semibold transition-colors ${
              reservedVehicles.length === 0
                ? 'bg-light-surface-container text-light-on-surface-variant cursor-not-allowed'
                : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container cursor-pointer'
            }`}
          >
            Confirm Live Reservation
          </button>

          <p className="font-body text-[11px] text-light-on-surface-variant text-center">
            No card charged online. Final payment arranged after yard inspection.
          </p>
        </div>
      </div>
    </div>
  );
}
