import { useState, useRef, useEffect } from 'react';
import {
  Send, MessageSquare, ChevronDown, ChevronRight, FileText,
  Brain, Database, Network, Zap, CheckCircle, RotateCcw, Clock, Search
} from 'lucide-react';
import { api } from '../lib/api';
import { Layout } from '../components/Layout';
import { Card, CardBody } from '../components/ui/Card';
import { LoadingSpinner } from '../components/ui/Loading';
import { useToast } from '../components/ui/Toast';

const TRACE_ICONS = {
  memory_lookup: Brain,
  retrieval: Database,
  graph_traversal: Network,
  reranking: Zap,
  synthesis: CheckCircle,
};

const TRACE_COLORS = {
  memory_lookup: { bg: 'bg-purple-50', icon: 'text-purple-500', border: 'border-purple-100' },
  retrieval: { bg: 'bg-blue-50', icon: 'text-blue-500', border: 'border-blue-100' },
  graph_traversal: { bg: 'bg-emerald-50', icon: 'text-emerald-500', border: 'border-emerald-100' },
  reranking: { bg: 'bg-amber-50', icon: 'text-amber-500', border: 'border-amber-100' },
  synthesis: { bg: 'bg-green-50', icon: 'text-green-500', border: 'border-green-100' },
};

const EXAMPLE_QUERIES = [
  'What is the Transformer architecture and why is it important?',
  'How does RLHF improve model alignment?',
  'Compare RAG vs fine-tuning for knowledge injection',
  'What are the limitations of chain-of-thought prompting?',
  'How does Constitutional AI differ from RLHF?',
];

function ConfidenceBadge({ confidence }) {
  const pct = Math.round(confidence * 100);
  const color = pct >= 80 ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
    : pct >= 60 ? 'text-amber-700 bg-amber-50 border-amber-200'
    : 'text-red-700 bg-red-50 border-red-200';
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${color}`}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'currentColor' }} />
      {pct}% confidence
    </span>
  );
}

function TraceStep({ step, index, total }) {
  const Icon = TRACE_ICONS[step.type] || Zap;
  const colors = TRACE_COLORS[step.type] || TRACE_COLORS.synthesis;
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`flex gap-3 ${index < total - 1 ? 'pb-4' : ''}`}>
      {/* Timeline */}
      <div className="flex flex-col items-center">
        <div className={`w-7 h-7 rounded-full ${colors.bg} ${colors.border} border flex items-center justify-center shrink-0`}>
          <Icon className={`w-3.5 h-3.5 ${colors.icon}`} />
        </div>
        {index < total - 1 && <div className="w-px flex-1 bg-gray-100 mt-1" />}
      </div>
      {/* Content */}
      <div className="flex-1 pb-0.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-gray-700">{step.label}</span>
            <span className="text-xs text-gray-400">{step.duration_ms}ms</span>
          </div>
          <button
            onClick={() => setExpanded(v => !v)}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-0.5">{step.description}</p>
        {expanded && step.result && (
          <div className={`mt-2 p-2 rounded-lg ${colors.bg} border ${colors.border}`}>
            <pre className="text-xs text-gray-600 font-mono whitespace-pre-wrap">
              {JSON.stringify(step.result, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}

function RetrievedChunk({ chunk, rank }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="border border-gray-100 rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-gray-50">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-primary-100 text-primary-700 text-xs font-bold flex items-center justify-center">{rank}</span>
          <span className="text-xs font-medium text-gray-700">{chunk.doc_title}</span>
          <span className="text-xs text-gray-400">chunk #{chunk.chunk_index + 1}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-emerald-600 font-semibold">{chunk.combined_score?.toFixed(3)}</span>
          <button onClick={() => setExpanded(v => !v)} className="text-gray-400 hover:text-gray-600">
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="px-3 py-2 bg-white">
          <p className="text-xs text-gray-600 leading-relaxed">{chunk.content}</p>
          <div className="flex gap-3 mt-2">
            <span className="text-xs text-gray-400">BM25: {chunk.bm25_score?.toFixed(3)}</span>
            <span className="text-xs text-gray-400">Vector: {chunk.vector_score?.toFixed(3)}</span>
            <span className="text-xs text-gray-400">{chunk.token_count} tokens</span>
          </div>
        </div>
      )}
    </div>
  );
}

function AgentMessage({ message }) {
  const [traceOpen, setTraceOpen] = useState(false);
  const [chunksOpen, setChunksOpen] = useState(false);

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-lg bg-primary-600 text-white px-4 py-3 rounded-2xl rounded-tr-sm shadow-sm">
          <p className="text-sm">{message.content}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 max-w-3xl">
      {/* Main response */}
      <div className="bg-white border border-gray-200 rounded-2xl rounded-tl-sm shadow-sm overflow-hidden">
        <div className="px-4 py-3">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-6 h-6 bg-primary-100 rounded-full flex items-center justify-center">
              <Brain className="w-3.5 h-3.5 text-primary-600" />
            </div>
            <span className="text-xs font-semibold text-gray-600">Knowledge OS Agent</span>
            {message.confidence !== undefined && <ConfidenceBadge confidence={message.confidence} />}
            {message.latency_ms && (
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <Clock className="w-3 h-3" />{message.latency_ms}ms
              </span>
            )}
          </div>
          <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{message.content}</p>
        </div>

        {/* Trace & chunks toggles */}
        <div className="border-t border-gray-100 px-4 py-2 flex gap-4 bg-gray-50">
          {message.trace_steps?.length > 0 && (
            <button
              onClick={() => setTraceOpen(v => !v)}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 transition-colors"
            >
              {traceOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              Reasoning trace ({message.trace_steps.length} steps)
            </button>
          )}
          {message.context_chunks?.length > 0 && (
            <button
              onClick={() => setChunksOpen(v => !v)}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 transition-colors"
            >
              {chunksOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              {message.context_chunks.length} retrieved chunks
            </button>
          )}
          {message.memory_used && (
            <span className="text-xs text-gray-400">
              Memory: W{message.memory_used.working}·T{message.memory_used.thread}·U{message.memory_used.user}
            </span>
          )}
        </div>
      </div>

      {/* Reasoning trace */}
      {traceOpen && message.trace_steps?.length > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-gray-600 mb-3 uppercase tracking-wide">Reasoning Trace</p>
          <div>
            {message.trace_steps.map((step, i) => (
              <TraceStep key={step.step} step={step} index={i} total={message.trace_steps.length} />
            ))}
          </div>
        </div>
      )}

      {/* Retrieved chunks */}
      {chunksOpen && message.context_chunks?.length > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-gray-600 mb-3 uppercase tracking-wide">Retrieved Chunks</p>
          <div className="space-y-2">
            {message.context_chunks.map((chunk, i) => (
              <RetrievedChunk key={chunk.id} chunk={chunk} rank={i + 1} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ThinkingMessage() {
  return (
    <div className="flex items-start gap-3">
      <div className="bg-white border border-gray-200 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-6 h-6 bg-primary-100 rounded-full flex items-center justify-center">
            <Brain className="w-3.5 h-3.5 text-primary-600" />
          </div>
          <span className="text-xs font-semibold text-gray-600">Knowledge OS Agent</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-1">
            {[0, 1, 2].map(i => (
              <div
                key={i}
                className="w-2 h-2 bg-primary-400 rounded-full animate-bounce"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>
          <span className="text-xs text-gray-500">Retrieving and synthesizing...</span>
        </div>
      </div>
    </div>
  );
}

export default function AgentQueryPage() {
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const { addToast } = useToast();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function handleSubmit(q) {
    const text = (q || query).trim();
    if (!text || loading) return;
    setQuery('');

    setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: text }]);
    setLoading(true);

    try {
      const res = await api.post('/query', { query: text });
      const { response, confidence, latency_ms, context_chunks, memory_used, trace_steps } = res.data;
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        role: 'assistant',
        content: response,
        confidence,
        latency_ms,
        context_chunks,
        memory_used,
        trace_steps,
      }]);
    } catch (err) {
      addToast(err.message, 'error');
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        role: 'assistant',
        content: `Error: ${err.message}. Please try again.`,
        confidence: 0,
      }]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  const isEmpty = messages.length === 0;

  return (
    <Layout>
      <div className="flex flex-col h-[calc(100vh-8rem)]">
        {/* Header */}
        <div className="flex items-center justify-between mb-4 shrink-0">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Agent Query</h1>
            <p className="text-sm text-gray-500 mt-1">Ask questions — see live retrieval traces and context assembly</p>
          </div>
          {messages.length > 0 && (
            <button onClick={() => setMessages([])} className="btn-secondary text-sm">
              <RotateCcw className="w-4 h-4 mr-1.5" /> New Session
            </button>
          )}
        </div>

        {/* Messages area */}
        <div className="flex-1 overflow-y-auto rounded-xl bg-gray-50 border border-gray-200 p-4 space-y-4 mb-4">
          {isEmpty ? (
            <div className="flex flex-col items-center justify-center h-full py-12">
              <div className="w-16 h-16 rounded-2xl bg-primary-50 flex items-center justify-center mb-4">
                <Search className="w-8 h-8 text-primary-500" />
              </div>
              <h2 className="text-lg font-semibold text-gray-800 mb-1">Query the Knowledge Base</h2>
              <p className="text-sm text-gray-500 mb-8 text-center max-w-md">
                Ask any question about the ingested documents. The agent will retrieve relevant chunks, check memory layers, traverse the entity graph, and synthesize a response with full provenance.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-xl">
                {EXAMPLE_QUERIES.map(q => (
                  <button
                    key={q}
                    onClick={() => handleSubmit(q)}
                    className="text-left px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs text-gray-600 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map(msg => (
                <AgentMessage key={msg.id} message={msg} />
              ))}
              {loading && <ThinkingMessage />}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Input area */}
        <div className="shrink-0">
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
            <textarea
              ref={textareaRef}
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question about the knowledge base... (Enter to send, Shift+Enter for newline)"
              rows={2}
              disabled={loading}
              className="w-full px-4 py-3 text-sm text-gray-700 placeholder:text-gray-400 border-none outline-none resize-none disabled:opacity-60"
            />
            <div className="flex items-center justify-between px-4 py-2 border-t border-gray-100 bg-gray-50">
              <p className="text-xs text-gray-400">
                {loading ? 'Processing query...' : 'Enter ↵ to send · Shift+Enter for newline'}
              </p>
              <button
                onClick={() => handleSubmit()}
                disabled={!query.trim() || loading}
                className="btn-primary text-sm py-1.5 px-3 disabled:opacity-40"
              >
                {loading ? <LoadingSpinner size="sm" className="mr-1.5" /> : <Send className="w-4 h-4 mr-1.5" />}
                Send
              </button>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
