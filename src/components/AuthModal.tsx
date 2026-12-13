import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Lock,
  Mail,
  MapPin,
  Shield,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BRANCHES,
  CAMPUS_BUILDINGS,
  SECTIONS,
  SEMESTERS,
  getBuildingForBranch,
} from '../data/seedData';
import CampusNavigator3D from '../three/CampusNavigator3D';
import type { CampusBuildingId, ClassSection, UserRole } from '../types/campus';

interface AuthModalProps {
  initialMode?: 'login' | 'register';
  onClose: () => void;
}

export default function AuthModal({ initialMode = 'register', onClose }: AuthModalProps) {
  const { login, register } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [department, setDepartment] = useState<string>('CSE');
  const [section, setSection] = useState<ClassSection>('Class A');
  const [semester, setSemester] = useState<string>('Sem 5');
  const [usn, setUsn] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Live 3D Branch Zoom state
  const [focusedBuildingId, setFocusedBuildingId] = useState<CampusBuildingId>(() =>
    getBuildingForBranch('CSE')
  );
  const [focusTrigger, setFocusTrigger] = useState(1);

  useEffect(() => {
    const targetId = getBuildingForBranch(department);
    setFocusedBuildingId(targetId);
    setFocusTrigger((n) => n + 1);
  }, [department]);

  const activeBuilding =
    CAMPUS_BUILDINGS.find((b) => b.id === focusedBuildingId) || CAMPUS_BUILDINGS[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({
          name,
          email,
          password,
          role,
          department,
          semester,
          section,
          usn,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword('password123');
    setError('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-6xl h-[92vh] lg:h-[680px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden grid lg:grid-cols-12 shadow-2xl">
        {/* Left: Live 3D Campus Zooming Directly to Selected Department/Branch */}
        <div className="lg:col-span-7 relative h-64 lg:h-full bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
          <CampusNavigator3D
            selectedBuildingId={focusedBuildingId}
            onSelectBuilding={(id) => {
              setFocusedBuildingId(id);
              setFocusTrigger((n) => n + 1);
            }}
            focusBuildingId={focusedBuildingId}
            focusTrigger={focusTrigger}
            showWayfinderPath={true}
            showLabels={true}
            compact={true}
          />

          {/* Top-left Return Button */}
          <div className="absolute top-3 left-3 z-20">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950/90 text-white border border-slate-700 text-xs font-semibold hover:bg-slate-900 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Campus Map
            </button>
          </div>

          {/* Bottom Department Zoom Readout */}
          <div className="absolute bottom-3 left-3 right-3 z-20 bg-slate-950/92 text-white border border-slate-800 rounded-xl p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono text-blue-400">
                  {mode === 'register'
                    ? `Branch Focus: ${department} (${section})`
                    : 'Campus 3D Preview'}
                </div>
                <div className="font-display font-bold text-sm mt-0.5 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                  {activeBuilding.label} — {activeBuilding.zone}
                </div>
              </div>
              <span className="text-[11px] text-slate-300 font-mono">
                Drag 360° or Scroll to Inspect
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              {activeBuilding.directionsFromGate}
            </p>
          </div>
        </div>

        {/* Right: Registration & Sign-In Form */}
        <div className="lg:col-span-5 p-6 sm:p-7 overflow-y-auto flex flex-col justify-between">
          <div>
            <div className="mb-4">
              <div className="text-xs font-mono text-blue-600 dark:text-blue-400">
                UBDTCE Davangere / Campus Crew
              </div>
              <h2 className="font-display text-2xl font-bold mt-1 text-slate-900 dark:text-white">
                {mode === 'login' ? 'Sign In to Portal' : 'Student & Faculty Registration'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {mode === 'register'
                  ? 'Select your branch below to automatically zoom the 3D campus to your department building.'
                  : 'Sign in with your institutional account or select a demo profile below.'}
              </p>
            </div>

            {/* Mode Toggle */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Register (Branch Zoom)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Sign In
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Karthik Shetty"
                        className="input-field pl-9"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                        Role
                      </label>
                      <div className="relative">
                        <Shield className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                        <select
                          value={role}
                          onChange={(e) => setRole(e.target.value as UserRole)}
                          className="input-field pl-9"
                        >
                          <option value="student">Student</option>
                          <option value="lecturer">Lecturer</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                        Branch / Department
                      </label>
                      <div className="relative">
                        <Building2 className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                        <select
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          className="input-field pl-9"
                        >
                          {BRANCHES.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {role === 'student' && (
                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                          USN
                        </label>
                        <input
                          type="text"
                          value={usn}
                          onChange={(e) => setUsn(e.target.value)}
                          placeholder="4BD22CS045"
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                          Semester
                        </label>
                        <select
                          value={semester}
                          onChange={(e) => setSemester(e.target.value)}
                          className="input-field"
                        >
                          {SEMESTERS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                          Section
                        </label>
                        <select
                          value={section}
                          onChange={(e) => setSection(e.target.value as ClassSection)}
                          className="input-field"
                        >
                          {SECTIONS.map((sec) => (
                            <option key={sec} value={sec}>
                              {sec}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Institutional Email
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@ubdtce.edu.in"
                    className="input-field pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="input-field pl-9"
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                {submitting
                  ? 'Submitting...'
                  : mode === 'login'
                  ? 'Sign In'
                  : `Register in ${department} (${section})`}
              </button>
            </form>
          </div>

          {/* Demo Accounts Quick Fill */}
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Quick-Fill Demo Accounts (password: password123)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('admin@ubdtce.edu.in')}
                className="text-xs py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-600/15 hover:text-blue-600 dark:hover:text-blue-400 font-semibold transition-colors cursor-pointer"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => fillDemo('rajeshwari.cse@ubdtce.edu.in')}
                className="text-xs py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-600/15 hover:text-blue-600 dark:hover:text-blue-400 font-semibold transition-colors cursor-pointer"
              >
                Lecturer
              </button>
              <button
                type="button"
                onClick={() => fillDemo('aarav.4bd22cs001@ubdtce.edu.in')}
                className="text-xs py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-600/15 hover:text-blue-600 dark:hover:text-blue-400 font-semibold transition-colors cursor-pointer"
              >
                Student A
              </button>
              <button
                type="button"
                onClick={() => fillDemo('divya.4bd22cs014@ubdtce.edu.in')}
                className="text-xs py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-600/15 hover:text-blue-600 dark:hover:text-blue-400 font-semibold transition-colors cursor-pointer"
              >
                Student B
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
