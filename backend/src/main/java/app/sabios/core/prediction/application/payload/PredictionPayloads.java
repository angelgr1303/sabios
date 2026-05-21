package app.sabios.core.prediction.application.payload;

import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.payload.GroupThirdPayload;
import app.sabios.core.prediction.domain.payload.GroupWinnerPayload;
import app.sabios.core.prediction.domain.payload.MatchExactPayload;
import app.sabios.core.prediction.domain.payload.PredictionPayload;
import app.sabios.core.prediction.domain.payload.TopScorerPayload;
import app.sabios.core.prediction.domain.payload.TournamentWinnerPayload;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

/**
 * JSON serializer / deserializer for {@link PredictionPayload} variants.
 *
 * <p>Routes to the correct concrete record based on the prediction
 * {@link PredictionType}. PRO-only types are not yet wired here — the leader
 * adds them when those payload classes land.
 */
@Component
public class PredictionPayloads {

    private final ObjectMapper objectMapper;

    public PredictionPayloads(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public String serialize(PredictionPayload payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Could not serialize prediction payload", e);
        }
    }

    public PredictionPayload deserialize(String json, PredictionType type) {
        try {
            if (type.isMatchExact())        return objectMapper.readValue(json, MatchExactPayload.class);
            if (type.isGroupWinner())       return objectMapper.readValue(json, GroupWinnerPayload.class);
            if (type.isGroupThird())        return objectMapper.readValue(json, GroupThirdPayload.class);
            if (type.isTournamentWinner())  return objectMapper.readValue(json, TournamentWinnerPayload.class);
            if (type.isTopScorer())         return objectMapper.readValue(json, TopScorerPayload.class);
            throw new IllegalArgumentException(
                "No payload deserializer registered for prediction type: " + type.value()
            );
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException(
                "Could not deserialize payload for type " + type.value() + ": " + json, e
            );
        }
    }
}
