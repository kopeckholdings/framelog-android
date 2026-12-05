import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Download, RotateCcw, Trash2 } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  confirmReset: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    confirmReset: false,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error details are captured in state for user recovery.
  }

  private handleExportRaw = () => {
    try {
      const raw = window.localStorage.getItem('framelog_library_v1') || '{}';
      const blob = new Blob([raw], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `framelog-recovery-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      // Ignore if download fails
    }
  };

  private handleResetAndReload = () => {
    try {
      window.localStorage.removeItem('framelog_library_v1');
      window.localStorage.removeItem('framelog_release_alerts_v1');
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#0C0E13] text-[#F1F5F9] flex items-center justify-center p-6 pt-[calc(1.5rem+var(--app-safe-top))] pb-[calc(1.5rem+var(--app-safe-bottom))]">
        <div className="max-w-md w-full rounded-xl bg-[#131720] border border-[#232938] p-6 space-y-5 shadow-2xl">
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="w-6 h-6 text-amber-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <h1 className="font-display text-lg font-bold text-[#F8FAFC]">
                FrameLog could not render this screen
              </h1>
              <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                {this.state.errorMessage}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-amber-400 text-[#0C0E13] rounded-lg hover:bg-amber-300"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reload App</span>
            </button>

            <button
              type="button"
              onClick={this.handleExportRaw}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#181D29] text-[#E2E8F0] border border-[#262E40] rounded-lg hover:bg-[#212838]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export Saved Data</span>
            </button>

            {!this.state.confirmReset ? (
              <button
                type="button"
                onClick={() => this.setState({ confirmReset: true })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-400 bg-[#181D29] border border-red-500/25 rounded-lg hover:bg-red-950/40"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Local Cache</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-500"
              >
                <span>Confirm Reset &amp; Reload</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
