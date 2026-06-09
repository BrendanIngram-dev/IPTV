import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('App crashed:', error, errorInfo);
    try { localStorage.setItem('streamos_crash_marker', 'true'); } catch {}
  }

  handleClearCache = async () => {
    localStorage.clear();
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          background: '#000',
          color: '#f3f3f3',
          fontFamily: "'Outfit', sans-serif",
          padding: '24px',
          textAlign: 'center',
          gap: '20px',
          position: 'relative'
        }}>
          <button
            onClick={() => {
              if ((window as any).electronAPI?.closeWindow) {
                (window as any).electronAPI.closeWindow();
              } else {
                window.close();
              }
            }}
            style={{
              position: 'absolute',
              top: '16px',
              right: '16px',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '10px',
              color: '#999',
              cursor: 'pointer',
              fontSize: '18px',
              transition: 'all 0.2s'
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.15)'; e.currentTarget.style.color = '#fff'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = '#999'; }}
            title="Close"
          >
            ✕
          </button>
          <div style={{ fontSize: '48px', marginBottom: '8px' }}>⚠️</div>
          <h1 style={{ fontSize: '22px', fontWeight: 600, margin: 0 }}>Something went wrong</h1>
          <p style={{ color: '#999', fontSize: '14px', maxWidth: '400px', margin: 0, lineHeight: 1.5 }}>
            The application failed to initialize, likely due to corrupt cached data.
          </p>
          <button
            onClick={this.handleClearCache}
            style={{
              padding: '12px 28px',
              background: 'rgba(255,255,255,0.1)',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: '10px',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'background 0.2s'
            }}
            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.2)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')}
          >
            Clear Cache &amp; Reload
          </button>
          {this.state.error && (
            <details style={{ color: '#666', fontSize: '12px', maxWidth: '400px', marginTop: '12px' }}>
              <summary style={{ cursor: 'pointer' }}>Error details</summary>
              <pre style={{ marginTop: '8px', whiteSpace: 'pre-wrap', textAlign: 'left', padding: '12px', background: 'rgba(255,255,255,0.03)', borderRadius: '8px' }}>
                {this.state.error.message}
                {this.state.error.stack}
              </pre>
            </details>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
