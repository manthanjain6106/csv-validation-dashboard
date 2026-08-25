import type {
  HealthResponse,
  ImportJobDetail,
  ImportJobSummary,
  ImportRecord,
  ImportUploadResponse,
  PaginatedRecordsResult,
  RecordQueryParams,
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export class ApiError extends Error {
  status: number;
  detail?: string;

  constructor(message: string, status: number, detail?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorMessage = `Request failed with status ${response.status}`;
    let errorDetail: string | undefined;

    try {
      const errorJson = await response.json();
      if (errorJson && typeof errorJson === 'object' && errorJson.detail) {
        errorDetail = errorJson.detail;
        errorMessage = errorJson.detail;
      }
    } catch {
      // Non-JSON error body
    }

    throw new ApiError(errorMessage, response.status, errorDetail);
  }

  return response.json();
}

export const api = {
  /**
   * Health check
   */
  async checkHealth(): Promise<HealthResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/health`);
      return await handleResponse<HealthResponse>(response);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        throw err;
      }
      throw new ApiError(
        'Unable to connect to backend server. Ensure FastAPI is running on port 8000.',
        0
      );
    }
  },

  /**
   * Upload CSV file for background validation
   */
  async uploadCsv(file: File): Promise<ImportUploadResponse> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE_URL}/api/imports`, {
      method: 'POST',
      body: formData,
    });

    return handleResponse<ImportUploadResponse>(response);
  },

  /**
   * List all historical and current import jobs
   */
  async getImports(): Promise<ImportJobSummary[]> {
    const response = await fetch(`${API_BASE_URL}/api/imports`);
    return handleResponse<ImportJobSummary[]>(response);
  },

  /**
   * Get single import job details and summary metrics
   */
  async getImport(jobId: string): Promise<ImportJobDetail> {
    const response = await fetch(`${API_BASE_URL}/api/imports/${encodeURIComponent(jobId)}`);
    return handleResponse<ImportJobDetail>(response);
  },

  /**
   * Get paginated records belonging to a job with optional search and status filters
   */
  async getImportRecords(
    jobId: string,
    params: RecordQueryParams = {}
  ): Promise<PaginatedRecordsResult> {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set('page', params.page.toString());
    if (params.limit) searchParams.set('limit', params.limit.toString());
    if (params.search && params.search.trim()) searchParams.set('search', params.search.trim());
    if (params.status && params.status !== 'all') searchParams.set('status', params.status);

    const queryString = searchParams.toString();
    const url = `${API_BASE_URL}/api/imports/${encodeURIComponent(jobId)}/records${queryString ? `?${queryString}` : ''}`;

    const response = await fetch(url);
    const records = await handleResponse<ImportRecord[]>(response);

    // Extract pagination metadata from response headers
    const total = parseInt(response.headers.get('X-Total-Count') || `${records.length}`, 10);
    const page = parseInt(response.headers.get('X-Page') || `${params.page || 1}`, 10);
    const limit = parseInt(response.headers.get('X-Limit') || `${params.limit || 50}`, 10);
    const totalPages = parseInt(
      response.headers.get('X-Total-Pages') || `${Math.ceil(total / limit) || 1}`,
      10
    );

    return {
      records,
      total,
      page,
      limit,
      totalPages,
    };
  },

  /**
   * Download validated rows as CSV and trigger native browser file save
   */
  async downloadValidRecords(jobId: string, fallbackFilename?: string): Promise<void> {
    const url = `${API_BASE_URL}/api/imports/${encodeURIComponent(jobId)}/download`;
    const response = await fetch(url);

    if (!response.ok) {
      let errorMessage = 'Failed to download valid records';
      try {
        const errorJson = await response.json();
        if (errorJson.detail) errorMessage = errorJson.detail;
      } catch {
        // Non-JSON response
      }
      throw new ApiError(errorMessage, response.status);
    }

    // Try to extract filename from Content-Disposition header
    let filename = fallbackFilename ? `valid_${fallbackFilename}` : 'valid_records.csv';
    const disposition = response.headers.get('Content-Disposition');
    if (disposition && disposition.includes('filename=')) {
      const match = disposition.match(/filename="?([^"]+)"?/);
      if (match && match[1]) {
        filename = match[1];
      }
    }

    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
  },
};

export default api;
