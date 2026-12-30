import React, { Component, Suspense } from "react";
import { RefreshCw } from "lucide-react";
import Button from "./ui/Button";
import EmptyState from "./ui/EmptyState";
import Spinner from "./ui/Spinner";

// Wraps pages whose code is downloaded when first opened: a spinner while it loads, and
// a way out if it cannot (offline, or a new version was published since the site was opened).
class LoadBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    const { children, className = "py-20" } = this.props;
    if (this.state.failed) {
      return (
        <div role="alert">
          <EmptyState
            icon={RefreshCw}
            title="This page could not be loaded"
            description="Check your internet connection, then reload."
            action={<Button onClick={() => window.location.reload()}>Reload</Button>}
          />
        </div>
      );
    }
    return <Suspense fallback={<Spinner className={className} />}>{children}</Suspense>;
  }
}

export default LoadBoundary;
