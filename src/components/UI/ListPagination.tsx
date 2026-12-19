import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const sizes = [10, 25, 50] as const;
type PageSize = typeof sizes[number];
type PageControls = {
  page: number; pages: number; size: PageSize; total: number; first: number; last: number;
  setPage: (page: number) => void; setSize: (size: PageSize) => void;
};

// Filter/sort the complete result before passing it here; never interfere with form options.
export function useListPagination<T>(source: readonly T[], resetKey = '') {
  const [size, chooseSize] = useState<PageSize>(10);
  const [wanted, setWanted] = useState({ key: resetKey, page: 1 });
  const total = source.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = wanted.key === resetKey ? Math.min(wanted.page, pages) : 1;
  const offset = (page - 1) * size;
  useEffect(() => {
    if (wanted.key !== resetKey || wanted.page !== page) setWanted({ key: resetKey, page });
  }, [wanted, resetKey, page]);
  const controls: PageControls = {
    page, pages, size, total, first: total ? offset + 1 : 0, last: Math.min(offset + size, total),
    setPage: next => setWanted({ key: resetKey, page: Math.max(1, Math.min(next, pages)) }),
    setSize: value => { chooseSize(value); setWanted({ key: resetKey, page: 1 }); },
  };
  return { items: source.slice(offset, offset + size), controls };
}

export default function ListPagination({ controls, label = 'resultados' }: { controls: PageControls; label?: string }) {
  if (!controls.total) return null;
  const button = 'inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-orange-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-45';
  return <nav aria-label={'Paginación de ' + label} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-3 py-3 text-sm text-slate-700">
    <p role="status" aria-live="polite">Mostrando {controls.first}–{controls.last} de {controls.total} {label}</p>
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1.5 text-sm">
        Por página
        <select className="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm" value={controls.size}
          onChange={event => {
            const size = Number(event.target.value) as PageSize;
            if (sizes.includes(size)) controls.setSize(size);
          }}>
          {sizes.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <button type="button" className={button} disabled={controls.page === 1}
        onClick={() => controls.setPage(controls.page - 1)}><ChevronLeft size={16} aria-hidden="true"/>Anterior</button>
      <span aria-label={'Página ' + controls.page + ' de ' + controls.pages}>{controls.page} de {controls.pages}</span>
      <button type="button" className={button} disabled={controls.page === controls.pages}
        onClick={() => controls.setPage(controls.page + 1)}>Siguiente<ChevronRight size={16} aria-hidden="true"/></button>
    </div>
  </nav>;
}
