import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  message?: string;
  subMessage?: string;
  skeletonRows?: number;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Loading data...',
  subMessage,
  skeletonRows,
}) => {
  if (skeletonRows && skeletonRows > 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 animate-pulse">
        <div className="h-4 bg-slate-100 rounded w-1/4 mb-4"></div>
        {Array.from({ length: skeletonRows }).map((_, i) => (
          <div key={i} className="flex gap-4 items-center">
            <div className="h-4 bg-slate-100 rounded w-8"></div>
            <div className="h-4 bg-slate-100 rounded flex-1"></div>
            <div className="h-4 bg-slate-100 rounded w-24"></div>
            <div className="h-4 bg-slate-100 rounded w-16"></div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center shadow-xs">
      <div className="mx-auto w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-3">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
      <h3 className="text-sm font-semibold text-slate-800">{message}</h3>
      {subMessage && (
        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">{subMessage}</p>
      )}
    </div>
  );
};

export default LoadingState;
