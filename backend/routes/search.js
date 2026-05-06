const router = require('express').Router();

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

function bm25Score(queryTokens, docTokens, avgDocLen, N, dfMap, k1 = 1.5, b = 0.75) {
  let score = 0;
  const docLen = docTokens.length;
  for (const qt of queryTokens) {
    const tf = docTokens.filter(t => t === qt).length;
    if (tf === 0) continue;
    const df = dfMap[qt] || 1;
    const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1);
    const norm = (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * docLen / avgDocLen));
    score += idf * norm;
  }
  return score;
}

// GET /api/search?q=&mode=hybrid|bm25|vector
router.get('/', (req, res) => {
  try {
    const { q, mode = 'hybrid' } = req.query;
    if (!q || !q.trim()) {
      return res.status(400).json({ error: 'Query parameter q is required' });
    }

    const db = req.app.locals.db;
    const chunks = db.prepare(`
      SELECT c.*, d.title as doc_title, d.source_path
      FROM chunks c JOIN documents d ON c.document_id = d.id
    `).all();

    if (!chunks.length) return res.json({ data: [], mode, query: q });

    const queryTokens = tokenize(q);
    const queryEmbed = simpleEmbed(q);

    const allTokenSets = chunks.map(c => tokenize(c.content));
    const avgDocLen = allTokenSets.reduce((a, t) => a + t.length, 0) / allTokenSets.length;
    const N = chunks.length;

    const dfMap = {};
    for (const tokens of allTokenSets) {
      for (const t of [...new Set(tokens)]) {
        dfMap[t] = (dfMap[t] || 0) + 1;
      }
    }

    const maxBm25 = 20;

    const results = chunks.map((chunk, i) => {
      const docTokens = allTokenSets[i];
      const rawBm25 = bm25Score(queryTokens, docTokens, avgDocLen, N, dfMap);
      const bm25 = Math.min(rawBm25 / maxBm25, 1);

      let vectorScore = 0;
      if (mode !== 'bm25') {
        let storedEmbed;
        try { storedEmbed = JSON.parse(chunk.embedding || '[]'); } catch { storedEmbed = []; }
        vectorScore = storedEmbed.length === queryEmbed.length
          ? Math.max(0, cosineSim(queryEmbed, storedEmbed))
          : Math.max(0, cosineSim(queryEmbed, simpleEmbed(chunk.content)));
      }

      const combined = mode === 'bm25' ? bm25
        : mode === 'vector' ? vectorScore
        : 0.6 * bm25 + 0.4 * vectorScore;

      return {
        id: chunk.id,
        content: chunk.content,
        doc_title: chunk.doc_title,
        source_path: chunk.source_path,
        document_id: chunk.document_id,
        chunk_index: chunk.chunk_index,
        token_count: chunk.token_count,
        bm25_score: Math.round(bm25 * 1000) / 1000,
        vector_score: Math.round(vectorScore * 1000) / 1000,
        combined_score: Math.round(combined * 1000) / 1000,
      };
    });

    results.sort((a, b) => b.combined_score - a.combined_score);
    const top = results.slice(0, 8).filter(r => r.combined_score > 0.01);

    res.json({ data: top, mode, query: q, total_chunks: chunks.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
