import React from 'react';
import { FileSpreadsheet, ArrowRight, RefreshCw, Calendar, CheckCircle2, XCircle } from 'lucide-react';
import type { ImportJobSummary } from '../types';
import { StatusBadge } from './StatusBadge';

interface ImportHistoryProps {
  imports: ImportJobSummary[];
  loading: boolean;
  onRefresh: () => void;
  onSelectJob: (jobId: string) => void;
}

export const ImportHistory: React.FC<ImportHistoryProps> = ({
  imports,
  loading,
  onRefresh,
  onSelectJob,
}) => {
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatDate = (dateStr: string): string => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Table Header / Action Bar */}
      <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Import Job History</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Previous CSV validations stored permanently in SQLite database.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors disabled:opacity-50 shadow-xs"
          title="Refresh import list"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-indigo-600' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* History Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
              <th className="py-3 px-5">File</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-center">Total</th>
              <th className="py-3 px-4 text-center">Valid</th>
              <th className="py-3 px-4 text-center">Invalid</th>
              <th className="py-3 px-4 text-center">Duplicates</th>
              <th className="py-3 px-4">Uploaded</th>
              <th className="py-3 px-5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {imports.map((job) => (
              <tr
                key={job.job_id}
                onClick={() => onSelectJob(job.job_id)}
                className="hover:bg-slate-50/80 cursor-pointer transition-colors group"
              >
                {/* Filename & Size */}
                <td className="py-3.5 px-5">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate max-w-[200px] sm:max-w-xs group-hover:text-indigo-600 transition-colors">
                        {job.filename}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatFileSize(job.file_size)}
                      </p>
                    </div>
                  </div>
                </td>

                {/* Status */}
                <td className="py-3.5 px-4">
                  <StatusBadge status={job.status} size="sm" />
                </td>

                {/* Total */}
                <td className="py-3.5 px-4 text-center font-semibold text-slate-800">
                  {job.total_records.toLocaleString()}
                </td>

                {/* Valid */}
                <td className="py-3.5 px-4 text-center">
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md text-[11px]">
                    <CheckCircle2 className="w-3 h-3" />
                    {job.valid_records.toLocaleString()}
                  </span>
                </td>

                {/* Invalid */}
                <td className="py-3.5 px-4 text-center">
                  {job.invalid_records > 0 ? (
                    <span className="inline-flex items-center gap-1 font-medium text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md text-[11px]">
                      <XCircle className="w-3 h-3" />
                      {job.invalid_records.toLocaleString()}
                    </span>
                  ) : (
                    <span className="text-slate-400 text-[11px]">0</span>
                  )}
                </td>

                {/* Duplicates */}
                <td className="py-3.5 px-4 text-center font-medium text-amber-600">
                  {job.duplicate_records > 0 ? (
                    <span className="bg-amber-50 px-2 py-0.5 rounded-md text-[11px]">
                      {job.duplicate_records}
                    </span>
                  ) : (
                    <span className="text-slate-400 text-[11px]">0</span>
                  )}
                </td>

                {/* Created Date */}
                <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{formatDate(job.created_at)}</span>
                  </div>
                </td>

                {/* Action */}
                <td className="py-3.5 px-5 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 group-hover:text-indigo-700 group-hover:translate-x-0.5 transition-all">
                    <span>View Details</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ImportHistory;
