import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText, Layers2, Network, AlertTriangle, Brain, Zap,
  Clock, ArrowRight, XCircle, RotateCcw, Plus
} from 'lucide-react';
import { api } from '../lib/api';
import { Layout } from '../components/Layout';
import { Card, CardBody, StatCard } from '../components/ui/Card';
import { PageLoading } from '../components/ui/Loading';
import { EmptyState } from '../components/ui/EmptyState';
import { StateBadge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Input, Textarea } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <XCircle className="w-10 h-10 text-red-400" />
      <p className="text-sm text-gray-600">{message}</p>
      <button onClick={onRetry} className="btn-secondary text-sm">
        <RotateCcw className="w-4 h-4 mr-1.5" /> Retry
      </button>
    </div>
  );
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function IngestModal({ open, onClose, onSuccess }) {
  const { addToast } = useToast();
  const [form, setForm] = useState({ title: '', source_path: '', content: '', frontmatter: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  function validate() {
    const e = {};
    if (!form.title.trim()) e.title = 'Title is required';
    if (!form.content.trim()) e.content = 'Content is required';
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      let frontmatter = {};
      if (form.frontmatter.trim()) {
        try { frontmatter = JSON.parse(form.frontmatter); } catch { setErrors(prev => ({ ...prev, frontmatter: 'Invalid JSON' })); setLoading(false); return; }
      }
      const res = await api.post('/ingest', {
        title: form.title.trim(),
        source_path: form.source_path.trim() || undefined,
        content: form.content.trim(),
        frontmatter,
      });
      addToast(`Ingested "${res.data.document.title}" — ${res.data.chunks_created} chunks created`, 'success');
      setForm({ title: '', source_path: '', content: '', frontmatter: '' });
      onSuccess();
      onClose();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Ingest Document" size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="Title" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} error={errors.title} placeholder="e.g. Attention Is All You Need" />
        <Input label="Source Path (optional)" value={form.source_path} onChange={e => setForm(p => ({ ...p, source_path: e.target.value }))} placeholder="papers/my-paper.md" />
        <Textarea label="Content" value={form.content} onChange={e => setForm(p => ({ ...p, content: e.target.value }))} error={errors.content} rows={6} placeholder="Paste markdown or plain text content here..." />
        <Textarea label="Frontmatter JSON (optional)" value={form.frontmatter} onChange={e => setForm(p => ({ ...p, frontmatter: e.target.value }))} error={errors.frontmatter} rows={3} placeholder='{"authors": ["Author Name"], "year": 2024}' />
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Ingest Document</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [claims, setClaims] = useState([]);
  const [traces, setTraces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [ingestOpen, setIngestOpen] = useState(false);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, claimsRes, tracesRes] = await Promise.all([
        api.get('/stats'),
        api.get('/claims'),
        api.get('/traces'),
      ]);
      setStats(statsRes.data);
      setClaims((claimsRes.data || []).slice(0, 6));
      setTraces((tracesRes.data || []).slice(0, 5));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadAll(); }, []);

  if (loading) return <Layout><PageLoading /></Layout>;
  if (error) return <Layout><ErrorState message={error} onRetry={loadAll} /></Layout>;


  const statItems = stats ? [
    { label: 'Documents', value: stats.documents, icon: FileText, color: 'primary' },
    { label: 'Chunks', value: stats.chunks, icon: Layers2, color: 'blue' },
    { label: 'Entities', value: stats.entities, icon: Network, color: 'purple' },
    { label: 'Claims', value: stats.claims, icon: AlertTriangle, color: 'amber' },
    { label: 'Memory Entries', value: stats.memory_entries, icon: Brain, color: 'emerald' },
    { label: 'Query Traces', value: stats.query_traces, icon: Zap, color: 'red' },
  ] : [];

  return (
    <Layout>
      {/* Page header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">Knowledge base overview and recent activity</p>
        </div>
        <Button onClick={() => setIngestOpen(true)}>
          <Plus className="w-4 h-4 mr-1.5" /> Ingest Document
        </Button>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
        {statItems.map(s => (
          <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} color={s.color} />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Claims */}
        <Card>
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-900">Recent Claims</h2>
            <Link to="/claims" className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {!claims.length ? (
              <EmptyState icon={AlertTriangle} title="No claims yet" message="Ingest documents to extract claims" />
            ) : claims.map(claim => (
              <div key={claim.id} className="px-6 py-3.5 hover:bg-gray-50 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm text-gray-700 line-clamp-2 flex-1">{claim.content}</p>
                  <StateBadge state={claim.state} />
                </div>
                <div className="flex items-center gap-3 mt-1.5">
                  <span className="text-xs text-gray-400">
                    {claim.source_title || 'Unknown source'}
                  </span>
                  <span className="text-xs text-gray-300">·</span>
                  <span className="text-xs text-gray-400">
                    {Math.round(claim.confidence * 100)}% confidence
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Recent Query Traces */}
        <Card>
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-900">Recent Queries</h2>
            <Link to="/query" className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1">
              Query agent <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {!traces.length ? (
              <EmptyState icon={Zap} title="No queries yet" message="Run a query to see traces here" />
            ) : traces.map(trace => (
              <div key={trace.id} className="px-6 py-3.5 hover:bg-gray-50 transition-colors">
                <p className="text-sm font-medium text-gray-800 line-clamp-1">{trace.query}</p>
                <div className="flex items-center gap-3 mt-1">
                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-xs text-gray-400">{trace.latency_ms}ms</span>
                  <span className="text-xs text-gray-300">·</span>
                  <span className="text-xs text-gray-400">
                    {Array.isArray(trace.context_chunks) ? trace.context_chunks.length : 0} chunks retrieved
                  </span>
                  <span className="text-xs text-gray-300">·</span>
                  <span className="text-xs text-gray-400">{formatDate(trace.created_at)}</span>
                </div>
                <p className="text-xs text-gray-500 mt-1.5 line-clamp-2">{trace.response}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <IngestModal open={ingestOpen} onClose={() => setIngestOpen(false)} onSuccess={loadAll} />
    </Layout>
  );
}
