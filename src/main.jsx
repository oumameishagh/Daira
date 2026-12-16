import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';
import App from './App.jsx';
import { registerServiceWorker } from './pwa.js';

createRoot(document.getElementById('root')).render(<App />);
registerServiceWorker();
