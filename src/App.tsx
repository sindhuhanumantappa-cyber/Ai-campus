import { useState } from 'react';
import AuthModal from './components/AuthModal';
import CampusEntryPortal from './components/CampusEntryPortal';
import DashboardLayout from './components/DashboardLayout';
import AIRescheduleModule from './components/modules/AIRescheduleModule';
import AcademicsModule from './components/modules/AcademicsModule';
import AccountsNoticesModule from './components/modules/AccountsNoticesModule';
import ComplaintsModule from './components/modules/ComplaintsModule';
import DigitalTwinModule from './components/modules/DigitalTwinModule';
import EventsModule from './components/modules/EventsModule';
import ExamsModule from './components/modules/ExamsModule';
import {
  AvailableRoomsModule,
  StudentFreePeriodsModule,
} from './components/modules/LecturerToolsModule';
import LibraryModule from './components/modules/LibraryModule';
import OverviewModule from './components/modules/OverviewModule';
import SimulationModule from './components/modules/SimulationModule';
import TimetableModule from './components/modules/TimetableModule';
import { AppProvider, useApp } from './context/AppContext';
import type { UserRole } from './types/campus';

function AppShell() {
  const { user, loading, login } = useApp();
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [activeTab, setActiveTab] = useState('overview');

  const handleQuickDemo = async (role: UserRole, targetTab = 'overview') => {
    const emailMap: Record<UserRole, string> = {
      admin: 'admin@ubdtce.edu.in',
      lecturer: 'rajeshwari.cse@ubdtce.edu.in',
      student: 'aarav.4bd22cs001@ubdtce.edu.in',
    };
    await login(emailMap[role], 'password123');
    setActiveTab(targetTab);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
        <div className="text-center space-y-2">
          <div className="h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-mono text-slate-400">Loading CAMPUS CREW...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <CampusEntryPortal
          onOpenAuth={(mode) => setAuthModalMode(mode)}
          onQuickDemo={handleQuickDemo}
        />
        {authModalMode && (
          <AuthModal initialMode={authModalMode} onClose={() => setAuthModalMode(null)} />
        )}
      </>
    );
  }

  const renderTab = () => {
    switch (activeTab) {
      case 'overview':
        return <OverviewModule onNavigate={setActiveTab} />;
      case 'events':
        return <EventsModule />;
      case 'timetables':
      case 'timetable':
        return <TimetableModule mode="standard" />;
      case 'my-timetable':
        return <TimetableModule mode="lecturer-personal" />;
      case 'academics':
        return <AcademicsModule />;
      case 'exams':
        return <ExamsModule />;
      case 'library':
        return <LibraryModule />;
      case 'complaints':
        return <ComplaintsModule />;
      case 'accounts':
        return <AccountsNoticesModule />;
      case 'ai-reschedule':
      case 'unavailability':
        return <AIRescheduleModule />;
      case 'free-periods':
        return <StudentFreePeriodsModule />;
      case 'rooms':
        return <AvailableRoomsModule />;
      case 'digital-twin':
        return <DigitalTwinModule />;
      case 'simulation':
        return <SimulationModule />;
      default:
        return <OverviewModule onNavigate={setActiveTab} />;
    }
  };

  return (
    <DashboardLayout activeTab={activeTab} setActiveTab={setActiveTab}>
      {renderTab()}
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
