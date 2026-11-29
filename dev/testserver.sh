#!/usr/bin/env bash
# Local Jellyfin 12.4 test server for this plugin (macOS, Apple silicon).
# Everything it downloads or creates lives in the gitignored dev/local/ folder of
# the main checkout, so worktrees share it. Do not move it into a dot-folder:
# Jellyfin skips media under one.
#
#   dev/testserver.sh start    build this checkout's plugin, then run the server
#   dev/testserver.sh build    build only
#   dev/testserver.sh seed     add sample users and reactions (server running)
#   dev/testserver.sh reset    delete server data (keeps downloads)
#   dev/testserver.sh dotnet … run the bundled .NET SDK
#
# Run "start" again after any change: reactions.js is embedded in the DLL.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
DEV=$(dirname "$(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir)")/dev/local
PORT=8196
JF="$DEV/jellyfin-data"

export DOTNET_ROOT="$DEV/dotnet" DOTNET_CLI_HOME="$DEV/dotnet-home" NUGET_PACKAGES="$DEV/nuget"
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1

# fetch <file name> <url> <sha256>: keeps a verified copy in dev/local/dl
fetch() {
    local file="$DEV/dl/$1"
    mkdir -p "$DEV/dl"
    if [ ! -f "$file" ]; then
        echo "Downloading $1"
        curl -fL --retry 3 -o "$file.part" "$2"
        mv "$file.part" "$file"
    fi
    echo "$3  $file" | shasum -a 256 -c - >/dev/null || { echo "Checksum mismatch: $file" >&2; exit 1; }
}

toolchain() {
    if [ ! -x "$DEV/dotnet/dotnet" ]; then
        fetch dotnet-sdk-10.0.404-osx-arm64.tar.gz \
            https://builds.dotnet.microsoft.com/dotnet/Sdk/10.0.404/dotnet-sdk-10.0.404-osx-arm64.tar.gz \
            acf7ebe726a030fa3d2bd03b06196971bd9ef123c579b9345d380bc0ef0d4e44
        mkdir -p "$DEV/dotnet" && tar -xzf "$DEV/dl/dotnet-sdk-10.0.404-osx-arm64.tar.gz" -C "$DEV/dotnet"
    fi
}

server_files() {
    if [ ! -f "$DEV/server/jellyfin/jellyfin.dll" ]; then
        fetch jellyfin_12.4-arm64.tar.xz \
            https://repo.jellyfin.org/files/server/macos/stable/v12.4/arm64/jellyfin_12.4-arm64.tar.xz \
            c107d4e0d85e8ba12924c9114d2a8ad43e9d83540a67923dbef788b93311fe2d
        mkdir -p "$DEV/server" && tar -xJf "$DEV/dl/jellyfin_12.4-arm64.tar.xz" -C "$DEV/server"
    fi
    if [ ! -x "$DEV/ffmpeg/ffmpeg" ]; then
        fetch jellyfin-ffmpeg_8.1.3-2_portable_macarm64-gpl.tar.xz \
            https://repo.jellyfin.org/files/ffmpeg/macos/latest-8.x/arm64/jellyfin-ffmpeg_8.1.3-2_portable_macarm64-gpl.tar.xz \
            d898cc819e7c4e9219d6410ddbdaada0838f14bec6ff89e283639915394cb43f
        mkdir -p "$DEV/ffmpeg" && tar -xJf "$DEV/dl/jellyfin-ffmpeg_8.1.3-2_portable_macarm64-gpl.tar.xz" -C "$DEV/ffmpeg"
    fi
    fetch file-transformation-3.0.3.0-12.4.0.zip \
        https://github.com/IAmParadox27/jellyfin-plugin-file-transformation/releases/download/3.0.3.0/Release-12.4.0.zip \
        c608b2ccf802a2cd5fa48632565488a3f0d3ac52cbb51a9ea0c1b8849f8819e9
}

# Short generated clips: one movie and a two-episode show
media() {
    local movie="$DEV/media/movies/Test Movie (2020)/Test Movie (2020).mp4"
    local season="$DEV/media/shows/Test Show (2021)/Season 01"
    [ -f "$movie" ] && return
    mkdir -p "$(dirname "$movie")" "$season"
    for out in "$season/Test Show S01E01.mp4" "$season/Test Show S01E02.mp4" "$movie"; do
        "$DEV/ffmpeg/ffmpeg" -loglevel error -y -f lavfi -i testsrc2=size=640x360:rate=5 \
            -f lavfi -i sine=frequency=220 -t 600 -c:v libx264 -preset ultrafast -crf 35 \
            -pix_fmt yuv420p -c:a aac -b:a 32k "$out"
    done
}

build() {
    toolchain
    "$DEV/dotnet/dotnet" build "$ROOT/Jellyfin.Plugin.LikeLoveHate.sln" -c Release --no-incremental
}

start() {
    if curl -fs "http://127.0.0.1:$PORT/System/Info/Public" >/dev/null 2>&1; then
        echo "A server is already running on port $PORT. Stop it first." >&2
        exit 1
    fi
    server_files
    build
    media

    mkdir -p "$JF/config" "$JF/data/plugins/LikeLoveHate" "$JF/data/plugins/FileTransformation" "$JF/log" "$JF/cache"
    cp "$ROOT/Jellyfin.Plugin.LikeLoveHate/bin/Release/net10.0/Jellyfin.Plugin.LikeLoveHate.dll" "$JF/data/plugins/LikeLoveHate/"
    unzip -oq "$DEV/dl/file-transformation-3.0.3.0-12.4.0.zip" -d "$JF/data/plugins/FileTransformation"

    # Localhost only: the test account must not be reachable from the network
    [ -f "$JF/config/network.xml" ] || cat >"$JF/config/network.xml" <<XML
<?xml version="1.0" encoding="utf-8"?>
<NetworkConfiguration>
  <InternalHttpPort>$PORT</InternalHttpPort>
  <PublicHttpPort>$PORT</PublicHttpPort>
  <AutoDiscovery>false</AutoDiscovery>
  <EnableUPnP>false</EnableUPnP>
  <EnableRemoteAccess>false</EnableRemoteAccess>
  <EnableIPv6>false</EnableIPv6>
  <LocalNetworkAddresses><string>127.0.0.1</string></LocalNetworkAddresses>
</NetworkConfiguration>
XML

    # First run only: finish the setup wizard once the server answers
    [ -f "$DEV/test-password.txt" ] || python3 "$ROOT/dev/testserver.py" setup "$DEV" "$PORT" &

    echo "Web client: http://127.0.0.1:$PORT/web/  (user: tester, password: $DEV/test-password.txt)"
    JELLYFIN_LOG_DIR="$JF/log" exec "$DEV/dotnet/dotnet" "$DEV/server/jellyfin/jellyfin.dll" \
        --datadir "$JF/data" --configdir "$JF/config" --cachedir "$JF/cache" \
        --webdir "$DEV/server/jellyfin/jellyfin-web" --ffmpeg "$DEV/ffmpeg/ffmpeg"
}

case "${1:-}" in
    start) start ;;
    build) build ;;
    seed) python3 "$ROOT/dev/testserver.py" seed "$DEV" "$PORT" ;;
    reset) rm -rf "$JF" "$DEV/test-password.txt" ;;
    dotnet) shift; toolchain; "$DEV/dotnet/dotnet" "$@" ;;
    *) sed -n '2,14p' "$0" >&2; exit 1 ;;
esac
