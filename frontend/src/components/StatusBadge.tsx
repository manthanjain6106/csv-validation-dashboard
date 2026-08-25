import React from 'react';
import { CheckCircle2, XCircle, Clock, Loader2, AlertCircle } from 'lucide-react';
import type { JobStatus } from '../types';

interface StatusBadgeProps {
  status: JobStatus | 'Valid' | 'Invalid';
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const isSmall = size === 'sm';
  const sizeClasses = isSmall
    ? 'px-2 py-0.5 text-[11px]'
    : 'px-2.5 py-1 text-xs font-semibold';

  switch (status) {
    case 'Pending':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-amber-50 text-amber-700 border border-amber-200 ${sizeClasses}`}
        >
          <Clock className={isSmall ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          Pending
        </span>
      );

    case 'Processing':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 ${sizeClasses}`}
        >
          <Loader2 className={`animate-spin ${isSmall ? 'w-3 h-3' : 'w-3.5 h-3.5'}`} />
          Processing
        </span>
      );

    case 'Completed':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 ${sizeClasses}`}
        >
          <CheckCircle2 className={isSmall ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          Completed
        </span>
      );

    case 'Failed':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-rose-50 text-rose-700 border border-rose-200 ${sizeClasses}`}
        >
          <AlertCircle className={isSmall ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          Failed
        </span>
      );

    case 'Valid':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 ${sizeClasses}`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          Valid
        </span>
      );

    case 'Invalid':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full font-medium bg-rose-50 text-rose-700 border border-rose-200 ${sizeClasses}`}
        >
          <XCircle className="w-3.5 h-3.5 text-rose-600" />
          Invalid
        </span>
      );

    default:
      return (
        <span
          className={`inline-flex items-center rounded-full font-medium bg-slate-100 text-slate-700 border border-slate-200 ${sizeClasses}`}
        >
          {status}
        </span>
      );
  }
};

export default StatusBadge;
