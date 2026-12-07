#!/bin/bash
# The Make-side half of the build's metrics: what only Make knows, as Prometheus text exposition,
# written to $STATE_DIR/metrics and pushed to the Pushgateway at $PUSHGATEWAY_URL when one is set.
# The toolkit-side half is metrics/PromSink.java, one group per (stage, store, step) a driver ran.
#
# RUN IT:
#   metrics.sh stage <stage> <seconds> [<path>...]   a Make stage done: wall time, and the size of
#                                                    each path that exists (a store, an output)
#                                                    METRICS_WINDOW_FROM=YYYY-MM-DD: the first
#                                                    day a service-window clip keeps
#   metrics.sh fetch <stage> <dest> <mtime-before>   a download done: when, how big, and whether
#                                                    $(FETCH) replaced the bytes
#   metrics.sh run <status> <seconds> [<path>...]    the whole build, from run-build.sh
#   make stages | metrics.sh prune                   drop what the build no longer makes
#
# Each call PUTs its own group (stage=, feed= or stage=_run), so a re-run replaces it, and writes it
# to $STATE_DIR/metrics/<group>.prom, the group path's every / a __.
#
# The gateway and the directory keep a group until it is deleted. prune deletes from both a stage or
# feed group whose stage is not on stdin, and a step group whose stage is not on stdin or that is
# older than its stage's latest start. An old group can be current: make skips an up-to-date stage,
# which then pushes nothing. The stage=_run groups stay. An empty stdin prunes nothing.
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

# $1 the peak RSS in kB GNU time wrote for an OTP stage.
rss() {
  [ -s "$1" ] || return 0
  gauge netex_step_peak_rss_bytes
  echo "netex_step_peak_rss_bytes $(($(tail -n1 "$1") * 1024))"
}

# METRICS_WINDOW_FROM as the service-day gauges give a day: its midnight, UTC.
window() {
  [ -n "${METRICS_WINDOW_FROM:-}" ] || return 0
  gauge netex_service_window_from_seconds
  echo "netex_service_window_from_seconds $(date -u -d "$METRICS_WINDOW_FROM" +%s)"
}

# $1 group path; the body is on stdin.
emit() {
  local f="$DIR/${1//\//__}.prom"
  mkdir -p "$DIR" 2>/dev/null || return 0
  cat > "$f.tmp" && mv -f "$f.tmp" "$f"
  [ -n "${PUSHGATEWAY_URL:-}" ] || return 0
  curl -fsS -m 10 -X PUT --data-binary "@$f" "${PUSHGATEWAY_URL%/}/metrics/job/$JOB/$1" \
    || echo "metrics: push of $1 to $PUSHGATEWAY_URL failed" >&2
}

# The directory's groups as the gateway lists its own: a push_time_seconds per group, from the
# file's mtime, and each stage group's start. _file names the file to delete.
listing() {
  local f g labels
  for f in "$DIR"/*.prom; do
    [ -e "$f" ] || continue
    g=$(basename "$f" .prom)
    g=${g//__//}
    labels=$(awk -v p="$g" 'BEGIN { n = split(p, a, "/"); for (i = 1; i < n; i += 2) printf ",%s=\"%s\"", a[i], a[i + 1] }')
    labels="job=\"$JOB\",_file=\"${f##*/}\"$labels"
    echo "push_time_seconds{$labels} $(stat -c %Y "$f")"
    sed -n "s/^netex_make_stage_start_timestamp_seconds /netex_make_stage_start_timestamp_seconds{$labels} /p" "$f"
  done
}

# $1 the file of stages to keep; stdin an exposition listing. Prints each stale group: its _file
# when it has one, otherwise its path for the gateway.
stale() {
  awk -v job="$JOB" '
    function parse(line,   s, n, p, i, eq, v) {
      split("", L)
      s = substr(line, index(line, "{") + 1)
      s = substr(s, 1, index(s, "}") - 1)
      n = split(s, p, /",/)
      for (i = 1; i <= n; i++) {
        eq = index(p[i], "=")
        v = substr(p[i], eq + 2)
        sub(/"$/, "", v)
        L[substr(p[i], 1, eq - 1)] = v
      }
    }
    FNR == NR { keep[$0] = 1; next }
    /^netex_make_stage_start_timestamp_seconds\{/ {
      parse($0)
      if (L["job"] == job && ("stage" in L)) start[L["stage"]] = $NF + 0
      next
    }
    /^push_time_seconds\{/ {
      parse($0)
      if (L["job"] != job) next
      g = ""
      for (k in L) if (k != "job" && k != "instance" && k != "_file") g = g (g == "" ? "" : "/") k "/" L[k]
      n++
      id[n] = ("_file" in L) ? L["_file"] : g
      at[n] = $NF + 0
      st[n] = ("stage" in L) ? L["stage"] : ""
      fd[n] = ("feed" in L) ? L["feed"] : ""
      step[n] = ("store" in L) || ("step" in L)
    }
    END {
      for (i = 1; i <= n; i++) {
        s = st[i]
        if (step[i]) bad = s == "" || !(s in keep) || ((s in start) && at[i] < start[s])
        else if (fd[i] != "") bad = !(fd[i] in keep)
        else if (s != "") bad = s !~ /^_/ && !(s in keep)
        else bad = 1
        if (bad) print id[i]
      }
    }' "$1" -
}

now=$(date +%s)
cmd=${1:-}
shift || true
case "$cmd" in
  stage)
    stage=$1 secs=$2; shift 2
    # The marker $(call stage) wrote; stage_done removes it after this call.
    started=$(cat "${STATE_DIR:-.}/.t.$stage" 2>/dev/null) || started=$((now - secs))
    {
      gauge netex_make_stage_duration_seconds
      echo "netex_make_stage_duration_seconds $secs"
      gauge netex_make_stage_start_timestamp_seconds
      echo "netex_make_stage_start_timestamp_seconds $started"
      sizes "$@"
      rss "${STATE_DIR:-.}/otp.$stage.rss"
      window
    } | emit "stage/$stage"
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
    } | emit "feed/$feed"
    ;;
  run)
    status=$1 secs=$2; shift 2
    {
      gauge netex_run_success
      echo "netex_run_success $([ "$status" = 0 ] && echo 1 || echo 0)"
      gauge netex_run_duration_seconds
      echo "netex_run_duration_seconds $secs"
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
    } | emit "stage/_run"
    # Its own group: a failed run's PUT to _run must not erase when the last good one finished.
    if [ "$status" = 0 ]; then
      {
        gauge netex_run_last_success_timestamp_seconds
        echo "netex_run_last_success_timestamp_seconds $now"
      } | emit "stage/_run_success"
    fi
    ;;
  prune)
    keep=$(mktemp) || exit 0
    trap 'rm -f "$keep"' EXIT
    grep -v '^$' > "$keep"
    if [ ! -s "$keep" ]; then
      echo "metrics: no stages given; nothing pruned" >&2
      exit 0
    fi
    if [ -n "${PUSHGATEWAY_URL:-}" ]; then
      if groups=$(curl -fsS -m 30 "${PUSHGATEWAY_URL%/}/metrics"); then
        stale "$keep" <<<"$groups" | while read -r g; do
          if curl -fsS -m 10 -o /dev/null -X DELETE "${PUSHGATEWAY_URL%/}/metrics/job/$JOB/$g"; then
            echo "metrics: dropped $g"
          else
            echo "metrics: drop of $g from $PUSHGATEWAY_URL failed" >&2
          fi
        done
      else
        echo "metrics: listing $PUSHGATEWAY_URL failed; the gateway is not pruned" >&2
      fi
    fi
    listing | stale "$keep" | while read -r f; do rm -f "$DIR/$f"; done
    ;;
  *)
    echo "usage: metrics.sh stage|fetch|run|prune ..." >&2
    ;;
esac
exit 0
