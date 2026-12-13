import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CalendarClock,
  CheckCheck,
  FileSpreadsheet,
  Layers,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  MessageSquareWarning,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { UserRole } from '../types/campus';

const ROLE_NAV: Record<
  UserRole,
  Array<{ id: string; label: string; icon: React.ComponentType<{ className?: string }> }>
> = {
  admin: [
    { id: 'overview', label: 'Admin Overview', icon: LayoutDashboard },
    { id: 'timetables', label: 'Class A & B PDFs', icon: Calendar },
    { id: 'ai-reschedule', label: 'AI Rescheduler', icon: CalendarClock },
    { id: 'digital-twin', label: '3D Campus & Twin', icon: Layers },
    { id: 'simulation', label: 'Failure Simulator', icon: Zap },
    { id: 'events', label: 'Events & Workshops', icon: Sparkles },
    { id: 'academics', label: 'VTU Syllabus & Notes', icon: BookOpen },
    { id: 'exams', label: 'Exam Seat Allotment', icon: FileSpreadsheet },
    { id: 'library', label: 'Library Inventory', icon: Library },
    { id: 'complaints', label: 'Student Complaints', icon: MessageSquareWarning },
    { id: 'accounts', label: 'Accounts & Notices', icon: Users },
  ],
  lecturer: [
    { id: 'overview', label: 'Lecturer Dashboard', icon: LayoutDashboard },
    { id: 'my-timetable', label: 'My Timetable', icon: Calendar },
    { id: 'timetables', label: 'Class A & B PDFs', icon: FileSpreadsheet },
    { id: 'unavailability', label: 'Absence & Reschedule', icon: CalendarClock },
    { id: 'free-periods', label: 'Student Free Periods', icon: Users },
    { id: 'rooms', label: 'Classrooms & Labs', icon: Building2 },
    { id: 'events', label: 'Campus Events', icon: Sparkles },
    { id: 'digital-twin', label: '3D Campus & Twin', icon: Layers },
    { id: 'simulation', label: 'Failure Simulator', icon: Zap },
  ],
  student: [
    { id: 'overview', label: 'Student Dashboard', icon: LayoutDashboard },
    { id: 'timetable', label: 'Class A & B Timetable', icon: Calendar },
    { id: 'digital-twin', label: '3D Campus & Branch', icon: Layers },
    { id: 'events', label: 'Events & Hackathons', icon: Sparkles },
    { id: 'academics', label: 'VTU Syllabus & Notes', icon: BookOpen },
    { id: 'exams', label: 'Exam Seat Lookup', icon: FileSpreadsheet },
    { id: 'library', label: 'Central Library', icon: Library },
    { id: 'complaints', label: 'Submit Complaints', icon: MessageSquareWarning },
    { id: 'simulation', label: 'Campus Grid Status', icon: Zap },
  ],
};

interface DashboardLayoutProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  children: React.ReactNode;
}

export default function DashboardLayout({
  activeTab,
  setActiveTab,
  children,
}: DashboardLayoutProps) {
  const {
    user,
    logout,
    theme,
    toggleTheme,
    db,
    markNotificationRead,
    resetDemoData,
    toasts,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const navItems = ROLE_NAV[user?.role || 'student'] || ROLE_NAV.student;
  const relevantNotifs = db.notifications.filter(
    (n) => n.targetRole === 'all' || n.targetRole === user?.role
  );
  const unreadCount = relevantNotifs.filter((n) => !(n.readBy || []).includes(user?.id || '')).length;
  const currentTabLabel = navItems.find((n) => n.id === activeTab)?.label || 'Workspace';

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 h-16 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div>
          <div className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-white">
            CAMPUS CREW
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            UBDTCE · Davangere
          </div>
        </div>
      </div>

      <nav className="px-3 py-4 flex-1 overflow-y-auto space-y-1">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div className="text-xs">
          <div className="font-semibold text-slate-900 dark:text-white truncate">{user?.name}</div>
          <div className="text-slate-500 dark:text-slate-400 truncate">
            {user?.role?.toUpperCase()} · {user?.department}
            {user?.section ? ` · ${user.section}` : ''}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={logout}
            className="btn-secondary flex-1 py-1.5 px-3 text-xs"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
          <button
            type="button"
            onClick={resetDemoData}
            title="Reset demo database"
            className="btn-secondary py-1.5 px-2.5 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-68 bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate">
              <span>Campus Crew</span>
              <span className="mx-2" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {currentTabLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-slate-700" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label="Notifications"
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="ml-1 font-mono text-[11px] font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 surface-card rounded-xl shadow-xl p-4 z-50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm">Notifications</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {relevantNotifs.length === 0 ? (
                    <p className="text-xs text-slate-500">No notifications yet.</p>
                  ) : (
                    relevantNotifs.map((n) => {
                      const isRead = (n.readBy || []).includes(user?.id || '');
                      return (
                        <div
                          key={n.id}
                          className={`p-2.5 rounded-lg border text-xs ${
                            isRead
                              ? 'border-slate-200 dark:border-slate-800 opacity-75'
                              : 'border-blue-500/40 bg-blue-50/60 dark:bg-blue-950/30'
                          }`}
                        >
                          <div className="font-semibold">{n.title}</div>
                          <p className="text-slate-600 dark:text-slate-400 mt-0.5">{n.message}</p>
                          {!isRead && (
                            <button
                              type="button"
                              onClick={() => markNotificationRead(n.id)}
                              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 cursor-pointer"
                            >
                              <CheckCheck className="h-3 w-3" /> Mark read
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-3 rounded-xl border text-xs font-semibold shadow-lg ${
                t.type === 'error'
                  ? 'bg-rose-600 text-white border-rose-500'
                  : t.type === 'info'
                  ? 'bg-slate-900 text-white border-slate-700'
                  : 'bg-emerald-600 text-white border-emerald-500'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
