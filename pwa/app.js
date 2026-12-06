(function(){
"use strict";
var KEY='winkel.messungen.v1';
var ax='y', mode='two', side='', sm=null, mag=9.81, haveData=false;
var A=null,B=null,zero=null,maxDev=0,result=null,items=[];
function $(id){return document.getElementById(id)}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function fmt(v){return (Math.round(v*10)/10).toFixed(1).replace('.',',')}

/* ---------- Speicher (nur dieses Gerät) ---------- */
function load(){
  try{ var r=localStorage.getItem(KEY); items = r?JSON.parse(r):[]; }catch(e){ items=[]; }
  if(!Array.isArray(items)) items=[];
}
function save(){
  try{ localStorage.setItem(KEY, JSON.stringify(items)); }
  catch(e){ alertBox('Speichern nicht möglich – der Browserspeicher ist voll oder gesperrt.'); }
}
function alertBox(msg){ var e=$('gateErr'); e.classList.remove('hide'); e.textContent=msg; }

/* ---------- Sensor ---------- */
function angle(){
  if(!sm) return null;
  var m=Math.sqrt(sm.x*sm.x+sm.y*sm.y+sm.z*sm.z);
  if(!m) return null;
  var c=(ax==='x'?sm.x:ax==='y'?sm.y:sm.z)/m;
  return Math.acos(Math.max(-1,Math.min(1,c)))*180/Math.PI;
}
function onMotion(e){
  var a=e.accelerationIncludingGravity;
  if(!a||a.x===null||a.x===undefined) return;
  sm = sm ? {x:sm.x+0.18*(a.x-sm.x), y:sm.y+0.18*(a.y-sm.y), z:sm.z+0.18*(a.z-sm.z)} : {x:a.x,y:a.y,z:a.z};
  mag=Math.sqrt(a.x*a.x+a.y*a.y+a.z*a.z);
  haveData=true;
}
function onOrient(e){
  if(e.beta===null&&e.gamma===null) return;
  var b=(e.beta||0)*Math.PI/180, gm=(e.gamma||0)*Math.PI/180;
  var v={x:-Math.sin(gm)*9.81, y:Math.sin(b)*Math.cos(gm)*9.81, z:Math.cos(b)*Math.cos(gm)*9.81};
  sm = sm ? {x:sm.x+0.25*(v.x-sm.x), y:sm.y+0.25*(v.y-sm.y), z:sm.z+0.25*(v.z-sm.z)} : v;
  mag=9.81; haveData=true;
}
function average(cb){
  var n=0,s=0,t=setInterval(function(){var a=angle(); if(a!==null){s+=a;n++;}},50);
  setTimeout(function(){clearInterval(t); cb(n?s/n:null);},700);
}

/* ---------- Anzeige ---------- */
function render(){
  var a=angle();
  $('val').innerHTML=(a===null?'--':fmt(a))+'<small>°</small>';
  var still=Math.abs(mag-9.81)<1.2;
  $('stab').dataset.s=still?'ruhig':'bewegt';
  $('stab').textContent=still?'ruhig':'bewegt – kurz still halten';
  var s='Neigung gegen die Senkrechte';
  if(mode==='rom'&&zero!==null&&a!==null){
    var d=Math.abs(a-zero); if(d>maxDev) maxDev=d;
    s='Aus der Nullstellung: '+fmt(d)+'° · größter Ausschlag '+fmt(maxDev)+'°';
  } else if(mode==='two'&&A!==null&&B===null){
    s='Lage 1: '+fmt(A)+'° – jetzt Lage 2 anlegen';
  }
  $('sub').textContent=s;
}
function setStep(){
  var c=$('capBtn'), st=$('step');
  if(mode==='two'){
    if(A===null){c.textContent='Lage 1 übernehmen'; st.textContent='Gerät an das erste Segment anlegen und still halten.';}
    else if(B===null){c.textContent='Lage 2 übernehmen'; st.textContent='Gerät an das zweite Segment anlegen und still halten.';}
    else {c.textContent='Neue Messung'; st.textContent='Fertig. Ergebnis unten, zum Sichern „Messung speichern“.';}
  } else {
    if(zero===null){c.textContent='Nullstellung übernehmen'; st.textContent='Gerät am bewegten Segment, Ausgangsstellung halten.';}
    else {c.textContent='Messung festhalten'; st.textContent='Jetzt bewegen, dann festhalten.';}
  }
  $('saveBtn').disabled=!result;
}
function showResult(){
  var r=$('res');
  if(!result){r.classList.add('hide'); r.innerHTML=''; return;}
  r.classList.remove('hide');
  r.innerHTML='<div class="n">'+fmt(result.v)+'°</div><div class="alt">'+esc(result.note)+'</div>';
}
function reset(){A=null;B=null;zero=null;maxDev=0;result=null;showResult();setStep();render();}

/* ---------- Liste ---------- */
function dayLabel(iso){
  var d=new Date(iso), t=new Date(), y=new Date(Date.now()-864e5);
  var same=function(a,b){return a.toDateString()===b.toDateString()};
  if(same(d,t)) return 'Heute';
  if(same(d,y)) return 'Gestern';
  return d.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});
}
function renderList(){
  var ul=$('items'); ul.innerHTML='';
  $('empty').classList.toggle('hide', items.length>0);
  var last=null;
  items.slice().reverse().forEach(function(it,i){
    var idx=items.length-1-i, d=dayLabel(it.ts);
    if(d!==last){ var h=document.createElement('li'); h.className='day'; h.style.borderBottom='0'; h.textContent=d; ul.appendChild(h); last=d; }
    var li=document.createElement('li');
    var time=new Date(it.ts).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
    var nm=(it.label||'ohne Angabe')+(it.side?' '+(it.side==='re'?'rechts':'links'):'');
    li.innerHTML='<span class="t"><b>'+esc(nm)+'</b><span>'+time+' · '+(it.mode==='rom'?'Bewegungsausmaß':'Zwei Lagen')+'</span></span>'+
                 '<span class="v">'+fmt(it.v)+'°</span><button class="x" aria-label="Löschen">×</button>';
    li.querySelector('.x').onclick=function(){ items.splice(idx,1); save(); renderList(); };
    ul.appendChild(li);
  });
}
function csv(){
  var rows=[['Datum','Uhrzeit','Gelenk/Bewegung','Seite','Messart','Wert_Grad']];
  items.forEach(function(it){
    var d=new Date(it.ts);
    rows.push([d.toLocaleDateString('de-DE'), d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}),
      it.label||'', it.side==='re'?'rechts':it.side==='li'?'links':'', it.mode==='rom'?'Bewegungsausmass':'Zwei Lagen', fmt(it.v)]);
  });
  return rows.map(function(r){return r.map(function(c){return '"'+String(c).replace(/"/g,'""')+'"'}).join(';')}).join('\r\n');
}

/* ---------- Bedienung ---------- */
document.querySelectorAll('.tabs [data-tab]').forEach(function(b){
  b.onclick=function(){
    document.querySelectorAll('.tabs [data-tab]').forEach(function(o){o.setAttribute('aria-pressed','false')});
    b.setAttribute('aria-pressed','true');
    var m=b.dataset.tab==='mess';
    $('viewMess').classList.toggle('hide', !m || !haveData);
    $('gate').classList.toggle('hide', !m || haveData);
    $('viewListe').classList.toggle('hide', m);
    if(!m) renderList();
  };
});
document.querySelectorAll('.seg [data-ax]').forEach(function(b){
  b.onclick=function(){
    document.querySelectorAll('.seg [data-ax]').forEach(function(o){o.setAttribute('aria-pressed','false')});
    b.setAttribute('aria-pressed','true'); ax=b.dataset.ax; reset();
  };
});
document.querySelectorAll('.seg [data-mode]').forEach(function(b){
  b.onclick=function(){
    document.querySelectorAll('.seg [data-mode]').forEach(function(o){o.setAttribute('aria-pressed','false')});
    b.setAttribute('aria-pressed','true'); mode=b.dataset.mode; reset();
  };
});
document.querySelectorAll('.chips [data-side]').forEach(function(b){
  b.onclick=function(){
    document.querySelectorAll('.chips [data-side]').forEach(function(o){o.setAttribute('aria-pressed','false')});
    b.setAttribute('aria-pressed','true'); side=b.dataset.side;
  };
});
$('resetBtn').onclick=reset;
$('capBtn').onclick=function(){
  var btn=this, old=btn.textContent;
  if(mode==='two'&&A!==null&&B!==null){ reset(); return; }
  if(mode==='rom'&&zero!==null){
    result={v:maxDev, note:'Bewegungsausmaß aus der Nullstellung, größter Ausschlag.'};
    zero=null; maxDev=0; showResult(); setStep(); return;
  }
  btn.disabled=true; btn.textContent='messe …';
  average(function(a){
    btn.disabled=false;
    if(a===null){ btn.textContent=old; return; }
    if(mode==='two'){
      if(A===null){ A=a; }
      else { var d=Math.abs(a-A); result={v:d, note:'Lage 1 '+fmt(A)+'° · Lage 2 '+fmt(a)+'° · Gegenwinkel '+fmt(180-d)+'°'}; B=a; }
    } else { zero=a; maxDev=0; }
    showResult(); setStep();
  });
};
$('saveBtn').onclick=function(){
  if(!result) return;
  items.push({ts:new Date().toISOString(), label:$('label').value.trim(), side:side, mode:mode, v:result.v});
  save(); this.disabled=true; this.textContent='Gespeichert ✓';
  var self=this; setTimeout(function(){self.textContent='Messung speichern'; setStep();},1200);
};
$('clearBtn').onclick=function(){
  if(!items.length) return;
  if(this.dataset.armed){ items=[]; save(); renderList(); delete this.dataset.armed; this.textContent='Alle Messungen löschen'; return; }
  this.dataset.armed='1'; this.textContent='Wirklich alle löschen? Nochmal tippen';
  var self=this; setTimeout(function(){ delete self.dataset.armed; self.textContent='Alle Messungen löschen'; },4000);
};
$('copyBtn').onclick=function(){
  var txt=csv(); if(!txt) return;
  if(navigator.clipboard) navigator.clipboard.writeText(txt).then(function(){
    var b=$('copyBtn'); b.textContent='Kopiert ✓'; setTimeout(function(){b.textContent='Kopieren'},1200);
  }).catch(function(){});
};
$('csvBtn').onclick=function(){
  if(!items.length) return;
  var blob=new Blob(['﻿'+csv()],{type:'text/csv;charset=utf-8'});
  var a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='winkelmessungen-'+new Date().toISOString().slice(0,10)+'.csv';
  document.body.appendChild(a); a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href); a.remove();},500);
};

$('gateBtn').onclick=function(){
  var btn=this; btn.disabled=true; btn.textContent='…';
  function start(denied){
    if(window.DeviceMotionEvent) window.addEventListener('devicemotion',onMotion);
    if(window.DeviceOrientationEvent) window.addEventListener('deviceorientation',onOrient);
    setTimeout(function(){
      if(!haveData){
        btn.disabled=false; btn.textContent='Nochmal versuchen';
        alertBox(denied
          ? 'Der Zugriff auf Bewegung und Ausrichtung wurde abgelehnt. In den Einstellungen erlauben und die App neu starten.'
          : 'Es kommen keine Sensordaten. Die App muss über HTTPS geladen sein, und das Gerät braucht einen Lagesensor (Laptops haben meist keinen).');
        return;
      }
      $('gate').classList.add('hide'); $('viewMess').classList.remove('hide');
      setInterval(render,100); setStep();
    },900);
  }
  if(window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission==='function'){
    DeviceMotionEvent.requestPermission().then(function(st){start(st!=='granted')}).catch(function(){start(true)});
  } else start(false);
};

load(); renderList();
if('serviceWorker' in navigator) window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){})});
})();
