import React, { useEffect, useState, useCallback, useRef } from 'react';
import { api } from '../services/api';
import type { ImportJobDetail, ImportRecord } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { ImportSummaryCards } from '../components/ImportSummaryCards';
import { SearchFilter } from '../components/SearchFilter';
import { ValidationTable } from '../components/ValidationTable';
import { Pagination } from '../components/Pagination';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';
import {
  ArrowLeft,
  Download,
  Calendar,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';

interface ImportDetailsProps {
  jobId: string;
  onBack: () => void;
}

export const ImportDetails: React.FC<ImportDetailsProps> = ({ jobId, onBack }) => {
  // Job state
  const [job, setJob] = useState<ImportJobDetail | null>(null);
  const [jobLoading, setJobLoading] = useState<boolean>(true);
  const [jobError, setJobError] = useState<string | null>(null);

  // Records state
  const [records, setRecords] = useState<ImportRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState<boolean>(false);
  const [recordsError, setRecordsError] = useState<string | null>(null);

  // Query & pagination state
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'valid' | 'invalid'>('all');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(50);
  const [totalFilteredRecords, setTotalFilteredRecords] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);

  // Download state
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const pollIntervalRef = useRef<number | null>(null);

  // 1. Fetch Job Metadata
  const fetchJob = useCallback(
    async (isPolling = false) => {
      if (!isPolling) setJobLoading(true);
      setJobError(null);
      try {
        const data = await api.getImport(jobId);
        setJob(data);

        // Stop polling if completed or failed
        if (data.status === 'Completed' || data.status === 'Failed') {
          if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
          }
        }
        return data;
      } catch (err: any) {
        setJobError(err.message || 'Failed to load import job details.');
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
        }
        return null;
      } finally {
        if (!isPolling) setJobLoading(false);
      }
    },
    [jobId]
  );

  // 2. Fetch Records with search & status filters
  const fetchRecords = useCallback(async () => {
    setRecordsLoading(true);
    setRecordsError(null);
    try {
      const result = await api.getImportRecords(jobId, {
        page,
        limit: pageSize,
        search,
        status: statusFilter,
      });

      setRecords(result.records);
      setTotalFilteredRecords(result.total);
      setTotalPages(result.totalPages);
    } catch (err: any) {
      setRecordsError(err.message || 'Failed to fetch records for this import.');
    } finally {
      setRecordsLoading(false);
    }
  }, [jobId, page, pageSize, search, statusFilter]);

  // Initial load and polling loop setup
  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      const initialJob = await fetchJob(false);
      if (initialJob && isMounted) {
        // If job is in Pending or Processing, start polling every 1 second
        if (initialJob.status === 'Pending' || initialJob.status === 'Processing') {
          pollIntervalRef.current = window.setInterval(() => {
            fetchJob(true);
          }, 1000);
        }
      }
    };

    init();

    return () => {
      isMounted = false;
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [fetchJob]);

  // Refetch records when filters/pagination change or when job reaches Completed
  useEffect(() => {
    if (job) {
      fetchRecords();
    }
  }, [job?.status, fetchRecords]);

  // Reset to page 1 whenever search or statusFilter changes
  const handleSearchChange = (newSearch: string) => {
    setSearch(newSearch);
    setPage(1);
  };

  const handleStatusFilterChange = (newStatus: 'all' | 'valid' | 'invalid') => {
    setStatusFilter(newStatus);
    setPage(1);
  };

  const handleDownloadValid = async () => {
    if (!job || job.valid_records === 0) return;
    setIsDownloading(true);
    setDownloadError(null);
    try {
      await api.downloadValidRecords(job.job_id, job.filename);
    } catch (err: any) {
      setDownloadError(err.message || 'Failed to download valid records.');
    } finally {
      setIsDownloading(false);
    }
  };

  const formatDate = (dateStr: string): string => {
    try {
      return new Date(dateStr).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  if (jobLoading) {
    return (
      <div className="space-y-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </button>
        <LoadingState message="Loading import job details..." />
      </div>
    );
  }

  if (jobError || !job) {
    return (
      <div className="space-y-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </button>
        <ErrorState
          title="Import Job Not Found"
          message={jobError || 'The requested import job does not exist.'}
          onRetry={() => fetchJob(false)}
        />
      </div>
    );
  }

  const isProcessing = job.status === 'Pending' || job.status === 'Processing';

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Navigation & Action Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-start gap-4">
          <button
            type="button"
            onClick={onBack}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors shrink-0"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                {job.filename}
              </h1>
              <StatusBadge status={job.status} />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-slate-500">
              <span className="font-mono text-slate-400">ID: {job.job_id}</span>
              <span>&bull;</span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                Uploaded: {formatDate(job.created_at)}
              </span>
            </div>
          </div>
        </div>

        {/* Header Action Button: Download */}
        <div className="flex items-center gap-2.5 self-end md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              fetchJob(false);
              fetchRecords();
            }}
            title="Refresh job data"
            className="p-2.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors shadow-xs"
          >
            <RefreshCw className={`w-4 h-4 ${jobLoading ? 'animate-spin text-indigo-600' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleDownloadValid}
            disabled={isProcessing || job.valid_records === 0 || isDownloading}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-xs sm:text-sm rounded-xl shadow-xs hover:shadow transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            title={
              job.valid_records === 0
                ? 'No valid records to export'
                : 'Download clean CSV with valid rows'
            }
          >
            {isDownloading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download Valid CSV ({job.valid_records})</span>
              </>
            )}
          </button>
        </div>
      </div>

      {downloadError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between gap-3 text-rose-700 text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{downloadError}</span>
          </div>
          <button
            onClick={() => setDownloadError(null)}
            className="text-xs font-semibold text-rose-800 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Processing State Banner */}
      {isProcessing && (
        <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-2xl flex items-center justify-between gap-4 text-indigo-900">
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-600 shrink-0" />
            <div>
              <p className="font-bold text-xs sm:text-sm">
                Asynchronous Background Validation in Progress...
              </p>
              <p className="text-xs text-indigo-700 mt-0.5">
                The server is validating each customer row. Real-time updates poll automatically.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono bg-indigo-100/80 px-2.5 py-1 rounded-md text-indigo-800 shrink-0">
            {job.status}
          </span>
        </div>
      )}

      {/* Failed Job Banner */}
      {job.status === 'Failed' && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-rose-900">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-xs sm:text-sm">Import Job Failed</p>
            <p className="text-xs text-rose-700 mt-0.5">
              {job.error_message || 'An unexpected error occurred during CSV parsing.'}
            </p>
          </div>
        </div>
      )}

      {/* 5 Summary Metric Cards */}
      <ImportSummaryCards job={job} />

      {/* Record Explorer & Table Section */}
      <section className="space-y-4" aria-label="Customer Record Explorer">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Customer Records Explorer</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Inspect original row values, validation outcomes, and detailed failure reasons.
            </p>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <SearchFilter
          search={search}
          onSearchChange={handleSearchChange}
          statusFilter={statusFilter}
          onStatusFilterChange={handleStatusFilterChange}
          totalCounts={{
            all: job.total_records,
            valid: job.valid_records,
            invalid: job.invalid_records,
          }}
        />

        {/* Records Table / Empty / Loading States */}
        {recordsLoading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <LoadingState message="Fetching records..." skeletonRows={6} />
          </div>
        ) : recordsError ? (
          <ErrorState
            title="Failed to Load Records"
            message={recordsError}
            onRetry={fetchRecords}
          />
        ) : records.length === 0 ? (
          search || statusFilter !== 'all' ? (
            <EmptyState
              type="search"
              title="No Matching Records"
              description={`No customer records matched your query "${search}" with filter "${statusFilter}".`}
              actionText="Reset Filters"
              onAction={() => {
                setSearch('');
                setStatusFilter('all');
              }}
            />
          ) : (
            <EmptyState
              type="records"
              title="No Records Found"
              description="This import job does not contain any data rows."
            />
          )
        ) : (
          <div className="space-y-2">
            <ValidationTable records={records} />
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalRecords={totalFilteredRecords}
              pageSize={pageSize}
              onPageChange={(newPage) => setPage(newPage)}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                setPage(1);
              }}
            />
          </div>
        )}
      </section>
    </div>
  );
};

export default ImportDetails;
