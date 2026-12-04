import ReactDOM from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { App } from './App';
import { Lab } from './lab/Lab';
import { TweaksProvider } from './components/tweaks/TweaksContext';
import './index.css';
import './styles/tweaks.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <HashRouter>
    <Routes>
      <Route path="/lab" element={<Lab />} />
      <Route path="/lab/:id/*" element={<Lab />} />
      <Route
        path="*"
        element={
          <TweaksProvider>
            <App />
          </TweaksProvider>
        }
      />
    </Routes>
  </HashRouter>,
);
