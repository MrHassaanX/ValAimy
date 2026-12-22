# Source this from the repository root to resolve Docker consistently on every agent.
docker_dir=${VAL_AIM_DOCKER_BIN_DIR:-${DOCKER_BIN_DIR:-}}
docker_name=docker
docker_standard=
case "$(uname -s)" in
  MINGW*|MSYS*)
    docker_name=docker.exe
    if [ -n "$docker_dir" ]; then
      docker_dir=$(cygpath -au "$docker_dir")
    fi
    docker_standard="$(cygpath -au "${ProgramFiles:-C:\Program Files}")/Docker/Docker/resources/bin/docker.exe"
    ;;
esac

if [ -n "$docker_dir" ]; then
  docker_cli="$docker_dir/$docker_name"
  if [ ! -x "$docker_cli" ]; then
    printf 'Docker CLI is missing at %s. Set DOCKER_BIN_DIR to the directory containing %s.\n' "$docker_cli" "$docker_name" >&2
    exit 127
  fi
elif docker_cli=$(command -v "$docker_name"); then
  :
elif [ -n "$docker_standard" ] && [ -x "$docker_standard" ]; then
  docker_cli=$docker_standard
else
  printf 'Docker CLI is missing from this Jenkins agent. In Build with Parameters, set DOCKER_BIN_DIR to the directory containing %s.\n' "$docker_name" >&2
  exit 127
fi

docker() {
  "$docker_cli" "$@"
}
