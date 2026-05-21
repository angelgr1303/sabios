# Backend conventions

This document describes the Spring Boot + DDD backend. Read it before
creating any new file under `backend/src/main/java/com/example/app/`.

## Stack

| Concern          | Library                              |
|------------------|--------------------------------------|
| Framework        | Spring Boot 3.3.2                   |
| Language         | Java 21 (records, pattern matching) |
| Persistence      | Hibernate 6 (manual `SessionFactory`, no `spring-data-jpa` repositories) |
| DB               | MySQL 8 (prod) / H2 (tests)          |
| Auth             | `java-jwt` 4.4, HMAC256              |
| Messaging        | Spring AMQP + RabbitMQ (optional)    |
| PDF              | Flying Saucer 9.5 + Thymeleaf 3      |
| Testing          | JUnit 5 + Mockito + H2               |

## Package layout

```
com/example/app/
├── Application.java                         # @SpringBootApplication
├── shared/ddd/                              # Framework: Command, CommandBus, AggregateRoot, ...
├── core/                                    # Main bounded context
│   ├── domain/
│   │   ├── command/{feature}/               # Command records implementing Command
│   │   ├── event/{feature}/                 # Domain events extending DomainEvent<T>
│   │   ├── model/{feature}/                 # Aggregate roots + value objects + repo interface
│   │   ├── service/                         # Domain services (factories, validators)
│   │   └── exception/                       # Domain exceptions
│   ├── application/
│   │   ├── command/{feature}/               # Command handlers
│   │   └── query/{feature}/                 # Read model DTOs
│   └── infrastructure/
│       ├── config/                          # Security, CoreHibernate, CommandBus config
│       ├── domain/model/{feature}/          # @Service Hibernate repository impls
│       ├── listener/
│       │   ├── email/On{Event}SendEmailSpringListener.java
│       │   ├── projection/On{Event}Project...SpringListener.java
│       │   └── sync/On{Event}...SpringListener.java
│       ├── schedule/
│       ├── pdf/
│       └── security/                        # JWT filter, SessionUser
├── api/infrastructure/
│   ├── controller/v1/
│   │   ├── admin/                           # ROLE_ADMIN endpoints
│   │   ├── user/                            # ROLE_USER endpoints
│   │   ├── publicController/                # permitAll endpoints
│   │   └── auth/                            # login/refresh/logout
│   └── exception/                           # GlobalExceptionHandler
├── notification/                            # Email bounded context
└── payment/                                 # Stripe bounded context (optional)
```

## The DDD primitives

All live in `shared/ddd/`:

- **`Command`** — marker interface for commands (records typically).
- **`CommandHandler<T extends Command>`** — one handler per command.
- **`SyncBus`** — auto-discovers handlers on startup via `ApplicationContext`.
- **`CommandBus`** — `@Transactional(propagation = REQUIRES_NEW)` wrapper
  around `SyncBus`, binds/flushes the `DomainEventPublisher` thread-local.
- **`DomainEvent<T extends Command>`** — base class. Carries the originating command.
- **`DomainEventPublisher`** — thread-local queue of pending events. Flushed after
  the command handler returns, inside the same transaction.
- **`SpringEvent`** — wraps a `DomainEvent` for Spring's `@TransactionalEventListener`.
- **`AggregateRoot`** — `@MappedSuperclass` with `id`, `createdAt`, `updatedAt`, `version`.
- **`HibernateRepository<T>`** — generic base for repositories. Provides
  `save/find/findBy/all/hql`.
- **`DomainException`** — abstract base for business errors (mapped to HTTP 409).

## The command flow

```
HTTP POST /api/v1/admin/example
  → ExampleAdminController.create(request)
  → bus.handle(request.toCommand())
    → CommandBus opens tx (REQUIRES_NEW)
    → DomainEventPublisher.bind()
    → CreateExampleHandler.handle(command)
      → Example example = new Example(command)
        → DomainEventPublisher.publish(new ExampleCreated(command))
      → repository.save(example)
    → DomainEventPublisher.flush() — publishes SpringEvents to Spring
    → tx commits
    → DomainEventPublisher.unbind()
  → @TransactionalEventListener(AFTER_COMMIT) listeners fire
    → OnExampleCreatedSendEmailSpringListener.on(event)
```

Three golden rules for this flow:

1. **Handlers are thin.** One aggregate mutation + save. No validation, no
   branching. If you find yourself writing an `if` in a handler, push it into
   the aggregate.
2. **Events fire inside the aggregate.** This keeps the fact that "something
   happened" co-located with the state change that represents it.
3. **Side effects use `AFTER_COMMIT`.** Never send emails, publish to message
   brokers, or call external APIs synchronously during a command — it either
   creates ghost effects (email sent, but DB rolled back) or slows every
   request.

## Aggregates

- `@Entity @Table(name = "...") @Access(AccessType.FIELD)` — field access so
  Hibernate doesn't invoke getters/setters.
- Extends `AggregateRoot` (which provides `id`, `createdAt`, `updatedAt`, `version`).
- **Protected no-arg constructor** for Hibernate + a **public constructor taking
  a command**.
- Mutators take a **command**, not raw parameters: `public void update(UpdateX cmd)`.
- All collections are `@ElementCollection` (value objects) or `@OneToMany` with
  cascade + orphanRemoval.
- Publish events via `DomainEventPublisher.publish(new XEvent(command))`.
- `touch()` is inherited from `AggregateRoot` and updates `updatedAt`.

Example:

```java
@Entity
@Table(name = "example")
@Access(AccessType.FIELD)
public class Example extends AggregateRoot {

    @Column(nullable = false, length = 120)
    private String name;

    @Embedded
    private ExampleStatus status;

    protected Example() {}

    public Example(CreateExample command) {
        super(command.id());
        this.name = command.name();
        this.status = ExampleStatus.draft();
        DomainEventPublisher.publish(new ExampleCreated(command));
    }

    public void publish() {
        if (!status.isDraft()) throw new IllegalStateException("Only drafts can be published.");
        this.status = ExampleStatus.published();
        touch();
    }
}
```

## Value objects

- `@Embeddable @Access(AccessType.FIELD)`.
- Private constructor + static factories.
- Hold `String` constants — **never a Java `enum`**. This makes it trivial to
  add new values via DB migrations without reshaping the column.
- Override `equals` and `hashCode` based on all fields.

```java
@Embeddable
@Access(AccessType.FIELD)
public class ExampleStatus {

    public static final String DRAFT = "draft";
    public static final String PUBLISHED = "published";
    public static final String ARCHIVED = "archived";

    private static final List<String> VALUES = List.of(DRAFT, PUBLISHED, ARCHIVED);

    @Column(name = "status", length = 32, nullable = false)
    private String value;

    protected ExampleStatus() {}
    private ExampleStatus(String v) {
        if (!VALUES.contains(v)) throw new IllegalArgumentException("Invalid: " + v);
        this.value = v;
    }

    public static ExampleStatus draft() { return new ExampleStatus(DRAFT); }
    public boolean isDraft() { return DRAFT.equals(value); }
    // equals/hashCode...
}
```

## Repositories

One interface in `core/domain/model/{feature}/XRepository.java`:

```java
public interface ExampleRepository {
    Example save(Example example);
    Example find(String id);
    List<Example> all();
}
```

One implementation in `core/infrastructure/domain/model/{feature}/XHibernateRepository.java`:

```java
@Service
public class ExampleHibernateRepository extends HibernateRepository<Example> implements ExampleRepository {
    public ExampleHibernateRepository() { super(Example.class); }

    public List<ExampleView> allAsView() {
        return getEntityManager()
            .createQuery(
                "SELECT new com.example.app.core.application.query.example.ExampleView(e) FROM Example e",
                ExampleView.class
            )
            .getResultList();
    }
}
```

Read models use HQL `SELECT new ...` projections — this is the CQRS seam.

## Controllers

Thin REST facades. One line per endpoint:

```java
@PostMapping
public void create(@Valid @RequestBody CreateExampleRequest request) {
    bus.handle(request.toCommand());
}
```

Request DTOs are **nested records** on the controller class, with Jakarta Bean
Validation annotations:

```java
public record CreateExampleRequest(
    @NotBlank String id,
    @NotBlank @Size(max = 120) String name,
    @Min(0) int value
) {
    public CreateExample toCommand() {
        return new CreateExample(id, name, value);
    }
}
```

The URL prefix determines the role:
- `/api/v1/admin/**` → `ROLE_ADMIN`
- `/api/v1/user/**` → `ROLE_USER` (or ADMIN)
- `/api/v1/public/**` → `permitAll`
- `/api/v1/auth/**` → `permitAll`

Enforced in `SecurityConfiguration`, not via `@PreAuthorize`.

## Security

- Stateless JWT, HMAC256 signed, access + refresh tokens.
- `HttpAuthorizationFilter` parses the `Authorization: Bearer` header, verifies
  the JWT, populates `SessionUser` on the `Session` thread-local, and sets the
  Spring `SecurityContext`.
- `SessionUser` carries `id`, `email`, `roles`.
- The auth controllers (`/api/v1/auth/login`, `/api/v1/auth/refresh`) issue
  tokens via `Oauth0JwtClient`.

## Error handling

All exceptions flow through `GlobalExceptionHandler`:

| Exception                             | HTTP | JSON code        |
|----------------------------------------|------|------------------|
| `DomainException`                      | 409  | ex.code()        |
| `HibernateRepository.EntityNotFoundException` | 404 | `NOT_FOUND`      |
| `MethodArgumentNotValidException`      | 400  | `VALIDATION`     |
| `IllegalArgumentException`             | 400  | `BAD_REQUEST`    |
| anything else                          | 500  | `INTERNAL_ERROR` |

Response shape is:

```json
{ "success": false, "errors": [{ "code": "...", "message": "..." }] }
```

Which matches the frontend `bus.helper.ts` contract (`isHttpBusErrorResponse`).

## Testing

- Tests go under `backend/src/test/java/` mirroring the main tree.
- Handler unit tests use `@Mock` on the repository and `ArgumentCaptor` to
  inspect the saved aggregate state.
- Integration tests use H2 via `backend/src/test/resources/application.properties`.
- Domain services and value objects should be 100% unit tested.
