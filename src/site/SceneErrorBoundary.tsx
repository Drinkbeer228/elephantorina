import { Component, type ErrorInfo, type ReactNode } from 'react';
import { getLang, translate, type Lang } from './i18n';

interface SceneErrorBoundaryProps {
  children: ReactNode;
  scope: 'page' | 'scene';
  lang?: Lang;
}

interface SceneErrorBoundaryState {
  error: Error | null;
}

/**
 * Lightweight diagnostic boundary so runtime errors inside the route or decorative
 * river/savanna SVG never collapse into a silent blank white screen.
 */
export class SceneErrorBoundary extends Component<SceneErrorBoundaryProps, SceneErrorBoundaryState> {
  override state: SceneErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): SceneErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Keep a concise console diagnostic for dev/preview inspection without spamming telemetry.
    console.error(`[SceneErrorBoundary:${this.props.scope}]`, error, info.componentStack);
  }

  private handleRetry = (): void => {
    this.setState({ error: null });
  };

  private handleReload = (): void => {
    if (typeof window !== 'undefined') window.location.reload();
  };

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    const lang = this.props.lang ?? getLang();
    const isScene = this.props.scope === 'scene';
    const title = translate(lang, isScene ? 'errorBoundary.sceneTitle' : 'errorBoundary.pageTitle');
    const subtitle = translate(lang, isScene ? 'errorBoundary.sceneSub' : 'errorBoundary.pageSub');

    return (
      <div
        className={`scene-error-box${isScene ? ' is-scene' : ' is-page'}`}
        role="alert"
        data-error-boundary={this.props.scope}
      >
        <div className="scene-error-card">
          <p className="scene-error-title">{title}</p>
          <p className="scene-error-sub">{subtitle}</p>
          <code className="scene-error-detail">
            {error.name}: {error.message || translate(lang, 'errorBoundary.unknown')}
          </code>
          <div className="scene-error-actions">
            <button type="button" className="scene-error-btn" onClick={this.handleRetry}>
              {translate(lang, 'errorBoundary.retry')}
            </button>
            <button type="button" className="scene-error-btn primary" onClick={this.handleReload}>
              {translate(lang, 'errorBoundary.reload')}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
