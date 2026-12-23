# 📚 ShelfSync — Library Management System

A full-stack Library Management System built with React, Node.js/Express and MySQL. ShelfSync goes beyond a basic CRUD app — it features secure authentication, role-based authorization, OTP verification, a book issuing system, and automation, making it a real-world level project.

---

## 🚀 Live Demo

> https://shelf-sync-1.vercel.app/

---

## 🎯 Features

- ✅ **User Authentication** — Secure Login & Signup using JWT (JSON Web Token)
- ✅ **Role-Based Authorization** — Admin & Member access levels
- ✅ **OTP Verification** — Secure account verification via Email using NodeMailer
- ✅ **Forgot & Reset Password** — Secure password recovery system
- ✅ **CRUD Operations** — Add, Delete, and Fetch Books with MySQL
- ✅ **Book Issuing & Returning System** — Track borrowed books efficiently
- ✅ **Admin Panel** — Manage books & users with full control
- ✅ **Real-Time Notifications** — Send email updates for issued/overdue books
- ✅ **Data Security** — Hashed passwords, protected routes, unauthorized access prevention
- ✅ **Automation** — Automatically remove unverified accounts & send overdue reminders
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
| Email / OTP | NodeMailer |
| File Uploads | Cloudinary, Express-FileUpload |
| Automation | Node-Cron |

---

## 📁 Project Structure

```
ShelfSync/
├── client/                   # React Frontend
│   ├── src/
│   │   ├── assets/
│   │   ├── components/       # BookManagement, UserDashboard, etc.
│   │   ├── layout/           # Sidebar, Header
│   │   ├── pages/            # Home, Login, Register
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
    ├── services/             # Cron jobs (notify, cleanup)
    └── utils/                # Email sender, fine calculator
```

---

## ⚙️ Getting Started

### Prerequisites

- Node.js v18+
- MySQL 8+ or MariaDB 10.6+ (XAMPP works for local development)
- Cloudinary account (optional: book covers and admin avatars)
- SMTP email credentials (optional: without them, emails and OTPs are printed to the server console)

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
JWT_EXPIRES=7d
COOKIE_EXPIRES=7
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

# Leave SMTP_EMAIL / SMTP_PASSWORD empty to print emails and OTPs to the console
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_EMAIL=your_email@gmail.com
SMTP_PASSWORD=your_app_password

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

The frontend package currently does not define a test script, so no automated frontend test command is listed.

---

## 🔗 API Endpoints

### Auth Routes `/api/auth`
| Method | Endpoint | Description |
|---|---|---|
| POST | `/register` | Register new user |
| POST | `/otp-verification` | Verify OTP |
| POST | `/login` | Login user |
| GET | `/logout` | Logout user |
| GET | `/me` | Get logged in user |
| POST | `/forgot-password` | Send reset password email |
| PUT | `/reset-password/:token` | Reset password |
| PUT | `/update-password` | Update password |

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
| POST | `/borrow` | Borrow a book |
| PUT | `/return/:borrowId` | Return a book |
| GET | `/my-borrows` | Get active borrows |
| GET | `/borrow-history` | Get borrow history |
| GET | `/overdue` | Get overdue books (Admin) |
| GET | `/stats` | Get borrow stats (Admin) |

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
| GET | `/all` | Get all users (Admin) |
| DELETE | `/:id` | Delete user (Admin) |

---

## 🤖 Automation (Cron Jobs)

| Job | Schedule | Description |
|---|---|---|
| Overdue Notifier | Every 30 minutes | Emails users with books due within 24 hours |
| Unverified Account Cleanup | Every hour | Removes unverified accounts older than 24 hours |

---

## 🔐 Role-Based Access

| Feature | User | Admin |
|---|---|---|
| Browse Books | ✅ | ✅ |
| Borrow / Return Books | ✅ | ✅ |
| View Own Borrow History | ✅ | ✅ |
| Add / Edit / Delete Books | ❌ | ✅ |
| View All Users | ❌ | ✅ |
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
