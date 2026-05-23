package app.sabios.shared.ddd;

import org.springframework.context.ApplicationEvent;
import org.springframework.core.ResolvableType;
import org.springframework.core.ResolvableTypeProvider;

/**
 * Adapts a {@link DomainEvent} into a Spring {@link ApplicationEvent} so it can
 * be dispatched through Spring's listener mechanism and benefit from
 * {@code @TransactionalEventListener(phase = AFTER_COMMIT)}.
 *
 * Implements {@link ResolvableTypeProvider} so Spring's event multicaster can
 * see the generic parameter at runtime (otherwise type erasure makes every
 * SpringEvent<X> match every SpringEvent<Y> listener and ClassCastException at
 * cast-time).
 *
 * Listeners should accept {@code SpringEvent<MyDomainEvent>} as the argument.
 *
 * @param <T> the wrapped domain event type
 */
public class SpringEvent<T extends DomainEvent<?>> extends ApplicationEvent implements ResolvableTypeProvider {

    public SpringEvent(T source) {
        super(source);
    }

    @SuppressWarnings("unchecked")
    public T getDomainEvent() {
        return (T) getSource();
    }

    @Override
    public ResolvableType getResolvableType() {
        return ResolvableType.forClassWithGenerics(getClass(), ResolvableType.forInstance(getSource()));
    }
}
