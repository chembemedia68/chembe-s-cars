import { useState } from 'react';
import { CarFront, Trash2, X } from 'lucide-react';
import { YARD_ADDRESS_MAP } from '../data/marketplaceData';
import { formatMoney } from '../utils/currency';
import type { CurrencyCode, Vehicle, YardLocation } from '../types/fleet';

interface SellCarModalProps {
  open: boolean;
  currency: CurrencyCode;
  exchangeRate?: number;
  userListings: Vehicle[];
  onClose: () => void;
  onAddListing: (listing: Vehicle) => void;
  onDeleteListing: (id: string) => void;
}

export function SellCarModal({
  open,
  currency,
  exchangeRate,
  userListings,
  onClose,
  onAddListing,
  onDeleteListing,
}: SellCarModalProps) {
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState(2020);
  const [category, setCategory] = useState<'SUV' | 'Pickup 4x4'>('SUV');
  const [yard, setYard] = useState<Exclude<YardLocation, 'all'>>('Lusaka');
  const [mileageKm, setMileageKm] = useState(65000);
  const [priceZmw, setPriceZmw] = useState(420000);
  const [fuel, setFuel] = useState('Turbo Diesel');
  const [sellerPhone, setSellerPhone] = useState('');
  const [description, setDescription] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMake = make.trim();
    const cleanModel = model.trim();
    if (!cleanMake || !cleanModel || priceZmw <= 0) return;

    const id = `USR-${String(200 + Math.floor(Math.random() * 799))}`;
    const title = `${year} ${cleanMake} ${cleanModel}`;

    const newListing: Vehicle = {
      id,
      title,
      shortTitle: title,
      year,
      make: cleanMake,
      model: cleanModel,
      specs: `${fuel} · Automatic · ${category}`,
      shortSpecs: `${fuel} · Auto`,
      category,
      yard,
      yardAddress: YARD_ADDRESS_MAP[yard],
      priceZmw,
      mileageKm,
      fuel,
      transmission: 'Automatic',
      drivetrain: category === 'Pickup 4x4' ? '4WD' : 'AWD / 4WD',
      engine: fuel === 'Petrol Hybrid' ? 'Hybrid Powertrain' : 'Turbo Charged',
      color: 'Seller Submitted',
      seats: 5,
      image: '', // Triggers clean branded SVG fallback in SafeImage
      description:
        description.trim() ||
        'Seller-submitted vehicle listing queued for 140-point yard inspection and RTSA verification.',
      inspectionHighlights: [
        'Pending Chembe’s Cars 140-point physical inspection',
        'Seller mileage & ownership papers submitted online',
      ],
      documents: ['Seller White Book Check Pending', 'ZRA Duty Verification Pending'],
      isUserListing: true,
      sellerPhone: sellerPhone.trim() || undefined,
    };

    onAddListing(newListing);
    setMake('');
    setModel('');
    setDescription('');
    setSellerPhone('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-scrim/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sell-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 md:p-7 shadow-2xl flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-light-outline-variant pb-4">
          <div className="flex items-center gap-2.5">
            <CarFront className="w-5 h-5 text-brand-emerald shrink-0" aria-hidden="true" />
            <div>
              <h2
                id="sell-modal-title"
                className="font-headline text-[20px] md:text-[22px] leading-tight font-bold text-light-on-surface"
              >
                Sell Your Car
              </h2>
              <p className="font-body text-[12px] text-light-on-surface-variant">
                Publish a seller listing directly to the local fleet preview
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sell your car dialog"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
          >
            <X className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">Make</span>
            <input
              type="text"
              required
              value={make}
              onChange={(e) => setMake(e.target.value)}
              placeholder="e.g. Toyota"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">Model</span>
            <input
              type="text"
              required
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="e.g. Fortuner 2.8"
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
              Asking price (ZMW)
            </span>
            <input
              type="number"
              required
              min={30000}
              step={5000}
              value={priceZmw}
              onChange={(e) => setPriceZmw(Number(e.target.value))}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-mono text-[14px] tabular-nums text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Body style
            </span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as 'SUV' | 'Pickup 4x4')}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              <option value="SUV">SUV</option>
              <option value="Pickup 4x4">Pickup 4x4</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">Yard</span>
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

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Mileage (km)
            </span>
            <input
              type="number"
              required
              min={0}
              step={1000}
              value={mileageKm}
              onChange={(e) => setMileageKm(Number(e.target.value))}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-mono text-[14px] tabular-nums text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Fuel type
            </span>
            <select
              value={fuel}
              onChange={(e) => setFuel(e.target.value)}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              <option value="Turbo Diesel">Turbo Diesel</option>
              <option value="Petrol Hybrid">Petrol Hybrid</option>
              <option value="Petrol">Petrol</option>
            </select>
          </label>

          <label className="sm:col-span-2 flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Seller phone (+260)
            </span>
            <input
              type="tel"
              value={sellerPhone}
              onChange={(e) => setSellerPhone(e.target.value)}
              placeholder="+260 97 000 0000"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>

          <label className="sm:col-span-2 flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Condition notes
            </span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Service history, extra accessories, reason for selling..."
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2 font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>

          <div className="sm:col-span-2 pt-1">
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors cursor-pointer"
            >
              Publish Listing to Fleet
            </button>
          </div>
        </form>

        {userListings.length > 0 && (
          <div className="border-t border-light-outline-variant pt-4 flex flex-col gap-2.5">
            <h3 className="font-label text-[13px] font-semibold text-light-on-surface">
              Your submitted listings ({userListings.length})
            </h3>
            <div className="flex flex-col gap-2">
              {userListings.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg bg-light-surface border border-light-outline-variant px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-title text-[14px] font-semibold text-light-on-surface truncate">
                      {item.title}
                    </p>
                    <p className="font-mono text-[12px] text-light-primary tabular-nums">
                      {formatMoney(item.priceZmw, currency, exchangeRate)} · {item.yard}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteListing(item.id)}
                    aria-label={`Remove listing ${item.title}`}
                    className="inline-flex items-center gap-1 text-light-error font-label text-[12px] font-semibold hover:underline cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
