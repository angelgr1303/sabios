# Architecture

## Layered overview

```
┌──────────────────────────────────────────────────────────────┐
│                        Frontend (Angular)                     │
│  ┌──────────────────────────────────────────────────────┐    │
│  │                    UI Layer (src/app/)               │    │
│  │   Pages, Layouts, Shared components, Routing         │    │
│  └──────────────────────────────────────────────────────┘    │
│                            │                                 │
│                            ▼ (depends on)                    │
│  ┌──────────────────────────────────────────────────────┐    │
│  │                 Domain Layer (src/domain/)           │    │
│  │  API services → Stores, Network, Commands, Models    │    │
│  └──────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────┘
                              │
                              ▼ HTTP + JWT
┌──────────────────────────────────────────────────────────────┐
│                        Backend (Spring Boot)                  │
│  ┌──────────────────────────────────────────────────────┐    │
│  │                    API Layer (api/)                  │    │
│  │   Thin controllers → CommandBus.handle()             │    │
│  └──────────────────────────────────────────────────────┘    │
│                            │                                 │
│                            ▼                                 │
│  ┌──────────────────────────────────────────────────────┐    │
│  │         Application Layer (core/application/)         │    │
│  │   Command handlers → load aggregate, call method     │    │
│  └──────────────────────────────────────────────────────┘    │
│                            │                                 │
│                            ▼                                 │
│  ┌──────────────────────────────────────────────────────┐    │
│  │            Domain Layer (core/domain/)               │    │
│  │   Aggregates publish events via DomainEventPublisher  │    │
│  └──────────────────────────────────────────────────────┘    │
│                            │                                 │
│                            ▼                                 │
│  ┌──────────────────────────────────────────────────────┐    │
│  │        Infrastructure Layer (core/infrastructure/)    │    │
│  │  HibernateRepository, EventListeners, Config          │    │
│  └──────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────┘
```

## Frontend data flow

```
Component.ngOnInit()
    │
    ├── this.subscribe(apiService.all$(), items => this.items = items)
    │         └── Store observable, re-emits on every change
    │
    └── defer(async () => await apiService.fetchAll())
              │
              ▼
        apiService.fetchAll()
              │
              ├── await this.api.get('/resource/all')
              │         └── HttpClient + JWT interceptor + RouteGenerator
              │
              └── this.store.saveAll(response)
                        └── mergeArrays, emits to all subscribers
```

### Key rules
- `app/` (UI) imports from `domain/`. **Never the reverse.**
- API services are the **only** entry point to backend communication.
- Stores import only from `domain/model/` and `domain/function/`.
- All services are `@Injectable({ providedIn: 'root' })` (singletons).
- Async init uses `defer(async () => {...})` to avoid blocking.

## Backend command flow

```
HTTP POST /api/v1/admin/example/create
    │
    ▼
ExampleAdminController.create(request)
    │
    └── bus.handle(new CreateExample(uuid, request.name, request.value))
              │
              ▼
    CommandBusMiddleware chain (in order):
    1. @Transactional(REQUIRES_NEW) — wraps everything
    2. DomainEventPublisherMiddleware — binds ThreadLocal queue
    3. DomainExceptionHandlingMiddleware — catches DomainException
    4. MessageEventMiddleware — binds structured error collector
    5. → Delegates to SyncBus
              │
              ▼
    CreateExampleHandler.handle(command)
              │
              ├── Example aggregate = new Example(command)
              │         └── constructor publishes ExampleCreated event
              │                  via DomainEventPublisher.publish(...)
              │
              └── repository.save(aggregate)
                        └── HibernateRepository persists
                                │
                                ▼
              (COMMIT happens here)
                                │
                                ▼
    @TransactionalEventListener(AFTER_COMMIT)
    OnExampleCreatedSendEmailSpringListener
              │
              └── emailService.send(...) — async side effects
```

### Key rules
- Controllers are **pass-through**. One line: `bus.handle(command)`.
- Command handlers are **thin**: load → call domain method → save.
- Business logic lives in **aggregates** (`Example.create()`, `Cart.addItem()`).
- Aggregates publish events in constructors and mutator methods.
- Value objects (`CartStatus`, `Money`) are `@Embeddable` with **String constants**, never Java enums.
- Side effects (emails, projections, webhooks) are `@TransactionalEventListener(AFTER_COMMIT)`.
- Read queries bypass the aggregate — use `ViewRepository` with HQL `SELECT new ViewClass(...)`.

## Bounded contexts

| Context | Purpose | Dependencies |
|---------|---------|--------------|
| `core/` | Main business domain (customers, auth, catalog…) | none (root) |
| `notification/` | Email via external provider (Sendinblue, AWS SES, …) | triggered by `core` events |
| `payment/` | Stripe integration (optional) | triggered by `core` events |
| `maintenance/` | App health & admin ops (optional) | `core` |

Cross-context communication is **always** via domain events, never direct calls.

## Security

- **JWT stateless**, no Spring sessions.
- `HttpAuthorizationFilter` parses `Authorization: Bearer <token>` and builds `SessionUser`.
- `Session` component holds `ThreadLocal<SessionUser>` for the current request.
- `SecurityConfiguration` enforces role-based URL patterns:
  - `/api/v1/admin/**` → `ROLE_ADMIN`
  - `/api/v1/user/**` → `ROLE_USER`
  - `/api/v1/public/**` → `permitAll`
  - `/api/v1/auth/**` → `permitAll`
- Frontend `JwtInterceptor` auto-injects the token and refreshes on 401/403.

## Storage strategy

| Data | Where | Why |
|------|-------|-----|
| `AuthState` (frontend) | `localStorage` (sync) | Must be available instantly on page reload |
| Heavy stores (frontend) | IndexedDB via `@ionic/storage` (async) | Large payloads, offline-first |
| Backend entities | MySQL 8 | Relational, transactional |
| Backend read views | MySQL 8 (same DB) | Projected via HQL `SELECT new ViewClass(...)` |

## Testing

### Backend
- **JUnit 5** with **H2** in-memory database.
- Test each command handler in isolation: dispatch command → verify aggregate state + emitted events.
- Integration tests: full Spring context with `@SpringBootTest` and test containers if needed.

### Frontend
- **Jasmine + Karma** (default Angular).
- Test files alongside source (`*.spec.ts`).
- Store tests: exercise updaters and selectors.
- Component tests: `TestBed` + mocked API services.
