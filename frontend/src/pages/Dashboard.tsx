import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../services/api';
import type { ImportJobSummary } from '../types';
import { FileUploader } from '../components/FileUploader';
import { ImportHistory } from '../components/ImportHistory';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';
import { Sparkles } from 'lucide-react';

interface DashboardProps {
  onNavigateToJob: (jobId: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigateToJob }) => {
  const [imports, setImports] = useState<ImportJobSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchImports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getImports();
      setImports(data);
    } catch (err: any) {
      setError(
        err.message || 'Failed to load import job history. Please verify the backend service.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchImports();
  }, [fetchImports]);

  const handleUpload = async (file: File) => {
    setIsUploading(true);
    try {
      const result = await api.uploadCsv(file);
      // Immediately navigate to the real job ID results screen
      onNavigateToJob(result.job_id);
    } catch (err: any) {
      setIsUploading(false);
      throw err;
    }
  };

  // Calculate total aggregate stats across historical imports
  const totalJobs = imports.length;
  const totalRowsProcessed = imports.reduce((acc, job) => acc + (job.total_records || 0), 0);
  const totalValidRows = imports.reduce((acc, job) => acc + (job.valid_records || 0), 0);

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Hero Welcome & Analytics Overview */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 shadow-xl relative overflow-hidden border border-slate-800">
        <div className="absolute right-0 top-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 mb-3">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>High-Throughput CSV Ingestion & Validation</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Customer CSV Validation Engine
          </h1>
          <p className="mt-2 text-slate-300 text-xs sm:text-sm leading-relaxed max-w-2xl">
            Upload raw customer datasets to perform asynchronous format validation, phone and email integrity checks, and in-file duplicate detection.
          </p>

          {/* Quick Metrics Bar */}
          {totalJobs > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-800/80 grid grid-cols-3 gap-4 max-w-lg">
              <div>
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Total Jobs
                </span>
                <p className="text-xl font-bold text-white mt-0.5">{totalJobs}</p>
              </div>
              <div>
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Rows Processed
                </span>
                <p className="text-xl font-bold text-indigo-300 mt-0.5">
                  {totalRowsProcessed.toLocaleString()}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Valid Records
                </span>
                <p className="text-xl font-bold text-emerald-400 mt-0.5">
                  {totalValidRows.toLocaleString()}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* File Upload Section */}
      <section aria-label="CSV File Upload">
        <FileUploader onUpload={handleUpload} isUploading={isUploading} />
      </section>

      {/* Import History Section */}
      <section aria-label="Import History">
        {error ? (
          <ErrorState
            title="Failed to Load History"
            message={error}
            onRetry={fetchImports}
          />
        ) : loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="h-5 bg-slate-100 rounded w-48 animate-pulse"></div>
              <div className="h-8 bg-slate-100 rounded w-24 animate-pulse"></div>
            </div>
            <LoadingState message="Fetching import history from database..." skeletonRows={4} />
          </div>
        ) : imports.length === 0 ? (
          <EmptyState
            type="history"
            title="No Import Jobs Yet"
            description="Upload a customer CSV dataset using the dropzone above to begin validation."
          />
        ) : (
          <ImportHistory
            imports={imports}
            loading={loading}
            onRefresh={fetchImports}
            onSelectJob={onNavigateToJob}
          />
        )}
      </section>
    </div>
  );
};

export default Dashboard;
