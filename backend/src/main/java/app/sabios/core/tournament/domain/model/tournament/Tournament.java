package app.sabios.core.tournament.domain.model.tournament;

import app.sabios.core.tournament.domain.command.tournament.AdvanceTournamentStage;
import app.sabios.core.tournament.domain.command.tournament.InitializeTournament;
import app.sabios.core.tournament.domain.event.tournament.TournamentInitialized;
import app.sabios.core.tournament.domain.event.tournament.TournamentStageAdvanced;
import app.sabios.shared.ddd.AggregateRoot;
import app.sabios.shared.ddd.DomainEventPublisher;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.LocalDate;

/**
 * Singleton aggregate representing the active competition (e.g. WC 2026).
 *
 * <p>Only one row is expected per app instance; the bootstrap listener relies
 * on {@code TournamentRepository.findCurrent()} returning empty before
 * initializing the aggregate.
 */
@Entity
@Table(name = "tournament")
@Access(AccessType.FIELD)
public class Tournament extends AggregateRoot {

    @Column(name = "external_id", nullable = false, unique = true)
    private Integer externalId;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Embedded
    private TournamentStage currentStage;

    protected Tournament() {
        // Hibernate requires a no-arg ctor.
    }

    public Tournament(InitializeTournament command) {
        super(command.id());
        this.externalId = command.externalId();
        this.name = command.name();
        this.startDate = command.startDate();
        this.endDate = command.endDate();
        this.currentStage = TournamentStage.pre();

        DomainEventPublisher.publish(new TournamentInitialized(command));
    }

    public void advanceStage(AdvanceTournamentStage command) {
        TournamentStage next = TournamentStage.of(command.stage());
        if (this.currentStage.equals(next)) {
            return;
        }
        this.currentStage = next;
        touch();

        DomainEventPublisher.publish(new TournamentStageAdvanced(command));
    }

    public void updateMetadata(String name, LocalDate startDate, LocalDate endDate) {
        boolean changed = false;
        if (name != null && !name.equals(this.name)) {
            this.name = name;
            changed = true;
        }
        if (startDate != null && !startDate.equals(this.startDate)) {
            this.startDate = startDate;
            changed = true;
        }
        if (endDate != null && !endDate.equals(this.endDate)) {
            this.endDate = endDate;
            changed = true;
        }
        if (changed) {
            touch();
        }
    }

    // --- Accessors -------------------------------------------------------------

    public Integer externalId()        { return externalId; }
    public String name()               { return name; }
    public LocalDate startDate()       { return startDate; }
    public LocalDate endDate()         { return endDate; }
    public TournamentStage currentStage() { return currentStage; }
}
