#!/bin/sh
set -eu

mkdir -p .ci
scratch=$(mktemp -d)
docker_scratch=$scratch
case "$(uname -s)" in
  MINGW*|MSYS*)
    export MSYS_NO_PATHCONV=1
    docker_scratch=$(cygpath -m "$scratch")
    ;;
esac
test_container=
web_container=

cleanup() {
  if [ -n "$web_container" ]; then docker rm -f "$web_container" >/dev/null || :; fi
  if [ -n "$test_container" ]; then docker rm -f "$test_container" >/dev/null || :; fi
  rm -rf "$scratch"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

rm -f .ci/vitest.xml .ci/lcov.info .ci/image-id
docker build --pull --target source --iidfile "$docker_scratch/source" .
test_container=$(docker create "$(cat "$scratch/source")" npm test -- \
  --reporter=default --reporter=junit --outputFile=/app/vitest.xml \
  --coverage.enabled --coverage.reporter=lcovonly --coverage.reportsDirectory=/app/coverage \
  --coverage.include='src/**/*.js' --coverage.exclude='src/**/*.test.js')
docker start --attach "$test_container" || :
docker cp "$test_container:/app/vitest.xml" .ci/vitest.xml
test_status=$(docker inspect --format '{{.State.ExitCode}}' "$test_container")
[ "$test_status" -eq 0 ] || exit "$test_status"
docker cp "$test_container:/app/coverage/lcov.info" .ci/lcov.info

docker build --pull --iidfile "$docker_scratch/runtime" \
  --label "org.opencontainers.image.revision=$(git rev-parse HEAD)" .
image=$(cat "$scratch/runtime")
web_container=$(docker run --detach "$image")

ready=false
for attempt in 1 2 3 4 5 6 7 8 9 10; do
  if docker exec "$web_container" wget -q -T 2 -O /dev/null http://127.0.0.1:8080/; then
    ready=true
    break
  fi
  sleep 1
done

if [ "$ready" != true ]; then
  docker logs "$web_container"
  exit 1
fi

docker exec "$web_container" sh -eu -c '
  base=http://127.0.0.1:8080
  html=$(wget -q -T 5 -O - "$base/")
  printf "%s\n" "$html" | grep -q "<title>VAL AIM"
  for pattern in "src" "href"; do
    asset=$(printf "%s\n" "$html" | sed -n "s/.*$pattern=\"\(\/assets\/[^\"]*\)\".*/\1/p")
    test -n "$asset"
    wget -q -T 5 -O /dev/null "$base$asset"
  done
'

printf '%s\n' "$image" > .ci/image-id
printf 'Quality gate passed for %s\n' "$image"
