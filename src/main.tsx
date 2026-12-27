import { createRoot } from 'react-dom/client';
import { App } from './ui/App.tsx';
import './styles.css';

declare const __DEMO__: boolean;

createRoot(document.getElementById('root')!).render(<App />);

if (!__DEMO__ && 'serviceWorker' in navigator)
  void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
