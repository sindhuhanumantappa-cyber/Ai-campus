import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Image as ImageIcon,
  Layers,
  MapPin,
  Moon,
  Navigation,
  Route,
  Sun,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRANCHES, CAMPUS_BUILDINGS, getBuildingForBranch } from '../data/seedData';
import CampusNavigator3D, { type CameraPreset } from '../three/CampusNavigator3D';
import type { CampusBuildingId, UserRole } from '../types/campus';

interface CampusEntryPortalProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
  onQuickDemo: (role: UserRole, targetTab?: string) => void;
}

const CAMERA_VIEWS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'overview', label: '3D Overview' },
  { id: 'top', label: 'Top View' },
  { id: 'front', label: 'Front View' },
  { id: 'back', label: 'Back View' },
  { id: 'left', label: 'Left Side' },
  { id: 'right', label: 'Right Side' },
];

export default function CampusEntryPortal({ onOpenAuth, onQuickDemo }: CampusEntryPortalProps) {
  const { theme, toggleTheme } = useApp();
  const [selectedBuildingId, setSelectedBuildingId] = useState<CampusBuildingId>('admin_block');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [focusBuildingId, setFocusBuildingId] = useState<CampusBuildingId | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [showWayfinderPath, setShowWayfinderPath] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [exploded, setExploded] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [aerialOpen, setAerialOpen] = useState(false);

  const selectedBuilding =
    CAMPUS_BUILDINGS.find((b) => b.id === selectedBuildingId) || CAMPUS_BUILDINGS[0];

  const handleSelectBuilding = (id: CampusBuildingId, zoomTo = true) => {
    setSelectedBuildingId(id);
    if (zoomTo) {
      setFocusBuildingId(id);
      setFocusTrigger((n) => n + 1);
    }
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    setPresetTrigger((n) => n + 1);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#campus-3d"
            className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            CAMPUS CREW
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#campus-3d"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              3D Navigation
            </a>
            <a
              href="#landmarks"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Campus Buildings
            </a>
            <button
              type="button"
              onClick={() => onQuickDemo('admin')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admin Console
            </button>
            <button
              type="button"
              onClick={() => onQuickDemo('lecturer')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lecturer Portal
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="btn-primary text-xs sm:text-sm"
            >
              Student Register <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Primary First-Time 3D College Campus Navigation Stage */}
        <section id="campus-3d" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
            <div className="max-w-2xl">
              <div className="text-xs font-mono text-blue-600 dark:text-blue-400 mb-1">
                UBDT College of Engineering, Davangere · First-Time Visitor & Student Navigation
              </div>
              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-balance">
                Interactive 3D College Campus Map
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAerialOpen(true)}
                className="btn-secondary text-xs py-2 px-3"
              >
                <ImageIcon className="h-3.5 w-3.5" /> Campus Aerial Photo
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="btn-secondary text-xs py-2 px-3"
              >
                {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                {theme === 'dark' ? 'Light' : 'Dark'}
              </button>
            </div>
          </div>

          {/* Unobstructed 3D Canvas Container with Collapsible Bottom Dock */}
          <div className="relative h-[520px] sm:h-[600px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
            <CampusNavigator3D
              selectedBuildingId={selectedBuildingId}
              onSelectBuilding={(id) => handleSelectBuilding(id, true)}
              cameraPreset={cameraPreset}
              presetTrigger={presetTrigger}
              focusBuildingId={focusBuildingId}
              focusTrigger={focusTrigger}
              exploded={exploded}
              showWayfinderPath={showWayfinderPath}
              showLabels={showLabels}
            />

            {/* Minimal Top-Left Selected Building Readout */}
            <div className="absolute top-4 left-4 z-20 max-w-xs sm:max-w-sm bg-slate-950/92 text-white border border-slate-800 rounded-xl p-3.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-blue-400">
                <span>{selectedBuilding.zone}</span>
                <span>Drag 360° · Scroll Zoom</span>
              </div>
              <div className="font-display font-bold text-sm sm:text-base mt-0.5 flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-blue-400 shrink-0" />
                {selectedBuilding.label}
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                {selectedBuilding.directionsFromGate}
              </p>
            </div>

            {/* Collapsible Bottom Control Dock (Zero Mid-Screen Occlusion, No backdrop-blur) */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 w-[94%] max-w-4xl flex flex-col items-center">
              <button
                type="button"
                onClick={() => setDockOpen((v) => !v)}
                className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-slate-950/92 text-slate-200 border border-slate-700 text-[11px] font-semibold hover:bg-slate-900 cursor-pointer"
              >
                {dockOpen ? (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" /> Hide Controls
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" /> Show Camera & Building Controls
                  </>
                )}
              </button>

              {dockOpen && (
                <div className="w-full bg-slate-950/94 text-white border border-slate-800 rounded-xl p-3 space-y-2.5 shadow-xl">
                  {/* Camera Angle Presets: Top, Front, Back, Left, Right, Overview */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-mono text-slate-400 mr-1 flex items-center gap-1">
                        <Compass className="h-3.5 w-3.5" /> Camera:
                      </span>
                      {CAMERA_VIEWS.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => handleCameraPreset(v.id)}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            cameraPreset === v.id
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowWayfinderPath((v) => !v)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                          showWayfinderPath
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        <Route className="h-3 w-3" /> Route
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowLabels((v) => !v)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                          showLabels ? 'bg-slate-700 text-white' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        <Eye className="h-3 w-3" /> Labels
                      </button>
                      <button
                        type="button"
                        onClick={() => setExploded((v) => !v)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                          exploded ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        <Layers className="h-3 w-3" /> {exploded ? 'Assemble' : 'Explode Floors'}
                      </button>
                    </div>
                  </div>

                  {/* Direct Building Zoom Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800">
                    <span className="text-[11px] font-mono text-slate-400 mr-1 flex items-center gap-1">
                      <Navigation className="h-3.5 w-3.5" /> Zoom to:
                    </span>
                    {CAMPUS_BUILDINGS.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleSelectBuilding(b.id, true)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selectedBuildingId === b.id
                            ? 'bg-white text-slate-900'
                            : 'bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-800'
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
        </section>

        {/* Campus Directory & Student Branch-Zoom Registration Strip */}
        <section
          id="landmarks"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 grid lg:grid-cols-12 gap-6 items-start"
        >
          {/* Left 8 cols: All 7 Campus Buildings Locator */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold">
                  Campus Buildings & Location Directory
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Click any building card to fly the 3D camera directly to its location and view the walking route from the Main Gate.
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              {CAMPUS_BUILDINGS.map((b) => {
                const isSelected = selectedBuildingId === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleSelectBuilding(b.id, true)}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-600'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <span>{b.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{b.zone}</span>
                    </div>
                    <div className="font-display font-bold text-base mt-1 flex items-center justify-between gap-2">
                      <span>{b.label}</span>
                      {b.branches.length > 0 && (
                        <span className="font-mono text-xs text-blue-600 dark:text-blue-400">
                          {b.branches.join(' / ')}
                        </span>
                      )}
                    </div>
                    <ul className="mt-2.5 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                      {b.floors.map((fl) => (
                        <li key={fl} className="truncate">
                          {fl}
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right 4 cols: Registration with Branch Zoom + Portal Launchers */}
          <div className="lg:col-span-4 space-y-5">
            <div className="surface-card rounded-xl p-5 space-y-4">
              <div>
                <div className="text-xs font-mono text-blue-600 dark:text-blue-400">
                  Branch-Focused Onboarding
                </div>
                <h3 className="font-display text-lg font-bold mt-1">
                  New Student Registration
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Preview a department in 3D right here or open the full registration page—the 3D campus automatically zooms onto your branch building.
                </p>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Preview Branch Zoom in 3D:
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {BRANCHES.map((branch) => {
                    const bId = getBuildingForBranch(branch);
                    const active = focusBuildingId === bId && selectedBuildingId === bId;
                    return (
                      <button
                        key={branch}
                        type="button"
                        onClick={() => handleSelectBuilding(bId, true)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-blue-500'
                        }`}
                      >
                        {branch}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="btn-primary w-full py-2.5"
              >
                <UserPlus className="h-4 w-4" /> Register & Zoom to Branch
              </button>
            </div>

            <div className="surface-card rounded-xl p-5 space-y-3">
              <h3 className="font-display text-base font-bold">
                Direct Role Portals (Campus Crew)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Launch immediately with pre-configured UBDTCE accounts for Class A/B PDF timetables, AI rescheduling, and campus operations.
              </p>
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => onQuickDemo('admin', 'timetables')}
                  className="btn-secondary w-full justify-between text-xs"
                >
                  <span>Admin Console (Upload Class A/B PDFs)</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onQuickDemo('lecturer', 'overview')}
                  className="btn-secondary w-full justify-between text-xs"
                >
                  <span>Lecturer Portal</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onQuickDemo('student', 'timetable')}
                  className="btn-secondary w-full justify-between text-xs"
                >
                  <span>Student Portal (Class A / B View)</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Aerial Campus Reference Modal */}
      {aerialOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4">
          <div className="surface-card rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="font-display font-bold text-sm">
                Campus Aerial Reference Photo
              </div>
              <button
                type="button"
                onClick={() => setAerialOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close aerial photo"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-950">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-12-13_at_10.46.05_PM_9e07f2d0.jpeg"
                alt="Aerial Campus Masterplan Reference"
                className="w-full max-h-[70vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
