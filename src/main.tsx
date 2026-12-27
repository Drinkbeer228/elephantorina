import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/source-serif-4';
import './site/site.css';
import './site/path-popover-fix.css';
import './site/worldMap.css';
import { Site } from './site/Site';
import { SceneErrorBoundary } from './site/SceneErrorBoundary';
import { installOverscrollGuard } from './site/overscrollGuard';

try {
  installOverscrollGuard();
} catch (err) {
  console.error('[overscrollGuard]', err);
}

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <StrictMode>
      <SceneErrorBoundary scope="page">
        <Site />
      </SceneErrorBoundary>
    </StrictMode>,
  );
}
