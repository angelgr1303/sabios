package app.sabios.core.tournament.application.query;

import app.sabios.core.tournament.domain.model.tournament.Tournament;

import java.time.LocalDate;

/**
 * Read model for {@code Tournament}.
 *
 * <p>Public fields, projected via HQL or constructed from the aggregate when
 * a singleton lookup is cheaper than a query.
 */
public class TournamentView {

    public String id;
    public Integer externalId;
    public String name;
    public LocalDate startDate;
    public LocalDate endDate;
    public String currentStage;

    public TournamentView() {
        // For frameworks needing a no-arg ctor.
    }

    public TournamentView(String id,
                          Integer externalId,
                          String name,
                          LocalDate startDate,
                          LocalDate endDate,
                          String currentStage) {
        this.id = id;
        this.externalId = externalId;
        this.name = name;
        this.startDate = startDate;
        this.endDate = endDate;
        this.currentStage = currentStage;
    }

    public TournamentView(Tournament tournament) {
        this.id = tournament.id();
        this.externalId = tournament.externalId();
        this.name = tournament.name();
        this.startDate = tournament.startDate();
        this.endDate = tournament.endDate();
        this.currentStage = tournament.currentStage().value();
    }
}
