import {
  ArrowRight,
  BatteryCharging,
  Compass,
  IndianRupee,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RippleButton } from '../../components/RippleButton';
import { ThemeSwitcher } from '../../components/ThemeSwitcher';
import { TonalCard } from '../../components/TonalCard';
import { SEED_VEHICLES } from '../../data/seed/vehicles';
import { estimateRange } from '../../domain/range';
import { useAppStore } from '../../store/useAppStore';

type EcosystemTab = 'charging' | 'routing' | 'battery' | 'passport';

const ECOSYSTEM_MODULES: Record<
  EcosystemTab,
  {
    kicker: string;
    title: string;
    summary: string;
    specs: { label: string; value: string }[];
    ctaLabel: string;
    ctaTo: string;
  }
> = {
  charging: {
    kicker: 'Connector & Trust Matching',
    title: 'See only chargers that fit your EV plug and current battery range.',
    summary:
      'Every live highway charger is checked against your electric vehicle socket (CCS2, Type 2, CHAdeMO, GB/T), operating status, and safe driving distance. Driver check-ins adjust station trust scores over time so unreliable bays drop in rank.',
    specs: [
      { label: 'Plug Protocols', value: 'CCS2 · Type 2 · CHAdeMO · GB/T' },
      { label: 'Trust Scoring', value: 'Driver check-in history' },
      { label: 'Backup Safety', value: 'Paired Plan B station' },
    ],
    ctaLabel: 'Open Charging Map',
    ctaTo: '/app/charging',
  },
  routing: {
    kicker: 'Highway Route & Stop Planner',
    title: 'Plan Bengaluru to Mysuru and beyond with exact charge stop times.',
    summary:
      'Combines live highway road geometry and local weather with your EV consumption curve to calculate arrival battery %, recommended DC fast-charge minutes, and estimated charging cost before you leave.',
    specs: [
      { label: 'Road Routing', value: 'Live expressway geometry' },
      { label: 'Weather Adjustment', value: 'Ambient AC impact' },
      { label: 'Arrival Floor', value: 'Configurable 5%–35% reserve' },
    ],
    ctaLabel: 'Open Trip Planner',
    ctaTo: '/app/trips',
  },
  battery: {
    kicker: 'High-Voltage Pack & Range Care',
    title: 'Replace optimistic dashboard numbers with a real Min–Max range band.',
    summary:
      'Models usable kWh, cruise speed drag, climate load, and drive mode to show conservative and likely km side by side, while tracking State-of-Health snapshots and charge cycles over the life of your battery.',
    specs: [
      { label: 'Range Output', value: 'Min / Likely / Max km' },
      { label: 'Pack Health', value: 'SoH % & cycle history' },
      { label: 'Cockpit Preview', value: 'Clearly labelled Simulated' },
    ],
    ctaLabel: 'View Battery Care',
    ctaTo: '/app/health',
  },
  passport: {
    kicker: 'Verified EV Ownership Record',
    title: 'Keep charging logs, battery checks, service visits, and claims tamper-evident.',
    summary:
      'Every event logged for your electric vehicle is linked via a SHA-256 verification chain with QR export and downloadable JSON/PDF reports—protecting warranty coverage and resale confidence.',
    specs: [
      { label: 'Verification', value: 'SHA-256 linked records' },
      { label: 'Export Formats', value: 'QR Seal, JSON & Print PDF' },
      { label: 'Roadside & Claims', value: 'Workshop & FNOL tracking' },
    ],
    ctaLabel: 'Open Digital Record',
    ctaTo: '/app/passport',
  },
};

const CORRIDOR_HUBS = [
  { name: 'Bengaluru Urban', km: 'KM 0', focus: 'City & Expressway Start' },
  { name: 'Bidadi', km: 'KM 24', focus: 'Expressway Entry Chargers' },
  { name: 'Ramanagara', km: 'KM 48', focus: 'Mid-Corridor DC Fast Bays' },
  { name: 'Channapatna', km: 'KM 62', focus: 'Highway Transit Stops' },
  { name: 'Maddur', km: 'KM 82', focus: 'High-Power Highway Spine' },
  { name: 'Mandya', km: 'KM 102', focus: 'Multi-Bay Backup Hubs' },
  { name: 'Srirangapatna', km: 'KM 126', focus: 'Pre-Arrival Top-Up' },
  { name: 'Mysuru', km: 'KM 143', focus: 'Destination Network' },
];

export function LandingPage() {
  const navigate = useNavigate();
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const trigger55PercentDemo = useAppStore((s) => s.trigger55PercentDemo);

  const [selectedEvIdx, setSelectedEvIdx] = useState(0);
  const [calcSoc, setCalcSoc] = useState(55);
  const [monthlyKm, setMonthlyKm] = useState(1200);
  const [activeTab, setActiveTab] = useState<EcosystemTab>('charging');

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [portImgFailed, setPortImgFailed] = useState(false);
  const [packImgFailed, setPackImgFailed] = useState(false);

  const previewVehicle = SEED_VEHICLES[selectedEvIdx] ?? SEED_VEHICLES[0];

  const calcResult = useMemo(() => {
    const band = estimateRange(previewVehicle, {
      socPercent: calcSoc,
      avgSpeedKmh: 80,
      acOn: true,
      ambientTempC: 29,
      passengers: 2,
      cargoKg: 20,
      driveMode: 'city',
      safetyBufferPercent: 20,
    });

    const kwhNeededTo80 = Math.max(
      0,
      Number(((0.8 - Math.min(0.8, calcSoc / 100)) * previewVehicle.usableKwh).toFixed(1))
    );
    const effectiveDcKw = Math.max(22, Math.min(previewVehicle.maxDcChargeKw, 60));
    const fastChargeMins =
      kwhNeededTo80 > 0 ? Math.round((kwhNeededTo80 / effectiveDcKw) * 60) : 0;

    // EV vs Petrol monthly fuel comparison (₹8/kWh home charging vs ₹102/L @ 15 km/L)
    const monthlyEvKwh = (monthlyKm * previewVehicle.efficiencyWhPerKm) / 1000;
    const monthlyEvCost = Math.round(monthlyEvKwh * 8);
    const monthlyPetrolCost = Math.round((monthlyKm / 15) * 102);
    const monthlySavings = Math.max(0, monthlyPetrolCost - monthlyEvCost);

    return {
      band,
      kwhNeededTo80,
      fastChargeMins,
      monthlyEvCost,
      monthlySavings,
    };
  }, [previewVehicle, calcSoc, monthlyKm]);

  const handleLaunch = () => {
    trigger55PercentDemo();
    navigate(isAuthenticated ? '/app' : '/auth?mode=register');
  };

  const currentModule = ECOSYSTEM_MODULES[activeTab];

  return (
    <div className="min-h-screen bg-[var(--cs-surface)] text-[var(--cs-text)] flex flex-col">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[var(--cs-surface)]/92 backdrop-blur-md border-b border-[var(--cs-outline)]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-xl font-bold tracking-tight text-[var(--cs-text)] whitespace-nowrap shrink-0"
          >
            ChargeSense
          </Link>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--cs-muted)]"
          >
            <a
              href="#ev-calculator"
              className="hover:text-[var(--cs-text)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Range &amp; Savings
            </a>
            <a
              href="#ev-modules"
              className="hover:text-[var(--cs-text)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              EV Platform
            </a>
            <a
              href="#corridor-grid"
              className="hover:text-[var(--cs-text)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Corridor Hubs
            </a>
            <Link
              to="/about"
              className="hover:text-[var(--cs-text)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              About
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeSwitcher />
            <RippleButton
              variant="primary"
              size="sm"
              onClick={() =>
                navigate(isAuthenticated ? '/app' : '/auth?mode=login')
              }
            >
              {isAuthenticated ? 'My EV Dashboard' : 'Sign In'}
            </RippleButton>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split */}
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-14 lg:pt-16 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--cs-muted)]">
                <span>Built Exclusively for Electric Vehicle Owners</span>
                <span aria-hidden="true">·</span>
                <span>Bengaluru – Mysuru Highway</span>
              </div>

              <h1
                className="font-display font-bold tracking-tight text-[var(--cs-text)] leading-[1.06]"
                style={{
                  fontSize: 'clamp(2.35rem, 4vw, 3.6rem)',
                  textWrap: 'balance',
                }}
              >
                Every charge, route, and battery mile in one EV platform.
              </h1>

              <p className="text-base sm:text-lg text-[var(--cs-muted)] max-w-xl leading-relaxed">
                Designed from the ground up for Indian electric vehicle drivers.
                Filter live public chargers by your exact plug type, calculate
                honest drivable range before every trip, and protect your
                battery ownership record.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <RippleButton variant="primary" size="lg" onClick={handleLaunch}>
                  <span>
                    {isAuthenticated
                      ? 'Open My EV Dashboard'
                      : 'Create EV Driver Account'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </RippleButton>

                <a
                  href="#ev-calculator"
                  className="text-sm font-medium text-[var(--cs-muted)] hover:text-[var(--cs-text)] underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  Check Range &amp; Fuel Savings
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[290px] lg:min-h-[390px] rounded-[18px] overflow-hidden border border-[var(--cs-outline)] bg-[var(--cs-surface-2)]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/ev_cockpit_hero_1796644632801.jpg"
                    alt="Electric SUV fast-charging beneath an architectural solar canopy on an Indian highway at dusk"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[var(--cs-surface-2)] to-[var(--cs-surface-3)]">
                    <Zap className="w-10 h-10 text-[var(--cs-primary)] mb-3" />
                    <p className="font-display text-lg font-semibold">
                      Bengaluru – Mysuru Electric Corridor
                    </p>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/85 via-black/45 to-transparent text-white">
                  <p className="font-mono-nums text-xs text-white/80">
                    CCS2 · Type 2 · CHAdeMO · GB/T · 143 km Express Grid
                  </p>
                  <p className="font-display text-base font-semibold mt-1">
                    Zero petrol noise — tailored strictly for battery-electric vehicles
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Quantitative Proof Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-10">
            {[
              {
                label: 'Highway Corridor',
                value: '143 km',
                sub: 'Bengaluru to Mysuru',
              },
              {
                label: 'Supported Plugs',
                value: '4 Standards',
                sub: 'CCS2, Type 2, CHAdeMO, GB/T',
              },
              {
                label: 'Live Data Feeds',
                value: 'Chargers + Weather',
                sub: 'Real corridor routing & temp',
              },
              {
                label: 'Safety Reserve',
                value: '20% Default',
                sub: 'Adjustable SoC buffer',
              },
            ].map((stat) => (
              <TonalCard key={stat.label} padding="sm" tone="surface-1">
                <p className="text-xs text-[var(--cs-muted)]">{stat.label}</p>
                <p className="font-display font-mono-nums text-2xl font-bold mt-1 text-[var(--cs-text)]">
                  {stat.value}
                </p>
                <p className="text-xs text-[var(--cs-muted)] mt-0.5">
                  {stat.sub}
                </p>
              </TonalCard>
            ))}
          </div>
        </section>

        {/* Interactive EV-Only Range & Savings Calculator */}
        <section
          id="ev-calculator"
          className="max-w-7xl mx-auto px-6 py-14 border-t border-[var(--cs-outline)] space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="text-xs font-medium text-[var(--cs-primary)]">
                Interactive EV Range &amp; Running-Cost Estimator
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
                See how far your EV goes right now — and how much you save.
              </h2>
            </div>
            <RippleButton
              variant="tonal"
              size="sm"
              onClick={() =>
                navigate(
                  isAuthenticated ? '/app/charging' : '/auth?mode=register'
                )
              }
            >
              <span>Find Compatible Chargers</span>
              <ArrowRight className="w-4 h-4" />
            </RippleButton>
          </div>

          <TonalCard tone="surface-1" padding="lg" className="space-y-6">
            {/* EV Selector */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-[var(--cs-muted)] block">
                Select Electric Vehicle Model
              </span>
              <div className="flex flex-wrap gap-2">
                {SEED_VEHICLES.map((ev, idx) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedEvIdx(idx)}
                    className={`min-h-[38px] px-3.5 rounded-[10px] text-xs font-medium border cursor-pointer transition-colors ${
                      selectedEvIdx === idx
                        ? 'bg-[var(--cs-primary)] text-[var(--cs-primary-ink)] border-[var(--cs-primary)] font-semibold'
                        : 'bg-[var(--cs-surface-2)] text-[var(--cs-text)] border-[var(--cs-outline)] hover:border-[var(--cs-outline-strong)]'
                    }`}
                  >
                    {ev.make} {ev.model} ({ev.usableKwh} kWh)
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-2 border-t border-[var(--cs-outline)]">
              {/* Sliders */}
              <div className="lg:col-span-5 space-y-5">
                <div>
                  <div className="flex justify-between text-xs mb-1.5 font-mono-nums">
                    <label htmlFor="landing-soc" className="text-[var(--cs-muted)]">
                      Current Battery Charge
                    </label>
                    <span className="font-semibold text-[var(--cs-primary)]">
                      {calcSoc}% ({calcResult.band.usableEnergyKwh} kWh)
                    </span>
                  </div>
                  <input
                    id="landing-soc"
                    type="range"
                    min={10}
                    max={100}
                    value={calcSoc}
                    onChange={(e) => setCalcSoc(Number(e.target.value))}
                    className="w-full accent-[var(--cs-primary)] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5 font-mono-nums">
                    <label
                      htmlFor="landing-monthly-km"
                      className="text-[var(--cs-muted)]"
                    >
                      Monthly Driving Distance
                    </label>
                    <span className="font-semibold text-[var(--cs-text)]">
                      {monthlyKm.toLocaleString()} km / month
                    </span>
                  </div>
                  <input
                    id="landing-monthly-km"
                    type="range"
                    min={300}
                    max={3000}
                    step={100}
                    value={monthlyKm}
                    onChange={(e) => setMonthlyKm(Number(e.target.value))}
                    className="w-full accent-[var(--cs-primary)] cursor-pointer"
                  />
                </div>

                <div className="text-xs text-[var(--cs-muted)] font-mono-nums">
                  {previewVehicle.make} {previewVehicle.model} · Plugs:{' '}
                  <strong className="text-[var(--cs-text)]">
                    {previewVehicle.connectors.join(' / ')}
                  </strong>{' '}
                  · Peak DC: {previewVehicle.maxDcChargeKw} kW
                </div>
              </div>

              {/* Calculated EV Outputs */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono-nums">
                <div className="p-4 rounded-[14px] bg-[var(--cs-primary-container)] border border-[var(--cs-primary)]/30 space-y-1">
                  <span className="text-xs text-[var(--cs-primary)] block">
                    Likely Driving Range
                  </span>
                  <span className="font-display text-3xl font-bold text-[var(--cs-primary)] block">
                    {calcResult.band.likelyKm} km
                  </span>
                  <span className="text-[11px] text-[var(--cs-muted)] block">
                    Safe {calcResult.band.minKm} km – Max {calcResult.band.maxKm} km
                  </span>
                </div>

                <div className="p-4 rounded-[14px] bg-[var(--cs-surface-2)] border border-[var(--cs-outline)] space-y-1">
                  <span className="text-xs text-[var(--cs-muted)] flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-[var(--cs-primary)]" />
                    DC Charge to 80%
                  </span>
                  <span className="font-display text-3xl font-bold text-[var(--cs-text)] block">
                    {calcResult.fastChargeMins > 0
                      ? `${calcResult.fastChargeMins} min`
                      : 'Already 80%+'}
                  </span>
                  <span className="text-[11px] text-[var(--cs-muted)] block">
                    {calcResult.kwhNeededTo80 > 0
                      ? `+${calcResult.kwhNeededTo80} kWh top-up`
                      : 'Ready for highway run'}
                  </span>
                </div>

                <div className="p-4 rounded-[14px] bg-[var(--cs-surface-2)] border border-[var(--cs-outline)] space-y-1">
                  <span className="text-xs text-[var(--cs-muted)] flex items-center gap-1">
                    <IndianRupee className="w-3.5 h-3.5 text-[var(--cs-primary)]" />
                    Monthly Petrol Savings
                  </span>
                  <span className="font-display text-3xl font-bold text-[var(--cs-text)] block">
                    ₹{calcResult.monthlySavings.toLocaleString()}
                  </span>
                  <span className="text-[11px] text-[var(--cs-muted)] block">
                    Est. electricity: ₹{calcResult.monthlyEvCost.toLocaleString()}/mo
                  </span>
                </div>
              </div>
            </div>
          </TonalCard>
        </section>

        {/* EV Platform Module Switcher */}
        <section
          id="ev-modules"
          className="max-w-7xl mx-auto px-6 py-14 border-t border-[var(--cs-outline)] space-y-8"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                One workspace replacing four separate EV apps
              </h2>
              <p className="text-sm sm:text-base text-[var(--cs-muted)] mt-2">
                Charging discovery, corridor trip planning, battery care, and
                service/insurance records share one live vehicle profile.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="EV platform modules"
              className="flex flex-wrap items-center gap-1 p-1 rounded-[12px] bg-[var(--cs-surface-1)] border border-[var(--cs-outline)]"
            >
              {(
                [
                  ['charging', 'Public Charging'],
                  ['routing', 'Trip Stops'],
                  ['battery', 'Battery Care'],
                  ['passport', 'Vehicle Record'],
                ] as [EcosystemTab, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === key}
                  onClick={() => setActiveTab(key)}
                  className={`min-h-[38px] px-3.5 rounded-[9px] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    activeTab === key
                      ? 'bg-[var(--cs-primary)] text-[var(--cs-primary-ink)]'
                      : 'text-[var(--cs-muted)] hover:text-[var(--cs-text)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <TonalCard
              tone="surface-1"
              padding="lg"
              className="lg:col-span-7 flex flex-col justify-between gap-6"
            >
              <div className="space-y-3">
                <span className="text-xs font-medium text-[var(--cs-primary)]">
                  {currentModule.kicker}
                </span>
                <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                  {currentModule.title}
                </h3>
                <p className="text-sm sm:text-base text-[var(--cs-muted)] leading-relaxed">
                  {currentModule.summary}
                </p>
              </div>

              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[var(--cs-outline)] text-xs">
                  {currentModule.specs.map((sp) => (
                    <div key={sp.label}>
                      <span className="text-[var(--cs-muted)] block">
                        {sp.label}
                      </span>
                      <span className="font-semibold text-[var(--cs-text)] mt-0.5 block">
                        {sp.value}
                      </span>
                    </div>
                  ))}
                </div>

                <div>
                  <RippleButton
                    variant="tonal"
                    onClick={() =>
                      navigate(
                        isAuthenticated
                          ? currentModule.ctaTo
                          : '/auth?mode=login'
                      )
                    }
                  >
                    <span>{currentModule.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </RippleButton>
                </div>
              </div>
            </TonalCard>

            <div className="lg:col-span-5">
              <div className="relative h-full min-h-[260px] rounded-[18px] overflow-hidden border border-[var(--cs-outline)] bg-[var(--cs-surface-2)]">
                {!portImgFailed ? (
                  <img
                    src="/src/assets/images/ev_ccs_connector_1796644632506.jpg"
                    alt="CCS2 DC fast charger plugged into an electric vehicle charge port"
                    referrerPolicy="no-referrer"
                    onError={() => setPortImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                    <Zap className="w-8 h-8 text-[var(--cs-primary)] mb-2" />
                    <p className="font-display font-semibold">
                      EV Charging Standards
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Corridor Hub Discovery Grid */}
        <section
          id="corridor-grid"
          className="max-w-7xl mx-auto px-6 py-14 border-t border-[var(--cs-outline)] space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Bengaluru – Mysuru Highway Charging Hubs
              </h2>
              <p className="text-sm text-[var(--cs-muted)] mt-1">
                Browse stations across all 8 highway towns along the 143 km expressway corridor.
              </p>
            </div>
            <RippleButton
              variant="tonal"
              size="sm"
              onClick={() =>
                navigate(isAuthenticated ? '/app/charging' : '/auth?mode=login')
              }
            >
              <Compass className="w-4 h-4" />
              <span>Open Live Map</span>
            </RippleButton>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            {CORRIDOR_HUBS.map((hub) => (
              <button
                key={hub.name}
                type="button"
                onClick={() =>
                  navigate(
                    isAuthenticated ? '/app/charging' : '/auth?mode=login'
                  )
                }
                className="text-left p-4 rounded-[14px] bg-[var(--cs-surface-1)] border border-[var(--cs-outline)] hover:border-[var(--cs-primary)] transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono-nums text-[var(--cs-primary)]">
                  <span>{hub.km}</span>
                  <span>NH-275</span>
                </div>
                <p className="font-display text-base font-semibold text-[var(--cs-text)]">
                  {hub.name}
                </p>
                <p className="text-xs text-[var(--cs-muted)]">{hub.focus}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Battery Architecture & Ownership Proof */}
        <section className="max-w-7xl mx-auto px-6 py-14 border-t border-[var(--cs-outline)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 order-2 lg:order-1">
              <div className="relative h-full min-h-[260px] rounded-[18px] overflow-hidden border border-[var(--cs-outline)] bg-[var(--cs-surface-2)]">
                {!packImgFailed ? (
                  <img
                    src="/src/assets/images/ev_skateboard_pack_1796644632968.jpg"
                    alt="Electric vehicle skateboard battery pack architecture with thermal cooling plates"
                    referrerPolicy="no-referrer"
                    onError={() => setPackImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                    <BatteryCharging className="w-8 h-8 text-[var(--cs-primary)] mb-2" />
                    <p className="font-display font-semibold">
                      High-Voltage Battery Care
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 order-1 lg:order-2 flex flex-col justify-center space-y-5">
              <span className="text-xs font-medium text-[var(--cs-primary)]">
                EV Assistant &amp; Ownership Ledger
              </span>

              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Ask natural questions about range, chargers, and service — backed by your vehicle data.
              </h2>

              <p className="text-sm sm:text-base text-[var(--cs-muted)] leading-relaxed max-w-2xl">
                Ask &ldquo;Find a fast charger on the way to Mysuru under ₹18/kWh
                that my car can use.&rdquo; ChargeSense runs your exact plug
                compatibility and range math on live stations and cites every hub
                it recommends.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--cs-outline)] text-xs">
                <div>
                  <span className="text-[var(--cs-muted)] block">
                    Range Precision
                  </span>
                  <span className="font-semibold text-[var(--cs-text)] mt-0.5 block">
                    Min / Likely / Max km band
                  </span>
                </div>
                <div>
                  <span className="text-[var(--cs-muted)] block">
                    Service &amp; Roadside
                  </span>
                  <span className="font-semibold text-[var(--cs-text)] mt-0.5 block">
                    EV workshops &amp; dispatch
                  </span>
                </div>
                <div>
                  <span className="text-[var(--cs-muted)] block">
                    Three Screen Modes
                  </span>
                  <span className="font-semibold text-[var(--cs-text)] mt-0.5 block">
                    Desktop, Mobile &amp; Car View
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="max-w-7xl mx-auto px-6 py-12 border-t border-[var(--cs-outline)]">
          <TonalCard tone="surface-2" padding="lg">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="flex items-center gap-2 text-xs text-[var(--cs-muted)]">
                  <ShieldCheck className="w-4 h-4 text-[var(--cs-primary)]" />
                  <span>
                    Personal EV Garage · Google &amp; Email Sign-In · Full Ownership History
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Ready to manage your electric vehicle in one place?
                </h2>
                <p className="text-sm text-[var(--cs-muted)]">
                  Create your driver account to save your EV specs, explore
                  compatible corridor chargers, plan trip stops, and maintain your
                  verifiable battery record.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <RippleButton variant="primary" size="lg" onClick={handleLaunch}>
                  {isAuthenticated ? 'Open My EV Dashboard' : 'Register & Sign In'}
                </RippleButton>
                <RippleButton
                  variant="tonal"
                  size="lg"
                  onClick={() => navigate('/about')}
                >
                  About &amp; Limitations
                </RippleButton>
              </div>
            </div>
          </TonalCard>
        </section>
      </main>

      <footer className="border-t border-[var(--cs-outline)] py-6 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--cs-muted)]">
          <span>
            ChargeSense · Built Exclusively for Electric Vehicle Drivers
          </span>
          <div className="flex items-center gap-5">
            <Link to="/app" className="hover:text-[var(--cs-text)]">
              Dashboard
            </Link>
            <Link to="/onboarding" className="hover:text-[var(--cs-text)]">
              My EV Garage
            </Link>
            <Link to="/about" className="hover:text-[var(--cs-text)]">
              About &amp; Limitations
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
