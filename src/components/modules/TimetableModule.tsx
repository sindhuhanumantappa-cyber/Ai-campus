import React, { useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BRANCHES, DAYS, PERIODS, SECTIONS, SEMESTERS } from '../../data/seedData';
import { uploadCampusFile } from '../../services/blobStore';
import {
  downloadTimetableBundleZip,
  generateSectionTimetablePdfDataUrl,
} from '../../services/pdfTimetable';
import type { ClassSection, TimetableVersion } from '../../types/campus';

export default function TimetableModule({ mode = 'standard' }: { mode?: 'standard' | 'lecturer-personal' }) {
  const { db, user, upsertItem, removeItem, publishNotification, addToast } = useApp();
  const isAdmin = user?.role === 'admin';
  const isLecturer = user?.role === 'lecturer';

  const [selectedBranch, setSelectedBranch] = useState<string>(
    user?.role === 'student' ? user.department || 'CSE' : 'ALL'
  );
  const [selectedSemester, setSelectedSemester] = useState<string>(
    user?.role === 'student' ? user.semester || 'Sem 5' : 'ALL'
  );
  const [selectedSection, setSelectedSection] = useState<'ALL' | ClassSection>(
    user?.role === 'student' && user.section ? user.section : 'ALL'
  );

  // Admin PDF Upload state for Class A and Class B
  const [pdfBranch, setPdfBranch] = useState('CSE');
  const [pdfSem, setPdfSem] = useState('Sem 5');
  const [pdfEffective, setPdfEffective] = useState(new Date().toISOString().slice(0, 10));
  const [classAFile, setClassAFile] = useState<File | null>(null);
  const [classBFile, setClassBFile] = useState<File | null>(null);
  const [uploadingSection, setUploadingSection] = useState<string | null>(null);

  // Add Slot Form (Admin)
  const [slotBranch, setSlotBranch] = useState('CSE');
  const [slotSem, setSlotSem] = useState('Sem 5');
  const [slotSection, setSlotSection] = useState<ClassSection>('Class A');
  const [slotDay, setSlotDay] = useState('Monday');
  const [slotPeriod, setSlotPeriod] = useState<string>(PERIODS[0]);
  const [slotSubject, setSlotSubject] = useState('');
  const [slotLecturerId, setSlotLecturerId] = useState('usr_lec_1');
  const [slotRoomId, setSlotRoomId] = useState('room_lh201');

  // PDF Preview Modal
  const [previewPdf, setPreviewPdf] = useState<{ title: string; url: string; fileName: string } | null>(
    null
  );
  const [zipping, setZipping] = useState(false);

  const lecturers = db.users.filter((u) => u.role === 'lecturer');
  const rooms = db.campusResources.filter((r) => r.type === 'classroom' || r.type === 'lab');

  const handleUploadSectionPdf = async (section: ClassSection, file: File | null) => {
    if (!file) {
      addToast(`Please choose a PDF file for ${section} first.`, 'error');
      return;
    }
    setUploadingSection(section);
    try {
      const uploaded = await uploadCampusFile(file, 'timetables');
      // Deactivate older active versions for the same branch + section
      for (const v of db.timetableVersions) {
        if (v.section === section && (v.branch === pdfBranch || v.branch === 'ALL')) {
          await upsertItem('timetableVersions', { ...v, isActive: false });
        }
      }

      const newVer: TimetableVersion = {
        id: `ttv_${section.replace(/\s+/g, '').toLowerCase()}_${Date.now()}`,
        version: `${section} — ${pdfBranch} ${pdfSem}`,
        branch: pdfBranch,
        semester: pdfSem,
        section,
        effectiveFrom: pdfEffective || new Date().toISOString().slice(0, 10),
        fileName: uploaded.name,
        fileUrl: uploaded.url,
        fileType: uploaded.type || 'application/pdf',
        isActive: true,
        uploadedBy: user?.name || 'Admin',
        uploadedAt: new Date().toISOString(),
      };
      await upsertItem('timetableVersions', newVer);

      await publishNotification({
        title: `${section} PDF Timetable Uploaded (${pdfBranch} ${pdfSem})`,
        message: `Admin uploaded ${uploaded.name} for ${pdfBranch} ${pdfSem} ${section}.`,
        targetRole: 'all',
        type: 'timetable',
      });

      if (section === 'Class A') setClassAFile(null);
      else setClassBFile(null);
      addToast(`${section} PDF timetable uploaded and activated.`);
    } catch {
      addToast(`Failed to upload ${section} PDF.`, 'error');
    } finally {
      setUploadingSection(null);
    }
  };

  const handleOpenPdfPreview = (section: ClassSection, existingVersion?: TimetableVersion) => {
    const branch = selectedBranch === 'ALL' ? 'CSE' : selectedBranch;
    const semester = selectedSemester === 'ALL' ? 'Sem 5' : selectedSemester;

    const url =
      existingVersion?.fileUrl && existingVersion.fileUrl.startsWith('data:application/pdf')
        ? existingVersion.fileUrl
        : generateSectionTimetablePdfDataUrl(db.timetables, {
            branch,
            semester,
            section,
            effectiveFrom: existingVersion?.effectiveFrom,
          });

    const fileName =
      existingVersion?.fileName || `${branch}_${semester.replace(/\s+/g, '')}_${section.replace(/\s+/g, '_')}.pdf`;

    setPreviewPdf({
      title: `${branch} ${semester} — ${section} Timetable PDF`,
      url,
      fileName,
    });
  };

  const handleDownloadPdf = (section: ClassSection, existingVersion?: TimetableVersion) => {
    const branch = selectedBranch === 'ALL' ? 'CSE' : selectedBranch;
    const semester = selectedSemester === 'ALL' ? 'Sem 5' : selectedSemester;
    const url =
      existingVersion?.fileUrl && existingVersion.fileUrl.startsWith('data:application/pdf')
        ? existingVersion.fileUrl
        : generateSectionTimetablePdfDataUrl(db.timetables, {
            branch,
            semester,
            section,
            effectiveFrom: existingVersion?.effectiveFrom,
          });
    const fileName =
      existingVersion?.fileName || `${branch}_${semester.replace(/\s+/g, '')}_${section.replace(/\s+/g, '_')}.pdf`;

    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleDownloadZip = async () => {
    setZipping(true);
    try {
      const zipName = await downloadTimetableBundleZip({
        slots: db.timetables,
        versions: db.timetableVersions,
        branch: selectedBranch,
        semester: selectedSemester,
      });
      addToast(`Downloaded ${zipName} containing Class A & Class B PDFs.`);
    } catch {
      addToast('Failed to build ZIP bundle.', 'error');
    } finally {
      setZipping(false);
    }
  };

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotSubject.trim()) {
      addToast('Subject name is required.', 'error');
      return;
    }
    const lec = lecturers.find((l) => l.id === slotLecturerId);
    const room = rooms.find((r) => r.id === slotRoomId);
    await upsertItem('timetables', {
      branch: slotBranch,
      semester: slotSem,
      section: slotSection,
      day: slotDay,
      period: slotPeriod,
      subject: slotSubject.trim(),
      lecturerId: lec?.id || slotLecturerId,
      lecturerName: lec?.name || 'Faculty',
      roomId: room?.id || slotRoomId,
      roomName: room?.name || 'Classroom',
      status: 'scheduled',
    });
    setSlotSubject('');
    addToast(`Added ${slotSection} slot for ${slotBranch} ${slotSem}.`);
  };

  const activateVersion = async (versionId: string, section: string) => {
    for (const v of db.timetableVersions) {
      if (v.section === section) {
        await upsertItem('timetableVersions', { ...v, isActive: v.id === versionId });
      }
    }
    addToast(`Active ${section} PDF version updated.`);
  };

  const activeClassA =
    db.timetableVersions.find(
      (v) =>
        v.section === 'Class A' &&
        v.isActive &&
        (selectedBranch === 'ALL' || v.branch === selectedBranch || v.branch === 'ALL')
    ) || db.timetableVersions.find((v) => v.section === 'Class A');

  const activeClassB =
    db.timetableVersions.find(
      (v) =>
        v.section === 'Class B' &&
        v.isActive &&
        (selectedBranch === 'ALL' || v.branch === selectedBranch || v.branch === 'ALL')
    ) || db.timetableVersions.find((v) => v.section === 'Class B');

  const visibleSlots = db.timetables.filter((slot) => {
    if (isLecturer && mode === 'lecturer-personal') {
      return slot.lecturerId === user?.id;
    }
    const branchOk = selectedBranch === 'ALL' || slot.branch === selectedBranch;
    const semOk = selectedSemester === 'ALL' || slot.semester === selectedSemester;
    const secOk = selectedSection === 'ALL' || slot.section === selectedSection;
    return branchOk && semOk && secOk;
  });

  return (
    <div className="space-y-6">
      {/* Class A & Class B PDF Cards + ZIP Download */}
      <div className="surface-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg">
              Class A & Class B PDF Timetables
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Preview, download individual section PDFs, or export both Class A & Class B timetables together as a ZIP archive.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={zipping}
            className="btn-primary text-xs"
          >
            <Archive className="h-4 w-4" />
            {zipping ? 'Creating ZIP...' : 'Download Class A & B (.zip)'}
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {[
            { section: 'Class A' as ClassSection, ver: activeClassA },
            { section: 'Class B' as ClassSection, ver: activeClassB },
          ].map(({ section, ver }) => (
            <div
              key={section}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50 dark:bg-slate-950 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-display font-bold text-sm">
                      {section} Official Timetable (PDF)
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {ver ? `${ver.fileName} · Effective ${ver.effectiveFrom}` : 'Auto-generated from live schedule'}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Active
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenPdfPreview(section, ver)}
                  className="btn-secondary py-1.5 px-3 text-xs flex-1"
                >
                  <Eye className="h-3.5 w-3.5" /> Preview PDF
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(section, ver)}
                  className="btn-secondary py-1.5 px-3 text-xs flex-1"
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Admin Controls: Insert Class A & B PDFs + Add Structured Slot */}
      {isAdmin && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="surface-card rounded-xl p-5 space-y-4">
            <div>
              <h3 className="font-display font-bold text-base">
                Insert Class A & Class B Timetable PDFs
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Upload PDF files for Class A and Class B separately so students in each section receive their exact PDF.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <select
                value={pdfBranch}
                onChange={(e) => setPdfBranch(e.target.value)}
                className="input-field"
              >
                <option value="ALL">All Branches</option>
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <select
                value={pdfSem}
                onChange={(e) => setPdfSem(e.target.value)}
                className="input-field"
              >
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={pdfEffective}
                onChange={(e) => setPdfEffective(e.target.value)}
                className="input-field"
              />
            </div>

            {/* Class A PDF Upload Row */}
            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-semibold">Class A Timetable (PDF Format)</div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="btn-secondary py-1.5 px-3 text-xs flex-1 justify-start truncate cursor-pointer">
                  <Upload className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {classAFile ? classAFile.name : 'Select Class A .pdf'}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => setClassAFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  disabled={uploadingSection === 'Class A'}
                  onClick={() => handleUploadSectionPdf('Class A', classAFile)}
                  className="btn-primary py-1.5 px-3 text-xs"
                >
                  {uploadingSection === 'Class A' ? 'Uploading...' : 'Insert Class A PDF'}
                </button>
              </div>
            </div>

            {/* Class B PDF Upload Row */}
            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-semibold">Class B Timetable (PDF Format)</div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="btn-secondary py-1.5 px-3 text-xs flex-1 justify-start truncate cursor-pointer">
                  <Upload className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {classBFile ? classBFile.name : 'Select Class B .pdf'}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => setClassBFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  disabled={uploadingSection === 'Class B'}
                  onClick={() => handleUploadSectionPdf('Class B', classBFile)}
                  className="btn-primary py-1.5 px-3 text-xs"
                >
                  {uploadingSection === 'Class B' ? 'Uploading...' : 'Insert Class B PDF'}
                </button>
              </div>
            </div>

            {/* Uploaded PDF History */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5 max-h-36 overflow-y-auto">
              {db.timetableVersions.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between gap-2 text-xs py-1"
                >
                  <span className="truncate">
                    <strong>{v.section}</strong> · {v.fileName} ({v.branch})
                  </span>
                  {v.isActive ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">
                      Active
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => activateVersion(v.id, v.section)}
                      className="text-blue-600 dark:text-blue-400 font-semibold hover:underline shrink-0 cursor-pointer"
                    >
                      Set Active
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Add Structured Class A / B Slot */}
          <form onSubmit={handleAddSlot} className="surface-card rounded-xl p-5 space-y-4">
            <div>
              <h3 className="font-display font-bold text-base">Add Structured Timetable Slot</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Assign individual periods for Class A or Class B (also auto-included in exported PDFs & ZIP).
              </p>
            </div>
            <div className="grid sm:grid-cols-3 gap-2.5">
              <select
                value={slotBranch}
                onChange={(e) => setSlotBranch(e.target.value)}
                className="input-field"
              >
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <select
                value={slotSem}
                onChange={(e) => setSlotSem(e.target.value)}
                className="input-field"
              >
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={slotSection}
                onChange={(e) => setSlotSection(e.target.value as ClassSection)}
                className="input-field"
              >
                {SECTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <select
                value={slotDay}
                onChange={(e) => setSlotDay(e.target.value)}
                className="input-field"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                value={slotPeriod}
                onChange={(e) => setSlotPeriod(e.target.value)}
                className="input-field"
              >
                {PERIODS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={slotSubject}
                onChange={(e) => setSlotSubject(e.target.value)}
                placeholder="Subject & Code (e.g. Cloud Computing 21CS61)"
                className="input-field sm:col-span-2"
              />
              <select
                value={slotLecturerId}
                onChange={(e) => setSlotLecturerId(e.target.value)}
                className="input-field"
              >
                {lecturers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <select
                value={slotRoomId}
                onChange={(e) => setSlotRoomId(e.target.value)}
                className="input-field"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="btn-primary w-full">
              <Plus className="h-4 w-4" /> Add {slotSection} Slot
            </button>
          </form>
        </div>
      )}

      {/* Filters */}
      {!(isLecturer && mode === 'lecturer-personal') && (
        <div className="flex flex-wrap gap-3 items-center">
          <select
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
            className="input-field w-40"
          >
            <option value="ALL">All Branches</option>
            {BRANCHES.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <select
            value={selectedSemester}
            onChange={(e) => setSelectedSemester(e.target.value)}
            className="input-field w-40"
          >
            <option value="ALL">All Semesters</option>
            {SEMESTERS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {(['ALL', 'Class A', 'Class B'] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSelectedSection(sec)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  selectedSection === sec
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {sec === 'ALL' ? 'All Sections' : sec}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Live Class Schedule Table */}
      <div className="surface-card rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-display font-bold text-base">
            {isLecturer && mode === 'lecturer-personal'
              ? `Multi-Department Schedule for ${user?.name}`
              : 'Live Class Schedule'}
          </h3>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {visibleSlots.length} session(s)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 font-semibold">Day & Period</th>
                <th className="px-4 py-3 font-semibold">Branch / Section</th>
                <th className="px-4 py-3 font-semibold">Subject</th>
                <th className="px-4 py-3 font-semibold">Lecturer</th>
                <th className="px-4 py-3 font-semibold">Room / Block</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                {isAdmin && <th className="px-4 py-3 text-right font-semibold">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {visibleSlots.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="px-4 py-8 text-center text-xs text-slate-500">
                    No scheduled slots match this filter. Try switching Section or Branch.
                  </td>
                </tr>
              ) : (
                visibleSlots.map((slot) => (
                  <tr key={slot.id} className="hover:bg-slate-50 dark:hover:bg-slate-950/60">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-semibold text-xs sm:text-sm">{slot.day}</div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {slot.period}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      <span className="font-semibold">{slot.branch}</span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span>{slot.semester}</span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span className="font-mono text-blue-600 dark:text-blue-400">
                        {slot.section}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-xs sm:text-sm">
                      {slot.subject}
                      {slot.rescheduleNote && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">
                          {slot.rescheduleNote}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">{slot.lecturerName}</td>
                    <td className="px-4 py-3 text-xs">{slot.roomName}</td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      {slot.status === 'rescheduled' ? (
                        <span className="text-amber-600 dark:text-amber-400">Revised</span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400">Scheduled</span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => removeItem('timetables', slot.id)}
                          className="text-rose-600 hover:text-rose-500 p-1 cursor-pointer"
                          title="Delete slot"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline PDF Preview Modal */}
      {previewPdf && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4">
          <div className="surface-card rounded-2xl max-w-5xl w-full h-[86vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div className="font-display font-bold text-sm truncate">{previewPdf.title}</div>
              <div className="flex items-center gap-2">
                <a
                  href={previewPdf.url}
                  download={previewPdf.fileName}
                  className="btn-primary py-1.5 px-3 text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewPdf(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <iframe
              src={previewPdf.url}
              title={previewPdf.title}
              className="w-full flex-1 bg-slate-100 dark:bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
}
