import React, { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Cpu,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DAYS, PERIODS } from '../../data/seedData';
import { generateAiRescheduleProposals } from '../../services/aiScheduler';
import type { LecturerAvailability, RescheduleProposal } from '../../types/campus';

export default function AIRescheduleModule() {
  const { db, user, upsertItem, publishNotification, addToast } = useApp();
  const isAdmin = user?.role === 'admin';
  const isLecturer = user?.role === 'lecturer';

  const [day, setDay] = useState('Monday');
  const [date, setDate] = useState('2026-12-14');
  const [selectedPeriods, setSelectedPeriods] = useState<string[]>([PERIODS[0]]);
  const [reason, setReason] = useState('');
  const [runningAiFor, setRunningAiFor] = useState<string | null>(null);

  const togglePeriod = (p: string) => {
    setSelectedPeriods((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
    );
  };

  const handleSubmitUnavailability = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || selectedPeriods.length === 0 || !reason.trim()) {
      addToast('Select at least one period and enter a reason.', 'error');
      return;
    }
    const req: LecturerAvailability = {
      id: `la_${Date.now()}`,
      lecturerId: user.id,
      lecturerName: user.name,
      day,
      periods: selectedPeriods,
      date,
      branches: user.departments || [user.department],
      reason: reason.trim(),
      status: 'Pending AI Review',
      createdAt: new Date().toISOString(),
    };
    await upsertItem('lecturerAvailability', req);
    await publishNotification({
      title: `Faculty Absence Submitted: ${user.name}`,
      message: `${user.name} is unavailable on ${day} (${selectedPeriods.join(', ')}). Ready for AI Timetable Rescheduler.`,
      targetRole: 'admin',
      type: 'reschedule',
    });
    setReason('');
    addToast('Unavailability submitted to Admin & AI Rescheduler.');
  };

  const handleRunAiRescheduler = async (req: LecturerAvailability) => {
    setRunningAiFor(req.id);
    try {
      const result = await generateAiRescheduleProposals({
        request: req,
        timetables: db.timetables,
        users: db.users,
        campusResources: db.campusResources,
      });

      if (result.proposals.length === 0) {
        addToast(result.message, 'info');
      } else {
        for (const prop of result.proposals) {
          await upsertItem('rescheduledClasses', prop);
        }
        await upsertItem('lecturerAvailability', { ...req, status: 'Processed' });
        addToast(
          `Generated ${result.proposals.length} proposal(s) via ${
            result.source === 'gemini-api' ? 'Gemini AI' : 'Constraint Solver'
          }.`
        );
      }
    } catch {
      addToast('Failed to run AI rescheduler.', 'error');
    } finally {
      setRunningAiFor(null);
    }
  };

  const handleApproveProposal = async (prop: RescheduleProposal) => {
    const slot = db.timetables.find((t) => t.id === prop.originalSlotId);
    if (slot) {
      await upsertItem('timetables', {
        ...slot,
        day: prop.newDay,
        period: prop.newPeriod,
        lecturerId: prop.newLecturerId,
        lecturerName: prop.newLecturerName,
        roomId: prop.newRoomId,
        roomName: prop.newRoomName,
        status: 'rescheduled',
        rescheduleNote: `${prop.strategy === 'substitute_lecturer' ? 'Substitute' : 'Moved'}: ${prop.reasoning}`,
      });
    }
    await upsertItem('rescheduledClasses', { ...prop, approvalStatus: 'Approved' });
    await publishNotification({
      title: `Class Rescheduled (${prop.originalSlot.branch} ${prop.originalSlot.section})`,
      message: `${prop.originalSlot.subject} updated to ${prop.newDay} ${prop.newPeriod} with ${prop.newLecturerName} in ${prop.newRoomName}.`,
      targetRole: 'all',
      type: 'timetable',
    });
    addToast('Rescheduled slot approved and applied to live timetable.');
  };

  const handleRejectProposal = async (prop: RescheduleProposal) => {
    await upsertItem('rescheduledClasses', { ...prop, approvalStatus: 'Rejected' });
    addToast('Proposal rejected.', 'info');
  };

  const visibleRequests = isAdmin
    ? db.lecturerAvailability
    : db.lecturerAvailability.filter((r) => r.lecturerId === user?.id);

  return (
    <div className="space-y-6">
      {isLecturer && (
        <form onSubmit={handleSubmitUnavailability} className="surface-card rounded-xl p-5 space-y-4">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            Submit Unavailability for AI Rescheduling
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <select value={day} onChange={(e) => setDay(e.target.value)} className="input-field">
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
              Unavailable Periods:
            </div>
            <div className="flex flex-wrap gap-2">
              {PERIODS.map((p) => {
                const active = selectedPeriods.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => togglePeriod(p)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason (e.g. VTU BOS Meeting / Conference)"
            className="input-field"
          />
          <button type="submit" className="btn-primary text-xs">
            <Send className="h-3.5 w-3.5" /> Submit Unavailability
          </button>
        </form>
      )}

      {/* Requests List */}
      <div className="surface-card rounded-xl p-5 space-y-4">
        <h3 className="font-display font-bold text-base">
          Faculty Unavailability Requests ({visibleRequests.length})
        </h3>
        <div className="space-y-3">
          {visibleRequests.map((req) => (
            <div
              key={req.id}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span>{req.lecturerName}</span>
                  <span className="text-xs font-mono text-blue-600 dark:text-blue-400">
                    {req.status}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  {req.day} ({req.date}) · Periods: {req.periods.join(', ')}
                </div>
                <div className="text-xs text-slate-500">{req.reason}</div>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  disabled={runningAiFor === req.id}
                  onClick={() => handleRunAiRescheduler(req)}
                  className="btn-primary text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {runningAiFor === req.id ? 'Analyzing...' : 'Generate AI Reschedule'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Generated Proposals */}
      {db.rescheduledClasses.length > 0 && (
        <div className="surface-card rounded-xl p-5 space-y-4">
          <h3 className="font-display font-bold text-base flex items-center gap-2">
            <Cpu className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            AI Conflict-Free Proposals ({db.rescheduledClasses.length})
          </h3>
          <div className="space-y-3">
            {db.rescheduledClasses.map((prop) => (
              <div
                key={prop.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-sm">
                    {prop.originalSlot.subject} ({prop.originalSlot.branch}{' '}
                    {prop.originalSlot.semester} · {prop.originalSlot.section})
                  </div>
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {prop.approvalStatus}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  New Slot: <strong>{prop.newDay} {prop.newPeriod}</strong> · Faculty:{' '}
                  <strong>{prop.newLecturerName}</strong> · Room: <strong>{prop.newRoomName}</strong>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{prop.reasoning}</p>
                {isAdmin && prop.approvalStatus === 'Pending Approval' && (
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handleApproveProposal(prop)}
                      className="btn-primary py-1.5 px-3 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Apply
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectProposal(prop)}
                      className="btn-secondary py-1.5 px-3 text-xs"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
