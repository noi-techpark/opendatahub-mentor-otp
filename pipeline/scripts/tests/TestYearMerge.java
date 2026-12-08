package tests;

// Two timetable years of one publisher merged into one store: the years reuse ids with different
// day bits, so the merge has to keep each year's journeys on that year's calendars.

import noi.netex.model.AvailabilityCondition;
import noi.netex.model.DayType;
import noi.netex.model.DayTypeAssignment;
import noi.netex.model.EntityStructure;
import noi.netex.model.Line;
import noi.netex.model.Operator;
import noi.netex.model.PassengerStopAssignment;
import noi.netex.model.ScheduledStopPoint;
import noi.netex.model.ServiceJourney;
import noi.netex.model.StopPlace;
import noi.netex.model.UicOperatingPeriod;
import toolkit.store.Store;
import toolkit.store.Stores;
import toolkit.store.Txn;
import toolkit.test.Check;
import toolkit.test.Runner;
import toolkit.test.TestStore;
import transformers.common.YearMerge;

import java.nio.file.Path;
import java.time.LocalDate;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

public class TestYearMerge {

    public static void main(String[] args) {
        Runner.run(TestYearMerge.class);
    }

    private static final String STOP = """
        <SiteFrame id="site" version="1"><stopPlaces>
          <StopPlace id="sp-1" version="1"><Name>Bozen</Name>
            <Centroid><Location><Longitude>11.3548</Longitude><Latitude>46.4983</Latitude></Location></Centroid>
          </StopPlace>
        </stopPlaces></SiteFrame>
        """;

    /// The Mentz shape: the journey, its DayType and its period keep their ids across years.
    private static String mentz(String from, String to, String bits) {
        return STOP + """
            <ServiceCalendarFrame id="scf" version="1">
              <dayTypes><DayType id="dt-1" version="1"/></dayTypes>
              <operatingPeriods><UicOperatingPeriod id="op-1" version="1"><FromDate>%sT00:00:00</FromDate>
                <ToDate>%sT00:00:00</ToDate><ValidDayBits>%s</ValidDayBits></UicOperatingPeriod></operatingPeriods>
              <dayTypeAssignments><DayTypeAssignment id="dta-1" version="1" order="1">
                <OperatingPeriodRef ref="op-1" version="1"/><DayTypeRef ref="dt-1" version="1"/>
              </DayTypeAssignment></dayTypeAssignments>
            </ServiceCalendarFrame>
            <TimetableFrame id="tf" version="1"><vehicleJourneys>
              <ServiceJourney id="sj-1" version="1"><dayTypes><DayTypeRef ref="dt-1" version="1"/></dayTypes></ServiceJourney>
            </vehicleJourneys></TimetableFrame>
            """.formatted(from, to, bits);
    }

    /// The Swiss shape: the journeys differ, the condition id does not.
    private static String swiss(String journey, String from, String bits) {
        return """
            <ServiceCalendarFrame id="scf" version="1"><contentValidityConditions>
              <AvailabilityCondition id="ac-1" version="1"><FromDate>%sT00:00:00</FromDate>
                <ToDate>%sT00:00:00</ToDate><ValidDayBits>%s</ValidDayBits></AvailabilityCondition>
            </contentValidityConditions></ServiceCalendarFrame>
            <TimetableFrame id="tf" version="1"><vehicleJourneys>
              <ServiceJourney id="%s" version="1"><validityConditions>
                <AvailabilityConditionRef ref="ac-1" version="1"/></validityConditions></ServiceJourney>
            </vehicleJourneys></TimetableFrame>
            """.formatted(from, from, bits, journey);
    }

    public static void testEachYearKeepsItsOwnCalendar(TestStore ts) throws Exception {
        Path y26 = ts.buildDbFile(mentz("2026-12-10", "2026-12-12", "111"), "y26");
        Path y27 = ts.buildDbFile(mentz("2026-12-13", "2026-12-14", "11"), "y27");
        Path out = ts.tempPath("years.mdbx");
        YearMerge.merge(y26, "2026", y27, "2027", out, LocalDate.of(2026, 12, 5), ts.format);

        Map<String, String> journeyPeriod = new TreeMap<>();
        try (Store s = Stores.open(out, true); Txn t = s.roTxn()) {
            Map<String, String> dtaPeriod = new TreeMap<>();
            for (Object o : s.iterOnlyObjects(t, DayTypeAssignment.class)) {
                DayTypeAssignment a = (DayTypeAssignment) o;
                dtaPeriod.put(a.getDayTypeRef().getValue().getRef(), a.getOperatingPeriodRef().getValue().getRef());
            }
            Map<String, String> periodBits = new TreeMap<>();
            for (Object o : s.iterOnlyObjects(t, UicOperatingPeriod.class)) {
                UicOperatingPeriod p = (UicOperatingPeriod) o;
                periodBits.put(p.getId(), p.getFromDate().toLocalDateTime().toLocalDate() + "/" + p.getValidDayBits());
            }
            for (Object o : s.iterOnlyObjects(t, ServiceJourney.class)) {
                ServiceJourney sj = (ServiceJourney) o;
                String dt = sj.getDayTypes().getDayTypeRef().get(0).getValue().getRef();
                journeyPeriod.put(sj.getId(), periodBits.get(dtaPeriod.get(dt)));
            }
        }
        Check.equals(Map.of("sj-1", "2026-12-10/111", "sj-1:2027", "2026-12-13/11"), journeyPeriod,
                "the year the anchor is in keeps its ids; the other's journey runs on its own days");
    }

    public static void testTheAnchorPicksWhichYearKeepsItsIds(TestStore ts) throws Exception {
        Path y26 = ts.buildDbFile(mentz("2026-12-10", "2026-12-12", "111"), "y26");
        Path y27 = ts.buildDbFile(mentz("2026-12-13", "2026-12-14", "11"), "y27");
        Path out = ts.tempPath("years-after.mdbx");
        YearMerge.merge(y26, "2026", y27, "2027", out, LocalDate.of(2026, 12, 13), ts.format);
        Check.equals(Map.of("sj-1", "sj-1", "sj-1:2026", "sj-1:2026"), ids(out, ServiceJourney.class),
                "from the later year's first day the later year is the one a realtime feed names");
    }

    public static void testASharedConditionIsSplitPerYear(TestStore ts) throws Exception {
        Path y26 = ts.buildDbFile(swiss("sj-a", "2026-12-01", "1"), "c26");
        Path y27 = ts.buildDbFile(swiss("sj-b", "2026-12-20", "1"), "c27");
        Path out = ts.tempPath("conditions.mdbx");
        YearMerge.merge(y26, "2026", y27, "2027", out, LocalDate.of(2026, 12, 5), ts.format);
        Map<String, String> journeyCondition = new TreeMap<>();
        try (Store s = Stores.open(out, true); Txn t = s.roTxn()) {
            for (Object o : s.iterOnlyObjects(t, ServiceJourney.class)) {
                ServiceJourney sj = (ServiceJourney) o;
                Object ref = sj.getValidityConditions()
                        .getValidityConditionRefOrValidBetweenOrValidityCondition_().get(0);
                if (ref instanceof jakarta.xml.bind.JAXBElement<?> e) ref = e.getValue();
                journeyCondition.put(sj.getId(),
                        ((noi.netex.model.VersionOfObjectRefStructure) ref).getRef());
            }
        }
        Check.equals(Map.of("sj-a", "ac-1", "sj-b", "ac-1:2027"), journeyCondition,
                "each journey names its own year's condition");
        Check.equals(2, ids(out, AvailabilityCondition.class).size(), "both conditions survive");
    }

    public static void testAStationBothYearsPublishStaysOneStop(TestStore ts) throws Exception {
        Path y26 = ts.buildDbFile(mentz("2026-12-10", "2026-12-12", "111"), "s26");
        Path y27 = ts.buildDbFile(mentz("2026-12-13", "2026-12-14", "11"), "s27");
        Path out = ts.tempPath("stops.mdbx");
        YearMerge.merge(y26, "2026", y27, "2027", out, LocalDate.of(2026, 12, 5), ts.format);
        Check.equals(1, ids(out, StopPlace.class).size(), "the co-located same-name copy folds");
    }

    /// The Swiss shape around one station: what both years publish unchanged, and a Line that changed.
    private static String network(String from, String lineName) {
        return STOP + """
            <ResourceFrame id="rf" version="1"><organisations>
              <Operator id="o-1" version="1"><Name>SBB</Name></Operator>
            </organisations></ResourceFrame>
            <ServiceFrame id="sf" version="1">
              <lines><Line id="l-1" version="1"><Name>%s</Name>
                <OperatorRef ref="o-1" version="1"/></Line></lines>
              <scheduledStopPoints><ScheduledStopPoint id="ssp-1" version="1"><Name>Bozen</Name>
                </ScheduledStopPoint></scheduledStopPoints>
              <stopAssignments><PassengerStopAssignment id="psa-1" version="1" order="1">
                <ScheduledStopPointRef ref="ssp-1" version="1"/><StopPlaceRef ref="sp-1" version="1"/>
              </PassengerStopAssignment></stopAssignments>
            </ServiceFrame>
            """.formatted(lineName) + swiss("sj-" + from, from, "1");
    }

    public static void testWhatBothYearsPublishUnchangedIsKeptOnce(TestStore ts) throws Exception {
        Path y26 = ts.buildDbFile(network("2026-12-01", "IC 1"), "n26");
        Path y27 = ts.buildDbFile(network("2026-12-20", "IC 1 Genf")
                .replace("<PassengerStopAssignment id=\"psa-1\" version=\"1\" order=\"1\">",
                        "<PassengerStopAssignment id=\"psa-1\" version=\"1\" order=\"7\">"), "n27");
        Path out = ts.tempPath("network.mdbx");
        YearMerge.merge(y26, "2026", y27, "2027", out, LocalDate.of(2026, 12, 5), ts.format);
        Check.equals(Map.of("sp-1", "sp-1"), ids(out, StopPlace.class),
                "the unchanged station keeps its published id");
        Check.equals(Map.of("ssp-1", "ssp-1"), ids(out, ScheduledStopPoint.class), "one stop point");
        Check.equals(Map.of("psa-1", "psa-1"), ids(out, PassengerStopAssignment.class), "one assignment");
        Check.equals(Map.of("o-1", "o-1"), ids(out, Operator.class), "one operator");
        Check.equals(Set.of("l-1", "l-1:2027"), ids(out, Line.class).keySet(),
                "the changed Line is each year's own");
        try (Store s = Stores.open(out, true); Txn t = s.roTxn()) {
            for (Object o : s.iterOnlyObjects(t, Line.class)) {
                Check.equals("o-1", ((Line) o).getOperatorRef().getRef(),
                        ((Line) o).getId() + " names the one operator");
            }
        }
    }

    public static void testAnUnchangedDayTypeWithANewAssignmentIsQualified(TestStore ts) throws Exception {
        Path y26 = ts.buildDbFile(mentz("2026-12-10", "2026-12-12", "111"), "d26");
        Path y27 = ts.buildDbFile(mentz("2026-12-13", "2026-12-14", "11")
                .replace("dta-1", "dta-2").replace("op-1", "op-2"), "d27");
        Path out = ts.tempPath("daytypes.mdbx");
        YearMerge.merge(y26, "2026", y27, "2027", out, LocalDate.of(2026, 12, 5), ts.format);
        Check.equals(Set.of("dt-1", "dt-1:2027"), ids(out, DayType.class).keySet(),
                "the DayType's days are said by its assignment, so each year keeps its own");
        Check.equals(Set.of("sj-1", "sj-1:2027"), ids(out, ServiceJourney.class).keySet(),
                "and so does the journey that names it");
    }

    public static void testOverlappingYearsAreRefused(TestStore ts) throws Exception {
        Path y26 = ts.buildDbFile(mentz("2026-12-10", "2026-12-13", "1111"), "o26");
        Path y27 = ts.buildDbFile(mentz("2026-12-13", "2026-12-14", "11"), "o27");
        try {
            YearMerge.merge(y26, "2026", y27, "2027", ts.tempPath("overlap.mdbx"),
                    LocalDate.of(2026, 12, 5), ts.format);
            Check.that(false, "two years sharing 2026-12-13 must be refused");
        } catch (IllegalStateException e) {
            Check.that(e.getMessage().contains("GUARD"), "the guard refused: " + e.getMessage());
        }
    }

    private static Map<String, String> ids(Path store, Class<?> c) throws Exception {
        Map<String, String> out = new TreeMap<>();
        try (Store s = Stores.open(store, true); Txn t = s.roTxn()) {
            if (!s.dbNames(t).contains(c)) return out;
            for (Object o : s.iterOnlyObjects(t, c)) {
                String id = ((EntityStructure) o).getId();
                out.put(id, id);
            }
        }
        return out;
    }
}
