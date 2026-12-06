package tests;

import com.sun.net.httpserver.HttpServer;
import metrics.PromSink;
import toolkit.harness.StepReport;
import toolkit.store.ServiceDays;
import toolkit.test.Check;
import toolkit.test.Runner;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

public class TestPromSink {

    public static void main(String[] args) {
        Runner.run(TestPromSink.class);
    }

    private static StepReport report(Path store) {
        Map<String, Long> stored = new LinkedHashMap<>();
        stored.put("ServiceJourney", 120L);
        stored.put("Notice", 7L);
        stored.put("Codespace", 2L);
        return new StepReport("netex-to-db", store, 12.5,
                Map.of("ServiceJourney", 120L), Map.of("Line", 4L), Map.of("Notice", 7L), stored,
                new ServiceDays(LocalDate.of(2026, 12, 14), LocalDate.of(2027, 12, 11)),
                Map.of("load", 11.25), Map.of("bindEvents", 0L, "unmapped", 3L),
                1_000_000L, 4L << 30);
    }

    public static void testTheLongTailFoldsIntoOther() {
        String body = PromSink.render(report(Path.of("x.lmdb")), PromSink.DEFAULT_CLASSES, true);
        Check.that(body.contains("netex_store_objects{class=\"ServiceJourney\"} 120\n"), body);
        Check.that(body.contains("netex_store_objects{class=\"_other\"} 9\n"),
                "Notice and Codespace sum into _other: " + body);
        Check.that(!body.contains("Notice"), "and are not named");
        Check.that(body.contains("netex_step_objects{op=\"added\",class=\"ServiceJourney\"} 120\n"), body);
        Check.that(body.contains("netex_step_objects{op=\"rewritten\",class=\"Line\"} 4\n"), body);
        Check.that(body.contains("netex_step_phase_seconds{phase=\"load\"} 11.250\n"), body);
        Check.that(body.contains("netex_step_count{name=\"unmapped\"} 3\n"), body);
        Check.that(!body.contains("op=\"cloned\""), "a cloned row is left to netex_store_objects");
        Check.that(!body.contains("bindEvents"), "a counter at zero is left out");
        Check.that(!body.contains("heap_max") && !body.contains("last_success"),
                "the heap ceiling and the close-out time are left out");
    }

    public static void testTheCalendarSpanIsReportedAsDays() {
        String body = PromSink.render(report(Path.of("x.lmdb")), PromSink.DEFAULT_CLASSES, true);
        Check.that(body.contains("netex_store_service_first_day_seconds 1797206400\n"), body);
        Check.that(body.contains("netex_store_service_last_day_seconds 1828483200\n"), body);
    }

    public static void testAStageThatLoadsNoSourceReportsNoCalendarSpan() {
        String body = PromSink.render(report(Path.of("x.lmdb")), PromSink.DEFAULT_CLASSES, false);
        Check.that(!body.contains("netex_store_service_"), body);
        Check.that(body.contains("netex_store_objects{class=\"ServiceJourney\"} 120\n"), "the rest stays: " + body);
    }

    /// A store its stage reads and replaces reports what its step did, not what it holds: the
    /// rows show in the next store's netex_store_objects, and a series per class per intermediate
    /// store was most of the metric.
    public static void testAnIntermediateStoreReportsItsStepNotItsContents() {
        String body = PromSink.render(report(Path.of("it.lmdb.raw")), PromSink.DEFAULT_CLASSES, true);
        Check.that(!body.contains("netex_store_objects") && !body.contains("netex_store_service_"),
                "no contents and no calendar: " + body);
        Check.that(body.contains("netex_step_objects{op=\"added\",class=\"ServiceJourney\"} 120\n")
                && body.contains("netex_step_peak_rss_bytes") && body.contains("netex_step_count"),
                "the step's writes, cost and counters stay: " + body);
        Check.that(PromSink.render(report(Path.of("it.lmdb.tmp")), PromSink.DEFAULT_CLASSES, true)
                        .contains("netex_store_objects"),
                "a store built under .tmp is the stage's own");
    }

    public static void testEachFamilyIsDeclaredOnce() {
        String body = PromSink.render(report(Path.of("x.lmdb")), PromSink.DEFAULT_CLASSES, true);
        for (String family : new String[] {"netex_step_objects", "netex_store_objects", "netex_step_count"}) {
            int at = body.indexOf("# TYPE " + family + " ");
            Check.that(at >= 0 && body.indexOf("# TYPE " + family + " ", at + 1) < 0,
                    family + " has exactly one TYPE line");
        }
    }

    public static void testTheBuildTmpSuffixIsNotPartOfTheStoreName() throws Exception {
        Path dir = Files.createTempDirectory("promsink");
        new PromSink("rap-ith3", dir, null, PromSink.DEFAULT_CLASSES, true)
                .accept(report(Path.of("/w/data/rap-ith3.lmdb.tmp")));
        Check.that(Files.exists(dir.resolve("stage__rap-ith3__store__rap-ith3.lmdb__step__netex-to-db.prom")),
                "named by the store it becomes: " + Files.list(dir).toList());
    }

    public static void testAReportIsPutToItsStageStoreAndStepGroup() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        String[] seen = new String[3];
        server.createContext("/", ex -> {
            seen[0] = ex.getRequestMethod();
            seen[1] = ex.getRequestURI().getRawPath();
            seen[2] = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            ex.sendResponseHeaders(200, -1);
            ex.close();
        });
        server.start();
        try {
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/";
            new PromSink("at", null, url, Set.of("ServiceJourney"), true).accept(report(Path.of("at.lmdb")));
        } finally {
            server.stop(0);
        }
        Check.equals("PUT", seen[0], "a PUT, so the group is replaced");
        Check.equals("/metrics/job/netex_pipeline/stage/at/store/at.lmdb/step/netex-to-db", seen[1],
                "the group path");
        Check.that(seen[2].contains("netex_step_phase_seconds{phase=\"load\"} 11.250\n"), seen[2]);
        Check.that(!seen[2].contains("netex_step_duration_seconds"),
                "the wall time is the phases' sum, not a series of its own: " + seen[2]);
        Check.that(!seen[2].contains("store=") && !seen[2].contains("step="),
                "the body carries no grouping label; the gateway refuses one that repeats them");
    }

    public static void testARefusedPushFailsTheSinkNotSilently() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", ex -> {
            ex.sendResponseHeaders(400, -1);
            ex.close();
        });
        server.start();
        boolean threw = false;
        try {
            new PromSink(null, null, "http://127.0.0.1:" + server.getAddress().getPort(), Set.of(), true)
                    .accept(report(null));
        } catch (IllegalStateException e) {
            threw = e.getMessage().contains("HTTP 400");
        } finally {
            server.stop(0);
        }
        Check.that(threw, "the harness logs a sink's exception; a swallowed 400 would log nothing");
    }

    public static void testLabelValuesAreEscaped() {
        StepReport r = new StepReport("a\"b\\c\nd", null, 1, Map.of(), Map.of(), Map.of(), Map.of(),
                null, Map.of("p\"", 1.0), Map.of(), -1, 1);
        Check.that(PromSink.render(r, Set.of(), true).contains("{phase=\"p\\\"\"}"), "quote escaped");
    }
}
