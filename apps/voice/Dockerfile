# Kaho AI phone server. Build from the REPO ROOT (the code finds data/, logs/, recordings/ beside apps/):
#   docker build -f apps/voice/Dockerfile -t kaho-voice .
# Pinned to 3.11, the version CI tests against.
FROM python:3.11-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends build-essential portaudio19-dev \
    && rm -rf /var/lib/apt/lists/*
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
COPY apps/voice/requirements.txt apps/voice/constraints.txt /tmp/
RUN pip install --no-cache-dir -r /tmp/requirements.txt

FROM python:3.11-slim
# ffmpeg: recordings are compressed to Opus before upload. libportaudio2: the audio library pipecat loads.
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg libportaudio2 curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --create-home kaho
COPY --from=build /opt/venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    SERVER_HOST=0.0.0.0 \
    PORT=8000
WORKDIR /app
COPY apps/voice /app/apps/voice
# Call data lives beside apps/: mount a volume on each of these, or accept that it goes with the container.
RUN mkdir -p /app/data /app/logs/calls /app/recordings /app/leads && chown -R kaho:kaho /app
USER kaho
WORKDIR /app/apps/voice
EXPOSE 8000
HEALTHCHECK --interval=30s --start-interval=3s --timeout=5s --start-period=150s --retries=10 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/healthz" || exit 1
CMD ["python", "server.py"]
