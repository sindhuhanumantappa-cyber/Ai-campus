import React, { useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fetchAiRecoveryPlan, type RecoveryRecommendation } from '../../services/simulationEngine';

export default function SimulationModule() {
  const {
    db,
    simFaults,
    setSimFaults,
    upsActive,
    setUpsActive,
    facultySimCount,
    setFacultySimCount,
    simulationState,
    upsertItem,
    addToast,
  } = useApp();

  const [aiPlan, setAiPlan] = useState<RecoveryRecommendation[] | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  const toggleFault = (id: string) => {
    setAiPlan(null);
    setSimFaults((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const resetAll = () => {
    setSimFaults([]);
    setUpsActive(true);
    setFacultySimCount(0);
    setAiPlan(null);
  };

  const handleGenerateAiRecovery = async () => {
    setLoadingAi(true);
    try {
      const impacted = simulationState.resources
        .filter((r) => r.simStatus !== 'Operational')
        .map((r) => ({ id: r.id, name: r.name, simStatus: r.simStatus }));
      const resp = await fetchAiRecoveryPlan(simFaults, impacted);
      if (resp?.recommendations) {
        setAiPlan(resp.recommendations);
        addToast('AI recovery plan generated.');
      } else {
        setAiPlan(simulationState.recommendations);
        addToast('Recovery plan updated via deterministic engine.', 'info');
      }
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSaveSimulation = async () => {
    await upsertItem('simulations', {
      name: `Scenario ${new Date().toLocaleTimeString()}`,
      faultedIds: simFaults,
      upsActive,
      facultyUnavailableCount: facultySimCount,
      summary: simulationState.summary,
      createdAt: new Date().toISOString(),
    });
    addToast('Simulation snapshot saved.');
  };

  const { resources, summary, affectedClasses, recommendations } = simulationState;
  const activeRecommendations = aiPlan || recommendations;

  return (
    <div className="space-y-6">
      <div className="surface-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <Zap className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Cascading Infrastructure & Academic Failure Simulator
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Simulate substation, UPS, lab, or faculty disruptions and inspect live cascading impact on Class A & B rooms.
            </p>
          </div>
          <button type="button" onClick={resetAll} className="btn-secondary text-xs">
            <RotateCcw className="h-3.5 w-3.5" /> Reset All Faults
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => toggleFault('res_grid')}
            className={`p-3.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
              simFaults.includes('res_grid')
                ? 'bg-rose-500/10 border-rose-500 text-rose-600 dark:text-rose-400 font-semibold'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
            }`}
          >
            <div>BESCOM 11kV Grid Substation</div>
            <div className="text-[11px] opacity-80 mt-0.5">
              {simFaults.includes('res_grid') ? 'FAULT ACTIVE' : 'Click to trigger outage'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setUpsActive((v) => !v)}
            className={`p-3.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
              !upsActive
                ? 'bg-rose-500/10 border-rose-500 text-rose-600 dark:text-rose-400 font-semibold'
                : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400 font-semibold'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <BatteryCharging className="h-3.5 w-3.5" /> 250kVA Gen & UPS Bank
            </div>
            <div className="text-[11px] opacity-80 mt-0.5">
              {upsActive ? 'Auto-Standby Ready' : 'UPS Offline / Failed'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => toggleFault('room_lab_cs1')}
            className={`p-3.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
              simFaults.includes('room_lab_cs1')
                ? 'bg-rose-500/10 border-rose-500 text-rose-600 dark:text-rose-400 font-semibold'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
            }`}
          >
            <div>CS Microprocessor & AI Lab</div>
            <div className="text-[11px] opacity-80 mt-0.5">
              {simFaults.includes('room_lab_cs1') ? 'DISRUPTED' : 'Click to disrupt lab'}
            </div>
          </button>

          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex justify-between font-semibold mb-1.5 tabular-nums">
              <span>Faculty Unavailable</span>
              <span>{facultySimCount}</span>
            </div>
            <input
              type="range"
              min={0}
              max={4}
              value={facultySimCount}
              onChange={(e) => setFacultySimCount(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Operational Nodes', value: `${summary.operational} / ${summary.totalResources}` },
          { label: 'On UPS / Gen Backup', value: summary.backupPower },
          { label: 'Degraded / Offline', value: summary.degraded + summary.offline },
          { label: 'Impacted Classes', value: summary.affectedClassesCount },
          { label: 'Campus Capacity Loss', value: `${summary.capacityLossPct}%` },
        ].map((kpi) => (
          <div key={kpi.label} className="surface-card rounded-xl p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className="font-display text-2xl font-bold mt-1 tabular-nums">{kpi.value}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 surface-card rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base">
              Resource Dependency & Operational Status
            </h3>
            <button type="button" onClick={handleSaveSimulation} className="btn-secondary text-xs">
              <Save className="h-3.5 w-3.5" /> Save Snapshot
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {resources.map((res) => (
              <div
                key={res.id}
                onClick={() => toggleFault(res.id)}
                className="py-3 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-950/50 px-2 rounded-lg"
              >
                <div>
                  <div className="font-semibold text-sm flex items-center gap-2">
                    {res.simStatus === 'Operational' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                    ) : res.simStatus === 'Backup Power' ? (
                      <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-500 shrink-0" />
                    )}
                    {res.name}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {res.impactReason} · Depends on:{' '}
                    {res.dependsOn?.length ? res.dependsOn.join(', ') : 'None (Root)'}
                  </p>
                </div>
                <span className="text-xs font-semibold">{res.simStatus}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="surface-card rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Recovery Plan
              </h3>
              <button
                type="button"
                onClick={handleGenerateAiRecovery}
                disabled={loadingAi}
                className="btn-primary text-xs py-1.5 px-3"
              >
                <Sparkles className="h-3.5 w-3.5" /> {loadingAi ? 'Analyzing...' : 'AI Plan'}
              </button>
            </div>
            <div className="space-y-3">
              {activeRecommendations.map((rec, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                      {rec.priority} · {rec.target}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      Est. {rec.estimatedRecoveryMins} min
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {rec.action}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {affectedClasses.length > 0 && (
            <div className="surface-card rounded-xl p-5 space-y-2.5">
              <h4 className="font-display font-bold text-sm text-rose-600 dark:text-rose-400">
                Impacted Scheduled Classes ({affectedClasses.length})
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {affectedClasses.map((cls) => (
                  <div
                    key={cls.id}
                    className="p-2.5 rounded-lg border border-rose-500/30 bg-rose-500/5 text-xs"
                  >
                    <div className="font-semibold">
                      {cls.subject} ({cls.branch} {cls.semester} · {cls.section})
                    </div>
                    <div className="text-slate-500">
                      {cls.day} {cls.period} · {cls.roomName}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {db.simulations.length > 0 && (
            <div className="surface-card rounded-xl p-4 text-xs text-slate-600 dark:text-slate-400">
              {db.simulations.length} simulation snapshot(s) persisted.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
