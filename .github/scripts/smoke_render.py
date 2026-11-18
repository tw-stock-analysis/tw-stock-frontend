"""Verify Render's port, HTTPS upstream, URI, Origin and secure cookie handling."""

import argparse
import json
import os
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import ProxyHandler, Request, build_opener
from uuid import uuid4


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image")
    args = parser.parse_args()
    name = "twstock-render-" + uuid4().hex[:10]
    upstream, frontend = name + "-api", name + "-web"
    endpoint = "unix:///var/run/docker.sock"
    env = {
        k: v
        for k, v in os.environ.items()
        if k
        not in {
            "DOCKER_HOST",
            "DOCKER_CONTEXT",
            "DOCKER_TLS",
            "DOCKER_TLS_VERIFY",
            "DOCKER_CERT_PATH",
        }
    }

    def docker(*command, check=True):
        result = subprocess.run(
            ["docker", "--host=" + endpoint, *command],
            capture_output=True,
            text=True,
            env=env,
            timeout=120,
        )
        if check and result.returncode:
            raise RuntimeError(result.stderr)
        return result

    opener = build_opener(ProxyHandler({}))
    with tempfile.TemporaryDirectory(prefix="twstock-render-proxy-") as directory:
        root = Path(directory)
        subprocess.run(
            [
                "openssl",
                "req",
                "-x509",
                "-nodes",
                "-newkey",
                "rsa:2048",
                "-days",
                "1",
                "-subj",
                "/CN=backend.test",
                "-addext",
                "subjectAltName=DNS:backend.test",
                "-keyout",
                str(root / "server.key"),
                "-out",
                str(root / "server.crt"),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        response_body = json.dumps(
            {
                "host": "$http_host",
                "uri": "$request_uri",
                "origin": "$http_origin",
                "csrf": "$http_x_csrf_protection",
                "scheme": "$http_x_forwarded_proto",
            },
            separators=(",", ":"),
        )
        (root / "nginx.conf").write_text(
            """server {
 listen 443 ssl;
 server_name backend.test;
 ssl_certificate /test/server.crt;
 ssl_certificate_key /test/server.key;
 location /api/ {
  default_type application/json;
  add_header Set-Cookie '__Host-session=test-only; Path=/; Secure; HttpOnly; SameSite=Lax';
  return 200 '__RESPONSE_JSON__';
 }
}""".replace("__RESPONSE_JSON__", response_body)
        )
        try:
            docker("network", "create", name)
            docker(
                "run",
                "-d",
                "--name",
                upstream,
                "--network",
                name,
                "--network-alias",
                "backend.test",
                "--mount",
                f"type=bind,src={root},dst=/test,readonly",
                "--mount",
                f"type=bind,src={root / 'nginx.conf'},dst=/etc/nginx/conf.d/default.conf,readonly",
                "nginx:stable-alpine",
            )
            docker(
                "run",
                "-d",
                "--name",
                frontend,
                "--network",
                name,
                "-p",
                "127.0.0.1::12345",
                "-e",
                "PORT=12345",
                "-e",
                "BACKEND_ORIGIN=https://backend.test",
                "--mount",
                f"type=bind,src={root / 'server.crt'},"
                "dst=/etc/ssl/certs/ca-certificates.crt,readonly",
                args.image,
            )
            published = docker("port", frontend, "12345/tcp").stdout.strip().rsplit(":", 1)[1]
            base = "http://127.0.0.1:" + published
            deadline = time.monotonic() + 30
            while True:
                try:
                    with opener.open(base + "/healthz", timeout=3) as response:
                        if response.status == 200:
                            break
                except (OSError, URLError):
                    pass
                if time.monotonic() > deadline:
                    raise RuntimeError("Render Nginx did not become ready")
                time.sleep(0.25)
            for path in ("/", "/login", "/learn", "/practice", "/stocks/2330"):
                with opener.open(base + path, timeout=3) as response:
                    assert response.status == 200 and b'<div id="root"></div>' in response.read()
                    assert response.headers["Cache-Control"] == "no-cache"
            request = Request(
                base + "/api/v1/proxy-test?code=2330&day=2026-11-06",
                headers={"Origin": "https://frontend.test", "X-CSRF-Protection": "1"},
            )
            with opener.open(request, timeout=5) as response:
                result = json.load(response)
                assert result == {
                    "host": "backend.test",
                    "uri": "/api/v1/proxy-test?code=2330&day=2026-11-06",
                    "origin": "https://frontend.test",
                    "csrf": "1",
                    "scheme": "https",
                }, result
                cookie = response.headers["Set-Cookie"]
                assert "__Host-session=" in cookie and "Secure" in cookie and "HttpOnly" in cookie
                assert "Domain=" not in cookie and "no-store" in response.headers["Cache-Control"]
            try:
                opener.open(base + "/assets/missing.js", timeout=3)
                raise AssertionError("Missing assets must not return SPA HTML")
            except HTTPError as error:
                assert error.code == 404
            print(
                "Render proxy smoke passed: custom PORT, verified TLS/SNI, upstream Host, "
                "exact URI, Origin/CSRF, secure host-only cookie and SPA routes"
            )
        finally:
            docker("rm", "-f", frontend, upstream, check=False)
            docker("network", "rm", name, check=False)


if __name__ == "__main__":
    main()
