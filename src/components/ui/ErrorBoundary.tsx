import { Component } from 'react';

// A bug in one screen shows a message there, instead of leaving the whole app blank.
export default class ErrorBoundary extends Component<
  { children?: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="wide">
        <p className="err">⚠️ משהו השתבש במסך הזה.</p>
        <div className="orgfilter">
          <button type="button" onClick={() => window.location.reload()}>
            רענון
          </button>
        </div>
      </section>
    );
  }
}
