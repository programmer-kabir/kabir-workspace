import { useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, FileUp, Loader2, Trash2, Upload } from 'lucide-react';
import { API_ORIGIN, apiRequest } from '../../../lib/api';
import { Can } from '../../../lib/permissions';

interface ContactDocRow {
  id: number;
  contact_id: number;
  title: string;
  note: string | null;
  file_path: string | null;
  file_name: string | null;
  created_by_name: string | null;
  created_at: string;
}

export function ContactDocumentsTab({
  isBn,
  contactId,
  permPrefix = 'customer',
}: {
  isBn: boolean;
  contactId: number;
  permPrefix?: 'customer' | 'supplier' | 'both';
}) {
  const writePerm =
    permPrefix === 'supplier'
      ? 'supplier.update'
      : permPrefix === 'both'
        ? ['customer.update', 'supplier.update']
        : 'customer.update';
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-contact-documents', contactId],
    queryFn: () =>
      apiRequest<{ documents: ContactDocRow[] }>(`/contacts/documents?contact_id=${contactId}`),
  });

  const addMut = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('contact_id', String(contactId));
      fd.append('title', title.trim());
      fd.append('note', note.trim());
      if (file) fd.append('file', file);
      return apiRequest('/contacts/documents', { method: 'POST', body: fd });
    },
    onSuccess: () => {
      setTitle('');
      setNote('');
      setFile(null);
      setErr(null);
      if (fileRef.current) fileRef.current.value = '';
      void qc.invalidateQueries({ queryKey: ['admin-contact-documents', contactId] });
      void qc.invalidateQueries({ queryKey: ['admin-contact-view', String(contactId)] });
    },
    onError: (error) => setErr(error instanceof Error ? error.message : 'Failed to save document.'),
  });

  const delMut = useMutation({
    mutationFn: (docId: number) =>
      apiRequest(`/contacts/documents?id=${docId}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-contact-documents', contactId] });
      void qc.invalidateQueries({ queryKey: ['admin-contact-view', String(contactId)] });
    },
    onError: (error) => setErr(error instanceof Error ? error.message : 'Failed to delete document.'),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErr(isBn ? 'শিরোনাম (Title) লিখুন।' : 'Title is required.');
      return;
    }
    addMut.mutate();
  };

  const docs = data?.documents ?? [];

  return (
    <div className="space-y-4 text-xs">
      <Can permission={writePerm}>
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
      >
        <div className="font-bold text-slate-700">
          {isBn ? 'নতুন ডকুমেন্ট বা নোট যোগ করুন' : 'Add Document or Note'}
        </div>
        {err && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-medium">
            {err}
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'শিরোনাম (Title) *' : 'Title *'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isBn ? 'যেমন: NID / চুক্তি / নোট' : 'e.g., NID / Agreement / Follow-up note'}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'ফাইল (PDF / ছবি — ঐচ্ছিক)' : 'File (PDF / Image — Optional)'}
            </label>
            <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-xl bg-white cursor-pointer hover:bg-slate-50">
              <FileUp className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">{file ? file.name : isBn ? 'ফাইল বাছাই করুন...' : 'Choose file...'}</span>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
          <div>
            <button
              type="submit"
              disabled={addMut.isPending}
              className="inline-flex w-full md:w-auto items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {addMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {isBn ? 'সেভ করুন' : 'Save Note / Doc'}
            </button>
          </div>
        </div>
        <div>
          <label className="block font-semibold opacity-75 mb-1">
            {isBn ? 'বিস্তারিত নোট' : 'Note Details'}
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
          />
        </div>
      </form>
      </Can>

      {isLoading ? (
        <div className="py-8 text-center opacity-55">
          {isBn ? 'লোড হচ্ছে...' : 'Loading documents...'}
        </div>
      ) : docs.length === 0 ? (
        <div className="py-10 text-center opacity-55 border border-dashed border-slate-200 rounded-xl">
          <FileText className="w-7 h-7 mx-auto mb-1.5 opacity-40" />
          {isBn ? 'এখনো কোনো ডকুমেন্ট বা নোট যোগ করা হয়নি।' : 'No documents or notes added yet.'}
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white overflow-hidden">
          {docs.map((d) => {
            const href = d.file_path
              ? d.file_path.startsWith('http')
                ? d.file_path
                : `${API_ORIGIN}/${d.file_path.replace(/^\/+/, '')}`
              : null;
            return (
              <div key={d.id} className="p-3.5 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="font-bold text-slate-900">{d.title}</div>
                  {d.note && <p className="text-slate-600 whitespace-pre-wrap">{d.note}</p>}
                  <div className="text-[10.5px] text-slate-400 ss-num">
                    {d.created_at} {d.created_by_name ? `• ${d.created_by_name}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {href && (
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-semibold hover:bg-indigo-100"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {d.file_name || (isBn ? 'ফাইল খুলুন' : 'Open File')}
                    </a>
                  )}
                  <Can permission={writePerm}>
                  <button
                    type="button"
                    disabled={delMut.isPending}
                    onClick={() => {
                      if (window.confirm(isBn ? 'ডকুমেন্ট/নোটটি ডিলিট করবেন?' : 'Delete this document/note?')) {
                        delMut.mutate(d.id);
                      }
                    }}
                    className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  </Can>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
