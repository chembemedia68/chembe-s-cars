interface FooterProps {
  onOpenLegal: (doc: 'privacy' | 'terms') => void;
}

export function Footer({ onOpenLegal }: FooterProps) {
  return (
    <footer className="bg-light-inverse-surface text-light-inverse-on-surface border-t border-white/10 py-10 px-4 md:px-6">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-3">
            <span className="font-display text-[18px] font-bold tracking-[-0.02em] text-white">
              Chembe&#39;s Cars
            </span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span className="font-body text-[13px] text-white/70">
              Lusaka · Kitwe · Ndola
            </span>
          </div>
          <p className="font-body text-[13px] text-white/60">
            © 2026 Chembe&#39;s Cars Limited. All rights reserved. Built by Chembe Mulila.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-[13px]">
          <a
            href="tel:+260767486515"
            className="font-mono text-white/80 hover:text-light-secondary-container transition-colors tabular-nums whitespace-nowrap"
          >
            +260 767486515
          </a>
          <a
            href="mailto:sales@chembecars.zm"
            className="font-body text-white/80 hover:text-white transition-colors whitespace-nowrap"
          >
            sales@chembecars.zm
          </a>
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="font-label font-medium text-white/75 hover:text-white hover:underline cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary-container rounded"
          >
            Privacy
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="font-label font-medium text-white/75 hover:text-white hover:underline cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary-container rounded"
          >
            Terms
          </button>
        </div>
      </div>
    </footer>
  );
}
