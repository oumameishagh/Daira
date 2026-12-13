import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';

function App() {
  return <h1 style={{ padding: 20, fontWeight: 600 }}>Daira <span style={{ color: 'var(--muted)', fontWeight: 400 }}>دائرة</span></h1>;
}

createRoot(document.getElementById('root')).render(<App />);
