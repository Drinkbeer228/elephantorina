import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import './site/site.css';
import { Site } from './site/Site';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Site />
  </StrictMode>,
);
