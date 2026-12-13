import React, { useState } from 'react';
import { Library, Minus, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BRANCHES } from '../../data/seedData';
import type { LibraryBook } from '../../types/campus';

export default function LibraryModule() {
  const { db, user, upsertItem, removeItem, addToast } = useApp();
  const isAdmin = user?.role === 'admin';

  const [query, setQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [isbn, setIsbn] = useState('');
  const [department, setDepartment] = useState('CSE');
  const [shelf, setShelf] = useState('');
  const [totalCopies, setTotalCopies] = useState(10);

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !author.trim()) {
      addToast('Book title and author are required.', 'error');
      return;
    }
    await upsertItem('libraryBooks', {
      title: title.trim(),
      author: author.trim(),
      isbn: isbn.trim() || '978-0000000000',
      department,
      shelf: shelf.trim() || 'Rack A-01',
      totalCopies: Number(totalCopies) || 1,
      availableCopies: Number(totalCopies) || 1,
    });
    setTitle('');
    setAuthor('');
    setIsbn('');
    setShelf('');
    addToast('Book added to Central Library inventory.');
  };

  const adjustCopies = async (book: LibraryBook, delta: number) => {
    const next = Math.max(0, Math.min(book.totalCopies, book.availableCopies + delta));
    await upsertItem('libraryBooks', { ...book, availableCopies: next });
  };

  const filtered = db.libraryBooks.filter(
    (b) =>
      (deptFilter === 'ALL' || b.department === deptFilter) &&
      (!query.trim() ||
        b.title.toLowerCase().includes(query.toLowerCase()) ||
        b.author.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {isAdmin && (
        <form onSubmit={handleAddBook} className="surface-card rounded-xl p-5 space-y-4">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <Plus className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Add Book to Central Library
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Book Title"
              className="input-field sm:col-span-2"
            />
            <input
              type="text"
              required
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Author"
              className="input-field"
            />
            <input
              type="text"
              value={isbn}
              onChange={(e) => setIsbn(e.target.value)}
              placeholder="ISBN"
              className="input-field"
            />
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
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={shelf}
                onChange={(e) => setShelf(e.target.value)}
                placeholder="Shelf (Rack A-12)"
                className="input-field"
              />
              <input
                type="number"
                min={1}
                value={totalCopies}
                onChange={(e) => setTotalCopies(Number(e.target.value))}
                placeholder="Copies"
                className="input-field"
              />
            </div>
          </div>
          <button type="submit" className="btn-primary text-xs">
            Add Book
          </button>
        </form>
      )}

      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search book title or author"
            className="input-field pl-9"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="input-field w-44"
        >
          <option value="ALL">All Departments</option>
          {BRANCHES.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {filtered.map((book) => (
          <div key={book.id} className="surface-card rounded-xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {book.department} · {book.shelf} · ISBN {book.isbn}
                </div>
                <h3 className="font-display font-bold text-sm mt-1">{book.title}</h3>
                <p className="text-xs text-slate-500">{book.author}</p>
              </div>
              <Library className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
              <span
                className={`font-semibold tabular-nums ${
                  book.availableCopies > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {book.availableCopies} / {book.totalCopies} Available
              </span>

              {isAdmin && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustCopies(book, -1)}
                    className="btn-secondary py-1 px-2 text-xs"
                    title="Issue copy"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustCopies(book, 1)}
                    className="btn-secondary py-1 px-2 text-xs"
                    title="Return copy"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem('libraryBooks', book.id)}
                    className="text-rose-600 hover:text-rose-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
