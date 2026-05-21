package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Bootstrap-time seed command. Inserts the default scoring rule values from
 * {@code SABIOS.md} when the {@code scoring_rule} table is empty.
 */
public record SeedScoringRules() implements Command {
}
