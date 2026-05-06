const router = require('express').Router();
const claimsModel = require('../models/claims');

// GET /api/claims
router.get('/', (req, res) => {
  try {
    const claims = claimsModel.getAll(req.app.locals.db);
    const parsed = claims.map(c => ({
      ...c,
      evidence: (() => { try { return JSON.parse(c.evidence); } catch { return []; } })(),
    }));
    res.json({ data: parsed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/claims/:id
router.get('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const claim = claimsModel.getById(req.app.locals.db, id);
    if (!claim) return res.status(404).json({ error: 'Claim not found' });
    res.json({ data: { ...claim, evidence: (() => { try { return JSON.parse(claim.evidence); } catch { return []; } })() } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/claims
router.post('/', (req, res) => {
  try {
    const { content, source_id, state, confidence, evidence } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'content is required' });
    }
    if (state && !claimsModel.VALID_STATES.includes(state)) {
      return res.status(400).json({ error: `Invalid state. Must be one of: ${claimsModel.VALID_STATES.join(', ')}` });
    }
    if (confidence !== undefined && (confidence < 0 || confidence > 1)) {
      return res.status(400).json({ error: 'confidence must be between 0 and 1' });
    }
    const claim = claimsModel.create(req.app.locals.db, { content: content.trim(), source_id, state, confidence, evidence });
    res.status(201).json({ data: { ...claim, evidence: (() => { try { return JSON.parse(claim.evidence); } catch { return []; } })() } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/claims/:id/state
router.patch('/:id/state', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const { state } = req.body;
    if (!state) return res.status(400).json({ error: 'state is required' });

    const existing = claimsModel.getById(req.app.locals.db, id);
    if (!existing) return res.status(404).json({ error: 'Claim not found' });

    const updated = claimsModel.updateState(req.app.locals.db, id, state);
    res.json({ data: { ...updated, evidence: (() => { try { return JSON.parse(updated.evidence); } catch { return []; } })() } });
  } catch (err) {
    if (err.message.includes('Invalid state')) return res.status(400).json({ error: err.message });
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
