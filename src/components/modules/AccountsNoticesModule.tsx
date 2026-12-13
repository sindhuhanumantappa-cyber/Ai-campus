import React, { useState } from 'react';
import { Megaphone, Plus, Power, Trash2, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BRANCHES, SECTIONS, SEMESTERS } from '../../data/seedData';
import type { CampusUser, ClassSection, UserRole } from '../../types/campus';

export default function AccountsNoticesModule() {
  const { db, user, upsertItem, removeItem, publishNotification, addToast } = useApp();

  // Notice form
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeContent, setNoticeContent] = useState('');
  const [noticePriority, setNoticePriority] = useState<'Normal' | 'High'>('Normal');

  // Account creation form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('password123');
  const [role, setRole] = useState<UserRole>('student');
  const [department, setDepartment] = useState('CSE');
  const [semester, setSemester] = useState('Sem 5');
  const [section, setSection] = useState<ClassSection>('Class A');
  const [usn, setUsn] = useState('');

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeContent.trim()) return;
    await upsertItem('notices', {
      title: noticeTitle.trim(),
      content: noticeContent.trim(),
      priority: noticePriority,
      audience: 'ALL',
      createdAt: new Date().toISOString(),
      author: user?.name || 'Admin',
    });
    await publishNotification({
      title: noticeTitle.trim(),
      message: noticeContent.trim(),
      targetRole: 'all',
      type: 'notice',
    });
    setNoticeTitle('');
    setNoticeContent('');
    addToast('Campus notice published.');
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    if (db.users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) {
      addToast('Account with this email already exists.', 'error');
      return;
    }
    await upsertItem('users', {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role,
      department,
      departments: role === 'lecturer' ? [department] : undefined,
      semester: role === 'student' ? semester : undefined,
      section: role === 'student' ? section : undefined,
      usn: role === 'student' ? (usn.trim() || '4BD22XX000').toUpperCase() : undefined,
      active: true,
    });
    setName('');
    setEmail('');
    setUsn('');
    addToast('Campus account created.');
  };

  const toggleUserActive = async (target: CampusUser) => {
    await upsertItem('users', { ...target, active: target.active === false });
    addToast(`Account ${target.active === false ? 'activated' : 'deactivated'}.`, 'info');
  };

  return (
    <div className="space-y-6">
      {/* Publish Notice */}
      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handlePublishNotice} className="lg:col-span-5 surface-card rounded-xl p-5 space-y-3.5">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Publish Campus Notice
          </h2>
          <input
            type="text"
            required
            value={noticeTitle}
            onChange={(e) => setNoticeTitle(e.target.value)}
            placeholder="Notice Headline"
            className="input-field"
          />
          <select
            value={noticePriority}
            onChange={(e) => setNoticePriority(e.target.value as 'Normal' | 'High')}
            className="input-field"
          >
            <option value="Normal">Normal Priority</option>
            <option value="High">High Priority</option>
          </select>
          <textarea
            rows={3}
            required
            value={noticeContent}
            onChange={(e) => setNoticeContent(e.target.value)}
            placeholder="Notice details..."
            className="input-field"
          />
          <button type="submit" className="btn-primary w-full text-xs">
            <Plus className="h-3.5 w-3.5" /> Publish Notice
          </button>
        </form>

        <div className="lg:col-span-7 surface-card rounded-xl p-5 space-y-3">
          <h3 className="font-display font-bold text-base">Active Notices ({db.notices.length})</h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-72 overflow-y-auto">
            {db.notices.map((n) => (
              <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm">{n.title}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{n.content}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem('notices', n.id)}
                  className="text-rose-600 hover:text-rose-500 p-1 shrink-0 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* User Directory & Account Creation */}
      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreateAccount} className="lg:col-span-5 surface-card rounded-xl p-5 space-y-3.5">
          <h3 className="font-display font-bold text-base">Create Student / Faculty Account</h3>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full Name"
            className="input-field"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email (@ubdtce.edu.in)"
            className="input-field"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="input-field"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="input-field"
            >
              <option value="student">Student</option>
              <option value="lecturer">Lecturer</option>
              <option value="admin">Admin</option>
            </select>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="input-field"
            >
              {BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          {role === 'student' && (
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={usn}
                onChange={(e) => setUsn(e.target.value)}
                placeholder="USN"
                className="input-field"
              />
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
          )}
          <button type="submit" className="btn-primary w-full text-xs">
            Create Account
          </button>
        </form>

        <div className="lg:col-span-7 surface-card rounded-xl p-5 space-y-3">
          <h3 className="font-display font-bold text-base flex items-center gap-2">
            <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            Directory ({db.users.length} accounts)
          </h3>
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
            {db.users.map((u) => (
              <div key={u.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-semibold">{u.name}</span>
                    <span className="font-mono text-[11px] uppercase text-blue-600 dark:text-blue-400">
                      {u.role}
                    </span>
                    {u.active === false && (
                      <span className="text-[11px] font-semibold text-rose-600">Inactive</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {u.email} ·{' '}
                    {u.role === 'lecturer'
                      ? `Depts: ${(u.departments || [u.department]).join(', ')}`
                      : `${u.usn || u.department}${u.section ? ` · ${u.section}` : ''}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleUserActive(u)}
                  className="btn-secondary py-1.5 px-2.5 text-xs"
                  title="Toggle Active Status"
                >
                  <Power className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
