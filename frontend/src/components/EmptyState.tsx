import React from 'react';
import { FileSpreadsheet, Search, UploadCloud } from 'lucide-react';

interface EmptyStateProps {
  type?: 'history' | 'search' | 'records';
  title?: string;
  description?: string;
  actionText?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  type = 'history',
  title,
  description,
  actionText,
  onAction,
}) => {
  let defaultIcon = <FileSpreadsheet className="w-8 h-8 text-slate-400" />;
  let defaultTitle = 'No data available';
  let defaultDescription = 'There are no records to display at this time.';

  if (type === 'history') {
    defaultIcon = <UploadCloud className="w-8 h-8 text-indigo-500" />;
    defaultTitle = 'No imports yet';
    defaultDescription = 'Upload your first customer CSV file above to start asynchronous validation.';
  } else if (type === 'search') {
    defaultIcon = <Search className="w-8 h-8 text-slate-400" />;
    defaultTitle = 'No matching records found';
    defaultDescription = 'Try adjusting your search query or status filter criteria.';
  } else if (type === 'records') {
    defaultIcon = <FileSpreadsheet className="w-8 h-8 text-slate-400" />;
    defaultTitle = 'No records in this job';
    defaultDescription = 'The uploaded CSV did not contain any data rows.';
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center shadow-xs">
      <div className="mx-auto w-14 h-14 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-center mb-4 shadow-xs">
        {defaultIcon}
      </div>
      <h3 className="text-sm sm:text-base font-bold text-slate-800">
        {title || defaultTitle}
      </h3>
      <p className="text-xs sm:text-sm text-slate-500 max-w-sm mx-auto mt-1.5 leading-relaxed">
        {description || defaultDescription}
      </p>

      {actionText && onAction && (
        <div className="mt-5">
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors shadow-xs"
          >
            {actionText}
          </button>
        </div>
      )}
    </div>
  );
};

export default EmptyState;
