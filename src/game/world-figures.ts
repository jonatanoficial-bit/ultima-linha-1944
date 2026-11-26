/** Small world-space figures, distinct from strategic counters and readable on a phone. */
const squad = (c: CanvasRenderingContext2D, size: number, hostile: boolean, moving: boolean, progress: number) => {
  for(let i=0;i<3;i++){const px=(i-1)*size*.55,py=i===1?-size*.25:size*.1;const step=moving?Math.sin(progress*Math.PI*8+i)*size*.08:0;
    c.fillStyle=hostile?'#7d5547':'#526447';c.beginPath();c.ellipse(px,py+size*.08,size*.18,size*.27,0,0,Math.PI*2);c.fill();c.stroke();
    c.fillStyle=hostile?'#c98c70':'#87916e';c.beginPath();c.arc(px,py-size*.2,size*.17,0,Math.PI*2);c.fill();
    c.strokeStyle='#313c2e';c.beginPath();c.moveTo(px-size*.09,py+size*.2);c.lineTo(px-size*.12+step,py+size*.4);c.moveTo(px+size*.09,py+size*.2);c.lineTo(px+size*.12-step,py+size*.4);c.stroke();
  }
};
const armor = (c: CanvasRenderingContext2D, size: number, hostile: boolean) => {
  c.fillStyle=hostile?'#70483e':'#59684e';c.fillRect(-size*.72,-size*.42,size*1.44,size*.84);
  c.fillStyle='#26322b';c.fillRect(-size*.78,-size*.51,size*1.56,size*.18);c.fillRect(-size*.78,size*.33,size*1.56,size*.18);
  c.fillStyle=hostile?'#9b6955':'#7c8a63';c.beginPath();c.arc(0,-size*.02,size*.34,0,Math.PI*2);c.fill();c.stroke();
  c.strokeStyle=hostile?'#d7a18a':'#c7d1a6';c.lineWidth=Math.max(1.5,size*.12);c.beginPath();c.moveTo(0,-size*.05);c.lineTo(0,-size*.9);c.stroke();
};
const artillery = (c: CanvasRenderingContext2D, size: number, hostile: boolean) => {
  c.fillStyle=hostile?'#744d41':'#617054';c.beginPath();c.arc(-size*.38,size*.25,size*.27,0,Math.PI*2);c.arc(size*.38,size*.25,size*.27,0,Math.PI*2);c.fill();c.stroke();
  c.fillRect(-size*.32,-size*.08,size*.64,size*.28);c.strokeStyle=hostile?'#dcaa8d':'#d5d3aa';c.lineWidth=Math.max(2,size*.14);c.beginPath();c.moveTo(0,0);c.lineTo(0,-size*.95);c.stroke();
};
const ship = (c: CanvasRenderingContext2D, size: number, hostile: boolean, moving: boolean, progress: number) => {
  c.fillStyle=hostile?'#6e453d':'#50635e';c.beginPath();c.moveTo(0,-size*1.18);c.lineTo(size*.46,-size*.48);c.lineTo(size*.38,size*.8);c.lineTo(-size*.38,size*.8);c.lineTo(-size*.46,-size*.48);c.closePath();c.fill();c.stroke();
  c.fillStyle=hostile?'#9b6759':'#899994';c.fillRect(-size*.2,-size*.28,size*.4,size*.74);c.fillStyle='#283632';c.fillRect(-size*.1,-size*.7,size*.2,size*.32);
  c.strokeStyle=hostile?'#e1ab92':'#d5ded0';c.lineWidth=Math.max(1,size*.1);c.beginPath();c.moveTo(0,-size*.05);c.lineTo(0,-size*.98);c.moveTo(-size*.25,-size*.14);c.lineTo(size*.25,-size*.14);c.moveTo(-size*.26,size*.2);c.lineTo(size*.26,size*.2);c.stroke();
  c.fillStyle=hostile?'#d79b83':'#e3d391';c.beginPath();c.arc(0,-size*.88,Math.max(1,size*.09),0,Math.PI*2);c.fill();
  if(moving){c.strokeStyle=hostile?'#c4908070':'#bad5d680';for(let i=0;i<3;i++){const p=(progress+i/3)%1;c.beginPath();c.moveTo(-size*(.3+p*.5),size*(.8+p));c.lineTo(0,size*(.6+p));c.lineTo(size*(.3+p*.5),size*(.8+p));c.stroke();}}
};
export function drawFormation(c:CanvasRenderingContext2D,x:number,y:number,size:number,naval:boolean,hostile:boolean,active:boolean,moving:boolean,progress:number,role:string,sprite?:HTMLImageElement){
 c.save();c.translate(x,y);c.strokeStyle=active?'#f8d77b':hostile?'#e0a087':'#d6dfbf';c.fillStyle=hostile?'#65483a':'#52634b';c.lineWidth=1.5;
 const normalised=role.toLowerCase();
 const type=naval?'ship':/sherman|blindado|tanque/.test(normalised)?'armor':/artilharia|obuseiro|canhão/.test(normalised)?'artillery':/jipe|reconhecimento/.test(normalised)?'recon':'infantry';
 if(sprite && !hostile && type==='infantry'){
  c.globalAlpha=active?1:.96;const ratio=sprite.naturalWidth/Math.max(1,sprite.naturalHeight),w=size*3.35,h=Math.max(size*2,w/ratio);c.drawImage(sprite,-w/2,-h/2,w,h);
 }else if(sprite && !hostile && naval){
  c.globalAlpha=active ? .6 : .52;const ratio=sprite.naturalWidth/Math.max(1,sprite.naturalHeight),w=size*4.4,h=Math.max(size*1.25,w/ratio);c.drawImage(sprite,-w/2,-h/2,w,h);
  c.globalAlpha=1;ship(c,size,hostile,moving,progress);
 }else if(naval) ship(c,size,hostile,moving,progress);
 else if(type==='armor') armor(c,size,hostile);
 else if(type==='artillery') artillery(c,size,hostile);
 else if(type==='recon'){armor(c,size*.72,hostile);c.fillStyle=hostile?'#d59a7a':'#d8d5ad';c.fillRect(-size*.45,-size*.27,size*.9,size*.25);}
 else {squad(c,size,hostile,moving,progress);if(/comando/.test(normalised)){c.strokeStyle='#e9c77f';c.beginPath();c.moveTo(size*.85,size*.3);c.lineTo(size*.85,-size*.6);c.lineTo(size*1.2,-size*.4);c.lineTo(size*.85,-size*.25);c.stroke();}}
 if(active){c.strokeStyle='#edca7b';c.lineWidth=2;c.beginPath();c.ellipse(0,size*.78,size*1.25,size*.31,0,0,Math.PI*2);c.stroke();}
 c.restore();
}
export function drawAircraft(c:CanvasRenderingContext2D,x:number,y:number,size:number,sprite?:HTMLImageElement){
 c.save();c.translate(x,y);c.fillStyle='#a8b0a0';c.strokeStyle='#343f38';c.lineWidth=1;
 if(sprite){const ratio=sprite.naturalWidth/Math.max(1,sprite.naturalHeight),w=size*3.1,h=Math.max(size*2.8,w/ratio);c.globalAlpha=.96;c.drawImage(sprite,-w/2,-h/2,w,h);c.restore();return;}
 c.beginPath();c.moveTo(0,-size);c.lineTo(size*.13,-size*.15);c.lineTo(size*.9,size*.2);c.lineTo(size*.9,size*.4);c.lineTo(size*.13,size*.25);c.lineTo(size*.12,size*.7);c.lineTo(size*.4,size*.85);c.lineTo(-size*.4,size*.85);c.lineTo(-size*.12,size*.7);c.lineTo(-size*.13,size*.25);c.lineTo(-size*.9,size*.4);c.lineTo(-size*.9,size*.2);c.lineTo(-size*.13,-size*.15);c.closePath();c.fill();c.stroke();c.restore();
}
