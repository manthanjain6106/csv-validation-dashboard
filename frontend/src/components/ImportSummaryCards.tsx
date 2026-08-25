import React from 'react';
import { Database, CheckCircle2, XCircle, Copy, Activity } from 'lucide-react';
import type { ImportJobDetail } from '../types';
import { StatusBadge } from './StatusBadge';

interface ImportSummaryCardsProps {
  job: ImportJobDetail;
}

export const ImportSummaryCards: React.FC<ImportSummaryCardsProps> = ({ job }) => {
  const validPercentage =
    job.total_records > 0
      ? Math.round((job.valid_records / job.total_records) * 100)
      : 0;

  const invalidPercentage =
    job.total_records > 0
      ? Math.round((job.invalid_records / job.total_records) * 100)
      : 0;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
      {/* Card 1: Total Records */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Total Records
          </span>
          <div className="p-1.5 bg-slate-100 text-slate-600 rounded-lg">
            <Database className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {job.total_records.toLocaleString()}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Data rows parsed</p>
        </div>
      </div>

      {/* Card 2: Valid Records */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-emerald-100 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
            Valid
          </span>
          <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 tracking-tight">
            {job.valid_records.toLocaleString()}
          </div>
          <p className="text-[11px] text-emerald-700/80 font-medium mt-1">
            {validPercentage}% pass rate
          </p>
        </div>
      </div>

      {/* Card 3: Invalid Records */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-rose-100 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider">
            Invalid
          </span>
          <div className="p-1.5 bg-rose-50 text-rose-600 rounded-lg">
            <XCircle className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl sm:text-3xl font-extrabold text-rose-600 tracking-tight">
            {job.invalid_records.toLocaleString()}
          </div>
          <p className="text-[11px] text-rose-700/80 font-medium mt-1">
            {invalidPercentage}% with errors
          </p>
        </div>
      </div>

      {/* Card 4: Duplicate Records */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-amber-100 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider">
            Duplicates
          </span>
          <div className="p-1.5 bg-amber-50 text-amber-600 rounded-lg">
            <Copy className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl sm:text-3xl font-extrabold text-amber-600 tracking-tight">
            {job.duplicate_records.toLocaleString()}
          </div>
          <p className="text-[11px] text-amber-700/80 font-medium mt-1">In-file duplicate emails</p>
        </div>
      </div>

      {/* Card 5: Lifecycle Status */}
      <div className="col-span-2 sm:col-span-1 bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Job Status
          </span>
          <div className="p-1.5 bg-slate-100 text-slate-600 rounded-lg">
            <Activity className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3 flex flex-col items-start gap-1">
          <StatusBadge status={job.status} />
          {job.completed_at ? (
            <p className="text-[11px] text-slate-400 mt-1">
              Finished: {new Date(job.completed_at).toLocaleTimeString()}
            </p>
          ) : (
            <p className="text-[11px] text-slate-400 mt-1">
              Started: {new Date(job.created_at).toLocaleTimeString()}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default ImportSummaryCards;
