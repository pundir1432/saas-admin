import React from "react";

interface PaginationProps {
  page: number;
  totalPages: number;
  total?: number;
  limit?: number;
  onPageChange: (nextPage: number) => void;
}

export function Pagination({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1 && !total) return null;

  const safeTotalPages = Math.max(1, totalPages);
  const start = total && limit ? (page - 1) * limit + 1 : null;
  const end = total && limit ? Math.min(total, page * limit) : null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eceae4] bg-[#faf9f6] px-5 py-3">
      <div className="text-xs text-stone-500">
        {total !== undefined && start !== null && end !== null ? (
          <span>
            Showing <span className="font-semibold text-zinc-800">{total === 0 ? 0 : start}</span>–
            <span className="font-semibold text-zinc-800">{end}</span> of{" "}
            <span className="font-semibold text-zinc-800">{total}</span>
          </span>
        ) : (
          <span>
            Page <span className="font-semibold text-zinc-800">{page}</span> of{" "}
            <span className="font-semibold text-zinc-800">{safeTotalPages}</span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-lg border border-[#e4e2dc] bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Previous
        </button>
        <span className="px-1 font-mono text-xs text-stone-600">
          {page} / {safeTotalPages}
        </span>
        <button
          type="button"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border border-[#e4e2dc] bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
