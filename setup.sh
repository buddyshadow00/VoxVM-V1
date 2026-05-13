#!/usr/bin/env bash
set -e

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'
log()  { echo -e "${GREEN}[VoxVM]${NC} $*"; }
warn() { echo -e "${YELLOW}[VoxVM]${NC} $*"; }
err()  { echo -e "${RED}[VoxVM]${NC} $*"; exit 1; }

echo -e "${CYAN}"
echo "  ██╗   ██╗ ██████╗ ██╗  ██╗██╗   ██╗███╗   ███╗"
echo "  ██║   ██║██╔═══██╗╚██╗██╔╝██║   ██║████╗ ████║"
echo "  ██║   ██║██║   ██║ ╚███╔╝ ██║   ██║██╔████╔██║"
echo "  ╚██╗ ██╔╝██║   ██║ ██╔██╗ ╚██╗ ██╔╝██║╚██╔╝██║"
echo "   ╚████╔╝ ╚██████╔╝██╔╝ ██╗ ╚████╔╝ ██║ ╚═╝ ██║"
echo "    ╚═══╝   ╚═════╝ ╚═╝  ╚═╝  ╚═══╝  ╚═╝     ╚═╝"
echo -e "${NC}"
log "VPS Management Panel — Setup Script"
echo ""

# ── 1. Node.js 24 ────────────────────────────────────────────────────────────
NODE_VER=$(node -e 'process.stdout.write(process.version.slice(1).split(".")[0])' 2>/dev/null || echo "0")
if ! command -v node &>/dev/null || [[ "$NODE_VER" -lt 22 ]]; then
  log "Installing Node.js 24 via nvm..."
  export NVM_DIR="$HOME/.nvm"
  if [ ! -d "$NVM_DIR" ]; then
    curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
  fi
  # shellcheck disable=SC1090
  source "$NVM_DIR/nvm.sh"
  nvm install 24
  nvm use 24
  nvm alias default 24
else
  log "Node.js $(node --version) already installed."
  # Make sure nvm is loaded if it exists
  export NVM_DIR="$HOME/.nvm"
  [ -s "$NVM_DIR/nvm.sh" ] && source "$NVM_DIR/nvm.sh"
fi

# ── 2. pnpm ──────────────────────────────────────────────────────────────────
if ! command -v pnpm &>/dev/null; then
  log "Installing pnpm..."
  npm install -g pnpm@latest
else
  log "pnpm $(pnpm --version) already installed."
fi

# ── 3. PostgreSQL ────────────────────────────────────────────────────────────
start_postgres() {
  # Try multiple methods — some work in containers, some in VMs
  if command -v pg_ctlcluster &>/dev/null; then
    local version cluster
    version=$(pg_lsclusters -h 2>/dev/null | awk 'NR==1{print $1}')
    cluster=$(pg_lsclusters -h 2>/dev/null | awk 'NR==1{print $2}')
    if [ -n "$version" ] && [ -n "$cluster" ]; then
      pg_ctlcluster "$version" "$cluster" start 2>/dev/null || true
      return
    fi
  fi
  if command -v service &>/dev/null; then
    service postgresql start 2>/dev/null || true
    return
  fi
  if command -v systemctl &>/dev/null; then
    systemctl start postgresql 2>/dev/null || true
    return
  fi
  # Last resort: start as postgres user directly
  if id postgres &>/dev/null; then
    su -c "pg_ctl start -D /var/lib/postgresql/data" - postgres 2>/dev/null || \
    su -c "pg_ctl start -D /var/lib/pgsql/data" - postgres 2>/dev/null || true
  fi
}

wait_for_postgres() {
  local tries=0
  while ! sudo -u postgres psql -c "SELECT 1" &>/dev/null 2>&1; do
    tries=$((tries + 1))
    if [ $tries -ge 15 ]; then
      err "PostgreSQL did not start after 15 seconds. Try: sudo service postgresql start"
    fi
    sleep 1
  done
}

if ! command -v psql &>/dev/null; then
  log "Installing PostgreSQL..."
  if command -v apt-get &>/dev/null; then
    sudo apt-get update -qq
    sudo apt-get install -y -qq postgresql postgresql-contrib
  elif command -v dnf &>/dev/null; then
    sudo dnf install -y postgresql-server postgresql-contrib
    sudo postgresql-setup --initdb 2>/dev/null || true
  elif command -v pacman &>/dev/null; then
    sudo pacman -Sy --noconfirm postgresql
    sudo -u postgres initdb -D /var/lib/postgres/data 2>/dev/null || true
  else
    err "Cannot detect package manager. Install PostgreSQL manually then re-run."
  fi
fi

log "Starting PostgreSQL..."
start_postgres
log "Waiting for PostgreSQL to be ready..."
wait_for_postgres
log "PostgreSQL is ready."

# ── 4. Create database + user ────────────────────────────────────────────────
DB_NAME="voxvm"
DB_USER="voxvm"
DB_PASS="voxvm$(openssl rand -hex 8)"

log "Setting up database..."
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='$DB_USER'" | grep -q 1; then
  sudo -u postgres psql -c "CREATE USER $DB_USER WITH PASSWORD '$DB_PASS';"
else
  # Update password in case it changed
  sudo -u postgres psql -c "ALTER USER $DB_USER WITH PASSWORD '$DB_PASS';"
fi
if ! sudo -u postgres psql -lqt | cut -d\| -f1 | grep -qw "$DB_NAME"; then
  sudo -u postgres psql -c "CREATE DATABASE $DB_NAME OWNER $DB_USER;"
fi
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE $DB_NAME TO $DB_USER;" 2>/dev/null || true
sudo -u postgres psql -d "$DB_NAME" -c "GRANT ALL ON SCHEMA public TO $DB_USER;" 2>/dev/null || true

DATABASE_URL="postgresql://$DB_USER:$DB_PASS@localhost:5432/$DB_NAME"
SESSION_SECRET=$(openssl rand -hex 32)

# ── 5. Clone repo (skip if already inside it) ────────────────────────────────
if [ ! -f "pnpm-workspace.yaml" ]; then
  log "Cloning VoxVM..."
  git clone https://github.com/buddyshadow00/VoxVM-V1.git voxvm
  cd voxvm
fi

# ── 6. Write .env ────────────────────────────────────────────────────────────
cat > .env <<EOF
DATABASE_URL=$DATABASE_URL
SESSION_SECRET=$SESSION_SECRET
EOF
log ".env written."

# ── 7. Install dependencies ──────────────────────────────────────────────────
log "Installing dependencies (this may take a minute)..."
pnpm install

# ── 8. Push DB schema ────────────────────────────────────────────────────────
log "Pushing database schema..."
DATABASE_URL="$DATABASE_URL" pnpm --filter @workspace/db run push

# ── 9. Start services ────────────────────────────────────────────────────────
log "Starting VoxVM..."
echo ""

# Load .env for child processes
export DATABASE_URL SESSION_SECRET

# API server
PORT=8080 BASE_PATH=/api pnpm --filter @workspace/api-server run dev &
API_PID=$!

sleep 3

# Frontend
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/voxvm run dev &
FRONTEND_PID=$!

echo ""
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}  VoxVM is running!${NC}"
echo ""
echo -e "  Frontend  →  ${GREEN}http://localhost:5173${NC}"
echo -e "  API       →  ${GREEN}http://localhost:8080/api${NC}"
echo ""
echo -e "  Username: ${YELLOW}admin${NC}"
echo -e "  Password: ${YELLOW}admin123${NC}"
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "  Press ${RED}Ctrl+C${NC} to stop."
echo ""

trap "kill $API_PID $FRONTEND_PID 2>/dev/null; echo ''; log 'Stopped.'" INT TERM
wait
