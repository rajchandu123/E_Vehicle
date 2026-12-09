import { BatteryCharging, Plus, TrendingDown } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RippleButton } from '../../components/RippleButton';
import { TonalCard } from '../../components/TonalCard';
import { firestoreBatteryRepo } from '../../data/firestoreRepositories';
import { BatteryHealthSnapshot } from '../../domain/types';
import { auth } from '../../lib/firebase';
import { useAppStore } from '../../store/useAppStore';

export function BatteryHealthPage() {
  const navigate = useNavigate();
  const { activeVehicle, updateVehicleSpecs, addToast } = useAppStore();

  const [snapshots, setSnapshots] = useState<BatteryHealthSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [packImgFailed, setPackImgFailed] = useState(false);

  const [month, setMonth] = useState(
    new Date().toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
  );
  const [sohPercent, setSohPercent] = useState(activeVehicle?.sohPercent ?? 98);
  const [dcFastRatio, setDcFastRatio] = useState(25);
  const [avgTempC, setAvgTempC] = useState(29);
  const [cycles, setCycles] = useState(activeVehicle?.cycleCount ?? 100);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid || !activeVehicle) {
      setLoading(false);
      return;
    }
    setLoading(true);
    firestoreBatteryRepo
      .getSnapshots(uid, activeVehicle.id)
      .then((rows) => setSnapshots(rows))
      .catch(() => {
        setSnapshots([]);
      })
      .finally(() => setLoading(false));
  }, [activeVehicle]);

  useEffect(() => {
    if (activeVehicle) {
      setSohPercent(activeVehicle.sohPercent);
      setCycles(activeVehicle.cycleCount);
    }
  }, [activeVehicle]);

  const handleAddSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = auth.currentUser?.uid;
    if (!uid || !activeVehicle) return;
    setSaving(true);
    try {
      const created = await firestoreBatteryRepo.addSnapshot(
        uid,
        activeVehicle.id,
        {
          month,
          sohPercent: Number(sohPercent),
          dcFastChargeRatio: Number(dcFastRatio),
          avgTempC: Number(avgTempC),
          cycles: Number(cycles),
        }
      );
      await updateVehicleSpecs(activeVehicle.id, {
        sohPercent: Number(sohPercent),
        cycleCount: Number(cycles),
      });
      setSnapshots((prev) => [...prev, created]);
      setShowAdd(false);
      addToast({
        title: 'Battery health snapshot saved',
        detail: `${sohPercent}% SoH · ${cycles} cycles`,
        tone: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Failed to save snapshot',
        detail: err instanceof Error ? err.message : 'Unable to save snapshot',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!activeVehicle) {
    return (
      <TonalCard className="max-w-lg space-y-3">
        <h1 className="font-display text-xl font-bold">Add an EV First</h1>
        <RippleButton variant="primary" onClick={() => navigate('/onboarding')}>
          Open Profile &amp; EV Setup
        </RippleButton>
      </TonalCard>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs text-[var(--cs-muted)]">
            {activeVehicle.make} {activeVehicle.model} · Pack Telemetry
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            High-Voltage Battery Pack &amp; SoH
          </h1>
        </div>

        <RippleButton variant="primary" size="sm" onClick={() => setShowAdd((v) => !v)}>
          <Plus className="w-4 h-4" />
          <span>{showAdd ? 'Cancel' : 'Log SoH Snapshot'}</span>
        </RippleButton>
      </div>

      {/* Pack Architecture Visual + KPI Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 relative rounded-[18px] overflow-hidden border border-[var(--cs-outline)] bg-[var(--cs-surface-2)] min-h-[200px]">
          {!packImgFailed ? (
            <img
              src="/src/assets/images/ev_skateboard_pack_1796644632968.jpg"
              alt="EV skateboard battery pack and thermal cooling array"
              referrerPolicy="no-referrer"
              onError={() => setPackImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <BatteryCharging className="w-10 h-10 text-[var(--cs-primary)]" />
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/85 via-black/40 to-transparent text-white">
            <p className="font-mono-nums text-[11px] text-white/80">
              Nominal {activeVehicle.nominalKwh} kWh · Usable {activeVehicle.usableKwh} kWh
            </p>
            <p className="font-display text-sm font-semibold">
              {activeVehicle.make} {activeVehicle.model} High-Voltage Pack
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono-nums">
          <TonalCard padding="sm" className="space-y-1 flex flex-col justify-between">
            <span className="text-xs text-[var(--cs-muted)] flex items-center gap-1.5">
              <BatteryCharging className="w-4 h-4 text-[var(--cs-primary)]" />
              State of Health
            </span>
            <p className="font-display text-3xl font-bold text-[var(--cs-primary)]">
              {activeVehicle.sohPercent}%
            </p>
            <p className="text-xs text-[var(--cs-muted)]">
              {(activeVehicle.usableKwh * (activeVehicle.sohPercent / 100)).toFixed(1)} kWh effective capacity
            </p>
          </TonalCard>

          <TonalCard padding="sm" className="space-y-1 flex flex-col justify-between">
            <span className="text-xs text-[var(--cs-muted)] flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-[var(--cs-secondary)]" />
              Full Cycles
            </span>
            <p className="font-display text-3xl font-bold">
              {activeVehicle.cycleCount}
            </p>
            <p className="text-xs text-[var(--cs-muted)]">
              Odometer: {activeVehicle.odometerKm.toLocaleString()} km
            </p>
          </TonalCard>

          <TonalCard padding="sm" className="space-y-1 flex flex-col justify-between">
            <span className="text-xs text-[var(--cs-muted)]">SoH Snapshots</span>
            <p className="font-display text-3xl font-bold">{snapshots.length}</p>
            <p className="text-xs text-[var(--cs-muted)]">
              Synced to your EV record
            </p>
          </TonalCard>
        </div>
      </div>

      {showAdd && (
        <TonalCard>
          <form
            onSubmit={handleAddSnapshot}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-[var(--cs-muted)] mb-1">
                Month Label
              </label>
              <input
                type="text"
                required
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[10px] bg-[var(--cs-surface-2)] border border-[var(--cs-outline)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--cs-muted)] mb-1">
                SoH (%)
              </label>
              <input
                type="number"
                step="0.1"
                min={40}
                max={100}
                required
                value={sohPercent}
                onChange={(e) => setSohPercent(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-[10px] bg-[var(--cs-surface-2)] border border-[var(--cs-outline)] text-sm font-mono-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--cs-muted)] mb-1">
                DC Fast-Charge (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={dcFastRatio}
                onChange={(e) => setDcFastRatio(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-[10px] bg-[var(--cs-surface-2)] border border-[var(--cs-outline)] text-sm font-mono-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--cs-muted)] mb-1">
                Avg Pack Temp (°C)
              </label>
              <input
                type="number"
                min={-10}
                max={65}
                required
                value={avgTempC}
                onChange={(e) => setAvgTempC(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-[10px] bg-[var(--cs-surface-2)] border border-[var(--cs-outline)] text-sm font-mono-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--cs-muted)] mb-1">
                Total Cycles
              </label>
              <input
                type="number"
                min={0}
                max={10000}
                required
                value={cycles}
                onChange={(e) => setCycles(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-[10px] bg-[var(--cs-surface-2)] border border-[var(--cs-outline)] text-sm font-mono-nums"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
              <RippleButton type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Health Snapshot'}
              </RippleButton>
            </div>
          </form>
        </TonalCard>
      )}

      {/* Chart */}
      <TonalCard className="space-y-4">
        <h2 className="font-display text-lg font-semibold">
          State-of-Health &amp; DC Fast-Charge History
        </h2>
        {loading ? (
          <p className="text-xs text-[var(--cs-muted)]">Loading snapshots...</p>
        ) : snapshots.length === 0 ? (
          <div className="p-6 rounded-[12px] bg-[var(--cs-surface-2)] text-sm text-[var(--cs-muted)]">
            No calibration snapshots logged yet for this vehicle. Click &quot;Log SoH Snapshot&quot; above to record your first real battery diagnostic check.
          </div>
        ) : (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={snapshots}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis dataKey="month" stroke="#8B98A8" fontSize={12} />
                <YAxis domain={[80, 100]} stroke="#8B98A8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F1318',
                    border: '1px solid rgba(255,255,255,0.14)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="sohPercent"
                  name="SoH %"
                  stroke="#22E59B"
                  fill="#22E59B"
                  fillOpacity={0.18}
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </TonalCard>
    </div>
  );
}
