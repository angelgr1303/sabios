package app.sabios.shared.ddd;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
import org.springframework.core.ResolvableType;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

/**
 * In-memory synchronous command bus.
 *
 * Resolves handlers by the generic type of the command they handle.
 * Each {@link CommandHandler} bean is auto-registered at startup.
 */
@Component
public class SyncBus {

    private final Map<Class<? extends Command>, CommandHandler<? extends Command>> handlers = new HashMap<>();

    @Autowired
    public SyncBus(ApplicationContext context) {
        String[] handlerBeanNames = context.getBeanNamesForType(CommandHandler.class);
        for (String beanName : handlerBeanNames) {
            CommandHandler<? extends Command> handler = (CommandHandler<? extends Command>) context.getBean(beanName);
            Class<? extends Command> commandType = resolveCommandType(handler);
            if (commandType != null) {
                handlers.put(commandType, handler);
            }
        }
    }

    @SuppressWarnings({ "unchecked", "rawtypes" })
    public Object handle(Command command) {
        CommandHandler handler = handlers.get(command.getClass());
        if (handler == null) {
            throw new IllegalStateException("No handler registered for command " + command.getClass().getName());
        }
        return handler.handle(command);
    }

    @SuppressWarnings("unchecked")
    private Class<? extends Command> resolveCommandType(CommandHandler<?> handler) {
        ResolvableType type = ResolvableType.forClass(CommandHandler.class, handler.getClass()).getGeneric(0);
        Class<?> resolved = type.resolve();
        if (resolved != null && Command.class.isAssignableFrom(resolved)) {
            return (Class<? extends Command>) resolved;
        }
        return null;
    }
}
