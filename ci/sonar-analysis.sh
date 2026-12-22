#!/bin/sh
set +x
set -eu

. ./ci/docker-cli.sh

: "${SONAR_TOKEN:?Bind the Jenkins Secret text credential sonarqube to SONAR_TOKEN}"
: "${SONAR_HOST_URL:=http://host.docker.internal:9000}"
export SONAR_HOST_URL

test -s .ci/lcov.info
test -s .ci/clippy.json
workspace=$(pwd -P)
case "$(uname -s)" in
  MINGW*|MSYS*)
    export MSYS_NO_PATHCONV=1
    workspace=$(cygpath -m "$workspace")
    ;;
esac

docker run --rm \
  --add-host host.docker.internal:host-gateway \
  --env SONAR_HOST_URL --env SONAR_TOKEN \
  --mount "type=bind,src=$workspace,dst=/usr/src,readonly" \
  sonarsource/sonar-scanner-cli@sha256:8bb84373f00346f9a579adb7ccb2999f8cd050ab7167fa9ae08a16069de03c84 \
  -Dsonar.working.directory=/tmp/val-aim-sonar
