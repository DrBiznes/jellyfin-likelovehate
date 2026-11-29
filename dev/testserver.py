"""First-run setup and sample data for the local test server. Run through testserver.sh."""
import json
import secrets
import sys
import time
import urllib.request

command, dev, port = sys.argv[1], sys.argv[2], sys.argv[3]
base = f'http://127.0.0.1:{port}'


def call(path, body=None, method=None, token=None):
    auth = 'MediaBrowser Client="testserver", Device="testserver", DeviceId="testserver", Version="1"'
    if token:
        auth += f', Token="{token}"'
    request = urllib.request.Request(
        base + path,
        data=None if body is None else json.dumps(body).encode(),
        headers={'Authorization': auth, 'Content-Type': 'application/json'},
        method=method or ('GET' if body is None else 'POST'))
    with urllib.request.urlopen(request, timeout=60) as response:
        raw = response.read()
        return json.loads(raw) if raw[:1] in (b'[', b'{') else raw


def sign_in(name, password):
    return call('/Users/AuthenticateByName', {'Username': name, 'Pw': password})['AccessToken']


def items(token):
    return call('/Items?recursive=true&includeItemTypes=Movie,Series,Episode', token=token)['Items']


def setup():
    for _ in range(90):
        try:
            call('/Startup/Configuration')
            break
        except OSError:
            time.sleep(2)
    else:
        sys.exit('testserver: the server never offered its setup wizard')

    password = secrets.token_urlsafe(12)
    call('/Startup/Configuration', {'UICulture': 'en-US', 'MetadataCountryCode': 'US', 'PreferredMetadataLanguage': 'en'})
    call('/Startup/User')
    call('/Startup/User', {'Name': 'tester', 'Password': password})
    call('/Startup/Complete', method='POST')
    token = sign_in('tester', password)

    for name, kind, folder in [('Movies', 'movies', 'movies'), ('Shows', 'tvshows', 'shows')]:
        options = {'LibraryOptions': {
            'EnableRealtimeMonitor': False,
            'PathInfos': [{'Path': f'{dev}/media/{folder}'}],
            'TypeOptions': [{'Type': t, 'MetadataFetchers': [], 'ImageFetchers': []}
                            for t in ('Movie', 'Series', 'Season', 'Episode')]}}
        call(f'/Library/VirtualFolders?name={name}&collectionType={kind}&refreshLibrary=true', options, token=token)

    # Scan again once both libraries exist: the scans started above can find nothing
    time.sleep(5)
    call('/Library/Refresh', method='POST', token=token)

    # Written last, so an interrupted setup is not mistaken for a finished one
    with open(f'{dev}/test-password.txt', 'w') as file:
        file.write(password)
    print('testserver: setup finished, the library scan may take a few more seconds')


def seed():
    with open(f'{dev}/test-password.txt') as file:
        password = file.read()
    admin = sign_in('tester', password)
    for _ in range(60):
        movie = next((i for i in items(admin) if i['Type'] == 'Movie'), None)
        if movie:
            break
        time.sleep(2)
    else:
        sys.exit('testserver: no movie in the library, check dev/local/jellyfin-data/log')
    existing = {user['Name'] for user in call('/Users', token=admin)}

    # 1 = Like, 2 = Love, 3 = Hate
    for name, reaction in [('Sam', 2), ('Morgan', 3), ('Riley', 1)]:
        if name not in existing:
            call('/Users/New', {'Name': name, 'Password': password}, token=admin)
        call(f'/LikeLoveHate/React?itemId={movie["Id"]}&reaction={reaction}', method='POST',
             token=sign_in(name, password))
    print(f'testserver: added reactions to {movie["Name"]}')


{'setup': setup, 'seed': seed}[command]()
