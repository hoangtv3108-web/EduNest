#!/bin/sh
# Run in a disposable Ubuntu guest. This sampler makes no system changes.
set -eu
umask 077

test "$#" -eq 3 || { echo 'Usage: sh collect-vm-2gb.sh OUTPUT PHASE PROJECT' >&2; exit 2; }
output=$1
phase=$2
project=$3
case "$phase" in
    ubuntu-idle|docker-idle|app-idle|cold-start|normal|peak|excel|backup|soak|recovery|queue|probe) ;;
    *) echo 'Invalid measurement phase' >&2; exit 2 ;;
esac
case "$project" in edunest-phase7a2-*) ;; *) echo 'Use a dedicated Phase 7A.2 Compose project' >&2; exit 2 ;; esac
case "$project" in *[!a-z0-9-]*) exit 2 ;; esac
mkdir -p -- "$output"
mkdir -- "$output/$phase"
destination="$output/$phase"
start=$(date -u +%FT%TZ)
since=$(date +%s)

capture_end() {
    if command -v journalctl >/dev/null; then
        journalctl -k --boot --since "@$since" --utc --no-pager 2>"$destination/journal-access.txt" |
            awk 'tolower($0) ~ /out of memory|oom-kill|killed process/' >"$destination/kernel-oom.txt"
    fi
}
trap 'capture_end' EXIT
trap 'exit 0' INT TERM

{
    printf 'utc=%s\nphase=%s\nproject=%s\n' "$start" "$phase" "$project"
    uname -smr
    getconf _NPROCESSORS_ONLN
    if command -v systemd-detect-virt >/dev/null; then systemd-detect-virt --vm || :; fi
    awk -F= '$1=="PRETTY_NAME"{print $2}' /etc/os-release
    df -Pk /
    if command -v lsblk >/dev/null; then lsblk -b -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINTS; fi
} >"$destination/environment.txt"
printf 'utc\tmem_total_kib\tmem_available_kib\tcached_kib\tsreclaimable_kib\tshmem_kib\tslab_kib\tkernel_stack_kib\tpage_tables_kib\tswap_total_kib\tswap_free_kib\n' >"$destination/memory.tsv"

sample=0
while [ "${VM_SAMPLE_COUNT:-0}" -eq 0 ] || [ "$sample" -lt "$VM_SAMPLE_COUNT" ]; do
    utc=$(date -u +%FT%TZ)
    awk -v utc="$utc" '{
        sub(/:$/, "", $1); value[$1]=$2
    } END {
        printf "%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n", utc,
        value["MemTotal"], value["MemAvailable"], value["Cached"], value["SReclaimable"],
        value["Shmem"], value["Slab"], value["KernelStack"], value["PageTables"], value["SwapTotal"], value["SwapFree"]
    }' /proc/meminfo >>"$destination/memory.tsv"
    {
        printf '\n[%s]\n' "$utc"
        cat /proc/pressure/memory /proc/pressure/cpu /proc/pressure/io /proc/diskstats
        awk '/^cpu /{print}' /proc/stat
        awk '/^(pswpin|pswpout|oom_kill|pgmajfault) /{print}' /proc/vmstat
        ps -eo comm=,rss= | awk '$1 ~ /^(dockerd|containerd|containerd-shim)/{print}'
        df -Pk /
    } >>"$destination/host-counters.log"
    if [ -S /var/run/docker.sock ] && command -v docker >/dev/null && [ $((sample % 5)) -eq 0 ]; then
        {
            printf '\n[%s]\n' "$utc"
            if ids=$(docker --host unix:///var/run/docker.sock ps -aq --filter "label=com.docker.compose.project=$project"); then
                if [ -n "$ids" ]; then
                    # Docker supplies hex IDs in this bounded, label-scoped list.
                    # shellcheck disable=SC2086
                    docker --host unix:///var/run/docker.sock inspect $ids --format '{{.Name}} oom={{.State.OOMKilled}} restarts={{.RestartCount}} status={{.State.Status}}' || :
                    # shellcheck disable=SC2086
                    docker --host unix:///var/run/docker.sock stats --no-stream $ids || :
                fi
            fi
        } >>"$destination/containers.log" 2>&1
    fi
    sample=$((sample + 1))
    sleep "${VM_SAMPLE_INTERVAL:-2}"
done
