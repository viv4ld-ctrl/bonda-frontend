"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  fallbackTitle?: string;
};

type State = {
  hasError: boolean;
  message: string | null;
};

// Catches render-time exceptions inside the panel so a single failing card
// doesn't blank the whole page — important for mobile clients where viewport /
// timing differences exposed `Application error: a client-side exception has
// occurred` previously.
export class PanelErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message ?? String(error) };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Surface to the browser console so a remote-debugging session can pick it
    // up. We deliberately don't ship to telemetry — pre-product.
    // eslint-disable-next-line no-console
    console.error("PanelErrorBoundary caught:", error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="panelErrorFallback">
          <p className="panelErrorTitle">{this.props.fallbackTitle ?? "Something went wrong rendering this panel"}</p>
          {this.state.message ? <p className="panelErrorMessage">{this.state.message}</p> : null}
          <p className="panelErrorHint">
            Try refreshing. If it keeps happening, the cause is logged in the browser console.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
