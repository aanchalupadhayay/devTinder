# DevTinder Backend

Backend REST API for **DevTinder**, built with Node.js, Express 5, and MongoDB (Mongoose). It uses modular Express routers for authentication (`authRouter`), user profiles (`profileRouter`), connection requests (`requestRouter`), and user feeds/connections (`userRouter`).

## Tech Stack

- **Runtime & Module System:** Node.js (ES Modules, `"type": "module"`)
- **Web Framework:** Express `^5.3.0`
- **Database & ODM:** MongoDB via Mongoose `^9.13.2`
- **Authentication & Security:** `bcrypt` `^6.0.0`, `jsonwebtoken` `^9.0.3`, `cookie-parser` `^1.4.7`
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
│   │   └── auth.js              # JWT cookie verification middleware (userAuth)
│   ├── models/
│   │   ├── connectionRequest.js # Mongoose ConnectionRequest schema, pre-save check & model
│   │   └── user.js              # Mongoose User schema and model
│   ├── routes/
│   │   ├── auth.js              # Auth routes (POST /signup, POST /login, POST /logout)
│   │   ├── profile.js           # Profile routes (GET /profile, PATCH /profile/edit, PATCH /profile/password)
│   │   ├── requests.js          # Connection request routes (send & review)
│   │   └── user.js              # User connection queries (received requests & accepted connections)
│   ├── utils/
│   │   └── validation.js        # Validation helpers (validateSignUpData, validateEditProfileData)
│   └── app.js                   # Express app setup, router mounting, DB connect & server boot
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
```

> **Note:** Never commit `.env` to version control (`.env` is already excluded in `.gitignore`).

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the development server:**
   ```bash
   npm run dev
   ```
   Runs `node --watch src/app.js`. The server connects to MongoDB first and then listens on `PORT` (defaults to `3000`).

3. **Run the linter:**
   ```bash
   npm run lint
   ```

---

## API Reference (for Angular Frontend Integration)

- **Base URL:** `http://localhost:3000` (or configured `PORT`)
- **Authentication:** Cookie-based JWT (`Cookie: token=<jwt>`, 1-hour expiry).
- **Angular `HttpClient` Notes:**
  - Protected endpoints rely on the `token` cookie, so Angular requests will need `{ withCredentials: true }` (and the backend will need `cors` configured for the Angular origin, e.g., `http://localhost:4200`, before browser integration).
  - Several endpoints currently return **plain text** (`res.send("...")`) rather than JSON (noted per endpoint below). In Angular `HttpClient`, either pass `{ responseType: 'text' }` for those calls or standardize backend responses to JSON.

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

---

### 1. Auth Routes (`src/routes/auth.js`)

#### `POST /signup`
Creates a new user account after validating input and hashing the password with `bcrypt`.

- **Auth:** Public
- **Request Body (`application/json`):**
  ```json
  {
    "firstName": "Aanchal",
    "lastName": "Sharma",
    "emailId": "aanchal@example.com",
    "password": "StrongPassword@123"
  }
  ```
- **Validation Rules (`validateSignUpData`):**
  - `firstName` and `lastName` are required.
  - `firstName` must be 4–50 characters.
  - `emailId` must pass `validator.isEmail` and be unique.
  - `password` must pass `validator.isStrongPassword`.
- **Responses:**
  - `200 OK` *(text)*: `"user added successfully"`
  - `400 Bad Request` *(text)*: `<err.message>`

---

#### `POST /login`
Authenticates a user and sets the `token` cookie (`expiresIn: '1h'`).

- **Auth:** Public
- **Request Body (`application/json`):**
  ```json
  {
    "emailId": "aanchal@example.com",
    "password": "StrongPassword@123"
  }
  ```
- **Responses:**
  - `200 OK` *(text)*: Sets `Set-Cookie: token=<jwt>` and returns `"login successful"`
  - `400 Bad Request` *(text)*: `"error: user not found"` or `"error: Invalid credentials"`

---

#### `POST /logout`
Clears the `token` cookie by setting it to `null` with an immediate expiration timestamp.

- **Auth:** Public
- **Request Body:** None
- **Responses:**
  - `200 OK` *(text)*: Clears `token` cookie and returns `"logged out"`

---

### 2. Profile Routes (`src/routes/profile.js`)

#### `GET /profile`
Returns the currently authenticated user's document.

- **Auth:** Required (`token` cookie)
- **Responses:**
  - `200 OK` *(JSON)*: Full `User` document from `req.user`
  - `400 Bad Request` *(text)*: `"Error:<err.message>"` (e.g., `"Error:token invalid"`, `"Error:user not found"`)

---

#### `PATCH /profile/edit`
Updates editable fields on the authenticated user's profile and saves to MongoDB.

- **Auth:** Required (`token` cookie)
- **Request Body (`application/json`):**
  Partial user fields, e.g.:
  ```json
  {
    "firstName": "Aanchal",
    "lastName": "Sharma",
    "age": 25,
    "gender": "female",
    "photoUrl": "https://example.com/avatar.jpg",
    "about": "Full-stack developer",
    "skills": ["Angular", "Node.js", "MongoDB"]
  }
  ```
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
- **Rules Checked:**
  - `status` must be `"interested"` or `"ignored"`.
  - Target user (`toUserId`) must exist.
  - No existing connection request in either direction (`fromUserId <-> toUserId`).
  - Schema `pre("save")` prevents sending a request to yourself (`fromUserId === toUserId`).
- **Responses:**
  - `200 OK` *(JSON)*:
    ```json
    {
      "message": "<fromFirstName> marked <toFirstName> as <status>",
      "data": {
        "_id": "...",
        "fromUserId": "...",
        "toUserId": "...",
        "status": "interested",
        "createdAt": "...",
        "updatedAt": "..."
      }
    }
    ```
  - `400 Bad Request` *(JSON)*: `{ "message": "invalid status<status>" }` or `{ "message": "Connection request already exists" }`
  - `404 Not Found` *(JSON)*: `{ "message": "user not found" }`
  - `400 Bad Request` *(text)*: `"Error:<err.message>"`

---

#### `POST /request/review/:status/:requestId`
Accepts or rejects a pending `"interested"` connection request addressed to the logged-in user.

- **Auth:** Required (`token` cookie — must be the `toUserId` recipient)
- **URL Parameters:**
  - `status`: `"accepted"` | `"rejected"`
  - `requestId`: `ConnectionRequest` document `_id`
- **Responses:**
  - `200 OK` *(JSON)*:
    ```json
    {
      "message": "You <status> the connection request",
      "data": {
        "_id": "...",
        "fromUserId": "...",
        "toUserId": "...",
        "status": "accepted",
        "createdAt": "...",
        "updatedAt": "..."
      }
    }
    ```
  - `400 Bad Request` *(JSON)*: `{ "message": " Status not allowed" }`
  - `404 Not Found` *(JSON)*: `{ "message": "Connection request not found" }`
  - `400 Bad Request` *(text)*: `"Error:<err.message>"`

---

### 4. User Routes (`src/routes/user.js`)

Safe user projection used for `populate()`:
`"firstName lastName photourl age gender about skills"` *(note casing of `photourl` vs `photoUrl` in `decisions.md`)*.

#### `GET /user/requests/received`
Fetches all incoming `"interested"` connection requests waiting for the logged-in user to review.

- **Auth:** Required (`token` cookie)
- **Responses:**
  - `200 OK` *(JSON)*:
    ```json
    {
      "message": "data fetched successfully",
      "data": [
        {
          "_id": "<requestId>",
          "fromUserId": {
            "_id": "<senderUserId>",
            "firstName": "...",
            "lastName": "...",
            "age": 25,
            "gender": "...",
            "about": "...",
            "skills": []
          },
          "toUserId": "<loggedInUserId>",
          "status": "interested",
          "createdAt": "...",
          "updatedAt": "..."
        }
      ]
    }
    ```
  - `400 Bad Request` *(text)*: `"Error:<err.message>"`

---

#### `GET /user/connections`
Fetches all mutual connections (`status: "accepted"`) for the logged-in user, returning only the **other** user's profile object for each connection.

- **Auth:** Required (`token` cookie)
- **Responses:**
  - `200 OK` *(JSON)*:
    ```json
    {
      "message": " data fetched successfully",
      "data": [
        {
          "_id": "<connectedUserId>",
          "firstName": "...",
          "lastName": "...",
          "age": 25,
          "gender": "...",
          "about": "...",
          "skills": []
        }
      ]
    }
    ```
  - `400 Bad Request` *(text)*: `"error:<err.message>"`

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
| `gender` | `String` | Intended allowed values: `"male"`, `"female"`, `"others"` |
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
