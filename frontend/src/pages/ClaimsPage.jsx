import { useState, useEffect } from 'react';
import {
  AlertTriangle, Plus, RotateCcw, Filter, ChevronDown, CheckCircle,
  XCircle, ArrowUpDown, FileText, Shield, TrendingUp, TrendingDown
} from 'lucide-react';
import { api } from '../lib/api';
import { Layout } from '../components/Layout';
import { Card, CardBody } from '../components/ui/Card';
import { PageLoading } from '../components/ui/Loading';
import { EmptyState } from '../components/ui/EmptyState';
import { StateBadge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Input, Textarea, Select } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

const ALL_STATES = ['created', 'reinforced', 'contradicted', 'superseded', 'resolved'];

const STATE_TRANSITIONS = {
  created: ['reinforced', 'contradicted', 'superseded', 'resolved'],
  reinforced: ['contradicted', 'superseded', 'resolved'],
  contradicted: ['reinforced', 'superseded', 'resolved'],
  superseded: ['resolved'],
  resolved: [],
};

const STATE_META = {
  created: { icon: Shield, color: 'text-blue-500', bg: 'bg-blue-50', label: 'New claim awaiting validation' },
  reinforced: { icon: TrendingUp, color: 'text-emerald-500', bg: 'bg-emerald-50', label: 'Supported by additional evidence' },
  contradicted: { icon: TrendingDown, color: 'text-red-500', bg: 'bg-red-50', label: 'Evidence found against this claim' },
  superseded: { icon: ArrowUpDown, color: 'text-amber-500', bg: 'bg-amber-50', label: 'Replaced by a more accurate claim' },
  resolved: { icon: CheckCircle, color: 'text-gray-400', bg: 'bg-gray-50', label: 'Settled — no further updates' },
};

function ConfidenceBar({ value }) {
  const pct = Math.round(value * 100);
  const color = pct >= 80 ? 'bg-emerald-500' : pct >= 60 ? 'bg-amber-400' : 'bg-red-400';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-gray-500 w-8 text-right">{pct}%</span>
    </div>
  );
}

function StateTransitionModal({ claim, open, onClose, onSuccess }) {
  const { addToast } = useToast();
  const [newState, setNewState] = useState('');
  const [loading, setLoading] = useState(false);
  const transitions = claim ? (STATE_TRANSITIONS[claim.state] || []) : [];

  async function handleSubmit(e) {
    e.preventDefault();
    if (!newState) return;
    setLoading(true);
    try {
      await api.patch(`/claims/${claim.id}/state`, { state: newState });
      addToast(`Claim state updated to "${newState}"`, 'success');
      onSuccess();
      onClose();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  if (!claim) return null;

  return (
    <Modal open={open} onClose={onClose} title="Update Claim State">
      <div className="space-y-4">
        <div className="p-3 bg-gray-50 rounded-lg">
          <p className="text-xs font-medium text-gray-500 mb-1">Claim</p>
          <p className="text-sm text-gray-700">{claim.content}</p>
          <div className="mt-2">
            <StateBadge state={claim.state} />
          </div>
        </div>

        {!transitions.length ? (
          <div className="text-center py-4">
            <CheckCircle className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-500">This claim is in a terminal state and cannot be transitioned further.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Transition to</label>
              <div className="space-y-2">
                {transitions.map(state => {
                  const meta = STATE_META[state];
                  return (
                    <label
                      key={state}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${newState === state ? 'border-primary-400 bg-primary-50' : 'border-gray-200 hover:bg-gray-50'}`}
                    >
                      <input
                        type="radio"
                        name="state"
                        value={state}
                        checked={newState === state}
                        onChange={() => setNewState(state)}
                        className="mt-0.5"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <meta.icon className={`w-4 h-4 ${meta.color}`} />
                          <span className="text-sm font-medium text-gray-800 capitalize">{state}</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">{meta.label}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
              <Button type="submit" loading={loading} disabled={!newState}>Update State</Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}

function AddClaimModal({ open, onClose, onSuccess }) {
  const { addToast } = useToast();
  const [form, setForm] = useState({ content: '', confidence: '0.8', evidence: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  function validate() {
    const e = {};
    if (!form.content.trim()) e.content = 'Content is required';
    const conf = parseFloat(form.confidence);
    if (isNaN(conf) || conf < 0 || conf > 1) e.confidence = 'Must be between 0 and 1';
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const evidence = form.evidence.trim()
        ? form.evidence.split('\n').map(l => l.trim()).filter(Boolean)
        : [];
      await api.post('/claims', {
        content: form.content.trim(),
        confidence: parseFloat(form.confidence),
        evidence,
      });
      addToast('Claim created successfully', 'success');
      setForm({ content: '', confidence: '0.8', evidence: '' });
      onSuccess();
      onClose();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add Claim">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Textarea label="Claim" value={form.content} onChange={e => setForm(p => ({ ...p, content: e.target.value }))} error={errors.content} rows={3} placeholder="State the claim clearly and precisely..." />
        <Input label="Confidence (0–1)" type="number" min="0" max="1" step="0.05" value={form.confidence} onChange={e => setForm(p => ({ ...p, confidence: e.target.value }))} error={errors.confidence} />
        <Textarea label="Evidence (one item per line, optional)" value={form.evidence} onChange={e => setForm(p => ({ ...p, evidence: e.target.value }))} rows={3} placeholder={"Supporting evidence item 1\nSupporting evidence item 2"} />
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Add Claim</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function ClaimsPage() {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filterState, setFilterState] = useState('all');
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [transitionOpen, setTransitionOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/claims');
      setClaims(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const filtered = filterState === 'all' ? claims : claims.filter(c => c.state === filterState);

  const stateCounts = ALL_STATES.reduce((acc, s) => {
    acc[s] = claims.filter(c => c.state === s).length;
    return acc;
  }, {});

  if (loading) return <Layout><PageLoading /></Layout>;
  if (error) return (
    <Layout>
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <p className="text-sm text-gray-600">{error}</p>
        <button onClick={load} className="btn-secondary"><RotateCcw className="w-4 h-4 mr-1.5" />Retry</button>
      </div>
    </Layout>
  );

  return (
    <Layout>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Claims</h1>
          <p className="text-sm text-gray-500 mt-1">{claims.length} total claims across the knowledge base</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="btn-secondary">
            <RotateCcw className="w-4 h-4 mr-1.5" /> Refresh
          </button>
          <button onClick={() => setAddOpen(true)} className="btn-primary">
            <Plus className="w-4 h-4 mr-1.5" /> Add Claim
          </button>
        </div>
      </div>

      {/* State summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
        {ALL_STATES.map(state => {
          const meta = STATE_META[state];
          const count = stateCounts[state] || 0;
          const isActive = filterState === state;
          return (
            <button
              key={state}
              onClick={() => setFilterState(isActive ? 'all' : state)}
              className={`card card-body text-left transition-all duration-200 ${isActive ? 'ring-2 ring-primary-400 border-primary-200' : 'hover:border-gray-300'}`}
            >
              <div className="flex items-center justify-between mb-2">
                <meta.icon className={`w-4 h-4 ${meta.color}`} />
                <span className="text-lg font-bold text-gray-900">{count}</span>
              </div>
              <p className="text-xs font-medium text-gray-700 capitalize">{state}</p>
            </button>
          );
        })}
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-2 mb-4">
        <Filter className="w-4 h-4 text-gray-400" />
        <div className="flex gap-1 flex-wrap">
          <button
            onClick={() => setFilterState('all')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${filterState === 'all' ? 'bg-gray-800 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
          >
            All ({claims.length})
          </button>
          {ALL_STATES.map(state => (
            <button
              key={state}
              onClick={() => setFilterState(filterState === state ? 'all' : state)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors capitalize ${filterState === state ? 'bg-gray-800 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
            >
              {state} ({stateCounts[state] || 0})
            </button>
          ))}
        </div>
      </div>

      {/* Claims list */}
      {!filtered.length ? (
        <Card>
          <EmptyState
            icon={AlertTriangle}
            title={filterState === 'all' ? 'No claims yet' : `No ${filterState} claims`}
            message={filterState === 'all' ? 'Add claims or ingest documents to extract them' : 'Try a different filter'}
            action={() => setFilterState('all')}
            actionLabel={filterState !== 'all' ? 'Clear filter' : undefined}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map(claim => {
            const meta = STATE_META[claim.state];
            const canTransition = (STATE_TRANSITIONS[claim.state] || []).length > 0;
            return (
              <Card key={claim.id} className="hover:border-gray-300 transition-colors">
                <CardBody className="py-4">
                  <div className="flex items-start gap-4">
                    <div className={`w-9 h-9 rounded-lg ${meta.bg} flex items-center justify-center shrink-0 mt-0.5`}>
                      <meta.icon className={`w-4 h-4 ${meta.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-medium text-gray-800 leading-relaxed">{claim.content}</p>
                        <div className="flex items-center gap-2 shrink-0">
                          <StateBadge state={claim.state} />
                          {canTransition && (
                            <button
                              onClick={() => { setSelectedClaim(claim); setTransitionOpen(true); }}
                              className="btn-secondary text-xs py-1 px-2"
                            >
                              Transition
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Confidence bar */}
                      <div className="mt-2.5 max-w-xs">
                        <p className="text-xs text-gray-500 mb-1">Confidence</p>
                        <ConfidenceBar value={claim.confidence} />
                      </div>

                      {/* Evidence */}
                      {Array.isArray(claim.evidence) && claim.evidence.length > 0 && (
                        <div className="mt-3">
                          <p className="text-xs font-medium text-gray-500 mb-1.5">Evidence ({claim.evidence.length})</p>
                          <ul className="space-y-1">
                            {claim.evidence.map((ev, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <CheckCircle className="w-3 h-3 text-emerald-400 mt-0.5 shrink-0" />
                                <span className="text-xs text-gray-600">{ev}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Metadata */}
                      <div className="flex items-center gap-4 mt-3">
                        {claim.source_title && (
                          <span className="flex items-center gap-1 text-xs text-gray-400">
                            <FileText className="w-3 h-3" /> {claim.source_title}
                          </span>
                        )}
                        <span className="text-xs text-gray-400">
                          Created {new Date(claim.created_at).toLocaleDateString()}
                        </span>
                        {claim.updated_at !== claim.created_at && (
                          <span className="text-xs text-gray-400">
                            Updated {new Date(claim.updated_at).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      <StateTransitionModal
        claim={selectedClaim}
        open={transitionOpen}
        onClose={() => { setTransitionOpen(false); setSelectedClaim(null); }}
        onSuccess={load}
      />
      <AddClaimModal open={addOpen} onClose={() => setAddOpen(false)} onSuccess={load} />
    </Layout>
  );
}
