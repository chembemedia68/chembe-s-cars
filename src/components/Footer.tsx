import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface FooterProps {
  onOpenLegal: (doc: 'privacy' | 'terms') => void;
}

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'reservations',
    question: 'How do online vehicle reservations work?',
    answer:
      'Place a free 48-hour courtesy yard hold and pay after inspection, or optionally secure priority with a 10% ZMW deposit via Lenco (Card / Mobile Money) or Airtel, MTN, or Zamtel transfer.',
  },
  {
    id: 'paperwork',
    question: 'Are ZRA customs and RTSA paperwork included?',
    answer:
      'Yes. Every listed vehicle is duty-paid and cleared through ZRA customs with verified chassis documentation, plus 24-hour RTSA ownership transfer handled directly at our Lusaka desk.',
  },
  {
    id: 'inspection',
    question: 'What does the 140-point inspection cover?',
    answer:
      'Each car is checked across suspension, cooling systems, engine health, brakes, and 4WD drivetrains for Zambian highway and mine-site conditions before it goes live in our inventory.',
  },
  {
    id: 'delivery',
    question: 'Do you deliver outside Lusaka, Kitwe, and Ndola?',
    answer:
      'Yes. We arrange carrier delivery from our Lusaka, Kitwe, and Ndola yards to all 10 Zambian provinces. Use the Nationwide Delivery Estimator above to preview costs and transit times.',
  },
  {
    id: 'trade-in-sell',
    question: 'Can I trade in or sell my current car?',
    answer:
      'Yes. Use the Trade-In Estimator for an instant ZMW credit range toward your next purchase, or submit your vehicle photos through Sell Your Car for our team to review and list.',
  },
  {
    id: 'viewing',
    question: 'Can I book a test drive or video walkaround?',
    answer:
      'Schedule a yard viewing Mon–Sat (08:00–17:30) through the Contact section above, or reach us directly on WhatsApp at +260 767486515 for a live video walkaround from any yard.',
  },
];

export function Footer({ onOpenLegal }: FooterProps) {
  const [openId, setOpenId] = useState<string | null>(null);

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <footer className="bg-light-inverse-surface text-light-inverse-on-surface border-t border-white/10 pt-12 pb-10 px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        {/* FAQ Accordion */}
        <div id="faq" className="pb-10 mb-8 border-b border-white/10">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-6">
            <h2 className="font-display text-[20px] sm:text-[22px] font-bold tracking-[-0.015em] text-white">
              Frequently Asked Questions
            </h2>
            <p className="font-body text-[13px] text-white/65">
              Quick answers on holds, inspections, paperwork, and nationwide delivery.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10">
            {[FAQ_ITEMS.slice(0, 3), FAQ_ITEMS.slice(3)].map((column, colIdx) => (
              <div key={colIdx} className="flex flex-col">
                {column.map((item) => {
                  const isOpen = openId === item.id;
                  const panelId = `faq-panel-${item.id}`;
                  const triggerId = `faq-trigger-${item.id}`;

                  return (
                    <div key={item.id} className="border-t border-white/10">
                      <button
                        id={triggerId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleItem(item.id)}
                        className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary-container rounded"
                      >
                        <span className="font-label text-[14px] font-semibold text-white/90 group-hover:text-light-secondary-container transition-colors">
                          {item.question}
                        </span>
                        <ChevronDown
                          aria-hidden="true"
                          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                            isOpen
                              ? 'rotate-180 text-light-secondary-container'
                              : 'text-white/55 group-hover:text-light-secondary-container'
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div
                          id={panelId}
                          role="region"
                          aria-labelledby={triggerId}
                          className="pb-4 pr-6 font-body text-[13.5px] leading-relaxed text-white/75"
                        >
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Brand & Contact Row */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-3">
              <a
                href="#top"
                className="inline-flex items-center rounded-lg bg-white px-2.5 py-1.5 shrink-0 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary-container"
              >
                <img
                  src="/assets/aistudio/c9c73a36-96dc-4a14-80dc-987914c85b42_4fb4c84c.png"
                  alt="Chembe's Cars"
                  className="h-12 sm:h-14 w-auto object-contain shrink-0"
                />
              </a>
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
      </div>
    </footer>
  );
}
