import { Component, type ReactNode } from "react";

/** Keeps one broken page from blanking the whole app: shows the error and a way back. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="p-6">
        <div className="card max-w-lg p-6">
          <h1 className="text-lg font-semibold">This page hit a problem</h1>
          <p className="mt-2 break-words text-sm text-soft">{this.state.error.message || "Something went wrong while showing this page."} Your data is safe; nothing was changed.</p>
          <div className="mt-4 flex gap-2">
            <a href="/" className="inline-flex min-h-10 items-center rounded-lg bg-ink px-4 text-sm font-semibold text-bg">
              Go to Overview
            </a>
            <button type="button" onClick={() => location.reload()} className="inline-flex min-h-10 items-center rounded-lg border border-line px-4 text-sm font-semibold">
              Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
