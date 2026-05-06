import { Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './components/ui/Toast';
import DashboardPage from './pages/DashboardPage';
import KnowledgeGraphPage from './pages/KnowledgeGraphPage';
import MemoryLayersPage from './pages/MemoryLayersPage';
import AgentQueryPage from './pages/AgentQueryPage';
import ClaimsPage from './pages/ClaimsPage';

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/graph" element={<KnowledgeGraphPage />} />
        <Route path="/memory" element={<MemoryLayersPage />} />
        <Route path="/query" element={<AgentQueryPage />} />
        <Route path="/claims" element={<ClaimsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ToastProvider>
  );
}
