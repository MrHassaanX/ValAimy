FROM rust:1.94-slim-trixie AS toolchain
RUN apt-get update \
    && apt-get install -y --no-install-recommends gcc-mingw-w64-x86-64 libasound2-dev pkg-config \
    && rm -rf /var/lib/apt/lists/* \
    && rustup component add rustfmt clippy llvm-tools-preview \
    && rustup target add x86_64-pc-windows-gnu \
    && cargo install --locked cargo-llvm-cov --version 0.6.24
WORKDIR /app

FROM toolchain AS source
COPY Cargo.toml Cargo.lock ./
COPY src/*.rs ./src/
RUN cargo fetch --locked

FROM source AS build
ENV CARGO_TARGET_X86_64_PC_WINDOWS_GNU_LINKER=x86_64-w64-mingw32-gcc
ENV CARGO_TARGET_X86_64_PC_WINDOWS_GNU_RUSTFLAGS="-C target-feature=+crt-static"
RUN cargo build --locked --release --target x86_64-pc-windows-gnu \
    && mkdir /out \
    && cp target/x86_64-pc-windows-gnu/release/val-aim.exe /out/ValAim.exe \
    && cd /out \
    && sha256sum ValAim.exe > SHA256SUMS.txt

FROM scratch AS distribution
LABEL org.opencontainers.image.title="VAL AIM Windows x64 distribution"
COPY --from=build /out/ /
ENTRYPOINT ["/ValAim.exe"]
