interface FooterProps {
  onOpenLegal: (doc: 'privacy' | 'terms') => void;
}

export function Footer({ onOpenLegal }: FooterProps) {
  return (
    <footer className="bg-light-inverse-surface text-light-inverse-on-surface py-6 md:py-8 px-4 md:px-6">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 md:gap-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1 sm:gap-4">
          <span className="font-body text-[14px] leading-5">
            © 2026 Chembe&#39;sCars Limited. All rights reserved.
          </span>
          <span className="font-label text-[12px] leading-4 font-semibold text-light-secondary-container">
            Built by Chembe Mulila.
          </span>
        </div>

        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="font-label text-[12px] leading-4 font-semibold text-light-inverse-on-surface hover:underline cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary-container rounded"
          >
            Privacy
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="font-label text-[12px] leading-4 font-semibold text-light-inverse-on-surface hover:underline cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary-container rounded"
          >
            Terms
          </button>
        </div>
      </div>
    </footer>
  );
}
