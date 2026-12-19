import { X } from 'lucide-react';

interface LegalModalProps {
  doc: 'privacy' | 'terms' | null;
  onClose: () => void;
}

export function LegalModal({ doc, onClose }: LegalModalProps) {
  if (!doc) return null;

  const isPrivacy = doc === 'privacy';

  return (
    <div
      className="fixed inset-0 z-50 bg-light-scrim/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-6 shadow-xl flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-light-outline-variant pb-3">
          <h2
            id="legal-modal-title"
            className="font-headline text-[20px] font-semibold text-light-on-surface"
          >
            {isPrivacy ? 'Privacy Policy' : 'Terms of Reservation'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policy dialog"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
          >
            <X className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3 font-body text-[14px] leading-relaxed text-light-on-surface-variant">
          {isPrivacy ? (
            <>
              <p>
                Chembe&#39;s Cars Limited respects your privacy. Buyer account details, vehicle
                reservations, and test drive inquiries submitted on this site are stored locally in
                your browser session when running in offline mode.
              </p>
              <p>
                We never sell personal contact information to third parties. Information shared
                with our Lusaka, Kitwe, or Ndola desks is used strictly for vehicle inspections,
                ZRA/RTSA transfer paperwork, and trade-in valuations.
              </p>
            </>
          ) : (
            <>
              <p>
                All vehicle prices on Chembe&#39;s Cars are displayed in Zambian Kwacha (ZMW) and
                reflect duty-paid stock cleared through ZRA customs with RTSA title transfer
                support.
              </p>
              <p>
                Online reservations place a provisional 48-hour hold on the selected unit while our
                team confirms availability and schedules an in-person inspection or video
                walkaround. No payment is collected automatically online.
              </p>
            </>
          )}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 min-h-[40px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
