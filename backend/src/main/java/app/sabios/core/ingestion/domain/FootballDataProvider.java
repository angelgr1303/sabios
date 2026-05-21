package app.sabios.core.ingestion.domain;

import app.sabios.core.ingestion.domain.dto.FootballDataMatch;
import app.sabios.core.ingestion.domain.dto.FootballDataScorer;
import app.sabios.core.ingestion.domain.dto.FootballDataTeam;
import app.sabios.core.ingestion.domain.dto.FootballDataTournament;

import java.util.List;

/**
 * Port for football data providers.
 *
 * <p>The default implementation is {@code FootballDataHttpClient}; tests may
 * provide a fake implementation that returns canned DTOs to exercise the sync
 * handlers without hitting the network.
 */
public interface FootballDataProvider {

    FootballDataTournament fetchTournament(String code);

    List<FootballDataTeam> fetchTeams(String code);

    List<FootballDataMatch> fetchMatches(String code);

    List<FootballDataScorer> fetchScorers(String code);
}
