package metrics;

// Each toolkit stage's StepReport, as Prometheus text exposition: written to a file and pushed to a
// Pushgateway. Registered by -Dtoolkit.report.sinks=metrics.PromSink, which the source launcher
// resolves to this file on demand.
//
//   -Dnoi.metrics.dir=D      write D/<store>__<step>.prom
//   -Dnoi.metrics.push=URL   PUT to URL/metrics/job/netex_pipeline/store/<store>/step/<step>; the
//                            PUSHGATEWAY_URL environment variable when the property is unset
//   -Dnoi.metrics.classes=…  the classes reported by name; the rest sum into class="_other"
//
// The group is (store, step) because a step tag alone repeats: every RAP feed loads as netex-to-db.
// A PUT replaces the group, so a re-run's series replace the last run's instead of mixing with them.
//
// The classes named are those whose count falling, or falling out of step with its neighbour
// (PassengerStopAssignment against ScheduledStopPoint, DayTypeAssignment against ServiceJourney),
// shows a broken feed or a lossy stage.

import toolkit.harness.StepReport;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public final class PromSink implements StepReport.Sink {

    public static final String JOB = "netex_pipeline";

    public static final Set<String> DEFAULT_CLASSES = Set.of(
            "StopPlace", "ScheduledStopPoint", "PassengerStopAssignment",
            "Line", "Route", "ServiceLink", "ServiceJourneyPattern", "DestinationDisplay",
            "ServiceJourney", "ServiceJourneyInterchange", "TrainNumber",
            "DayType", "DayTypeAssignment", "UicOperatingPeriod",
            "Operator", "Authority");

    private final Path dir;
    private final String pushUrl;
    private final Set<String> classes;

    public PromSink() {
        this(dirProperty(), System.getProperty("noi.metrics.push", System.getenv("PUSHGATEWAY_URL")),
                classesProperty());
    }

    public PromSink(Path dir, String pushUrl, Set<String> classes) {
        this.dir = dir;
        this.pushUrl = pushUrl == null || pushUrl.isBlank() ? null : pushUrl.replaceAll("/+$", "");
        this.classes = classes;
    }

    private static Path dirProperty() {
        String d = System.getProperty("noi.metrics.dir");
        return d == null || d.isBlank() ? null : Path.of(d);
    }

    private static Set<String> classesProperty() {
        String c = System.getProperty("noi.metrics.classes");
        if (c == null || c.isBlank()) return DEFAULT_CLASSES;
        return Set.of(c.trim().split("\\s*,\\s*"));
    }

    @Override
    public void accept(StepReport r) throws Exception {
        String body = render(r, classes);
        String store = storeName(r.store());
        if (dir != null) {
            Files.createDirectories(dir);
            Path f = dir.resolve(store + "__" + r.tag() + ".prom");
            Path tmp = dir.resolve(f.getFileName() + ".tmp");
            Files.writeString(tmp, body);
            Files.move(tmp, f, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        }
        if (pushUrl != null) push(pushUrl + groupPath(store, r.tag()), body);
    }

    /// The store directory's name, less the `.tmp` a recipe builds into before renaming.
    static String storeName(Path store) {
        if (store == null) return "none";
        String n = store.getFileName().toString();
        return n.endsWith(".tmp") ? n.substring(0, n.length() - 4) : n;
    }

    static String groupPath(String store, String step) {
        return "/metrics/job/" + JOB + "/store/" + enc(store) + "/step/" + enc(step);
    }

    private static String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private static void push(String url, String body) throws Exception {
        HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(10))
                .header("Content-Type", "text/plain; version=0.0.4")
                .PUT(HttpRequest.BodyPublishers.ofString(body))
                .build();
        HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() / 100 != 2) {
            throw new IllegalStateException("push to " + url + ": HTTP " + resp.statusCode() + " "
                    + resp.body().strip());
        }
    }

    /// The exposition body, without the grouping labels: the Pushgateway adds those, and refuses a
    /// body that repeats them.
    public static String render(StepReport r, Set<String> classes) {
        StringBuilder sb = new StringBuilder();
        gauge(sb, "netex_step_duration_seconds", "wall time of the toolkit stage");
        line(sb, "netex_step_duration_seconds", Map.of(), r.seconds());
        if (!r.phases().isEmpty()) {
            gauge(sb, "netex_step_phase_seconds", "wall time of one named phase of the stage");
            r.phases().forEach((p, s) -> line(sb, "netex_step_phase_seconds", Map.of("phase", p), s));
        }
        gauge(sb, "netex_step_peak_rss_bytes", "process peak RSS at the stage's close-out");
        line(sb, "netex_step_peak_rss_bytes", Map.of(), r.peakRssBytes());

        // A cloned row is a stored row the step neither added nor rewrote.
        Map<String, Map<String, Long>> ops = new LinkedHashMap<>();
        ops.put("added", fold(r.added(), classes));
        ops.put("rewritten", fold(r.rewritten(), classes));
        if (ops.values().stream().anyMatch(m -> !m.isEmpty())) {
            gauge(sb, "netex_step_objects",
                    "objects the stage added or rewrote, each once, by class");
            ops.forEach((op, byClass) -> byClass.forEach((c, n) ->
                    line(sb, "netex_step_objects", labels("op", op, "class", c), n)));
        }
        Map<String, Long> stored = fold(r.stored(), classes);
        if (!stored.isEmpty()) {
            gauge(sb, "netex_store_objects", "rows the store holds after the stage, by class");
            stored.forEach((c, n) -> line(sb, "netex_store_objects", Map.of("class", c), n));
        }
        if (r.serviceDays() != null) {
            day(sb, "netex_store_service_first_day_seconds",
                    "the first day the store's calendar runs", r.serviceDays().first());
            day(sb, "netex_store_service_last_day_seconds",
                    "the last day the store's calendar runs", r.serviceDays().last());
        }
        // A counter at zero is left out: absent reads as zero.
        Map<String, Long> counts = new LinkedHashMap<>();
        r.counts().forEach((k, n) -> { if (n != 0) counts.put(k, n); });
        if (!counts.isEmpty()) {
            gauge(sb, "netex_step_count", "named counters: what the stage tolerated or reported");
            counts.forEach((k, n) -> line(sb, "netex_step_count", Map.of("name", k), n));
        }
        return sb.toString();
    }

    /// A gauge holding the start of `day`, UTC, in Unix seconds.
    private static void day(StringBuilder sb, String name, String help, java.time.LocalDate day) {
        gauge(sb, name, help);
        line(sb, name, Map.of(), day.toEpochDay() * 86_400L);
    }

    /// Classes in `keep` by name, the rest summed into `_other`; zero counts dropped.
    static Map<String, Long> fold(Map<String, Long> byClass, Set<String> keep) {
        Map<String, Long> out = new LinkedHashMap<>();
        long other = 0;
        for (var e : byClass.entrySet()) {
            if (e.getValue() == 0) continue;
            if (keep.contains(e.getKey())) out.put(e.getKey(), e.getValue());
            else other += e.getValue();
        }
        if (other > 0) out.put("_other", other);
        return out;
    }

    private static Map<String, String> labels(String k1, String v1, String k2, String v2) {
        Map<String, String> m = new LinkedHashMap<>();
        m.put(k1, v1);
        m.put(k2, v2);
        return m;
    }

    private static void gauge(StringBuilder sb, String name, String help) {
        sb.append("# HELP ").append(name).append(' ').append(help).append('\n');
        sb.append("# TYPE ").append(name).append(" gauge\n");
    }

    private static void line(StringBuilder sb, String name, Map<String, String> labels, double v) {
        sb.append(name);
        if (!labels.isEmpty()) {
            sb.append('{');
            boolean first = true;
            for (var e : labels.entrySet()) {
                if (!first) sb.append(',');
                first = false;
                sb.append(e.getKey()).append("=\"").append(escape(e.getValue())).append('"');
            }
            sb.append('}');
        }
        sb.append(' ');
        sb.append(v == Math.rint(v) && Math.abs(v) < 1e15
                ? Long.toString((long) v) : String.format(Locale.ROOT, "%.3f", v));
        sb.append('\n');
    }

    static String escape(String v) {
        return v.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n");
    }
}
