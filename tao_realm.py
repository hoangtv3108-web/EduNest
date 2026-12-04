import json, copy

src = json.load(open('infra/keycloak/edunest-realm.json', encoding='utf-8'))

def harden(r):
    r['sslRequired'] = 'external'
    r['bruteForceProtected'] = True
    r['failureFactor'] = 5
    r['maxFailureWaitSeconds'] = 900
    r['minimumQuickLoginWaitSeconds'] = 60
    r['permanentLockout'] = False
    r['resetPasswordAllowed'] = True
    r['ssoSessionIdleTimeout'] = 28800
    r['ssoSessionMaxLifespan'] = 36000
    r['passwordPolicy'] = 'length(8) and notUsername'
    return r

# ---- Bản DEV: giữ localhost, bỏ đăng nhập mật khẩu trực tiếp ----
dev = harden(copy.deepcopy(src))
dev['resetPasswordAllowed'] = False  # máy dev không có SMTP
for c in dev['clients']:
    if c['clientId'] == 'edunest-web':
        c['directAccessGrantsEnabled'] = False
        c['redirectUris'] = ['http://localhost:3000/*', 'https://localhost:3443/*', 'http://localhost:5173/*']
        c['webOrigins'] = ['http://localhost:3000', 'https://localhost:3443', 'http://localhost:5173']
        c['attributes']['post.logout.redirect.uris'] = 'http://localhost:3000/*##https://localhost:3443/*##http://localhost:5173/*'
json.dump(dev, open('infra/keycloak/edunest-realm.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=4)

# ---- Bản PROD: giá trị nhạy cảm lấy từ biến môi trường (.env) ----
prod = harden(copy.deepcopy(src))
prod['smtpServer'] = {
    'host': '${SMTP_HOST}', 'port': '${SMTP_PORT}', 'from': '${SMTP_FROM}',
    'fromDisplayName': 'EduNest', 'auth': 'true', 'starttls': 'true',
    'user': '${SMTP_USER}', 'password': '${SMTP_PASSWORD}',
}
for c in prod['clients']:
    if c['clientId'] == 'edunest-web':
        c['directAccessGrantsEnabled'] = False
        c['redirectUris'] = ['${APP_URL}/*']
        c['webOrigins'] = ['${APP_URL}']
        c['attributes']['post.logout.redirect.uris'] = '${APP_URL}/*'
    if c['clientId'] == 'edunest-backend':
        c['secret'] = '${KC_BACKEND_CLIENT_SECRET}'
json.dump(prod, open('infra/keycloak/edunest-realm.prod.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=4)

print('Xong: đã tạo edunest-realm.json (dev) và edunest-realm.prod.json (prod)')