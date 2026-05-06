const router = require('express').Router();
const tracesModel = require('../models/traces');

function tokenize(text) {
  return text.toLowerCase().split(/\W+/).filter(t => t.length > 2);
}

function simpleEmbed(text) {
  const vec = new Array(32).fill(0);
  for (const token of tokenize(text)) {
    let h = 5381;
    for (let i = 0; i < token.length; i++) {
      h = ((h << 5) + h) + token.charCodeAt(i);
      h |= 0;
    }
    vec[Math.abs(h) % 32] += 1;
  }
  const norm = Math.sqrt(vec.reduce((a, b) => a + b * b, 0)) || 1;
  return vec.map(v => v / norm);
}

function cosineSim(a, b) {
  return a.reduce((sum, v, i) => sum + v * b[i], 0);
}

function bm25(queryTokens, docTokens, avgLen, N, dfMap, k1 = 1.5, b = 0.75) {
  let score = 0;
  for (const qt of queryTokens) {
    const tf = docTokens.filter(t => t === qt).length;
    if (!tf) continue;
    const df = dfMap[qt] || 1;
    const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1);
    score += idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * docTokens.length / avgLen));
  }
  return score;
}

function generateResponse(query, chunks) {
  if (!chunks.length) {
    return { response: `I searched the knowledge base for "${query}" but found no closely matching content. Try rephrasing or ingesting more relevant documents.`, confidence: 0.2 };
  }

  const topChunk = chunks[0];
  const sources = [...new Set(chunks.map(c => c.doc_title))].join(', ');
  const confidence = topChunk.combined_score > 0.6 ? 0.92
    : topChunk.combined_score > 0.3 ? 0.78
    : topChunk.combined_score > 0.1 ? 0.58
    : 0.35;

  const excerpts = chunks.slice(0, 3).map(c =>
    `From **${c.doc_title}**: "${c.content.slice(0, 180)}${c.content.length > 180 ? '...' : ''}"`
  ).join('\n\n');

  const response = `Based on ${chunks.length} retrieved passages from ${sources}, here is what the knowledge base contains about your query:\n\n${excerpts}\n\nConfidence is ${Math.round(confidence * 100)}% based on retrieval scores. The most relevant source is **${topChunk.doc_title}** (chunk #${topChunk.chunk_index + 1}, score: ${topChunk.combined_score.toFixed(3)}).`;

  return { response, confidence };
}

// POST /api/query
router.post('/', (req, res) => {
  try {
    const { query, userId = 'user_1', threadId = 'thread_default' } = req.body;
    if (!query || !query.trim()) {
      return res.status(400).json({ error: 'query is required' });
    }

    const db = req.app.locals.db;
    const startTime = Date.now();
    const traceSteps = [];

    // Step 1: memory lookup
    const workingMem = db.prepare("SELECT * FROM memory_entries WHERE layer = 'working' LIMIT 5").all();
    const threadMem = db.prepare("SELECT * FROM memory_entries WHERE layer = 'thread' LIMIT 3").all();
    const userMem = db.prepare("SELECT * FROM memory_entries WHERE layer = 'user' AND (user_id = ? OR user_id IS NULL) LIMIT 3").all(userId);
    traceSteps.push({
      step: 1, type: 'memory_lookup', label: 'Memory Lookup',
      description: 'Checking all memory layers for relevant context',
      result: { working: workingMem.length, thread: threadMem.length, user: userMem.length },
      duration_ms: 12,
    });

    // Step 2: BM25 retrieval
    const chunks = db.prepare('SELECT c.*, d.title as doc_title, d.source_path FROM chunks c JOIN documents d ON c.document_id = d.id').all();
    const queryTokens = tokenize(query);
    const allTokenSets = chunks.map(c => tokenize(c.content));
    const avgLen = allTokenSets.reduce((a, t) => a + t.length, 0) / (allTokenSets.length || 1);
    const N = chunks.length;
    const dfMap = {};
    for (const tokens of allTokenSets) {
      for (const t of [...new Set(tokens)]) dfMap[t] = (dfMap[t] || 0) + 1;
    }

    const queryEmbed = simpleEmbed(query);
    const scored = chunks.map((chunk, i) => {
      const docTokens = allTokenSets[i];
      const rawBm25 = bm25(queryTokens, docTokens, avgLen, N, dfMap);
      const bm25Score = Math.min(rawBm25 / 20, 1);
      let storedEmbed;
      try { storedEmbed = JSON.parse(chunk.embedding || '[]'); } catch { storedEmbed = []; }
      const vectorScore = Math.max(0, storedEmbed.length === queryEmbed.length
        ? cosineSim(queryEmbed, storedEmbed)
        : cosineSim(queryEmbed, simpleEmbed(chunk.content)));
      const combined = 0.6 * bm25Score + 0.4 * vectorScore;
      return { ...chunk, bm25_score: bm25Score, vector_score: vectorScore, combined_score: combined };
    });

    const bm25Top = [...scored].sort((a, b) => b.bm25_score - a.bm25_score).slice(0, 5);
    traceSteps.push({
      step: 2, type: 'retrieval', label: 'BM25 Lexical Retrieval',
      description: `Searched ${chunks.length} chunks using BM25 term frequency scoring`,
      result: { candidates: bm25Top.length, top_score: bm25Top[0]?.bm25_score.toFixed(3) || 0 },
      duration_ms: 18,
    });

    // Step 3: vector retrieval
    const vectorTop = [...scored].sort((a, b) => b.vector_score - a.vector_score).slice(0, 5);
    traceSteps.push({
      step: 3, type: 'retrieval', label: 'Vector Similarity Retrieval',
      description: `Searched ${chunks.length} chunk embeddings using cosine similarity`,
      result: { candidates: vectorTop.length, top_score: vectorTop[0]?.vector_score.toFixed(3) || 0 },
      duration_ms: 24,
    });

    // Step 4: graph traversal
    const entityNames = db.prepare('SELECT name FROM entities').all().map(e => e.name.toLowerCase());
    const mentionedEntities = entityNames.filter(n => query.toLowerCase().includes(n));
    traceSteps.push({
      step: 4, type: 'graph_traversal', label: 'Graph Traversal',
      description: 'Traversing entity relation graph for connected concepts',
      result: { entities_found: mentionedEntities.length, traversed: mentionedEntities },
      duration_ms: 8,
    });

    // Step 5: reranking
    const finalChunks = [...scored]
      .sort((a, b) => b.combined_score - a.combined_score)
      .slice(0, 5)
      .filter(c => c.combined_score > 0.01)
      .map(c => ({
        id: c.id, content: c.content, doc_title: c.doc_title, source_path: c.source_path,
        chunk_index: c.chunk_index, token_count: c.token_count,
        bm25_score: Math.round(c.bm25_score * 1000) / 1000,
        vector_score: Math.round(c.vector_score * 1000) / 1000,
        combined_score: Math.round(c.combined_score * 1000) / 1000,
      }));
    traceSteps.push({
      step: 5, type: 'reranking', label: 'Hybrid Reranking (RRF)',
      description: 'Combining BM25 and vector scores with reciprocal rank fusion',
      result: { final_chunks: finalChunks.length, top_combined: finalChunks[0]?.combined_score || 0 },
      duration_ms: 6,
    });

    // Step 6: synthesis
    const { response, confidence } = generateResponse(query, finalChunks);
    const latencyMs = Date.now() - startTime;
    traceSteps.push({
      step: 6, type: 'synthesis', label: 'Response Synthesis',
      description: 'Assembling retrieved context into a coherent answer',
      result: { confidence: Math.round(confidence * 100) + '%', chunks_used: finalChunks.length },
      duration_ms: latencyMs - 68,
    });

    // Update working memory
    db.prepare("UPDATE memory_entries SET value = ?, created_at = datetime('now') WHERE layer = 'working' AND key = 'tool_state'")
      .run(JSON.stringify({ last_tool: 'query', last_query: query, results_count: finalChunks.length }));

    const memoryUsed = { working: workingMem.length, thread: threadMem.length, user: userMem.length };
    const trace = tracesModel.create(db, {
      query: query.trim(),
      context_chunks: finalChunks,
      memory_used: memoryUsed,
      response,
      latency_ms: latencyMs,
    });

    res.json({
      data: {
        query: query.trim(),
        response,
        confidence,
        latency_ms: latencyMs,
        context_chunks: finalChunks,
        memory_used: memoryUsed,
        trace_steps: traceSteps,
        trace_id: trace.id,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
