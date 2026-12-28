// Enkel lösenordsspärr för testsidan. Inte ett riktigt skydd.
(function(){
  var H='1ee6fe55cbcaff7b001c8d01a52f6c2ad89dc8d2207daa92357785c245b97bff', K='ponyworld.gate';
  try{ if(localStorage.getItem(K)===H) return; }catch(e){}
  var st=document.createElement('style'); st.textContent='html{background:#16291b}body{visibility:hidden}#pwgate{visibility:visible;position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:#16291b;font-family:system-ui,sans-serif}#pwgate form{background:#fff;border-radius:18px;padding:26px;display:flex;flex-direction:column;gap:12px;width:min(320px,86vw)}#pwgate h1{font-size:22px;margin:0;color:#16291b}#pwgate input{font-size:18px;padding:12px;border-radius:10px;border:2px solid #cfd8cf}#pwgate button{font-size:18px;font-weight:800;padding:12px;border:0;border-radius:10px;background:#f0b429;color:#2b1d00}#pwgate p{margin:0;color:#b3261e;font-size:14px;min-height:18px}';
  document.documentElement.appendChild(st);
  function hex(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return ('0'+x.toString(16)).slice(-2)}).join('')}
  function show(){
    var d=document.createElement('div'); d.id='pwgate'; d.innerHTML='<form><h1>Ponyworld test</h1><input type="password" id="pwgate-in" placeholder="L\u00f6senord / Password" autocomplete="off" autofocus><button>OK</button><p></p></form>';
    document.body.appendChild(d);
    d.querySelector('form').addEventListener('submit',function(e){ e.preventDefault();
      crypto.subtle.digest('SHA-256',new TextEncoder().encode('ponyworld:'+d.querySelector('input').value)).then(function(b){
        if(hex(b)===H){ try{localStorage.setItem(K,H)}catch(e){} location.reload(); } else d.querySelector('p').textContent='Fel l\u00f6senord / Wrong password'; }); });
  }
  if(document.body) show(); else document.addEventListener('DOMContentLoaded',show);
})();
