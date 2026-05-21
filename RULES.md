# Rules

Consolidated MUST / MUST NOT rules extracted from the CEportal project.
These rules are **mandatory** for any code written in this skeleton.

## Global rules

### MUST
- Follow the layer import direction: `app/` → `domain/`; `api/` → `application/` → `domain/` → `infrastructure/`.
- All backend mutations go through `CommandBus.handle(command)`.
- All frontend state goes through an NgRx Component Store.
- Every new business operation is a **Command** → **Handler** → **Aggregate method** → **Domain Event**.

### MUST NOT
- Import from `app/` into `domain/` (frontend).
- Put business logic in controllers, repositories, or components.
- Use Java `enum` for value objects — use `@Embeddable` with `String` constants.
- Use TypeScript `enum` — use string literal unions + `const` maps.
- Call `bus.handle(otherCommand)` from inside a command handler (breaks transaction semantics).

---

## Frontend rules

### Models (`domain/model/`)

**MUST:**
- Use `interface` for entity shapes (not `type` aliases).
- Every entity has `id: string`.
- Provide factory functions like `emptyCart(): Cart`.
- Use **string literal unions** for enums: `type CartStatus = 'open' | 'closed' | 'paid';`.
- Co-locate pure helper functions (e.g., `cart.helper.ts` with `totalOf(cart): number`).

**MUST NOT:**
- Import anything from `domain/store/`, `domain/service/`, or `domain/command/`.
- Use TypeScript `enum`.
- Add methods to interfaces (models are pure data shapes).

### Commands (`domain/command/`)

**MUST:**
- Be plain TypeScript `interface`s (POST request bodies).
- Include `id: string` populated with `uuid()` in factory functions.
- Provide factories like `emptyCreateCart(): CreateCart` and `updateCartFromEntity(cart: Cart): UpdateCart`.

**MUST NOT:**
- Have methods or logic.
- Extend classes.

### Stores (`domain/store/`)

**MUST:**
- Extend `ComponentStore<CartState>`.
- Be `@Injectable({ providedIn: 'root' })`.
- Define `NAMESPACE = '__cart__'` for localStorage snapshots.
- Expose state via `public readonly cart$ = this.select(state => state.cart)`.
- Use `mergeArrays()` in `saveAll()` and `pushOrReplace()` in `save()`.
- Guard `saveAll()` with `if (isEqual(state.items, merged)) return state;` to prevent infinite loops.
- Implement `reset()` that returns to `emptyState()`.
- Use `defer(async () => this.storage.setAny(NAMESPACE, state))` in `snapshot()` for non-blocking persistence.

**MUST NOT:**
- Import API services (API services import stores, not the other way).
- Import from `app/`.
- Expose mutators publicly — all mutations go through `.updater()` or `.setState()`.

### API services (`domain/service/api/`)

**MUST:**
- Be `@Injectable({ providedIn: 'root' })`.
- Inject `ApiClient` and the relevant `Store`.
- Expose `async fetchX(): Promise<void>` methods that save into the store.
- Expose `all$(): Observable<T[]>` and `byId$(id): Observable<T>` from the store.
- Expose `syncXById(id): T | null` for synchronous reads.
- Re-fetch after mutations: `async create(command) { await api.post(...); await this.fetchAll(); }`.

**MUST NOT:**
- Use Angular's `HttpClient` directly — always via `ApiClient`.
- Store data in component-level state.
- Return promises from `all$()` — use Observables from the store.

### Network layer (`domain/service/network/`)

**MUST:**
- `ApiClient` is the **only** HTTP entry point.
- Cache GET responses briefly (auto-clear every ~300ms) to dedupe concurrent requests.
- Show an Ionic Alert modal on POST errors (skip 409 Conflict).
- `RouteGenerator.generate()` returns `{host}/api/v1/{role-prefix}/{route}?{params}`.
  - `ROLE_USER` → `/user`, `ROLE_ADMIN` → `/admin`, no user + not `/auth` → `/public`.
- `JwtInterceptor` injects `Authorization: Bearer <token>` except on `/login` and `/auth/refresh`.
- On 401/403 with `"Token expired"`, attempt `authApi.refreshToken()` and retry.

### UI layer (`app/`)

**MUST:**
- Inherit pages from `BasePage`, components from `BaseComponent`, modals from `BaseModal`.
- Use `this.subscribe(observable, callback)` (inherited) for auto-unsubscribe on destroy.
- Use `defer(async () => await apiService.fetchAll())` in `ngOnInit()`.
- Use `FormBuilderService.build(command, validators)` instead of manual `FormGroup` construction.
- Use the command-as-form-seed pattern: `this.command = updateCompanyFromEntity(this.entity);`.

**MUST NOT:**
- Call `HttpClient` directly.
- Use `setTimeout` for data loading — use `defer()`.
- Create new components without reusing `shared/components/` when possible.

### Styling

**MUST:**
- Use **Tailwind utility classes** for layout.
- Use **Angular Material** components for interactive elements.
- Use **Fuse theme** variables for colors.
- Use **kebab-case** component selectors (`app-cart-list`).
- Use **camelCase** directive selectors.

**MUST NOT:**
- Write custom CSS when Tailwind utilities exist.
- Use inline styles.

### i18n

**MUST:**
- Use `transloco` with translations in `assets/i18n/{lang}.json`.
- Default language: configurable in `app.module.ts` / `app.config.ts`.

---

## Backend rules

### Package structure

**MUST:**
- Follow `com.example.app.{context}.{layer}.{feature}`.
- Layers: `application`, `domain`, `infrastructure`.
- Feature folders in `application/command/{feature}/`.
- Entities in `core/domain/model/{feature}/` (pure Java) with JPA annotations.

### Commands (`core/domain/command/`)

**MUST:**
- Implement `app.ddd.Command` (marker interface).
- Be immutable (Java `record` or final fields).
- Include `id: String` (the aggregate ID).
- Be named in imperative form: `CreateExample`, `UpdateExampleName`, `DeleteExample`.

**Styles allowed:**
```java
// Style A: record (preferred for simple cases)
public record CreateExample(String id, String name) implements Command {}

// Style B: class with final fields
public final class CreateExample implements Command {
    public final String id;
    public final String name;
    public CreateExample(String id, String name) { this.id = id; this.name = name; }
}
```

**MUST NOT:**
- Have setters.
- Contain logic beyond trivial validation in the constructor.

### Command handlers (`core/application/command/{feature}/`)

**MUST:**
- Be `@Component` (or `@Service`), implement `CommandHandler<CreateExample>`.
- Follow the **load → mutate → save** pattern:
  ```java
  public Object handle(CreateExample command) {
      Example example = new Example(command);  // or repo.find(command.id())
      repository.save(example);
      return null;
  }
  ```
- Be **one method body**. No branching beyond what's needed.

**MUST NOT:**
- Call `bus.handle(otherCommand)` — use domain events for chaining.
- Return view models — use `ViewRepository` for reads.
- Contain business rules — those belong in the aggregate.

### Aggregates / Entities (`core/domain/model/{feature}/`)

**MUST:**
- Be annotated `@Entity`, `@Table(name = "example")`, `@Access(AccessType.FIELD)`.
- Use `@Id` of type `String` (length 36) — UUIDs, not auto-increment.
- Provide a `protected NoArg() {}` constructor (Hibernate requirement).
- Provide a `public Example(CreateExample command)` that publishes the creation event:
  ```java
  public Example(CreateExample command) {
      this.id = command.id();
      this.name = command.name();
      this.createdAt = LocalDateTime.now();
      DomainEventPublisher.publish(new ExampleCreated(command));
  }
  ```
- Mutator methods take Commands: `public void updateName(UpdateExampleName command) {...}`.
- Mutator methods publish events: `DomainEventPublisher.publish(new ExampleNameUpdated(command));`.
- Use `@Embeddable` value objects for enums (see below).

**MUST NOT:**
- Expose setters.
- Use `java.util.Date` — use `LocalDateTime` or `Instant`.
- Use `enum` for statuses — use `@Embeddable` value object.

### Value objects (`core/domain/model/{feature}/`)

**MUST:**
```java
@Embeddable
@Access(AccessType.FIELD)
public class ExampleStatus {
    public static final String DRAFT = "draft";
    public static final String PUBLISHED = "published";
    public static final String ARCHIVED = "archived";

    @Column(name = "status")
    private String value;

    protected ExampleStatus() {}
    private ExampleStatus(String value) {
        if (!List.of(DRAFT, PUBLISHED, ARCHIVED).contains(value)) {
            throw new InvalidExampleStatusException(value);
        }
        this.value = value;
    }

    public static ExampleStatus draft() { return new ExampleStatus(DRAFT); }
    public static ExampleStatus published() { return new ExampleStatus(PUBLISHED); }
    public static ExampleStatus archived() { return new ExampleStatus(ARCHIVED); }

    public boolean isDraft() { return DRAFT.equals(value); }
    public String value() { return value; }

    @Override public boolean equals(Object o) { /* based on value */ }
    @Override public int hashCode() { /* based on value */ }
}
```

**MUST NOT:**
- Use Java `enum`. Ever. Value objects must be open to new values without a migration.

### Domain events (`core/domain/event/`)

**MUST:**
- Extend `app.ddd.DomainEvent<T>`.
- Have a no-arg constructor (for Spring).
- Carry the command: `public ExampleCreated(CreateExample command) { super(command); }`.
- Be published from the aggregate via `DomainEventPublisher.publish(...)`.

### Event listeners (`core/infrastructure/listener/`)

**MUST:**
- Subdirectories: `sync/`, `projection/`, `email/`.
- Use `@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)` for side effects.
- Naming: `On{Event}{Action}SpringListener`, e.g., `OnExampleCreatedSendEmailSpringListener`.
- Receive `SpringEvent<ExampleCreated>`:
  ```java
  @EventListener
  @TransactionalEventListener(phase = AFTER_COMMIT)
  public void handle(SpringEvent<ExampleCreated> event) {
      ExampleCreated e = event.getDomainEvent();
      // do something
  }
  ```

**MUST NOT:**
- Throw exceptions that affect the committed transaction.

### Controllers (`api/infrastructure/controller/v1/{role}/`)

**MUST:**
- Be thin: `public Object create(@RequestBody CreateExampleRequest req) { return bus.handle(req.toCommand()); }`.
- Organize by role: `admin/`, `user/`, `publicController/`, `auth/`.
- Use `@RestController`, `@RequestMapping("/api/v1/admin/example")`.
- Use `Session.me(request)` to get the current user.

**MUST NOT:**
- Reconstruct commands field-by-field — accept a DTO and call `.toCommand()`.
- Contain business logic.
- Call repositories directly (use `ViewRepository` for reads only).

### Persistence (`core/infrastructure/domain/model/`)

**MUST:**
- `ExampleHibernateRepository extends HibernateRepository<Example> implements ExampleRepository`.
- Annotated `@Service` (not `@Repository`).
- Override typed helpers: `find(String id)`, `findBy(...)`, `all()`.
- Projection queries: `SELECT new com.example.app.core.application.query.ExampleView(e) FROM Example e`.

### Security

**MUST:**
- `HttpAuthorizationFilter` parses JWT → builds `SessionUser` → binds to `Session.set(user)`.
- `SecurityConfiguration` uses URL-pattern role enforcement (`/api/v1/admin/** → ROLE_ADMIN`).
- Token-signing via `Oauth0JwtClient` with `HMAC256`.
- Role checks via URL patterns, **not** method-level `@PreAuthorize` (for consistency).

### Transactions

**MUST:**
- `CommandBus` wraps every command in `@Transactional(propagation = REQUIRES_NEW)`.
- Side effects (emails, webhooks) use `@TransactionalEventListener(AFTER_COMMIT)` to avoid being rolled back.
- Read-only controllers can use `@Transactional(readOnly = true)` on view repositories.

### Testing

**MUST:**
- Backend: JUnit 5 + H2 in-memory DB for command handler tests.
- Frontend: Jasmine + Karma with `*.spec.ts` co-located.
- Every command handler has at least one test exercising a happy path and one domain validation.
