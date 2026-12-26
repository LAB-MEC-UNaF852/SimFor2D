{
const $=i=>document.getElementById(i),D=globalThis.DATOS,M=motorInundacion(),{w,h}=D,N=w*h,KM2=D.dx*D.dy/1e6;
const b=s=>{const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u};
const z=Int32Array.from(new Uint16Array(b(D.z).buffer)),mk=b(D.m),ed=b(D.ed);
const rio=mk.map(v=>v&1),muro=mk.map(v=>v>>1&1);
const f=(v,k=2)=>v.toFixed(k).replace('.',','),ent=v=>Math.round(v).toLocaleString('es-AR');
const E=globalThis.ESTADO,HOY=E.altura,FECHA=E.fecha;
const INI={mm:100,horas:6,escurre:60,caudal:.7,nivel:HOY,cero:47.3,corona:11.7,margen:1,dif:1,costa:11,manning:.05,ancho:2};
const V={...INI};const CAPAS={calles:['Calles',1],barrios:['Barrios',1],riachos:['Riachos',1],bombas:['Bombas',1],hospital:['Salud',1],escuela:['Escuelas',0],seguridad:['Policía y bomberos',0],campo:['Observación de campo',1]};
let lagunas='foto',tono='hoy',modo='con',con,sin,T,vista={x:0,y:0,k:1},punto=null;

// ---- mapa por altura
const cota=H=>Math.round((H+V.cero)*100-D.base);
// Paseo costanero: terraplen sobre la traza de OpenStreetMap, con la altura elegida. En el puente sobre el
// riacho Formosa el terreno queda como esta y el agua pasa por debajo.
const COSTA=new Set(),PUENTE=[[410.6,194.5],[412.9,193.7]];
for(const[,c,n]of D.calles){if(n!=='Avenida Costanera'||c.some((v,i)=>i%2?v<185||v>210:v<381||v>455))continue;
  let a=null;for(let i=2;i<c.length;i+=2)for(let t=0;t<=1;t+=.05){const x=c[i-2]+(c[i]-c[i-2])*t|0,y=c[i-1]+(c[i+1]-c[i-1])*t|0;
    for(const[p,q]of a&&a[0]!==x&&a[1]!==y?[[x,a[1]],[x,y]]:[[x,y]])if(p<411||p>412)COSTA.add(q*w+p);a=[x,y]}}
const z0=z.slice(),barrera=soloCorona=>{for(const i of COSTA)z[i]=Math.max(z0[i],cota(V.costa));con=M.umbrales(w,h,z,rio,muro,cota(V.corona));if(soloCorona!==true)sin=M.umbrales(w,h,z,rio)};
barrera();
const umbral=()=>modo==='sin'?sin:con;
// Lagunas del lado protegido: nivel que las conecta con la laguna grande de San José Obrero, sin pasar la defensa.
// 'foto': tamano que se ve en Sentinel-2 el 23/12/2026. 'dif': supuesto, tantos metros por debajo del rio.
const LAG=M.umbrales(w,h,z,mk.map((_,i)=>i===270*w+396?1:0),muro,2000),NLAG=6.2;
const nivelLaguna=()=>lagunas==='foto'?NLAG:Math.max(NLAG,V.nivel-V.dif),hayLaguna=i=>modo==='con'&&V.nivel<V.corona&&!rio[i]&&!muro[i]&&LAG[i]<cota(nivelLaguna());

// ---- rotura: grilla de 60 m
const W=w>>1,H2=h>>1,n2=W*H2,zg=new Float64Array(n2),mg=new Uint8Array(n2),eg=new Uint16Array(n2),pg=new Uint8Array(n2);
for(let y=0;y<H2;y++)for(let x=0;x<W;x++){const a=y*W+x;let s=0;for(const i of[0,1,w,w+1]){const c=2*y*w+2*x+i;s+=z0[c];mg[a]|=muro[c];eg[a]+=ed[c];if(mk[c]&8)pg[a]=1}zg[a]=s/4}
const vec=(i)=>{const x=i%W;return[x?i-1:-1,x<W-1?i+1:-1,i-W,i+W<n2?i+W:-1].filter(j=>j>=0)};
let centro=null,sim=null,anda=false,gasto=0,fijoG=null,brecha=[];
centro=[189,158]; // ejemplo: borde oeste de San José Obrero, con terreno bajo adentro
function armar(){
  parar();sim=null;gasto=0;brecha=[];
  const c=cota(V.nivel);fijoG=new Uint8Array(n2);
  for(let i=0;i<n2;i++){if(mg[i])continue;const a=(i/W|0)*2*w+(i%W)*2;let k=0;for(const j of[0,1,w,w+1])if(con[a+j]<c)k++;fijoG[i]=k>1?1:0}
  let m=-1,dm=25;
  for(let i=0;i<n2;i++)if(mg[i]){const v=vec(i);if(!v.some(j=>fijoG[j])||!v.some(j=>!fijoG[j]&&!mg[j]))continue;const r=Math.hypot(i%W-centro[0],(i/W|0)-centro[1]);if(r<dm){dm=r;m=i}}
  if(m<0){$('ayuda').textContent='A esta altura el río no toca la defensa cerca de ese punto. Probá con otro lugar o más altura.';$('correr').disabled=true;return}
  $('ayuda').textContent='Rotura hipotética, no un aviso. Tocá la defensa para elegir otro punto.';$('correr').disabled=false;
  brecha=[m];for(let q=0;q<brecha.length&&brecha.length<V.ancho;q++)for(const j of vec(brecha[q]))if(mg[j]&&!brecha.includes(j)&&brecha.length<V.ancho)brecha.push(j);
  const mu=mg.slice(),zz=Float64Array.from(zg,v=>(v+D.base)/100);
  for(const i of COSTA){const a=(i/w>>1)*W+(i%w>>1);zz[a]=Math.max(zz[a],V.costa+V.cero)}
  for(const i of brecha){mu[i]=0;zz[i]=Math.min(...vec(i).filter(j=>!mg[j]).map(j=>zz[j]),zz[i])}
  sim=M.crearInundacion({w:W,h:H2,dx:D.dx*2,dy:D.dy*2,z:zz,fijo:fijoG,muro:mu,nivel:V.nivel+V.cero,n:V.manning});ponerBombas();
}
function parar(){anda=false;$('correr').textContent=sim&&sim.t?'Seguir':'Iniciar'}
function cuadro(){
  if(!anda)return;const t0=performance.now(),e0=sim.entro,s0=sim.t;
  while(performance.now()-t0<45&&sim.t-s0<900)sim.paso(60);
  gasto=(sim.entro-e0)/(sim.t-s0);
  if(sim.t>=120*3600){parar();$('correr').disabled=true;$(modo==='lluvia'?'ayuda2':'ayuda').textContent='Fin de la simulación: 5 días.'}
  pintarAgua();numeros();dibujar();if(anda)requestAnimationFrame(cuadro);
}

// ---- bombas: nombres de prensa y Vialidad; ubicacion aproximada, sobre la defensa mas cercana a esa referencia
const BOMBAS=[['Laguna Siam',-58.19822,-26.20349],['Lote 4',-58.15558,-26.19564],['9 de Julio',-58.169679,-26.197228],['San Agustín',-58.16231,-26.16154],['La Floresta',-58.18153,-26.15506],['San Juan 1',-58.20043,-26.16143],['San Juan Bautista',-58.21337,-26.2036],['Ejército (RIM 29)',-58.16845,-26.16697]].map(([n,lo,la])=>({n,on:true,x:(lo-D.borde.w)/(D.borde.e-D.borde.w)*W,y:(D.borde.n-la)/(D.borde.n-D.borde.s)*H2}));
const dentro=new Uint8Array(n2);
{const s=[110*W+150];dentro[s[0]]=1;while(s.length)for(const j of vec(s.pop()))if(!dentro[j]&&!mg[j]){dentro[j]=1;s.push(j)}
for(const q of BOMBAS){let m=-1,dm=1e9;for(let i=0;i<n2;i++)if(mg[i]){const r=Math.hypot(i%W-q.x,(i/W|0)-q.y);if(r<dm&&vec(i).some(j=>dentro[j])){dm=r;m=i}}
  q.muro=m;let c=-1;for(let i=0;i<n2;i++)if(dentro[i]&&Math.hypot(i%W-m%W,(i/W|0)-(m/W|0))<5&&(c<0||zg[i]<zg[c]))c=i;
  q.celdas=[c,...vec(c).filter(j=>dentro[j])]}}
const ponerBombas=()=>{if(sim)sim.bombas=BOMBAS.filter(q=>q.on).map(q=>({celdas:q.celdas,q:V.caudal}))};
function armarLluvia(){
  parar();sim=null;gasto=0;brecha=[];fijoG=new Uint8Array(n2);$('correr').disabled=false;
  $('ayuda2').textContent=V.nivel>=V.corona?'A esta altura el río pasa por encima de la defensa: bombear no alcanza.':'Compuertas cerradas: el agua de lluvia solo sale por las bombas. La lluvia es un ejemplo, no un pronóstico.';
  if(V.nivel>=V.corona){$('correr').disabled=true;return}
  const v=V.mm/1000*V.escurre/100/(V.horas*3600);
  sim=M.crearInundacion({w:W,h:H2,dx:D.dx*2,dy:D.dy*2,z:Float64Array.from(zg,q=>(q+D.base)/100),fijo:fijoG,muro:dentro.map(q=>1-q),nivel:0,n:V.manning,lluvia:t=>t<V.horas*3600?v:0});ponerBombas();
}

// ---- dibujo
const MUROS=[];for(let i=0;i<N;i++)if(muro[i])MUROS.push(i);
const cv=$('mapa'),g=cv.getContext('2d'),fondo=document.createElement('canvas'),agua=document.createElement('canvas');
fondo.width=agua.width=w;fondo.height=agua.height=h;
let P,fondoSel=1;const FOTOS=[];const foto=k=>{const d=globalThis.SATELITE[k];if(d&&!FOTOS[k]){const i=FOTOS[k]=new Image();i.onload=()=>dibujar();i.src=d[1]}return FOTOS[k]};
let mw=0,mh=0;
const NOCHE={t0:[34,50,46],t1:[74,88,80],rio:[104,88,70],a:[[70,130,170],[60,150,215],[110,185,245],[185,225,255]],duda:[255,170,60],lag:[70,225,165],hoy:[38,104,214],suma:[70,214,255],calle:'rgba(255,255,255,.42)',txt:'#f2f6f4',halo:'rgba(10,20,18,.85)',def:'#ff7a70',cos:'#ffe08a',est:'#d3a6f5'};
const PROF=[.5,1,2];const color=d=>P.a[d<PROF[0]?0:d<PROF[1]?1:d<PROF[2]?2:3];
function pintarFondo(){
  P=NOCHE;const c=fondo.getContext('2d'),im=c.createImageData(w,h);
  for(let i=0;i<N;i++){const t=Math.max(0,Math.min(1,(z[i]-300)/900)),s=i%w&&i>=w?Math.max(-28,Math.min(28,(z[i]*2-z[i-1]-z[i-w])*.35)):0;
    for(let k=0;k<3;k++)im.data[4*i+k]=rio[i]?P.rio[k]:P.t0[k]+(P.t1[k]-P.t0[k])*t+s;im.data[4*i+3]=255}
  c.putImageData(im,0,0);
  leyenda();
}
function leyenda(){
  const rgb=a=>`rgb(${a})`,it=[...(fondoSel<0?[[rgb(P.rio),'Cauce']]:[]),...(tono==='hoy'?[[rgb(P.hoy),`Agua con ${f(HOY)} m (medido el ${FECHA})`],[rgb(P.suma),'Agua que se suma'+(modo==='rota'?' por más altura o por la rotura':modo==='lluvia'?' por más altura o por la lluvia':' si sube hasta la altura elegida')]]:[[rgb(P.a[0]),'Hasta 0,5 m de agua'],[rgb(P.a[1]),'0,5 a 1 m'],[rgb(P.a[2]),'1 a 2 m'],[rgb(P.a[3]),'Más de 2 m']]),...(modo==='con'?[[rgb(P.lag),lagunas==='foto'?'Laguna interna':'Laguna interna (supuesto)']]:[]),[rgb(P.duda),'Duda: agua si falla el margen'],[P.cos,'Costanera (aprox.)'],[P.def,'Defensa relevada'],[P.est,'Defensa supuesta']];
  $('ley').innerHTML=it.map(([c,t])=>`<span><i style="background:${c}"></i>${t}</span>`).join('');
}
function pintarAgua(){
  const c=agua.getContext('2d'),im=c.createImageData(w,h),q=im.data,n=cota(V.nivel),mg2=Math.round(V.margen*100),nh=cota(HOY),lagOn=modo==='con'&&V.nivel<V.corona,nl=cota(nivelLaguna());T=umbral();
  const pon=(i,a,o)=>{q[4*i]=a[0];q[4*i+1]=a[1];q[4*i+2]=a[2];q[4*i+3]=o};
  for(let i=0;i<N;i++){if(rio[i])continue;
    if(lagOn&&T[i]>=n&&LAG[i]<nl&&!muro[i])pon(i,P.lag,fondoSel<0?225:170);
    else if(T[i]<n)pon(i,tono==='hoy'?(T[i]<nh?P.hoy:P.suma):color((n-z[i])/100),fondoSel<0?225:185);
    else if((modo==='rota'||modo==='lluvia')&&sim){const x=i%w,y=i/w|0,a=(y>>1)*W+(x>>1),d=sim.d[a];if(d>(modo==='lluvia'?.15:.05)&&!fijoG[a]&&!(modo==='lluvia'&&!dentro[a]))pon(i,tono==='hoy'?P.suma:color(d),fondoSel<0?225:185)}
    else if(T[i]<n+mg2&&(i%w+(i/w|0))%3)pon(i,P.duda,fondoSel<0?150:105)}
  c.putImageData(im,0,0);
}
let cw=0,ch=0,esc=1;
function medir(){const r=Math.min(2,devicePixelRatio||1);cw=innerWidth;ch=innerHeight;cv.width=cw*r;cv.height=ch*r;esc=r;const as=w*D.dx/(h*D.dy);mw=Math.max(cw,ch*as);mh=mw/as}
const px=(x,y)=>[(x/w-vista.x)*vista.k*mw,(y/h-vista.y)*vista.k*mh];
let pend=0;const redibujar=()=>{if(!pend)pend=requestAnimationFrame(()=>{pend=0;dibujar()})};
function dibujar(){
  g.setTransform(esc,0,0,esc,0,0);g.clearRect(0,0,cw,ch);
  const[ox,oy]=px(0,0),a=mw*vista.k,b2=mh*vista.k,ft=foto(fondoSel);if(ft?.complete&&ft.naturalWidth){g.imageSmoothingEnabled=true;g.drawImage(ft,ox,oy,a,b2)}g.imageSmoothingEnabled=false;if(!ft)g.drawImage(fondo,ox,oy,a,b2);g.drawImage(agua,ox,oy,a,b2);
  g.save();g.beginPath();g.rect(ox,oy,a,b2);g.clip();g.strokeStyle=P.calle;if(CAPAS.calles[1])for(const[k,c]of D.calles){if((k===3||fondoSel>=0&&k===2)&&vista.k<2.5||k===2&&vista.k<1.5&&cw<600)continue;g.lineWidth=k===1?1.6:k===2?1:.6;g.beginPath();for(let i=0;i<c.length;i+=2){const p=px(c[i],c[i+1]);i?g.lineTo(...p):g.moveTo(...p)}g.stroke()}
  if(CAPAS.riachos[1]){g.strokeStyle=`rgb(${P.hoy})`;g.lineWidth=1.4;for(const[,c]of D.riachos){g.beginPath();for(let i=0;i<c.length;i+=2){const p=px(c[i],c[i+1]);i?g.lineTo(...p):g.moveTo(...p)}g.stroke()}}
  const cx=a/w,cy=b2/h;
  g.globalAlpha=modo==='sin'?.3:1;for(const i of MUROS){g.fillStyle=mk[i]&16?P.est:P.def;const p=px(i%w,i/w|0);g.fillRect(p[0],p[1],Math.max(1.6,cx),Math.max(1.6,cy))}g.globalAlpha=1;
  // costanera: seca mientras el rio no la pase; el puente se dibuja encima del agua
  {const seco=V.nivel<V.costa;g.fillStyle=P.cos;g.globalAlpha=seco?1:.35;for(const i of COSTA){const p=px(i%w,i/w|0);g.fillRect(p[0],p[1],Math.max(1.6,cx),Math.max(1.6,cy))}g.globalAlpha=1;
  const p=px(PUENTE[0][0],PUENTE[0][1]),q=px(PUENTE[1][0],PUENTE[1][1]);g.lineCap='butt';for(const[c,l]of[['#111',Math.max(5,cy*1.1)],['#fff',Math.max(2.5,cy*.6)]]){g.strokeStyle=c;g.lineWidth=l;g.beginPath();g.moveTo(...p);g.lineTo(...q);g.stroke()}}
  g.textAlign='center';g.lineJoin='round';
  const txt=(t,x,y,s)=>{g.font=`600 ${s}px system-ui,Segoe UI,sans-serif`;g.lineWidth=3.5;g.strokeStyle=P.halo;g.strokeText(t,x,y);g.fillStyle=P.txt;g.fillText(t,x,y)};
  const cajas=[],libre=(x,y,t,s)=>{const m=t.length*s*.28+4;if(cajas.some(c=>Math.abs(c[0]-x)<c[2]+m&&Math.abs(c[1]-y)<s+4))return false;cajas.push([x,y,m]);return true};
  const pon=(t,x,y,s)=>{const p=px(x,y);if(p[0]>0&&p[0]<cw&&p[1]>0&&p[1]<ch&&libre(...p,t,s))txt(t,...p,s)};
  if(modo==='rota'&&brecha.length){const i=brecha[0],p=px(2*(i%W)+1,2*(i/W|0)+1);g.beginPath();g.arc(...p,11,0,7);g.lineWidth=3;g.strokeStyle=P.halo;g.stroke();g.beginPath();g.arc(...p,9,0,7);g.strokeStyle=P.def;g.stroke();pon('Rotura',2*(i%W)+1,2*(i/W|0)-6/vista.k,14)}
  if(vista.k>1.4||cw>=500)pon('Paseo costanero',428,186,13);if(vista.k>1.4)pon('Puente (unos 12 m)',411.8,193.8+22/(mh*vista.k/h),13);pon('Formosa',330,195,cw<500?16:20);pon('Alberdi (PY)',463,262,14);pon('Río Paraguay',500,292,14);
  if(CAPAS.bombas[1])for(const q of BOMBAS){const p=px(2*(q.muro%W)+1,2*(q.muro/W|0)+1);if(p[0]<0||p[0]>cw||p[1]<0||p[1]>ch)continue;const l=cw<500?8:9;g.fillStyle=q.on?'#0b2f6b':'#777';g.strokeStyle='#fff';g.lineWidth=1.5;g.fillRect(p[0]-l,p[1]-l,2*l,2*l);g.strokeRect(p[0]-l,p[1]-l,2*l,2*l);g.fillStyle='#fff';g.font=`600 ${l*1.6}px system-ui,Segoe UI,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('B',p[0],p[1]+1);g.textBaseline='alphabetic';if(modo==='lluvia'&&cw>=500||vista.k>1.4)pon('Bomba '+q.n,2*(q.muro%W)+1,2*(q.muro/W|0)+1+(l+15)/(mh*vista.k/h),13)}
  puntos(pon);
  if(CAPAS.barrios[1]&&(cw>=500||vista.k>1.4))for(const n of(vista.k>1.4?D.barrios:D.barrios.filter(b=>['Laguna Siam','La Floresta','San Agustin','Bernardino Rivadavia','Nueva Formosa','Namqom','San Juan Bautista','Villa Hermosa'].includes(b[0]))))pon(n[0]==='San Agustin'?'San Agustín':n[0],n[1],n[2],13);
  if(CAPAS.campo[1]){const p=px(364.4,289.6);g.beginPath();g.arc(...p,7,0,7);g.fillStyle='#ffd23f';g.fill();g.lineWidth=2;g.strokeStyle='#111';g.stroke();if(vista.k>1.4)pon('Acceso a Laguna Oca: agua sobre el camino (foto, 25/12)',364.4,289.6+24/(mh*vista.k/h),13)}
  nombres(libre);
  if(punto){const p=px(...punto);g.beginPath();g.arc(...p,5,0,7);g.fillStyle=P.txt;g.fill();g.lineWidth=2;g.strokeStyle=P.halo;g.stroke()}
  g.restore();
  // escala
  const mt=vista.k<2.5?2000:vista.k<6?500:200,l=mt/(w*D.dx)*a;g.fillStyle=P.txt;const ey=ch-$('tiempo').offsetHeight-34;g.fillRect(cw-l-16,ey,l,3);g.textAlign='left';txt(mt<1000?mt+' m':'2 km',cw-l-16,ey+17,13);
}

// Escuelas, salud y seguridad: forma y letra distintas, no solo color
const SIGNO={hospital:['+','#c4161c'],salud:['+','#c4161c'],escuela:['E','#1d5b3a'],seguridad:['S','#33414d']};
function puntos(pon){
  for(const[c,n,x,y]of D.lugares){if(!CAPAS[c==='salud'?'hospital':c][1])continue;const p=px(x,y);if(p[0]<0||p[0]>cw||p[1]<0||p[1]>ch)continue;
    const r=vista.k>2?8:5.5;g.fillStyle=SIGNO[c][1];g.strokeStyle='#fff';g.lineWidth=1.2;g.beginPath();g.arc(...p,r,0,7);g.fill();g.stroke();
    g.fillStyle='#fff';g.font=`600 ${r*1.5}px system-ui,Segoe UI,sans-serif`;g.textBaseline='middle';g.fillText(SIGNO[c][0],p[0],p[1]+.5);g.textBaseline='alphabetic';
    if(vista.k>6&&n)pon(n.length>34?n.slice(0,33)+'…':n,x,y+22/(mh*vista.k/h),13)}
}
// Un nombre por calle, sobre su tramo recto mas largo a la vista
function nombres(libre){
  if(!CAPAS.calles[1]||vista.k<2.5)return;const m=new Map();
  for(const[k,c,n]of D.calles){if(!n||k===3&&vista.k<4)continue;for(let i=2;i<c.length;i+=2){const a=px(c[i-2],c[i-1]),b=px(c[i],c[i+1]),x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
    if(x<20||x>cw-20||y<20||y>ch-20)continue;const l=Math.hypot(a[0]-b[0],a[1]-b[1])*(4-k);if(!m.has(n)||m.get(n).l<l)m.set(n,{l,x,y,g:Math.atan2(b[1]-a[1],b[0]-a[0])})}}
  g.font='500 13px system-ui,Segoe UI,sans-serif';g.lineWidth=3;g.strokeStyle=P.halo;g.fillStyle=P.txt;
  for(const[n,o]of[...m].sort((a,b)=>b[1].l-a[1].l).slice(0,60)){if(!libre(o.x,o.y,n,13))continue;let t=o.g;if(t>Math.PI/2)t-=Math.PI;if(t<-Math.PI/2)t+=Math.PI;g.save();g.translate(o.x,o.y);g.rotate(t);g.strokeText(n,0,4);g.fillText(n,0,4);g.restore()}
}

// ---- resultados
// Tabla acumulada: se arma una vez por cada mapa de umbrales y despues cada conteo es inmediato
const TABLAS=new WeakMap();
function contar(n){const t=umbral();let c=TABLAS.get(t);
  if(!c){const a=new Float64Array(2002),e=new Float64Array(2002);for(let i=0;i<N;i++)if(!rio[i]&&!(mk[i]&8)){a[t[i]+1]++;e[t[i]+1]+=ed[i]}
    for(let k=1;k<2002;k++){a[k]+=a[k-1];e[k]+=e[k-1]}TABLAS.set(t,c={a,e})}
  const k=Math.max(0,Math.min(2001,n));return[c.a[k]*KM2,c.e[k]]}
function numeros(){
  const n=cota(V.nivel),m=Math.round(V.margen*100);let r;
  if(modo!=='rota'&&modo!=='lluvia'){const c=contar(n),lo=contar(n-m),hi=contar(n+m),b0=contar(Math.min(n,cota(HOY)));
  const lug=D.lugares.filter(l=>{if(l[0]==='seguridad')return false;const i=Math.min(h-1,l[3]|0)*w+Math.min(w-1,l[2]|0);return!(mk[i]&8)&&umbral()[i]<n}).length;
  r=[['Edificios en zona con agua',ent(c[1]),`entre ${ent(lo[1])} y ${ent(hi[1])}`],...(V.nivel>HOY?[[`Se suman respecto de ${f(HOY)} m`,ent(c[1]-b0[1])+' edificios',f(c[0]-b0[0],1)+' km² más']]:[]),['Superficie con agua, sin el cauce',f(c[0],1)+' km²',`entre ${f(lo[0],1)} y ${f(hi[0],1)}`],['Escuelas y centros de salud',ent(lug),'']];
  if(modo==='con'&&lagunas==='dif'&&V.nivel<V.corona){let a=0,e=0;for(let i=0;i<N;i++)if(umbral()[i]>=n&&hayLaguna(i)){a++;e+=ed[i]}r.push(['Además, por las lagunas (supuesto)',ent(e)+' edificios',`${f(a*KM2,1)} km² con la laguna a ${f(nivelLaguna())} m`])}}
  if(modo==='rota'){let a=0,e=0;if(sim)for(let i=0;i<n2;i++)if(!fijoG[i]&&sim.d[i]>.1&&!pg[i]){a++;e+=eg[i]}
    const t=sim?sim.t/3600:0;r=[['Tiempo desde la rotura',`${Math.floor(t/24)} d ${f(t%24,1)} h`,''],['Caudal por la brecha',ent(gasto)+' m³/s',''],['Superficie que se suma',f(a*4*KM2,1)+' km²',''],['Edificios que se suman',ent(e),'con más de 10 cm']]}
  if(modo==='lluvia'){let a=0,e=0;if(sim)for(let i=0;i<n2;i++)if(dentro[i]&&sim.d[i]>.15){a++;e+=eg[i]}
    const t=sim?sim.t/3600:0,hm=v=>f(v/1e6,2)+' hm³';r=[['Tiempo desde que empezó a llover',`${Math.floor(t/24)} d ${f(t%24,1)} h`,''],['Agua dentro del recinto',hm(sim?sim.volumen():0),sim?'de '+hm(sim.llovio)+' que escurrieron':''],['Bombeado',hm(sim?sim.bombeado:0),sim?'ahora '+f(sim.gasto,1)+' m³/s':''],['Superficie con más de 15 cm',f(a*4*KM2,1)+' km²',''],['Edificios en esas zonas',ent(e),'']]}
  if(modo==='rota')r.splice(2,0,['Caudal bombeado',f(sim?sim.gasto:0,1)+' m³/s','']);
  $('datos').innerHTML=r.map(x=>`<dt>${x[0]}</dt><dd>${x[1]}${x[2]?`<small>${x[2]}</small>`:''}</dd>`).join('');
}
function consulta(){
  if(!punto){$('celda').textContent='';return}const i=(punto[1]|0)*w+(punto[0]|0),n=cota(V.nivel),e=t=>(t+D.base)/100-V.cero;
  if(COSTA.has(i)&&V.nivel<V.costa){$('celda').textContent=`Paseo costanero: unos ${f(V.costa,1)} m de escala, dato aproximado. Quedan ${f(V.costa-V.nivel,1)} m hasta el agua (± ${f(V.margen,1)}).`;return}
  if(rio[i]){$('celda').textContent='Cauce del río';return}
  let d=T[i]<n?(n-z[i])/100:hayLaguna(i)?(cota(nivelLaguna())-z[i])/100:0;if((modo==='rota'||modo==='lluvia')&&sim&&!d)d=sim.d[(punto[1]>>1)*W+(punto[0]>>1)];
  const u=e(T[i]+1);
  $('celda').textContent=`Terreno ${f((z[i]+D.base)/100,1)} m. `+(d>.05?`Agua: unos ${f(d,1)} m. `:'Sin agua. ')+(u>13?'El río no llega ni a 13 m.':`Se moja con el río a ${f(Math.max(0,u),1)} m (± ${f(V.margen,1)}).`);
}
function todo(rearmar=true){
  if(modo==='rota'&&rearmar)armar();if(modo==='lluvia'&&rearmar)armarLluvia();
  for(const k in INI)$(k).value=V[k];$('v-nivel').textContent=f(V.nivel)+' m';$('modo').value=modo;$('tono').value=tono;$('fondo').value=fondoSel;leyenda();
  $('estado').textContent=V.nivel>=V.corona?'Supera la defensa':V.nivel>=8.3?'Sobre evacuación':V.nivel>=7.8?'Sobre alerta':'';
  $('v-cero').textContent=f(V.cero);$('v-corona').textContent=f(V.corona);$('v-margen').textContent=f(V.margen,1);$('v-costa').textContent=f(V.costa,1);$('v-dif').textContent=f(V.dif,1)+' m';$('lagunas').value=lagunas;$('bloque-lag').hidden=modo!=='con';$('solo-dif').hidden=lagunas!=='dif';$('v-manning').textContent=f(V.manning,3);$('v-ancho').textContent='unos '+V.ancho*60+' m';
  $('v-mm').textContent=V.mm+' mm';$('v-horas').textContent=V.horas+' h';$('v-escurre').textContent=V.escurre+' %';$('v-caudal').textContent=f(V.caudal,1)+' m³/s';
  if(!$('bombas').children.length)$('bombas').innerHTML=BOMBAS.map((q,i)=>`<button data-b="${i}">${q.n}</button>`).join('');
  BOMBAS.forEach((q,i)=>$('bombas').children[i].setAttribute('aria-pressed',q.on));
  $('rotura').hidden=modo!=='rota'&&modo!=='lluvia';$('solo-rota').hidden=modo!=='rota';$('solo-lluvia').hidden=modo!=='lluvia';
  pintarAgua();numeros();consulta();tiempo();dibujar();
}
// ---- controles
$('fondo').innerHTML=SATELITE.map(([t],i)=>[t,i]).reverse().map(([t,i])=>`<option value="${i}">Satélite ${t}${E.fotos?.[t]?' ('+f(E.fotos[t])+' m)':''}</option>`).join('').replace('Satélite 23/12/2026','Satélite 23/12, este')+'<option value="-1">Relieve</option>';
let cola=0;const pedir=()=>{if(!cola)cola=requestAnimationFrame(()=>{cola=0;todo()})};
for(const k of Object.keys(INI))$(k).addEventListener('input',e=>{V[k]=+e.target.value;if(k==='nivel'){frenar();dia=null}if(k==='caudal'){ponerBombas();todo(false);return}if(k==='cero'||k==='corona'||k==='costa')barrera(k==='corona');pedir()});
$('bombas').onclick=e=>{const q=BOMBAS[e.target.dataset.b];if(!q)return;q.on=!q.on;ponerBombas();todo(false)};
$('modo').onchange=e=>{frenar();parar();modo=e.target.value;todo()};$('tono').onchange=e=>{tono=e.target.value;todo(false)};$('lagunas').onchange=e=>{lagunas=e.target.value;todo(false)};$('fondo').onchange=e=>{fondoSel=+e.target.value;todo(false)};
$('correr').onclick=()=>{frenar();if(anda){parar();consulta();dibujar();return}if(!sim)modo==='lluvia'?armarLluvia():armar();if(!sim)return;anda=true;$('correr').textContent='Pausar';panel(false);requestAnimationFrame(cuadro)};
$('capas').innerHTML=Object.entries(CAPAS).map(([k,[t,v]])=>`<button data-c="${k}" aria-pressed="${!!v}">${t}</button>`).join('');
$('capas').onclick=e=>{const c=e.target.dataset.c;if(!c)return;CAPAS[c][1]=1-CAPAS[c][1];e.target.setAttribute('aria-pressed',!!CAPAS[c][1]);dibujar()};
$('reiniciar').onclick=()=>todo();
$('fabrica').onclick=()=>{const n=V.nivel;Object.assign(V,INI,{nivel:n});barrera();todo()};
// El mapa puede correrse por debajo de los paneles, para que ningun borde quede tapado
const lim=()=>{const kw=mw*vista.k,kh=mh*vista.k,b=$('tiempo').offsetHeight+20,iz=cw>820?290:0,de=cw>820?320:0;
  const x0=-iz/kw,x1=1-(cw-de)/kw,y0=-40/kh,y1=1-(ch-b)/kh;vista.x=x1<x0?(x0+x1)/2:Math.max(x0,Math.min(x1,vista.x));vista.y=y1<y0?(y0+y1)/2:Math.max(y0,Math.min(y1,vista.y))};
const kmin=()=>Math.min(1,cw/mw,(ch-$('tiempo').offsetHeight-50)/mh);
const zoom=(q,ax=cw/2/mw,ay=ch/2/mh)=>{const k=Math.max(kmin(),Math.min(14,vista.k*q));vista.x+=ax/vista.k-ax/k;vista.y+=ay/vista.k-ay/k;vista.k=k;lim();redibujar()};
const centrar=(x,y)=>{const cy=(ch-$('tiempo').offsetHeight+30)/2;vista.x=x/w-cw/2/(mw*vista.k);vista.y=y/h-cy/(mh*vista.k);lim()};
const encuadrar=()=>{vista.k=1;centrar(330,215);const m=1-cw/(mw*vista.k);if(m>=0)vista.x=Math.max(0,Math.min(m,vista.x));lim()};
$('mas').onclick=()=>zoom(1.6);$('menos').onclick=()=>zoom(1/1.6);
cv.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1.2:1/1.2,e.clientX/mw,e.clientY/mh)},{passive:false});
let ap=null;const dedos=new Map();
cv.onpointerdown=e=>{dedos.set(e.pointerId,[e.clientX,e.clientY]);cv.setPointerCapture(e.pointerId);ap=dedos.size===1?{x:e.clientX,y:e.clientY,v:{...vista},m:false}:null};
cv.onpointermove=e=>{if(!dedos.has(e.pointerId))return;
  if(dedos.size===2){const o=[...dedos].find(([i])=>i!==e.pointerId)[1],p=dedos.get(e.pointerId),d0=Math.hypot(p[0]-o[0],p[1]-o[1]),d1=Math.hypot(e.clientX-o[0],e.clientY-o[1]);dedos.set(e.pointerId,[e.clientX,e.clientY]);if(d0>5)zoom(d1/d0,(e.clientX+o[0])/2/mw,(e.clientY+o[1])/2/mh);return}
  dedos.set(e.pointerId,[e.clientX,e.clientY]);if(!ap)return;const dx=e.clientX-ap.x,dy=e.clientY-ap.y;if(Math.hypot(dx,dy)>5)ap.m=true;if(ap.m){vista.x=ap.v.x-dx/mw/vista.k;vista.y=ap.v.y-dy/mh/vista.k;lim();redibujar()}};
cv.onpointercancel=e=>{dedos.delete(e.pointerId);ap=null};
cv.onpointerup=e=>{dedos.delete(e.pointerId);const a=ap;ap=null;if(!a||a.m)return;
  const x=(e.clientX/mw/vista.k+vista.x)*w,y=(e.clientY/mh/vista.k+vista.y)*h;if(x<0||y<0||x>=w||y>=h)return;punto=[x,y];
  if(modo==='rota'&&!(sim&&sim.t)){centro=[x/2,y/2];punto=null;todo()}else{consulta();dibujar()}};
// ---- linea de tiempo: serie diaria del INA y pronostico
const DIA=864e5,ini=Date.parse(E.inicio),nd=s=>Math.round((Date.parse(s)-ini)/DIA),iso=n=>new Date(ini+n*DIA).toISOString().slice(0,10),dma=n=>iso(n).split('-').reverse().join('/');
const S=E.serie.map(v=>v==null?null:v/100),HI=nd(E.hoy),PR=new Map(E.prono.map(p=>[nd(p[0]),p]));S[HI]=HOY;
const FIN=Math.max(HI,...PR.keys());for(const[n,p]of PR)if(n>HI)S[n]=p[1];
const PER=[['Ahora y pronóstico',HI-45,FIN,FIN],['Medido 23/12',HI-45,FIN,HI],['Crecida 2014','2014-05-15','2014-09-15'],['Crecida 2015-16','2015-11-01','2016-03-31'],['Crecida 2019','2019-04-15','2019-08-15'],['Todo 2006-2026',0,FIN,HI]];PER[1][0]='Medido '+dma(HI).slice(0,5);
const FIJOS=[['Alerta 7,80',7.8],['Evacuación 8,30',8.3],['1983: 10,73',10.73],['Coronamiento 11,70',11.7]];
if(E.antes)FIJOS.push(['INA anterior '+f(E.antes[1]),E.antes[1]]);
// Aviso si lo medido ya supera lo que el pronostico daba para el mismo dia
const P0=PR.get(HI),CORTO=(P0&&HOY-P0[1]>=.05?`El pronóstico puede quedarse corto: para el ${dma(HI).slice(0,5)} calculó ${f(P0[1])} m y se midieron ${f(HOY)} m (${FECHA}).`:'')+(E.antes?` El INA había calculado antes ${f(E.antes[1])} m para el ${dma(nd(E.antes[0])).slice(0,5)}.`:'');
let per=0,desde=HI-45,hasta=FIN,dia=FIN,reloj=0;
$('periodos').innerHTML=PER.map((p,i)=>`<button data-p="${i}">${p[0]}</button>`).join('')+FIJOS.map(([t,v])=>`<button data-v="${v}">${t}</button>`).join('');
$('disp').textContent=`Disponible: ${dma(0)} a ${dma(FIN)}`;$('fecha').min=iso(0);$('fecha').max=iso(FIN);
function periodo(i){const p=PER[i];per=i;desde=typeof p[1]==='string'?nd(p[1]):p[1];hasta=typeof p[2]==='string'?nd(p[2]):p[2];
  let d=p[3];if(d==null){d=desde;for(let n=desde;n<=hasta;n++)if((S[n]??0)>(S[d]??0))d=n}irA(d)}
function irA(n,mover=true){n=Math.max(0,Math.min(FIN,n));if(n<desde||n>hasta){desde=0;hasta=FIN;per=5}dia=n;let k=n;while(k>0&&S[k]==null)k--;V.nivel=S[k];if(mover)todo()}
function tiempo(){
  $('dia').min=desde;$('dia').max=hasta;$('dia').value=dia??HI;$('dia').classList.toggle('apagado',dia==null);
  $('fecha').value=dia==null?'':iso(dia);$('lectura').textContent=f(V.nivel)+' m';
  const p=dia>HI?PR.get(dia):null,falta=dia!=null&&S[dia]==null;
  $('clase').textContent=dia==null?'Altura elegida a mano':p?'Pronóstico':falta?'Sin dato ese día':'Medido';$('clase').style.color=p?'var(--ambar)':dia==null||falta?'var(--cel)':'var(--verde)';
  $('rango').textContent=(p?`Pronóstico del INA para el ${dma(dia)}: entre ${f(p[2])} y ${f(p[3])} m. Emitido el ${E.emitido}, consultado el ${E.consultado}. `:dia===HI?`Medido el ${FECHA}. `:falta?'Se muestra la última altura anterior. ':'')+(dia!=null&&dia<HI?'Se muestra con el terreno y las defensas de hoy. ':'')+(p||dia===HI?'Los datos no se actualizan solos.':'');
  $('ojo').textContent=p?(p[1]>=10.73?'Supera la marca de 1983 (10,73 m). ':p[3]>=10.73?'El rango alcanza la marca de 1983 (10,73 m). ':'')+CORTO:'';
  for(const b of $('periodos').children)b.setAttribute('aria-pressed',b.dataset.v?dia==null&&+b.dataset.v===V.nivel:dia!=null&&(+b.dataset.p===per&&!(per<2&&dia!==PER[per][3])));
  const c=$('grafico'),q=c.getContext('2d'),r=Math.min(2,devicePixelRatio||1),A=c.clientWidth,H=c.clientHeight;c.width=A*r;c.height=H*r;q.setTransform(r,0,0,r,0,0);
  const X=n=>8+(n-desde)/(hasta-desde)*(A-16),bajo=Math.max(0,Math.min(7,...S.slice(desde,hasta+1).filter(v=>v!=null))-.6),Y=v=>H-3-(v-bajo)/(12.2-bajo)*(H-6);
  q.font='11px system-ui,sans-serif';for(const[v,t,co]of[[7.8,'Alerta','#c9a24a'],[8.3,'','#e0685f'],[11.7,'Coronamiento','#b98be0']]){q.strokeStyle=co;q.globalAlpha=.7;q.setLineDash([4,4]);q.beginPath();q.moveTo(8,Y(v));q.lineTo(A-8,Y(v));q.stroke();q.globalAlpha=1;if(t&&H>45){q.fillStyle=co;q.fillText(t,10,v>9?Y(v)+11:Y(v)+12)}}q.setLineDash([]);
  if(hasta>HI){q.fillStyle='rgba(255,196,107,.35)';q.beginPath();const k=[...PR].filter(([n])=>n>HI);q.moveTo(X(HI),Y(HOY));for(const[n,p]of k)q.lineTo(X(n),Y(p[3]));for(const[n,p]of k.reverse())q.lineTo(X(n),Y(p[2]));q.fill()}
  for(const[a,b,co]of[[desde,Math.min(HI,hasta),'#34cf93'],[HI,hasta,'#ffc46b']]){if(b<=a)continue;q.strokeStyle=co;q.lineWidth=1.6;q.beginPath();let pl=false;for(let n=a;n<=b;n++){if(S[n]==null){pl=false;continue}pl?q.lineTo(X(n),Y(S[n])):q.moveTo(X(n),Y(S[n]));pl=true}q.stroke()}
  if(dia!=null){q.strokeStyle='#fff';q.lineWidth=1.5;q.beginPath();q.moveTo(X(dia),0);q.lineTo(X(dia),H);q.stroke();q.fillStyle='#fff';q.beginPath();q.arc(X(dia),Y(V.nivel),4,0,7);q.fill()}
}
const frenar=()=>{clearInterval(reloj);reloj=0;$('play').textContent='▶';$('play').setAttribute('aria-label','Reproducir los días')};
$('play').onclick=()=>{if(reloj){frenar();return}if(dia==null||dia>=hasta)irA(desde);$('play').textContent='❚❚';$('play').setAttribute('aria-label','Pausar');
  const paso=Math.max(1,Math.round((hasta-desde)/400));reloj=setInterval(()=>{if(dia>=hasta){frenar();return}irA(Math.min(hasta,dia+paso))},hasta-desde<80?260:90)};
$('ant').onclick=()=>{frenar();irA((dia??HI)-1)};$('sig').onclick=()=>{frenar();irA((dia??HI)+1)};
$('dia').oninput=e=>{frenar();irA(+e.target.value,false);pedir()};$('fecha').onchange=e=>{const n=nd(e.target.value);if(Number.isFinite(n)){frenar();irA(n)}};
$('grafico').onpointerdown=e=>{const r=e.target.getBoundingClientRect();frenar();irA(Math.round(desde+(e.clientX-r.left-8)/(r.width-16)*(hasta-desde)))};
$('periodos').onclick=e=>{const b=e.target.dataset;frenar();if(b.p)periodo(+b.p);else if(b.v){dia=null;V.nivel=+b.v;todo()}};

// ---- busqueda
const llano=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim(),SITIOS=new Map();
for(const[,c,n]of D.calles)if(n&&!SITIOS.has(n)){const i=c.length>>2<<1;SITIOS.set(n,[c[i],c[i+1]])}
for(const[,n,x,y]of D.lugares)if(n&&!n.startsWith('('))SITIOS.set(n,[x,y]);for(const[n,x,y]of D.barrios)SITIOS.set(n,[x,y]);
SITIOS.set('Paseo costanero',[411.8,193.8]);
for(const n of[...SITIOS.keys()].sort()){const o=document.createElement('option');o.value=n;$('lista').append(o)}
$('buscar').onsubmit=e=>{e.preventDefault();const t=llano($('lugar').value);if(!t)return;const k=[...SITIOS.keys()],n=k.find(x=>llano(x)===t)??k.find(x=>llano(x).startsWith(t))??k.find(x=>llano(x).includes(t));
  if(!n){$('b-msg').textContent='No lo encontré. Probá con otro nombre.';return}$('b-msg').textContent=n;punto=SITIOS.get(n).slice();vista.k=5;centrar(...punto);consulta();dibujar();panel(false)};
const panel=v=>{$('izq').classList.toggle('ver-si',v);$('abrir').setAttribute('aria-expanded',v)};$('abrir').onclick=()=>panel(!$('izq').classList.contains('ver-si'));

// ---- herramientas de analisis (version 2 de Nelson)
const CLAVE='formosa_simulador_v2_scenarios',PARAM=['nivel','mm','horas','escurre','caudal','cero','corona','margen','dif','costa','manning','ancho'],MODOS={con:'Defensas sanas',rota:'Romper la defensa',lluvia:'Lluvia y bombas',sin:'Sin defensas'};
const limpio=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const leer=()=>({version:'2.3',fecha_exportacion:new Date().toISOString(),fecha_mapa:dia==null?null:iso(dia),modo,tono:tono==='prof'?'profundidad':'medido_y_suma',parametros:Object.fromEntries(PARAM.map(k=>[k,V[k]])),lagunas,bombas:BOMBAS.map(q=>({nombre:q.n,activada:q.on})),advertencia:'Configuración experimental; no es pronóstico ni producto validado.',limitaciones:['MDE aproximado 30 m','Conectividad por cuatro vecinos','Pronóstico embebido estático','Lluvia espacialmente uniforme','Defensas parcialmente supuestas','No representa explícitamente la red pluvial']});
let bajar=null;const nube=self.claude?.use;if(nube)self.claude.use('downloads').then(d=>bajar=d).catch(()=>{});
async function guardar(nombre,data,msg){
  const di=t=>msg.textContent=t;
  if(nube){if(!bajar){di('Acá no se pueden guardar archivos. Usá la versión para PC.');return}try{await bajar.save({filename:nombre,data});di('Archivo guardado.')}catch(e){di(e?.code==='declined'?'Guardado cancelado.':'No se pudo guardar. Usá la versión para PC.')}return}
  const u=URL.createObjectURL(data),a=document.createElement('a');a.href=u;a.download=nombre;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);di('Archivo descargado.')}
const png=msg=>{const c=document.createElement('canvas'),q=c.getContext('2d'),r=cv.width/cw,al=64*r;c.width=cv.width;c.height=cv.height+al;q.drawImage(cv,0,0);q.fillStyle='#0b1220';q.fillRect(0,cv.height,c.width,al);
  const lo=$('logo');if(lo)q.drawImage(lo,10*r,cv.height+6*r,52*r*lo.naturalWidth/lo.naturalHeight,52*r);q.fillStyle='#fff';q.font=`600 ${15*r}px system-ui,sans-serif`;q.fillText(resumen(),70*r,cv.height+26*r,c.width-80*r);q.font=`${12*r}px system-ui,sans-serif`;q.fillText('Simulación no oficial, no usar para decidir en la emergencia. Lab-Mec, versión 2.3. Sentinel-2, OpenStreetMap, INA.',70*r,cv.height+47*r,c.width-80*r);
  c.toBlob(b=>guardar(`mapa_formosa_${f(V.nivel).replace(',','-')}m.png`,b,msg),'image/png')};
const resumen=()=>`Río Paraguay en Puerto Formosa: ${f(V.nivel)} m`+(dia==null?' (altura elegida a mano)':` (${dma(dia)}, ${dia>HI?`pronóstico del INA emitido el ${E.emitido}`:S[dia]==null?'sin dato ese día':'medido'})`)+`. ${MODOS[modo]}.`;
$('png').onclick=()=>png($('d-msg'));$('v2-png').onclick=()=>png($('v2-msg'));
$('copiar').onclick=async()=>{const t=resumen()+' '+$('datos').innerText.replace(/\s*\n+\s*/g,' ')+'. Simulación no oficial, no usar para decidir en la emergencia. Defensa Civil 103.';try{await navigator.clipboard.writeText(t);$('d-msg').textContent='Resumen copiado para pegar.'}catch{$('d-msg').textContent='El navegador no dejó copiar.'}};
$('v2-json').onclick=()=>guardar(`formosa_escenario_${iso(HI)}.json`,new Blob([JSON.stringify(leer(),null,2)],{type:'application/json'}),$('v2-msg'));
$('v2-csv').onclick=()=>{const x=leer(),r=[['campo','valor'],['version',x.version],['fecha_exportacion',x.fecha_exportacion],['fecha_mapa',x.fecha_mapa],['modo',x.modo],['lagunas',x.lagunas],...Object.entries(x.parametros),['bombas_activas',x.bombas.filter(q=>q.activada).length],['advertencia',x.advertencia]];guardar('formosa_ficha_escenario.csv',new Blob(['\ufeff'+r.map(l=>l.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n')],{type:'text/csv'}),$('v2-msg'))};
const cargar=()=>{try{const a=JSON.parse(localStorage.getItem(CLAVE)||'[]');return Array.isArray(a)?a.filter(x=>x?.configuracion?.parametros):[]}catch{return[]}},grabar=a=>{try{localStorage.setItem(CLAVE,JSON.stringify(a));return true}catch{$('v2-msg').textContent='El navegador bloqueó el almacenamiento.';return false}};
function lista(){const a=cargar();$('v2-saved').innerHTML=a.length?a.map((x,i)=>`<li><b>${limpio(x.nombre)}</b>, ${limpio(f(+x.configuracion.parametros.nivel||0))} m, ${limpio(MODOS[x.configuracion.modo]||'')} <button data-l="${i}">Cargar</button> <button data-x="${i}">Eliminar</button></li>`).join(''):'<li>Todavía no guardaste escenarios.</li>'}
function activa(){$('v2-current').innerHTML=`<p><b>Modo:</b> ${MODOS[modo]}</p><p><b>Nivel:</b> ${f(V.nivel)} m</p><p><b>Lluvia:</b> ${V.mm} mm en ${V.horas} h, escurre ${V.escurre} %</p><p><b>Bombeo:</b> ${f(V.caudal,1)} m³/s por estación</p><p><b>Defensa:</b> coronamiento ${f(V.corona)} m, margen ± ${f(V.margen,1)} m</p><p><b>Bombas activas:</b> ${BOMBAS.filter(q=>q.on).length} de ${BOMBAS.length}</p>`}
function aplicar(p,m){frenar();parar();dia=null;for(const k of PARAM){const e=$(k),v=Number(p[k]);if(p[k]!=null&&Number.isFinite(v))V[k]=Math.max(+e.min,Math.min(+e.max,v))}if(MODOS[m])modo=m;barrera();todo()}
const cerrar=()=>{$('analisis').hidden=true;$('abrir-a').focus()};
$('abrir-a').onclick=()=>{activa();lista();$('analisis').hidden=false;$('cerrar-a').focus()};$('cerrar-a').onclick=cerrar;addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('analisis').hidden)cerrar()});
const CASOS={base:[{nivel:9.5},'con'],alto:[{nivel:10.5},'con'],lluvia:[{nivel:9.5,mm:100,horas:6,escurre:60},'lluvia'],rotura:[{nivel:10.5,ancho:2},'rota']};
for(const q of document.querySelectorAll('[data-v2-preset]'))q.onclick=()=>{aplicar(...CASOS[q.dataset.v2Preset]);cerrar()};
$('v2-save').onclick=()=>{const a=cargar();a.push({nombre:$('v2-name').value.trim()||'Escenario sin nombre',guardado:new Date().toISOString(),configuracion:leer()});if(grabar(a)){$('v2-msg').textContent='Escenario guardado en este navegador.';lista()}};
let seguro=0;$('v2-clear').onclick=e=>{if(!seguro){seguro=setTimeout(()=>{seguro=0;e.target.textContent='Borrar los guardados'},4000);e.target.textContent='Tocá otra vez para borrar todo';return}clearTimeout(seguro);seguro=0;e.target.textContent='Borrar los guardados';grabar([]);lista()};
$('v2-saved').onclick=e=>{const a=cargar(),q=e.target.dataset;if(q.x){a.splice(+q.x,1);grabar(a);lista()}else if(q.l&&a[+q.l]){const c=a[+q.l].configuracion;for(const s of c.bombas||[]){const B=BOMBAS.find(q=>q.n===s.nombre);if(B)B.on=!!s.activada}lagunas=c.lagunas==='dif'?'dif':'foto';aplicar(c.parametros,c.modo);cerrar()}};
$('registro').innerHTML=[['Terreno','FABDEM, celdas cercanas a 30 m','Estimación raster. Error vertical de 1 a 2 m.','Contrastar con un MDE de mayor resolución y puntos altimétricos.'],['Río Paraguay','Serie diaria del INA 2006-2026 y última altura cargada a mano','Hay días sin dato. El cero de la escala no está confirmado.','Confirmar el cero con el INA.'],['Pronóstico','Tabla del INA guardada en el archivo','Estático: no se actualiza solo.','Actualizar con cada emisión.'],['Imágenes','Sentinel-2 del 23/08, 18/12 y 23/12/2026, 10 m','Hay algunas nubes. La del 23/12 solo cubre el este; el resto es del 18/12. Fueron aclaradas para verlas mejor.','Usarlas para contrastar la mancha de agua.'],['Defensas','Segmentos de OpenStreetMap, Plano N° 5 al sudeste y tramos supuestos','Mixto. Faltan cotas verificadas de coronamiento.','Relevar geometría, continuidad y cotas de cada tramo.'],['Bombas','Ocho ubicaciones aproximadas; caudales parametrizados','Parcial y supuesto. Estado operativo no confirmado.','Pedir ubicación, curva de bomba, capacidad y disponibilidad.'],['Lluvia','Precipitación uniforme y coeficiente de escorrentía','Simplificado. Sin distribución espacial, conductos ni almacenamiento detallado.','Incorporar pluviómetros o radar, infiltración y red de drenaje.'],['Infraestructura','Capas y puntos de OpenStreetMap','Cobertura variable. Puede haber omisiones.','Contrastar con catastro y organismos responsables.']].map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('');

// ---- arranque
barrera();pintarFondo();medir();periodo(0);encuadrar();dibujar();
// En el celular, los resultados y las referencias pasan al panel de controles
const chico=matchMedia('(max-width:820px)'),ubicar=()=>{if(chico.matches){$('izq').querySelector('#buscar').before($('datos'));$('buscar').before($('ley'))}else{$('der').append($('datos'));$('tiempo').insertBefore($('ley'),$('fuentes'))}};
chico.onchange=ubicar;ubicar();
const ro=new ResizeObserver(()=>{medir();lim();todo(false)});ro.observe($('caja'));const rt=new ResizeObserver(()=>{document.documentElement.style.setProperty('--tl',$('tiempo').offsetHeight+'px');lim();dibujar()});rt.observe($('tiempo'));
const hot=window.claude?.hot;hot?.snapshot?.(()=>({V,modo,tono,dia,fondoSel}));hot?.ready?.(d=>{if(d?.V){Object.assign(V,d.V);modo=d.modo||'con';tono=d.tono||'hoy';dia=d.dia??null;if(d.fondoSel!=null)fondoSel=d.fondoSel;if(dia!=null&&(dia<desde||dia>hasta)){desde=0;hasta=FIN;per=5}barrera();todo()}});
}
