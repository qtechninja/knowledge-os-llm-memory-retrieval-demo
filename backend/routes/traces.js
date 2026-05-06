const router = require('express').Router();
const tracesModel = require('../models/traces');

function parseTrace(t) {
  return {
    ...t,
    context_chunks: (() => { try { return JSON.parse(t.context_chunks); } catch { return []; } })(),
    memory_used: (() => { try { return JSON.parse(t.memory_used); } catch { return {}; } })(),
  };
}

// GET /api/traces
router.get('/', (req, res) => {
  try {
    const traces = tracesModel.getAll(req.app.locals.db);
    res.json({ data: traces.map(parseTrace) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/traces/:id
router.get('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const trace = tracesModel.getById(req.app.locals.db, id);
    if (!trace) return res.status(404).json({ error: 'Trace not found' });
    res.json({ data: parseTrace(trace) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
