import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MessageSquarePlus } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { Can } from '../../../lib/permissions';
import { formatBDDateTime } from '../../../lib/formatters';
import { SelectField } from '../../../components/ui/SelectField';
import type { NoteItem } from '../types';

interface InvestorDetailNotesSectionProps {
  investorId: number;
  notesCount: number;
  notes: NoteItem[];
  notesLoading: boolean;
  isBn: boolean;
  onError: (msg: string) => void;
}

export function InvestorDetailNotesSection({
  investorId,
  notesCount,
  notes,
  notesLoading,
  isBn,
  onError,
}: InvestorDetailNotesSectionProps) {
  const qc = useQueryClient();
  const [noteType, setNoteType] = useState('call');
  const [callOutcome, setCallOutcome] = useState('interested');
  const [noteText, setNoteText] = useState('');
  const [callbackAt, setCallbackAt] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNote(true);
    try {
      await apiRequest('/investors/notes', {
        method: 'POST',
        body: JSON.stringify({
          investor_id: investorId,
          note_type: noteType,
          call_outcome: callOutcome,
          note_text: noteText,
          callback_at: callbackAt,
        }),
      });
      setNoteText('');
      setCallbackAt('');
      await qc.invalidateQueries({ queryKey: ['admin-investor-notes', investorId] });
      await qc.invalidateQueries({ queryKey: ['admin-investors'] });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to add note.');
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="space-y-3 pt-3 border-t border-slate-500/15">
      <div className="font-bold text-slate-800 flex items-center gap-1.5">
        <MessageSquarePlus className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
        <span>
          {isBn
            ? `কল ও ফলো-আপ নোট (${notesCount})`
            : `Follow-up Notes & Callbacks (${notesCount})`}
        </span>
      </div>

      <Can permission="investor.manage">
        <form
          onSubmit={(e) => void handleAddNote(e)}
          className="rounded-xl border border-slate-500/15 bg-slate-500/4 p-3 space-y-2.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <SelectField
              value={noteType}
              onChange={setNoteType}
              searchable={false}
              size="sm"
              options={[
                { value: 'call', label: isBn ? 'ফোন কল' : 'Phone Call' },
                { value: 'face_to_face', label: isBn ? 'সরাসরি সাক্ষাৎ' : 'Face to Face' },
                { value: 'callback', label: isBn ? 'কল-ব্যাক সিডিউল' : 'Callback' },
                { value: 'note', label: isBn ? 'সাধারণ নোট' : 'General Note' },
              ]}
            />
            <SelectField
              value={callOutcome}
              onChange={setCallOutcome}
              searchable={false}
              size="sm"
              options={[
                { value: 'interested', label: isBn ? 'আগ্রহী' : 'Interested' },
                { value: 'will_pay', label: isBn ? 'টাকা দেবে' : 'Will Pay' },
                { value: 'busy', label: isBn ? 'ব্যস্ত' : 'Busy' },
                { value: 'no_answer', label: isBn ? 'রিসিভ করেনি' : 'No Answer' },
                { value: 'not_interested', label: isBn ? 'অনাগ্রহী' : 'Not Interested' },
                { value: 'none', label: isBn ? 'সাধারণ' : 'General' },
              ]}
            />
            <input
              type="datetime-local"
              value={callbackAt}
              onChange={(e) => setCallbackAt(e.target.value)}
              title={isBn ? 'পরবর্তী কল-ব্যাক তারিখ' : 'Next callback date/time'}
              className="px-2.5 py-1.5 border border-slate-500/20 rounded-xl bg-white"
            />
          </div>
          <div className="flex gap-2">
            <input
              required
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder={
                isBn ? 'কথাবার্তার সারসংক্ষেপ লিখুন...' : 'Write call/meeting note...'
              }
              className="flex-1 px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
            />
            <button
              type="submit"
              disabled={savingNote}
              className="px-4 py-2 rounded-xl font-semibold text-white cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
            >
              {savingNote ? '...' : isBn ? 'যোগ করুন' : 'Add Note'}
            </button>
          </div>
        </form>
      </Can>

      <div className="max-h-48 overflow-y-auto space-y-2">
        {notesLoading ? (
          <div className="text-center py-4 text-slate-400">Loading notes...</div>
        ) : notes.length === 0 ? (
          <div className="text-center py-4 text-slate-400">
            {isBn ? 'কোনো ফলো-আপ নোট নেই।' : 'No follow-up notes yet.'}
          </div>
        ) : (
          notes.map((n) => (
            <div
              key={n.id}
              className="rounded-xl border border-slate-500/12 bg-white px-3 py-2 space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="font-semibold text-slate-700">
                  {n.note_type.toUpperCase()} · {n.call_outcome}
                  {n.admin_name ? ` — ${n.admin_name}` : ''}
                </span>
                <span>{formatBDDateTime(n.created_at).full}</span>
              </div>
              <div className="text-slate-800">{n.note_text}</div>
              {n.callback_at && (
                <div className="text-[11px] text-amber-700 font-medium">
                  Callback: {formatBDDateTime(n.callback_at).full}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
