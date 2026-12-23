import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/source-serif-4';
import './site/site.css';
import './site/path-popover-fix.css';
import './site/worldMap.css';
import { Site } from './site/Site';
import { installOverscrollGuard } from './site/overscrollGuard';

installOverscrollGuard();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Site />
  </StrictMode>,
);
