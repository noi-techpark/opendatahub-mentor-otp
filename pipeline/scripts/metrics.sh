#!/bin/bash
# The Make-side half of the build's metrics: what only Make knows, as Prometheus text exposition,
# written to $STATE_DIR/metrics and pushed to the Pushgateway at $PUSHGATEWAY_URL when one is set.
# The toolkit-side half is metrics/PromSink.java, one group per (store, step) a driver ran.
#
# RUN IT:
#   metrics.sh stage <stage> <seconds> [<path>...]   a Make stage done: wall time, and the size of
#                                                    each path that exists (a store, an output)
#   metrics.sh fetch <stage> <dest> <mtime-before>   a download done: when, how big, and whether
#                                                    $(FETCH) replaced the bytes
#   metrics.sh run <status> <seconds> [<path>...]    the whole build, from run-build.sh
#
# Each call PUTs its own group (stage=, feed= or stage=_run), so a re-run replaces it.
#
# EXIT: always 0. A metric that cannot be written or pushed is reported on stderr, and the build
# goes on.
set -uo pipefail

JOB=netex_pipeline
DIR="${STATE_DIR:-.}/metrics"

gauge() { printf '# TYPE %s gauge\n' "$1"; }

sizes() {
  local p first=1
  for p in "$@"; do
    [ -e "$p" ] || continue
    if [ $first = 1 ]; then gauge netex_file_bytes; first=0; fi
    printf 'netex_file_bytes{path="%s"} %s\n' "$(basename "$p")" "$(du -sb "$p" | cut -f1)"
  done
}

# $1 file name, $2 group path; the body is on stdin.
emit() {
  mkdir -p "$DIR" 2>/dev/null || return 0
  cat > "$DIR/$1.tmp" && mv -f "$DIR/$1.tmp" "$DIR/$1"
  [ -n "${PUSHGATEWAY_URL:-}" ] || return 0
  curl -fsS -m 10 -X PUT --data-binary "@$DIR/$1" "${PUSHGATEWAY_URL%/}/metrics/job/$JOB/$2" \
    || echo "metrics: push of $1 to $PUSHGATEWAY_URL failed" >&2
}

now=$(date +%s)
cmd=${1:-}
shift || true
case "$cmd" in
  stage)
    stage=$1 secs=$2; shift 2
    {
      gauge netex_make_stage_duration_seconds
      echo "netex_make_stage_duration_seconds $secs"
      gauge netex_make_stage_last_success_timestamp_seconds
      echo "netex_make_stage_last_success_timestamp_seconds $now"
      sizes "$@"
    } | emit "stage__$stage.prom" "stage/$stage"
    ;;
  fetch)
    stage=$1 dest=$2 before=$3
    after=$(stat -c %Y "$dest" 2>/dev/null || echo 0)
    # Grouped by the stage; a feed's file name can carry its asset id.
    feed=$stage
    {
      gauge netex_feed_info
      printf 'netex_feed_info{file="%s"} 1\n' "$(basename "$dest")"
      gauge netex_feed_fetch_timestamp_seconds
      echo "netex_feed_fetch_timestamp_seconds $now"
      gauge netex_feed_changed
      echo "netex_feed_changed $([ "$after" != "$before" ] && echo 1 || echo 0)"
      gauge netex_feed_mtime_seconds
      echo "netex_feed_mtime_seconds $after"
      gauge netex_feed_bytes
      echo "netex_feed_bytes $(stat -c %s "$dest" 2>/dev/null || echo 0)"
    } | emit "feed__$feed.prom" "feed/$feed"
    ;;
  run)
    status=$1 secs=$2; shift 2
    {
      gauge netex_run_success
      echo "netex_run_success $([ "$status" = 0 ] && echo 1 || echo 0)"
      gauge netex_run_duration_seconds
      echo "netex_run_duration_seconds $secs"
      gauge netex_run_finished_timestamp_seconds
      echo "netex_run_finished_timestamp_seconds $now"
      # A stage marker left behind is a stage that started and did not finish. Not labelled stage=:
      # the gateway overwrites that with the group's own, and two such series then collide and the
      # whole push is refused.
      first=1
      for t in "${STATE_DIR:-.}"/.t.*; do
        [ -e "$t" ] || continue
        if [ $first = 1 ]; then gauge netex_run_unfinished_stage; first=0; fi
        printf 'netex_run_unfinished_stage{unfinished="%s"} 1\n' "${t##*/.t.}"
      done
      sizes "$@"
    } | emit "run.prom" "stage/_run"
    # Its own group: a failed run's PUT to _run must not erase when the last good one finished.
    if [ "$status" = 0 ]; then
      {
        gauge netex_run_last_success_timestamp_seconds
        echo "netex_run_last_success_timestamp_seconds $now"
      } | emit "run_success.prom" "stage/_run_success"
    fi
    ;;
  *)
    echo "usage: metrics.sh stage|fetch|run ..." >&2
    ;;
esac
exit 0
