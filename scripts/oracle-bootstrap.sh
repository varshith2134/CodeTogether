#!/usr/bin/env bash
# First-run setup for a fresh Ubuntu 22.04+ Oracle Cloud (Ampere A1) instance.
# Run once on the server:  bash scripts/oracle-bootstrap.sh
set -euo pipefail

if [ "$(id -u)" -eq 0 ]; then
  echo "Run as the regular user (e.g. ubuntu), not root; the script uses sudo." >&2
  exit 1
fi

echo "[1/3] Installing Docker..."
if ! command -v docker >/dev/null 2>&1; then
  # The convenience script can fail on older Ubuntu (e.g. 20.04) when it pulls
  # packages newer repositories don't carry; fall back to the core set.
  curl -fsSL https://get.docker.com | sudo sh || true
fi
if ! command -v docker >/dev/null 2>&1; then
  echo "     Convenience script did not complete; installing core packages directly."
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y \
    docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
sudo usermod -aG docker "$USER"
echo "     Added $USER to the docker group (use sudo or re-login for it to apply)."
sudo systemctl enable --now docker

echo "[2/3] Opening instance firewall ports 80/443..."
# OCI Ubuntu images end the INPUT chain with a REJECT; inserting accept rules at
# the top works regardless of how many rules precede that REJECT (and differs
# between the ipv4 and ipv6 chains).
for port in 80 443; do
  sudo iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null || \
    sudo iptables -I INPUT 1 -m state --state NEW -p tcp --dport "$port" -j ACCEPT
  if command -v ip6tables >/dev/null 2>&1; then
    sudo ip6tables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null || \
      sudo ip6tables -I INPUT 1 -m state --state NEW -p tcp --dport "$port" -j ACCEPT
  fi
done
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y iptables-persistent >/dev/null
sudo netfilter-persistent save

echo "[3/3] Reminder: also open TCP 80 and 443 in the OCI Security List / NSG."
echo
echo "Done. Next: copy the project here (.env included), then run"
echo "  docker compose -f docker-compose.prod.yml up -d --build"
