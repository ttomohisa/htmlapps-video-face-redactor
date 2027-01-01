const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(process.env.APP_SOURCE||path.join(__dirname,'../src/index.template.html'),'utf8');
const lines=html.split(/\r?\n/);
function production(name){
 const i=lines.findIndex(l=>new RegExp('^(?:async )?function '+name+'\\(').test(l));assert.ok(i>=0,name);
 let end=i+1;while(end<lines.length&&(!/^\S/.test(lines[end])||lines[end]==='}'))end++;
 return lines.slice(i,end).join('\n');
}
const sandbox=vm.createContext({input:{},Blob,DataView,Uint8Array});
vm.runInContext(['fullFrameSampleEntry','trackGeometry','transformBox','codedBoxToDisplay','displayBoxToCoded','codedPlaybackBlob'].map(production).join('\n'),sandbox);
const matrix=(a,b,c,d,tx=0,ty=0)=>[a*65536,b*65536,0,c*65536,d*65536,0,tx*65536,ty*65536,1<<30];
const all=[[1,0,0,1],[-1,0,0,1],[0,1,-1,0],[0,-1,1,0],[-1,0,0,-1],[1,0,0,-1],[0,1,1,0],[0,-1,-1,0]];
test('all eight exact orientations map whole-frame bounds and individual mask rectangles both ways',()=>{
 for(const [cw,ch] of [[320,180],[120,120]])for(const coeff of all){
  const g=sandbox.trackGeometry(matrix(...coeff),cw,ch);assert.ok(g);
  assert.ok(sandbox.trackGeometry(matrix(...coeff,g.e,g.f),cw,ch),'origin-correct translation');
  sandbox.input.geometry=g;
  for(const [x,y,w,h] of [[0,0,cw,ch],[1,3,22,9],[cw-8,0,8,4]]){
   const b={x,y,w,h,score:.8},d=sandbox.codedBoxToDisplay(b);
   assert.deepEqual({...sandbox.displayBoxToCoded(d)},b);
   assert.ok(d.x>=0&&d.y>=0&&d.x+d.w<=g.w&&d.y+d.h<=g.h);
   if(x===0&&y===0)assert.deepEqual({...d},{x:0,y:0,w:g.w,h:g.h,score:.8});
  }
 }
});
test('shear, non-right-angle rotation, scale, perspective and displaced view cannot silently approximate a rotation',()=>{
 for(const m of [null,[],matrix(.9,0,0,.9),matrix(1,0,.1,1),matrix(.5,.5,-.5,.5),matrix(1,0,0,1,4,0),
                 matrix(-1,0,0,1,0,9),matrix(0,1,1,1),[65536,0,1,0,65536,0,0,0,1<<30]]){
  assert.equal(sandbox.trackGeometry(m,320,180),null);
 }
});
test('local preview changes only 36 verified matrix bytes (v0/v1 and extended headers)',async()=>{
 for(const version of [0,1])for(const extended of [false,true]){
  const start=17,base=extended?16:8,pos=base+(version?52:40),len=pos+44;
  const buf=Buffer.alloc(start+len+33,0x39),track=buf.subarray(start),m=matrix(-1,0,0,1,320);
  track.writeUInt32BE(extended?1:len,0);track.write('tkhd',4);if(extended)track.writeBigUInt64BE(BigInt(len),8);
  track[base]=version;track.writeUInt32BE(7,base+(version?20:12));m.forEach((v,i)=>track.writeInt32BE(v,pos+i*4));
  const original=new Blob([buf],{type:'video/mp4'}),parsed={trackHeaderStart:start,videoTrack:{id:7},geometry:sandbox.trackGeometry(m,320,180)};
  const edited=Buffer.from(await(await sandbox.codedPlaybackBlob(original,parsed)).arrayBuffer());
  const expected=Buffer.from(buf);matrix(1,0,0,1).forEach((v,i)=>expected.writeInt32BE(v,start+pos+4*i));
  assert.deepEqual(edited,expected);assert.deepEqual(Buffer.from(await original.arrayBuffer()),buf);
  await assert.rejects(sandbox.codedPlaybackBlob(original,{...parsed,videoTrack:{id:8}}));
  await assert.rejects(sandbox.codedPlaybackBlob(original,{...parsed,geometry:{matrix:matrix(0,1,-1,0)}}));
  await assert.rejects(sandbox.codedPlaybackBlob(original.slice(0,start+len-1),parsed));
 }
});

test('same-size native video is not proof for cropping, aspect or multiple sample descriptions',()=>{
 const check=e=>sandbox.fullFrameSampleEntry(e,320,180);
 const clap={cleanApertureWidthN:640,cleanApertureWidthD:2,cleanApertureHeightN:180,cleanApertureHeightD:1,horizOffN:0,horizOffD:1,vertOffN:0,vertOffD:1};
 assert.ok(check([{}]));assert.ok(check([{pasp:{hSpacing:4,vSpacing:4},clap}]));
 for(const entries of [[],[{},{}],[{pasp:{hSpacing:4,vSpacing:3}}],[{clap:{...clap,cleanApertureWidthN:600}}],
                       [{clap:{...clap,horizOffN:1}}],[{clap:{...clap,vertOffD:0}}]])assert.equal(check(entries),false);
});
