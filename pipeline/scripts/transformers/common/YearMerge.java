package transformers.common;

import toolkit.store.ServiceDays;
import toolkit.store.Store;
import toolkit.store.Stores;
import toolkit.store.Txn;
import toolkit.util.Log;

import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;

/// Two timetable years of one publisher, merged into one store.
///
/// The years reuse ids with different content -- a Mentz export keeps its journey, DayType and
/// operating-period ids from year to year and changes their day bits; the Swiss export keeps its
/// AvailabilityCondition, Line and stop-assignment ids. Each year's journeys have to stay on that
/// year's calendars, so the merge is [ItMerge]'s qualifying one: the second source's colliding ids
/// become `<id>:<year>`, and every reference inside that source follows.
///
/// The source the anchor day falls in goes first and keeps the published ids, which is what a
/// realtime feed names; the other year is the one qualified. An object both years publish unchanged
/// -- most stops, stop points, connections and operators -- is kept once, under its published id,
/// and co-located same-name stops are folded, so a station both years publish stays one stop.
///
/// The years must not share a day: two copies of one journey on one day would both run.
public final class YearMerge {

    private YearMerge() {}

    /// One year's store, its label and its service span (null when it runs on no day).
    public record Year(Path store, String year, ServiceDays span) {}

    /// Merges `earlier` and `later` into `target`.
    ///
    /// @throws IllegalStateException when the two years share a service day.
    public static void merge(Path earlier, String earlierYear, Path later, String laterYear,
                             Path target, LocalDate anchor, String format) throws Exception {
        Year a = new Year(earlier, earlierYear, span(earlier));
        Year b = new Year(later, laterYear, span(later));
        Log.info("[year-merge] %s: %s; %s: %s", a.year(), describe(a.span()), b.year(), describe(b.span()));
        if (a.span() != null && b.span() != null && !a.span().last().isBefore(b.span().first())) {
            throw new IllegalStateException("[year-merge] GUARD: " + a.year() + " runs to "
                    + a.span().last() + " but " + b.year() + " starts on " + b.span().first()
                    + "; a journey both years publish would run twice on the shared days. "
                    + "Load one year only.");
        }
        Year first = current(a, b, anchor);
        Year second = first == a ? b : a;
        Log.info("[year-merge] %s keeps its ids; %s's colliding ids are qualified with :%s",
                first.year(), second.year(), second.year());
        ItMerge.merge(List.of(first.store(), second.store()), target,
                List.of(first.year(), second.year()), true, true, true, format, false, 0, true);
    }

    /// The year the anchor day falls in: the later one from its first service day on, the earlier
    /// one before it, and the earlier one when the later runs on no day at all.
    static Year current(Year earlier, Year later, LocalDate anchor) {
        if (later.span() == null) return earlier;
        if (earlier.span() == null) return later;
        return anchor.isBefore(later.span().first()) ? earlier : later;
    }

    private static ServiceDays span(Path store) throws Exception {
        try (Store s = Stores.open(store, true); Txn t = s.roTxn()) {
            return ServiceDays.of(s, t);
        }
    }

    private static String describe(ServiceDays d) {
        return d == null ? "no service day" : d.first() + ".." + d.last();
    }
}
