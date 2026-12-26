import { useState } from 'react';
import { Star, Truck } from 'lucide-react';
import { type ProvinceDeliveryInfo } from '../data/marketplaceData';
import { formatMoney } from '../utils/currency';
import type { CurrencyCode, ReviewRecord, YardLocation } from '../types/fleet';

interface ReviewsDeliverySectionProps {
  currency: CurrencyCode;
  exchangeRate?: number;
  reviews: ReviewRecord[];
  deliveryRates: ProvinceDeliveryInfo[];
  showDeliveryEstimator: boolean;
  showDriverReviews: boolean;
  onAddReview: (review: Omit<ReviewRecord, 'id' | 'createdAt'>) => void;
}

export function ReviewsDeliverySection({
  currency,
  exchangeRate,
  reviews,
  deliveryRates,
  showDeliveryEstimator,
  showDriverReviews,
  onAddReview,
}: ReviewsDeliverySectionProps) {
  const [selectedProvince, setSelectedProvince] = useState(
    deliveryRates[0]?.province ?? 'Lusaka'
  );
  const [originYard, setOriginYard] = useState<Exclude<YardLocation, 'all'>>('Lusaka');

  const [showReviewForm, setShowReviewForm] = useState(false);
  const [author, setAuthor] = useState('');
  const [city, setCity] = useState('Lusaka');
  const [vehiclePurchased, setVehiclePurchased] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  if (!showDeliveryEstimator && !showDriverReviews) {
    return null;
  }

  const visibleReviews = reviews.filter((rev) => !rev.hidden);

  const deliveryInfo =
    deliveryRates.find((p) => p.province === selectedProvince) ?? deliveryRates[0];

  const isFromLusaka = originYard === 'Lusaka';
  const feeZmw = deliveryInfo
    ? isFromLusaka
      ? deliveryInfo.fromLusakaZmw
      : deliveryInfo.fromCopperbeltZmw
    : 0;
  const transitDays = deliveryInfo
    ? isFromLusaka
      ? deliveryInfo.transitDaysFromLusaka
      : deliveryInfo.transitDaysFromCopperbelt
    : 'Same day';

  const avgRating =
    visibleReviews.length > 0
      ? (
          visibleReviews.reduce((sum, r) => sum + r.rating, 0) / visibleReviews.length
        ).toFixed(1)
      : '5.0';

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!author.trim() || !comment.trim()) return;
    onAddReview({
      author: author.trim(),
      city: city.trim() || 'Lusaka',
      vehiclePurchased: vehiclePurchased.trim() || 'Chembe’s Cars Vehicle',
      rating,
      comment: comment.trim(),
    });
    setAuthor('');
    setVehiclePurchased('');
    setRating(5);
    setComment('');
    setShowReviewForm(false);
  };

  return (
    <section
      id="delivery-reviews"
      className="max-w-7xl w-full mx-auto px-4 md:px-6 pb-12 md:pb-16 flex flex-col gap-12 scroll-mt-16"
    >
      {/* 10-Province Delivery Fee Estimator */}
      {showDeliveryEstimator && deliveryInfo && (
      <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-light-primary">
            <Truck className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="font-headline text-[22px] md:text-[26px] tracking-[-0.02em] leading-tight font-bold text-light-on-surface">
              Nationwide Delivery Estimator
            </h2>
          </div>
          <p className="font-body text-[14px] leading-relaxed text-light-on-surface-variant">
            Estimate carrier transport cost and transit time from our Lusaka, Kitwe, or Ndola yards
            to any of Zambia&#39;s 10 provinces.
          </p>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Dispatch yard
            </span>
            <select
              value={originYard}
              onChange={(e) => setOriginYard(e.target.value as Exclude<YardLocation, 'all'>)}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              <option value="Lusaka">Lusaka Yard</option>
              <option value="Kitwe">Kitwe Yard</option>
              <option value="Ndola">Ndola Yard</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              Destination province
            </span>
            <select
              value={selectedProvince}
              onChange={(e) => setSelectedProvince(e.target.value)}
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              {deliveryRates.map((p) => (
                <option key={p.province} value={p.province}>
                  {p.province} ({p.hubCity})
                </option>
              ))}
            </select>
          </label>

          <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant px-4 py-2.5 min-h-[42px] flex flex-col justify-center">
            <span className="font-mono text-[16px] font-semibold text-light-primary tabular-nums">
              {feeZmw === 0 ? 'Free pickup' : formatMoney(feeZmw, currency, exchangeRate)}
            </span>
            <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
              Est. arrival: {transitDays}
            </span>
          </div>
        </div>
      </div>
      )}

      {/* Buyer Reviews */}
      {showDriverReviews && (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-[24px] md:text-[30px] leading-tight font-bold text-light-on-surface">
              Driver Reviews
            </h2>
            <p className="font-body text-[14px] text-light-on-surface-variant tabular-nums">
              {avgRating} average from {visibleReviews.length} verified buyer note
              {visibleReviews.length === 1 ? '' : 's'} across Zambia
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowReviewForm((prev) => !prev)}
            className="px-4 py-2 min-h-[40px] rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-[13px] font-semibold hover:bg-light-surface-container-low transition-colors cursor-pointer whitespace-nowrap"
          >
            {showReviewForm ? 'Cancel' : 'Write a Review'}
          </button>
        </div>

        {showReviewForm && (
          <form
            onSubmit={handleReviewSubmit}
            className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-4 md:p-5 grid grid-cols-1 sm:grid-cols-3 gap-3.5"
          >
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Your name
              </span>
              <input
                type="text"
                required
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="e.g. Lubinda S."
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 min-h-[40px] font-body text-[14px] focus:border-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                City
              </span>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Lusaka, Kitwe, Ndola..."
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 min-h-[40px] font-body text-[14px] focus:border-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Vehicle purchased
              </span>
              <input
                type="text"
                value={vehiclePurchased}
                onChange={(e) => setVehiclePurchased(e.target.value)}
                placeholder="e.g. Toyota Prado TX-L"
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 min-h-[40px] font-body text-[14px] focus:border-light-primary focus:outline-none"
              />
            </label>

            <div className="sm:col-span-3 flex flex-wrap items-center gap-2">
              <span className="font-label text-[12px] font-semibold text-light-on-surface mr-1">
                Rating:
              </span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} out of 5`}
                  onClick={() => setRating(star)}
                  className="p-1 cursor-pointer"
                >
                  <Star
                    className={`w-5 h-5 ${
                      star <= rating
                        ? 'fill-brand-gold text-brand-gold'
                        : 'text-light-outline-variant'
                    }`}
                  />
                </button>
              ))}
            </div>

            <label className="sm:col-span-3 flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Your experience
              </span>
              <textarea
                rows={2}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your inspection, paperwork, or delivery experience..."
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-[14px] focus:border-light-primary focus:outline-none"
              />
            </label>

            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                className="px-5 py-2 min-h-[42px] rounded-lg bg-light-primary text-light-on-primary font-label text-[13px] font-semibold hover:bg-light-primary-container cursor-pointer"
              >
                Post Review
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          {visibleReviews.map((rev) => (
            <article
              key={rev.id}
              className="h-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-0.5" aria-label={`${rev.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-4 h-4 ${
                        star <= rev.rating
                          ? 'fill-brand-gold text-brand-gold'
                          : 'text-light-outline-variant'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <p className="font-body text-[14px] leading-relaxed text-light-on-surface">
                  &ldquo;{rev.comment}&rdquo;
                </p>
              </div>

              <div className="pt-3 border-t border-light-outline-variant flex items-baseline justify-between gap-2 text-[12px]">
                <span className="font-label font-semibold text-light-on-surface">
                  {rev.author} · {rev.city}
                </span>
                <span className="font-body text-light-on-surface-variant truncate">
                  {rev.vehiclePurchased}
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>
      )}
    </section>
  );
}
