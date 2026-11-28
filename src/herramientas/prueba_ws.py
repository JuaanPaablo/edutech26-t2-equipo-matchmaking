import asyncio,json,urllib.request,websockets,base64
def post(path,body):
    r=urllib.request.Request('http://localhost:5678/webhook/'+path,data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
    return json.loads(urllib.request.urlopen(r).read())
async def main():
    s=post('mascota-token',{'alumno':'prueba'})
    async with websockets.connect(s['ws_url']+'?access_token='+s['token'],max_size=None) as ws:
        await ws.send(json.dumps({'setup':{'model':'models/'+s['model']}}))
        audio=0; texto=''; tools=[]
        async def turno(t):
            nonlocal audio,texto
            await ws.send(json.dumps({'clientContent':{'turns':[{'role':'user','parts':[{'text':t}]}],'turnComplete':True}}))
            while True:
                m=json.loads(await asyncio.wait_for(ws.recv(),40))
                if 'setupComplete' in m: continue
                if 'toolCall' in m:
                    res=[]
                    for fc in m['toolCall']['functionCalls']:
                        tools.append(fc['name']); r=post('mascota-tool',{'alumno':'prueba','name':fc['name'],'args':fc.get('args',{})})
                        res.append({'id':fc['id'],'name':fc['name'],'response':r})
                    await ws.send(json.dumps({'toolResponse':{'functionResponses':res}})); continue
                sc=m.get('serverContent',{})
                for p in sc.get('modelTurn',{}).get('parts',[]):
                    if 'inlineData' in p: audio+=len(base64.b64decode(p['inlineData']['data']))
                if 'outputTranscription' in sc: texto+=sc['outputTranscription'].get('text','')
                if sc.get('turnComplete'): return
        m=json.loads(await asyncio.wait_for(ws.recv(),20)); print('primer mensaje:',list(m.keys()))
        await turno('Hola Pixel, soy prueba. ¿Qué sabes?')
        print('TURNO 1 →',texto.strip()[:300],'| audio',audio,'bytes | tools',tools); texto=''
        await turno('Te explico: la fotosíntesis es cuando las plantas usan la luz del sol, el agua y el dióxido de carbono para fabricar su alimento y soltar oxígeno.')
        print('TURNO 2 →',texto.strip()[:300],'| tools',tools)
asyncio.run(main())
