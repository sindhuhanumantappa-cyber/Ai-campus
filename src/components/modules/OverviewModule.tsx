import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarClock,
  Layers,
  MapPin,
  Megaphone,
  MessageSquareWarning,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CAMPUS_BUILDINGS, getBuildingForBranch } from '../../data/seedData';

export default function OverviewModule({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const { user, db, simulationState } = useApp();
  const role = user?.role || 'student';

  const openComplaints = db.complaints.filter((c) => c.status !== 'Resolved').length;
  const pendingUnavail = db.lecturerAvailability.filter(
    (r) => r.status === 'Pending AI Review'
  ).length;
  const myClasses =
    role === 'lecturer'
      ? db.timetables.filter((t) => t.lecturerId === user?.id)
      : db.timetables.filter(
          (t) =>
            t.branch === user?.department &&
            t.semester === user?.semester &&
            (!user?.section || t.section === user.section)
        );

  const studentBuildingId = getBuildingForBranch(user?.department || 'CSE');
  const studentBuilding = CAMPUS_BUILDINGS.find((b) => b.id === studentBuildingId);

  const cards =
    role === 'admin'
      ? [
          {
            label: 'Pending AI Reschedules',
            value: pendingUnavail,
            icon: CalendarClock,
            tab: 'ai-reschedule',
          },
          {
            label: 'Class A & B Timetable Slots',
            value: db.timetables.length,
            icon: Calendar,
            tab: 'timetables',
          },
          {
            label: 'Open Student Complaints',
            value: openComplaints,
            icon: MessageSquareWarning,
            tab: 'complaints',
          },
          {
            label: 'Total Campus Accounts',
            value: db.users.length,
            icon: Users,
            tab: 'accounts',
          },
        ]
      : role === 'lecturer'
      ? [
          {
            label: 'My Assigned Classes',
            value: myClasses.length,
            icon: Calendar,
            tab: 'my-timetable',
          },
          {
            label: 'Departments Taught',
            value: (user?.departments || [user?.department || 'CSE']).length,
            icon: Users,
            tab: 'my-timetable',
          },
          {
            label: 'Absence Requests',
            value: db.lecturerAvailability.filter((r) => r.lecturerId === user?.id).length,
            icon: CalendarClock,
            tab: 'unavailability',
          },
          {
            label: 'Campus Nodes Operational',
            value: `${simulationState.summary.operational}/${simulationState.summary.totalResources}`,
            icon: Zap,
            tab: 'simulation',
          },
        ]
      : [
          {
            label: `My Classes (${user?.section || 'Class A'})`,
            value: myClasses.length,
            icon: Calendar,
            tab: 'timetable',
          },
          {
            label: 'Upcoming Events',
            value: db.events.length,
            icon: Sparkles,
            tab: 'events',
          },
          {
            label: 'VTU Syllabus & Notes',
            value: db.academicResources.length,
            icon: BookOpen,
            tab: 'academics',
          },
          {
            label: 'My Complaints',
            value: db.complaints.filter((c) => c.studentId === user?.id).length,
            icon: MessageSquareWarning,
            tab: 'complaints',
          },
        ];

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="surface-card rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-blue-600 dark:text-blue-400">
            UBDT College of Engineering, Davangere
          </div>
          <h1 className="font-display text-2xl font-bold mt-1">Welcome, {user?.name}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {role === 'admin'
              ? 'Manage Class A & B PDF timetables, AI schedule adjustments, campus infrastructure, and student accounts.'
              : role === 'lecturer'
              ? `Cross-department faculty portal active for ${(
                  user?.departments || [user?.department]
                ).join(', ')}.`
              : `Student portal for ${user?.usn || 'UBDTCE'} · ${user?.department} ${
                  user?.semester || ''
                } · ${user?.section || 'Class A'}.`}
          </p>
          {role === 'student' && studentBuilding && (
            <div className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <MapPin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>
                Department Location: <strong>{studentBuilding.label}</strong> ({studentBuilding.zone})
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('digital-twin')}
            className="btn-primary text-xs"
          >
            <Layers className="h-4 w-4" />
            {role === 'student' ? `Zoom to ${user?.department} in 3D` : 'Open 3D Campus Twin'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate(role === 'admin' ? 'timetables' : 'timetable')}
            className="btn-secondary text-xs"
          >
            <Calendar className="h-4 w-4" /> Class A & B Timetables
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => onNavigate(c.tab)}
            className="surface-card rounded-xl p-5 text-left hover:border-blue-500 transition-colors group cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <c.icon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
            </div>
            <div className="font-display text-2xl font-bold mt-3 tabular-nums">{c.value}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{c.label}</div>
          </button>
        ))}
      </div>

      {/* Notices & Upcoming Events */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="surface-card rounded-xl p-5 space-y-3">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Latest Campus Notices
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {db.notices.slice(0, 4).map((n) => (
              <div key={n.id} className="py-3 first:pt-1 last:pb-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">{n.title}</span>
                  <span
                    className={`text-xs font-semibold ${
                      n.priority === 'High'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {n.priority}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{n.content}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" /> Upcoming Events & Hackathons
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {db.events.slice(0, 3).map((e) => (
              <div key={e.id} className="py-3 first:pt-1 last:pb-1">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {e.category} · {e.date} · {e.venue}
                </div>
                <div className="font-semibold text-sm mt-0.5">{e.title}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
