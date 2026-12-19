import { Scale, X } from 'lucide-react';
import type { Vehicle } from '../types/fleet';
import { SafeImage } from './SafeImage';

interface CompareTrayProps {
  vehicles: Vehicle[];
  maxCount: number;
  onRemove: (vehicleId: string) => void;
  onClear: () => void;
  onOpenCompare: () => void;
}

export function CompareTray({
  vehicles,
  maxCount,
  onRemove,
  onClear,
  onOpenCompare,
}: CompareTrayProps) {
  if (vehicles.length === 0) return null;

  const canCompare = vehicles.length >= 2;
  const emptySlots = Math.max(0, maxCount - vehicles.length);

  return (
    <div
      role="region"
      aria-label="Vehicle comparison selection"
      className="fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest/95 backdrop-blur-sm border-t border-light-outline-variant shadow-[0_-4px_20px_rgba(0,23,72,0.08)]"
    >
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-2.5 md:py-3 flex items-center justify-between gap-3 md:gap-6">
        {/* Left: Count + Selected Vehicle Previews */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="flex items-center gap-2 shrink-0">
            <Scale className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
            <span className="font-label text-[12px] md:text-[13px] font-semibold text-light-on-surface tabular-nums whitespace-nowrap">
              {vehicles.length}/{maxCount} <span className="hidden sm:inline">selected</span>
            </span>
          </div>

          <div className="hidden md:flex items-center gap-2.5 min-w-0 flex-1">
            {vehicles.map((car) => (
              <div
                key={car.id}
                className="flex items-center gap-2 rounded-lg border border-light-outline-variant bg-light-surface pl-1.5 pr-2 py-1 min-w-0 max-w-[230px]"
              >
                <div className="w-9 h-7 rounded overflow-hidden bg-light-surface-container-low shrink-0">
                  <SafeImage
                    src={car.image}
                    alt={car.title}
                    fallbackLabel={car.id}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="font-label text-[12px] font-semibold text-light-on-surface truncate">
                  {car.make} {car.model}
                </span>
                <button
                  type="button"
                  onClick={() => onRemove(car.id)}
                  aria-label={`Remove ${car.title} from comparison`}
                  className="inline-flex items-center justify-center w-5 h-5 rounded-full text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container/40 transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}

            {Array.from({ length: emptySlots }).map((_, idx) => (
              <div
                key={`empty-${idx}`}
                className="hidden lg:flex items-center justify-center rounded-lg border border-dashed border-light-outline-variant px-3 py-1.5 text-[12px] font-body text-light-on-surface-variant whitespace-nowrap"
              >
                Add vehicle
              </div>
            ))}
          </div>

          {/* Mobile compact thumbnails */}
          <div className="flex md:hidden items-center gap-1.5">
            {vehicles.map((car) => (
              <button
                key={car.id}
                type="button"
                onClick={() => onRemove(car.id)}
                aria-label={`Remove ${car.title} from comparison`}
                className="relative w-10 h-7 rounded overflow-hidden border border-light-outline-variant shrink-0 cursor-pointer"
              >
                <SafeImage
                  src={car.image}
                  alt={car.title}
                  fallbackLabel={car.id}
                  className="w-full h-full object-cover"
                />
                <span className="absolute inset-0 bg-light-scrim/35 flex items-center justify-center text-white opacity-0 hover:opacity-100 transition-opacity">
                  <X className="w-3 h-3" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClear}
            className="px-2.5 md:px-3 py-2 min-h-[38px] md:min-h-[40px] rounded-lg font-label text-[12px] md:text-[13px] font-semibold text-light-on-surface-variant hover:text-light-error hover:bg-light-surface-container-low transition-colors whitespace-nowrap cursor-pointer"
          >
            Clear
          </button>

          <button
            type="button"
            disabled={!canCompare}
            onClick={onOpenCompare}
            className={`inline-flex items-center justify-center gap-1.5 px-4 md:px-5 py-2 min-h-[38px] md:min-h-[40px] rounded-lg font-label text-[13px] font-semibold transition-colors whitespace-nowrap ${
              canCompare
                ? 'bg-light-primary text-light-on-primary hover:bg-light-primary-container cursor-pointer'
                : 'bg-light-surface-container text-light-on-surface-variant cursor-not-allowed'
            }`}
          >
            <Scale className="w-4 h-4 hidden sm:inline shrink-0" aria-hidden="true" />
            <span>{canCompare ? `Compare (${vehicles.length})` : 'Select 1 more'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
