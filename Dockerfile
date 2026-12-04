FROM node:26.14-bookworm

ENV LANG=C.UTF-8 TZ=Asia/Tokyo

RUN apt-get update -qq \
    && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    fd-find \
    iproute2 \
    jq \
    lsof \
    procps \
    python3 \
    ripgrep \
    shellcheck \
    tree \
    vim \
    && ln -s /usr/bin/fdfind /usr/local/bin/fd \
    && npm install -g pnpm \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

ARG OPENCODE_VERSION=latest

# npm のキャッシュは同じレイヤーで消して、イメージに残さない
RUN npm install -g "opencode-ai@${OPENCODE_VERSION}" \
    && rm -rf /root/.npm
