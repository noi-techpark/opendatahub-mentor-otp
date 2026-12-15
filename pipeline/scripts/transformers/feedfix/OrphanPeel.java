package transformers.feedfix;

import it.unimi.dsi.fastutil.longs.LongArrayList;
import it.unimi.dsi.fastutil.longs.LongLinkedOpenHashSet;
import it.unimi.dsi.fastutil.longs.LongOpenHashSet;
import toolkit.graph.Csr;
import toolkit.keycodec.NulKeyCodec;
import toolkit.store.Store;
import toolkit.store.Txn;
import toolkit.util.Log;

import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/// Transitive orphan peel: an object every one of whose referrers is being dropped had exactly one
/// reason to exist and no longer has it.
///
/// The export enumerates class maps, so an unreferenced pattern, calendar or line reaches the graph
/// build -- a pattern whose last journey went is an OTP `ServiceJourneyPatternIsEmpty`.
///
/// It only ever removes an object that had a referrer, so the feed's own orphans are untouched.
/// Reads the store's CSR, built once per transaction and shared with the pass that called it.
final class OrphanPeel {

    private OrphanPeel() {}

    /// Adds to `drop` every object of a `peelable` class left unreferenced, walking out from
    /// `seeds`. An unreferenced object of any other class stays, and is logged under `tag`, so a
    /// feed that grows a new shape shows up as a count in the log.
    static void peel(Store db, Txn txn, LongArrayList seeds, LongOpenHashSet drop,
                     Set<String> peelable, String tag) {
        Set<Integer> classes = new HashSet<>();
        for (Class<?> c : db.dbNames(txn)) {
            if (peelable.contains(c.getSimpleName())) classes.add(db.classIdxInt(c));
        }
        Map<String, Long> peeled = new TreeMap<>();
        Map<String, Long> kept = new TreeMap<>();
        Csr g = db.csr(txn);
        LongArrayList work = seeds;
        while (!work.isEmpty()) {
            // Candidates in first-reached order: a target of this level's drops that still stands.
            // Every one has a referrer -- the drop that reached it -- so the "had a reason to
            // exist" half of the rule needs no separate test.
            LongLinkedOpenHashSet candidates = new LongLinkedOpenHashSet();
            for (long k : work) {
                for (long t : g.out(k)) {
                    if (!drop.contains(t)) candidates.add(t);
                }
            }
            LongArrayList next = new LongArrayList();
            for (long t : candidates) {
                boolean referenced = false;
                for (long r : g.in(t)) {
                    if (!drop.contains(r)) {
                        referenced = true;
                        break;
                    }
                }
                if (referenced) continue;
                Class<?> c = db.classForIdx(NulKeyCodec.fullKeyClassIdx(t));
                String name = c == null ? "?" : c.getSimpleName();
                if (c == null || !classes.contains(NulKeyCodec.fullKeyClassIdx(t))) {
                    kept.merge(name, 1L, Long::sum);
                    continue;
                }
                drop.add(t);
                next.add(t);
                peeled.merge(name, 1L, Long::sum);
            }
            work = next;
        }
        if (!peeled.isEmpty()) Log.info("[%s] peeled %s left unreferenced by the drop", tag, peeled);
        if (!kept.isEmpty()) {
            Log.warn("[%s] %s are now unreferenced but are not peelable classes, and stay", tag, kept);
        }
    }
}
