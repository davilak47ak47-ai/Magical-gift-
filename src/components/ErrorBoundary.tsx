import React from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
  isPermissionError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isPermissionError: false,
    };
  }

  static getDerivedStateFromError(error: unknown): State {
    const raw = error instanceof Error ? error.message : String(error);
    let parsedError = raw;
    let isPerm = raw.toLowerCase().includes('permission') || raw.toLowerCase().includes('insufficient');
    try {
      const obj = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (obj && typeof obj.error === 'string') {
        parsedError = obj.error;
        if (obj.error.toLowerCase().includes('permission') || obj.error.toLowerCase().includes('insufficient')) {
          isPerm = true;
        }
      }
    } catch {
      // Plain error message
    }
    return {
      hasError: true,
      message: parsedError || 'An unexpected error interrupted this workspace view.',
      isPermissionError: isPerm,
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('Moja ErrorBoundary caught error:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="luxury-damask-bg flex min-h-screen items-center justify-center p-6 text-[var(--t-text)]">
        <div className="vellum-card w-full max-w-lg rounded-3xl border border-[var(--t-gold)] p-7 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/50 bg-amber-500/10 text-amber-600 dark:text-amber-300">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
            {this.state.isPermissionError
              ? 'Account Isolation & Access Check'
              : 'Something Interrupted This Screen'}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--t-text-muted)]">
            {this.state.isPermissionError
              ? 'This action was blocked by private account ownership rules. Please verify you are signed in with your verified Google account.'
              : this.state.message}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '', isPermissionError: false })}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Try Recovering View</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--t-accent)] px-5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-sm hover:opacity-90"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Reload Moja</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
