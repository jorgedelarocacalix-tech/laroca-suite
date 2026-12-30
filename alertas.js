// Alertas al celular (push) para todo el que usa el CRM. Lo cargan la Suite y el CRM.
// - Sin permiso todavía: pantalla grande que lo pide en cada entrada hasta activarlo.
// - Con permiso: en cada entrada vuelve a registrar el aparato (si la suscripción se perdió, se repara sola).
(function () {
  var URL_ = 'https://ixskgawbpwwxdjnkiixt.supabase.co';
  var KEY = 'sb_publishable_-JUaSYPPkq8n4wJIKPtXGw_XMyj3EE7';
  var VAPID = 'BM28xwjhBEAKMLFRjq-Wb8RDIRu6o6Sds3DWUHF7ULXEaAsVEmlzQc_Bglr1mM9uGXN_LtUwmj1394ZV4OIyRws';
  var registrado = {};
  function b64(b) { var p = '='.repeat((4 - b.length % 4) % 4), r = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
  function soporta() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  async function registrar(id) {
    var reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    if (!reg.active) await new Promise(function (ok, mal) {
      var w = reg.installing || reg.waiting; if (!w || reg.active) return ok();
      var t = setTimeout(function () { mal(new Error('El celular tardó demasiado; intenta otra vez')); }, 15000);
      w.addEventListener('statechange', function () { if (w.state === 'activated') { clearTimeout(t); ok(); } });
    });
    var sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID) });
    var j = sub.toJSON();
    var r = await fetch(URL_ + '/rest/v1/rpc/push_agregar_rol', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY },
      body: JSON.stringify({ p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_label: navigator.userAgent.slice(0, 60), p_rol: 'crm:' + id }) });
    if (!r.ok) throw new Error('No se pudo guardar (' + r.status + ')');
    registrado[id] = true;
  }
  function cerrar() { var o = document.getElementById('alertas-ov'); if (o) o.remove(); }
  function pantalla(id) {
    if (document.getElementById('alertas-ov')) return;
    var ios = /iPhone|iPad|iPod/.test(navigator.userAgent), ok = soporta(), bloq = ok && Notification.permission === 'denied';
    var txt = !ok ? (ios ? 'En iPhone: abre esta página en Safari, toca <b>Compartir</b> → <b>Agregar a inicio</b>. Luego entra desde el ícono CaliFon y toca Activar.' : 'Este navegador no permite alertas. Entra con <b>Google Chrome</b>.')
      : bloq ? (ios ? 'Están bloqueadas. Ve a <b>Ajustes → Notificaciones → CaliFon</b> y actívalas.' : 'Están bloqueadas. Toca el ícono a la izquierda de la dirección → <b>Permisos → Notificaciones → Permitir</b> y vuelve a entrar.')
      : 'Tu celular te avisará cuando un cliente escriba o esté esperando respuesta. Toca <b>Activar</b> y luego <b>Permitir</b>.';
    var o = document.createElement('div'); o.id = 'alertas-ov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.style.cssText = 'position:fixed;inset:0;z-index:9000;background:rgba(10,15,35,.82);display:flex;align-items:center;justify-content:center;padding:18px;font-family:system-ui,sans-serif';
    o.innerHTML = '<div style="background:#fff;color:#141d38;border-radius:18px;padding:26px 22px;max-width:380px;width:100%;text-align:center;box-sizing:border-box">'
      + '<div style="font-size:46px">🔔</div><div style="font-size:20px;font-weight:800;margin:6px 0 10px">Activa las alertas de clientes</div>'
      + '<div style="font-size:15px;line-height:1.45">' + txt + '</div><div id="alertas-err" role="status" style="color:#b23a30;font-size:13px;min-height:18px;margin:10px 0 4px"></div>'
      + (ok && !bloq ? '<button id="alertas-si" style="width:100%;background:#16a34a;color:#fff;border:0;border-radius:12px;padding:15px;font-size:17px;font-weight:800;cursor:pointer">Activar</button>' : '')
      + '<button id="alertas-no" style="margin-top:10px;background:none;border:0;color:#5d6680;font-size:13px;padding:10px;cursor:pointer">Ahora no (te lo pediré al volver a entrar)</button></div>';
    document.body.appendChild(o);
    document.getElementById('alertas-no').onclick = function () { try { sessionStorage.setItem('alertas_luego_' + id, '1'); } catch (e) {} cerrar(); };
    var si = document.getElementById('alertas-si');
    if (si) si.onclick = function () {
      var err = document.getElementById('alertas-err'); si.disabled = true; si.textContent = 'Activando…'; err.textContent = '';
      // El permiso va primero: en iPhone solo se puede pedir directo desde el toque.
      Promise.resolve(Notification.requestPermission()).then(function (p) {
        if (p === 'denied') { cerrar(); pantalla(id); return; }
        if (p !== 'granted') throw new Error('Falta tocar Permitir');
        return registrar(id).then(function () { o.firstChild.innerHTML = '<div style="font-size:46px">✅</div><div style="font-size:19px;font-weight:800;margin-top:8px">Alertas activadas</div>'; setTimeout(cerrar, 1500); });
      }).catch(function (e) { si.disabled = false; si.textContent = 'Activar'; err.textContent = e.message; });
    };
  }
  // forzar = la persona tocó el botón 🔔 Alertas
  window.alertasPedir = function (codigo, forzar) {
    var id = String(codigo || '').toLowerCase(); if (!id) return;
    if (soporta() && Notification.permission === 'granted') {
      if (registrado[id] && !forzar) return;
      if (registrado[id] === undefined || forzar) { registrado[id] = false; return registrar(id).then(function () { cerrar(); return true; }).catch(function (e) { delete registrado[id]; console.error('Alertas:', e.message); if (forzar) throw e; }); }
      return;
    }
    var luego = false; try { luego = sessionStorage.getItem('alertas_luego_' + id) === '1'; } catch (e) {}
    if (forzar || !luego) pantalla(id);
  };
})();
