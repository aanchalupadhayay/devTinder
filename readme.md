# DevTinder Backend

Backend REST API for **DevTinder**, built with Node.js, Express 5, and MongoDB (Mongoose). It uses modular Express routers for authentication (`authRouter`), user profiles (`profileRouter`), and connection requests (`requestRouter`).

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
│   ├── extensions.json       # Recommends ESLint extension (dbaeumer.vscode-eslint)
│   └── settings.json         # Enables JS and ESLint validation in editor
├── src/
│   ├── config/
│   │   └── database.js       # MongoDB connection helper (connectDB)
│   ├── middlewares/
│   │   └── auth.js           # JWT cookie verification middleware (userAuth)
│   ├── models/
│   │   └── user.js           # Mongoose User schema and model
│   ├── routes/
│   │   ├── auth.js           # Auth routes (POST /signup, POST /login)
│   │   ├── profile.js        # Profile routes (GET /profile)
│   │   └── requests.js       # Connection request routes (POST /sendingConnectionRequest)
│   ├── utils/
│   │   └── validation.js     # Request payload validation (validateSignUpData)
│   └── app.js                # Express app setup, router mounting, DB connect & server boot
├── .gitignore                # Excludes node_modules and .env
├── eslint.config.js          # ESLint 10 flat configuration for ESM + Node
├── jsconfig.json             # Enables checkJs semantic diagnostics
└── package.json              # Scripts and dependencies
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

## API Endpoints

### `POST /signup`
Creates a new user account after validating input and hashing the password.

- **Request Body (`application/json`):**
  ```json
  {
    "firstName": "Aanchal",
    "lastName": "Sharma",
    "emailId": "aanchal@example.com",
    "password": "StrongPassword@123"
  }
  ```
- **Validation Rules:**
  - `firstName` and `lastName` are required.
  - `firstName` must be 4–50 characters.
  - `emailId` must be a valid email (`validator.isEmail`) and unique.
  - `password` must pass `validator.isStrongPassword`.
- **Responses:**
  - `200 OK`: `"user added successfully"`
  - `400 Bad Request`: Validation or database error message

---

### `POST /login`
Authenticates an existing user and sets a signed JWT in the `token` cookie (`expiresIn: '1h'`).

- **Request Body (`application/json`):**
  ```json
  {
    "emailId": "aanchal@example.com",
    "password": "StrongPassword@123"
  }
  ```
- **Responses:**
  - `200 OK`: Sets `Set-Cookie: token=<jwt>` and returns `"login successful"`
  - `400 Bad Request`: `"error: <message>"` (e.g., `"user not found"`, `"Invalid credentials"`)

---

### `GET /profile`
Returns the currently authenticated user's document. Protected by `userAuth` middleware.

- **Authentication:** Requires a valid `token` cookie from `POST /login`.
- **Responses:**
  - `200 OK`: JSON representation of the authenticated `User` document
  - `400 Bad Request`: `"Error:<message>"` (e.g., `"token invalid"`, `"user not found"`)

---

### `POST /sendingConnectionRequest`
Placeholder endpoint for sending connection requests, protected by `userAuth` middleware (defined in [src/routes/requests.js](src/routes/requests.js)).

- **Authentication:** Requires a valid `token` cookie from `POST /login`.
- **Status:** Route skeleton created; handler logic and response are not implemented yet.

## Data Model (`User`)

Defined in [src/models/user.js](src/models/user.js):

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

