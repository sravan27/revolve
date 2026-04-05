#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
LOG_DIR="${HOME}/.revolve/logs"
mkdir -p "${LOG_DIR}"

if [[ "$(uname -s)" == "Darwin" ]]; then
  PLIST_PATH="${HOME}/Library/LaunchAgents/com.revolve.nightly-improve.plist"

  cat > "${PLIST_PATH}" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
  <dict>
    <key>Label</key>
    <string>com.revolve.nightly-improve</string>
    <key>ProgramArguments</key>
    <array>
      <string>/bin/zsh</string>
      <string>-lc</string>
      <string>cd "${PROJECT_ROOT}" && npm run improve >> "${LOG_DIR}/nightly-improve.log" 2>&1</string>
    </array>
    <key>StartCalendarInterval</key>
    <dict>
      <key>Hour</key>
      <integer>2</integer>
      <key>Minute</key>
      <integer>0</integer>
    </dict>
    <key>WorkingDirectory</key>
    <string>${PROJECT_ROOT}</string>
    <key>RunAtLoad</key>
    <false/>
    <key>StandardOutPath</key>
    <string>${LOG_DIR}/nightly-improve.log</string>
    <key>StandardErrorPath</key>
    <string>${LOG_DIR}/nightly-improve.log</string>
  </dict>
</plist>
EOF

  launchctl unload "${PLIST_PATH}" >/dev/null 2>&1 || true
  launchctl load "${PLIST_PATH}"

  echo "Installed macOS launchd job at ${PLIST_PATH}"
  echo "It will run every day at 2:00 AM local time."
else
  CRON_ENTRY="0 2 * * * cd ${PROJECT_ROOT} && npm run improve >> ${LOG_DIR}/nightly-improve.log 2>&1"
  EXISTING_CRONTAB="$(crontab -l 2>/dev/null || true)"

  if grep -Fq "${CRON_ENTRY}" <<<"${EXISTING_CRONTAB}"; then
    echo "Cron job already installed."
    exit 0
  fi

  {
    printf "%s\n" "${EXISTING_CRONTAB}"
    printf "%s\n" "${CRON_ENTRY}"
  } | crontab -

  echo "Installed cron job for 2:00 AM local time."
fi
