#!/bin/sh
set +x
set -eu

. ./ci/docker-cli.sh

repository=$DOCKER_HUB_REPOSITORY
repository=${repository:-"$DOCKER_HUB_USER/devopsoee"}
if ! printf '%s\n' "$repository" |
  grep -Eq '^[a-z0-9][a-z0-9_-]*/[a-z0-9][a-z0-9_-]*$'; then
  echo 'Set DOCKER_HUB_REPOSITORY to namespace/repository.' >&2
  exit 1
fi

image=$(cat .ci/image-id)
tag="build-$BUILD_NUMBER-$(git rev-parse --short=12 HEAD)"
build_ref="$repository:$tag"
latest_ref="$repository:latest"
umask 077
config_dir=$(mktemp -d)
DOCKER_CONFIG=$config_dir
case "$(uname -s)" in
  MINGW*|MSYS*) DOCKER_CONFIG=$(cygpath -m "$config_dir") ;;
esac
export DOCKER_CONFIG

cleanup() {
  docker image rm "$build_ref" "$latest_ref" >/dev/null 2>&1 || :
  rm -rf "$config_dir"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

printf '%s\n' '{"auths":{"https://index.docker.io/v1/":{}}}' > "$config_dir/config.json"
printf '%s' "$DOCKER_HUB_TOKEN" |
  docker login --username "$DOCKER_HUB_USER" --password-stdin
docker image tag "$image" "$build_ref"
docker image push "$build_ref"
docker image tag "$image" "$latest_ref"
docker image push "$latest_ref"
printf 'Published %s and %s\n' "$build_ref" "$latest_ref"
