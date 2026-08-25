import { useEffect, useState, useCallback } from 'react';
import { api } from './services/api';
import type { HealthResponse } from './types';
import { Dashboard } from './pages/Dashboard';
import { ImportDetails } from './pages/ImportDetails';
import { FileSpreadsheet, RefreshCw } from 'lucide-react';

export function App() {
  // Navigation State
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);

  // Backend Health State
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(true);

  // Parse path on initial load and handle browser back/forward buttons
  const parseCurrentRoute = useCallback(() => {
    const path = window.location.pathname;
    const match = path.match(/^\/imports\/([a-zA-Z0-9-]+)/);
    if (match && match[1]) {
      setCurrentJobId(match[1]);
    } else {
      setCurrentJobId(null);
    }
  }, []);

  useEffect(() => {
    parseCurrentRoute();

    const handlePopState = () => {
      parseCurrentRoute();
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [parseCurrentRoute]);

  const navigateToJob = (jobId: string) => {
    setCurrentJobId(jobId);
    window.history.pushState({}, '', `/imports/${jobId}`);
  };

  const navigateToDashboard = () => {
    setCurrentJobId(null);
    window.history.pushState({}, '', '/');
  };

  // Check Backend Health
  const fetchHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const data = await api.checkHealth();
      setHealth(data);
    } catch {
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
    // Re-check health every 30 seconds
    const timer = setInterval(fetchHealth, 30000);
    return () => clearInterval(timer);
  }, [fetchHealth]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans antialiased">
      {/* Top Navbar */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Logo & Title */}
          <button
            onClick={navigateToDashboard}
            className="flex items-center gap-3 text-left hover:opacity-90 transition-opacity focus:outline-none"
          >
            <div className="p-2 bg-indigo-600 rounded-xl text-white shadow-md shadow-indigo-200 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
                  CSV Validation Engine
                </span>
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                  v1.0
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium hidden xs:block">
                OnePrism Technical Assessment
              </p>
            </div>
          </button>

          {/* Right Navigation & Status Controls */}
          <div className="flex items-center gap-3">
            {currentJobId && (
              <button
                type="button"
                onClick={navigateToDashboard}
                className="hidden sm:inline-flex items-center px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors"
              >
                Dashboard
              </button>
            )}

            {/* Backend Health Status Pill */}
            <div className="flex items-center gap-2">
              <div
                className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border bg-white shadow-xs"
                title="Real-time FastAPI Backend Status"
              >
                <span className="text-slate-400 font-medium hidden sm:inline">Backend:</span>
                {healthLoading ? (
                  <span className="flex items-center gap-1.5 text-amber-600">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    Checking...
                  </span>
                ) : health?.status === 'ok' ? (
                  <span className="flex items-center gap-1.5 text-emerald-600">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    Online
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-rose-600">
                    <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                    Offline
                  </span>
                )}
              </div>

              <button
                onClick={fetchHealth}
                disabled={healthLoading}
                title="Refresh backend status"
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 transition-colors disabled:opacity-50 shadow-xs"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${healthLoading ? 'animate-spin text-indigo-600' : ''}`}
                />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Page Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {currentJobId ? (
          <ImportDetails jobId={currentJobId} onBack={navigateToDashboard} />
        ) : (
          <Dashboard onNavigateToJob={navigateToJob} />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500 mt-auto">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>CSV Data Import & Validation Dashboard &bull; Technical Assessment</span>
          <span className="text-slate-400">FastAPI &bull; SQLite &bull; React &bull; Tailwind CSS</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
