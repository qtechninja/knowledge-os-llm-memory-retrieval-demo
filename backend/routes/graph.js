const router = require('express').Router();
const entityModel = require('../models/entities');

// GET /api/graph/entities
router.get('/entities', (req, res) => {
  try {
    const { entities, relations } = entityModel.getAllWithRelations(req.app.locals.db);
    res.json({ data: { entities, relations } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/graph/entities/:id
router.get('/entities/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });

    const db = req.app.locals.db;
    const entity = entityModel.getById(db, id);
    if (!entity) return res.status(404).json({ error: 'Entity not found' });

    const relations = db.prepare(`
      SELECT er.*, e1.name as source_name, e2.name as target_name
      FROM entity_relations er
      JOIN entities e1 ON er.source_id = e1.id
      JOIN entities e2 ON er.target_id = e2.id
      WHERE er.source_id = ? OR er.target_id = ?
    `).all(id, id);

    res.json({ data: { entity, relations } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
