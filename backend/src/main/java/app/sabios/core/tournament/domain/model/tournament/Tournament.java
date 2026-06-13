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
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.LocalDate;

/**
 * A competition the app tracks (e.g. WC 2026, LaLiga). Multiple Tournament
 * rows can coexist — {@code competitionCode} identifies the upstream
 * football-data competition. The default app config focuses on the World
 * Cup; other competitions (e.g. {@code PD}) are enabled via the
 * {@code app.football.competition-codes} CSV.
 */
@Entity
@Table(
    name = "tournament",
    indexes = @Index(name = "ix_tournament_code", columnList = "competition_code")
)
@Access(AccessType.FIELD)
public class Tournament extends AggregateRoot {

    @Column(name = "external_id", nullable = false)
    private Integer externalId;

    /** Stable upstream code (e.g. WC, PD, PL, BL1). Nullable for back-compat
     *  with rows created before multi-competition support; new rows always set it. */
    @Column(name = "competition_code", length = 16)
    private String competitionCode;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Embedded
    private TournamentStage currentStage;

    /**
     * Structural shape of this competition (group+KO vs round-robin league).
     * Derived from {@code competitionCode} at init so existing rows keep the
     * legacy {@code wc_groups_ko} behaviour. Drives prediction-type gating and
     * the per-match vs per-matchday lock strategy.
     */
    @Embedded
    private CompetitionFormat format;

    protected Tournament() {
        // Hibernate requires a no-arg ctor.
    }

    public Tournament(InitializeTournament command) {
        super(command.id());
        this.externalId = command.externalId();
        this.competitionCode = command.competitionCode();
        this.name = command.name();
        this.startDate = command.startDate();
        this.endDate = command.endDate();
        this.currentStage = TournamentStage.pre();
        this.format = CompetitionFormat.forCompetitionCode(command.competitionCode());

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

    public Integer externalId()         { return externalId; }
    public String competitionCode()     { return competitionCode; }
    public String name()                { return name; }
    public LocalDate startDate()        { return startDate; }
    public LocalDate endDate()          { return endDate; }
    public TournamentStage currentStage() { return currentStage; }

    /**
     * The competition format. Derived authoritatively from {@code competitionCode}
     * (the single source of truth) rather than the stored column, so a row whose
     * {@code format} was set to the hbm2ddl column-default ('wc_groups_ko') before
     * this field existed — e.g. a pre-existing PD/CL tournament — still reports the
     * correct format. The stored column is a denormalised cache, never trusted on read.
     */
    public CompetitionFormat format() {
        return CompetitionFormat.forCompetitionCode(competitionCode);
    }
}
