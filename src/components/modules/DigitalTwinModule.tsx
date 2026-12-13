import React, { useMemo, useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  Layers,
  MapPin,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BRANCHES, CAMPUS_BUILDINGS, getBuildingForBranch } from '../../data/seedData';
import CampusNavigator3D, { type CameraPreset } from '../../three/CampusNavigator3D';
import type { CampusBuildingId, ResourceSimStatus } from '../../types/campus';

const CAMERA_VIEWS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'overview', label: '3D Overview' },
  { id: 'top', label: 'Top View' },
  { id: 'front', label: 'Front' },
  { id: 'back', label: 'Back' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
];

export default function DigitalTwinModule() {
  const { user, auditoriumCapacity, setAuditoriumCapacity, simulationState } = useApp();

  const initialBuilding: CampusBuildingId =
    user?.role === 'student' && user.department
      ? getBuildingForBranch(user.department)
      : 'cse_block';

  const [selectedBuildingId, setSelectedBuildingId] = useState<CampusBuildingId>(initialBuilding);
  const [focusBuildingId, setFocusBuildingId] = useState<CampusBuildingId | null>(initialBuilding);
  const [focusTrigger, setFocusTrigger] = useState(1);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [exploded, setExploded] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);

  const resourceStatusMap = useMemo(() => {
    const priority: Record<ResourceSimStatus, number> = {
      Offline: 4,
      Degraded: 3,
      'Backup Power': 2,
      Operational: 1,
    };
    const map: Record<string, ResourceSimStatus> = {};
    for (const r of simulationState.resources) {
      const cur = map[r.buildingId];
      const st = r.simStatus || 'Operational';
      if (!cur || priority[st] > priority[cur]) {
        map[r.buildingId] = st;
      }
    }
    return map;
  }, [simulationState.resources]);

  const selectedBuilding =
    CAMPUS_BUILDINGS.find((b) => b.id === selectedBuildingId) || CAMPUS_BUILDINGS[0];
  const buildingStatus = resourceStatusMap[selectedBuilding.id] || 'Operational';

  const jumpToBuilding = (id: CampusBuildingId) => {
    setSelectedBuildingId(id);
    setFocusBuildingId(id);
    setFocusTrigger((n) => n + 1);
  };

  return (
    <div className="space-y-5">
      {/* Main 3D Viewport with Collapsible Bottom Dock */}
      <div className="relative h-[540px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
        <CampusNavigator3D
          selectedBuildingId={selectedBuildingId}
          onSelectBuilding={jumpToBuilding}
          cameraPreset={cameraPreset}
          presetTrigger={presetTrigger}
          focusBuildingId={focusBuildingId}
          focusTrigger={focusTrigger}
          exploded={exploded}
          auditoriumCapacity={auditoriumCapacity}
          resourceStatusMap={resourceStatusMap}
          showWayfinderPath={true}
          showLabels={true}
        />

        {/* Minimal Top-Left Readout */}
        <div className="absolute top-3 left-3 z-20 bg-slate-950/92 text-white border border-slate-800 rounded-xl p-3 max-w-xs">
          <div className="text-[11px] font-mono text-blue-400">
            {selectedBuilding.zone} · Status: {buildingStatus}
          </div>
          <div className="font-display font-bold text-sm mt-0.5 flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-blue-400 shrink-0" />
            {selectedBuilding.label}
          </div>
        </div>

        {/* Collapsible Bottom Control Dock */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[94%] max-w-4xl flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-slate-950/92 text-slate-200 border border-slate-700 text-[11px] font-semibold cursor-pointer"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" /> Hide Controls
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" /> Show Controls
              </>
            )}
          </button>

          {dockOpen && (
            <div className="w-full bg-slate-950/94 text-white border border-slate-800 rounded-xl p-3 space-y-2 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1 mr-1">
                    <Compass className="h-3.5 w-3.5" /> View:
                  </span>
                  {CAMERA_VIEWS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setCameraPreset(v.id);
                        setPresetTrigger((n) => n + 1);
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        cameraPreset === v.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setExploded((v) => !v)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                    exploded ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  {exploded ? 'Assemble Campus' : 'Explode Floors'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800">
                <span className="text-[11px] font-mono text-slate-400 mr-1">Branch Zoom:</span>
                {BRANCHES.map((branch) => (
                  <button
                    key={branch}
                    type="button"
                    onClick={() => jumpToBuilding(getBuildingForBranch(branch))}
                    className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 hover:border-blue-500 text-[11px] font-semibold cursor-pointer"
                  >
                    {branch}
                  </button>
                ))}
                <span className="text-slate-600 mx-1">|</span>
                {CAMPUS_BUILDINGS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => jumpToBuilding(b.id)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      selectedBuildingId === b.id
                        ? 'bg-white text-slate-900'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {b.shortLabel}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Building Inspector & Auditorium Configurator */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 surface-card rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-mono text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
              <Building2 className="h-4 w-4" /> Building Inspector · {selectedBuilding.category}
            </div>
            <span
              className={`text-xs font-semibold ${
                buildingStatus === 'Operational'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : buildingStatus === 'Backup Power'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {buildingStatus}
            </span>
          </div>
          <h3 className="font-display font-bold text-lg">{selectedBuilding.label}</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {selectedBuilding.directionsFromGate}
          </p>
          <ul className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
            {selectedBuilding.floors.map((fl) => (
              <li key={fl}>{fl}</li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5 surface-card rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-500" /> Auditorium Seating Capacity
            </h3>
            <span className="font-mono font-bold text-sm text-amber-600 dark:text-amber-400 tabular-nums">
              {auditoriumCapacity} Seats
            </span>
          </div>
          <input
            type="range"
            min={200}
            max={1200}
            step={50}
            value={auditoriumCapacity}
            onChange={(e) => setAuditoriumCapacity(Number(e.target.value))}
            className="w-full accent-amber-500"
          />
          <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
            <span>200 (Seminar)</span>
            <span>650 (Standard)</span>
            <span>1200 (Convocation)</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
            Toggle <strong>Explode Floors</strong> above to inspect tiered seating rows inside the Auditorium and individual department wings.
          </p>
        </div>
      </div>
    </div>
  );
}
