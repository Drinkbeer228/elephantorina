import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/source-serif-4';
import './site/site.css';
import './site/path-popover-fix.css';
import { Site } from './site/Site';
import { SceneErrorBoundary } from './site/SceneErrorBoundary';
import { installOverscrollGuard } from './site/overscrollGuard';
import { installTapFeedback } from './site/tapFeedback';
import { installUiClickSounds } from './site/sound';
import { initPwa } from './site/pwa';

try {
  installOverscrollGuard();
} catch (err) {
  console.error('[overscrollGuard]', err);
}

try {
  installTapFeedback();
} catch (err) {
  console.error('[tapFeedback]', err);
}

try {
  installUiClickSounds();
} catch (err) {
  console.error('[uiSounds]', err);
}

try {
  initPwa();
} catch (err) {
  console.error('[pwa]', err);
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
