import { useState, useEffect, useRef, useCallback } from 'react';
import { Network, RotateCcw, Info, X, ZoomIn, ZoomOut } from 'lucide-react';
import { api } from '../lib/api';
import { Layout } from '../components/Layout';
import { Card, CardBody } from '../components/ui/Card';
import { PageLoading } from '../components/ui/Loading';
import { EmptyState } from '../components/ui/EmptyState';
import { EntityTypeBadge } from '../components/ui/Badge';

const TYPE_COLORS = {
  concept: { fill: '#3B82F6', light: '#EFF6FF', stroke: '#2563EB' },
  technique: { fill: '#8B5CF6', light: '#F5F3FF', stroke: '#7C3AED' },
  system: { fill: '#2563EB', light: '#DBEAFE', stroke: '#1D4ED8' },
  organization: { fill: '#10B981', light: '#ECFDF5', stroke: '#059669' },
  person: { fill: '#F59E0B', light: '#FFFBEB', stroke: '#D97706' },
};

function getTypeColor(type) {
  return TYPE_COLORS[type] || { fill: '#6B7280', light: '#F9FAFB', stroke: '#4B5563' };
}

function computeLayout(entities) {
  if (!entities.length) return [];
  const W = 800, H = 560;
  const cx = W / 2, cy = H / 2;
  const n = entities.length;

  // Group by type for cluster layout
  const types = [...new Set(entities.map(e => e.type))];
  const typeAngleOffset = {};
  types.forEach((t, i) => { typeAngleOffset[t] = (i / types.length) * 2 * Math.PI; });

  return entities.map((entity, i) => {
    const typeIdx = types.indexOf(entity.type);
    const entitiesOfType = entities.filter(e => e.type === entity.type);
    const posInType = entitiesOfType.indexOf(entity);
    const baseAngle = typeAngleOffset[entity.type];
    const spread = entitiesOfType.length > 1 ? (posInType / (entitiesOfType.length - 1) - 0.5) * (Math.PI / types.length) : 0;
    const angle = baseAngle + spread;
    const radius = n <= 6 ? 190 : n <= 10 ? 210 : 230;
    return {
      ...entity,
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    };
  });
}

function EntityDetail({ entity, relations, entities, onClose }) {
  if (!entity) return null;
  const c = getTypeColor(entity.type);
  const myRelations = relations.filter(r => r.source_id === entity.id || r.target_id === entity.id);

  return (
    <div className="card h-full flex flex-col">
      <div className="flex items-start justify-between px-5 py-4 border-b border-gray-100">
        <div>
          <h3 className="text-base font-semibold text-gray-900">{entity.name}</h3>
          <div className="mt-1"><EntityTypeBadge type={entity.type} /></div>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1.5">Description</p>
          <p className="text-sm text-gray-700">{entity.description || 'No description available.'}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1.5">Confidence</p>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{ width: `${entity.confidence * 100}%`, backgroundColor: c.fill }}
              />
            </div>
            <span className="text-xs font-medium text-gray-700">{Math.round(entity.confidence * 100)}%</span>
          </div>
        </div>
        {myRelations.length > 0 && (
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Relations</p>
            <div className="space-y-2">
              {myRelations.map(rel => {
                const isSource = rel.source_id === entity.id;
                const otherName = isSource ? rel.target_name : rel.source_name;
                return (
                  <div key={rel.id} className="flex items-center gap-2 text-sm">
                    {!isSource && (
                      <span className="text-gray-400 text-xs">← from</span>
                    )}
                    <span className="px-2 py-0.5 bg-gray-100 rounded text-gray-600 text-xs font-mono">{rel.relation}</span>
                    {isSource && <span className="text-gray-400 text-xs">→</span>}
                    <span className="font-medium text-gray-800">{otherName}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <div>
          <p className="text-xs text-gray-400">Added {new Date(entity.created_at).toLocaleDateString()}</p>
        </div>
      </div>
    </div>
  );
}

export default function KnowledgeGraphPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [filterType, setFilterType] = useState('all');
  const [scale, setScale] = useState(1);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/graph/entities');
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  if (loading) return <Layout><PageLoading /></Layout>;
  if (error) return (
    <Layout>
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <p className="text-sm text-gray-600">{error}</p>
        <button onClick={load} className="btn-secondary"><RotateCcw className="w-4 h-4 mr-1.5" />Retry</button>
      </div>
    </Layout>
  );
  if (!data?.entities?.length) return <Layout><EmptyState icon={Network} title="No entities yet" message="Ingest documents to extract entities for the graph" /></Layout>;

  const { entities, relations } = data;
  const types = [...new Set(entities.map(e => e.type))];
  const filtered = filterType === 'all' ? entities : entities.filter(e => e.type === filterType);
  const nodes = computeLayout(filtered);
  const nodeMap = Object.fromEntries(nodes.map(n => [n.id, n]));

  const visibleRelations = relations.filter(r =>
    nodeMap[r.source_id] && nodeMap[r.target_id]
  );

  const W = 800, H = 560;

  return (
    <Layout>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Knowledge Graph</h1>
          <p className="text-sm text-gray-500 mt-1">{entities.length} entities · {relations.length} relations</p>
        </div>
        <button onClick={load} className="btn-secondary">
          <RotateCcw className="w-4 h-4 mr-1.5" /> Refresh
        </button>
      </div>

      {/* Type filter */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={() => setFilterType('all')}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${filterType === 'all' ? 'bg-gray-800 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
        >
          All ({entities.length})
        </button>
        {types.map(type => {
          const c = getTypeColor(type);
          const count = entities.filter(e => e.type === type).length;
          return (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors border ${filterType === type ? 'text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              style={filterType === type ? { backgroundColor: c.fill, borderColor: c.stroke } : { borderColor: '#E5E7EB' }}
            >
              {type.charAt(0).toUpperCase() + type.slice(1)} ({count})
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Graph canvas */}
        <div className="lg:col-span-2">
          <Card>
            <div className="relative overflow-hidden rounded-xl bg-gray-50" style={{ height: '560px' }}>
              {/* SVG graph */}
              <svg
                viewBox={`0 0 ${W} ${H}`}
                width="100%"
                height="100%"
                style={{ transform: `scale(${scale})`, transformOrigin: 'center', transition: 'transform 0.2s' }}
              >
                <defs>
                  <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                    <polygon points="0 0, 10 3.5, 0 7" fill="#CBD5E1" />
                  </marker>
                  {nodes.map(node => {
                    const c = getTypeColor(node.type);
                    return (
                      <radialGradient key={`grad-${node.id}`} id={`grad-${node.id}`} cx="40%" cy="35%" r="60%">
                        <stop offset="0%" stopColor={c.fill} stopOpacity="0.9" />
                        <stop offset="100%" stopColor={c.stroke} stopOpacity="1" />
                      </radialGradient>
                    );
                  })}
                </defs>

                {/* Edges */}
                {visibleRelations.map(rel => {
                  const src = nodeMap[rel.source_id];
                  const tgt = nodeMap[rel.target_id];
                  if (!src || !tgt) return null;
                  const dx = tgt.x - src.x, dy = tgt.y - src.y;
                  const dist = Math.sqrt(dx * dx + dy * dy);
                  const mx = (src.x + tgt.x) / 2, my = (src.y + tgt.y) / 2;
                  const nx = src.x + (dx / dist) * 26, ny = src.y + (dy / dist) * 26;
                  const tx = tgt.x - (dx / dist) * 28, ty = tgt.y - (dy / dist) * 28;
                  const isHighlighted = hovered && (hovered.id === rel.source_id || hovered.id === rel.target_id);
                  return (
                    <g key={rel.id}>
                      <line
                        x1={nx} y1={ny} x2={tx} y2={ty}
                        stroke={isHighlighted ? '#94A3B8' : '#CBD5E1'}
                        strokeWidth={isHighlighted ? 2 : 1.5}
                        markerEnd="url(#arrowhead)"
                        strokeOpacity={hovered && !isHighlighted ? 0.3 : 1}
                        style={{ transition: 'stroke-opacity 0.2s' }}
                      />
                      <text
                        x={mx} y={my - 6}
                        textAnchor="middle"
                        fontSize={9}
                        fill={isHighlighted ? '#64748B' : '#94A3B8'}
                        style={{ pointerEvents: 'none', userSelect: 'none' }}
                      >
                        {rel.relation}
                      </text>
                    </g>
                  );
                })}

                {/* Nodes */}
                {nodes.map(node => {
                  const c = getTypeColor(node.type);
                  const isSelected = selected?.id === node.id;
                  const isHovered = hovered?.id === node.id;
                  const isDimmed = hovered && !isHovered && !visibleRelations.some(r => (r.source_id === hovered.id && r.target_id === node.id) || (r.target_id === hovered.id && r.source_id === node.id));

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${node.x},${node.y})`}
                      className="cursor-pointer"
                      onClick={() => setSelected(node)}
                      onMouseEnter={() => setHovered(node)}
                      onMouseLeave={() => setHovered(null)}
                      style={{ opacity: isDimmed ? 0.3 : 1, transition: 'opacity 0.2s' }}
                    >
                      {/* Glow ring for selected */}
                      {(isSelected || isHovered) && (
                        <circle r={30} fill="none" stroke={c.fill} strokeWidth={2} strokeOpacity={0.4} />
                      )}
                      <circle
                        r={isSelected ? 27 : isHovered ? 26 : 24}
                        fill={`url(#grad-${node.id})`}
                        stroke={isSelected ? 'white' : 'transparent'}
                        strokeWidth={isSelected ? 3 : 0}
                        style={{ transition: 'r 0.15s, filter 0.15s' }}
                        filter={isHovered ? 'drop-shadow(0 4px 6px rgba(0,0,0,0.15))' : 'none'}
                      />
                      <text
                        textAnchor="middle"
                        dy={38}
                        fontSize={10}
                        fontWeight={isSelected ? '600' : '500'}
                        fill={isSelected ? '#1E40AF' : '#374151'}
                        style={{ pointerEvents: 'none', userSelect: 'none' }}
                      >
                        {node.name.length > 16 ? node.name.slice(0, 15) + '…' : node.name}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Zoom controls */}
              <div className="absolute bottom-4 right-4 flex flex-col gap-1">
                <button onClick={() => setScale(s => Math.min(s + 0.15, 2))} className="w-8 h-8 bg-white border border-gray-200 rounded-lg shadow-sm flex items-center justify-center hover:bg-gray-50 transition-colors">
                  <ZoomIn className="w-4 h-4 text-gray-600" />
                </button>
                <button onClick={() => setScale(s => Math.max(s - 0.15, 0.5))} className="w-8 h-8 bg-white border border-gray-200 rounded-lg shadow-sm flex items-center justify-center hover:bg-gray-50 transition-colors">
                  <ZoomOut className="w-4 h-4 text-gray-600" />
                </button>
                <button onClick={() => setScale(1)} className="w-8 h-8 bg-white border border-gray-200 rounded-lg shadow-sm flex items-center justify-center hover:bg-gray-50 transition-colors text-xs text-gray-600 font-medium">
                  1×
                </button>
              </div>

              {/* Legend */}
              <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm rounded-lg border border-gray-100 p-3 shadow-sm">
                <p className="text-xs font-medium text-gray-600 mb-2">Entity Types</p>
                <div className="space-y-1.5">
                  {types.map(type => {
                    const c = getTypeColor(type);
                    return (
                      <div key={type} className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: c.fill }} />
                        <span className="text-xs text-gray-600 capitalize">{type}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Detail panel */}
        <div className="h-[560px]">
          {selected ? (
            <EntityDetail
              entity={selected}
              relations={relations}
              entities={entities}
              onClose={() => setSelected(null)}
            />
          ) : (
            <Card className="h-full">
              <CardBody className="flex flex-col items-center justify-center h-full text-center">
                <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                  <Info className="w-6 h-6 text-gray-400" />
                </div>
                <p className="text-sm font-medium text-gray-700">Click a node</p>
                <p className="text-xs text-gray-500 mt-1">to view entity details and relations</p>
                <div className="mt-6 space-y-2 w-full text-left">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Summary</p>
                  <p className="text-xs text-gray-600">{entities.length} entities extracted</p>
                  <p className="text-xs text-gray-600">{relations.length} relations mapped</p>
                  <p className="text-xs text-gray-600">{types.length} entity types</p>
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </Layout>
  );
}
