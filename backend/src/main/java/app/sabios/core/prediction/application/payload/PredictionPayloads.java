package app.sabios.core.prediction.application.payload;

import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.payload.FinalMatchupPayload;
import app.sabios.core.prediction.domain.payload.FinalScorePayload;
import app.sabios.core.prediction.domain.payload.GroupThirdPayload;
import app.sabios.core.prediction.domain.payload.GroupWinnerPayload;
import app.sabios.core.prediction.domain.payload.LeagueTablePayload;
import app.sabios.core.prediction.domain.payload.LeagueTeamSetPayload;
import app.sabios.core.prediction.domain.payload.LeagueWinnerPayload;
import app.sabios.core.prediction.domain.payload.MatchCardsPayload;
import app.sabios.core.prediction.domain.payload.MatchAssisterPayload;
import app.sabios.core.prediction.domain.payload.MatchExactPayload;
import app.sabios.core.prediction.domain.payload.MatchExtraTimeWinnerPayload;
import app.sabios.core.prediction.domain.payload.MatchMvpPayload;
import app.sabios.core.prediction.domain.payload.MatchPenaltyWinnerPayload;
import app.sabios.core.prediction.domain.payload.MatchScorerPayload;
import app.sabios.core.prediction.domain.payload.PredictionPayload;
import app.sabios.core.prediction.domain.payload.SemifinalistsPayload;
import app.sabios.core.prediction.domain.payload.SilverBallPayload;
import app.sabios.core.prediction.domain.payload.ThirdPlacePayload;
import app.sabios.core.prediction.domain.payload.TopScorerPayload;
import app.sabios.core.prediction.domain.payload.TopScorerTeamPayload;
import app.sabios.core.prediction.domain.payload.TournamentWinnerPayload;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

/**
 * JSON serializer / deserializer for {@link PredictionPayload} variants.
 *
 * <p>Routes to the correct concrete record based on the prediction
 * {@link PredictionType}.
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
            if (type.isMatchExact())              return objectMapper.readValue(json, MatchExactPayload.class);
            if (type.isGroupWinner())             return objectMapper.readValue(json, GroupWinnerPayload.class);
            if (type.isGroupThird())              return objectMapper.readValue(json, GroupThirdPayload.class);
            if (type.isTournamentWinner())        return objectMapper.readValue(json, TournamentWinnerPayload.class);
            if (type.isTopScorer())               return objectMapper.readValue(json, TopScorerPayload.class);
            if (type.isFinalMatchup())            return objectMapper.readValue(json, FinalMatchupPayload.class);
            if (type.isTopScorerTeam())           return objectMapper.readValue(json, TopScorerTeamPayload.class);
            if (type.isSemifinalists())           return objectMapper.readValue(json, SemifinalistsPayload.class);
            if (type.isFinalScore())              return objectMapper.readValue(json, FinalScorePayload.class);
            // best_young_player reuses the same { playerId } shape as top_scorer.
            if (type.isBestYoungPlayer())         return objectMapper.readValue(json, TopScorerPayload.class);
            // mvp / golden_glove / top_assister / silver_ball — all { playerId }.
            if (type.isMvp())                     return objectMapper.readValue(json, TopScorerPayload.class);
            if (type.isGoldenGlove())             return objectMapper.readValue(json, TopScorerPayload.class);
            if (type.isTopAssister())             return objectMapper.readValue(json, TopScorerPayload.class);
            if (type.isSilverBall())              return objectMapper.readValue(json, SilverBallPayload.class);
            // New PLATINUM types.
            if (type.isThirdPlace())              return objectMapper.readValue(json, ThirdPlacePayload.class);
            if (type.isMatchCards())              return objectMapper.readValue(json, MatchCardsPayload.class);
            if (type.isMatchMvp())                return objectMapper.readValue(json, MatchMvpPayload.class);
            if (type.isMatchScorer())             return objectMapper.readValue(json, MatchScorerPayload.class);
            if (type.isMatchAssister())           return objectMapper.readValue(json, MatchAssisterPayload.class);
            // Club competition (LaLiga / Champions) season globals.
            // Single final-table position — all { teamId }.
            if (type.isLeagueWinner())            return objectMapper.readValue(json, LeagueWinnerPayload.class);
            if (type.isLeagueRunnerUp())          return objectMapper.readValue(json, LeagueWinnerPayload.class);
            if (type.isLeagueThird())             return objectMapper.readValue(json, LeagueWinnerPayload.class);
            // Order-independent team sets — { teamIds }.
            if (type.isLeagueEuropa())            return objectMapper.readValue(json, LeagueTeamSetPayload.class);
            if (type.isLeagueConference())        return objectMapper.readValue(json, LeagueTeamSetPayload.class);
            if (type.isLeagueRelegation())        return objectMapper.readValue(json, LeagueTeamSetPayload.class);
            // Ordered full standings — { teamIds } (position significant).
            if (type.isLeagueTable())             return objectMapper.readValue(json, LeagueTablePayload.class);
            // Season player props.
            // coach_sacked — the team whose manager is fired first: { teamId }.
            if (type.isCoachSacked())             return objectMapper.readValue(json, LeagueWinnerPayload.class);
            // month_mvp — player of the month: { playerId } (one prediction per month, by targetId).
            if (type.isMonthMvp())                return objectMapper.readValue(json, TopScorerPayload.class);
            if (type.isMatchExtraTimeWinner())    return objectMapper.readValue(json, MatchExtraTimeWinnerPayload.class);
            if (type.isMatchPenaltyWinner())      return objectMapper.readValue(json, MatchPenaltyWinnerPayload.class);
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
