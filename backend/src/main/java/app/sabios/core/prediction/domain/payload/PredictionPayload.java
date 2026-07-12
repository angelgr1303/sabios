package app.sabios.core.prediction.domain.payload;

/**
 * Sealed marker for the polymorphic prediction payload.
 *
 * <p>The {@code Prediction} aggregate stores payloads as a JSON {@code String}
 * column ({@code payload_json}). {@link app.sabios.core.prediction.application.payload.PredictionPayloads}
 * serializes / deserializes based on {@link app.sabios.core.prediction.domain.model.PredictionType}.
 */
public sealed interface PredictionPayload
    permits MatchExactPayload,
            GroupWinnerPayload,
            GroupThirdPayload,
            TournamentWinnerPayload,
            TopScorerPayload,
            FinalMatchupPayload,
            TopScorerTeamPayload,
            SemifinalistsPayload,
            FirstEliminatedPayload,
            TotalTournamentGoalsPayload,
            FinalScorePayload,
            ThirdPlacePayload,
            SilverBallPayload,
            MatchCardsPayload,
            MatchMvpPayload,
            MatchScorerPayload,
            MatchAssisterPayload,
            LeagueWinnerPayload,
            LeagueTeamSetPayload,
            LeagueTablePayload,
            MatchExtraTimeWinnerPayload,
            MatchPenaltyWinnerPayload {
}
