package conv;

// CLI + wiring only. The merge itself is transformers/common/YearMerge.java.

import toolkit.harness.Args;
import toolkit.store.Stores;
import toolkit.util.Log;
import transformers.common.YearMerge;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;

public class YearMergeDbToDb {

    private YearMergeDbToDb() {}

    public static void main(String[] args) throws Exception {
        Args a = Args.parse(args,
                "YearMergeDbToDb <earlier> <later> <target> --years Y1,Y2 [--anchor YYYY-MM-DD] "
                        + "[--format v2] [--log-file F]",
                "--years=", "--anchor=", "--format=", "--log-file=").expectPositional(3);
        String logFile = a.get("--log-file", null);
        if (logFile != null) Log.toFile(Path.of(logFile));
        List<String> p = a.positional();
        for (String s : p.subList(0, 2)) {
            if (!Files.exists(Path.of(s)) || !Stores.exists(Path.of(s))) {
                Log.error("[year-merge] %s holds no database.", s);
                System.exit(1);
            }
        }
        Path target = Path.of(p.get(2));
        if (Stores.exists(target)) {
            Log.error("[year-merge] target %s already contains a database -- refusing to merge into it",
                    target);
            System.exit(1);
        }
        String[] years = a.get("--years", "").split(",", -1);
        if (years.length != 2 || years[0].isEmpty() || years[1].isEmpty()) {
            Log.error("[year-merge] --years takes the two years, earlier first: --years 2026,2027");
            System.exit(2);
        }
        if (Integer.parseInt(years[1]) != Integer.parseInt(years[0]) + 1) {
            Log.error("[year-merge] --years %s,%s are not two consecutive years, earlier first",
                    years[0], years[1]);
            System.exit(2);
        }
        String anchor = a.get("--anchor", null);
        String fmt = a.get("--format", null);
        if (fmt == null) fmt = Stores.sniffFormat(Path.of(p.get(0)));
        try {
            YearMerge.merge(Path.of(p.get(0)), years[0], Path.of(p.get(1)), years[1], target,
                    anchor == null ? LocalDate.now() : LocalDate.parse(anchor), fmt);
        } catch (Exception e) {
            Log.error("%s", Log.trace(e));
            throw new RuntimeException(e);
        }
    }
}
