import { Link } from 'react-router-dom';
import { FileText, ChevronRight } from 'lucide-react';
import { formatDate } from '../utils/helpers';

export default function AnalysisListItem({ item, showBriefLink = false }) {
  return (
    <li className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-600 sm:flex">
        <FileText className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{item.title || item.snippet || `Analysis ${item.id}`}</p>
        {item.title && item.snippet && <p className="mt-0.5 line-clamp-2 text-sm text-navy-500">{item.snippet}</p>}
        {formatDate(item.createdAt) && <p className="mt-1 text-xs text-navy-300">{formatDate(item.createdAt)}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        {showBriefLink && (
          <Link to={`/analysis/${item.id}?tab=brief`} className="btn-secondary">Open brief</Link>
        )}
        <Link to={`/analysis/${item.id}`} className="btn-secondary">
          Open results <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </li>
  );
}
