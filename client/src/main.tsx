import { Component, type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AppProvider } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import { AiProvider } from './context/AiContext';
import './index.css';

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="panel m-8">
        <h1 className="text-xl font-bold">Something went wrong</h1>
        <p className="muted my-3">Reload the page. Saved data is not affected.</p>
        <button className="btn" onClick={() => location.assign('/')}>Reload</button>
      </div>
    );
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <AppProvider>
          <AiProvider>
            <BrowserRouter><App /></BrowserRouter>
          </AiProvider>
        </AppProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>,
);
