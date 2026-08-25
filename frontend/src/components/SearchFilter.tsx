import React from 'react';
import { Search, X, Filter } from 'lucide-react';

interface SearchFilterProps {
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: 'all' | 'valid' | 'invalid';
  onStatusFilterChange: (status: 'all' | 'valid' | 'invalid') => void;
  totalCounts?: {
    all: number;
    valid: number;
    invalid: number;
  };
}

export const SearchFilter: React.FC<SearchFilterProps> = ({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  totalCounts,
}) => {
  return (
    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
      {/* Search Input */}
      <div className="relative flex-1">
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
          <Search className="w-4 h-4" />
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by name, email, phone, company, or city..."
          className="w-full pl-9 pr-8 py-2 bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-lg text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none transition-colors"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600"
            title="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg shrink-0">
        <div className="hidden sm:flex items-center gap-1 pl-2 pr-1 text-slate-400 text-xs font-medium">
          <Filter className="w-3 h-3" />
          <span>Filter:</span>
        </div>

        <button
          type="button"
          onClick={() => onStatusFilterChange('all')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 ${
            statusFilter === 'all'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
          }`}
        >
          <span>All</span>
          {totalCounts && (
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                statusFilter === 'all'
                  ? 'bg-slate-100 text-slate-700'
                  : 'bg-slate-200/70 text-slate-600'
              }`}
            >
              {totalCounts.all}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onStatusFilterChange('valid')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 ${
            statusFilter === 'valid'
              ? 'bg-white text-emerald-700 shadow-xs'
              : 'text-slate-600 hover:text-emerald-700 hover:bg-white/50'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span>Valid</span>
          {totalCounts && (
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                statusFilter === 'valid'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-slate-200/70 text-slate-600'
              }`}
            >
              {totalCounts.valid}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onStatusFilterChange('invalid')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 ${
            statusFilter === 'invalid'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-rose-700 hover:bg-white/50'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-rose-500"></span>
          <span>Invalid</span>
          {totalCounts && (
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                statusFilter === 'invalid'
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : 'bg-slate-200/70 text-slate-600'
              }`}
            >
              {totalCounts.invalid}
            </span>
          )}
        </button>
      </div>
    </div>
  );
};

export default SearchFilter;
