#!/bin/bash

# Claude Code UI Background Management Script
# Usage: ./manage.sh [start|stop|restart|status|logs]

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$SCRIPT_DIR/.claude-ui.pid"
LOG_FILE="$SCRIPT_DIR/logs/claude-ui.log"
ENV_FILE="$SCRIPT_DIR/.env"

# Create logs directory if it doesn't exist
mkdir -p "$SCRIPT_DIR/logs"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[MANAGE]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# Function to check if the service is running
is_running() {
    if [ -f "$PID_FILE" ]; then
        local pid=$(cat "$PID_FILE")
        if ps -p "$pid" > /dev/null 2>&1; then
            return 0
        else
            rm -f "$PID_FILE"
            return 1
        fi
    fi
    return 1
}

# Function to get the port from .env file
get_port() {
    if [ -f "$ENV_FILE" ]; then
        grep -E "^PORT=" "$ENV_FILE" | cut -d'=' -f2 | tr -d '"' | tr -d "'" || echo "3001"
    else
        echo "3001"
    fi
}

# Function to start the service
start_service() {
    local mode="${1:-dev}"

    if is_running; then
        print_warning "Claude Code UI is already running (PID: $(cat "$PID_FILE"))"
        return 0
    fi

    if [ "$mode" = "production" ]; then
        print_status "Starting Claude Code UI in production mode..."
    else
        print_status "Starting Claude Code UI..."
    fi

    # Check if node_modules exists
    if [ ! -d "$SCRIPT_DIR/node_modules" ]; then
        print_status "Installing dependencies..."
        cd "$SCRIPT_DIR"
        npm install
    fi

    # Build the application for production mode
    if [ "$mode" = "production" ]; then
        print_status "Building application for production..."
        cd "$SCRIPT_DIR"
        npm run build
    fi

    # Start the service in background
    cd "$SCRIPT_DIR"
    if [ "$mode" = "production" ]; then
        NODE_ENV=production nohup npm run start > "$LOG_FILE" 2>&1 &
    else
        nohup npm run server > "$LOG_FILE" 2>&1 &
    fi
    local pid=$!

    # Save PID
    echo "$pid" > "$PID_FILE"

    # Wait a moment to check if it started successfully
    sleep 2
    if is_running; then
        local port=$(get_port)
        if [ "$mode" = "production" ]; then
            print_success "Claude Code UI started successfully in production mode (PID: $pid)"
        else
            print_success "Claude Code UI started successfully (PID: $pid)"
        fi
        print_status "Access it at: http://localhost:$port"
        print_status "Logs: $LOG_FILE"
    else
        print_error "Failed to start Claude Code UI"
        print_error "Check logs: $LOG_FILE"
        rm -f "$PID_FILE"
        exit 1
    fi
}

# Function to stop the service
stop_service() {
    if ! is_running; then
        print_warning "Claude Code UI is not running"
        return 0
    fi

    local pid=$(cat "$PID_FILE")
    print_status "Stopping Claude Code UI (PID: $pid)..."

    # Send SIGTERM first
    kill -TERM "$pid" 2>/dev/null || true

    # Wait up to 10 seconds for graceful shutdown
    local count=0
    while [ $count -lt 10 ] && is_running; do
        sleep 1
        count=$((count + 1))
    done

    # If still running, force kill
    if is_running; then
        print_warning "Force killing Claude Code UI..."
        kill -KILL "$pid" 2>/dev/null || true
        sleep 1
    fi

    if is_running; then
        print_error "Failed to stop Claude Code UI"
        exit 1
    else
        rm -f "$PID_FILE"
        print_success "Claude Code UI stopped successfully"
    fi
}

# Function to restart the service
restart_service() {
    print_status "Restarting Claude Code UI..."
    stop_service
    sleep 1
    start_service
}

# Function to show service status
show_status() {
    if is_running; then
        local pid=$(cat "$PID_FILE")
        local port=$(get_port)
        print_success "Claude Code UI is running (PID: $pid)"
        print_status "Access URL: http://localhost:$port"
        print_status "Logs: $LOG_FILE"

        # Show additional info
        local memory=$(ps -o pid,rss -p "$pid" --no-headers 2>/dev/null | awk '{print $2/1024 " MB"}' || echo "N/A")
        print_status "Memory Usage: $memory"

        # Show uptime
        local start_time=$(ps -o lstart -p "$pid" --no-headers 2>/dev/null | xargs || echo "N/A")
        print_status "Started: $start_time"
    else
        print_warning "Claude Code UI is not running"
        if [ -f "$PID_FILE" ]; then
            print_warning "Removing stale PID file"
            rm -f "$PID_FILE"
        fi
    fi
}

# Function to show logs
show_logs() {
    if [ -f "$LOG_FILE" ]; then
        print_status "Showing recent logs (Ctrl+C to exit):"
        echo "----------------------------------------"
        tail -f "$LOG_FILE"
    else
        print_warning "Log file not found: $LOG_FILE"
    fi
}

# Function to install dependencies
install_deps() {
    print_status "Installing dependencies..."
    cd "$SCRIPT_DIR"
    npm install
    print_success "Dependencies installed"
}

# Function to update the application
update_app() {
    print_status "Updating Claude Code UI..."
    cd "$SCRIPT_DIR"

    # Stop the service if running
    if is_running; then
        print_status "Stopping service for update..."
        stop_service
    fi

    # Pull latest changes
    git pull origin main

    # Install dependencies
    npm install

    # Build the application
    npm run build

    print_success "Update completed"
    print_status "Starting updated service..."
    start_service
}

# Function to show help
show_help() {
    echo "Claude Code UI Management Script"
    echo ""
    echo "Usage: $0 [COMMAND]"
    echo ""
    echo "Commands:"
    echo "  start       Start the Claude Code UI service (development mode)"
    echo "  start-prod  Start the Claude Code UI service (production mode)"
    echo "  stop        Stop the Claude Code UI service"
    echo "  restart     Restart the Claude Code UI service"
    echo "  status      Show service status and information"
    echo "  logs        Show and follow service logs"
    echo "  install     Install/update dependencies"
    echo "  update      Update the application from git"
    echo "  help        Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 start         # Start in development mode"
    echo "  $0 start-prod    # Start in production mode"
    echo "  $0 status        # Check if running"
    echo "  $0 logs          # View logs"
}

# Main script logic
case "${1:-help}" in
    start)
        start_service
        ;;
    start-prod)
        start_service "production"
        ;;
    stop)
        stop_service
        ;;
    restart)
        restart_service
        ;;
    status)
        show_status
        ;;
    logs)
        show_logs
        ;;
    install)
        install_deps
        ;;
    update)
        update_app
        ;;
    help|--help|-h)
        show_help
        ;;
    *)
        print_error "Unknown command: $1"
        show_help
        exit 1
        ;;
esac