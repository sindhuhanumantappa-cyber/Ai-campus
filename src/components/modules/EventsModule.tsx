import React, { useState } from 'react';
import { Calendar, Edit3, ExternalLink, MapPin, Plus, Trash2, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { uploadCampusFile } from '../../services/blobStore';
import type { CampusEvent } from '../../types/campus';

export default function EventsModule() {
  const { db, user, upsertItem, removeItem, publishNotification, addToast } = useApp();
  const isAdmin = user?.role === 'admin';

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Hackathon');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:00 AM');
  const [venue, setVenue] = useState('');
  const [description, setDescription] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('Hackathon');
    setDate('');
    setTime('10:00 AM');
    setVenue('');
    setDescription('');
    setLinkLabel('');
    setLinkUrl('');
    setPosterFile(null);
  };

  const startEdit = (evt: CampusEvent) => {
    setEditingId(evt.id);
    setTitle(evt.title);
    setCategory(evt.category);
    setDate(evt.date);
    setTime(evt.time);
    setVenue(evt.venue);
    setDescription(evt.description);
    setLinkLabel(evt.links?.[0]?.label || '');
    setLinkUrl(evt.links?.[0]?.url || '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) {
      addToast('Event title and date are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      let posterUrl = editingId
        ? db.events.find((ev) => ev.id === editingId)?.posterUrl || ''
        : '';
      if (posterFile) {
        const uploaded = await uploadCampusFile(posterFile, 'events');
        posterUrl = uploaded.url;
      }

      const links =
        linkUrl.trim() ? [{ label: linkLabel.trim() || 'Event Link', url: linkUrl.trim() }] : [];

      await upsertItem('events', {
        id: editingId || undefined,
        title: title.trim(),
        category,
        date,
        time,
        venue: venue.trim() || 'UBDT Central Auditorium',
        description: description.trim(),
        posterUrl,
        links,
        createdAt: new Date().toISOString(),
      });

      if (!editingId) {
        await publishNotification({
          title: `New Campus ${category}: ${title.trim()}`,
          message: `Scheduled on ${date} at ${venue || 'UBDT Central Auditorium'}.`,
          targetRole: 'all',
          type: 'event',
        });
      }

      addToast(editingId ? 'Event updated.' : 'Event published.');
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {isAdmin && (
        <form onSubmit={handleSave} className="surface-card rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <Plus className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              {editingId ? 'Edit Campus Event' : 'Create Event / Hackathon / Workshop'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-500 hover:underline cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Event Title"
              className="input-field sm:col-span-2"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field"
            >
              <option value="Hackathon">Hackathon</option>
              <option value="Workshop">Workshop</option>
              <option value="Seminar">Seminar</option>
              <option value="Cultural">Cultural / Sports</option>
            </select>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input-field"
            />
            <input
              type="text"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              placeholder="10:00 AM"
              className="input-field"
            />
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Venue (e.g. Auditorium)"
              className="input-field"
            />
            <input
              type="text"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder="Registration Link Label"
              className="input-field"
            />
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://..."
              className="input-field sm:col-span-2"
            />
          </div>

          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Event description and participation instructions..."
            className="input-field"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="btn-secondary text-xs cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {posterFile ? posterFile.name : 'Upload Event Poster'}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setPosterFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
            <button type="submit" disabled={saving} className="btn-primary text-xs">
              {saving ? 'Saving...' : editingId ? 'Update Event' : 'Publish Event'}
            </button>
          </div>
        </form>
      )}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {db.events.map((evt) => (
          <div key={evt.id} className="surface-card rounded-xl overflow-hidden flex flex-col justify-between">
            {evt.posterUrl && (
              <img
                src={evt.posterUrl}
                alt={evt.title}
                referrerPolicy="no-referrer"
                className="w-full h-40 object-cover border-b border-slate-200 dark:border-slate-800"
              />
            )}
            <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {evt.category} · {evt.date}
                </div>
                <h3 className="font-display font-bold text-base">{evt.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {evt.description}
                </p>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" /> {evt.date} · {evt.time}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" /> {evt.venue}
                  </div>
                </div>

                {evt.links && evt.links.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {evt.links.map((lk, idx) => (
                      <a
                        key={idx}
                        href={lk.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {lk.label} <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                )}

                {isAdmin && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(evt)}
                      className="btn-secondary flex-1 py-1.5 text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem('events', evt.id)}
                      className="btn-danger py-1.5 px-3 text-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
