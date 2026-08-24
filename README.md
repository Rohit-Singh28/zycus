# StockPulse

StockPulse is an inventory and merchandising console for monitoring products, reacting to inventory signals, and reviewing business recommendations before they are applied.

The application includes authenticated login, product management, stock operations, demand monitoring, AI-assisted pricing and reorder recommendations, human approval, and a light-themed Next.js dashboard.

## Dashboard preview

![StockPulse merchandising dashboard](docs/stockpulse-dashboard.png)

The preview shows the dashboard product catalog, pending approval cards, product status badges, pagination, product actions, demand visualization, and the product-level AI recommendation panel.

The screenshot is stored at `docs/stockpulse-dashboard.png` so this preview renders in GitHub and other Markdown viewers.

## Screenshots

![Product overview screenshot](docs/Screenshot%202026-08-24%20144531.png)

![Product detail screenshot](docs/Screenshot%202026-08-24%20145822.png)

![Inventory actions screenshot](docs/Screenshot%202026-08-24%20145839.png)

![Approval flow screenshot](docs/Screenshot%202026-08-24%20145852.png)

![Dashboard detail screenshot](docs/Screenshot%202026-08-24%20145902.png)

## Requirements

- Node.js 20 or newer
- A MySQL database for Prisma runtime mode
- Optional LiteLLM-compatible endpoint for Qwen recommendations

## Setup

From the repository root:

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` with the MySQL connection values and JWT secret. Keep the LiteLLM API key in the backend environment only.

Then install the frontend dependencies:

```powershell
cd ..\frontend
npm install
```

## Database migration and seed

Run these commands from `backend`:

```powershell
npx prisma generate
npx prisma migrate dev
npx prisma db seed
```

The migration requires a reachable MySQL database configured by `DATABASE_URL`. `DIRECT_URL` is retained for environments that provide a separate direct connection.

## Run the application

Terminal 1:

```powershell
cd backend
npm run dev
```

Terminal 2:

```powershell
cd frontend
npm run dev
```

Open <http://localhost:3000>.

## Test commands

Backend:

```powershell
cd backend
npm run lint
npm run build
npm test
```

Frontend:

```powershell
cd frontend
npm run lint
npm run build
```

## Main flow

1. Register or log in.
2. Open the dashboard and select a product.
3. Simulate a sale or adjust stock.
4. A stock threshold or demand transition publishes an asynchronous inventory event.
5. The inventory agent requests pricing and reorder recommendations.
6. Pending suggestions appear for human review.
7. Accepting pricing changes the current price.
8. Accepting reorder increases stock.
9. Rejecting either suggestion leaves the product unchanged.

The agent is idempotent for each product and trigger while a matching suggestion is pending. Authentication is required for stock changes, orders, AI requests, and approvals.

## What is implemented

- **Authentication:** registration, login, logout, JWT-protected APIs, and role information.
- **Products:** create and list products, open a product detail route, view inventory metrics, and paginate the dashboard catalog.
- **Inventory operations:** manually adjust stock or simulate a sale. Sales update stock and demand velocity, while every mutation records an inventory snapshot and transaction.
- **Trigger detection:** crossing a reorder threshold creates an `INVENTORY_LOW` event; demand velocity reaching `3` creates a `DEMAND_SPIKE` event.
- **Async recommendations:** the inventory agent runs after the HTTP mutation and requests pricing and reorder recommendations in parallel.
- **AI resilience:** LiteLLM/Qwen is attempted first. Invalid configuration, provider errors, timeouts, or invalid model output use the rule-based fallback. Responses identify the strategy with `data.source` as `AI` or `FALLBACK`.
- **Human approval:** pricing acceptance changes `currentPrice`; reorder acceptance increases stock; rejection leaves the product unchanged.
- **Persistence:** Prisma/MySQL is used at runtime. Automated tests use in-memory repositories so they can run without a database.

## AI configuration

Set `LITELLM_BASE_URL`, `LITELLM_API_KEY`, and optionally `LITELLM_MODEL` in `backend/.env`. The default model is `qwen-cursor`. If configuration is missing or the provider response fails validation, the rule-based advisor returns a valid fallback recommendation. The response contains `data.source` set to `AI` or `FALLBACK`.

## Database-free tests

The automated tests use the in-memory repositories by setting `NODE_ENV=test`; they do not require a running MySQL instance. Runtime migrations and seed operations still require the configured database.

## Project structure

```text
StockPulse/
├── ADR.md                         Architecture decisions
├── README.md                      Setup, usage, and implementation overview
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma           MySQL data model
│   │   ├── migrations/             Versioned database migrations
│   │   └── seed.ts                 Demo products and users
│   ├── src/
│   │   ├── ai/                     AI provider, Qwen, fallback, and validation
│   │   ├── config/                 Environment and Prisma configuration
│   │   ├── controllers/            HTTP request handlers
│   │   ├── middleware/             Authentication and error handling
│   │   ├── repositories/            Prisma and in-memory persistence boundaries
│   │   ├── routes/                  Express route definitions
│   │   └── services/                Product rules and async inventory agent
│   └── tests/                      API, auth, AI, and inventory integration tests
└── frontend/
	├── app/
	│   ├── dashboard/page.js       Paginated product dashboard
	│   ├── dashboard/[productId]/  Product detail, chart, actions, and AI panel
	│   ├── dashboard/new/           Add-product form
	│   ├── login/                   Login page
	│   ├── register/                Registration page
	│   ├── globals.css              Global light-theme styles
	│   └── layout.js                Application shell and metadata
	└── lib/api.js                  Frontend HTTP client
```
