package tests;

// The service-window clip: journeys that run on no day inside the window go with what only they
// kept alive, and the calendars that stay are cut down to the window.

import noi.netex.model.AvailabilityCondition;
import noi.netex.model.DayType;
import noi.netex.model.DayTypeAssignment;
import noi.netex.model.JourneyMeeting;
import noi.netex.model.Line;
import noi.netex.model.Route;
import noi.netex.model.ServiceJourney;
import noi.netex.model.ServiceJourneyInterchange;
import noi.netex.model.ServiceJourneyPattern;
import noi.netex.model.UicOperatingPeriod;
import toolkit.store.Txn;
import toolkit.test.Check;
import toolkit.test.Runner;
import toolkit.test.TestStore;
import transformers.feedfix.ServiceWindow;
import transformers.xb.XbCalendar.DaySet;

import java.time.LocalDate;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

public class TestClipServiceWindow {

    private static final ServiceWindow.Window WINDOW =
            new ServiceWindow.Window(LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 10), 0);

    /// The Mentz and RAP shape: journey -> DayType <- assignment -> UicOperatingPeriod.
    private static final String MENTZ = """
        <ServiceFrame id="sf" version="1">
          <lines>
            <Line id="L-shared" version="1"><Name>1</Name></Line>
            <Line id="L-dead" version="1"><Name>2</Name></Line>
          </lines>
          <routes>
            <Route id="R-shared" version="1"><LineRef ref="L-shared" version="1"/></Route>
            <Route id="R-dead" version="1"><LineRef ref="L-dead" version="1"/></Route>
          </routes>
          <journeyPatterns>
            <ServiceJourneyPattern id="P-shared" version="1"><RouteRef ref="R-shared" version="1"/></ServiceJourneyPattern>
            <ServiceJourneyPattern id="P-dead" version="1"><RouteRef ref="R-dead" version="1"/></ServiceJourneyPattern>
            <ServiceJourneyPattern id="P-feed-orphan" version="1"><RouteRef ref="R-shared" version="1"/></ServiceJourneyPattern>
          </journeyPatterns>
        </ServiceFrame>
        <ServiceCalendarFrame id="scf" version="1">
          <dayTypes>
            <DayType id="DT-in" version="1"/>
            <DayType id="DT-out" version="1"/>
            <DayType id="DT-out2" version="1"/>
            <DayType id="DT-straddle" version="1"/>
            <DayType id="DT-mixed" version="1"/>
            <DayType id="DT-bare" version="1"/>
            <DayType id="DT-bare-in" version="1"/>
            <DayType id="DT-opday" version="1"/>
          </dayTypes>
          <operatingPeriods>
            <UicOperatingPeriod id="OP-in" version="1"><FromDate>2026-12-03T00:00:00</FromDate>
              <ToDate>2026-12-04T00:00:00</ToDate><ValidDayBits>11</ValidDayBits></UicOperatingPeriod>
            <UicOperatingPeriod id="OP-out" version="1"><FromDate>2026-11-01T00:00:00</FromDate>
              <ToDate>2026-11-03T00:00:00</ToDate><ValidDayBits>111</ValidDayBits></UicOperatingPeriod>
            <UicOperatingPeriod id="OP-out2" version="1"><FromDate>2027-01-01T00:00:00</FromDate>
              <ToDate>2027-01-01T00:00:00</ToDate><ValidDayBits>1</ValidDayBits></UicOperatingPeriod>
            <UicOperatingPeriod id="OP-straddle" version="1"><FromDate>2026-11-28T00:00:00</FromDate>
              <ToDate>2026-12-13T23:59:59</ToDate><ValidDayBits>1111011111111111</ValidDayBits></UicOperatingPeriod>
            <UicOperatingPeriod id="OP-mixdead" version="1"><FromDate>2026-10-01T00:00:00</FromDate>
              <ToDate>2026-10-01T00:00:00</ToDate><ValidDayBits>1</ValidDayBits></UicOperatingPeriod>
            <UicOperatingPeriod id="OP-mixlive" version="1"><FromDate>2026-12-05T00:00:00</FromDate>
              <ToDate>2026-12-05T00:00:00</ToDate><ValidDayBits>1</ValidDayBits></UicOperatingPeriod>
          </operatingPeriods>
          <dayTypeAssignments>
            <DayTypeAssignment id="A-in" version="1" order="1"><OperatingPeriodRef ref="OP-in" version="1"/><DayTypeRef ref="DT-in" version="1"/></DayTypeAssignment>
            <DayTypeAssignment id="A-out" version="1" order="1"><OperatingPeriodRef ref="OP-out" version="1"/><DayTypeRef ref="DT-out" version="1"/></DayTypeAssignment>
            <DayTypeAssignment id="A-out2" version="1" order="1"><OperatingPeriodRef ref="OP-out2" version="1"/><DayTypeRef ref="DT-out2" version="1"/></DayTypeAssignment>
            <DayTypeAssignment id="A-straddle" version="1" order="1"><OperatingPeriodRef ref="OP-straddle" version="1"/><DayTypeRef ref="DT-straddle" version="1"/></DayTypeAssignment>
            <DayTypeAssignment id="A-mixdead" version="1" order="1"><OperatingPeriodRef ref="OP-mixdead" version="1"/><DayTypeRef ref="DT-mixed" version="1"/></DayTypeAssignment>
            <DayTypeAssignment id="A-mixlive" version="1" order="2"><OperatingPeriodRef ref="OP-mixlive" version="1"/><DayTypeRef ref="DT-mixed" version="1"/></DayTypeAssignment>
            <DayTypeAssignment id="A-bare" version="1" order="1"><Date>2026-01-01</Date><DayTypeRef ref="DT-bare" version="1"/></DayTypeAssignment>
            <DayTypeAssignment id="A-bare-in" version="1" order="1"><Date>2026-12-08</Date><DayTypeRef ref="DT-bare-in" version="1"/></DayTypeAssignment>
            <DayTypeAssignment id="A-bare-out" version="1" order="2"><Date>2027-04-05</Date><DayTypeRef ref="DT-bare-in" version="1"/></DayTypeAssignment>
            <DayTypeAssignment id="A-opday" version="1" order="1"><OperatingDayRef ref="OD-1" version="1"/><DayTypeRef ref="DT-opday" version="1"/></DayTypeAssignment>
          </dayTypeAssignments>
        </ServiceCalendarFrame>
        <TimetableFrame id="tf" version="1"><vehicleJourneys>
          <ServiceJourney id="sj-in" version="1"><dayTypes><DayTypeRef ref="DT-in" version="1"/></dayTypes>
            <ServiceJourneyPatternRef ref="P-shared" version="1"/></ServiceJourney>
          <ServiceJourney id="sj-out" version="1"><dayTypes><DayTypeRef ref="DT-out" version="1"/></dayTypes>
            <ServiceJourneyPatternRef ref="P-dead" version="1"/></ServiceJourney>
          <ServiceJourney id="sj-two" version="1"><dayTypes><DayTypeRef ref="DT-out2" version="1"/>
            <DayTypeRef ref="DT-in" version="1"/></dayTypes>
            <ServiceJourneyPatternRef ref="P-shared" version="1"/></ServiceJourney>
          <ServiceJourney id="sj-straddle" version="1"><dayTypes><DayTypeRef ref="DT-straddle" version="1"/></dayTypes>
            <ServiceJourneyPatternRef ref="P-shared" version="1"/></ServiceJourney>
          <ServiceJourney id="sj-mixed" version="1"><dayTypes><DayTypeRef ref="DT-mixed" version="1"/></dayTypes>
            <ServiceJourneyPatternRef ref="P-shared" version="1"/></ServiceJourney>
          <ServiceJourney id="sj-bare" version="1"><dayTypes><DayTypeRef ref="DT-bare" version="1"/></dayTypes>
            <ServiceJourneyPatternRef ref="P-shared" version="1"/></ServiceJourney>
          <ServiceJourney id="sj-bare-in" version="1"><dayTypes><DayTypeRef ref="DT-bare-in" version="1"/></dayTypes>
            <ServiceJourneyPatternRef ref="P-shared" version="1"/></ServiceJourney>
          <ServiceJourney id="sj-opday" version="1"><dayTypes><DayTypeRef ref="DT-opday" version="1"/></dayTypes>
            <ServiceJourneyPatternRef ref="P-shared" version="1"/></ServiceJourney>
          <ServiceJourney id="sj-no-calendar" version="1">
            <ServiceJourneyPatternRef ref="P-shared" version="1"/></ServiceJourney>
        </vehicleJourneys>
        <journeyMeetings>
          <JourneyMeeting id="jm-kept" version="1">
            <FromJourneyRef ref="sj-in" version="1"/><ToJourneyRef ref="sj-two" version="1"/></JourneyMeeting>
          <JourneyMeeting id="jm-on-dropped" version="1">
            <FromJourneyRef ref="sj-out" version="1"/><ToJourneyRef ref="sj-in" version="1"/></JourneyMeeting>
          <JourneyMeeting id="jm-unknown-journey" version="1">
            <FromJourneyRef ref="sj-in" version="1"/><ToJourneyRef ref="sj-never-existed" version="1"/></JourneyMeeting>
        </journeyMeetings>
        <journeyInterchanges>
          <ServiceJourneyInterchange id="sji-on-dropped" version="1">
            <FromJourneyRef ref="sj-in" version="1"/><ToJourneyRef ref="sj-out" version="1"/>
          </ServiceJourneyInterchange>
        </journeyInterchanges>
        <interchangeRules>
          <InterchangeRule id="ir-on-dropped" version="1">
            <FeederFilter><ServiceJourneyRef ref="sj-out" version="1"/></FeederFilter>
            <DistributorFilter><ServiceJourneyRef ref="sj-in" version="1"/></DistributorFilter>
          </InterchangeRule>
          <InterchangeRule id="ir-kept" version="1">
            <FeederFilter><ServiceJourneyRef ref="sj-two" version="1"/></FeederFilter>
            <DistributorFilter><ServiceJourneyRef ref="sj-in" version="1"/></DistributorFilter>
          </InterchangeRule>
        </interchangeRules>
        </TimetableFrame>
        """;

    /// The Swiss shape: journey -> AvailabilityCondition, with the bits on the condition.
    private static final String CONDITIONS = """
        <ServiceCalendarFrame id="scf" version="1"><contentValidityConditions>
          <AvailabilityCondition id="AC-straddle" version="1"><FromDate>2026-11-20T00:00:00</FromDate>
            <ToDate>2026-12-19T00:00:00</ToDate><ValidDayBits>111111111111111111111111111111</ValidDayBits></AvailabilityCondition>
          <AvailabilityCondition id="AC-out" version="1"><FromDate>2026-11-01T00:00:00</FromDate>
            <ToDate>2026-11-01T00:00:00</ToDate><ValidDayBits>1</ValidDayBits></AvailabilityCondition>
          <AvailabilityCondition id="AC-out-shared" version="1"><FromDate>2027-02-01T00:00:00</FromDate>
            <ToDate>2027-02-01T00:00:00</ToDate><ValidDayBits>1</ValidDayBits></AvailabilityCondition>
          <AvailabilityCondition id="AC-unavailable" version="1"><FromDate>2026-01-01T00:00:00</FromDate>
            <ToDate>2026-01-01T00:00:00</ToDate><IsAvailable>false</IsAvailable><ValidDayBits>1</ValidDayBits></AvailabilityCondition>
        </contentValidityConditions></ServiceCalendarFrame>
        <TimetableFrame id="tf" version="1"><vehicleJourneys>
          <ServiceJourney id="sj-ac-in" version="1"><validityConditions>
            <AvailabilityConditionRef ref="AC-straddle" version="1"/></validityConditions></ServiceJourney>
          <ServiceJourney id="sj-ac-out" version="1"><validityConditions>
            <AvailabilityConditionRef ref="AC-out" version="1"/></validityConditions></ServiceJourney>
          <ServiceJourney id="sj-ac-one-live" version="1"><validityConditions>
            <AvailabilityConditionRef ref="AC-straddle" version="1"/>
            <AvailabilityConditionRef ref="AC-out-shared" version="1"/></validityConditions></ServiceJourney>
          <ServiceJourney id="sj-ac-unavailable" version="1"><validityConditions>
            <AvailabilityConditionRef ref="AC-unavailable" version="1"/></validityConditions></ServiceJourney>
        </vehicleJourneys></TimetableFrame>
        """;

    public static void main(String[] args) {
        Runner.run(TestClipServiceWindow.class);
    }

    public static void testJourneysOutsideTheWindowGoAndUndecidedOnesStay(TestStore db)
            throws Exception {
        db.loadNetex(MENTZ);
        TestStore out = db.runDbToDb((s, stx, d, dtx) -> ServiceWindow.apply(s, stx, d, dtx, WINDOW));
        Check.equals(Set.of("sj-in", "sj-two", "sj-straddle", "sj-mixed", "sj-bare-in", "sj-opday",
                        "sj-no-calendar"),
                ids(out, ServiceJourney.class),
                "sj-out and sj-bare run on no day inside the window; an operating-day assignment and "
                        + "no calendar are not read, and keep");
    }

    public static void testADeadDayTypeGoesWithItsAssignmentsUnlessAKeptJourneyNamesIt(TestStore db)
            throws Exception {
        db.loadNetex(MENTZ);
        TestStore out = db.runDbToDb((s, stx, d, dtx) -> ServiceWindow.apply(s, stx, d, dtx, WINDOW));
        Check.equals(Set.of("DT-in", "DT-out2", "DT-straddle", "DT-mixed", "DT-bare-in", "DT-opday"),
                ids(out, DayType.class), "DT-out and DT-bare go; DT-out2 stays, sj-two still names it");
        Check.equals(Set.of("A-in", "A-out2", "A-straddle", "A-mixlive", "A-bare-in", "A-opday"),
                ids(out, DayTypeAssignment.class),
                "the dead DayTypes' assignments go, and so do a live DayType's dead ones, by period "
                        + "or by date");
        Check.equals(Set.of("OP-in", "OP-out2", "OP-straddle", "OP-mixlive"),
                ids(out, UicOperatingPeriod.class), "a period only a dropped assignment named goes");
    }

    public static void testWhatOnlyADroppedJourneyKeptAliveIsPeeled(TestStore db) throws Exception {
        db.loadNetex(MENTZ);
        TestStore out = db.runDbToDb((s, stx, d, dtx) -> ServiceWindow.apply(s, stx, d, dtx, WINDOW));
        Check.equals(Set.of("P-shared", "P-feed-orphan"), ids(out, ServiceJourneyPattern.class),
                "the dead journey's pattern goes; the feed's own orphan is not this pass's to drop");
        Check.equals(Set.of("R-shared"), ids(out, Route.class), "and its route");
        Check.equals(Set.of("L-shared"), ids(out, Line.class), "and its line; the shared one stays");
    }

    public static void testMeetingsInterchangesAndRulesOnADroppedJourneyGo(TestStore db) throws Exception {
        db.loadNetex(MENTZ);
        TestStore out = db.runDbToDb((s, stx, d, dtx) -> ServiceWindow.apply(s, stx, d, dtx, WINDOW));
        Check.equals(Set.of("jm-kept", "jm-unknown-journey"), ids(out, JourneyMeeting.class),
                "a meeting naming a journey that never existed is a different defect, and stays");
        Check.equals(Set.of(), ids(out, ServiceJourneyInterchange.class), "the interchange goes too");
        Check.equals(Set.of("ir-kept"), ids(out, noi.netex.model.InterchangeRule.class),
                "and a rule filtering on the dropped journey");
    }

    public static void testAStraddlingPeriodIsCutToTheWindow(TestStore db) throws Exception {
        db.loadNetex(MENTZ);
        TestStore out = db.runDbToDb((s, stx, d, dtx) -> ServiceWindow.apply(s, stx, d, dtx, WINDOW));
        Map<String, UicOperatingPeriod> periods = byId(out, UicOperatingPeriod.class);
        UicOperatingPeriod p = periods.get("OP-straddle");
        // 11-28..12-13 with 12-02 off; inside 12-01..12-10 that is 12-01, 12-03..12-10.
        Check.equals("2026-12-01T00:00", p.getFromDate().toLocalDateTime().toString(), "from");
        Check.equals("2026-12-10T23:59:59", p.getToDate().toLocalDateTime().toString(),
                "to, keeping its own time of day");
        Check.equals("1011111111", p.getValidDayBits(), "one bit per day from FromDate to ToDate");
        Check.equals("11", periods.get("OP-in").getValidDayBits(), "a period inside is left as it was");
        UicOperatingPeriod blank = periods.get("OP-out2");
        Check.equals("0", blank.getValidDayBits(),
                "a dead period a kept journey still reaches names no day");
        Check.equals("2026-12-01", blank.getFromDate().toLocalDateTime().toLocalDate().toString(),
                "and lies inside the window");
    }

    public static void testAnOpenWindowClipsOnlyThePast(TestStore db) throws Exception {
        db.loadNetex(MENTZ);
        ServiceWindow.Window open = new ServiceWindow.Window(LocalDate.of(2026, 12, 1), null, 0);
        TestStore out = db.runDbToDb((s, stx, d, dtx) -> ServiceWindow.apply(s, stx, d, dtx, open));
        Set<String> kept = ids(out, ServiceJourney.class);
        Check.that(!kept.contains("sj-out"), "a journey whose days have all passed goes");
        Check.that(kept.contains("sj-two"), "one running after a bounded window's end stays");
        Check.that(kept.contains("sj-bare-in"), "and so does one with a later bare date");
        Map<String, UicOperatingPeriod> periods = byId(out, UicOperatingPeriod.class);
        Check.equals("1", periods.get("OP-out2").getValidDayBits(), "a future period is untouched");
        UicOperatingPeriod p = periods.get("OP-straddle");
        Check.equals("2026-12-01T00:00", p.getFromDate().toLocalDateTime().toString(),
                "a straddling period loses its past");
        Check.equals("2026-12-13T23:59:59", p.getToDate().toLocalDateTime().toString(),
                "and keeps its end");
        Check.equals("1011111111111", p.getValidDayBits(), "bits from the window's start on");
    }

    public static void testConditionsAreReadAsTheSwissPublishThem(TestStore db) throws Exception {
        db.loadNetex(CONDITIONS);
        TestStore out = db.runDbToDb((s, stx, d, dtx) -> ServiceWindow.apply(s, stx, d, dtx, WINDOW));
        Check.equals(Set.of("sj-ac-in", "sj-ac-one-live", "sj-ac-unavailable"),
                ids(out, ServiceJourney.class),
                "a journey is dead only when every condition it names is; IsAvailable false is unread");
        Map<String, AvailabilityCondition> acs = byId(out, AvailabilityCondition.class);
        Check.equals(Set.of("AC-straddle", "AC-out-shared", "AC-unavailable"), acs.keySet(),
                "the condition only the dropped journey named is peeled");
        AvailabilityCondition c = acs.get("AC-straddle");
        Check.equals("2026-12-01T00:00", c.getFromDate().toLocalDateTime().toString(), "cut from");
        Check.equals("2026-12-10T00:00", c.getToDate().toLocalDateTime().toString(), "cut to");
        Check.equals("1111111111", c.getValidDayBits(), "cut bits");
        Check.equals("0", acs.get("AC-out-shared").getValidDayBits(), "a dead one kept names no day");
        Check.equals("1", acs.get("AC-unavailable").getValidDayBits(), "an unread one is untouched");
    }

    public static void testClippingTwiceIsClippingOnce(TestStore db) throws Exception {
        db.loadNetex(MENTZ);
        TestStore once = db.runDbToDb((s, stx, d, dtx) -> ServiceWindow.apply(s, stx, d, dtx, WINDOW));
        TestStore twice = once.runDbToDb((s, stx, d, dtx) -> ServiceWindow.apply(s, stx, d, dtx, WINDOW));
        Check.equals(ids(once, ServiceJourney.class), ids(twice, ServiceJourney.class), "journeys");
        Check.equals(ids(once, DayTypeAssignment.class), ids(twice, DayTypeAssignment.class),
                "assignments");
        Check.equals(bits(once), bits(twice), "periods");
    }

    public static void testTooFewKeptJourneysRefuseToWrite(TestStore db) throws Exception {
        db.loadNetex(CONDITIONS);
        ServiceWindow.Window strict = new ServiceWindow.Window(
                LocalDate.of(2030, 1, 1), LocalDate.of(2030, 1, 31), 2);
        try {
            db.runDbToDb((s, stx, d, dtx) -> ServiceWindow.apply(s, stx, d, dtx, strict));
            Check.that(false, "a window nothing but the undecided journey runs in must refuse");
        } catch (IllegalStateException e) {
            Check.that(e.getMessage().contains("GUARD"), "the guard refused: " + e.getMessage());
        }
        ServiceWindow.Window open = new ServiceWindow.Window(
                LocalDate.of(2030, 1, 1), LocalDate.of(2030, 1, 31), 0);
        TestStore out = db.runDbToDb((s, stx, d, dtx) -> ServiceWindow.apply(s, stx, d, dtx, open));
        Check.equals(Set.of("sj-ac-unavailable"), ids(out, ServiceJourney.class),
                "without a floor the clip empties what it can read");
    }

    public static void testDaySetClipsAcrossMonthBoundaries() {
        DaySet days = DaySet.ofDates("2026-01-30", "2026-02-02", "2026-02-28", "2026-03-01");
        int lo = (int) LocalDate.of(2026, 1, 31).toEpochDay();
        int hi = (int) LocalDate.of(2026, 2, 28).toEpochDay();
        DaySet cut = days.clip(lo, hi);
        Check.equals(2, cut.size(), "02-02 and 02-28");
        Check.equals(LocalDate.of(2026, 2, 2), LocalDate.ofEpochDay(cut.firstDay()), "first");
        Check.equals(LocalDate.of(2026, 2, 28), LocalDate.ofEpochDay(cut.lastDay()), "last");
        String bits = cut.toBits(cut.firstDay(), cut.lastDay());
        Check.equals(27, bits.length(), "02-02..02-28");
        Check.equals("1" + "0".repeat(25) + "1", bits, "both ends set, nothing between");
        Check.that(days.clip(hi + 2, hi + 9).isEmpty(), "a window past the last day is empty");
    }

    private static Set<String> ids(TestStore ts, Class<?> c) throws Exception {
        return byId(ts, c).keySet();
    }

    private static <T> Map<String, T> byId(TestStore ts, Class<T> c) throws Exception {
        Map<String, T> out = new TreeMap<>();
        try (Txn txn = ts.store.roTxn()) {
            if (!ts.store.dbNames(txn).contains(c)) return out;
            for (Object o : ts.store.iterOnlyObjects(txn, c)) {
                out.put(((noi.netex.model.EntityStructure) o).getId(), c.cast(o));
            }
        }
        return out;
    }

    private static Map<String, String> bits(TestStore ts) throws Exception {
        Map<String, String> out = new TreeMap<>();
        byId(ts, UicOperatingPeriod.class).forEach((id, p) -> out.put(id,
                p.getFromDate().toLocalDateTime() + " " + p.getValidDayBits()));
        return out;
    }
}
