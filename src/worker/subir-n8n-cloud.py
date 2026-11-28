#!/usr/bin/env python3
"""Sube el flujo de La Arena a n8n Cloud con la API pública.
- Crea (o reutiliza) dos credenciales: la clave de Gemini y la clave compartida del Worker.
- Quita los webhooks abiertos de desarrollo (mascota-*): en la nube solo quedan los protegidos (arena-*).
- Crea o actualiza el flujo y lo activa.
Las claves se leen del Llavero de macOS; nunca se imprimen.
Uso: python3 subir-n8n-cloud.py https://laarena.app.n8n.cloud ruta/al/flujo.json
"""
import json, subprocess, sys, urllib.request, urllib.error

def llavero(servicio, cuenta='la-arena'):
    return subprocess.check_output(['security', 'find-generic-password', '-a', cuenta, '-s', servicio, '-w']).decode().strip()

BASE = sys.argv[1].rstrip('/')
FLUJO = sys.argv[2]
API_KEY = llavero('la-arena n8n cloud api key')
NOMBRE = 'La Arena (producción)'

def api(metodo, ruta, cuerpo=None):
    req = urllib.request.Request(BASE + '/api/v1' + ruta, method=metodo, data=json.dumps(cuerpo).encode() if cuerpo is not None else None,
                                 headers={'X-N8N-API-KEY': API_KEY, 'Content-Type': 'application/json', 'Accept': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            t = r.read().decode()
            return json.loads(t) if t else {}
    except urllib.error.HTTPError as e:
        raise SystemExit(f'{metodo} {ruta} → {e.code}: {e.read().decode()[:300]}')

def credencial(nombre, valor_header, valor):
    existentes = api('GET', '/credentials?limit=250').get('data', []) if True else []
    for c in existentes:
        if c.get('name') == nombre:
            return {'id': c['id'], 'name': nombre}
    c = api('POST', '/credentials', {'name': nombre, 'type': 'httpHeaderAuth', 'data': {'name': valor_header, 'value': valor}})
    return {'id': c['id'], 'name': nombre}

try:
    cred_gemini = credencial('Gemini API (x-goog-api-key)', 'x-goog-api-key', llavero('Gemini API key (hackathon)', 'hackathon-mascota'))
except SystemExit:
    raise
cred_worker = credencial('Arena: clave del Worker', 'x-arena-secret', llavero('la-arena n8n shared secret'))
print('credenciales listas:', cred_gemini['name'], '·', cred_worker['name'])

w = json.load(open(FLUJO))
abiertos = {n['name'] for n in w['nodes'] if n['type'] == 'n8n-nodes-base.webhook' and not n['parameters'].get('path', '').startswith('arena-')}
nodos = [n for n in w['nodes'] if n['name'] not in abiertos]
for n in nodos:
    cr = n.get('credentials', {}).get('httpHeaderAuth')
    if cr:
        n['credentials']['httpHeaderAuth'] = cred_worker if cr.get('name') == 'Arena: clave del Worker' else cred_gemini
conexiones = {k: v for k, v in w['connections'].items() if k not in abiertos}
print('webhooks abiertos quitados:', len(abiertos), '· nodos que suben:', len(nodos))

cuerpo = {'name': NOMBRE, 'nodes': nodos, 'connections': conexiones, 'settings': {'executionOrder': 'v1'}}
previo = next((x for x in api('GET', '/workflows?limit=250').get('data', []) if x.get('name') == NOMBRE), None)
if previo:
    if previo.get('active'):
        api('POST', f"/workflows/{previo['id']}/deactivate")
    wf = api('PUT', f"/workflows/{previo['id']}", cuerpo)
else:
    wf = api('POST', '/workflows', cuerpo)
api('POST', f"/workflows/{wf['id']}/activate")
print('flujo activo:', wf['id'])
print('webhooks de producción:')
for n in nodos:
    if n['type'] == 'n8n-nodes-base.webhook':
        print('  ', BASE + '/webhook/' + n['parameters']['path'])
