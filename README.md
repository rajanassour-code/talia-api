# Talia Coffee Shop — API (talia-api)

Express.js REST API for [Talia Coffee Shop](https://coffeeshop.rajanassour.com).
Powers the storefront, admin CMS, email notifications, and a Claude.ai MCP connector
for live store analytics.

## Stack

- **Node.js 20** + **Express**
- **MySQL 8** (via mysql2/promise)
- **nodemailer** (Gmail SMTP — order & contact notifications)
- **@modelcontextprotocol/sdk** (MCP server — 8 read-only tools for Claude.ai)
- **multer** (image uploads)
- Deployed on **cPanel** (Phusion Passenger)

## Setup

### 1. Clone and install

```bash
git clone <repo-url>
cd talia-api
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env and fill in all values
```

### 3. Database

Create the database and import the schema + seed data:

```bash
mysql -u <user> -p -e "CREATE DATABASE raja_coffee_shop CHARACTER SET utf8mb3;"
mysql -u <user> -p raja_coffee_shop < database/schema.sql
```

### 4. Run locally

```bash
node server.js
# API available at http://localhost:3001/api
```

## Project Structure

```
server.js          Express entry point
db.js              MySQL connection pool
routes/
  products.js      Product catalog CRUD
  categories.js    Category management
  store.js         Store info, hours, features, team CRUD
  purchases.js     Order placement, stock management, order email
  contact.js       Contact form + notification email
  newsletter.js    Newsletter subscribers
  auth.js          Admin login (plain-text password — replace with bcrypt)
  upload.js        Multer image upload (products, team)
  mcp.js           Claude.ai MCP server endpoint
mcp/
  tools.js         8 read-only MCP tool definitions
utils/
  mailer.js        nodemailer wrapper (order + contact notifications)
uploads/
  products/        Product images (excluded from git, .gitkeep only)
  team/            Team photos (excluded from git, .gitkeep only)
database/
  schema.sql       Full schema + sanitised seed data
```

## MCP Connector (Claude.ai)

The API exposes a remote MCP server at:

```
https://coffeeapi.rajanassour.com/api/mcp/<MCP_AUTH_TOKEN>
```

Add this URL in **Claude.ai → Settings → Connectors** as a custom connector.
The token is your `MCP_AUTH_TOKEN` env variable (a 64-char random hex string).

**8 read-only tools:** `get_revenue_summary`, `list_orders`, `get_order_details`,
`list_products`, `get_product`, `get_low_stock_products`, `get_top_products`,
`get_customer_history`

## cPanel Deployment Notes

- Static imports only in `server.js` — dynamic `await import()` crashes Passenger
- MySQL needs `ssl: false, insecureAuth: true` for caching_sha2_password over non-SSL
- Set all env vars in **Setup Node.js App → Environment Variables** *and* in `.env`
- `dotenv.config()` uses an absolute path relative to `db.js` so cron/Passenger
  doesn't break it regardless of working directory

## ⚠️ Security Notes

- `routes/auth.js` compares `password_hash` as **plain text** — replace with bcrypt
  before any production use
- MCP token is embedded in the connector URL — rotate it if ever exposed publicly
- Keep `.env` out of git (it's in `.gitignore`)

## Email Notifications

Configured via `GMAIL_USER` + `GMAIL_APP_PASSWORD` in `.env`.
Both notifications (order placed, contact form submitted) are fire-and-forget —
email failures never block the customer-facing request.
