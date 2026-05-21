package app.sabios.core.admin.application.query;

import java.util.List;

/**
 * Generic envelope for the admin paginated lists.
 *
 * <p>Kept flat (no nested objects beyond the row type) so the JSON shape is
 * predictable for the frontend table component.</p>
 */
public record AdminPageResponse<T>(
    List<T> rows,
    long total,
    int page,
    int size
) {}
