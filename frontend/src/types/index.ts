export type JobStatus = 'Pending' | 'Processing' | 'Completed' | 'Failed';

export interface ImportJobSummary {
  id: number;
  job_id: string;
  filename: string;
  file_size: number;
  status: JobStatus;
  total_records: number;
  valid_records: number;
  invalid_records: number;
  duplicate_records: number;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

export type ImportJobDetail = ImportJobSummary;

export interface ImportRecord {
  id: number;
  job_id: string;
  row_number: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  city: string | null;
  is_valid: boolean;
  validation_reasons: string[] | null;
}

export interface ImportUploadResponse {
  job_id: string;
  status: JobStatus;
  filename: string;
  message?: string;
}

export interface PaginatedRecordsResult {
  records: ImportRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface HealthResponse {
  status: string;
}

export interface RecordQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'all' | 'valid' | 'invalid';
}
