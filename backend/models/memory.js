const VALID_LAYERS = ['working', 'thread', 'user', 'org'];

function getAll(db) {
  return db.prepare('SELECT * FROM memory_entries ORDER BY layer, created_at DESC').all();
}

function getByLayer(db, layer) {
  return db.prepare('SELECT * FROM memory_entries WHERE layer = ? ORDER BY created_at DESC').all(layer);
}

function upsert(db, { layer, key, value, user_id, thread_id, ttl }) {
  const existing = db.prepare(
    'SELECT id FROM memory_entries WHERE layer = ? AND key = ? AND (user_id = ? OR user_id IS NULL)'
  ).get(layer, key, user_id || null);

  if (existing) {
    db.prepare('UPDATE memory_entries SET value = ?, created_at = datetime(\'now\') WHERE id = ?')
      .run(JSON.stringify(value), existing.id);
    return db.prepare('SELECT * FROM memory_entries WHERE id = ?').get(existing.id);
  }

  const result = db.prepare(
    'INSERT INTO memory_entries (layer, key, value, user_id, thread_id, ttl) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(layer, key, JSON.stringify(value), user_id || null, thread_id || null, ttl || null);
  return db.prepare('SELECT * FROM memory_entries WHERE id = ?').get(result.lastInsertRowid);
}

function deleteById(db, id) {
  db.prepare('DELETE FROM memory_entries WHERE id = ?').run(id);
}

module.exports = { getAll, getByLayer, upsert, deleteById, VALID_LAYERS };
