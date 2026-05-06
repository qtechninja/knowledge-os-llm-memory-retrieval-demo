function getAll(db) {
  return db.prepare('SELECT * FROM entities ORDER BY confidence DESC').all();
}

function getById(db, id) {
  return db.prepare('SELECT * FROM entities WHERE id = ?').get(id);
}

function create(db, { name, type, description, confidence }) {
  const stmt = db.prepare(
    'INSERT INTO entities (name, type, description, confidence) VALUES (?, ?, ?, ?)'
  );
  const result = stmt.run(name, type, description || null, confidence ?? 0.8);
  return getById(db, result.lastInsertRowid);
}

function getAllWithRelations(db) {
  const entities = getAll(db);
  const relations = db.prepare(`
    SELECT er.*, e1.name as source_name, e2.name as target_name
    FROM entity_relations er
    JOIN entities e1 ON er.source_id = e1.id
    JOIN entities e2 ON er.target_id = e2.id
  `).all();
  return { entities, relations };
}

module.exports = { getAll, getById, create, getAllWithRelations };
