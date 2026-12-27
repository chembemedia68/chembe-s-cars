import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Mail,
  MessageCircle,
  Phone,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { formatKm, formatMoney } from '../utils/currency';
import {
  buildSellerWhatsappUrl,
  filterSellRequests,
  getPendingSellRequestCount,
  getSellRequestStatusLabel,
} from '../utils/sellRequests';
import { SafeImage } from './SafeImage';
import type {
  CurrencyCode,
  SellRequestRecord,
  SellRequestStatus,
} from '../types/fleet';

interface AdminSellRequestsTabProps {
  requests: SellRequestRecord[];
  currency: CurrencyCode;
  exchangeRate?: number;
  onUpdateStatus: (id: string, status: SellRequestStatus) => void;
  onSaveNotes: (id: string, notes: string) => void;
  onApproveAndPublish: (request: SellRequestRecord) => void;
  onDecline: (id: string) => void;
  onDelete: (id: string) => void;
}

const STATUS_FILTERS: Array<{ id: 'all' | SellRequestStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'approved', label: 'Approved' },
  { id: 'declined', label: 'Declined' },
];

function getStatusClass(status: SellRequestStatus): string {
  switch (status) {
    case 'approved':
      return 'bg-light-tertiary-container text-light-on-tertiary-container';
    case 'contacted':
      return 'bg-light-primary-container/15 text-light-primary';
    case 'declined':
      return 'bg-light-error-container/60 text-light-error';
    default:
      return 'bg-light-secondary-container text-light-on-secondary-container';
  }
}

export function AdminSellRequestsTab({
  requests,
  currency,
  exchangeRate,
  onUpdateStatus,
  onSaveNotes,
  onApproveAndPublish,
  onDecline,
  onDelete,
}: AdminSellRequestsTabProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | SellRequestStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [activePhotos, setActivePhotos] = useState<Record<string, number>>({});

  const pendingCount = useMemo(() => getPendingSellRequestCount(requests), [requests]);
  const filtered = useMemo(
    () => filterSellRequests(requests, statusFilter, searchQuery),
    [requests, statusFilter, searchQuery]
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-headline text-[24px] md:text-[28px] font-bold text-light-on-surface">
            Sell Your Car Requests
          </h1>
          <p className="font-body text-[14px] text-light-on-surface-variant">
            Review seller submissions, contact owners via phone or WhatsApp, and approve vehicles
            directly into the live fleet.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-lg bg-light-secondary-container text-light-on-secondary-container font-mono text-[12px] font-semibold tabular-nums">
            {pendingCount} pending
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-light-surface-container-low text-light-on-surface-variant font-mono text-[12px] font-semibold tabular-nums">
            {requests.length} total
          </span>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter sell requests by status"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-light-surface-container-low border border-light-outline-variant self-start"
        >
          {STATUS_FILTERS.map((item) => {
            const active = statusFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(item.id)}
                className={`px-3 py-1.5 rounded-lg font-label text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search seller, phone, car, yard..."
            aria-label="Search sell requests"
            className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-4 py-2 min-h-[40px] font-body text-[13px] focus:border-light-primary focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center font-body text-[14px] text-light-on-surface-variant">
          {requests.length === 0
            ? 'No Sell Your Car requests have been received yet. Submissions from the storefront will appear here.'
            : 'No sell requests match your current filter.'}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((req) => {
            const photos = req.photoPaths.filter(Boolean);
            const selectedIdx = activePhotos[req.id] ?? 0;
            const currentPhoto = photos[selectedIdx] ?? '';
            const noteValue =
              noteDrafts[req.id] !== undefined ? noteDrafts[req.id] : req.adminNotes ?? '';
            const whatsappUrl = buildSellerWhatsappUrl(req, currency, exchangeRate);
            const isApproved = req.status === 'approved';
            const isDeclined = req.status === 'declined';

            return (
              <article
                key={req.id}
                className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-4 md:p-5 flex flex-col gap-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  {/* Photo Gallery Preview */}
                  <div className="md:col-span-4 flex flex-col gap-2">
                    <div className="relative aspect-video rounded-lg overflow-hidden bg-light-surface-container-low border border-light-outline-variant">
                      <SafeImage
                        src={currentPhoto}
                        alt={`${req.year} ${req.make} ${req.model}`}
                        fallbackLabel={photos.length === 0 ? 'No photos attached' : req.id}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-light-scrim/75 text-white font-mono text-[10px] font-semibold">
                        {req.id}
                      </span>
                      {photos.length > 0 && (
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-light-scrim/75 text-white font-mono text-[10px] tabular-nums">
                          {selectedIdx + 1} / {photos.length}
                        </span>
                      )}
                    </div>

                    {photos.length > 1 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                        {photos.map((photo, idx) => (
                          <button
                            key={photo}
                            type="button"
                            onClick={() =>
                              setActivePhotos((prev) => ({ ...prev, [req.id]: idx }))
                            }
                            aria-label={`View photo ${idx + 1} for ${req.id}`}
                            className={`w-14 h-10 rounded overflow-hidden border-2 shrink-0 cursor-pointer ${
                              idx === selectedIdx
                                ? 'border-light-primary'
                                : 'border-transparent opacity-65 hover:opacity-100'
                            }`}
                          >
                            <SafeImage
                              src={photo}
                              alt={`Thumbnail ${idx + 1}`}
                              fallbackLabel={`${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Request Details */}
                  <div className="md:col-span-8 flex flex-col gap-3 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-headline text-[18px] font-bold text-light-on-surface">
                            {req.year} {req.make} {req.model}
                          </h2>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold ${getStatusClass(
                              req.status
                            )}`}
                          >
                            {getSellRequestStatusLabel(req.status)}
                          </span>
                        </div>
                        <p className="font-mono text-[12px] text-light-on-surface-variant tabular-nums mt-0.5">
                          {req.category} · {req.yard} Yard · {formatKm(req.mileageKm)} · {req.fuel} ·{' '}
                          Submitted {req.createdAt.split('T')[0]}
                        </p>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <p className="font-label text-[11px] text-light-on-surface-variant">
                          Asking Price
                        </p>
                        <p className="font-mono text-[18px] font-bold text-light-primary tabular-nums">
                          {formatMoney(req.askingPriceZmw, currency, exchangeRate)}
                        </p>
                      </div>
                    </div>

                    {/* Seller Contact Strip */}
                    <div className="rounded-lg bg-light-surface border border-light-outline-variant p-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-label text-[13px] font-semibold text-light-on-surface">
                          {req.sellerName}
                        </span>
                        <div className="flex flex-wrap items-center gap-3 text-[12px]">
                          <a
                            href={`tel:${req.sellerPhone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1 font-mono text-light-primary hover:underline tabular-nums"
                          >
                            <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{req.sellerPhone}</span>
                          </a>
                          {req.sellerEmail && (
                            <a
                              href={`mailto:${req.sellerEmail}`}
                              className="inline-flex items-center gap-1 font-body text-light-on-surface-variant hover:text-light-primary"
                            >
                              <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{req.sellerEmail}</span>
                            </a>
                          )}
                        </div>
                      </div>

                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-[#25D366] text-[#0b2a14] font-label text-[12px] font-semibold hover:brightness-95 transition-all whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>WhatsApp Seller</span>
                      </a>
                    </div>

                    <p className="font-body text-[13px] leading-relaxed text-light-on-surface-variant">
                      {req.description}
                    </p>

                    {/* Internal Admin Note */}
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={noteValue}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="Add internal review note (inspection date, offer price, paperwork status)..."
                        aria-label={`Internal note for ${req.id}`}
                        className="flex-1 rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 min-h-[38px] font-body text-[12px] text-light-on-surface focus:border-light-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => onSaveNotes(req.id, noteValue)}
                        className="px-3.5 py-2 min-h-[38px] rounded-lg border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-[12px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Save Note
                      </button>
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-light-outline-variant">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={req.status}
                          onChange={(e) =>
                            onUpdateStatus(req.id, e.target.value as SellRequestStatus)
                          }
                          aria-label={`Status for sell request ${req.id}`}
                          className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 min-h-[38px] font-label text-[12px] font-semibold cursor-pointer"
                        >
                          <option value="pending">Pending Review</option>
                          <option value="contacted">Contacted</option>
                          <option value="approved">Approved</option>
                          <option value="declined">Declined</option>
                        </select>

                        {req.publishedVehicleId && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-light-tertiary-container/70 text-light-on-tertiary-container font-mono text-[11px] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Live as {req.publishedVehicleId}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!isApproved && !req.publishedVehicleId && (
                          <button
                            type="button"
                            onClick={() => onApproveAndPublish(req)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg bg-brand-emerald text-white font-label text-[12px] font-semibold hover:brightness-95 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Approve &amp; Publish</span>
                          </button>
                        )}

                        {!isDeclined && !isApproved && (
                          <button
                            type="button"
                            onClick={() => onDecline(req.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-light-outline-variant text-light-on-surface font-label text-[12px] font-semibold hover:bg-light-surface-container-low cursor-pointer whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Decline</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onDelete(req.id)}
                          aria-label={`Delete sell request ${req.id}`}
                          className="p-2 rounded-lg text-light-error hover:bg-light-error-container/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
