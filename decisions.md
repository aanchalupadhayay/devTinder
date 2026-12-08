# Architecture & Design Decisions

This document records the technical decisions, trade-offs, and known caveats observed across the DevTinder Backend codebase.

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
- **Files:** `src/app.js`, `src/routes/auth.js`, `src/routes/profile.js`, `src/routes/requests.js`
- **Decision:** Split route handlers out of `src/app.js` into separate `express.Router()` modules (`authRouter`, `profileRouter`, `requestRouter`) and mounted them at `"/"` in `src/app.js`.
- **Rationale:** Separates authentication, profile management, and connection request concerns as the API grows, keeping `src/app.js` focused on global middleware (`express.json()`, `cookieParser()`), router wiring, and startup.
- **Trade-off:** Mounting all routers at `"/"` relies on unique route paths across router files (as opposed to prefixing like `/auth`, `/profile`, `/request`).

---

## 4. Cookie-Based Stateless JWT Authentication
- **Files:** `src/app.js`, `src/routes/auth.js`, `src/middlewares/auth.js`
- **Decision:** On `POST /login`, a JWT containing `{ _id: user._id }` is signed with `process.env.JWT_TOKEN` (`expiresIn: '1h'`) and stored in a `token` cookie via `res.cookie("token", token)`. Protected routes (`profileRouter`, `requestRouter`) use `userAuth`, which reads `req.cookies.token` (via `cookie-parser`), verifies the JWT, loads the user from MongoDB, and attaches it to `req.user`.
- **Rationale:** Keeps authentication stateless on the server while allowing browsers and tools like Postman to store and resend credentials automatically via cookies.
- **Trade-off:** Requires `cookie-parser` middleware (`app.use(cookieParser())`) and depends on a DB lookup per protected request to populate `req.user`.

---

## 5. Layered Input & Schema Validation
- **Files:** `src/utils/validation.js`, `src/models/user.js`, `src/routes/auth.js`
- **Decision:** Request-level signup validation (`validateSignUpData`) runs in `POST /signup` using `validator` (`isEmail`, `isStrongPassword`) before password hashing, complemented by Mongoose schema rules (`required`, `unique`, `minLength`, `maxLength`, `lowercase`, `trim`, `min`).
- **Rationale:** Rejecting malformed payloads or weak passwords before `bcrypt.hash` avoids wasted CPU work and keeps password-strength checks separate from the hashed `password` field stored in MongoDB.

---

## 6. Password Hashing with `bcrypt`
- **Files:** `src/routes/auth.js`
- **Decision:** Passwords are hashed using `bcrypt.hash(password, 10)` on signup and verified with `bcrypt.compare(password, user.password)` on login.
- **Rationale:** Standard salted adaptive hashing protects stored credentials even if the database is exposed.

---

## 7. Explicit Field Allowlisting on Signup
- **Files:** `src/routes/auth.js`
- **Decision:** `POST /signup` destructures only `{ firstName, lastName, emailId, password }` when constructing `new User(...)`, rather than passing `req.body` directly.
- **Rationale:** Prevents mass-assignment of unintended or privileged fields from client payloads.

---

## 8. Static Checking with `jsconfig.json` + ESLint 10
- **Files:** `jsconfig.json`, `eslint.config.js`, `.vscode/extensions.json`, `.vscode/settings.json`, `package.json`
- **Decision:** Enabled TypeScript semantic checking for JavaScript (`"checkJs": true` with `NodeNext` resolution) alongside ESLint 10 flat config (`@eslint/js` recommended rules + `globals.node`).
- **Rationale:** Standard `.js` files in VS Code/Antigravity only perform syntax checking by default; `checkJs` and ESLint catch missing imports, undefined identifiers, and unused variables early in the editor and via `npm run lint`.

---

## 9. Observed Caveats & Recommended Follow-ups

The following issues were identified during code analysis and are worth addressing next:

1. **Unfinished route handler (`src/routes/requests.js:6-12`):** `POST /sendingConnectionRequest` has an empty `try` block with no response (`res.send` / `res.json`), so requests will hang until handler logic is implemented.
2. **Case-sensitive Mongoose validator (`src/models/user.js:32`):** The `gender` field defines `Validate(value)` with a capital `V`. Mongoose expects lowercase `validate`, so gender validation is currently not executed by Mongoose.
3. **Cookie security flags (`src/routes/auth.js:44`):** `res.cookie("token", token)` sets no options; adding `{ httpOnly: true, expires: ... }` (and `secure: true` in production) protects the token from client-side script access.
4. **`User.findById` argument (`src/middlewares/auth.js:18`):** `User.findById(decodedToken)` passes the entire decoded JWT payload (`{ _id, iat, exp }`) instead of `decodedToken._id`. Explicitly passing `decodedToken._id` is clearer and avoids relying on Mongoose object coercion.
5. **Sensitive/debug data exposure (`src/routes/auth.js`, `src/routes/profile.js`, `src/middlewares/auth.js`):**
   - `GET /profile` (`src/routes/profile.js:10`) sends the full Mongoose `user` document, which includes the hashed `password` field.
   - `console.log(passwordHash)` (`src/routes/auth.js:15`) and debug `console.log` calls in `login` and `userAuth` should be removed.
6. **`package.json` `main` field:** `"main"` points to `"index.js"`, whereas the actual application entry point is `"src/app.js"`.
7. **Middleware dotenv redundancy (`src/middlewares/auth.js:2`):** `import 'dotenv/config'` is already loaded at line 2 of `src/app.js` and does not need to be repeated in `auth.js`.
