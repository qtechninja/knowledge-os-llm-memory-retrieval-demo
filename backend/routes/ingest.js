const router = require('express').Router();
const documentModel = require('../models/documents');
const chunkModel = require('../models/chunks');

function simpleEmbed(text) {
  const vec = new Array(32).fill(0);
  const tokens = text.toLowerCase().split(/\W+/).filter(t => t.length > 2);
  for (const token of tokens) {
    let h = 5381;
    for (let i = 0; i < token.length; i++) {
      h = ((h << 5) + h) + token.charCodeAt(i);
      h |= 0;
    }
    vec[Math.abs(h) % 32] += 1;
  }
  const norm = Math.sqrt(vec.reduce((a, b) => a + b * b, 0)) || 1;
  return vec.map(v => v / norm);
}

function splitIntoChunks(text, maxTokens = 120) {
  const paragraphs = text.split(/\n\n+/).filter(p => p.trim().length > 20);
  const chunks = [];
  let current = '';

  for (const para of paragraphs) {
    const words = para.split(/\s+/);
    if (current.split(/\s+/).length + words.length > maxTokens && current) {
      chunks.push(current.trim());
      current = para;
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.length ? chunks : [text.slice(0, 600)];
}

function extractEntitiesFromContent(db, content) {
  const knownEntities = db.prepare('SELECT id, name FROM entities').all();
  const found = [];
  const lower = content.toLowerCase();
  for (const entity of knownEntities) {
    if (lower.includes(entity.name.toLowerCase())) {
      found.push(entity);
    }
  }
  return found;
}

// GET /api/ingest (list all documents)
router.get('/', (req, res) => {
  try {
    res.json({ data: documentModel.getAll(req.app.locals.db) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/ingest
router.post('/', (req, res) => {
  try {
    const { title, source_path, content, frontmatter } = req.body;

    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'title is required' });
    }
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ error: 'content is required' });
    }

    const db = req.app.locals.db;

    const doc = documentModel.create(db, {
      title: title.trim(),
      source_path: source_path || `uploads/${Date.now()}.md`,
      frontmatter: frontmatter || {},
      content: content.trim(),
    });

    const rawChunks = splitIntoChunks(content.trim());
    const createdChunks = rawChunks.map((chunkContent, idx) => {
      const tokenCount = chunkContent.split(/\s+/).length;
      return chunkModel.create(db, {
        document_id: doc.id,
        content: chunkContent,
        embedding: simpleEmbed(chunkContent),
        chunk_index: idx,
        token_count: tokenCount,
      });
    });

    const mentionedEntities = extractEntitiesFromContent(db, content);

    res.status(201).json({
      data: {
        document: doc,
        chunks_created: createdChunks.length,
        entities_mentioned: mentionedEntities.length,
        entities: mentionedEntities.map(e => e.name),
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
