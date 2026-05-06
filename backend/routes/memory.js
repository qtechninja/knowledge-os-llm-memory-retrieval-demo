const router = require('express').Router();
const memoryModel = require('../models/memory');

// GET /api/memory/:layer
router.get('/:layer', (req, res) => {
  try {
    const { layer } = req.params;
    if (!memoryModel.VALID_LAYERS.includes(layer)) {
      return res.status(400).json({
        error: `Invalid layer. Must be one of: ${memoryModel.VALID_LAYERS.join(', ')}`,
      });
    }
    const entries = memoryModel.getByLayer(req.app.locals.db, layer);
    const parsed = entries.map(e => ({
      ...e,
      value: (() => { try { return JSON.parse(e.value); } catch { return e.value; } })(),
    }));
    res.json({ data: parsed, layer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/memory (all layers)
router.get('/', (req, res) => {
  try {
    const db = req.app.locals.db;
    const result = {};
    for (const layer of memoryModel.VALID_LAYERS) {
      result[layer] = memoryModel.getByLayer(db, layer).map(e => ({
        ...e,
        value: (() => { try { return JSON.parse(e.value); } catch { return e.value; } })(),
      }));
    }
    res.json({ data: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/memory
router.post('/', (req, res) => {
  try {
    const { layer, key, value, user_id, thread_id, ttl } = req.body;
    if (!layer || !key || value === undefined) {
      return res.status(400).json({ error: 'layer, key, and value are required' });
    }
    if (!memoryModel.VALID_LAYERS.includes(layer)) {
      return res.status(400).json({ error: `Invalid layer. Must be one of: ${memoryModel.VALID_LAYERS.join(', ')}` });
    }
    const entry = memoryModel.upsert(req.app.locals.db, { layer, key, value, user_id, thread_id, ttl });
    res.status(201).json({ data: { ...entry, value: (() => { try { return JSON.parse(entry.value); } catch { return entry.value; } })() } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/memory/:id
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    memoryModel.deleteById(req.app.locals.db, id);
    res.json({ data: { deleted: true } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
