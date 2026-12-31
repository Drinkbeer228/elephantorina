import { Component, type ErrorInfo, type ReactNode } from 'react';
import { getLang, translate, type Lang } from './i18n';
import { resetFailedLazyModules } from './lazyRetry';
import { isChunkLoadError } from './pwaModel';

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

  override componentWillUnmount(): void {
    if (this.state.error) {
      resetFailedLazyModules();
    }
  }

  private handleRetry = (): void => {
    const { error } = this.state;
    const isChunkErr = this.props.scope !== 'scene' && isChunkLoadError(error);
    const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
    // Браузер кеширует отклонённый URL в ES Module Map до перезагрузки документа:
    // при возвращении сети reload() сбрасывает этот кеш и сразу открывает текущий hash-маршрут.
    if (isChunkErr && isOnline && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    resetFailedLazyModules();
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
    const isChunkErr = !isScene && isChunkLoadError(error);
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

    const title = isScene
      ? translate(lang, 'errorBoundary.sceneTitle')
      : isChunkErr
        ? translate(lang, isOffline ? 'errorBoundary.chunkOfflineTitle' : 'errorBoundary.chunkOnlineTitle')
        : translate(lang, 'errorBoundary.pageTitle');
    const subtitle = isScene
      ? translate(lang, 'errorBoundary.sceneSub')
      : isChunkErr
        ? translate(lang, isOffline ? 'errorBoundary.chunkOfflineSub' : 'errorBoundary.chunkOnlineSub')
        : translate(lang, 'errorBoundary.pageSub');

    return (
      <div
        className={`scene-error-box${isScene ? ' is-scene' : ' is-page'}`}
        role="alert"
        data-error-boundary={this.props.scope}
        data-error-kind={isChunkErr ? (isOffline ? 'chunk-offline' : 'chunk-online') : 'runtime'}
      >
        <div className="scene-error-card">
          <p className="scene-error-title">{title}</p>
          <p className="scene-error-sub">{subtitle}</p>
          {!isChunkErr && (
            <code className="scene-error-detail">
              {error.name}: {error.message || translate(lang, 'errorBoundary.unknown')}
            </code>
          )}
          <div className="scene-error-actions">
            <button type="button" className="scene-error-btn" onClick={this.handleRetry} data-testid="error-boundary-retry">
              {translate(lang, 'errorBoundary.retry')}
            </button>
            <button type="button" className="scene-error-btn primary" onClick={this.handleReload} data-testid="error-boundary-reload">
              {translate(lang, 'errorBoundary.reload')}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
