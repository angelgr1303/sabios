# Patterns catalogue

A cookbook of copy-pasteable patterns. Every example follows the rules in
[RULES.md](../RULES.md) and the conventions in [frontend.md](./frontend.md)
and [backend.md](./backend.md).

---

## Backend patterns

### 1. Add a new feature

Create one folder in each of these locations — they mirror each other:

```
core/domain/command/{feature}/           # CreateX, UpdateX, DeleteX
core/domain/event/{feature}/             # XCreated, XUpdated, XDeleted
core/domain/model/{feature}/             # X aggregate + value objects + XRepository
core/infrastructure/domain/model/{feature}/   # XHibernateRepository
core/application/command/{feature}/      # CreateXHandler, UpdateXHandler
core/application/query/{feature}/        # XView read model
api/infrastructure/controller/v1/{role}/ # XController
```

Then register the entity package in `CoreHibernateConfiguration.entityManagerFactory()`.

### 2. Raise a domain event

Events are raised **inside the aggregate** so the "what changed" and "what
happened" live together:

```java
public Example(CreateExample command) {
    super(command.id());
    this.name = command.name();
    DomainEventPublisher.publish(new ExampleCreated(command));
}
```

`ExampleCreated` extends `DomainEvent<CreateExample>` and the `CommandBus`
wraps every `.handle()` call in `bind/flush/unbind`, so the event is only
fired if the handler completes without throwing.

### 3. React to a domain event

Put the listener in `core/infrastructure/listener/{email,projection,sync}/`:

```java
@Component
public class OnExampleCreatedSendEmailSpringListener {

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void on(SpringEvent<ExampleCreated> event) {
        String id = event.getDomainEvent().command().id();
        // send the email…
    }
}
```

Always use `AFTER_COMMIT` for side effects that call external systems.

### 4. Cross-aggregate reactions

If a listener needs to mutate another aggregate, it should open a fresh
transaction and dispatch via the command bus (or call a repository directly
when the mutation is simple):

```java
@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
@Transactional(propagation = Propagation.REQUIRES_NEW)
public void on(SpringEvent<CartCheckedOut> event) {
    bus.handle(new CreateOrderFromCart(event.getDomainEvent().command().cartId()));
}
```

Avoid `bus.handle()` calls from inside a command handler — that would run two
`REQUIRES_NEW` transactions on the same thread and break the "one command =
one transaction" invariant.

### 5. Read models via HQL projections

When a list endpoint only needs a subset of the aggregate, project into a view
DTO instead of loading the entity:

```java
public List<ExampleView> allAsView() {
    return getEntityManager()
        .createQuery(
            "SELECT new com.example.app.core.application.query.example.ExampleView(e) FROM Example e",
            ExampleView.class
        )
        .getResultList();
}
```

`ExampleView` has public fields and a constructor taking the entity. This
keeps the read path fast and the response stable when the aggregate changes.

### 6. Value object with constrained vocabulary

Use `@Embeddable` + `String` constants, never Java enums:

```java
@Embeddable
@Access(AccessType.FIELD)
public class ExampleStatus {

    public static final String DRAFT = "draft";
    public static final String PUBLISHED = "published";

    private static final List<String> VALUES = List.of(DRAFT, PUBLISHED);

    @Column(name = "status", length = 32, nullable = false)
    private String value;

    protected ExampleStatus() {}
    private ExampleStatus(String v) {
        if (!VALUES.contains(v)) throw new IllegalArgumentException("Invalid: " + v);
        this.value = v;
    }

    public static ExampleStatus draft() { return new ExampleStatus(DRAFT); }
    public boolean isDraft() { return DRAFT.equals(value); }

    @Override public boolean equals(Object o) { /* by value */ }
    @Override public int hashCode() { /* by value */ }
}
```

Why not `enum`? Migrating a new value requires a code change AND a db
migration. With a `String`, you just insert the new constant and deploy.

### 7. Testing a command handler

```java
@ExtendWith(MockitoExtension.class)
class CreateExampleHandlerTest {

    @Mock ExampleRepository repository;
    @InjectMocks CreateExampleHandler handler;

    @Test
    void createsAggregateAndSaves() {
        var command = new CreateExample("id-1", "name", 5);
        handler.handle(command);

        var captor = ArgumentCaptor.forClass(Example.class);
        verify(repository).save(captor.capture());

        var saved = captor.getValue();
        assertEquals("id-1", saved.getId());
        assertEquals("name", saved.name());
        assertTrue(saved.status().isDraft());
    }
}
```

---

## Frontend patterns

### 1. Canonical store

```ts
@Injectable({ providedIn: 'root' })
export class ExampleStore extends ComponentStore<ExampleState> {

  constructor(private storage: Localstorage) {
    super({ items: [] });
  }

  readonly items$ = this.select(s => s.items);

  syncAll(): Example[] { return this.get().items; }

  readonly saveAll = this.updater<Example[]>((state, items) => {
    const merged = mergeArrays(state.items, items);
    if (isEqual(state.items, merged)) return state;
    return { ...state, items: merged };
  });

  readonly reset = this.updater(() => ({ items: [] }));

  async snapshot(): Promise<void> {
    await defer(async () => { await this.storage.setAny('__example__', this.get()); });
  }

  async restore(): Promise<void> {
    const state = await this.storage.getAny<ExampleState>('__example__');
    if (state) this.setState(state);
  }
}
```

### 2. Canonical API service

```ts
@Injectable({ providedIn: 'root' })
export class ExampleApi {
  constructor(private api: ApiClient, private store: ExampleStore) {}

  all$(): Observable<Example[]> { return this.store.items$; }
  syncAll(): Example[] { return this.store.syncAll(); }

  async fetchAll(): Promise<Example[]> {
    const items = await this.api.get<Example[]>('admin.example.list');
    this.store.saveAll(items);
    await this.store.snapshot();
    return items;
  }

  async create(command: CreateExample): Promise<void> {
    await this.api.post('admin.example.create', command);
    await this.fetchAll();
  }
}
```

### 3. Canonical list page

```ts
@Component({
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (example of examples; track example.id) {
      <ion-item [routerLink]="['./', example.id]">
        <ion-label>{{ example.name }}</ion-label>
      </ion-item>
    } @empty {
      <p>{{ 'example.empty' | transloco }}</p>
    }
  `,
})
export class ExampleListPage extends BasePage implements OnInit {
  examples: Example[] = [];

  constructor(private api: ExampleApi) { super(); }

  ngOnInit(): void {
    this.subscribe(this.api.all$(), items => this.examples = items);
    defer(async () => { await this.api.fetchAll(); });
  }
}
```

### 4. Canonical form page

```ts
export class ExampleFormPage extends BasePage implements OnInit {
  form!: FormGroup;

  constructor(private api: ExampleApi, private formBuilder: FormBuilderService) {
    super();
  }

  ngOnInit(): void {
    this.form = this.formBuilder.build(
      emptyCreateExample(),
      {
        name: [Validators.required, Validators.maxLength(120)],
        value: [Validators.required, greaterThanZeroValidator()],
      }
    );
  }

  async submit(): Promise<void> {
    if (this.form.invalid) return;
    await this.loading.wrap(this.api.create(this.form.value), 'Saving…');
    this.toast.show('Saved', 'success');
    this.router.goBack('/admin/example');
  }
}
```

### 5. Command-as-form-seed

Forms are built from command objects, not separate interfaces:

```ts
const command = emptyCreateExample();       // { id, name, value }
this.form = this.formBuilder.build(command, validators);
// later:
await this.api.create(this.form.value as CreateExample);
```

This deduplicates the schema: the command is both the POST body and the form
shape. Edit forms swap `emptyCreateExample()` for `createExampleFromEntity(e)`.

### 6. Route generation

Never hardcode URLs. Use `RouteGenerator` via `ApiClient`:

```ts
// URL: {host}/api/v1/admin/example/{id}
await this.api.put('admin.example.update', command, { id: command.id });
```

The route names are strings — a registry is optional but recommended for
autocomplete. The role prefix (`/admin`, `/user`, `/public`) is chosen based
on the authenticated user.

### 7. Guards reading sync state

```ts
@Injectable({ providedIn: 'root' })
export class AdminGuard implements CanActivate {
  constructor(private authStore: AuthStore, private router: Router) {}

  canActivate(): boolean {
    if (this.authStore.syncHasRole('ROLE_ADMIN')) return true;
    this.router.navigate(['/auth/login']);
    return false;
  }
}
```

`syncHasRole` reads from **localStorage** (not IndexedDB) so the guard can
decide without an async wait.

### 8. The `defer` trick

```ts
ngOnInit(): void {
  this.subscribe(this.api.all$(), items => this.items = items);
  defer(async () => { await this.api.fetchAll(); });
}
```

`defer()` is `queueMicrotask` + `await`. It lets Angular paint the cached
store state first, then kicks off the network call. Without it, a slow
backend delays every page transition by the full RTT.
