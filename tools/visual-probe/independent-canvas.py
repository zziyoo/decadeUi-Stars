"""Browser-level renderer smoke test; needs Python playwright and a Chromium binary.
CHROMIUM_EXECUTABLE=/path/to/chromium python tools/visual-probe/independent-canvas.py
Serves only this checkout over loopback. The repository's real card effects double as test skins.
"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import threading,functools,json,os
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[2]
h='''<!DOCTYPE html><meta charset=utf-8><style>body{margin:0;width:800px;height:480px;background:#161b21}.player,.card{position:relative;display:inline-block;width:120px;height:180px}.dynamic-wrap,.animation-player{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#decadeUI-canvas{width:800px;height:480px}</style><script type="importmap">{"imports":{"noname":"/stub.mjs"}}</script><script src="/src/libs/spine.js"></script><script>window.documentZoom=1;window.decadeUIPath='/'; window.decadeUI={bodySensor:{addListener(){}},config:{},get:{bodySize:()=>({width:800,height:480})}};</script><main id=arena></main>'''
js='''async () => {
const {AnimationPlayer:AP}=await import('/src/animation/AnimationPlayer.js'),{AnimationPlayerPool:Pool}=await import('/src/animation/AnimationPlayerPool.js'),{playerPlayDynamic:play,playerStopDynamic:stop}=await import('/src/overrides/player/dynamic-skin.js');
const asset='/assets/animation/', first='effect_heisha',second='effect_hongsha',chosen='effect_shan';
function host(cls){const a=document.createElement('div');a.className=cls;arena.appendChild(a);if(cls==='player'){a.$dynamicWrap=document.createElement('div');a.$dynamicWrap.className='dynamic-wrap'}return a}
const actors=[host('player'),host('player')], cards=[host('card'),host('card'),host('card')], pool=new Pool(2,asset),screen=new AP(asset,document.body,'decadeUI-canvas');
const stats=new Map(), raw=AP.prototype.render;
AP.prototype.render=function(ts){raw.call(this,ts);const gl=this.gl;if(!this.running||!gl)return;const st=stats.get(this)||{frames:0,visible:0,max:0};stats.set(this,st);st.frames++;if(st.frames>3&&st.max>5&&(st.frames%5))return;const pix=new Uint8Array(this.canvas.width*this.canvas.height*4);gl.readPixels(0,0,this.canvas.width,this.canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pix);let n=0;for(let i=0;i<pix.length;i+=4){if(pix[i+3]>8&&Math.max(pix[i],pix[i+1],pix[i+2])>8)n++}if(n)st.visible++;st.max=Math.max(n,st.max)};
async function wait(fn,msg){for(let i=0;i<180;i++){if(fn())return;await new Promise(r=>setTimeout(r,40))}throw Error(msg+' '+JSON.stringify([...stats.values()]))}
const load=(p,name)=>new Promise((yes,no)=>p.loadSpine(name,'skel',yes,()=>no(Error('load '+name))));
const effect=(name)=>({name,loop:true,scale:.35});
play.call(actors[0],effect(first));play.call(actors[1],effect(second));
await Promise.all(pool.animations.map(x=>load(x,chosen)).concat(load(screen,'effect_tao')));
pool.playSpineTo(cards[0],effect(chosen));pool.playSpineTo(cards[1],effect(chosen));screen.playSpine(effect('effect_tao'));
const [p1,p2]=actors.map(a=>a.dynamic.renderer),[c1,c2]=cards.map(c=>c._ap),all=[p1,p2,c1,c2,screen];
await wait(()=>all.every(v=>stats.get(v)?.max>5),'initial rendering');
function assert(v,desc){if(!v)throw Error(desc)}assert(new Set(all.map(v=>v.gl)).size===5,'distinct contexts');assert(actors.every((a,i)=>a.dynamic.canvas.parentNode===a.$dynamicWrap&&a.$dynamicWrap.parentNode===a),'local attachment');assert(c1.canvas.parentNode===cards[0]&&c2.canvas.parentNode===cards[1]&&screen.canvas.parentNode===document.body,'cards/fullscreen');
const initial=all.map(v=>({...stats.get(v)}));
stop.call(actors[0]);assert(!actors[0].$dynamicWrap.isConnected&&actors[1].$dynamicWrap.isConnected,'stop one only');
await wait(()=>!p1.running,'actor stops');const before=stats.get(p1).frames;play.call(actors[0],effect(second));
await wait(()=>stats.get(p1)?.frames>before+2&&p1.hasSpine(second)&&p1.running,'skin replay');
assert(actors[0].dynamic.renderer===p1&&actors[1].dynamic.renderer===p2,'identity on skin switch');
c1.stopSpineAll();await wait(()=>!c1.running,'card returns');pool.playSpineTo(cards[2],effect(chosen));assert(cards[2]._ap===c1&&!cards[0].querySelector('canvas')&&cards[1].contains(c2.canvas),'pool reuse');
return {contexts:5,initial,cardReuse:true,actorSwap:true,fullscreen:screen.canvas.id,globalCanvases:document.querySelectorAll('body > canvas').length}
}'''
class H(SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path=='/fixture':return self.serve(h,'text/html')
  if self.path=='/stub.mjs':return self.serve('export const lib={}, game={}, ui={}, get={}, ai={}, _status={};','text/javascript')
  if self.path.startswith('/assets/dynamic/'):self.path=self.path.replace('/assets/dynamic/','/assets/animation/',1)
  return super().do_GET()
 def serve(self,s,m):b=s.encode();self.send_response(200);self.send_header('Content-Type',m);self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
 def log_message(self,fmt,*args):
  if len(args)>1 and str(args[1])!='200':print('HTTP',args,flush=True)
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(base)))
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE') or None,args=['--disable-dev-shm-usage','--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':800,'height':480})
 p.on('pageerror',lambda e:print('PAGE',e,flush=True))
 p.on('console',lambda m:print('CONSOLE',m.type,m.text,flush=True) if m.type=='error' else None)
 p.goto('http://127.0.0.1:'+str(server.server_port)+'/fixture')
 print(json.dumps({'browser':b.version,'evidence':p.evaluate(js)},ensure_ascii=False),flush=True)
 b.close()
