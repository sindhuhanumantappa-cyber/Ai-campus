import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { INITIAL_SEED } from '../data/seedData';
import {
  deleteRecord,
  loadAllCollections,
  replaceCollection,
  resetDemoDatabase,
  saveRecord,
} from '../services/dataService';
import { runCascadingSimulation, type SimulationResult } from '../services/simulationEngine';
import type { CampusDatabase, CampusUser, ClassSection, UserRole } from '../types/campus';

const SESSION_KEY = 'campus_crew_session_v2';
const THEME_KEY = 'campus_crew_theme_v2';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  department: string;
  semester?: string;
  section?: ClassSection;
  usn?: string;
}

interface AppContextValue {
  db: CampusDatabase;
  user: CampusUser | null;
  loading: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  login: (email: string, password: string) => Promise<CampusUser>;
  register: (payload: RegisterPayload) => Promise<CampusUser>;
  logout: () => void;
  upsertItem: <K extends keyof CampusDatabase>(
    collectionName: K,
    record: Omit<CampusDatabase[K][number], 'id'> & { id?: string }
  ) => Promise<CampusDatabase[K][number]>;
  removeItem: (collectionName: keyof CampusDatabase, id: string) => Promise<void>;
  replaceCollection: <T>(collectionName: keyof CampusDatabase, items: T[]) => Promise<void>;
  publishNotification: (notif: {
    title: string;
    message: string;
    targetRole: 'all' | UserRole;
    type: string;
  }) => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  resetDemoData: () => Promise<void>;
  auditoriumCapacity: number;
  setAuditoriumCapacity: React.Dispatch<React.SetStateAction<number>>;
  simFaults: string[];
  setSimFaults: React.Dispatch<React.SetStateAction<string[]>>;
  upsActive: boolean;
  setUpsActive: React.Dispatch<React.SetStateAction<boolean>>;
  facultySimCount: number;
  setFacultySimCount: React.Dispatch<React.SetStateAction<number>>;
  simulationState: SimulationResult;
  toasts: ToastItem[];
  addToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<CampusDatabase>(INITIAL_SEED);
  const [user, setUser] = useState<CampusUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [auditoriumCapacity, setAuditoriumCapacity] = useState<number>(650);
  const [simFaults, setSimFaults] = useState<string[]>([]);
  const [upsActive, setUpsActive] = useState<boolean>(true);
  const [facultySimCount, setFacultySimCount] = useState<number>(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  useEffect(() => {
    let mounted = true;
    async function init() {
      const data = await loadAllCollections();
      if (!mounted) return;
      setDb(data);
      const savedSession = localStorage.getItem(SESSION_KEY);
      if (savedSession) {
        try {
          const parsed = JSON.parse(savedSession) as { email?: string };
          const found = data.users.find((u) => u.email === parsed.email);
          if (found && found.active !== false) {
            setUser(found);
          }
        } catch {
          localStorage.removeItem(SESSION_KEY);
        }
      }
      setLoading(false);
    }
    init();
    return () => {
      mounted = false;
    };
  }, []);

  const login = async (email: string, password: string): Promise<CampusUser> => {
    const cleanEmail = email.trim().toLowerCase();
    const matched = db.users.find(
      (u) => u.email.toLowerCase() === cleanEmail && u.password === password
    );
    if (!matched) {
      throw new Error('Invalid email or password.');
    }
    if (matched.active === false) {
      throw new Error('This account has been deactivated by Campus Admin.');
    }
    setUser(matched);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ id: matched.id, email: matched.email }));
    addToast(`Signed in as ${matched.name} (${matched.role.toUpperCase()})`);
    return matched;
  };

  const register = async ({
    name,
    email,
    password,
    role,
    department,
    semester,
    section,
    usn,
  }: RegisterPayload): Promise<CampusUser> => {
    const cleanEmail = email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error('An account with this email already exists.');
    }
    const newUser: CampusUser = {
      id: `usr_${Date.now()}`,
      name: name.trim(),
      email: cleanEmail,
      password,
      role,
      department,
      departments: role === 'lecturer' ? [department] : undefined,
      semester: role === 'student' ? semester || 'Sem 5' : undefined,
      section: role === 'student' ? section || 'Class A' : undefined,
      usn: role === 'student' ? (usn || '4BD22XX000').toUpperCase() : undefined,
      active: true,
    };
    const saved = await saveRecord('users', newUser);
    setDb((prev) => ({ ...prev, users: [saved, ...prev.users] }));
    setUser(saved);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ id: saved.id, email: saved.email }));
    addToast(`Registered & signed in: ${saved.name} (${saved.department})`);
    return saved;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem(SESSION_KEY);
    addToast('Signed out of Campus Crew', 'info');
  };

  const upsertItem = async <K extends keyof CampusDatabase>(
    collectionName: K,
    record: Omit<CampusDatabase[K][number], 'id'> & { id?: string }
  ): Promise<CampusDatabase[K][number]> => {
    const saved = (await saveRecord(
      collectionName,
      record as Record<string, any> & { id?: string }
    )) as unknown as CampusDatabase[K][number];
    setDb((prev) => {
      const list = (prev[collectionName] as unknown as Array<{ id: string }>) || [];
      const exists = list.some((x) => x.id === saved.id);
      return {
        ...prev,
        [collectionName]: exists
          ? list.map((x) => (x.id === saved.id ? saved : x))
          : [saved, ...list],
      };
    });
    return saved;
  };

  const removeItem = async (collectionName: keyof CampusDatabase, id: string) => {
    await deleteRecord(collectionName, id);
    setDb((prev) => ({
      ...prev,
      [collectionName]: (prev[collectionName] as unknown as Array<{ id: string }>).filter(
        (x) => x.id !== id
      ),
    }));
  };

  const replaceColl = async <T,>(collectionName: keyof CampusDatabase, items: T[]) => {
    await replaceCollection(collectionName, items);
    setDb((prev) => ({ ...prev, [collectionName]: items }));
  };

  const publishNotification = async (notif: {
    title: string;
    message: string;
    targetRole: 'all' | UserRole;
    type: string;
  }) => {
    await upsertItem('notifications', {
      ...notif,
      readBy: [],
      createdAt: new Date().toISOString(),
    });
  };

  const markNotificationRead = async (notifId: string) => {
    if (!user) return;
    const notif = db.notifications.find((n) => n.id === notifId);
    if (!notif) return;
    const readBy = Array.from(new Set([...(notif.readBy || []), user.id]));
    await upsertItem('notifications', { ...notif, readBy });
  };

  const resetDemoData = async () => {
    const fresh = await resetDemoDatabase();
    setDb(fresh);
    setSimFaults([]);
    setUpsActive(true);
    setFacultySimCount(0);
    addToast('Campus database reset to default seed data', 'info');
  };

  const simulationState = useMemo(() => {
    const dynamicResources = db.campusResources.map((r) =>
      r.id === 'res_auditorium' ? { ...r, capacity: auditoriumCapacity } : r
    );
    return runCascadingSimulation({
      campusResources: dynamicResources,
      timetables: db.timetables,
      faultedIds: simFaults,
      upsActive,
      facultyUnavailableCount: facultySimCount,
    });
  }, [db.campusResources, db.timetables, simFaults, upsActive, facultySimCount, auditoriumCapacity]);

  return (
    <AppContext.Provider
      value={{
        db,
        user,
        loading,
        theme,
        toggleTheme,
        login,
        register,
        logout,
        upsertItem,
        removeItem,
        replaceCollection: replaceColl,
        publishNotification,
        markNotificationRead,
        resetDemoData,
        auditoriumCapacity,
        setAuditoriumCapacity,
        simFaults,
        setSimFaults,
        upsActive,
        setUpsActive,
        facultySimCount,
        setFacultySimCount,
        simulationState,
        toasts,
        addToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
