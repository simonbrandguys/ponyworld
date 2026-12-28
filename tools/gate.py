# Lägger en enkel lösenordsspärr på testsidan i docs/ och ber sökmotorer att hålla sig borta.
# Spärren körs i webbläsaren och stoppar bara nyfikna besökare: filerna går fortfarande att hämta direkt.
# Kör: python3 tools/gate.py docs <lösenord>
import sys, os, hashlib, re
root, pw = sys.argv[1], sys.argv[2]
h = hashlib.sha256(('ponyworld:' + pw).encode()).hexdigest()
js = """// Enkel lösenordsspärr för testsidan. Inte ett riktigt skydd.
(function(){
  var H='%s', K='ponyworld.gate';
  try{ if(localStorage.getItem(K)===H) return; }catch(e){}
  var st=document.createElement('style'); st.textContent='html{background:#16291b}body{visibility:hidden}#pwgate{visibility:visible;position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:#16291b;font-family:system-ui,sans-serif}#pwgate form{background:#fff;border-radius:18px;padding:26px;display:flex;flex-direction:column;gap:12px;width:min(320px,86vw)}#pwgate h1{font-size:22px;margin:0;color:#16291b}#pwgate input{font-size:18px;padding:12px;border-radius:10px;border:2px solid #cfd8cf}#pwgate button{font-size:18px;font-weight:800;padding:12px;border:0;border-radius:10px;background:#f0b429;color:#2b1d00}#pwgate p{margin:0;color:#b3261e;font-size:14px;min-height:18px}';
  document.documentElement.appendChild(st);
  function hex(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return ('0'+x.toString(16)).slice(-2)}).join('')}
  function show(){
    var d=document.createElement('div'); d.id='pwgate'; d.innerHTML='<form><h1>Ponyworld test</h1><input type="password" id="pwgate-in" placeholder="L\\u00f6senord / Password" autocomplete="off" autofocus><button>OK</button><p></p></form>';
    document.body.appendChild(d);
    d.querySelector('form').addEventListener('submit',function(e){ e.preventDefault();
      crypto.subtle.digest('SHA-256',new TextEncoder().encode('ponyworld:'+d.querySelector('input').value)).then(function(b){
        if(hex(b)===H){ try{localStorage.setItem(K,H)}catch(e){} location.reload(); } else d.querySelector('p').textContent='Fel l\\u00f6senord / Wrong password'; }); });
  }
  if(document.body) show(); else document.addEventListener('DOMContentLoaded',show);
})();
""" % h
open(os.path.join(root, 'gate.js'), 'w').write(js)
n = 0
for d, _, fs in os.walk(root):
    for f in fs:
        if not f.endswith('.html'): continue
        p = os.path.join(d, f); s = open(p).read(); rel = os.path.relpath(root, d).replace('\\', '/')
        tag = '<meta name="robots" content="noindex,nofollow"><script src="%s/gate.js"></script>' % rel
        if 'gate.js' in s: continue
        s = re.sub(r'(<head[^>]*>)', lambda m: m.group(1) + tag, s, count=1); open(p, 'w').write(s); n += 1
open(os.path.join(root, 'robots.txt'), 'w').write('User-agent: *\nDisallow: /\n')
print(n, 'sidor spärrade')
