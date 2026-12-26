# Architecture & Design Decisions

This document records the technical decisions, trade-offs, and known caveats across the DevTinder Backend codebase.

---

## 1. Native ES Modules (`"type": "module"`)
- **Files:** `package.json`, all files under `src/`
- **Decision:** Configured the package as native ESM (`"type": "module"`) and used `import`/`export` syntax throughout with explicit `.js` file extensions on relative imports.
- **Rationale:** Aligns with modern Node.js standards and eliminates mixing `require()` with ESM packages.
- **Trade-off:** Requires explicit file extensions on relative imports and `import 'dotenv/config'` at entry points before modules that read `process.env`.

---

## 2. Database-First Server Boot & Shared HTTP Server for Socket.IO
- **Files:** `src/app.js`, `src/config/database.js`, `src/utils/socket.js`
- **Decision:** Wrapped Express in Node's `http.createServer(app)`, attached Socket.IO via `initializeSocket(server)`, and called `server.listen(port)` only after `connectDB()` resolves.
- **Rationale:** Allows REST endpoints and Socket.IO WebSockets to share port `3000` while preventing traffic before MongoDB is connected.
- **Trade-off:** Server startup fails immediately if `MONGO_URI` is invalid or unreachable.

---

## 3. Modular Express Routers & CORS Configuration
- **Files:** `src/app.js`, `src/routes/auth.js`, `src/routes/profile.js`, `src/routes/requests.js`, `src/routes/user.js`, `src/routes/chat.js`
- **Decision:**
  - Split handlers into five `express.Router()` modules (`authRouter`, `profileRouter`, `requestRouter`, `userRouter`, `chatRouter`), all mounted at `"/"`.
  - Enabled `cors({ origin: process.env.FRONTEND_URL, credentials: true })` for both Express and Socket.IO.
- **Rationale:** Keeps domain logic separated and enables cross-origin cookie-based auth from the Angular dev server (`http://localhost:4200`).
- **Trade-off:** Mounting all routers at `"/"` requires globally unique paths across router files.

---

## 4. Cookie-Based Stateless JWT Authentication & Logout
- **Files:** `src/app.js`, `src/routes/auth.js`, `src/routes/profile.js`, `src/middlewares/auth.js`
- **Decision:**
  - `POST /signup` persists profile fields alongside hashed credentials (`gender`, `photoUrl`, and `about` default to `undefined` when empty) and returns JSON.
  - `POST /login` signs a JWT containing `{ _id: user._id }` (`expiresIn: '1h'`), sets `res.cookie("token", token)`, strips `password` using `user.toObject()`, and returns `{ success: true, message, data: userdetails }`.
  - `POST /logout` expires the cookie and returns `{ success: true, message: 'Logout successful' }`.
  - `userAuth` verifies `req.cookies.token`, queries `User.findById(decodedToken._id)`, attaches `req.user`, and returns HTTP `401` on failure.
  - `GET /profile` strips `password` via `req.user.toObject()` before responding.
- **Rationale:** Consistent JSON responses simplify Angular `HttpClient` integration, and `401` properly distinguishes auth failures from bad requests.

---

## 5. Connection Request State Model & Paginated Feed (`GET /feed`)
- **Files:** `src/models/connectionRequest.js`, `src/routes/requests.js`, `src/routes/user.js`
- **Decision:**
  - Modeled connections as a separate `connectionRequest` collection (`timestamps: true`) with bidirectional duplicate checks and a `pre("save")` self-request guard.
  - `GET /user/requests/received` and `GET /user/connections` return `{ success: true, data }` using `USER_SAFE_DATA` (now using `photoUrl`).
  - `GET /feed` excludes the logged-in user and every user appearing in any existing `connectionRequest`, supporting optional `page` (default `1`) and `limit` (default `10`, max `50`).
- **Rationale:** Ensures swiped/connected users never reappear in the feed and limits payload size on large user collections.

---

## 6. Real-Time Chat with Socket.IO & MongoDB Persistence
- **Files:** `src/models/chat.js`, `src/routes/chat.js`, `src/utils/socket.js`
- **Decision:**
  - Stored conversations in a `Chat` collection with `participants` (`[ObjectId]`) and embedded `messages` (`{ senderId, message }` with `{ timestamps: true }` for `createdAt`/`updatedAt`).
  - Derived Socket.IO room IDs deterministically by hashing `[userId, targetUserId].sort().join("_")` with SHA-256 (`getSecretRoomId`).
  - `sendMessage` persists each message to MongoDB before emitting `messageReceived` to the room.
  - `GET /chat/:targetUserId` creates a chat document if missing, builds a `nameById` map from populated `participants` (avoiding extra DB queries per message), and returns `{ success: true, data: messages }` shaped with `{ senderId, senderName, message, createdAt }`.
  - For live socket messages, the frontend sends `senderName` to avoid a per-message DB lookup.
- **Trade-off:** Trusting client-supplied `userId` and `senderName` on socket events keeps the handler simple while developing, but is not hardened against spoofing until socket handshake authentication is added (see caveats below).

---

## 7. Layered Input & Schema Validation
- **Files:** `src/utils/validation.js`, `src/models/user.js`, `src/routes/auth.js`, `src/routes/profile.js`
- **Decision:**
  - Fixed field casing in `validateEditProfileData` (`lastName`, `emailId`, `photoUrl`) and fixed Mongoose's lowercase `validate(value)` on `gender` in `src/models/user.js`.
  - `validateSignUpData` validates required fields, name length, email format, and password strength before hashing.

---

## 8. Static Checking with `jsconfig.json` + ESLint 10
- **Files:** `jsconfig.json`, `eslint.config.js`, `.vscode/extensions.json`, `.vscode/settings.json`, `package.json`
- **Decision:** Enabled TypeScript semantic checking for JavaScript (`"checkJs": true` with `NodeNext` resolution) alongside ESLint 10 flat config (`@eslint/js` recommended rules + `globals.node`).

---

## 9. Observed Caveats & Recommended Follow-ups

1. **`.env` is tracked by git:** `git ls-files .env` reports `.env` as tracked even though `.gitignore` excludes it. Untrack it with `git rm --cached .env` (and rotate secrets if previously pushed).
2. **Unauthenticated Socket.IO handshake (`src/utils/socket.js`):** Socket events currently trust `userId` and `senderName` from the client and do not verify that the two users share an `"accepted"` connection. Add an `io.use(...)` middleware that verifies the JWT `token` cookie, loads the user once per connection, and checks connection status before joining/sending.
3. **Profile edit validation not invoked (`src/routes/profile.js:19`):** `if (!validateEditProfileData)` checks the function reference (always truthy) instead of calling `if (!validateEditProfileData(req))`, so unallowed fields (such as `password`) are not blocked.
4. **Password leaked on `PATCH /profile/edit` (`src/routes/profile.js:26-29`):** Returns `loggedInUser` directly without stripping `password` via `.toObject()`.
5. **Unimplemented password update route (`src/routes/profile.js:35-41`):** `PATCH /profile/password` currently has an empty `try` block and sends no response.
6. **Cookie security flags (`src/routes/auth.js:49`):** `res.cookie("token", token)` omits `{ httpOnly: true }` (and `secure: true` / `sameSite` in production).
7. **Inconsistent error response formats:** `/login` catch, `userAuth`, `/feed`, `/user/*`, and `/profile/edit` catch still return plain text (`res.send(...)`), while `/signup`, `/logout`, `/profile`, and `/chat/*` return JSON.
8. **Debug logs still present:** Remove `console.log(passwordHash)` (`src/routes/auth.js:15`), `console.log("hi login")` (`src/routes/auth.js:37`), and `console.log(chat)` (`src/routes/chat.js:18`).
9. **Minor cleanups:**
   - `src/routes/user.js:34-35`: `{ toUserId: loggedInUser }` passes the full `User` document instead of `loggedInUser._id`.
   - `src/middlewares/auth.js:2`: `import 'dotenv/config'` is redundant since `src/app.js` loads it at startup.
   - `package.json`: `"main"` points to `"index.js"` instead of `"src/app.js"`.
   - Older chat messages saved before `{ timestamps: true }` was added to `messageSchema` will not have `createdAt`.
