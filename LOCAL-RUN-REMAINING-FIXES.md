# Remaining fixes for a complete local run

This checklist covers what still needs attention after the local URL and
startup documentation updates. The core services use these local addresses:

| Service | Address |
|---|---|
| React/Vite client | `http://localhost:5173` |
| Express REST API | `http://localhost:5000/api/v1` |
| Socket.IO | `http://localhost:5000` |
| FastAPI AI service | `http://localhost:8000` |
| MongoDB | Cloud cluster from `MONGODB_URI` in `Server/.env` |

## Required before the full app can be used

- [ ] **Configure MongoDB Cloud access.** The backend exits at startup if it
  cannot connect to `MONGODB_URI` (`Server/src/config/database.js`). Keep the
  cloud connection string in `Server/.env`, include the database name, and
  allow your current IP in the cluster network access settings.
- [ ] **Configure Groq.** Put a working `GROQ_API_KEY` in
  `ai-service/.env`. The AI service refuses startup when this key or the
  required `AI_SERVICE_TOKEN` is missing.
- [ ] **Configure Qdrant Cloud.** Set `QDRANT_URL`, `QDRANT_API_KEY`, and
  `QDRANT_COLLECTION=collix_vectors` in `ai-service/.env`. The collection
  must be a 384D float32 cosine collection with the indexed tenant field
  `groupId` (`is_tenant=true`). The AI service validates these settings and
  collection details at startup.
- [ ] **Set the backend-to-AI token.** Put the same strong
  `AI_SERVICE_TOKEN` in `Server/.env` and `ai-service/.env`. The backend uses
  it for ingestion, AI questions, workspace prompts, and scoped vector
  deletion.
- [ ] **Set backend request timeouts if needed.** In `Server/.env`,
  `AI_TIMEOUT_MS` controls question and workspace-prompt calls (default
  `120000` ms), while `AI_INGEST_TIMEOUT_MS` controls ingestion and vector
  deletion (default `300000` ms).
- [ ] **Configure document storage.** Uploads currently use ImageKit through
  `Server/src/providers/storage/imagekit.provider.js`. Set
  `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, and
  `IMAGEKIT_URL_ENDPOINT` in `Server/.env`. To make document upload fully
  self-contained on localhost, implement a local storage provider and a
  permission-checked document download route, then make local storage the
  development default.
- [ ] **Remove or replace the placeholder public HTML file.**
  `Client/public/index.html` contains only `// TODO: implement\n`. The app's
  real entry HTML is `Client/index.html`; remove the placeholder so Vite
  cannot serve or copy a bogus `index.html` from the public directory.

## Broken behavior to fix for a complete local experience

- [x] **Use one Socket.IO room name for document events.** Chat joins the room
  named by the group ID in `Server/src/socket/chat.socket.js`, but document
  created, processing, and deleted events now emit to the same group-ID room
  in `Server/src/services/document.service.js` and
  `Server/src/services/rag/documentProcessor.service.js`.
- [ ] **Handle AI service outages clearly.** AI calls currently depend on
  `AI_SERVICE_URL` being reachable from the backend. Keep it set to
  `http://localhost:8000` and surface a useful UI message when the AI service
  is stopped or its Groq key is invalid.
- [ ] **Keep local ports aligned.** The client expects API `5000` and socket
  `5000`; the backend allows the client origin `5173`; the AI service uses
  `8000`. If any port changes, update both the relevant `.env` value and the
  matching CORS configuration. Vite is configured to fail rather than silently
  switch ports.

## Incomplete endpoints and non-blocking features

These do not prevent the frontend from starting, but the related features
remain unavailable or incomplete:

- [ ] **Logout and refresh endpoints:** `Server/src/controllers/auth.controller.js`
  contains unimplemented handlers, and `Server/src/routes/auth.routes.js`
  does not register them. The current client logout only clears local auth
  state; there is no server logout or refresh flow.
- [ ] **Group update and deletion:** unimplemented controller handlers exist
  in `Server/src/controllers/group.controller.js`, but no routes are wired in
  `Server/src/routes/group.routes.js`.
- [ ] **Notification preferences in the client:** the backend provides
  `GET/PATCH /api/v1/notifications/preferences`, but
  `Client/src/api/notifications.api.js` has no methods for them and the UI
  does not expose preference settings.
- [ ] **Rate limiting:** `Server/src/middleware/rateLimit.middleware.js` is a
  placeholder. The socket registration accepts an optional rate-limit guard,
  but the server does not provide one.
- [ ] **Resolve the unused vector metadata model:**
  `Server/src/models/EmbeddingChunk.js` is a placeholder and is not used by
  the active Qdrant-backed RAG implementation. Remove it or implement it only
  if MongoDB vector metadata becomes an explicit requirement.

## Verification checklist

After the fixes above, verify manually in order:

1. `http://localhost:8000/health` returns a liveness response and
   `http://localhost:8000/ready` returns `{"status":"ready","vectorStore":"qdrant"}`.
2. `http://localhost:5000/api/v1/health` returns a healthy response.
3. `http://localhost:5173` loads the login/register screen without browser
   console errors.
4. Register, sign in, create a group, and exchange messages between two
   browser sessions to verify REST and Socket.IO.
5. Ask the group AI a question and confirm a saved AI reply appears.
6. Upload a document and confirm it reaches `ready`, appears for group
   members, and can be retrieved in AI answers.

The full startup commands and environment setup are in [README.md](README.md).
