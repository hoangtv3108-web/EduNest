#!/bin/sh
# Run from the dedicated VM lab directory, after the web benchmark.
set -eu
umask 077
project=edunest-phase7a2-vm
test "$(docker inspect "$project-db-1" --format '{{index .Config.Labels "com.docker.compose.project"}}')" = "$project"
test -f ./queue-suite/db-init/01_roles.sql
test -f ./queue-suite/VmQueueTests.class
suffix=$$
network="edunest-phase7a2-queue-$suffix"
db="$network-db"
runner="$network-runner"
compose() {
    docker compose --env-file .env.vm-lab -p "$project" -f docker-compose.prod.yml \
        -f infra/performance/compose.loopback.yml -f infra/deployment/compose.2gb.yml \
        -f infra/deployment/compose.2gb-vm-lab.yml "$@"
}

cleanup() {
    docker rm -f -v "$runner" "$db" >/dev/null 2>&1 || :
    docker network rm "$network" >/dev/null 2>&1 || :
    compose start keycloak backend
}
trap cleanup EXIT
compose stop backend keycloak
docker network create --internal "$network" >/dev/null
docker run -d --pull never --name "$db" --network "$network" --network-alias queue-db \
    --memory 224m --memory-swap 224m -e POSTGRES_DB=edunest -e POSTGRES_USER=edunest \
    -e POSTGRES_HOST_AUTH_METHOD=trust \
    --mount "type=bind,src=$PWD/queue-suite/db-init,dst=/docker-entrypoint-initdb.d,readonly" \
    postgres:18 postgres -c shared_buffers=40MB -c work_mem=2MB -c max_connections=24 >/dev/null
i=0
until docker exec "$db" pg_isready -h 127.0.0.1 -U edunest -d edunest >/dev/null 2>&1; do
    i=$((i+1)); test "$i" -lt 50; sleep 2
done
docker create --pull never --name "$runner" --network "$network" --memory 480m --memory-swap 480m \
    -e DB_URL=jdbc:postgresql://queue-db:5432/edunest \
    -e SPRING_DATASOURCE_HIKARI_MINIMUM_IDLE=2 -e SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE=6 \
    -e NOTIFICATION_ENABLED=false -e NOTIFICATION_SCHEDULER_ENABLED=false -e SMS_ENABLED=false -e EMAIL_FALLBACK_ENABLED=false \
    --mount "type=bind,src=$PWD/queue-suite,dst=/suite,readonly" \
    --entrypoint /bin/sh edunest-backend:pilot-7a2-final -c '
        rc=0
        java -Xms96m -Xmx224m -XX:ActiveProcessorCount=2 -Duser.timezone=Asia/Ho_Chi_Minh \
            -javaagent:/suite/lib/byte-buddy-agent-1.17.8.jar \
            -cp "/suite:/suite/classes:/suite/test-classes:/suite/lib/*" VmQueueTests || rc=$?
        printf "queue_runner_peak_bytes="; cat /sys/fs/cgroup/memory.peak
        cat /sys/fs/cgroup/memory.events /sys/fs/cgroup/cpu.stat
        exit "$rc"
    ' >/dev/null
rc=0
docker start -a "$runner" || rc=$?
printf 'queue_db_peak_bytes='
docker exec "$db" cat /sys/fs/cgroup/memory.peak
docker inspect "$runner" "$db" --format '{{.Name}} oom={{.State.OOMKilled}} restarts={{.RestartCount}} exit={{.State.ExitCode}}'
exit "$rc"
