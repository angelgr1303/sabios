# Ecommerce modules

The `examples/ecommerce/` directory contains drop-in reference modules that
turn the base skeleton into a B2C ecommerce application. They are **not**
enabled by default — you copy the files you need into your project and
customize them.

## Why it's opt-in

The skeleton is deliberately domain-agnostic. An ecommerce app is just one
thing you might build; the same skeleton also fits a SaaS dashboard, an
internal tool, a portal, etc. Keeping ecommerce in `examples/` avoids
committing everyone to concepts like "cart", "checkout", "shipping" that a
non-ecommerce project would never use.

## What you get

### Product catalogue

- **`Product` aggregate** (`backend/domain/model/product/Product.java`) —
  slug, name, description, price, stock, images, status.
- **`Money` value object** (`backend/domain/model/product/Money.java`) —
  minor-unit `long` + `String` currency. Supports `plus`, `times`, currency
  mismatch guards.
- **`ProductStatus` value object** (`draft`, `published`, `out_of_stock`,
  `archived`) following the canonical `@Embeddable` + `String` pattern.
- **Commands**: `CreateProduct`, `UpdateProduct`, `PublishProduct`.
- **Events**: `ProductCreated`, `ProductPublished`.
- **Handlers**: one per command, load → mutate → save.
- **Controllers**: `ProductAdminController` (for CMS) + `ProductPublicController`
  (for the storefront).
- **Read model**: `ProductView` projected via HQL `SELECT new ...`.

### Shopping cart

- **`Cart` aggregate** with `CartItem` value objects.
- One-open-cart-per-user invariant (enforced via
  `CartHibernateRepository.findOpenByUser`).
- **Commands**: `AddItemToCart`, `RemoveItemFromCart`, `CheckoutCart`.
- **Events**: `CartCheckedOut`.
- Frontend uses the **optimistic-local** pattern: writes happen in the Store
  first, then sync to the backend. This makes the cart work offline and is
  perfect for the Ionic mobile build.

### Orders

- **`Order` aggregate** created **after commit** of `CartCheckedOut` via
  `OnCartCheckedOutCreateOrderSpringListener`.
- Snapshots cart lines at checkout time — order history never mutates if the
  catalogue changes later.
- **State machine**: `pending → paid → shipped → delivered` (or `cancelled`).
- **Frontend**: `OrderApi.mine()` lists the user's orders via
  `/api/v1/user/order/mine`.

### Storefront UI

- **`ProductListPage`** — canonical list page pattern with cached-first render
  (`this.subscribe(api.all$())` + `defer(() => api.fetchAllPublic())`).
- **`CartPage`** — shows the cart, handles checkout via `cartApi.checkout()`.

## Installation

From `examples/ecommerce/`:

1. **Copy the backend files** into their target paths. The `Move to:` comment
   at the top of each file tells you where it goes. Roughly:

   | Source folder                                | Destination folder                                                |
   |----------------------------------------------|-------------------------------------------------------------------|
   | `backend/domain/model/*/`                    | `backend/src/main/java/com/example/app/core/domain/model/*/`     |
   | `backend/domain/command/*/`                  | `backend/src/main/java/com/example/app/core/domain/command/*/`   |
   | `backend/domain/event/*/`                    | `backend/src/main/java/com/example/app/core/domain/event/*/`     |
   | `backend/application/command/*/`             | `backend/src/main/java/com/example/app/core/application/command/*/` |
   | `backend/application/query/*/`               | `backend/src/main/java/com/example/app/core/application/query/*/` |
   | `backend/infrastructure/domain/model/*/`     | `backend/src/main/java/com/example/app/core/infrastructure/domain/model/*/` |
   | `backend/infrastructure/listener/*/`         | `backend/src/main/java/com/example/app/core/infrastructure/listener/*/` |
   | `backend/api/infrastructure/controller/v1/*/` | `backend/src/main/java/com/example/app/api/infrastructure/controller/v1/*/` |

2. **Copy the frontend files**:

   | Source folder               | Destination folder                                   |
   |-----------------------------|------------------------------------------------------|
   | `frontend/model/`           | `frontend/src/domain/model/{product,cart,order}/`   |
   | `frontend/command/`         | `frontend/src/domain/command/product/`              |
   | `frontend/store/`           | `frontend/src/domain/store/{product,cart}/`         |
   | `frontend/service/api/`     | `frontend/src/domain/service/api/`                   |
   | `frontend/ui/storefront/`   | `frontend/src/app/ui/shared/storefront/`            |

3. **Rename the package** from `com.example.app` to whatever your project
   uses. Same for the frontend `@domain/*` imports — they resolve through
   `tsconfig.json` paths.

4. **Wire up the routes** in your frontend router:

   ```ts
   // src/app/app.routes.ts
   {
     path: 'shop',
     loadChildren: () => import('./modules/storefront/storefront.routes'),
   }
   ```

5. **Register the route names** in `RouteGenerator` for each new endpoint:
   `admin.product.list`, `public.product.list`, `user.cart.sync`,
   `user.cart.checkout`, `user.order.mine`, etc.

6. **Check the Hibernate scan**. `CoreHibernateConfiguration` scans
   `com.example.app.core.domain.model.**` by default, so the new aggregates
   are picked up automatically.

7. **Handle the `Order` table rename**. `Order` collides with the SQL
   keyword on MySQL / H2, so it's mapped to `@Table(name = "orders")`.

## Customization notes

- **Multi-currency**: `Money` already supports any ISO 4217 code — just add
  it to `SUPPORTED_CURRENCIES`. Totals across different currencies throw
  `IllegalStateException`, which is the correct behaviour for a single-
  currency cart. For multi-currency totals, add a conversion service.
- **Guest carts**: the `Cart` aggregate takes `userId` in its constructor,
  but you can use a session-scoped UUID for guests and merge into the real
  user's cart on login.
- **Tax / shipping**: not included. These are heavily market-specific and
  should live in dedicated domain services that the aggregate calls during
  `checkout()`.
- **Inventory**: `Product.decreaseStock()` exists but is not wired to the
  checkout flow in this example. Add a listener on `CartCheckedOut` that
  decrements each line's product stock (inside a `REQUIRES_NEW` tx).
- **Payments**: add the `payment/` bounded context with Stripe integration,
  and a listener on `OrderCreated` that opens a Stripe Checkout Session.
- **Fulfilment**: add listeners on `OrderPaid` → notify warehouse, print
  packing slip (PDF via Flying Saucer), etc.

## What's explicitly out of scope

- Coupons, gift cards, loyalty points.
- Multi-warehouse stock allocation.
- Subscription billing (use the Stripe bounded context for this).
- Marketplace / multi-vendor.
- Detailed shipping provider integrations (DHL, UPS, Correos, ...).

These belong in the consuming project, not in the reusable skeleton.
