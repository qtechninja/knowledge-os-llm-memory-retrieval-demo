function getAll(db) {
  return db.prepare('SELECT * FROM query_traces ORDER BY created_at DESC').all();
}

function getById(db, id) {
  return db.prepare('SELECT * FROM query_traces WHERE id = ?').get(id);
}

function create(db, { query, context_chunks, memory_used, response, latency_ms }) {
  const result = db.prepare(
    'INSERT INTO query_traces (query, context_chunks, memory_used, response, latency_ms) VALUES (?, ?, ?, ?, ?)'
  ).run(
    query,
    JSON.stringify(context_chunks || []),
    JSON.stringify(memory_used || {}),
    response,
    latency_ms || 0
  );
  return getById(db, result.lastInsertRowid);
}

module.exports = { getAll, getById, create };
