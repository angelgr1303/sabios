# Frontend conventions

This document describes how the Angular + Ionic frontend is organised. Read
it before creating any new file under `frontend/src/`.

## Stack

| Concern            | Library                                |
|--------------------|----------------------------------------|
| Framework          | Angular 18 (standalone + new control flow) |
| Mobile shell       | Ionic 8 + Capacitor 6                 |
| State              | NgRx Component Store 18               |
| Forms              | Reactive Forms + custom `FormBuilderService` |
| Styling            | Tailwind 3.4 + Angular Material 18 + Ionic |
| i18n               | `@ngneat/transloco` 7 (es/en)         |
| HTTP               | `HttpClient` + custom `ApiClient` + `RouteGenerator` |
| Storage            | `@ionic/storage` 4 (IndexedDB primary, LocalStorage fallback) |
| Auth               | Stateless JWT (access + refresh)      |

## Layer split

```
src/
├── app/           # UI Layer — components, pages, modules, guards
│   ├── core/      # App-level services (icons, transloco bootstrap)
│   ├── layout/    # Shared layout chrome
│   ├── ui/        # Feature pages organised by role
│   │   ├── admin/
│   │   ├── user/
│   │   └── shared/
│   └── modules/   # Lazy-loaded feature modules
└── domain/        # Domain Layer — framework-light, reusable
    ├── model/         # TypeScript interfaces + factories + predicates
    ├── command/       # Command interfaces (POST bodies)
    ├── store/         # ComponentStore state
    ├── service/
    │   ├── api/           # One file per backend resource
    │   ├── network/       # ApiClient, RouteGenerator, JwtInterceptor
    │   ├── form/          # FormBuilderService
    │   ├── storage/       # Localstorage wrapper
    │   └── bootstrap/     # App init
    ├── ionic/         # Modal/Alert/Toast/Loading/Router wrappers
    ├── security/      # Route guards
    └── function/      # Pure helpers (uuid, arrays, promises, bus)
```

### The critical rule

**`domain/` MUST NOT import from `app/`.** This is the single rule that keeps
the codebase refactorable. Guards and pages may (and should) import domain
services, but a domain service that imports a page is a bug.

## Models

`src/domain/model/{feature}/{feature}.model.ts` contains:

- **Interface**: plain TypeScript, no classes.
- **Factory**: `emptyX()` returns a new instance with defaults (IDs generated
  via `uuid()` from `@domain/function/uuid.helper`).
- **Status types**: use string literal unions — **never TypeScript `enum`**.
- **Predicates**: pure functions like `isPublished(x)`, `canEdit(x)`. Pages
  should never duplicate these.

Example:

```ts
export interface Example {
  id: string;
  name: string;
  status: ExampleStatus;
}

export type ExampleStatus = 'draft' | 'published' | 'archived';

export const EXAMPLE_STATUS = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  ARCHIVED: 'archived',
} as const;

export function emptyExample(): Example {
  return { id: uuid(), name: '', status: 'draft' };
}

export function isDraft(e: Example): boolean {
  return e.status === 'draft';
}
```

## Commands

`src/domain/command/{feature}/{name}.command.ts` mirrors backend records:

```ts
export interface CreateExample {
  id: string;
  name: string;
  value: number;
}

export function emptyCreateExample(): CreateExample {
  return { id: uuid(), name: '', value: 0 };
}
```

Commands are passed as the whole form value via `FormBuilderService.build(command, validators)`.

## Stores

One store per aggregate. All stores are `@Injectable({ providedIn: 'root' })`
and extend `ComponentStore<State>`:

```ts
@Injectable({ providedIn: 'root' })
export class ExampleStore extends ComponentStore<ExampleState> {
  readonly items$ = this.select(s => s.items);
  readonly saveAll = this.updater<Example[]>((state, items) => {
    const merged = mergeArrays(state.items, items);
    if (isEqual(state.items, merged)) return state;
    return { ...state, items: merged };
  });
  async snapshot(): Promise<void> { /* persist to IndexedDB */ }
  async restore(): Promise<void> { /* hydrate from IndexedDB */ }
}
```

- **`mergeArrays` + `isEqual` guard**: prevents re-emitting the same state.
- **`snapshot()`** is debounced via `defer()` (a `queueMicrotask` wrapper).
- **`reset()`** must exist and is called from `Bootstrap.resetAllStores()` on logout.

## API services

`src/domain/service/api/{feature}.api.ts` is the single place components
talk to the backend. Pattern:

```ts
@Injectable({ providedIn: 'root' })
export class ExampleApi {
  constructor(private api: ApiClient, private store: ExampleStore) {}

  all$(): Observable<Example[]> { return this.store.items$; }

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

## Pages

All pages extend `BasePage` (which extends `BaseComponent`). Use the new
Angular control flow (`@if`, `@for`) — **do not use `*ngIf`/`*ngFor`** in new
code.

```ts
@Component({
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (item of items; track item.id) { <div>{{ item.name }}</div> }
  `,
})
export class ExampleListPage extends BasePage implements OnInit {
  items: Example[] = [];

  constructor(private api: ExampleApi) { super(); }

  ngOnInit(): void {
    this.subscribe(this.api.all$(), items => this.items = items);
    defer(async () => { await this.api.fetchAll(); });
  }
}
```

The `defer()` trick separates the initial paint from the HTTP call so the
list always renders cached state first.

## Forms

`FormBuilderService.build(command, validators)` turns a command object into a
typed `FormGroup`. Validators are keyed by dot-notation paths:

```ts
this.form = this.formBuilder.build(
  emptyCreateExample(),
  {
    name: [Validators.required, Validators.maxLength(120)],
    value: [Validators.required, greaterThanZeroValidator()],
  }
);
```

On submit, `this.form.value` is itself a valid `CreateExample` you can pass to
the API service.

## Routing

Routes are lazy-loaded and guarded by role:

```ts
export const routes: Routes = [
  { path: 'auth', loadChildren: () => import('./modules/auth/auth.routes') },
  { path: 'admin', canActivate: [AdminGuard], loadChildren: () => import('./modules/admin/admin.routes') },
  { path: 'user', canActivate: [UserGuard], loadChildren: () => import('./modules/user/user.routes') },
];
```

The guards read from `AuthStore.syncHasRole(...)`, which is backed by
**synchronous** localStorage (so guards can decide before any async work).

## Storage: sync vs async

| Data              | Storage                 | Why                                |
|-------------------|-------------------------|------------------------------------|
| JWT access/refresh| `localStorage` (sync)   | Needed before HTTP interceptor    |
| Session user      | `localStorage` (sync)   | Needed by guards in `canActivate` |
| Aggregate cache   | IndexedDB via @ionic/storage (async) | Can be large; not on hot path |

`Localstorage` exposes both worlds: `set/get` (async) + `syncSet/syncGet` (localStorage-only).

## i18n

All user-facing strings go through Transloco. Spanish (es) is the default.
Never hardcode strings in templates.

```html
<ion-title>{{ 'example.list.title' | transloco }}</ion-title>
```

## Testing

- Jasmine + Karma for unit tests.
- Prefer testing services and pure functions; pages get smoke tests only.
- Mock `ApiClient` with Jasmine spies — never hit the real backend.
