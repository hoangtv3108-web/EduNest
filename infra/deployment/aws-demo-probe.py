import http.client
import ipaddress
import json
import socket
import ssl
import sys
import urllib.parse
import urllib.request


DIRECT = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def internal(mode, address):
    ip = ipaddress.IPv4Address(address)
    if not ip.is_private or ip.is_loopback or ip.is_link_local:
        raise ValueError("Expected a private container address")
    if mode == "backend":
        with DIRECT.open(f"http://{ip}:8080/actuator/health", timeout=4) as response:
            assert json.load(response)["status"] == "UP"
        return
    root = f"http://{ip}:8080"
    body = urllib.parse.urlencode({"grant_type": "client_credentials", "client_id": "edunest-backend",
                                  "client_secret": sys.stdin.read().rstrip("\r\n")}).encode()
    try:
        with DIRECT.open(root + "/realms/edunest/protocol/openid-connect/token", body, timeout=8) as response:
            token = json.load(response)["access_token"]
    except urllib.error.HTTPError as exc:
        sys.exit(f"Client credentials token request failed with HTTP {exc.code}")
    request = urllib.request.Request(root + "/admin/realms/edunest/users?max=1",
                                     headers={"Authorization": "Bearer " + token})
    try:
        with DIRECT.open(request, timeout=8) as response:
            assert response.status == 200 and isinstance(json.load(response), list)
    except urllib.error.HTTPError as exc:
        sys.exit(f"Service account Admin REST request failed with HTTP {exc.code}")
    print("PASS: edunest-backend service account Admin REST access")


def https(ca):
    context = ssl.create_default_context(cafile=ca)
    app, auth = "app.edunest.test", "auth.edunest.test"

    def get(host, path):
        connection = http.client.HTTPConnection(host, timeout=10)
        connection.sock = context.wrap_socket(socket.create_connection(("127.0.0.1", 443), timeout=10),
                                              server_hostname=host)
        with connection.sock:
            connection.request("GET", path)
            response = connection.getresponse()
            return response.status, response.read(512 * 1024)

    assert get(app, "/")[0] == 200, "frontend HTTPS"
    status, metadata = get(auth, "/realms/edunest/.well-known/openid-configuration")
    assert status == 200 and json.loads(metadata)["issuer"] == "https://auth.edunest.test/realms/edunest"
    assert get(app, "/api/hoc-vien?page=0")[0] == 401, "anonymous API"
    for path in ("/admin", "/admin/", "/realms/master", "/health/ready", "/metrics"):
        assert get(auth, path)[0] == 403, "private Keycloak paths"
    print("PASS: trusted HTTPS, frontend, issuer, anonymous API and private Keycloak paths")


if __name__ == "__main__":
    try:
        mode, target = sys.argv[1:]
        if mode == "https":
            https(target)
        elif mode in ("backend", "service-account"):
            internal(mode, target)
        else:
            raise ValueError("Unknown probe")
    except urllib.error.HTTPError as exc:
        sys.exit(f"{sys.argv[1]} verification failed with HTTP {exc.code}")
