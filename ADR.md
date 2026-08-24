# StockPulse Commerce Recommendations

## Status

Accepted

## Date

2026-08-24

## Context

StockPulse needs to turn inventory changes into explainable pricing and reorder recommendations without allowing an AI provider to change product state automatically. A human must review and accept or reject each pending recommendation.

The system must also remain usable when LiteLLM or the configured Qwen model is unavailable. Automated tests need a database-free mode, while runtime deployments need Prisma persistence.

## Decision

Use a service-layer inventory event flow with a unified recommendation contract, an AI-first advisor, a rule-based fallback, and human approval endpoints.

## Visual reference

![StockPulse dashboard](docs/stockpulse-dashboard.png)

![StockPulse product detail](docs/stockpulse-product-detail.png)

The dashboard image shows the paginated catalog and approval queue. The product-detail image shows inventory actions, product metrics, demand visualization, and the recommendation panel.

## Architecture overview

```mermaid
flowchart LR
	UI[Next.js dashboard] -->|sale or stock adjustment| API[Express API]
	API --> PS[Product service]
	PS --> DB[(Prisma / MySQL)]
	PS -->|threshold transition| AG[Async inventory agent]
	AG --> CA[Commerce advisor]
	CA --> AI[AI advisor / LiteLLM Qwen]
	CA --> FB[Rule-based fallback]
	AG --> DB
	DB --> REVIEW[Human approval]
	REVIEW -->|accept| STATE[Price or stock change]
```

## 1. Commerce logic location

Product mutations are owned by `backend/src/services/productService.js`. The service:

- validates stock and order input;
- calculates the resulting product status;
- writes the product update;
- records an inventory snapshot and transaction;
- detects transitions into `INVENTORY_LOW` or `DEMAND_SPIKE`;
- enqueues the inventory agent after the mutation succeeds.

Recommendation orchestration belongs to `backend/src/services/inventoryAgent.js`. HTTP controllers validate transport input and delegate to services; they do not contain pricing or reorder rules.

## 2. Unified strategy contract

Both recommendation strategies expose the same operations:

```text
recommendPricing(product, triggerReason)
recommendReorder(product, triggerReason)
```

`AIAdvisor` uses `LiteLLMProvider` and validates its result. `RuleBasedCommerceAdvisor` implements the same operations with deterministic business rules. `CommerceAdvisor` depends on these operations rather than on a provider-specific API.

This keeps the inventory agent independent from the selected recommendation implementation.

## 3. Runtime strategy switching

The current runtime strategy is AI-first with automatic fallback:

```text
CommerceAdvisor
	-> AIAdvisor
		-> LiteLLMProvider
	-> RuleBasedCommerceAdvisor on failure
```

Environment variables configure the LiteLLM provider:

- `LITELLM_BASE_URL`
- `LITELLM_API_KEY`
- `LITELLM_MODEL`
- `LITELLM_PRODUCT`

The environment does not currently select an arbitrary strategy implementation. It configures the primary provider; `CommerceAdvisor` selects the fallback in code when the primary operation fails. A strategy registry is intentionally deferred until another production strategy is needed.

## 4. AI fallback

`LiteLLMProvider` calls the OpenAI-compatible endpoint:

```text
POST {LITELLM_BASE_URL}/v1/chat/completions
```

The default model is `qwen-cursor`, unless `LITELLM_MODEL` overrides it. The provider sends structured product data, trigger reason, recommendation type, and a unique analysis request ID.

The AI result must be valid JSON and must pass the pricing or reorder Zod schema. Fallback is used for:

- missing LiteLLM configuration;
- network errors or timeouts;
- non-success provider responses;
- malformed provider JSON;
- missing model content;
- invalid recommendation fields;
- unreasonable pricing output.

`CommerceAdvisor` sets `source: AI` for an accepted AI result and `source: FALLBACK` for a rule-based result. The fallback still creates a reviewable pending suggestion, so provider downtime does not stop the merchandising workflow.

## 5. Event loop and idempotency

After a successful stock mutation, the service detects these transitions:

- stock changes from above `reorderThreshold` to at or below it: `INVENTORY_LOW`;
- demand velocity changes from below `3` to at least `3`: `DEMAND_SPIKE`.

The event is deferred with `setImmediate`, allowing the HTTP mutation response to return before recommendation generation completes. The inventory agent requests pricing and reorder recommendations in parallel and stores both as `PENDING` records.

Before creating either record, the agent checks for an existing pending suggestion with the same `productId` and `triggerReason`. The in-memory mode also uses a per-product/trigger promise lock to coalesce duplicate jobs in one process.

The current queue is process-local. A process crash can lose an in-flight event, and multiple runtime processes can race between the pending check and insert. A future durable queue and database-level idempotency key are required for guaranteed delivery and cross-process duplicate protection.

## 6. Persistence and approval

Repositories hide the storage mode:

- tests use global in-memory stores;
- runtime uses Prisma and MySQL.

`suggestionRepository` persists pricing and reorder suggestions and provides pending/id lookup operations. Approval endpoints remain human-controlled:

- accepting pricing updates `Product.currentPrice`;
- accepting reorder increases `Product.stockLevel` and records `REORDER_ACCEPTED`;
- rejection changes only the suggestion status.

Processed suggestions cannot be accepted or rejected again.

## Consequences

### Benefits

- Product state changes stay in one service boundary.
- AI providers can fail without blocking recommendations.
- AI output is validated before it reaches a human reviewer.
- Human approval is required before price or reorder state changes.
- Tests can run without MySQL.
- The provider and recommendation contracts are replaceable.

### Tradeoffs

- Recommendations are asynchronous, so clients must refresh or poll for pending suggestions.
- The current `setImmediate` queue is not durable.
- Cross-process idempotency is not fully guaranteed without a database event key or durable worker.
- Rule-based fallback output is deterministic for identical product data.

## Verification

From the repository root:

```powershell
cd backend
npm run lint
npm run build
npm test
npx prisma generate
npx prisma migrate dev
npx prisma db seed

cd ..\frontend
npm run lint
npm run build
```

The integration tests cover low-stock events, demand spikes, fallback recommendations, duplicate pending suppression, authentication, pricing acceptance, reorder acceptance, and rejection behavior.

## Future extensibility

The `AIProvider` boundary permits another provider. The advisor contract permits additional recommendation types. The inventory enqueue boundary can be replaced by a durable queue or worker without moving business logic into routes or controllers. A future migration can add an explicit event identity and a database constraint for strong cross-process idempotency.
