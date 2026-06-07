# LogisticsShare — Backend API

Node.js + Express REST API backed by SQLite (`better-sqlite3`).  
No external database server required — the DB file is created automatically on first run.

---

## 📁 File Structure

```
logisticsshare-backend/
├── server.js                  ← Express app entry point
├── package.json
├── .env.example               ← Copy to .env and fill in values
├── .gitignore
│
├── db/
│   ├── database.js            ← SQLite schema & connection singleton
│   └── seed.js                ← Populates DB with sample data
│
├── middleware/
│   ├── auth.js                ← JWT verification, role guards
│   └── errorHandler.js        ← Global 404 + error handler
│
└── routes/
    ├── auth.js                ← /api/auth  (register, login, me)
    ├── users.js               ← /api/users (admin)
    ├── containers.js          ← /api/containers
    ├── trucks.js              ← /api/trucks
    ├── rentals.js             ← /api/rentals
    ├── payments.js            ← /api/payments
    └── enquiries.js           ← /api/enquiries
```

---

## ⚙️ Setup & Run

### 1. Install dependencies
```bash
cd logisticsshare-backend
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Open .env and set JWT_SECRET to a long random string
```

### 3. Seed the database
```bash
npm run seed
```
This creates `db/logisticsshare.db` and populates it with all containers, trucks, and rental trucks from the frontend.

### 4. Start the server
```bash
# Development (auto-restart on file change)
npm run dev

# Production
npm start
```

Server runs at **http://localhost:5000**

---

## 🌐 Connecting the Frontend

In `public/index.html`, add this constant near the top of the `<script>` tag:

```js
const API = 'http://localhost:5000/api';   // change to your deployed URL in production
```

Then replace the static JS arrays with `fetch()` calls, for example:

```js
// Load containers from backend instead of hardcoded array
async function loadContainers() {
  const res  = await fetch(`${API}/containers`);
  const json = await res.json();
  containers = json.data;
  renderContainers();
}
loadContainers();
```

---

## 🔐 Authentication

All protected routes require a `Bearer` token in the `Authorization` header:

```
Authorization: Bearer <token>
```

Tokens are returned from `/api/auth/login` and `/api/auth/register`.

**Roles:**
| Role | Access |
|---|---|
| `customer` | Book containers, trucks, rentals; view own bookings |
| `owner` | All of customer + list/manage own trucks |
| `admin` | Full access to all routes |

---

## 📡 API Reference

### Auth  `/api/auth`
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/register` | Public | Register a new user |
| POST | `/login` | Public | Login, returns JWT token |
| GET | `/me` | Required | Get current user profile |

**POST /api/auth/register** — body:
```json
{
  "name": "Rohan Mehta",
  "email": "rohan@example.com",
  "phone": "+917890123456",
  "password": "MyPass@123",
  "role": "customer"
}
```

**POST /api/auth/login** — body:
```json
{ "email": "rohan@example.com", "password": "MyPass@123" }
```

---

### Containers  `/api/containers`
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/` | Public | List all containers (filter: `status`, `from_city`, `to_city`, `type`) |
| GET | `/:id` | Public | Get one container |
| POST | `/` | Admin | Add new container |
| PATCH | `/:id` | Admin | Update container fields |
| DELETE | `/:id` | Admin | Delete container |
| POST | `/:id/book` | Required | Book space in a container |
| GET | `/:id/bookings` | Admin | List all bookings for a container |

**POST /api/containers/:id/book** — body:
```json
{
  "cbm_booked": 5,
  "cargo_desc": "Auto parts",
  "payment_method": "card"
}
```

---

### Trucks (Truck Share)  `/api/trucks`
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/` | Public | List all trucks (filter: `type`, `status`, `city`) |
| GET | `/:id` | Public | Get one truck |
| POST | `/:id/book` | Required | Book a slot on a truck |
| GET | `/:id/bookings` | Admin | List bookings for a truck |
| GET | `/my/bookings` | Required | Current user's truck bookings |

**POST /api/trucks/:id/book** — body:
```json
{
  "pickup_city": "Mumbai",
  "drop_city": "Pune",
  "weight_kg": 500,
  "payment_method": "upi",
  "pickup_date": "2025-01-20"
}
```

---

### Rental Trucks (List Your Truck)  `/api/rentals`
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/` | Public | List all rental trucks (filter: `type`, `status`, `city`) |
| GET | `/:id` | Public | Get one rental truck |
| POST | `/` | Owner/Admin | List a new truck for rent |
| PATCH | `/:id/status` | Owner/Admin | Set truck available or inactive |
| POST | `/:id/book` | Required | Book a rental truck |
| GET | `/my/listings` | Owner/Admin | Current owner's listings + earnings |

**POST /api/rentals** — body:
```json
{
  "name": "TATA Prima 4928.S",
  "registration": "MH 04 AB 1122",
  "type": "Heavy",
  "capacity_ton": 28,
  "length_ft": "40 ft",
  "axle_config": "6×4",
  "engine_cc": "6700cc",
  "horsepower": "490 HP",
  "year": 2022,
  "daily_rate": 9200,
  "home_city": "Mumbai",
  "routes": "Mumbai · Pune · Nashik",
  "features": ["GPS Tracking", "Air Suspension"],
  "payout_bank": {
    "accountHolder": "Arvind Kapoor",
    "bankName": "HDFC Bank",
    "accountNo": "XXXXXXXXXXXX",
    "ifsc": "HDFC0001234",
    "upi": "arvind@okaxis"
  }
}
```

**POST /api/rentals/:id/book** — body:
```json
{
  "start_date": "2025-01-20",
  "end_date": "2025-01-25",
  "payment_method": "netbanking"
}
```

---

### Payments  `/api/payments`
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/my` | Required | Current user's payment history |
| GET | `/my/bookings` | Required | All bookings across all modules |
| GET | `/` | Admin | All payments (latest 200) |
| GET | `/stats` | Admin | Revenue stats and booking counts |

---

### Enquiries  `/api/enquiries`
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/` | Public | Submit a support enquiry |
| GET | `/` | Admin | List all enquiries (filter: `status`) |
| PATCH | `/:id/resolve` | Admin | Mark enquiry as resolved |

**POST /api/enquiries** — body:
```json
{
  "name": "Ramesh Kumar",
  "email": "ramesh@example.com",
  "phone": "+919876543210",
  "subject": "Container booking issue",
  "message": "I booked 5 CBM but haven't received a confirmation email."
}
```

---

### Users  `/api/users`  (Admin only)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/` | Admin | List all users (filter: `role`) |
| GET | `/:id` | Admin | Get user + booking stats |
| PATCH | `/:id/role` | Admin | Change user role |
| DELETE | `/:id` | Admin | Delete user |

---

## 🚀 Deploying to Production

### Option A — Railway (Recommended, Free tier available)
1. Push backend to a GitHub repo
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Set environment variables from `.env.example` in the Railway dashboard
4. Railway auto-detects Node.js and runs `npm start`

### Option B — Render
1. Go to [render.com](https://render.com) → New Web Service → Connect GitHub repo
2. Build command: `npm install`
3. Start command: `node server.js`
4. Add environment variables in Render dashboard

### Option C — VPS / Ubuntu server
```bash
# On your server
git clone https://github.com/your-username/logisticsshare-backend.git
cd logisticsshare-backend
npm install
cp .env.example .env
nano .env            # set JWT_SECRET and NODE_ENV=production
npm run seed
npm install -g pm2
pm2 start server.js --name logisticsshare-api
pm2 save
pm2 startup          # auto-start on reboot
```

### Option D — Docker
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN mkdir -p db
EXPOSE 5000
CMD ["node", "server.js"]
```
```bash
docker build -t logisticsshare-api .
docker run -p 5000:5000 --env-file .env logisticsshare-api
```

---

## 🔑 Default Credentials (after seed)

| Role | Email | Password |
|---|---|---|
| Admin | admin@logisticsshare.in | Admin@123 |
| Owner | arvind@example.com | Owner@123 |
| Customer | rohan@example.com | Customer@123 |

> ⚠️ Change all passwords immediately in production.

---

## 📞 Customer Care

| Channel | Value |
|---|---|
| Email | support@logisticsshare.in |
| Phone | +91 800 123 4567 |
| Hours | Monday – Saturday, 8 AM – 8 PM IST |
