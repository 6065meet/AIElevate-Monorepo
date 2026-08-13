#!/usr/bin/env python3
"""
Mock webserver for testing ProductSetup API endpoints during service degradation.

This server simulates the behavior when the main data service is unavailable:
- Returns 503 Service Unavailable for most endpoints (simulating service outage)
- Provides working ProductSetup endpoints to allow basic system status checks

Endpoints that return 200 OK:
- GET /data/api/v1/product-setup/status → ProductSetupStatusResponseSchema
- GET /data/api/v1/product-setup/config → ProductSetupConfigResponseSchema

All other endpoints return 503 with retry-after headers.

Usage:
  EMAIL=admin@ailevate.com python scripts/unavailable-fake-service.py [port]

Environment Variables:
  EMAIL - Required. Admin email address for the config response.
"""

import http.server
import socketserver
from http import HTTPStatus
import json
from urllib.parse import urlparse
import socket
import os
import sys


class ServiceUnavailableHandler(http.server.BaseHTTPRequestHandler):
    """HTTP request handler that always returns 503 Service Unavailable."""

    def do_GET(self):
        """Handle GET requests."""
        parsed_path = urlparse(self.path)

        # Special handling for product setup status endpoint
        if parsed_path.path == "/data/api/v1/product-setup/status":
            self.send_status_response()
        elif parsed_path.path == "/data/api/v1/product-setup/config":
            self.send_config_response()
        else:
            self.send_error_response()

    def do_POST(self):
        """Handle POST requests."""
        self.send_error_response()

    def do_PUT(self):
        """Handle PUT requests."""
        self.send_error_response()

    def do_DELETE(self):
        """Handle DELETE requests."""
        self.send_error_response()

    def do_PATCH(self):
        """Handle PATCH requests."""
        self.send_error_response()

    def do_HEAD(self):
        """Handle HEAD requests."""
        self.send_error_response()

    def do_OPTIONS(self):
        """Handle OPTIONS requests."""
        self.send_error_response()

    def send_status_response(self):
        """Send a 200 OK response for the product setup status endpoint."""
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-type", "application/json")
        self.end_headers()

        status_response = {
            "elastic_connected": True,
            "has_config": True,
            "hosts": [],
            "bootstrap_status": "complete",
            "bootstrap_error": None,
            "elastic_reconnect_error": None,
            "egress_ip": None,
        }

        self.wfile.write(json.dumps(status_response, indent=2).encode("utf-8"))

    def send_config_response(self):
        """Send a 200 OK response for the product setup config endpoint."""
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-type", "application/json")
        self.end_headers()

        config_response = {
            "source": "akv",
            "admin_email": os.environ["EMAIL"],
            "config": {
                "host": "https://elasticsearch.ailevate.staging.local:9200",
                "basic_user": "elastic",
                "ca_certs": "/etc/ssl/certs/ca-certificates.crt",
                "verify_certs": True,
                "request_timeout": 30,
            },
        }

        self.wfile.write(json.dumps(config_response, indent=2).encode("utf-8"))

    def send_error_response(self):
        """Send a 503 Service Unavailable response."""
        self.send_response(HTTPStatus.SERVICE_UNAVAILABLE)
        self.send_header("Content-type", "application/json")
        self.send_header("Retry-After", "60")  # Suggest retry after 60 seconds
        self.end_headers()

        error_response = {"status": "es_connection_lost"}

        self.wfile.write(json.dumps(error_response, indent=2).encode("utf-8"))

    def log_message(self, format, *args):
        """Override to customize logging format."""
        print(f"[503 Server] {self.address_string()} - {format % args}")


class ReusableTCPServer(socketserver.TCPServer):
    """TCP Server that allows address reuse."""

    allow_reuse_address = True

    def server_bind(self):
        """Bind the server with SO_REUSEADDR option."""
        self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        super().server_bind()


def run_server(port=8000):
    """Run the 503 server on the specified port."""
    try:
        with ReusableTCPServer(("", port), ServiceUnavailableHandler) as httpd:
            print(f"🚀 ProductSetup Mock Server running on port {port}")
            print(f"📍 Base URL: http://localhost:{port}")
            print("✅ Status endpoint: GET /data/api/v1/product-setup/status")
            print("⚙️  Config endpoint: GET /data/api/v1/product-setup/config")
            print(f"📧 Admin email: {os.environ['EMAIL']}")
            print("🛑 All other endpoints return 503 Service Unavailable")
            print("\nPress Ctrl+C to stop the server")
            httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n✋ Server stopped.")
    except OSError as e:
        print(f"❌ Error starting server: {e}")
        print(f"Port {port} might already be in use. Try a different port.")


if __name__ == "__main__":
    # Check for required EMAIL environment variable
    if "EMAIL" not in os.environ:
        print("❌ Error: EMAIL environment variable is required but not set.")
        print("\n📝 The EMAIL variable is used in the ProductSetup config response.")
        print("Please set it before running the script:")
        print("  EMAIL=admin@ailevate.com python scripts/unavailable-fake-service.py")
        print(
            "  EMAIL=admin@ailevate.com python scripts/unavailable-fake-service.py 8080"
        )
        sys.exit(1)

    # Allow custom port via command line argument
    port = 8000
    if len(sys.argv) > 1:
        try:
            port = int(sys.argv[1])
        except ValueError:
            print("Invalid port number. Using default port 8000.")

    run_server(port)
