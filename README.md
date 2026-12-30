# 📚 PCMCS — Library Management System

A full-stack Library Management System built with React, Node.js/Express and MySQL. PCMCS goes beyond a basic CRUD app — it features secure authentication, role-based authorization, admin-managed student accounts, a book issuing system, and automation, making it a real-world level project.

---

## 🚀 Live Demo

> https://shelf-sync-1.vercel.app/

---

## 🎯 Features

- ✅ **User Authentication** — Secure login using JWT (JSON Web Token); there is no public sign-up
- ✅ **Admin-Managed Students** — Create one by one or import from Excel / CSV; students set their own password from an emailed link
- ✅ **Change Requests** — Students edit their own details (not the Library Number); nothing changes until an Admin approves
- ✅ **Suggestions** — Students ask for new features, changes or fixes; the Admin reads them and marks them done
- ✅ **Role-Based Authorization** — Admin & Member access levels
- ✅ **Forgot & Reset Password** — Single-use links that expire in 10 minutes
- ✅ **CRUD Operations** — Add, Delete, and Fetch Books with MySQL
- ✅ **Book Issuing & Returning System** — Track borrowed books efficiently
- ✅ **Admin Panel** — Manage books & users with full control
- ✅ **Real-Time Notifications** — Send email updates for issued/overdue books
- ✅ **Data Security** — Hashed passwords, protected routes, unauthorized access prevention
- ✅ **Automation** — Overdue reminders, setup-email queue, library auto check-out
- ✅ **RESTful APIs** — Clean and structured API design with Express.js
- ✅ **Responsive UI** — Fully functional frontend with Tailwind CSS
- ✅ **State Management** — Efficient state management with Redux Toolkit

---

## 🔥 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React.js, Tailwind CSS |
| State Management | Redux Toolkit, React-Redux |
| Backend | Node.js, Express.js |
| Database | MySQL (or MariaDB), Sequelize |
| Authentication | JWT, Bcrypt.js |
| Email | NodeMailer |
| File Uploads | Cloudinary, Express-FileUpload, read-excel-file |
| Automation | Node-Cron |

---

## 📁 Project Structure

```
ShelfSync/
├── client/                   # React Frontend
│   ├── src/
│   │   ├── components/       # BookManagement, UserDashboard, etc.
│   │   ├── layout/           # Sidebar, Header
│   │   ├── pages/            # Home, Login, SetPassword
│   │   ├── popups/           # AddBook, RecordBook, ReadBook, etc.
│   │   ├── services/         # Axios API config
│   │   └── store/            # Redux slices and store
│
└── server/                   # Node.js Backend
    ├── controllers/          # Auth, Book, Borrow, User controllers
    ├── database/             # MySQL connection (Sequelize)
    ├── middlewares/          # Auth, Error, CatchAsync middlewares
    ├── models/               # User, Book, Borrow, Notification models + relations (index.js)
    ├── routes/               # API route definitions
    ├── scripts/              # createAdmin.js (first admin)
    ├── services/             # Cron jobs (reminders, setup emails), student accounts
    ├── tests/                # Unit tests and end-to-end test
    └── utils/                # Email sender, student import and validation
```

---

## ⚙️ Getting Started

### Prerequisites

- Node.js v18+
- MySQL 8+ or MariaDB 10.6+ (XAMPP works for local development)
- Cloudinary account (optional: book covers and admin avatars)
- SMTP email credentials (required in production; in development, emails are printed to the server console)

### 1. Clone the Repository

```bash
git clone https://github.com/Vinayak-Parihar/Library.git
cd Library
```

### 2. Setup Backend

```bash
cd server
npm install
```

Create a `config/config.env` file:

```env
PORT=4000
NODE_ENV=development
JWT_SECRET=your_jwt_secret
JWT_EXPIRES=90d
COOKIE_EXPIRES=90
FRONTEND_URL=http://localhost:5173

# MySQL: the database is created automatically if it does not exist
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=shelfsync
# or a single URL instead of the DB_* values:
# MYSQL_URL=mysql://user:password@host:3306/shelfsync
# DB_SSL=true   # for hosted MySQL that requires TLS

CLOUDINARY_CLIENT_NAME=your_cloud_name
CLOUDINARY_CLIENT_API=your_api_key
CLOUDINARY_CLIENT_SECRET=your_api_secret

# Development: leave SMTP_EMAIL / SMTP_PASSWORD empty to print emails (with their links) to the console
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_EMAIL=your_email@gmail.com
SMTP_PASSWORD=your_app_password

# APP_URL=https://pcmcs.in   # address used in emailed links (default: first FRONTEND_URL)
# INVITE_DAILY_LIMIT=400     # most password setup emails sent in 24 hours

GROQ_API_KEY=your_groq_key   # AI recommendations
```

Start the backend (tables are created on first start):

```bash
node server.js
```

Create the first admin (the app itself can only add admins from an admin account):

```bash
npm run create-admin -- admin@example.com yourpassword "Admin Name"
```

### 3. Setup Frontend

```bash
cd client
npm install
npm run dev
```

### Frontend validation commands

From the `client/` directory, you can also run:

```bash
npm run build
npm run lint
```

- `npm run build` runs the Vite production build.
- `npm run lint` runs ESLint against the frontend source.



### Browser tests (accessibility, keyboard, layout)

From the `client/` directory, with MySQL or MariaDB running:

```bash
npx playwright install chromium   # once
npm run test:ui
```

They build the app, start it on the throwaway database `shelfsync_ui_test` (dropped and recreated each run, with email, uploads and AI switched off) and check every page with axe-core, plus keyboard use and layout from 360 px to 1440 px. Set `UI_SCREENSHOTS=<folder>` to save a screenshot of each page. GitHub Actions runs the same checks (`.github/workflows/checks.yml`).

### Backend tests

From the `server/` directory:

```bash
npm test          # unit tests: validation, file reading, safe error messages, port check
npm run test:e2e  # full API test; needs MySQL/MariaDB and drops the database shelfsync_test
```

GitHub Actions runs both, plus lint and the browser tests. No secrets or real data are used. Three things need real outside accounts, so no automated test covers them: sending email through a real mail server, uploading a cover to Cloudinary, and getting a real answer from the Groq AI service. Check those by hand after setting their keys.

If the port is already taken, the server stops with a message saying so. It never moves to another port by itself.

---

## 🔗 API Endpoints

### Auth Routes `/api/auth`
| Method | Endpoint | Description |
|---|---|---|
| POST | `/login` | Login (rate limited) |
| GET | `/logout` | Logout user |
| GET | `/me` | Get logged in user |
| GET | `/me/profile` | Your own full details and latest change request |
| POST | `/me/profile/request` | Ask to change your details (students) |
| POST | `/password/forgot` | Email a reset link (10 minutes, single use) |
| PUT | `/password/reset/:token` | Reset password |
| PUT | `/password/setup/:token` | New student's first password (72 hours, single use) |
| PUT | `/password/update` | Update password (logged in) |

### Book Routes `/api/books`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Get all books |
| POST | `/add` | Add new book (Admin) |
| PUT | `/:id` | Update book (Admin) |
| DELETE | `/:id` | Delete book (Admin) |

### Borrow Routes `/api/borrow`
| Method | Endpoint | Description |
|---|---|---|
| POST | `/borrow` | Issue a book to a student: `{ bookId, userId }` (Admin) |
| PUT | `/return/:borrowId` | Take a book back (Admin) |
| GET | `/my-borrows` | Your books that are still out |
| GET | `/borrow-history` | All your records, with fines |
| GET | `/overdue` | Get overdue books (Admin) |
| GET | `/stats` | Get borrow stats (Admin) |

Books are issued and returned at the library counter. A student can have 2 books at a time, for 7 days; a late book costs ₹2 a day.

### AI Routes `/api/ai`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/status` | Whether AI recommendations are set up (`GROQ_API_KEY`) |
| POST | `/recommend` | Four suggestions; each says whether the library has it (10 requests per 10 minutes) |

### Category Routes `/api/categories`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Get all categories with book counts |
| POST | `/` | Add category (Admin) |
| PUT | `/:id` | Rename category (Admin) |
| DELETE | `/:id` | Delete category with no books (Admin) |

Admins manage categories from the **Categories** page in the sidebar. Nine defaults are seeded on first start.

### User Routes `/api/users`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | List users |
| POST | `/` | Create a student and email the setup link |
| POST | `/admin` | Add another admin |
| GET / PUT | `/students/:id` | View / edit a student |
| PATCH | `/students/:id/status` | Activate or deactivate |
| POST | `/students/:id/invite` | Send the setup link again |
| POST | `/students/invite` | Queue setup emails for many students |
| GET | `/students/import/template` | Blank CSV with the expected columns |
| POST | `/students/import/preview` | Upload and check a file (nothing is saved to users) |
| POST | `/students/import/:id/commit` | Import the rows that passed |
| GET | `/students/import`, `/students/import/:id` | Import history and row errors |
| GET | `/profile-requests?status=pending&page=1&limit=10&search=` | One page of change requests: `pending` (default), `approved` or `rejected`; 5, 10, 25, 50 or 100 per page |
| GET | `/profile-requests/counts` | How many requests are in each state |
| POST | `/profile-requests/:id/approve`, `/reject` | Save the change, or refuse it with an optional reason |

### Suggestions (`/api/suggestions`)

| Method | Endpoint | What it does |
|--------|----------|--------------|
| POST | `/` | Student: send a suggestion (5 a day) |
| GET | `/mine` | Your own suggestions |
| GET | `/?status=new&page=1&limit=10&search=` | Admin: one page of all suggestions |
| PATCH | `/:id` | Admin: mark `new`, `seen` or `done` |

All of these need a logged-in Admin. Students cannot be deleted, only deactivated, so borrow and visit history is kept.

### Importing students

Upload `.xlsx`, `.csv`, or the college student report (an HTML table saved as `.xls`), up to 5,000 rows and 5 MB.
Columns: `SR.NO, LIB.NO, FULL NAME, COURSE, CLASS, DOB, GENDER, B-GROUP, MOB. NO, ADDRESS, EMAIL`.

- **Rejected:** missing or invalid Library Number, name, course, class, date of birth (age 15 to 60) or email.
- **Imported with a warning:** missing or unclear blood group, gender, mobile or address.
- **Duplicates:** rows that share a Library Number or email but differ are all rejected. Existing accounts are never overwritten.

---

## 🤖 Automation (Cron Jobs)

| Job | Schedule | Description |
|---|---|---|
| Overdue Notifier | Every 30 minutes | Emails users with books due within 24 hours |
| Setup Email Queue | Every minute | Sends queued password setup emails (20 a minute, daily limit) |
| Library Auto Check-out | Every minute | Closes visits left open past closing time |

---

## 🔐 Role-Based Access

| Feature | User | Admin |
|---|---|---|
| Browse Books | ✅ | ✅ |
| Issue / Take Back Books | ❌ | ✅ |
| View Own Borrow History | ✅ | ✅ |
| Add / Edit / Delete Books | ❌ | ✅ |
| View All Users | ❌ | ✅ |
| Create / Import / Edit Students | ❌ | ✅ |
| View Overdue Books | ❌ | ✅ |
| View Borrow Stats | ❌ | ✅ |
| Manage Categories | ❌ | ✅ |
| Add New Admin | ❌ | ✅ |

---


## 🙌 Acknowledgements

Based on [ShelfSync](https://github.com/VandanaSh178/ShelfSync) by Vandana Sharma (MIT), originally built as part of a full-stack MERN tutorial covering authentication, authorization, automation, and real-world API design. This version moves the backend from MongoDB to MySQL.

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).
