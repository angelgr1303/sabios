package app.sabios.core.user.domain.model;

import java.util.List;
import java.util.Optional;

public interface DeviceTokenRepository {

    DeviceToken save(DeviceToken deviceToken);

    Optional<DeviceToken> findByUserAndToken(String userId, String token);

    List<DeviceToken> findByUser(String userId);

    void deleteByUserAndToken(String userId, String token);

    void deleteByUser(String userId);

    void deleteByToken(String token);
}
