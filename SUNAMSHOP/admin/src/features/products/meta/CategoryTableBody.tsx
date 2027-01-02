import { useEffect, useState } from 'react';
import { Folder } from 'lucide-react';
import { resolveUploadUrl } from '../../../components/print/receiptTypes';
import { ActionButtons } from './CatalogMetaShared';

function CategoryThumb({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center">
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Folder className="h-3.5 w-3.5 text-slate-400" />
      )}
    </div>
  );
}

export interface DeleteCategoryTarget {
  id: number;
  name: string;
  shortCode: string;
  isSub: boolean;
}

interface CategoryTableBodyProps {
  isBn: boolean;
  isLoading: boolean;
  pagedRows: Record<string, unknown>[];
  draggingId: number | null;
  setDraggingId: (id: number | null) => void;
  dragOverId: number | 'root' | null;
  setDragOverId: (id: number | 'root' | null) => void;
  onMoveCategory: (catId: number, newParentId: number) => Promise<void>;
  onEdit: (row: Record<string, unknown>) => void;
  onDeleteRequest: (target: DeleteCategoryTarget) => void;
}

export function CategoryTableBody({
  isBn,
  isLoading,
  pagedRows,
  draggingId,
  setDraggingId,
  dragOverId,
  setDragOverId,
  onMoveCategory,
  onEdit,
  onDeleteRequest,
}: CategoryTableBodyProps) {
  return (
    <table className="w-full text-left border-collapse text-xs">
      <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
        <tr>
          <th className="py-3 px-4 font-bold">{isBn ? 'ক্যাটাগরি' : 'Category Name'}</th>
          <th className="py-3 px-4 font-bold">Category Code (HSN)</th>
          <th className="py-3 px-4 font-bold">{isBn ? 'বিবরণ' : 'Description'}</th>
          <th className="py-3 px-4 font-bold text-right no-print">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-500/12">
        {isLoading ? (
          <tr>
            <td colSpan={4} className="py-10 text-center opacity-55">
              {isBn ? 'লোড হচ্ছে...' : 'Loading categories...'}
            </td>
          </tr>
        ) : pagedRows.length === 0 ? (
          <tr>
            <td colSpan={4} className="py-10 text-center opacity-55">
              {isBn ? 'কোনো ক্যাটাগরি পাওয়া যায়নি।' : 'No categories found.'}
            </td>
          </tr>
        ) : (
          pagedRows.map((r) => {
            const id = Number(r.id);
            const isSub = Number(r.parent_id ?? 0) > 0;
            const isDropTarget = !isSub && dragOverId === id && draggingId !== id;
            const rawImg = typeof r.image === 'string' ? r.image.trim() : '';
            const imgSrc = resolveUploadUrl(rawImg);
            return (
              <tr
                key={id}
                draggable
                onDragStart={() => setDraggingId(id)}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDragOverId(null);
                }}
                onDragOver={(e) => {
                  if (!isSub && draggingId !== null && draggingId !== id) {
                    e.preventDefault();
                    setDragOverId(id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverId === id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  if (!isSub && draggingId !== null && draggingId !== id) {
                    e.preventDefault();
                    const movedId = draggingId;
                    setDraggingId(null);
                    setDragOverId(null);
                    void onMoveCategory(movedId, id);
                  }
                }}
                className={`transition-colors ${
                  isDropTarget
                    ? 'bg-indigo-50 ring-2 ring-inset ring-indigo-400'
                    : isSub
                      ? 'bg-slate-50/60 hover:bg-slate-100/70'
                      : 'bg-white hover:bg-slate-500/6'
                }`}
              >
                <td className={`py-3 ${isSub ? 'pl-9 pr-4' : 'px-4'}`}>
                  <div className="flex items-center gap-2">
                    <span
                      title={isBn ? 'টেনে এনে অন্য ক্যাটাগরিতে ছাড়ুন' : 'Drag to move'}
                      className="cursor-grab text-slate-300 hover:text-slate-500 active:cursor-grabbing select-none"
                    >
                      ⋮⋮
                    </span>
                    {isSub && <span className="text-slate-400 font-bold">↳</span>}
                    {isSub && (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200/70 text-[10px] font-semibold">
                        Sub
                      </span>
                    )}
                    <CategoryThumb src={imgSrc} alt={String(r.name ?? '')} />
                    <span className={isSub ? 'font-medium text-slate-700' : 'font-bold text-slate-900'}>
                      {String(r.name)}
                    </span>
                  </div>
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  {r.short_code ? (
                    <code className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-700 font-mono text-[11px] font-semibold">
                      {String(r.short_code)}
                    </code>
                  ) : (
                    <span className="opacity-45">—</span>
                  )}
                </td>
                <td className="py-3 px-4 opacity-80">{String(r.description || '—')}</td>
                <ActionButtons
                  isBn={isBn}
                  onEdit={() => onEdit(r)}
                  onDelete={() =>
                    onDeleteRequest({
                      id: Number(r.id),
                      name: String(r.name ?? ''),
                      shortCode: String(r.short_code ?? ''),
                      isSub: Number(r.parent_id ?? 0) > 0,
                    })
                  }
                />
              </tr>
            );
          })
        )}
      </tbody>
    </table>
  );
}
