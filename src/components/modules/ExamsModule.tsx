import React, { useState } from 'react';
import { FileSpreadsheet, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BRANCHES, SEMESTERS } from '../../data/seedData';

export default function ExamsModule() {
  const { db, user, upsertItem, removeItem, addToast } = useApp();
  const isAdmin = user?.role === 'admin';

  const [usnQuery, setUsnQuery] = useState(user?.role === 'student' ? user.usn || '' : '');
  const [usn, setUsn] = useState('');
  const [studentName, setStudentName] = useState('');
  const [branch, setBranch] = useState('CSE');
  const [semester, setSemester] = useState('Sem 5');
  const [subject, setSubject] = useState('');
  const [examDate, setExamDate] = useState('2026-12-28');
  const [session, setSession] = useState('09:30 AM - 12:30 PM');
  const [hall, setHall] = useState('CSE Block — LH-201');
  const [seatNumber, setSeatNumber] = useState('');

  const handleAddSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usn.trim() || !studentName.trim() || !seatNumber.trim()) {
      addToast('USN, student name, and seat number are required.', 'error');
      return;
    }
    await upsertItem('examSeats', {
      usn: usn.trim().toUpperCase(),
      studentName: studentName.trim(),
      branch,
      semester,
      subject: subject.trim() || 'VTU Semester Exam',
      examDate,
      session,
      hall: hall.trim(),
      seatNumber: seatNumber.trim().toUpperCase(),
    });
    setUsn('');
    setStudentName('');
    setSeatNumber('');
    addToast('Exam seat allotment added.');
  };

  const visibleSeats = db.examSeats.filter(
    (s) =>
      !usnQuery.trim() ||
      s.usn.toLowerCase().includes(usnQuery.toLowerCase()) ||
      s.studentName.toLowerCase().includes(usnQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {isAdmin && (
        <form onSubmit={handleAddSeat} className="surface-card rounded-xl p-5 space-y-4">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <Plus className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Allocate Exam Hall & Seat
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={usn}
              onChange={(e) => setUsn(e.target.value)}
              placeholder="USN (e.g. 4BD22CS001)"
              className="input-field"
            />
            <input
              type="text"
              required
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Student Name"
              className="input-field"
            />
            <select value={branch} onChange={(e) => setBranch(e.target.value)} className="input-field">
              {BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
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
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject & Code"
              className="input-field sm:col-span-2"
            />
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="input-field"
            />
            <input
              type="text"
              value={session}
              onChange={(e) => setSession(e.target.value)}
              placeholder="Session Time"
              className="input-field"
            />
            <input
              type="text"
              value={hall}
              onChange={(e) => setHall(e.target.value)}
              placeholder="Exam Hall"
              className="input-field sm:col-span-2"
            />
            <input
              type="text"
              required
              value={seatNumber}
              onChange={(e) => setSeatNumber(e.target.value)}
              placeholder="Seat No (e.g. A-14)"
              className="input-field"
            />
            <button type="submit" className="btn-primary text-xs">
              Assign Seat
            </button>
          </div>
        </form>
      )}

      <div className="surface-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display font-bold text-base flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            VTU Examination Seat Allotment
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={usnQuery}
              onChange={(e) => setUsnQuery(e.target.value)}
              placeholder="Search by USN or Name"
              className="input-field pl-9"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-2.5 font-semibold">USN</th>
                <th className="px-4 py-2.5 font-semibold">Student</th>
                <th className="px-4 py-2.5 font-semibold">Subject</th>
                <th className="px-4 py-2.5 font-semibold">Date & Session</th>
                <th className="px-4 py-2.5 font-semibold">Hall</th>
                <th className="px-4 py-2.5 font-semibold">Seat</th>
                {isAdmin && <th className="px-4 py-2.5 text-right font-semibold">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {visibleSeats.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold">{s.usn}</td>
                  <td className="px-4 py-3 text-xs">
                    {s.studentName} · {s.branch} {s.semester}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium">{s.subject}</td>
                  <td className="px-4 py-3 text-xs font-mono tabular-nums">
                    {s.examDate} · {s.session}
                  </td>
                  <td className="px-4 py-3 text-xs">{s.hall}</td>
                  <td className="px-4 py-3 font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                    {s.seatNumber}
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => removeItem('examSeats', s.id)}
                        className="text-rose-600 hover:text-rose-500 p-1 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
