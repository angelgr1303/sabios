package app.sabios.core.user.domain.model;

public interface NotificationLogRepository {

    boolean exists(String userId, String kind, String keyId);

    NotificationLog save(NotificationLog log);
}
