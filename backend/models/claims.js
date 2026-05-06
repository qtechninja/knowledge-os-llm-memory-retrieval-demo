const VALID_STATES = ['created', 'reinforced', 'contradicted', 'superseded', 'resolved'];

function getAll(db) {
  return db.prepare(`
    SELECT c.*, d.title as source_title
    FROM claims c
    LEFT JOIN documents d ON c.source_id = d.id
    ORDER BY c.updated_at DESC
  `).all();
}

function getById(db, id) {
  return db.prepare(`
    SELECT c.*, d.title as source_title
    FROM claims c LEFT JOIN documents d ON c.source_id = d.id
    WHERE c.id = ?
  `).get(id);
}

function create(db, { content, source_id, state, confidence, evidence }) {
  const stmt = db.prepare(
    'INSERT INTO claims (content, source_id, state, confidence, evidence) VALUES (?, ?, ?, ?, ?)'
  );
  const result = stmt.run(
    content,
    source_id || null,
    state || 'created',
    confidence ?? 0.8,
    JSON.stringify(evidence || [])
  );
  return getById(db, result.lastInsertRowid);
}

function updateState(db, id, state) {
  if (!VALID_STATES.includes(state)) {
    throw new Error(`Invalid state. Must be one of: ${VALID_STATES.join(', ')}`);
  }
  db.prepare(
    "UPDATE claims SET state = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(state, id);
  return getById(db, id);
}

module.exports = { getAll, getById, create, updateState, VALID_STATES };
