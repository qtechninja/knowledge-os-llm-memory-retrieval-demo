function getAll(db) {
  return db.prepare('SELECT * FROM documents ORDER BY ingested_at DESC').all();
}

function getById(db, id) {
  return db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
}

function create(db, { title, source_path, frontmatter, content }) {
  const stmt = db.prepare(
    'INSERT INTO documents (title, source_path, frontmatter, content) VALUES (?, ?, ?, ?)'
  );
  const result = stmt.run(title, source_path, JSON.stringify(frontmatter || {}), content);
  return getById(db, result.lastInsertRowid);
}

function getStats(db) {
  return {
    documents: db.prepare('SELECT COUNT(*) as n FROM documents').get().n,
    chunks: db.prepare('SELECT COUNT(*) as n FROM chunks').get().n,
    entities: db.prepare('SELECT COUNT(*) as n FROM entities').get().n,
    claims: db.prepare('SELECT COUNT(*) as n FROM claims').get().n,
    memory_entries: db.prepare('SELECT COUNT(*) as n FROM memory_entries').get().n,
    query_traces: db.prepare('SELECT COUNT(*) as n FROM query_traces').get().n,
  };
}

module.exports = { getAll, getById, create, getStats };
