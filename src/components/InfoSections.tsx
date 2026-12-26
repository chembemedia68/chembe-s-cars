import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Database,
  FileCheck2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { TIME_SLOTS } from '../data/marketplaceData';
import { SHOWROOM_HANDOVER_URL } from '../data/fleetData';
import { SafeImage } from './SafeImage';
import type { InquiryRecord, TestDriveBooking, Vehicle, YardLocation } from '../types/fleet';

interface InfoSectionsProps {
  vehicles: Vehicle[];
  showTestDriveScheduler: boolean;
  prefillMessage: string;
  prefillVehicleId?: string;
  prefillYard?: Exclude<YardLocation, 'all'>;
  onClearPrefill: () => void;
  onSubmitInquiry: (data: {
    name: string;
    phone: string;
    message: string;
    vehicleId?: string;
  }) => void;
  onScheduleTestDrive: (data: {
    vehicleId?: string;
    vehicleTitle: string;
    yard: Exclude<YardLocation, 'all'>;
    date: string;
    timeSlot: string;
    name: string;
    phone: string;
    notes?: string;
  }) => void;
  latestInquiry: InquiryRecord | null;
  latestBooking: TestDriveBooking | null;
}

const VALUE_PROPS = [
  {
    title: '140-Point Zambia Road Inspection',
    description:
      'Every suspension, cooling system, and 4WD drivetrain is tested for Zambian highway and mine-site conditions before going live.',
    Icon: ShieldCheck,
    iconColor: 'text-brand-emerald',
  },
  {
    title: 'ZRA Customs & RTSA Verified Titles',
    description:
      'Full duty-paid documentation, chassis verification, and 24-hour ownership transfer handled directly at our Lusaka desk.',
    Icon: FileCheck2,
    iconColor: 'text-light-primary',
  },
  {
    title: 'Instant Trade-In & Flexible ZMW Plans',
    description:
      'Trade in your current vehicle toward an upgrade or lock in a 48-hour reservation online with transparent ZMW deposits.',
    Icon: ArrowLeftRight,
    iconColor: 'text-light-secondary',
  },
  {
    title: 'Real-Time Live Yard Database',
    description:
      'Stock status updates the second a car is reserved or sold—so you never travel to a yard for a vehicle that is already gone.',
    Icon: Database,
    iconColor: 'text-brand-emerald',
  },
];

function getTomorrowIso(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return d.toISOString().split('T')[0];
}

export function InfoSections({
  vehicles,
  showTestDriveScheduler,
  prefillMessage,
  prefillVehicleId,
  prefillYard,
  onClearPrefill,
  onSubmitInquiry,
  onScheduleTestDrive,
  latestInquiry,
  latestBooking,
}: InfoSectionsProps) {
  const [formMode, setFormMode] = useState<'inquiry' | 'test-drive'>('inquiry');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');

  // Test drive scheduling fields
  const [selectedVehicleId, setSelectedVehicleId] = useState(vehicles[0]?.id ?? '');
  const [selectedYard, setSelectedYard] = useState<Exclude<YardLocation, 'all'>>('Lusaka');
  const [preferredDate, setPreferredDate] = useState(getTomorrowIso);
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);

  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!showTestDriveScheduler && formMode === 'test-drive') {
      setFormMode('inquiry');
    }
  }, [showTestDriveScheduler, formMode]);

  useEffect(() => {
    if (prefillMessage) {
      setMessage(prefillMessage);
      setSubmittedNotice(null);
      setError(null);
      if (prefillVehicleId && showTestDriveScheduler) {
        setFormMode('test-drive');
        setSelectedVehicleId(prefillVehicleId);
      }
      if (prefillYard) {
        setSelectedYard(prefillYard);
      }
    }
  }, [prefillMessage, prefillVehicleId, prefillYard, showTestDriveScheduler]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName || !trimmedPhone) {
      setError('Please enter your name and phone number.');
      return;
    }

    if (formMode === 'test-drive') {
      const car = vehicles.find((v) => v.id === selectedVehicleId);
      onScheduleTestDrive({
        vehicleId: car?.id,
        vehicleTitle: car?.title ?? 'Any Available Vehicle',
        yard: selectedYard,
        date: preferredDate,
        timeSlot,
        name: trimmedName,
        phone: trimmedPhone,
        notes: message.trim() || undefined,
      });
      setSubmittedNotice(
        `Test drive booked for ${preferredDate} at ${timeSlot} (${selectedYard} yard).`
      );
      setName('');
      setPhone('');
      setMessage('');
      setError(null);
      onClearPrefill();
      return;
    }

    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      setError('Please enter a message or vehicle of interest.');
      return;
    }

    setError(null);
    onSubmitInquiry({
      name: trimmedName,
      phone: trimmedPhone,
      message: trimmedMessage,
      vehicleId: prefillVehicleId,
    });
    setSubmittedNotice(`Inquiry saved. Our Lusaka desk will call ${trimmedPhone} shortly.`);
    setName('');
    setPhone('');
    setMessage('');
    onClearPrefill();
  };

  return (
    <>
      {/* Why Chembe's Cars Section — Airy Editorial 4-Column Row */}
      <section
        id="why-chembes-cars"
        className="bg-light-surface-container-lowest border-y border-light-outline-variant py-12 md:py-16 scroll-mt-16"
      >
        <div className="max-w-7xl mx-auto px-4 md:px-6 flex flex-col gap-8">
          <div className="flex flex-col gap-1.5 max-w-2xl">
            <h2 className="font-headline text-[28px] leading-[1.15] md:text-[38px] tracking-[-0.02em] font-bold text-light-on-surface text-balance">
              Why Chembe&#39;s Cars
            </h2>
            <p className="font-body text-[14px] md:text-[15px] leading-relaxed text-light-on-surface-variant">
              Built for Zambian drivers who want transparent ZMW pricing, verified titles, and
              real-time availability without middleman guesswork.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pt-2">
            {VALUE_PROPS.map(({ title, description, Icon, iconColor }, index) => (
              <article
                key={title}
                className="flex flex-col gap-3 pt-5 border-t border-light-outline-variant"
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon className={`w-5 h-5 shrink-0 ${iconColor}`} aria-hidden="true" />
                  <span className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="font-headline text-[17px] leading-snug font-semibold text-light-on-surface">
                  {title}
                </h3>
                <p className="font-body text-[14px] leading-relaxed text-light-on-surface-variant text-pretty">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* About Section — Editorial Split with Delivery Lounge Photography */}
      <section
        id="about"
        className="max-w-7xl w-full mx-auto px-4 md:px-6 py-12 md:py-16 scroll-mt-16"
      >
        <div className="rounded-2xl overflow-hidden bg-light-primary text-light-on-primary grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-md">
          <div className="lg:col-span-6 p-7 md:p-10 lg:p-12 flex flex-col justify-between gap-8">
            <div className="flex flex-col gap-4">
              <p className="font-label text-[13px] font-medium text-light-secondary-container">
                Lusaka · Kitwe · Ndola
              </p>
              <h2 className="font-headline text-[28px] leading-[1.12] md:text-[38px] tracking-[-0.02em] font-bold text-white text-balance">
                About Chembe&#39;s Cars Limited
              </h2>
              <p className="font-body text-[15px] leading-[1.65] text-light-on-primary-container max-w-[54ch] text-pretty">
                Founded in Zambia by Chembe Mulila, Chembe&#39;s Cars Limited connects everyday
                drivers, families, and corporate fleets with reliable vehicles backed by real-time
                inventory transparency. Every car is priced clearly in Zambian Kwacha with verified
                paperwork ready for collection or nationwide delivery.
              </p>
              <div className="inline-flex items-center gap-2 pt-1 text-white/90">
                <BadgeCheck className="w-5 h-5 text-light-secondary-container shrink-0" aria-hidden="true" />
                <span className="font-label text-[14px] font-semibold">Zambia Registered Dealer</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-white/15">
              <div className="flex flex-col gap-0.5">
                <span className="font-mono text-[13px] font-semibold text-light-secondary-container tabular-nums">
                  Mon–Sat
                </span>
                <span className="font-body text-[12px] text-white/75">08:00–17:30</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-mono text-[13px] font-semibold text-light-secondary-container tabular-nums">
                  24/7
                </span>
                <span className="font-body text-[12px] text-white/75">Live yard holds</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-mono text-[13px] font-semibold text-light-secondary-container">
                  10 prov.
                </span>
                <span className="font-body text-[12px] text-white/75">Carrier delivery</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-full bg-light-primary-container">
            <SafeImage
              src={SHOWROOM_HANDOVER_URL}
              alt="Chembe's Cars modern sunlit handover lounge featuring a pearl-silver SUV"
              fallbackLabel="Chembe's Cars Delivery Lounge"
              className="absolute inset-0 w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Contact & Test-Drive Scheduler Section */}
      <section
        id="contact"
        className="bg-light-surface-container-lowest border-t border-light-outline-variant py-8 md:py-12 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 md:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
          <div className="lg:col-span-5 flex flex-col gap-4">
            <h2 className="font-headline text-[26px] leading-[32px] md:text-[36px] md:leading-[42px] tracking-[-0.15px] md:tracking-[-0.25px] font-bold text-light-on-surface">
              Contact Our Team
            </h2>
            <p className="font-body text-[14px] leading-5 md:text-[16px] md:leading-6 text-light-on-surface-variant text-pretty">
              Schedule a test drive at any yard, request a live video walkaround for Copperbelt
              delivery, or ask about trade-in valuations.
            </p>

            <div className="flex flex-col gap-4 pt-1">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-label text-[14px] font-semibold text-light-on-surface">
                    Lusaka Flagship Yard
                  </p>
                  <p className="font-body text-[14px] text-light-on-surface-variant">
                    Plot 4820, Great East Road, Lusaka, Zambia
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-label text-[14px] font-semibold text-light-on-surface">
                    Direct Sales &amp; WhatsApp
                  </p>
                  <a
                    href="tel:+260767486515"
                    className="font-mono text-[15px] font-semibold text-light-on-surface-variant hover:text-light-primary tabular-nums block"
                  >
                    +260 767486515
                  </a>
                  <a
                    href="https://wa.me/260767486515?text=Hello%20Chembe%27s%20Cars%2C%20I%20would%20like%20assistance%20finding%20a%20vehicle."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-[#25D366] text-[#0b2a14] font-label text-[13px] font-semibold hover:brightness-95 transition-all"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Chat on WhatsApp</span>
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-label text-[14px] font-semibold text-light-on-surface">Email</p>
                  <a
                    href="mailto:sales@chembecars.zm"
                    className="font-body text-[14px] text-light-on-surface-variant hover:text-light-primary"
                  >
                    sales@chembecars.zm
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-3">
            {/* Switch between General Inquiry and Test-Drive Scheduler */}
            {showTestDriveScheduler && (
              <div className="inline-flex self-start p-1 rounded-lg bg-light-surface-container-low border border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => {
                    setFormMode('inquiry');
                    setSubmittedNotice(null);
                    setError(null);
                  }}
                  className={`px-4 py-1.5 rounded-md font-label text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    formMode === 'inquiry'
                      ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  General Inquiry
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormMode('test-drive');
                    setSubmittedNotice(null);
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md font-label text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    formMode === 'test-drive'
                      ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <CalendarDays className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Schedule Test Drive</span>
                </button>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="rounded-xl bg-light-surface border border-light-outline-variant p-4 md:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              {formMode === 'test-drive' && (
                <>
                  <label className="sm:col-span-2 flex flex-col gap-1.5">
                    <span className="font-label text-[12px] font-semibold text-light-on-surface">
                      Vehicle to test drive
                    </span>
                    <select
                      value={selectedVehicleId}
                      onChange={(e) => {
                        setSelectedVehicleId(e.target.value);
                        const matched = vehicles.find((v) => v.id === e.target.value);
                        if (matched) setSelectedYard(matched.yard);
                      }}
                      className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
                    >
                      {vehicles.map((car) => (
                        <option key={car.id} value={car.id}>
                          {car.title} ({car.yard})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-[12px] font-semibold text-light-on-surface">
                      Preferred yard
                    </span>
                    <select
                      value={selectedYard}
                      onChange={(e) =>
                        setSelectedYard(e.target.value as Exclude<YardLocation, 'all'>)
                      }
                      className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
                    >
                      <option value="Lusaka">Lusaka Yard</option>
                      <option value="Kitwe">Kitwe Yard</option>
                      <option value="Ndola">Ndola Yard</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-[12px] font-semibold text-light-on-surface">
                      Preferred date
                    </span>
                    <input
                      type="date"
                      required
                      min={getTomorrowIso()}
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 min-h-[42px] font-mono text-[13px] text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </label>

                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <span className="font-label text-[12px] font-semibold text-light-on-surface">
                      Preferred time slot
                    </span>
                    <div className="grid grid-cols-4 gap-2">
                      {TIME_SLOTS.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          aria-pressed={timeSlot === slot}
                          onClick={() => setTimeSlot(slot)}
                          className={`py-2 rounded-lg font-mono text-[12px] font-semibold tabular-nums border transition-colors cursor-pointer ${
                            timeSlot === slot
                              ? 'bg-light-primary text-light-on-primary border-light-primary'
                              : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Full name
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Chanda Mwansa"
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Phone number (+260)
                </span>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+260 97 000 0000"
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  {formMode === 'test-drive'
                    ? 'Optional notes (video walkaround, trade-in, etc.)'
                    : 'Message or vehicle of interest'}
                </span>
                <textarea
                  rows={2}
                  required={formMode === 'inquiry'}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    formMode === 'test-drive'
                      ? 'Bring service history logbook, prefer automatic...'
                      : 'I would like to book a test drive for the 2022 Toyota Hilux GD-6 in Lusaka...'
                  }
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary resize-y"
                />
              </label>

              {error && (
                <p className="sm:col-span-2 font-label text-[12px] font-semibold text-light-error">
                  {error}
                </p>
              )}

              <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                {submittedNotice ? (
                  <div className="flex items-start gap-2 text-light-tertiary font-label text-[12px] font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      {formMode === 'test-drive' && latestBooking
                        ? `${submittedNotice} Ref: ${latestBooking.id}`
                        : latestInquiry
                        ? `Inquiry #${latestInquiry.id}: ${submittedNotice}`
                        : submittedNotice}
                    </span>
                  </div>
                ) : (
                  <span className="font-body text-[12px] text-light-on-surface-variant">
                    Typical response under 30 minutes during showroom hours.
                  </span>
                )}

                <button
                  type="submit"
                  className="sm:ml-auto inline-flex items-center justify-center px-6 py-2.5 min-h-[44px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
                >
                  {formMode === 'test-drive' ? 'Confirm Test Drive' : 'Send Inquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}
