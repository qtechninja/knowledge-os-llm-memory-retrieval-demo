# MVP Plan: Knowledge OS — LLM Memory & Retrieval Demo

## Description
A working demo of a multi-layer Knowledge Operating System with hybrid retrieval, claim lifecycle tracking, and a live agent query interface backed by DuckDB and vector embeddings.

## Tech Stack
- **frontend**: React + Vite + Tailwind CSS
- **backend**: Python + FastAPI
- **database**: DuckDB + sqlite-vec (vector embeddings)
- **testing**: Playwright

## Features
1. Markdown Ingestion Pipeline — Parse markdown files with frontmatter, extract entities and claims, store chunked embeddings in DuckDB
2. Hybrid Retrieval — BM25 lexical + vector similarity + graph traversal combined with reranking and per-result provenance display
3. Multi-Layer Memory Architecture — Visual working/thread/user/org memory layers updated in real time during agent queries
4. Claim Lifecycle Tracker — Claims transition through created → reinforced/contradicted → superseded/resolved with full audit trail
5. Agent Query Interface — Live reasoning trace showing context assembly, tool calls, retrieved chunks, and confidence-scored answers

## Pages
- Dashboard
- Knowledge Graph
- Memory Layers
- Agent Query
- Claims

## API Endpoints
- POST /api/ingest
- GET /api/search?q=&mode=hybrid
- GET /api/memory/{layer}
- POST /api/query
- GET /api/claims
- PATCH /api/claims/{id}/state
- GET /api/graph/entities
- GET /api/traces

## Data Models
### Document
Fields: id, title, source_path, frontmatter, content, ingested_at

### Chunk
Fields: id, document_id, content, embedding, chunk_index, token_count

### Entity
Fields: id, name, type, description, confidence, created_at

### Claim
Fields: id, content, source_id, state, confidence, evidence, created_at, updated_at

### Memory
Fields: id, layer, key, value, user_id, thread_id, ttl, created_at

### QueryTrace
Fields: id, query, context_chunks, memory_used, response, latency_ms, created_at
