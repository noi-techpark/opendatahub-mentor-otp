package fix;

import toolkit.harness.Args;
import toolkit.harness.DbToDb;
import toolkit.util.Log;
import transformers.feedfix.ServiceWindow;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;

/// Clips one feed store to the service window: see [ServiceWindow].
///
/// Usage: `fix/ClipServiceWindow.java <source> <target> --from YYYY-MM-DD [--to YYYY-MM-DD]
/// [--min-kept N] [--log-file F] [--format v2]`
public class ClipServiceWindow {

    /// Parses its own arguments for the window flags, which [DbToDb#driverMain] has no slot for.
    public static void main(String[] args) throws Exception {
        Args a = Args.parse(args,
                "ClipServiceWindow <src> <target> --from DATE [--to DATE] [--min-kept N] "
                        + "[--format v2] [--log-file F]",
                "--from=", "--to=", "--min-kept=", "--format=", "--log-file=").expectPositional(2);
        String logFile = a.get("--log-file", null);
        if (logFile != null) Log.toFile(Path.of(logFile));
        Path src = Path.of(a.positional().get(0));
        Path target = Path.of(a.positional().get(1));
        if (!Files.exists(src)) {
            Log.error("%s does not exist.", src);
            System.exit(1);   // the Makefile treats exit 0 as success
        }
        String from = a.get("--from", null);
        String to = a.get("--to", null);
        if (from == null) {
            Log.error("--from is required; --to, when absent, leaves the window open.");
            System.exit(2);
        }
        ServiceWindow.Window w = new ServiceWindow.Window(LocalDate.parse(from),
                to == null ? null : LocalDate.parse(to),
                Long.parseLong(a.get("--min-kept", "0")));
        DbToDb.runDbToDb((s, stx, d, dtx) -> ServiceWindow.apply(s, stx, d, dtx, w),
                src, target, "clip-service-window", a.get("--format", null));
    }
}
