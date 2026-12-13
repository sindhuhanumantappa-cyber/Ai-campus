import React, { useState } from 'react';
import { BookOpen, Download, FileText, Plus, Trash2, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BRANCHES, SEMESTERS } from '../../data/seedData';
import { uploadCampusFile } from '../../services/blobStore';

export default function AcademicsModule() {
  const { db, user, upsertItem, removeItem, publishNotification, addToast } = useApp();
  const isAdmin = user?.role === 'admin';

  const [branchFilter, setBranchFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'Syllabus' | 'Notes' | 'Question Bank'>('Syllabus');
  const [branch, setBranch] = useState('CSE');
  const [semester, setSemester] = useState('Sem 5');
  const [subjectCode, setSubjectCode] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subjectCode.trim()) {
      addToast('Title and subject code are required.', 'error');
      return;
    }
    setUploading(true);
    try {
      let uploaded = { name: `${subjectCode.trim()}.pdf`, url: '' };
      if (file) {
        uploaded = await uploadCampusFile(file, 'academics');
      }
      await upsertItem('academicResources', {
        title: title.trim(),
        type,
        branch,
        semester,
        subjectCode: subjectCode.trim().toUpperCase(),
        fileName: uploaded.name,
        fileUrl: uploaded.url,
        uploadedAt: new Date().toISOString(),
      });
      await publishNotification({
        title: `New VTU ${type} Uploaded (${branch} ${semester})`,
        message: `${title.trim()} [${subjectCode.trim().toUpperCase()}] is now available.`,
        targetRole: 'student',
        type: 'academics',
      });
      setTitle('');
      setSubjectCode('');
      setFile(null);
      addToast('Academic resource published.');
    } finally {
      setUploading(false);
    }
  };

  const filtered = db.academicResources.filter(
    (r) =>
      (branchFilter === 'ALL' || r.branch === branchFilter) &&
      (typeFilter === 'ALL' || r.type === typeFilter)
  );

  return (
    <div className="space-y-6">
      {isAdmin && (
        <form onSubmit={handleUpload} className="surface-card rounded-xl p-5 space-y-4">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <Plus className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Upload VTU Syllabus & Study Notes
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Resource Title"
              className="input-field sm:col-span-2"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'Syllabus' | 'Notes' | 'Question Bank')}
              className="input-field"
            >
              <option value="Syllabus">VTU Syllabus</option>
              <option value="Notes">Study Notes</option>
              <option value="Question Bank">Question Bank</option>
            </select>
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
              required
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
              placeholder="Subject Code (e.g. 21CS51)"
              className="input-field"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="btn-secondary text-xs cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {file ? file.name : 'Attach PDF / Document'}
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
            <button type="submit" disabled={uploading} className="btn-primary text-xs">
              {uploading ? 'Publishing...' : 'Publish Resource'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-3">
        <select
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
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
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="input-field w-44"
        >
          <option value="ALL">All Types</option>
          <option value="Syllabus">VTU Syllabus</option>
          <option value="Notes">Study Notes</option>
          <option value="Question Bank">Question Bank</option>
        </select>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((res) => (
          <div key={res.id} className="surface-card rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {res.type} · {res.branch} · {res.semester}
              </div>
              <h3 className="font-display font-bold text-sm">{res.title}</h3>
              <p className="text-xs text-slate-500 flex items-center gap-1.5 font-mono">
                <FileText className="h-3.5 w-3.5" /> {res.subjectCode} · {res.fileName}
              </p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
              {res.fileUrl ? (
                <a
                  href={res.fileUrl}
                  download={res.fileName}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
              ) : (
                <span className="text-xs text-slate-500 flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5" /> VTU Archive
                </span>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => removeItem('academicResources', res.id)}
                  className="text-rose-600 hover:text-rose-500 p-1.5 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
