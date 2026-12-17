# Architecture & Design Decisions

This document records the technical decisions, trade-offs, and known caveats observed across the DevTinder Backend codebase, including notes relevant to building the Angular frontend.

---

## 1. Native ES Modules (`"type": "module"`)
- **Files:** `package.json`, all files under `src/`
- **Decision:** Configured the package as native ESM (`"type": "module"`) and used `import`/`export` syntax throughout with explicit `.js` file extensions on relative imports.
- **Rationale:** Aligns with modern Node.js standards and eliminates mixing `require()` with ESM packages.
- **Trade-off:** Requires explicit file extensions on relative imports and `import 'dotenv/config'` at entry points before modules that read `process.env`.

---

## 2. Database-First Server Boot
- **Files:** `src/app.js`, `src/config/database.js`
- **Decision:** `connectDB()` is chained before calling `app.listen(port)`.
- **Rationale:** Prevents the HTTP server from accepting API traffic before MongoDB is connected and ready to serve queries.
- **Trade-off:** Server startup fails immediately if `MONGO_URI` is invalid or unreachable.

---

## 3. Modular Express Routers by Domain
- **Files:** `src/app.js`, `src/routes/auth.js`, `src/routes/profile.js`, `src/routes/requests.js`, `src/routes/user.js`
- **Decision:** Split route handlers into four `express.Router()` modules (`authRouter`, `profileRouter`, `requestRouter`, `userRouter`) and mounted all of them at `"/"` in `src/app.js`.
- **Rationale:** Separates authentication, profile management, connection-request state transitions, and user connection/inbox queries while keeping `src/app.js` focused on global middleware and server startup.
- **Trade-off:** Mounting all routers at `"/"` requires globally unique path strings across router files (instead of mounting under prefixes like `/auth` or `/profile`).

---

## 4. Cookie-Based Stateless JWT Authentication & Logout
- **Files:** `src/app.js`, `src/routes/auth.js`, `src/middlewares/auth.js`
- **Decision:**
  - `POST /login` signs a JWT containing `{ _id: user._id }` with `process.env.JWT_TOKEN` (`expiresIn: '1h'`) and sends it via `res.cookie("token", token)`.
  - `POST /logout` clears the cookie via `res.cookie('token', null, { expires: new Date(Date.now()) })`.
  - Protected routes (`profileRouter`, `requestRouter`, `userRouter`) use `userAuth`, which reads `req.cookies.token` (via `cookie-parser`), verifies the JWT, loads the user from MongoDB, and attaches it to `req.user`.
- **Rationale:** Keeps authentication stateless on the server while letting browsers/Postman store and send credentials automatically via cookies.
- **Trade-off:** Requires `cookie-parser` (`app.use(cookieParser())`), a DB lookup per protected request, and cross-origin cookie/CORS configuration when called from an Angular frontend.

---

## 5. Connection Request State Model & Bidirectional Duplicate Prevention
- **Files:** `src/models/connectionRequest.js`, `src/routes/requests.js`, `src/routes/user.js`
- **Decision:**
  - Modeled connections as a separate `connectionRequest` collection referencing `"User"` via `fromUserId` and `toUserId` (`timestamps: true`).
  - `POST /request/send/:status/:toUserId` restricts initial actions to `["ignored", "interested"]`, checks target user existence, and queries `$or` in both directions (`from -> to` and `to -> from`) to block duplicate requests.
  - A Mongoose 9 `pre("save")` hook (promise/async style without `next` callback) rejects self-requests (`fromUserId.equals(toUserId)`).
  - `POST /request/review/:status/:requestId` restricts review actions to `["accepted", "rejected"]`, requires `toUserId: loggedUser._id` and `status: "interested"`, ensuring only the recipient can respond to a pending interest.
  - `GET /user/requests/received` and `GET /user/connections` use `.populate(..., USER_SAFE_DATA)` to expose public profile fields without leaking credentials or emails.

---

## 6. Layered Input & Schema Validation
- **Files:** `src/utils/validation.js`, `src/models/user.js`, `src/routes/auth.js`, `src/routes/profile.js`
- **Decision:**
  - `validateSignUpData` validates required fields, name length, email format, and password strength before `bcrypt.hash(password, 10)` on `POST /signup`.
  - `validateEditProfileData` defines an allowlist of editable user fields for `PATCH /profile/edit`.
  - Mongoose schema enforces persistence constraints (`required`, `unique`, `minLength`, `maxLength`, `lowercase`, `trim`, `min`).

---

## 7. Static Checking with `jsconfig.json` + ESLint 10
- **Files:** `jsconfig.json`, `eslint.config.js`, `.vscode/extensions.json`, `.vscode/settings.json`, `package.json`
- **Decision:** Enabled TypeScript semantic checking for JavaScript (`"checkJs": true` with `NodeNext` resolution) alongside ESLint 10 flat config (`@eslint/js` recommended rules + `globals.node`).
- **Rationale:** Standard `.js` files only run syntax checking by default; `checkJs` and ESLint catch missing imports, undefined names, and unused variables early in the editor and via `npm run lint`.

---

## 8. Observed Caveats & Recommended Follow-ups (Before / During Angular Integration)

1. **Missing CORS setup for Angular (`src/app.js`):** No `cors` middleware is installed/configured yet. When the Angular app (e.g., `http://localhost:4200`) sends requests with `withCredentials: true` for cookie auth, the backend will need `cors({ origin: "http://localhost:4200", credentials: true })`.
2. **Profile edit validation not invoked (`src/routes/profile.js:19`):** `if (!validateEditProfileData)` checks the function reference (always truthy) instead of calling `if (!validateEditProfileData(req))`, so unallowed fields in `req.body` (such as `password`) are currently not blocked.
3. **Field casing typos (`src/utils/validation.js:24-27`, `src/routes/user.js:7`):**
   - `allowedEditFields` lists `"lastname"`, `"EmailId"`, and `"photourl"`, whereas `userSchema` (`src/models/user.js`) uses `"lastName"`, `"emailId"`, and `"photoUrl"`.
   - `USER_SAFE_DATA` in `src/routes/user.js:7` lists `"photourl"` instead of `"photoUrl"`, so `photoUrl` will be omitted in populated responses.
4. **Unimplemented password update route (`src/routes/profile.js:35-41`):** `PATCH /profile/password` currently has an empty `try` block and sends no response.
5. **Inconsistent response formats for Angular `HttpClient`:**
   - `/signup`, `/login`, `/logout`, and error `catch` blocks send plain text (`res.send("...")`), whereas `/profile/edit`, `/request/*`, and `/user/*` send JSON (`res.json(...)`). Standardizing all responses to JSON (or configuring `responseType: 'text'` selectively in Angular) prevents JSON parse errors on the frontend.
6. **Case-sensitive Mongoose validator (`src/models/user.js:32`):** `gender` defines `Validate(value)` with a capital `V` instead of Mongoose's lowercase `validate`, so gender validation is currently skipped.
7. **Cookie security flags (`src/routes/auth.js:44`):** `res.cookie("token", token)` omits `{ httpOnly: true, expires: ... }` (and `secure: true` / `sameSite` in production).
8. **`User.findById` argument (`src/middlewares/auth.js:18`):** `User.findById(decodedToken)` passes the full decoded object (`{ _id, iat, exp }`) instead of `decodedToken._id`.
9. **Sensitive/debug exposure (`src/routes/auth.js`, `src/routes/profile.js`, `src/middlewares/auth.js`):**
   - `GET /profile` (`src/routes/profile.js:11`) and `PATCH /profile/edit` (`src/routes/profile.js:28`) return the full `User` document including the hashed `password`.
   - Debug `console.log(passwordHash)` (`src/routes/auth.js:15`) and `console.log` statements in `login` and `userAuth` are still present.
10. **Minor cleanups:**
    - `src/routes/user.js:3`: `connectionRequestSchema` is imported but unused.
    - `src/routes/user.js:33-34`: `{ toUserId: loggedInUser }` passes the full `User` document instead of `loggedInUser._id`.
    - `src/middlewares/auth.js:2`: `import 'dotenv/config'` is redundant since `src/app.js` loads it at startup.
    - `package.json`: `"main"` points to `"index.js"` instead of `"src/app.js"`.
