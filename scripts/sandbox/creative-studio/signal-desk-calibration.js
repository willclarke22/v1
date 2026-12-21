// MyWay original calibration: changing signal frequency; not a historical demo.
(() => {
 const D=window.SignalDesk,{g,colors:C}=D;
 function draw(t,v=null,fixed=false){
  const p=D.ease(t/2.4),value=v===null ? .18+.68*p : D.clamp(v);
  D.backdrop(t);g.save();
  D.camera(fixed?{}:{x:D.mix(480,493,p),y:D.mix(270,267,p),zoom:D.mix(.97,1.035,p),tilt:D.mix(-.015,0,p)});
  D.label('SIGNAL DESK',45,43,{size:13,weight:800,color:C.mint,mono:true});
  D.label('Follow the frequency',45,76,{size:31,weight:600});D.label('A changing input becomes a visible pattern.',45,104,{size:14,color:C.muted});
  D.panel(45,142,243,306,{title:'Oscillator',accent:C.gold});
  D.label('FREQUENCY',65,208,{size:12,color:C.muted,mono:true});D.dial(166,277,48,value,{accent:C.gold});D.label((1+value*5).toFixed(1),166,274,{size:35,weight:600,align:'center'});D.label('Hz',166,307,{size:14,color:C.muted,align:'center'});
  D.slider(76,379,181,value,{labelText:'Adjust input',accent:C.gold});
  D.panel(345,142,570,306,{title:'Live trace',accent:C.mint,active:true});
  D.label('AMPLITUDE',366,211,{size:11,color:C.muted,mono:true});D.label('time →',893,411,{size:12,color:C.muted,align:'right'});
  const series=Array.from({length:240},(_,i)=>Math.sin(i/239*(1+value*5)*Math.PI*2-t*2.2)*.79);
  D.plot(368,231,524,168,series,{accent:C.mint,progress:.4+.6*D.ease(t/.9)});
  D.flow([[288,286],[316,286],[316,286],[345,286]],(t*1.35)%1,{accent:C.gold});
  if(v===null)D.cursor(D.mix(94,76+181*value,p),379+(1-p)*21,{press:.1+(t%1)*.5});
  D.line([[45,474],[915,474]],'#37586a',1);
  D.dot(50,494,4,C.mint,7);D.label('INPUT → OSCILLATION → TRACE',65,494,{size:12,color:C.muted,mono:true});
  D.label('Higher frequency · more cycles in the same interval',915,494,{size:13,color:C.paper,align:'right'});g.restore();D.screen();
 }
 window.render=t=>draw(Math.max(0,Math.min(2.5,t)));
 // Explicit draw function exposed for fixture/testing; model writes its own films.
 window.drawSignalDeskCalibration=draw;
})();
