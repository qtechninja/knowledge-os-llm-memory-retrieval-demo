function getAll(db) {
  return db.prepare(`
    SELECT c.*, d.title as doc_title, d.source_path
    FROM chunks c JOIN documents d ON c.document_id = d.id
    ORDER BY c.document_id, c.chunk_index
  `).all();
}

function getByDocument(db, documentId) {
  return db.prepare('SELECT * FROM chunks WHERE document_id = ? ORDER BY chunk_index').all(documentId);
}

function create(db, { document_id, content, embedding, chunk_index, token_count }) {
  const stmt = db.prepare(
    'INSERT INTO chunks (document_id, content, embedding, chunk_index, token_count) VALUES (?, ?, ?, ?, ?)'
  );
  const result = stmt.run(document_id, content, JSON.stringify(embedding || []), chunk_index, token_count || 0);
  return db.prepare('SELECT * FROM chunks WHERE id = ?').get(result.lastInsertRowid);
}

module.exports = { getAll, getByDocument, create };
