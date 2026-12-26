# DevTinder Backend

Backend REST API and real-time Socket.IO server for **DevTinder**, built with Node.js, Express 5, MongoDB (Mongoose), and Socket.IO 4. It uses modular Express routers for authentication (`authRouter`), user profiles (`profileRouter`), connection requests (`requestRouter`), user feeds/connections (`userRouter`), and chat history (`chatRouter`).

## Tech Stack

- **Runtime & Module System:** Node.js (ES Modules, `"type": "module"`)
- **Web Framework:** Express `^5.3.0`
- **Database & ODM:** MongoDB via Mongoose `^9.13.2`
- **Real-Time Messaging:** Socket.IO `^4.8.4`
- **Authentication & Security:** `bcrypt` `^6.0.0`, `jsonwebtoken` `^9.0.3`, `cookie-parser` `^1.4.7`, `cors` `^2.8.6`
- **Validation:** `validator` `^13.15.35`
- **Configuration:** `dotenv` `^18.0.10`
- **Linting & Editor Checks:** ESLint `^10.16.0` (`@eslint/js`, `globals`) and TypeScript `checkJs` via `jsconfig.json`

## Project Structure

```text
DevTinderBackend/
├── .vscode/
│   ├── extensions.json          # Recommends ESLint extension (dbaeumer.vscode-eslint)
│   └── settings.json            # Enables JS and ESLint validation in editor
├── src/
│   ├── config/
│   │   └── database.js          # MongoDB connection helper (connectDB)
│   ├── middlewares/
│   │   └── auth.js              # JWT cookie verification middleware (userAuth, HTTP 401 on error)
│   ├── models/
│   │   ├── chat.js              # Mongoose Chat & embedded Message schemas (timestamps enabled)
│   │   ├── connectionRequest.js # Mongoose ConnectionRequest schema, pre-save check & model
│   │   └── user.js              # Mongoose User schema and model
│   ├── routes/
│   │   ├── auth.js              # Auth routes (POST /signup, POST /login, POST /logout)
│   │   ├── chat.js              # Chat history route (GET /chat/:targetUserId)
│   │   ├── profile.js           # Profile routes (GET /profile, PATCH /profile/edit, PATCH /profile/password)
│   │   ├── requests.js          # Connection request routes (send & review)
│   │   └── user.js              # Feed, received requests & accepted connections routes
│   ├── utils/
│   │   ├── socket.js            # Socket.IO initialization, room hashing & message events
│   │   └── validation.js        # Validation helpers (validateSignUpData, validateEditProfileData)
│   └── app.js                   # Express app, CORS, router mounting, HTTP server & Socket.IO boot
├── .gitignore                   # Excludes node_modules and .env
├── eslint.config.js             # ESLint 10 flat configuration for ESM + Node
├── jsconfig.json                # Enables checkJs semantic diagnostics
├── package.json                 # Scripts and dependencies
├── readme.md                    # API reference & project documentation
└── decisions.md                 # Architecture decisions & observed caveats
```

## Prerequisites

- Node.js (v18+ recommended, with `--watch` support for `npm run dev`)
- A MongoDB connection string (MongoDB Atlas or local MongoDB)

## Environment Variables

Create a `.env` file in the project root with the following variables:

```env
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/devTinder
PORT=3000
JWT_TOKEN=your_jwt_secret_key
FRONTEND_URL=http://localhost:4200
```

> **Note:** Never commit `.env` to version control. Ensure `.env` is untracked (`git rm --cached .env`) before committing if git already tracks it.

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the development server:**
   ```bash
   npm run dev
   ```
   Runs `node --watch src/app.js`. The server connects to MongoDB first, attaches Socket.IO to the shared Node HTTP server, and listens on `PORT` (defaults to `3000`).

3. **Run the linter:**
   ```bash
   npm run lint
   ```

---

## API Reference (for Angular Frontend Integration)

- **Base URL:** `http://localhost:3000` (or configured `PORT`)
- **CORS:** Configured with `origin: process.env.FRONTEND_URL` and `credentials: true`.
- **Authentication:** Cookie-based JWT (`Cookie: token=<jwt>`, 1-hour expiry).
- **Angular `HttpClient` Notes:** Protected endpoints (and `/login`, `/logout`) require `{ withCredentials: true }`. `userAuth` returns `401 Unauthorized` when the token is missing, invalid, or expired.

### Summary Table

| Group | Method | Path | Auth (`userAuth`) | Status |
| :--- | :--- | :--- | :--- | :--- |
| Auth | `POST` | `/signup` | Public | Implemented |
| Auth | `POST` | `/login` | Public | Implemented |
| Auth | `POST` | `/logout` | Public | Implemented |
| Profile | `GET` | `/profile` | Required | Implemented |
| Profile | `PATCH` | `/profile/edit` | Required | Implemented (see caveats) |
| Profile | `PATCH` | `/profile/password` | Required | Stub (not implemented) |
| Requests | `POST` | `/request/send/:status/:toUserId` | Required | Implemented |
| Requests | `POST` | `/request/review/:status/:requestId` | Required | Implemented |
| User | `GET` | `/user/requests/received` | Required | Implemented |
| User | `GET` | `/user/connections` | Required | Implemented |
| User | `GET` | `/feed` | Required | Implemented |
| Chat | `GET` | `/chat/:targetUserId` | Required | Implemented |

---

### 1. Auth Routes (`src/routes/auth.js`)

#### `POST /signup`
Creates a new user account after validating input and hashing the password with `bcrypt`. Accepts optional profile fields (`age`, `gender`, `photoUrl`, `about`, `skills`).

- **Auth:** Public
- **Request Body (`application/json`):**
  ```json
  {
    "firstName": "Aanchal",
    "lastName": "Sharma",
    "emailId": "aanchal@example.com",
    "password": "StrongPassword@123",
    "age": 25,
    "gender": "female",
    "photoUrl": "https://example.com/avatar.jpg",
    "about": "Full-stack developer",
    "skills": ["Angular", "Node.js"]
  }
  ```
- **Validation Rules (`validateSignUpData`):**
  - `firstName` and `lastName` are required.
  - `firstName` must be 4–50 characters.
  - `emailId` must pass `validator.isEmail` and be unique.
  - `password` must pass `validator.isStrongPassword`.
  - Empty `gender`, `photoUrl`, and `about` are coerced to `undefined` so Mongoose validation/defaults apply cleanly.
- **Responses:**
  - `200 OK` *(JSON)*: `{ "success": true, "message": "User created successfully" }`
  - `400 Bad Request` *(JSON)*: `{ "success": false, "error": "<err.message>" }`

---

#### `POST /login`
Authenticates a user, sets the `token` cookie (`expiresIn: '1h'`), and returns the user profile without `password`.

- **Auth:** Public
- **Request Body (`application/json`):**
  ```json
  {
    "emailId": "aanchal@example.com",
    "password": "StrongPassword@123"
  }
  ```
- **Responses:**
  - `200 OK` *(JSON)*: Sets `Set-Cookie: token=<jwt>` and returns `{ "success": true, "message": "Login successful", "data": { ...userWithoutPassword } }`
  - `400 Bad Request` *(text)*: `"error: user not found"` or `"error: Invalid credentials"`

---

#### `POST /logout`
Clears the `token` cookie by setting it to `null` with an immediate expiration timestamp.

- **Auth:** Public
- **Request Body:** None
- **Responses:**
  - `200 OK` *(JSON)*: `{ "success": true, "message": "Logout successful" }`

---

### 2. Profile Routes (`src/routes/profile.js`)

#### `GET /profile`
Returns the currently authenticated user's profile without `password`.

- **Auth:** Required (`token` cookie)
- **Responses:**
  - `200 OK` *(JSON)*: `{ "success": true, "data": { ...userWithoutPassword } }`
  - `401 Unauthorized` *(text)*: `"Error:<err.message>"`
  - `500 Internal Server Error` *(JSON)*: `{ "success": false, "message": "Error:<err.message>" }`

---

#### `PATCH /profile/edit`
Updates editable fields on the authenticated user's profile and saves to MongoDB.

- **Auth:** Required (`token` cookie)
- **Request Body (`application/json`):** Partial user fields (`firstName`, `lastName`, `emailId`, `age`, `photoUrl`, `gender`, `about`, `skills`).
- **Responses:**
  - `200 OK` *(JSON)*:
    ```json
    {
      "message": "Profile updated",
      "data": { "...": "updated User document" }
    }
    ```
  - `400 Bad Request` *(text)*: `"Error:<err.message>"`

---

#### `PATCH /profile/password`
Intended for updating the logged-in user's password.

- **Auth:** Required (`token` cookie)
- **Status:** **Stub only** — handler body is currently empty and does not send a response.

---

### 3. Connection Request Routes (`src/routes/requests.js`)

#### `POST /request/send/:status/:toUserId`
Sends a swipe/connection action (`interested` or `ignored`) from the logged-in user to `toUserId`.

- **Auth:** Required (`token` cookie)
- **URL Parameters:**
  - `status`: `"interested"` | `"ignored"`
  - `toUserId`: Target user's MongoDB `_id`
- **Responses:**
  - `200 OK` *(JSON)*: `{ "message": "<fromFirstName> marked <toFirstName> as <status>", "data": { ...connectionRequest } }`
  - `400 Bad Request` *(JSON)*: `{ "message": "invalid status<status>" }` or `{ "message": "Connection request already exists" }`
  - `404 Not Found` *(JSON)*: `{ "message": "user not found" }`

---

#### `POST /request/review/:status/:requestId`
Accepts or rejects a pending `"interested"` connection request addressed to the logged-in user.

- **Auth:** Required (`token` cookie — must be `toUserId`)
- **URL Parameters:**
  - `status`: `"accepted"` | `"rejected"`
  - `requestId`: `ConnectionRequest` document `_id`
- **Responses:**
  - `200 OK` *(JSON)*: `{ "message": "You <status> the connection request", "data": { ...connectionRequest } }`
  - `400 Bad Request` *(JSON)*: `{ "message": " Status not allowed" }`
  - `404 Not Found` *(JSON)*: `{ "message": "Connection request not found" }`

---

### 4. User Routes (`src/routes/user.js`)

Safe user projection used for `populate()` and `/feed`:
`"firstName lastName photoUrl age gender about skills"`.

#### `GET /user/requests/received`
Fetches all incoming `"interested"` connection requests waiting for review.

- **Auth:** Required (`token` cookie)
- **Responses:**
  - `200 OK` *(JSON)*: `{ "success": true, "data": [ { "_id": "<requestId>", "fromUserId": { ...safeUser }, "toUserId": "<loggedInUserId>", "status": "interested" } ] }`
  - `400 Bad Request` *(text)*: `"Error:<err.message>"`

---

#### `GET /user/connections`
Fetches all mutual connections (`status: "accepted"`), returning only the **other** user's profile object for each connection.

- **Auth:** Required (`token` cookie)
- **Responses:**
  - `200 OK` *(JSON)*: `{ "success": true, "data": [ { ...safeUser } ] }`
  - `400 Bad Request` *(text)*: `"error:<err.message>"`

---

#### `GET /feed`
Returns paginated developer profiles excluding the logged-in user and anyone with an existing connection request (in any status/direction).

- **Auth:** Required (`token` cookie)
- **Query Parameters (optional):**
  - `page`: Page number (defaults to `1`)
  - `limit`: Results per page (defaults to `10`, capped at `50`)
- **Responses:**
  - `200 OK` *(JSON)*: `{ "message": "data fetched successfully", "data": [ { ...safeUser } ] }`
  - `400 Bad Request` *(text)*: `"error: <err.message>"`

---

### 5. Chat Routes (`src/routes/chat.js`)

#### `GET /chat/:targetUserId`
Loads chat history between the authenticated user and `targetUserId`, creating an empty `Chat` document if none exists yet. Each message is mapped with `senderName` (derived from populated `participants`), `message`, and `createdAt`.

- **Auth:** Required (`token` cookie)
- **Responses:**
  - `200 OK` *(JSON)*:
    ```json
    {
      "success": true,
      "data": [
        {
          "senderId": "<userId>",
          "senderName": "Ada Lovelace",
          "message": "Hey!",
          "createdAt": "2026-12-26T00:00:00.000Z"
        }
      ]
    }
    ```
  - `500 Internal Server Error` *(JSON)*: `{ "success": false, "message": "Internal Server Error" }`

---

## Socket.IO Events (`src/utils/socket.js`)

Socket.IO shares the same HTTP server (`PORT`) with `cors: { origin: process.env.FRONTEND_URL, credentials: true }`. Room IDs are generated deterministically by sorting `[userId, targetUserId]`, joining with `"_"`, and hashing with SHA-256 (`getSecretRoomId`).

| Direction | Event | Payload | Behavior |
| :--- | :--- | :--- | :--- |
| Client → Server | `joinChat` | `{ userId, targetUserId }` | Computes hashed `roomId` and joins the socket to that room |
| Client → Server | `sendMessage` | `{ userId, targetUserId, message, senderName }` | Finds/creates the `Chat` document, appends `{ senderId: userId, message }`, saves to MongoDB, and broadcasts `messageReceived` |
| Server → Room | `messageReceived` | `{ userId, targetUserId, message, senderName, createdAt }` | Broadcast to all sockets in `roomId` |

---

## Data Models

### `User` ([src/models/user.js](src/models/user.js))

| Field | Type | Constraints / Defaults |
| :--- | :--- | :--- |
| `firstName` | `String` | `required: true`, `minLength: 4`, `maxLength: 50` |
| `lastName` | `String` | `required: true` |
| `emailId` | `String` | `required: true`, `lowercase: true`, `unique: true`, `trim: true` |
| `password` | `String` | `required: true` (stored as bcrypt hash) |
| `age` | `Number` | `min: 18` |
| `gender` | `String` | Allowed values: `"male"`, `"female"`, `"others"` |
| `photoUrl` | `String` | Optional |
| `about` | `String` | Default: `" default about of the user"` |
| `skills` | `[String]` | Optional array of strings |

### `ConnectionRequest` ([src/models/connectionRequest.js](src/models/connectionRequest.js))

Model name: `"connectionRequest"` (`timestamps: true` adds `createdAt` and `updatedAt`).

| Field | Type | Constraints |
| :--- | :--- | :--- |
| `fromUserId` | `ObjectId` | `required: true`, `ref: "User"` |
| `toUserId` | `ObjectId` | `required: true`, `ref: "User"` |
| `status` | `String` | `required: true`, enum: `["pending", "ignored", "interested", "accepted", "rejected"]` |

### `Chat` ([src/models/chat.js](src/models/chat.js))

Model name: `"Chat"`. Embedded `messageSchema` enables `{ timestamps: true }`.

| Field | Type | Constraints |
| :--- | :--- | :--- |
| `participants` | `[ObjectId]` | `required: true`, `ref: "User"` |
| `messages` | `[messageSchema]` | Array of `{ senderId: ObjectId (ref "User", required), message: String (required), createdAt, updatedAt }` |
