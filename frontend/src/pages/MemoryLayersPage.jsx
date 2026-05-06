import { useState, useEffect } from 'react';
import { Layers, Clock, User, Building, MessageSquare, Zap, RotateCcw, Plus, Trash2, ChevronDown, ChevronRight } from 'lucide-react';
import { api } from '../lib/api';
import { Layout } from '../components/Layout';
import { Card, CardBody } from '../components/ui/Card';
import { PageLoading } from '../components/ui/Loading';
import { Modal } from '../components/ui/Modal';
import { Input, Textarea, Select } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

const LAYERS = [
  {
    id: 'working',
    label: 'Working Memory',
    icon: Zap,
    color: { bg: 'bg-orange-50', border: 'border-orange-200', icon: 'text-orange-500', badge: 'bg-orange-100 text-orange-700', dot: 'bg-orange-400' },
    description: 'Ephemeral context for the current operation. Cleared between sessions. Has TTL.',
    ttl: true,
  },
  {
    id: 'thread',
    label: 'Thread Memory',
    icon: MessageSquare,
    color: { bg: 'bg-blue-50', border: 'border-blue-200', icon: 'text-blue-500', badge: 'bg-blue-100 text-blue-700', dot: 'bg-blue-400' },
    description: 'Conversation-scoped context. Persists for the duration of a dialogue thread.',
    ttl: false,
  },
  {
    id: 'user',
    label: 'User Memory',
    icon: User,
    color: { bg: 'bg-purple-50', border: 'border-purple-200', icon: 'text-purple-500', badge: 'bg-purple-100 text-purple-700', dot: 'bg-purple-400' },
    description: 'User-specific preferences and knowledge. Persists across sessions.',
    ttl: false,
  },
  {
    id: 'org',
    label: 'Org Memory',
    icon: Building,
    color: { bg: 'bg-emerald-50', border: 'border-emerald-200', icon: 'text-emerald-500', badge: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-400' },
    description: 'Shared organizational context visible to all team members.',
    ttl: false,
  },
];

function formatValue(value) {
  if (typeof value === 'object' && value !== null) {
    return JSON.stringify(value, null, 2);
  }
  return String(value);
}

function MemoryEntryRow({ entry, layerColor, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const valueStr = formatValue(entry.value);
  const isLong = valueStr.length > 80;

  return (
    <div className={`border-b border-gray-50 last:border-0 py-3 px-4 hover:bg-gray-50 transition-colors`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-medium ${layerColor.badge}`}>
              {entry.key}
            </span>
            {entry.ttl && (
              <span className="flex items-center gap-1 text-xs text-gray-400">
                <Clock className="w-3 h-3" />
                TTL {entry.ttl}s
              </span>
            )}
            {entry.user_id && (
              <span className="text-xs text-gray-400">user: {entry.user_id}</span>
            )}
            {entry.thread_id && (
              <span className="text-xs text-gray-400">thread: {entry.thread_id}</span>
            )}
          </div>
          <div>
            {isLong ? (
              <div>
                <pre className="text-xs text-gray-600 font-mono whitespace-pre-wrap break-all leading-relaxed">
                  {expanded ? valueStr : valueStr.slice(0, 80) + '...'}
                </pre>
                <button
                  onClick={() => setExpanded(v => !v)}
                  className="flex items-center gap-1 text-xs text-primary-600 hover:text-primary-700 mt-1"
                >
                  {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  {expanded ? 'Collapse' : 'Expand'}
                </button>
              </div>
            ) : (
              <pre className="text-xs text-gray-600 font-mono whitespace-pre-wrap break-all leading-relaxed">{valueStr}</pre>
            )}
          </div>
          <p className="text-xs text-gray-400 mt-1.5">
            {new Date(entry.created_at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}
          </p>
        </div>
        <button
          onClick={() => onDelete(entry.id)}
          className="text-gray-300 hover:text-red-400 transition-colors mt-0.5 shrink-0"
          title="Delete entry"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

function AddMemoryModal({ open, onClose, onSuccess }) {
  const { addToast } = useToast();
  const [form, setForm] = useState({ layer: 'working', key: '', value: '', ttl: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  function validate() {
    const e = {};
    if (!form.key.trim()) e.key = 'Key is required';
    if (!form.value.trim()) e.value = 'Value is required';
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      let value;
      try { value = JSON.parse(form.value); } catch { value = form.value; }
      await api.post('/memory', {
        layer: form.layer,
        key: form.key.trim(),
        value,
        ttl: form.ttl ? parseInt(form.ttl) : null,
      });
      addToast(`Memory entry "${form.key}" added to ${form.layer}`, 'success');
      setForm({ layer: 'working', key: '', value: '', ttl: '' });
      onSuccess();
      onClose();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add Memory Entry">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Select label="Layer" value={form.layer} onChange={e => setForm(p => ({ ...p, layer: e.target.value }))}>
          {LAYERS.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}
        </Select>
        <Input label="Key" value={form.key} onChange={e => setForm(p => ({ ...p, key: e.target.value }))} error={errors.key} placeholder="e.g. current_task" />
        <Textarea label="Value (string or JSON)" value={form.value} onChange={e => setForm(p => ({ ...p, value: e.target.value }))} error={errors.value} rows={4} placeholder='e.g. "analyzing retrieval" or {"task": "...", "status": "active"}' />
        <Input label="TTL (seconds, optional)" type="number" value={form.ttl} onChange={e => setForm(p => ({ ...p, ttl: e.target.value }))} placeholder="e.g. 300" />
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Add Entry</Button>
        </div>
      </form>
    </Modal>
  );
}

function LayerCard({ layer, entries, onDelete, onRefresh }) {
  const { color, icon: Icon, label, description, ttl: hasTtl } = layer;

  return (
    <Card className={`border ${color.border}`}>
      <div className={`px-5 py-4 ${color.bg} rounded-t-xl border-b ${color.border}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-white rounded-lg flex items-center justify-center shadow-sm">
              <Icon className={`w-5 h-5 ${color.icon}`} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900">{label}</h3>
              <p className="text-xs text-gray-500">{entries.length} {entries.length === 1 ? 'entry' : 'entries'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${color.dot} animate-pulse`} />
            {hasTtl && <span className="text-xs text-gray-500 bg-white/60 px-2 py-0.5 rounded-full">Has TTL</span>}
          </div>
        </div>
        <p className="text-xs text-gray-500 mt-2">{description}</p>
      </div>
      <div className="max-h-64 overflow-y-auto">
        {!entries.length ? (
          <div className="py-8 text-center">
            <p className="text-xs text-gray-400">No entries in this layer</p>
          </div>
        ) : (
          entries.map(entry => (
            <MemoryEntryRow key={entry.id} entry={entry} layerColor={color} onDelete={onDelete} />
          ))
        )}
      </div>
    </Card>
  );
}

export default function MemoryLayersPage() {
  const [memoryByLayer, setMemoryByLayer] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const { addToast } = useToast();

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/memory');
      setMemoryByLayer(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id) {
    try {
      await api.delete(`/memory/${id}`);
      addToast('Memory entry deleted', 'success');
      load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  useEffect(() => { load(); }, []);

  const totalEntries = Object.values(memoryByLayer).reduce((a, v) => a + (v?.length || 0), 0);

  return (
    <Layout>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Memory Layers</h1>
          <p className="text-sm text-gray-500 mt-1">
            {loading ? 'Loading...' : `${totalEntries} total entries across 4 memory layers`}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="btn-secondary">
            <RotateCcw className="w-4 h-4 mr-1.5" /> Refresh
          </button>
          <button onClick={() => setAddOpen(true)} className="btn-primary">
            <Plus className="w-4 h-4 mr-1.5" /> Add Entry
          </button>
        </div>
      </div>

      {loading ? (
        <PageLoading />
      ) : error ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <p className="text-sm text-gray-600">{error}</p>
          <button onClick={load} className="btn-secondary"><RotateCcw className="w-4 h-4 mr-1.5" />Retry</button>
        </div>
      ) : (
        <>
          {/* Layer architecture diagram */}
          <div className="card card-body mb-6">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Memory Architecture</h2>
            <div className="flex items-center gap-0 overflow-x-auto pb-2">
              {LAYERS.map((layer, i) => {
                const count = (memoryByLayer[layer.id] || []).length;
                const c = layer.color;
                return (
                  <div key={layer.id} className="flex items-center">
                    <div className={`flex flex-col items-center px-4 py-3 rounded-xl ${c.bg} border ${c.border} min-w-[120px]`}>
                      <layer.icon className={`w-5 h-5 ${c.icon} mb-1.5`} />
                      <span className="text-xs font-semibold text-gray-700">{layer.label.replace(' Memory', '')}</span>
                      <span className={`mt-1 text-xs font-bold ${c.icon}`}>{count}</span>
                      <span className="text-xs text-gray-400">entries</span>
                    </div>
                    {i < LAYERS.length - 1 && (
                      <div className="flex items-center px-2">
                        <div className="h-px w-8 bg-gradient-to-r from-gray-200 to-gray-300" />
                        <div className="w-0 h-0 border-t-4 border-t-transparent border-b-4 border-b-transparent border-l-4 border-l-gray-300" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-4 text-xs text-gray-500">
              <span>← More ephemeral</span>
              <div className="flex-1 h-px bg-gradient-to-r from-orange-200 via-blue-200 via-purple-200 to-emerald-200 rounded" />
              <span>More persistent →</span>
            </div>
          </div>

          {/* Layer cards grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {LAYERS.map(layer => (
              <LayerCard
                key={layer.id}
                layer={layer}
                entries={memoryByLayer[layer.id] || []}
                onDelete={handleDelete}
                onRefresh={load}
              />
            ))}
          </div>
        </>
      )}

      <AddMemoryModal open={addOpen} onClose={() => setAddOpen(false)} onSuccess={load} />
    </Layout>
  );
}
