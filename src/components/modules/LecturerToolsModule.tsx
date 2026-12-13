import React, { useState } from 'react';
import { AlertTriangle, Building2, CheckCircle2, Clock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BRANCHES, DAYS, PERIODS, SECTIONS, SEMESTERS } from '../../data/seedData';
import { getStudentFreePeriods, isRoomFree } from '../../services/aiScheduler';
import type { ClassSection } from '../../types/campus';

export function StudentFreePeriodsModule() {
  const { db } = useApp();
  const [branch, setBranch] = useState('CSE');
  const [semester, setSemester] = useState('Sem 5');
  const [section, setSection] = useState<ClassSection>('Class A');
  const [dayFilter, setDayFilter] = useState('ALL');

  const freeSlots = getStudentFreePeriods(db.timetables, branch, semester, section).filter(
    (s) => dayFilter === 'ALL' || s.day === dayFilter
  );

  return (
    <div className="space-y-5">
      <div className="surface-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-base">Check Student Batch Free Periods</h2>
          <p className="text-xs text-slate-500">
            Find open periods across Class A or Class B for mentoring, extra classes, or rescheduling.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            className="input-field w-28"
          >
            {BRANCHES.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="input-field w-28"
          >
            {SEMESTERS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={section}
            onChange={(e) => setSection(e.target.value as ClassSection)}
            className="input-field w-28"
          >
            {SECTIONS.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>
          <select
            value={dayFilter}
            onChange={(e) => setDayFilter(e.target.value)}
            className="input-field w-32"
          >
            <option value="ALL">All Days</option>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {freeSlots.map((slot, idx) => (
          <div
            key={idx}
            className="surface-card rounded-xl p-4 flex items-center justify-between"
          >
            <div>
              <div className="font-semibold text-sm">{slot.day}</div>
              <div className="text-xs text-slate-500 font-mono tabular-nums flex items-center gap-1 mt-0.5">
                <Clock className="h-3.5 w-3.5 text-emerald-500" /> {slot.period}
              </div>
            </div>
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Free
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AvailableRoomsModule() {
  const { db, simulationState } = useApp();
  const [day, setDay] = useState('Monday');
  const [period, setPeriod] = useState<string>(PERIODS[0]);

  const rooms = simulationState.resources.filter(
    (r) => r.type === 'classroom' || r.type === 'lab' || r.type === 'auditorium'
  );

  return (
    <div className="space-y-5">
      <div className="surface-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-base">
            Available Classrooms, Labs & Auditorium
          </h2>
          <p className="text-xs text-slate-500">
            Checks both live timetable occupancy and 3D Digital Twin infrastructure status.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="input-field w-36"
          >
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="input-field w-44"
          >
            {PERIODS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {rooms.map((room) => {
          const freeInTimetable = isRoomFree(db.timetables, room.id, day, period);
          const infraOk = room.simStatus !== 'Offline';
          const available = freeInTimetable && infraOk;

          return (
            <div key={room.id} className="surface-card rounded-xl p-5 space-y-3">
              <div className="flex items-start gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm">{room.name}</h3>
                  <p className="text-xs text-slate-500 capitalize tabular-nums">
                    {room.type} · {room.capacity} {room.unit}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-slate-200 dark:border-slate-800 text-xs">
                <span className="text-slate-500">Infra: {room.simStatus}</span>
                {available ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Available
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {!infraOk ? 'Infra Offline' : 'Occupied'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
