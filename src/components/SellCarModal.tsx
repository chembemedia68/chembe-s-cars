import { useRef, useState } from 'react';
import { CarFront, ImagePlus, Trash2, X } from 'lucide-react';
import { YARD_ADDRESS_MAP } from '../data/marketplaceData';
import { deleteAppFile, isStoragePath, uploadMultipleAppFiles } from '../lib/supabaseStorage';
import { formatMoney } from '../utils/currency';
import type { CurrencyCode, PublicUser, Vehicle, YardLocation } from '../types/fleet';
import { SafeImage } from './SafeImage';

interface SellCarModalProps {
  open: boolean;
  currency: CurrencyCode;
  exchangeRate?: number;
  currentUser: PublicUser | null;
  userListings: Vehicle[];
  onClose: () => void;
  onAddListing: (listing: Vehicle) => void;
  onDeleteListing: (id: string) => void;
  onPromptSignIn: () => void;
}

export function SellCarModal({
  open,
  currency,
  exchangeRate,
  currentUser,
  userListings,
  onClose,
  onAddListing,
  onDeleteListing,
  onPromptSignIn,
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
  const [photoPaths, setPhotoPaths] = useState<string[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [draftId, setDraftId] = useState(
    () => `USR-${String(200 + Math.floor(Math.random() * 799))}`
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleUploadPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    if (!currentUser) {
      setUploadError('Please sign in first to upload vehicle photos.');
      return;
    }

    const remaining = Math.max(0, 6 - photoPaths.length);
    if (remaining === 0) {
      setUploadError('You can attach up to 6 photos per listing.');
      return;
    }

    setUploadError(null);
    setUploadingPhotos(true);
    try {
      const { paths, errors } = await uploadMultipleAppFiles({
        files,
        featureName: 'vehicles',
        itemId: draftId,
        maxCount: remaining,
      });
      if (errors.length > 0) setUploadError(errors[0]);
      if (paths.length > 0) {
        setPhotoPaths((prev) => [...prev, ...paths]);
      }
    } catch {
      setUploadError('Could not upload photos right now. Please try again.');
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleRemovePhoto = async (path: string) => {
    setUploadingPhotos(true);
    try {
      if (isStoragePath(path)) {
        await deleteAppFile(path);
      }
      setPhotoPaths((prev) => prev.filter((item) => item !== path));
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMake = make.trim();
    const cleanModel = model.trim();
    if (!cleanMake || !cleanModel || priceZmw <= 0) return;

    const title = `${year} ${cleanMake} ${cleanModel}`;
    const coverImage = photoPaths[0] ?? '';
    const extraGallery = photoPaths.slice(1);

    const newListing: Vehicle = {
      id: draftId,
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
      image: coverImage,
      galleryImages: extraGallery,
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
    setPhotoPaths([]);
    setUploadError(null);
    setDraftId(`USR-${String(200 + Math.floor(Math.random() * 799))}`);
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
                Publish a seller listing with photos directly to the live fleet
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

          {/* Vehicle Photos Uploader */}
          <div className="sm:col-span-2 flex flex-col gap-2 rounded-xl border border-dashed border-light-outline-variant bg-light-surface p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImagePlus className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-label text-[12px] font-semibold text-light-on-surface">
                    Vehicle photos ({photoPaths.length}/6)
                  </p>
                  <p className="font-body text-[11px] text-light-on-surface-variant">
                    First photo is used as the cover. JPG, PNG, or WebP up to 10 MB each.
                  </p>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleUploadPhotos}
                className="hidden"
              />

              {currentUser ? (
                <button
                  type="button"
                  disabled={uploadingPhotos || photoPaths.length >= 6}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-[12px] font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                  <span>{uploadingPhotos ? 'Uploading...' : 'Add Photos'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPromptSignIn();
                  }}
                  className="px-3 py-2 min-h-[38px] rounded-lg bg-light-secondary-container text-light-on-secondary-container font-label text-[12px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  Sign in to upload photos
                </button>
              )}
            </div>

            {photoPaths.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                {photoPaths.map((path, index) => (
                  <div
                    key={path}
                    className="relative rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface-container-low aspect-video"
                  >
                    <SafeImage
                      src={path}
                      alt={`Uploaded car photo ${index + 1}`}
                      fallbackLabel={`Photo ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                    {index === 0 && (
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-light-primary text-light-on-primary font-label text-[9px] font-semibold">
                        Cover
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={uploadingPhotos}
                      onClick={() => handleRemovePhoto(path)}
                      aria-label={`Remove photo ${index + 1}`}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-light-scrim/75 text-white inline-flex items-center justify-center hover:bg-light-error cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {uploadError && (
              <p className="font-label text-[12px] font-semibold text-light-error">{uploadError}</p>
            )}
          </div>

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
              disabled={uploadingPhotos}
              className="w-full min-h-[44px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors cursor-pointer disabled:opacity-60"
            >
              {uploadingPhotos ? 'Uploading photos...' : 'Publish Listing to Fleet'}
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
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-10 rounded-md overflow-hidden bg-light-surface-container-low shrink-0">
                      <SafeImage
                        src={item.image}
                        alt={item.title}
                        fallbackLabel={item.id}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-title text-[14px] font-semibold text-light-on-surface truncate">
                        {item.title}
                      </p>
                      <p className="font-mono text-[12px] text-light-primary tabular-nums">
                        {formatMoney(item.priceZmw, currency, exchangeRate)} · {item.yard}
                      </p>
                    </div>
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
