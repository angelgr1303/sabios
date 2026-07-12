package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.league.application.MembershipGuard;
import app.sabios.core.prediction.application.LeagueCompetition;
import app.sabios.core.prediction.application.LeagueReopenState;
import app.sabios.core.prediction.application.MonthStartGate;
import app.sabios.core.prediction.application.PredictionStartGate;
import app.sabios.core.prediction.application.query.LeaderboardEntry;
import app.sabios.core.prediction.application.query.MatchPredictionView;
import app.sabios.core.prediction.application.query.PredictionView;
import app.sabios.core.prediction.domain.command.DeletePrediction;
import app.sabios.core.prediction.domain.command.MarkJokerOnPrediction;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.leaderboard.LeaderboardSnapshot;
import app.sabios.core.prediction.domain.model.leaderboard.LeaderboardSnapshotRepository;
import app.sabios.core.prediction.infrastructure.domain.model.PredictionHibernateRepository;
import app.sabios.core.powerup.domain.model.PowerUpUsage;
import app.sabios.core.powerup.domain.model.PowerUpUsageRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.user.application.EmailVerificationGuard;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.core.wallet.application.LeagueCoinsState;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * User-facing predictions controller.
 *
 * <ul>
 *   <li>{@code GET /{leagueId}} → list my predictions in the league.</li>
 *   <li>{@code POST /place} → upsert one prediction (handler decides
 *       create-vs-update by the unique slot).</li>
 *   <li>{@code POST /joker/{leagueId}/{predictionId}} → flag joker (PRO).</li>
 *   <li>{@code GET /leaderboard/{leagueId}} → enriched leaderboard with
 *       positions.</li>
 * </ul>
 */
@RestController
@RequestMapping("/api/v1/user/predictions")
public class UserPredictionsController {

    private final CommandBus bus;
    private final PredictionRepository repository;
    private final PredictionHibernateRepository predictionsImpl;
    private final MatchRepository matches;
    private final Session session;
    private final EmailVerificationGuard emailVerification;
    private final MembershipGuard membershipGuard;
    private final LeaderboardSnapshotRepository snapshotRepository;
    private final UserRepository userRepository;
    private final LeagueReopenState reopenState;
    private final PredictionStartGate startGate;
    private final MonthStartGate monthStartGate;
    private final LeagueCompetition leagueCompetition;
    private final PowerUpUsageRepository powerUps;
    private final LeagueCoinsState leagueCoins;
    private final app.sabios.core.prediction.application.query.TramoLeaderboardQuery tramoLeaderboard;
    private final app.sabios.core.prediction.application.query.MatchdayLeaderboardQuery matchdayLeaderboard;
    private final app.sabios.core.prediction.application.scoring.MatchdayCompletion matchdayCompletion;

    public UserPredictionsController(
        CommandBus bus,
        PredictionRepository repository,
        PredictionHibernateRepository predictionsImpl,
        MatchRepository matches,
        Session session,
        EmailVerificationGuard emailVerification,
        MembershipGuard membershipGuard,
        LeaderboardSnapshotRepository snapshotRepository,
        UserRepository userRepository,
        LeagueReopenState reopenState,
        PredictionStartGate startGate,
        MonthStartGate monthStartGate,
        LeagueCompetition leagueCompetition,
        PowerUpUsageRepository powerUps,
        LeagueCoinsState leagueCoins,
        app.sabios.core.prediction.application.query.TramoLeaderboardQuery tramoLeaderboard,
        app.sabios.core.prediction.application.query.MatchdayLeaderboardQuery matchdayLeaderboard,
        app.sabios.core.prediction.application.scoring.MatchdayCompletion matchdayCompletion
    ) {
        this.bus = bus;
        this.repository = repository;
        this.predictionsImpl = predictionsImpl;
        this.matches = matches;
        this.session = session;
        this.emailVerification = emailVerification;
        this.membershipGuard = membershipGuard;
        this.snapshotRepository = snapshotRepository;
        this.userRepository = userRepository;
        this.reopenState = reopenState;
        this.startGate = startGate;
        this.monthStartGate = monthStartGate;
        this.leagueCompetition = leagueCompetition;
        this.powerUps = powerUps;
        this.leagueCoins = leagueCoins;
        this.tramoLeaderboard = tramoLeaderboard;
        this.matchdayLeaderboard = matchdayLeaderboard;
        this.matchdayCompletion = matchdayCompletion;
    }

    @GetMapping("/{leagueId}")
    public List<PredictionView> myPredictions(@PathVariable String leagueId, HttpServletRequest request) {
        SessionUser me = session.me(request);
        membershipGuard.requireActiveMember(leagueId, me.id());
        String competitionCode = leagueCompetition.competitionCode(leagueId);
        return repository.findByUserAndLeague(me.id(), leagueId).stream()
            .map(p -> {
                // month_mvp locks per-month at the kickoff of that month's first
                // match, NOT via the sticky lockedAt the other types rely on — so
                // override isLocked from MonthStartGate. Every other type keeps its
                // own lockedAt-derived flag.
                if ("month_mvp".equals(p.type().value())) {
                    return new PredictionView(p, monthStartGate.monthLocked(competitionCode, p.targetId()));
                }
                return new PredictionView(p);
            })
            .toList();
    }

    @PostMapping("/place")
    public java.util.Map<String, Object> place(@Valid @RequestBody PlacePredictionRequest request, HttpServletRequest http) {
        SessionUser me = session.me(http);
        emailVerification.requireVerified(me.id());
        membershipGuard.requireActiveMember(request.leagueId(), me.id());
        Object result = bus.handle(request.toCommand(me.id()));
        return java.util.Map.of("success", true, "id", result == null ? request.id() : result.toString());
    }

    /**
     * Delete the caller's prediction in the {@code (type, targetId)} slot for a
     * league. Used to reconcile the conditional knockout-draw add-ons (prórroga /
     * penaltis) when the predicted score is no longer a draw or the choice changes.
     */
    @DeleteMapping("/{leagueId}/{type}/{targetId}")
    public java.util.Map<String, Object> delete(
        @PathVariable String leagueId,
        @PathVariable String type,
        @PathVariable String targetId,
        HttpServletRequest http
    ) {
        SessionUser me = session.me(http);
        membershipGuard.requireActiveMember(leagueId, me.id());
        bus.handle(new DeletePrediction(me.id(), leagueId, type, targetId));
        return java.util.Map.of("success", true);
    }

    @PostMapping("/joker/{leagueId}/{predictionId}")
    public java.util.Map<String, Object> joker(
        @PathVariable String leagueId,
        @PathVariable String predictionId,
        HttpServletRequest http
    ) {
        SessionUser me = session.me(http);
        membershipGuard.requireActiveMember(leagueId, me.id());
        bus.handle(new MarkJokerOnPrediction(predictionId, me.id(), leagueId));
        return java.util.Map.of("success", true);
    }

    /**
     * All match_exact predictions in {@code leagueId} for the given {@code matchId}.
     * Before kickoff the response only includes the caller's own pick (to avoid
     * spoiling others). After kickoff the full list is returned.
     */
    @GetMapping("/league/{leagueId}/match/{matchId}")
    public java.util.Map<String, Object> matchPredictions(
        @PathVariable String leagueId,
        @PathVariable String matchId,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        membershipGuard.requireActiveMember(leagueId, me.id());
        Match match = matches.find(matchId);
        // Two distinct gates:
        //  - locked  : free editing closed (jornada start for PD/CL, kickoff for WC).
        //  - revealed: the match itself has kicked off → actual picks become visible.
        // Between them is the fantasy "quién pronosticó" window: in coin leagues we
        // expose WHO predicted (names) so rivals can blind-sabotage, but NOT the
        // picks themselves until the match starts.
        boolean locked = matchLocked(leagueId, match);
        boolean revealed = matchKickedOff(match);
        boolean coinsOn = leagueCoins.coinsEnabled(leagueId);

        List<MatchPredictionView> all = repository.findMatchExactByLeagueAndMatch(leagueId, matchId);
        // Roster: everyone once revealed; in coin leagues the full predictor list
        // pre-match (names only); otherwise just the caller's own pick.
        List<MatchPredictionView> roster = (revealed || coinsOn)
            ? all
            : all.stream().filter(p -> me.id().equals(p.userId())).toList();

        // Attribution / shield only on reveal (don't leak who sabotaged/shielded
        // during the live window). Shield on the caller's OWN pick is shown early
        // so they can see their protection is active.
        List<String> ids = roster.stream().map(MatchPredictionView::predictionId).toList();
        Map<String, String> sabotagedBy = revealed ? sabotageAttribution(ids) : Map.of();
        Set<String> shielded = shieldedPredictionIds(ids);
        // Picks the CURRENT user has already sabotaged. Exposed pre-reveal too, but
        // ONLY to the actor (their own sabotages) — so they don't change a pick
        // twice, while the victim still gets the surprise at reveal.
        Set<String> sabotagedByMe = sabotagedByActor(ids, me.id());
        // Rival picks the CURRENT user has paid to spy. Revealed pre-reveal but
        // ONLY to this actor — the rest of the league still waits for kickoff.
        Set<String> spiedByMe = revealed ? Set.of() : spiedByActor(ids, me.id());

        List<Map<String, Object>> predictions = new ArrayList<>(roster.size());
        for (MatchPredictionView v : roster) {
            boolean own = me.id().equals(v.userId());
            boolean spied = spiedByMe.contains(v.predictionId());
            boolean showScore = revealed || own || spied;   // own pick + spied rival picks visible to you
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("predictionId", v.predictionId());
            row.put("userId", v.userId());
            row.put("displayName", v.displayName());
            row.put("predicted", true);
            row.put("homeGoals", showScore ? v.homeGoals() : null);
            row.put("awayGoals", showScore ? v.awayGoals() : null);
            row.put("pointsAwarded", revealed ? v.pointsAwarded() : null);
            row.put("isLocked", v.isLocked());
            row.put("isJoker", showScore && v.isJoker());
            // Sabotage stays hidden until the match reveals (kept the surprise).
            row.put("sabotagedByDisplayName", sabotagedBy.get(v.predictionId()));
            // Shields are visible to everyone (a deterrent) — they only reveal that a
            // pick is protected, never the pick itself. Lets rivals avoid wasting a
            // sabotage on a shielded pick.
            row.put("shielded", shielded.contains(v.predictionId()));
            row.put("sabotagedByMe", sabotagedByMe.contains(v.predictionId()));
            // True when the score shown for a rival pick comes from a spy the
            // viewer bought (lets the UI badge it "espiado"). Never set for own
            // picks or once the match has revealed for everyone.
            row.put("spiedByMe", spied && !own);
            predictions.add(row);
        }

        return java.util.Map.of(
            "locked", locked,
            "revealed", revealed,
            "predictions", predictions
        );
    }

    /** True once the match's own kickoff has passed (actual-pick reveal gate). */
    private boolean matchKickedOff(Match match) {
        return match.kickoffAt() != null
            && !match.kickoffAt().isAfter(java.time.LocalDateTime.now());
    }

    /**
     * Maps {@code predictionId -> actor displayName} for every applied sabotage
     * over the given predictions. Drives the "Cambiado por {name}" reveal chip.
     */
    private Map<String, String> sabotageAttribution(List<String> predictionIds) {
        List<PowerUpUsage> sabotages = powerUps.findAppliedSabotagesForPredictions(predictionIds);
        Map<String, String> nameCache = new HashMap<>();
        Map<String, String> out = new HashMap<>();
        for (PowerUpUsage s : sabotages) {
            String name = nameCache.computeIfAbsent(s.actorUserId(),
                uid -> userRepository.findBy(uid).map(User::displayName).orElse("Jugador"));
            out.put(s.targetPredictionId(), name);
        }
        return out;
    }

    /** Prediction ids that {@code actorUserId} has already sabotaged (so the UI can
     *  stop them changing the same pick twice). Per-viewer: never exposes another
     *  player's sabotage, preserving the victim's reveal surprise. */
    private Set<String> sabotagedByActor(List<String> predictionIds, String actorUserId) {
        Set<String> out = new java.util.HashSet<>();
        for (PowerUpUsage s : powerUps.findAppliedSabotagesForPredictions(predictionIds)) {
            if (actorUserId.equals(s.actorUserId())) {
                out.add(s.targetPredictionId());
            }
        }
        return out;
    }

    /** Prediction ids the {@code actorUserId} has paid a {@code spy} on (applied).
     *  Per-viewer: only the buyer of the spy gets the early reveal, so the victim
     *  keeps their surprise against everyone else. */
    private Set<String> spiedByActor(List<String> predictionIds, String actorUserId) {
        Set<String> out = new java.util.HashSet<>();
        for (PowerUpUsage s : powerUps.findAppliedSpiesByActor(actorUserId, predictionIds)) {
            out.add(s.targetPredictionId());
        }
        return out;
    }

    /** Set of prediction ids that hold an active shield. */
    private Set<String> shieldedPredictionIds(List<String> predictionIds) {
        Set<String> out = new java.util.HashSet<>();
        for (PowerUpUsage s : powerUps.findActiveShieldsForPredictions(predictionIds)) {
            out.add(s.targetPredictionId());
        }
        return out;
    }

    /**
     * League-scoped reveal of the PLATINUM per-match predictions
     * ({@code match_cards}, {@code match_mvp}, {@code match_scorer}) for
     * {@code matchId}. Mirrors {@link #matchPredictions}: before kickoff only the
     * caller's own picks are returned; once the match kicks off every member's
     * picks are revealed so the league can compare. These types only exist in
     * PLATINUM leagues, so non-platinum leagues naturally yield an empty list.
     *
     * <p>Each row carries its {@code type} so the client can group the flat list
     * back into cards / MVP / goalscorer sections.</p>
     */
    @GetMapping("/league/{leagueId}/match/{matchId}/platinum")
    public java.util.Map<String, Object> matchPlatinumPredictions(
        @PathVariable String leagueId,
        @PathVariable String matchId,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        membershipGuard.requireActiveMember(leagueId, me.id());
        Match match = matches.find(matchId);
        boolean locked = matchLocked(leagueId, match);

        List<app.sabios.core.prediction.domain.model.Prediction> all =
            repository.findMatchLevelPlatinumByLeagueAndMatch(leagueId, matchId);
        // Pre-lock the viewer normally only sees their own picks, plus any rival
        // pick they paid a spy on. Once locked, everything reveals for everyone.
        Set<String> spiedByMe = locked
            ? Set.of()
            : spiedByActor(
                all.stream().map(app.sabios.core.prediction.domain.model.Prediction::id).toList(),
                me.id());
        List<app.sabios.core.prediction.domain.model.Prediction> visible = locked
            ? all
            : all.stream()
                 .filter(p -> me.id().equals(p.userId()) || spiedByMe.contains(p.id()))
                 .toList();

        // Power-up reveal enrichment over the visible PLATINUM per-match picks.
        List<String> ids = visible.stream()
            .map(app.sabios.core.prediction.domain.model.Prediction::id).toList();
        Map<String, String> sabotagedBy = locked ? sabotageAttribution(ids) : Map.of();
        Set<String> shielded = locked ? shieldedPredictionIds(ids) : Set.of();

        // Resolve display names once per distinct user (no N+1).
        Map<String, String> nameCache = new HashMap<>();
        List<Map<String, Object>> predictions = new ArrayList<>(visible.size());
        for (app.sabios.core.prediction.domain.model.Prediction p : visible) {
            String displayName = nameCache.computeIfAbsent(p.userId(),
                uid -> userRepository.findBy(uid).map(User::displayName).orElse("Jugador"));
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("predictionId", p.id());
            row.put("userId", p.userId());
            row.put("displayName", displayName);
            row.put("type", p.type().value());
            row.put("payloadJson", p.payloadJson());
            row.put("isJoker", p.isJoker());
            row.put("pointsAwarded", p.pointsAwarded());
            row.put("sabotagedByDisplayName", sabotagedBy.get(p.id()));
            row.put("shielded", shielded.contains(p.id()));
            row.put("spiedByMe", !locked && !me.id().equals(p.userId()) && spiedByMe.contains(p.id()));
            row.put("scoredAt", p.scoredAt());
            predictions.add(row);
        }

        // The CURRENT user's own APPLIED power-up usages on their own picks for this
        // match (double_or_nothing / shield / repick / paid_place). Hydrates the
        // client so it can hide the "buy" button and not attempt an already-spent
        // re-buy. Scoped to the caller (actor == me) and their own predictions only.
        List<String> myPredictionIds = all.stream()
            .filter(p -> me.id().equals(p.userId()))
            .map(app.sabios.core.prediction.domain.model.Prediction::id)
            .toList();
        List<Map<String, Object>> ownPowerUps = new ArrayList<>();
        for (PowerUpUsage u : powerUps.findAppliedByActorForPredictions(me.id(), myPredictionIds)) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("predictionId", u.targetPredictionId());
            row.put("type", u.type().value());
            ownPowerUps.add(row);
        }

        return java.util.Map.of(
            "locked", locked,
            "predictions", predictions,
            "ownPowerUps", ownPowerUps
        );
    }

    /**
     * All league members' picks for a tournament-wide prediction {@code type}
     * (globals like {@code tournament_winner}, or a per-group slot when
     * {@code group} is supplied for {@code group_winner} / {@code group_third}).
     *
     * <p>Mirrors the per-match reveal: before the tournament starts the response
     * only contains the caller's own pick; once the opening match kicks off
     * ({@code locked === true}) every member's pick is returned so the league can
     * compare bets.</p>
     */
    @GetMapping("/league/{leagueId}/tournament/{type}")
    public java.util.Map<String, Object> tournamentPredictions(
        @PathVariable String leagueId,
        @PathVariable String type,
        @RequestParam(name = "group", required = false) String group,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        membershipGuard.requireActiveMember(leagueId, me.id());
        boolean hasGroup = group != null && !group.isBlank();
        // Per-group bets reveal once that group's first fixture starts; global
        // bets reveal once the tournament's opening match starts. BUT if this
        // league's owner has reopened the scope, it is unlocked again — which
        // re-hides others' picks below (visible = locked ? all : onlyMine), the
        // intended product behavior while editing is reopened.
        boolean locked = hasGroup
            ? groupLockedForLeague(leagueId, group)
            : globalLockedForLeague(leagueId);

        List<app.sabios.core.prediction.domain.model.Prediction> all = repository.findByLeagueAndType(leagueId, type);
        if (hasGroup) {
            final String g = group;
            all = all.stream().filter(p -> g.equals(p.targetId())).toList();
        }
        List<app.sabios.core.prediction.domain.model.Prediction> visible = locked
            ? all
            : all.stream().filter(p -> me.id().equals(p.userId())).toList();

        // Resolve display names once per distinct user (no N+1).
        Map<String, String> nameCache = new HashMap<>();
        List<Map<String, Object>> predictions = new ArrayList<>(visible.size());
        for (app.sabios.core.prediction.domain.model.Prediction p : visible) {
            String displayName = nameCache.computeIfAbsent(p.userId(),
                uid -> userRepository.findBy(uid).map(User::displayName).orElse("Jugador"));
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("userId", p.userId());
            row.put("displayName", displayName);
            row.put("payloadJson", p.payloadJson());
            row.put("isJoker", p.isJoker());
            row.put("pointsAwarded", p.pointsAwarded());
            row.put("scoredAt", p.scoredAt());
            predictions.add(row);
        }

        return java.util.Map.of(
            "locked", locked,
            "predictions", predictions
        );
    }

    /**
     * All league members' {@code month_mvp} picks for a single month
     * ({@code monthKey} = "YYYY-MM").
     *
     * <p>Mirrors the per-match reveal: a month locks == reveals at the kickoff of
     * that month's FIRST (earliest) match in the league's competition. Before
     * then the response only contains the caller's own pick; once locked every
     * member's pick is returned so the league can compare. {@code locked} and
     * {@code revealed} are the same boolean for {@code month_mvp}.</p>
     */
    @GetMapping("/league/{leagueId}/season/month_mvp/{monthKey}")
    public java.util.Map<String, Object> monthMvpPredictions(
        @PathVariable String leagueId,
        @PathVariable String monthKey,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        membershipGuard.requireActiveMember(leagueId, me.id());
        String competitionCode = leagueCompetition.competitionCode(leagueId);
        // For month_mvp lock == reveal: both flip at the month's first-match kickoff.
        boolean locked = monthStartGate.monthLocked(competitionCode, monthKey);
        boolean revealed = locked;

        List<app.sabios.core.prediction.domain.model.Prediction> all =
            repository.findByLeagueAndType(leagueId, "month_mvp").stream()
                .filter(p -> monthKey.equals(p.targetId()))
                .toList();
        List<app.sabios.core.prediction.domain.model.Prediction> visible = revealed
            ? all
            : all.stream().filter(p -> me.id().equals(p.userId())).toList();

        // Resolve display names + avatars once per distinct user (no N+1).
        Map<String, String> nameCache = new HashMap<>();
        Map<String, String> avatarCache = new HashMap<>();
        List<Map<String, Object>> predictions = new ArrayList<>(visible.size());
        for (app.sabios.core.prediction.domain.model.Prediction p : visible) {
            String displayName = nameCache.computeIfAbsent(p.userId(),
                uid -> userRepository.findBy(uid).map(User::displayName).orElse("Jugador"));
            String avatarUrl = avatarCache.computeIfAbsent(p.userId(),
                uid -> userRepository.findBy(uid).map(User::avatarUrl).orElse(null));
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("userId", p.userId());
            row.put("displayName", displayName);
            row.put("avatarUrl", avatarUrl);
            row.put("payloadJson", p.payloadJson());
            row.put("isJoker", p.isJoker());
            row.put("pointsAwarded", p.pointsAwarded());
            predictions.add(row);
        }

        return java.util.Map.of(
            "locked", locked,
            "revealed", revealed,
            "predictions", predictions
        );
    }

    /**
     * Decides whether a per-match prediction is revealed (locked) for a league.
     *
     * <ul>
     *   <li><b>World Cup (and any non-per-matchday format):</b> unchanged — a
     *       match is locked once its own kickoff time has passed.</li>
     *   <li><b>Club competitions (PD/CL):</b> fantasy-style — the match is locked
     *       once its whole jornada has started, i.e. the first fixture of
     *       {@code (competitionCode, matchday)} has kicked off, via
     *       {@code startGate.matchdayStarted(code, matchday)}.</li>
     * </ul>
     *
     * <p>The competition is resolved through the {@link LeagueCompetition} port,
     * which fails safe to WC, so a league with no/unknown competition keeps the
     * legacy kickoff-passed rule.</p>
     */
    private boolean matchLocked(String leagueId, Match match) {
        if (leagueCompetition.locksPerMatchday(leagueId)) {
            return startGate.matchdayStarted(leagueCompetition.competitionCode(leagueId), match.matchday(), match.seasonId());
        }
        return match.kickoffAt() != null && !match.kickoffAt().isAfter(java.time.LocalDateTime.now());
    }

    /**
     * Globals are locked for a league when the tournament has started AND the
     * owner has NOT explicitly reopened the globals scope. Default closed: with
     * the flag false this is exactly {@code startGate.tournamentStarted()}.
     */
    private boolean globalLockedForLeague(String leagueId) {
        return startGate.tournamentStarted() && !reopenState.globalsReopened(leagueId);
    }

    /**
     * A group is locked for a league when that group has started AND the owner
     * has NOT explicitly reopened the groups scope. Default closed: with the
     * flag false this is exactly {@code startGate.groupStarted(group)}.
     */
    private boolean groupLockedForLeague(String leagueId, String group) {
        return startGate.groupStarted(group) && !reopenState.groupsReopened(leagueId);
    }

    /**
     * Paginated leaderboard.
     *
     * <p>Returns {@code {rows, total, page, size}}. Defaults to
     * {@code page=0,size=50} so existing clients that don't send the params
     * still get the same first-page slice they used to receive.</p>
     *
     * <p>Rows are projected with displayName in a single JPQL query (no N+1)
     * and ranked here so ties share the same position number.</p>
     */
    @GetMapping("/leaderboard/{leagueId}")
    public java.util.Map<String, Object> leaderboard(
        @PathVariable String leagueId,
        @RequestParam(name = "page", required = false, defaultValue = "0") int page,
        @RequestParam(name = "size", required = false, defaultValue = "50") int size,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        membershipGuard.requireActiveMember(leagueId, me.id());
        int safeSize = Math.min(Math.max(1, size), 200);
        int safePage = Math.max(0, page);

        long total = predictionsImpl.leaderboardCount(leagueId);
        List<LeaderboardEntry> rows = predictionsImpl.leaderboardPage(leagueId, safePage, safeSize);

        // Assign positions: rows are sorted by points desc by the HQL.
        // For pages > 0 we offset the rank by the page start so the FE never
        // displays "1, 2, 3" on page 2.
        List<LeaderboardEntry> enriched = new ArrayList<>(rows.size());
        int position = safePage * safeSize;
        Long previousPoints = null;
        int rank = position;
        for (LeaderboardEntry row : rows) {
            position++;
            long rowPoints = row.points == null ? 0L : row.points;
            if (previousPoints == null || rowPoints != previousPoints) {
                rank = position;
                previousPoints = rowPoints;
            }
            row.position = rank;
            enriched.add(row);
        }

        return java.util.Map.of(
            "rows", enriched,
            "total", total,
            "page", safePage,
            "size", safeSize
        );
    }

    /**
     * Per-tramo (season split) leaderboard. Club-only: a tramo is a contiguous
     * block of the competition's jornadas, with its own winner + ranking, that
     * coexists with the full-season ("Total") leaderboard. The frontend switches
     * between "Total" and each "Tramo N" via {@code GET /leaderboard/{id}} and
     * this endpoint respectively.
     *
     * <p>Returns {@code {rows, tramo, splits}} where each row carries
     * {@code userId, displayName, avatarUrl, points, position}. World Cup leagues
     * report {@code splits=1}, so a non-1 {@code tramo} simply yields no rows —
     * the WC path is unaffected.</p>
     */
    @GetMapping("/leaderboard/{leagueId}/tramo/{tramo}")
    public Map<String, Object> tramoLeaderboard(
        @PathVariable String leagueId,
        @PathVariable int tramo,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        membershipGuard.requireActiveMember(leagueId, me.id());

        String competitionCode = leagueCompetition.competitionCode(leagueId);
        int splits = leagueCompetition.splits(leagueId);

        List<app.sabios.core.prediction.application.query.MatchdayLeaderboardEntry> entries =
            tramoLeaderboard.tramoLeaderboard(leagueId, competitionCode, splits, tramo);

        Map<String, String> nameCache = new HashMap<>();
        Map<String, String> avatarCache = new HashMap<>();
        List<Map<String, Object>> rows = new ArrayList<>(entries.size());
        for (var e : entries) {
            String displayName = nameCache.computeIfAbsent(e.userId(),
                uid -> userRepository.findBy(uid).map(User::displayName).orElse("Jugador"));
            String avatarUrl = avatarCache.computeIfAbsent(e.userId(),
                uid -> userRepository.findBy(uid).map(User::avatarUrl).orElse(null));
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("userId", e.userId());
            row.put("displayName", displayName);
            row.put("avatarUrl", avatarUrl);
            row.put("points", e.points());
            row.put("position", e.position());
            rows.add(row);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("rows", rows);
        out.put("tramo", tramo);
        out.put("splits", splits);
        return out;
    }

    /**
     * The jornadas (matchdays) that exist for {@code leagueId}'s competition, in
     * the order the season is played. Powers the "General / Jornada N" selector
     * on the standings screen: the client renders one chip per returned matchday.
     *
     * <p>Only matchdays that actually carry fixtures are returned (empty for a
     * competition with none). World Cup leagues report their group-stage / KO
     * round keys here too, so the selector is competition-agnostic.</p>
     */
    @GetMapping("/leaderboard/{leagueId}/matchdays")
    public Map<String, Object> leaderboardMatchdays(@PathVariable String leagueId, HttpServletRequest request) {
        SessionUser me = session.me(request);
        membershipGuard.requireActiveMember(leagueId, me.id());

        String competitionCode = leagueCompetition.competitionCode(leagueId);
        List<String> matchdays = app.sabios.core.prediction.application.query.TramoWindowing
            .ordered(matchdayCompletion.distinctMatchdays(competitionCode));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("competitionCode", competitionCode);
        out.put("matchdays", matchdays);
        return out;
    }

    /**
     * Per-jornada leaderboard: the standings of {@code leagueId} restricted to
     * the predictions tied to {@code (competitionCode, matchday)}'s fixtures.
     * Coexists with the season "General" ({@code GET /leaderboard/{id}}) and the
     * per-tramo views — the standings screen lets the user switch between them.
     *
     * <p>Returns {@code {rows, matchday}} where each row carries
     * {@code userId, displayName, avatarUrl, points, position}. Empty rows when
     * the matchday has no fixtures or the league no predictions on them, so an
     * out-of-range or future jornada is harmless.</p>
     */
    @GetMapping("/leaderboard/{leagueId}/matchday/{matchday}")
    public Map<String, Object> matchdayLeaderboard(
        @PathVariable String leagueId,
        @PathVariable String matchday,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        membershipGuard.requireActiveMember(leagueId, me.id());

        String competitionCode = leagueCompetition.competitionCode(leagueId);
        List<app.sabios.core.prediction.application.query.MatchdayLeaderboardEntry> entries =
            matchdayLeaderboard.matchdayLeaderboard(leagueId, competitionCode, matchday);

        Map<String, String> nameCache = new HashMap<>();
        Map<String, String> avatarCache = new HashMap<>();
        List<Map<String, Object>> rows = new ArrayList<>(entries.size());
        for (var e : entries) {
            String displayName = nameCache.computeIfAbsent(e.userId(),
                uid -> userRepository.findBy(uid).map(User::displayName).orElse("Jugador"));
            String avatarUrl = avatarCache.computeIfAbsent(e.userId(),
                uid -> userRepository.findBy(uid).map(User::avatarUrl).orElse(null));
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("userId", e.userId());
            row.put("displayName", displayName);
            row.put("avatarUrl", avatarUrl);
            row.put("points", e.points());
            row.put("position", e.position());
            rows.add(row);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("rows", rows);
        out.put("matchday", matchday);
        return out;
    }

    /**
     * Leaderboard history: returns all snapshots for a league, structured
     * as a chart-ready response with matchdays and per-member position/point arrays.
     */
    @GetMapping("/leaderboard/{leagueId}/history")
    public Map<String, Object> leaderboardHistory(@PathVariable String leagueId, HttpServletRequest request) {
        SessionUser me = session.me(request);
        membershipGuard.requireActiveMember(leagueId, me.id());
        List<LeaderboardSnapshot> snapshots = snapshotRepository.findByLeague(leagueId);

        if (snapshots.isEmpty()) {
            return Map.of("matchdays", List.of(), "members", List.of());
        }

        // Collect ordered matchdays (preserve insertion order).
        Set<String> matchdaySet = new LinkedHashSet<>();
        for (LeaderboardSnapshot s : snapshots) {
            matchdaySet.add(s.matchday());
        }
        List<String> matchdays = new ArrayList<>(matchdaySet);

        // Build per-user data indexed by matchday.
        Map<String, MemberHistoryBuilder> builders = new LinkedHashMap<>();
        for (LeaderboardSnapshot s : snapshots) {
            builders.computeIfAbsent(s.userId(), uid -> new MemberHistoryBuilder(uid, matchdays.size()));
            MemberHistoryBuilder b = builders.get(s.userId());
            int idx = matchdays.indexOf(s.matchday());
            if (idx >= 0) {
                b.positions[idx] = s.position();
                b.points[idx] = s.points();
            }
        }

        // Resolve display names.
        List<Map<String, Object>> members = new ArrayList<>();
        for (MemberHistoryBuilder b : builders.values()) {
            String displayName = userRepository.findBy(b.userId)
                .map(User::displayName)
                .orElse("Jugador");
            Map<String, Object> member = new LinkedHashMap<>();
            member.put("userId", b.userId);
            member.put("displayName", displayName);
            member.put("positions", b.positionsAsList());
            member.put("points", b.pointsAsList());
            members.add(member);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("matchdays", matchdays);
        result.put("members", members);
        return result;
    }

    private static class MemberHistoryBuilder {
        final String userId;
        final int[] positions;
        final long[] points;

        MemberHistoryBuilder(String userId, int size) {
            this.userId = userId;
            this.positions = new int[size];
            this.points = new long[size];
        }

        List<Integer> positionsAsList() {
            List<Integer> list = new ArrayList<>(positions.length);
            for (int p : positions) list.add(p);
            return list;
        }

        List<Long> pointsAsList() {
            List<Long> list = new ArrayList<>(points.length);
            for (long p : points) list.add(p);
            return list;
        }
    }

    // --- Request DTOs ----------------------------------------------------------

    public record PlacePredictionRequest(
        @NotBlank String id,
        @NotBlank String leagueId,
        @NotBlank String type,
        String targetId,
        @NotBlank String payloadJson,
        boolean isJoker
    ) {
        public PlacePrediction toCommand(String userId) {
            return new PlacePrediction(id, userId, leagueId, type, targetId, payloadJson, isJoker);
        }
    }
}
