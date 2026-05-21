package app.sabios.shared.ddd;

import org.springframework.context.ApplicationEvent;

/**
 * Adapts a {@link DomainEvent} into a Spring {@link ApplicationEvent} so it can
 * be dispatched through Spring's listener mechanism and benefit from
 * {@code @TransactionalEventListener(phase = AFTER_COMMIT)}.
 *
 * Listeners should accept {@code SpringEvent<MyDomainEvent>} as the argument.
 *
 * @param <T> the wrapped domain event type
 */
public class SpringEvent<T extends DomainEvent<?>> extends ApplicationEvent {

    public SpringEvent(T source) {
        super(source);
    }

    @SuppressWarnings("unchecked")
    public T getDomainEvent() {
        return (T) getSource();
    }
}
