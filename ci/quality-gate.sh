#!/bin/sh
set -eu

. ./ci/docker-cli.sh
if ! docker version --format '{{.Server.Version}}'; then
  printf 'Docker CLI was found, but this agent cannot reach the Docker engine. Start Docker Desktop or check the Jenkins agent account permissions.\n' >&2
  exit 1
fi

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
artifact_container=

cleanup() {
  if [ -n "$artifact_container" ]; then docker rm -f "$artifact_container" >/dev/null || :; fi
  if [ -n "$test_container" ]; then docker rm -f "$test_container" >/dev/null || :; fi
  rm -rf "$scratch"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

rm -f .ci/clippy.json .ci/lcov.info .ci/image-id .ci/ValAim.exe .ci/SHA256SUMS.txt .ci/rust-tests.txt
docker build --pull --target source --iidfile "$docker_scratch/source" .
test_container=$(docker create "$(cat "$scratch/source")" sh -eu -c '
  mkdir -p /reports
  cargo fmt --all -- --check
  cargo clippy --locked --all-targets --message-format=json -- -D warnings > /reports/clippy.json
  status=0
  cargo llvm-cov --locked --lcov --output-path /reports/raw.info > /reports/rust-tests.txt 2>&1 || status=$?
  cat /reports/rust-tests.txt
  test "$status" -eq 0
  sed "s|^SF:/app/|SF:|" /reports/raw.info > /reports/lcov.info
  grep -q "^SF:src/" /reports/lcov.info
')
docker start --attach "$test_container" || :
docker cp "$test_container:/reports/." .ci/
test_status=$(docker inspect --format '{{.State.ExitCode}}' "$test_container")
[ "$test_status" -eq 0 ] || exit "$test_status"
test -s .ci/lcov.info
test -s .ci/clippy.json

docker build --iidfile "$docker_scratch/runtime" \
  --label "org.opencontainers.image.revision=$(git rev-parse HEAD)" .
image=$(cat "$scratch/runtime")
artifact_container=$(docker create "$image")
docker cp "$artifact_container:/ValAim.exe" .ci/ValAim.exe
docker cp "$artifact_container:/SHA256SUMS.txt" .ci/SHA256SUMS.txt
test "$(head -c 2 .ci/ValAim.exe)" = 'MZ'
(cd .ci && sha256sum --check SHA256SUMS.txt)
printf '%s\n' "$image" > .ci/image-id
printf 'Rust and Windows distribution quality gate passed for %s\n' "$image"
