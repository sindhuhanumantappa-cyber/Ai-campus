import React, { useState } from 'react';
import { MessageSquareWarning, Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Complaint } from '../../types/campus';

export default function ComplaintsModule() {
  const { db, user, upsertItem, publishNotification, addToast } = useApp();
  const isAdmin = user?.role === 'admin';

  const [category, setCategory] = useState('Infrastructure');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [remarks, setRemarks] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !subject.trim() || !description.trim()) {
      addToast('Subject and description are required.', 'error');
      return;
    }
    await upsertItem('complaints', {
      studentId: user.id,
      studentName: user.name,
      usn: user.usn || 'UBDTCE',
      category,
      subject: subject.trim(),
      description: description.trim(),
      status: 'Open',
      adminRemark: '',
      createdAt: new Date().toISOString(),
    });
    await publishNotification({
      title: `New Complaint: ${category}`,
      message: `${user.name}: ${subject.trim()}`,
      targetRole: 'admin',
      type: 'complaint',
    });
    setSubject('');
    setDescription('');
    addToast('Complaint submitted to Campus Admin.');
  };

  const handleUpdateStatus = async (cmp: Complaint, status: Complaint['status']) => {
    await upsertItem('complaints', {
      ...cmp,
      status,
      adminRemark: remarks[cmp.id] ?? cmp.adminRemark ?? '',
    });
    addToast(`Complaint marked as ${status}.`);
  };

  const visible = isAdmin
    ? db.complaints
    : db.complaints.filter((c) => c.studentId === user?.id);

  return (
    <div className="space-y-6">
      {!isAdmin && (
        <form onSubmit={handleSubmit} className="surface-card rounded-xl p-5 space-y-4">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <MessageSquareWarning className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            Submit Campus Maintenance or Academic Complaint
          </h2>
          <div className="grid sm:grid-cols-3 gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field"
            >
              <option value="Infrastructure">Infrastructure</option>
              <option value="Timetable">Timetable / Class</option>
              <option value="Lab Equipment">Lab Equipment</option>
              <option value="Library">Central Library</option>
              <option value="Hostel / Canteen">Campus Facilities</option>
            </select>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Short summary (e.g. Projector flickering in LH-201)"
              className="input-field sm:col-span-2"
            />
          </div>
          <textarea
            rows={2}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the issue and exact room/block..."
            className="input-field"
          />
          <button type="submit" className="btn-primary text-xs">
            <Send className="h-3.5 w-3.5" /> Submit Complaint
          </button>
        </form>
      )}

      <div className="surface-card rounded-xl p-5 space-y-4">
        <h3 className="font-display font-bold text-base">
          {isAdmin ? 'All Campus Complaints' : 'My Submitted Complaints'} ({visible.length})
        </h3>
        <div className="space-y-3">
          {visible.map((cmp) => (
            <div
              key={cmp.id}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500">
                    {cmp.category} · {cmp.studentName} ({cmp.usn})
                  </div>
                  <div className="font-display font-bold text-sm mt-0.5">{cmp.subject}</div>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    cmp.status === 'Resolved'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : cmp.status === 'In Progress'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {cmp.status}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{cmp.description}</p>
              {cmp.adminRemark && (
                <div className="text-xs text-blue-600 dark:text-blue-400">
                  Admin Remark: {cmp.adminRemark}
                </div>
              )}

              {isAdmin && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <input
                    type="text"
                    value={remarks[cmp.id] ?? cmp.adminRemark ?? ''}
                    onChange={(e) =>
                      setRemarks((prev) => ({ ...prev, [cmp.id]: e.target.value }))
                    }
                    placeholder="Add resolution remark..."
                    className="input-field flex-1 min-w-[200px]"
                  />
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(cmp, 'In Progress')}
                    className="btn-secondary text-xs"
                  >
                    Mark In Progress
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(cmp, 'Resolved')}
                    className="btn-primary text-xs"
                  >
                    Resolve
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
