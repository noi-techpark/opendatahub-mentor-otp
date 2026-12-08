package transformers.feedfix;

import it.unimi.dsi.fastutil.longs.Long2ByteOpenHashMap;
import it.unimi.dsi.fastutil.longs.Long2LongOpenHashMap;
import it.unimi.dsi.fastutil.longs.LongArrayList;
import it.unimi.dsi.fastutil.longs.LongOpenHashSet;
import noi.netex.model.AvailabilityCondition;
import noi.netex.model.DayType;
import noi.netex.model.DayTypeAssignment;
import noi.netex.model.InterchangeRule;
import noi.netex.model.JourneyMeeting;
import noi.netex.model.ServiceJourney;
import noi.netex.model.ServiceJourneyInterchange;
import noi.netex.model.UicOperatingPeriod;
import noi.netex.time.XmlDateTime;
import toolkit.graph.Csr;
import toolkit.harness.CloneSupport;
import toolkit.keycodec.NulKeyCodec;
import toolkit.store.ObjectRow;
import toolkit.store.RawRow;
import toolkit.store.Store;
import toolkit.store.Txn;
import toolkit.util.Log;
import transformers.xb.XbCalendar;
import transformers.xb.XbCalendar.DaySet;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/// Clips a feed to a service window: the journeys that run on no day inside it go, with whatever
/// they alone kept alive, and the calendars that survive are cut down to the days inside it -- to
/// none, for one with no day there that something kept still names.
///
/// A day is an operating day, the one a DayType or an AvailabilityCondition names, as in OTP's
/// `limitServiceDays`: a night journey of the day before the window is gone even where it arrives
/// inside it.
///
/// The calendar shapes the sources here publish are read: a `UicOperatingPeriod`'s or an
/// `AvailabilityCondition`'s `ValidDayBits`, the first reached from a journey through DayType and
/// DayTypeAssignment, the second directly, and an assignment's bare `Date`, which the Swiss export
/// gives its holiday DayTypes. Anything else -- an operating-day assignment, a plain
/// `OperatingPeriod`, a condition with `IsAvailable` false or no bits, a journey with no calendar
/// reference at all -- is undecided, and undecided keeps. The pass can keep too much; it cannot
/// drop a journey whose days it did not read.
///
/// Stops, quays and stop assignments stay whatever their journeys do: the station merges read them,
/// and a stop set that changed with the window would change the graph's stops every day.
public final class ServiceWindow {

    /// The window's first and last day, both inclusive, and the fewest journeys the result may
    /// keep before the pass refuses to write it. A null `to` leaves the window open: only the
    /// past is clipped.
    public record Window(LocalDate from, LocalDate to, long minKept) {
        public Window {
            if (to != null && to.isBefore(from)) {
                throw new IllegalArgumentException("window " + from + ".." + to);
            }
        }

        int lastEpochDay() {
            return to == null ? Integer.MAX_VALUE : (int) to.toEpochDay();
        }

        @Override
        public String toString() {
            return from + ".." + (to == null ? "" : to);
        }
    }

    /// The classes whose objects exist only to be pointed at. DayType is not among them: its
    /// assignments point at it, so a dead DayType is decided on its calendar instead, below.
    static final Set<String> PEELABLE = Set.of(
            "ServiceJourneyPattern", "Route", "Line", "ServiceLink", "DestinationDisplay",
            "TrainNumber", "AvailabilityCondition", "UicOperatingPeriod", "OperatingPeriod",
            "OperatingDay");

    private static final byte DEAD = 1;
    private static final byte ALIVE = 2;

    private ServiceWindow() {}

    /// Named so tests can run it via TestStore.runDbToDb, without the CLI sandwich.
    public static void apply(Store src, Txn stx, Store dst, Txn dtx, Window w) {
        int lo = (int) w.from().toEpochDay();
        int hi = w.lastEpochDay();
        Csr edges = src.csr(stx);

        // 1. The calendars: live when a day is inside the window, dead when every day is outside
        //    it, neither when this pass cannot read its days.
        LongOpenHashSet live = new LongOpenHashSet();
        LongOpenHashSet dead = new LongOpenHashSet();
        for (ObjectRow row : rows(src, stx, UicOperatingPeriod.class)) {
            UicOperatingPeriod p = (UicOperatingPeriod) row.object();
            if (p.getFromOperatingDayRef() != null) continue;
            classify(XbCalendar.expandBits(p.getFromDate(), p.getValidDayBits(), p.getId()),
                    p.getValidDayBits(), lo, hi, src.fullKeyOf(UicOperatingPeriod.class, row.localKey()),
                    live, dead);
        }
        for (ObjectRow row : rows(src, stx, AvailabilityCondition.class)) {
            AvailabilityCondition c = (AvailabilityCondition) row.object();
            if (Boolean.FALSE.equals(c.isIsAvailable())) continue;
            classify(XbCalendar.expandBits(c.getFromDate(), c.getValidDayBits(), c.getId()),
                    c.getValidDayBits(), lo, hi, src.fullKeyOf(AvailabilityCondition.class, row.localKey()),
                    live, dead);
        }

        // 2. The assignments, and through them the DayTypes. A DayType is dead when every one of
        //    its assignments is; one never assigned, or assigned through an arm not read here,
        //    stays alive.
        int dtaIdx = classIdx(src, DayTypeAssignment.class);
        int dayTypeIdx = classIdx(src, DayType.class);
        int uopIdx = classIdx(src, UicOperatingPeriod.class);
        Long2LongOpenHashMap dtaDayType = new Long2LongOpenHashMap();
        LongOpenHashSet deadDtas = new LongOpenHashSet();
        Long2ByteOpenHashMap dayTypeState = new Long2ByteOpenHashMap();
        for (ObjectRow row : rows(src, stx, DayTypeAssignment.class)) {
            DayTypeAssignment dta = (DayTypeAssignment) row.object();
            long key = src.fullKeyOf(DayTypeAssignment.class, row.localKey());
            long dayType = -1;
            long period = -1;
            for (long t : edges.out(key)) {
                int c = NulKeyCodec.fullKeyClassIdx(t);
                if (c == dayTypeIdx) dayType = t;
                else if (c == uopIdx) period = t;
            }
            if (dayType < 0) continue;
            dtaDayType.put(key, dayType);
            boolean isDead;
            if (dta.getOperatingPeriodRef() != null) {
                isDead = period >= 0 && dead.contains(period);
            } else if (dta.getDate() != null) {
                // A removed date outside the window removes nothing inside it, so it goes too.
                LocalDate d = dta.getDate().toLocalDateTime().toLocalDate();
                isDead = d.isBefore(w.from()) || (w.to() != null && d.isAfter(w.to()));
            } else {
                isDead = false;
            }
            if (isDead) {
                deadDtas.add(key);
                dayTypeState.putIfAbsent(dayType, DEAD);
            } else {
                dayTypeState.put(dayType, ALIVE);
            }
        }
        LongOpenHashSet deadDayTypes = new LongOpenHashSet();
        dayTypeState.long2ByteEntrySet().forEach(e -> {
            if (e.getByteValue() == DEAD) deadDayTypes.add(e.getLongKey());
        });

        // 3. The journeys. One is dead when it names a calendar and every calendar it names is
        //    dead.
        int acIdx = classIdx(src, AvailabilityCondition.class);
        LongOpenHashSet drop = new LongOpenHashSet();
        LongArrayList seeds = new LongArrayList();
        long[] journeys = {0, 0, 0};   // {kept, dropped, undecided}
        for (RawRow row : raw(src, stx, ServiceJourney.class)) {
            long key = src.fullKeyOf(ServiceJourney.class, row.localKey());
            boolean named = false;
            boolean alive = false;
            for (long t : edges.out(key)) {
                int c = NulKeyCodec.fullKeyClassIdx(t);
                if (c == dayTypeIdx) {
                    named = true;
                    alive |= !deadDayTypes.contains(t);
                } else if (c == acIdx) {
                    named = true;
                    alive |= !dead.contains(t);
                }
            }
            if (!named) journeys[2]++;
            if (named && !alive) {
                drop.add(key);
                seeds.add(key);
                journeys[1]++;
            } else {
                journeys[0]++;
            }
        }
        Log.info("[window] %s: kept %,d journeys, dropped %,d; %,d of the kept name no calendar "
                + "this pass reads", w, journeys[0], journeys[1], journeys[2]);
        if (journeys[0] < w.minKept()) {
            throw new IllegalStateException("[window] GUARD: " + journeys[0] + " journeys run inside "
                    + w + ", fewer than the " + w.minKept()
                    + " required. A wrong clock or a stale feed; refusing to write.");
        }

        // 4. A meeting, an interchange or an interchange rule naming a dropped journey. EpipToDb
        //    turns every meeting into an interchange, and an interchange naming a journey that is
        //    gone survives into the graph build; a rule filtering on one can never apply again.
        long links = 0;
        for (Class<?> c : List.of(JourneyMeeting.class, ServiceJourneyInterchange.class,
                InterchangeRule.class)) {
            for (RawRow row : raw(src, stx, c)) {
                long key = src.fullKeyOf(c, row.localKey());
                for (long t : edges.out(key)) {
                    if (drop.contains(t)) {
                        drop.add(key);
                        seeds.add(key);
                        links++;
                        break;
                    }
                }
            }
        }

        // 5. The dead DayTypes nothing that stays still names, with all their assignments, and the
        //    dead assignments of the DayTypes that stay alive. A dead DayType a kept journey still
        //    names keeps its assignments: without them EPIP has no calendar to give it.
        LongOpenHashSet named = new LongOpenHashSet();
        if (!deadDayTypes.isEmpty()) {
            for (long[] e : src.iterEdges(stx)) {
                if (deadDayTypes.contains(e[1]) && !drop.contains(e[0])
                        && NulKeyCodec.fullKeyClassIdx(e[0]) != dtaIdx) {
                    named.add(e[1]);
                }
            }
        }
        long dayTypes = 0;
        for (long dt : deadDayTypes) {
            if (named.contains(dt)) continue;
            drop.add(dt);
            seeds.add(dt);
            dayTypes++;
        }
        long assignments = 0;
        for (var e : dtaDayType.long2LongEntrySet()) {
            long dt = e.getLongValue();
            boolean gone = drop.contains(dt)
                    || deadDtas.contains(e.getLongKey()) && dayTypeState.get(dt) == ALIVE;
            if (gone) {
                drop.add(e.getLongKey());
                seeds.add(e.getLongKey());
                assignments++;
            }
        }
        Log.info("[window] dropped %,d meetings, interchanges and rules, %,d DayTypes, %,d assignments",
                links, dayTypes, assignments);

        OrphanPeel.peel(src, stx, seeds, drop, PEELABLE, "window");

        // 6. The calendars that stay, cut to the window. A dead one that stays -- a kept journey or
        //    meeting still names it -- is blanked to one day off at the window's start: it names no
        //    day either way, and a store whose every calendar lies inside the window is what the
        //    year merge's overlap guard reads.
        List<Object> trimmed = new ArrayList<>();
        for (ObjectRow row : rows(src, stx, UicOperatingPeriod.class)) {
            long key = src.fullKeyOf(UicOperatingPeriod.class, row.localKey());
            if (!(live.contains(key) || dead.contains(key)) || drop.contains(key)) continue;
            UicOperatingPeriod p = (UicOperatingPeriod) row.object();
            Cut cut = cut(p.getFromDate(), p.getToDate(), p.getValidDayBits(), p.getId(), lo, hi);
            if (cut == null) continue;
            p.setFromDate(cut.from());
            p.setToDate(cut.to());
            p.setValidDayBits(cut.bits());
            trimmed.add(p);
        }
        for (ObjectRow row : rows(src, stx, AvailabilityCondition.class)) {
            long key = src.fullKeyOf(AvailabilityCondition.class, row.localKey());
            if (!(live.contains(key) || dead.contains(key)) || drop.contains(key)) continue;
            AvailabilityCondition c = (AvailabilityCondition) row.object();
            Cut cut = cut(c.getFromDate(), c.getToDate(), c.getValidDayBits(), c.getId(), lo, hi);
            if (cut == null) continue;
            c.setFromDate(cut.from());
            c.setToDate(cut.to());
            c.setValidDayBits(cut.bits());
            trimmed.add(c);
        }
        Log.info("[window] %,d calendars cut to the window", trimmed.size());

        // The clone copies edge rows as they are; re-inserting a referrer of a dropped row
        // re-extracts its references, so one that named something gone lands as unresolved.
        LongOpenHashSet patch = CloneSupport.referrerFullKeys(src, stx, drop, null);
        dst.cloneFrom(src, stx, dtx, drop.isEmpty() ? null : drop::contains, 0);
        if (!patch.isEmpty()) {
            dst.insertAnyObjects(dtx, CloneSupport.loadPatchObjects(src, stx, patch));
            Log.info("[window] re-inserted %,d referrers of a dropped row", patch.size());
        }
        dst.insertAnyObjects(dtx, trimmed);
    }

    /// A calendar's new bounds and bits.
    record Cut(XmlDateTime from, XmlDateTime to, String bits) {}

    /// The calendar cut to `[lo, hi]`, its bits re-based to start on its first day there and end on
    /// its last, or a single day off on `lo` when it has none there; null when the cut would change
    /// nothing. Each bound keeps its own time of day.
    static Cut cut(XmlDateTime from, XmlDateTime to, String bits, String id, int lo, int hi) {
        DaySet days = XbCalendar.expandBits(from, bits, id).clip(lo, hi);
        int a = days.isEmpty() ? lo : days.firstDay();
        int b = days.isEmpty() ? lo : days.lastDay();
        String clipped = days.isEmpty() ? "0" : days.toBits(a, b);
        LocalDate start = LocalDate.ofEpochDay(a);
        if (clipped.equals(bits) && from.toLocalDateTime().toLocalDate().equals(start)) return null;
        LocalTime fromTime = from.toLocalDateTime().toLocalTime();
        LocalTime toTime = to == null ? LocalTime.MIDNIGHT : to.toLocalDateTime().toLocalTime();
        return new Cut(XmlDateTime.from(LocalDateTime.of(start, fromTime)),
                XmlDateTime.from(LocalDateTime.of(LocalDate.ofEpochDay(b), toTime)), clipped);
    }

    private static void classify(DaySet days, String bits, int lo, int hi, long key,
                                 LongOpenHashSet live, LongOpenHashSet dead) {
        if (bits == null || bits.isEmpty()) return;
        if (days.clip(lo, hi).isEmpty()) dead.add(key);
        else live.add(key);
    }

    /// The class's index, or -1 for one the store has no slot for: no key carries it.
    private static int classIdx(Store db, Class<?> c) {
        try {
            return db.classIdxInt(c);
        } catch (IllegalArgumentException e) {
            return -1;
        }
    }

    private static Iterable<ObjectRow> rows(Store db, Txn txn, Class<?> c) {
        return db.dbNames(txn).contains(c) ? db.iterObjects(txn, c) : List.of();
    }

    private static Iterable<RawRow> raw(Store db, Txn txn, Class<?> c) {
        return db.dbNames(txn).contains(c) ? db.iterRawObjects(txn, c) : List.of();
    }
}
