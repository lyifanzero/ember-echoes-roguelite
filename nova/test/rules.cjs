const assert=require('node:assert/strict'),fs=require('node:fs');
const code=['data','world','skills','enemies'].map(k=>fs.readFileSync(__dirname+'/../src/'+k+'.js','utf8')).join('\n');
const run=new Function('assert',code+`
let total=0;
for(let pet=0;pet<3;pet++)for(let pal=0;pal<6;pal++)for(let branch=0;branch<2;branch++){
 const r=runState(pet,pal);r.stage=2;r.branch=branch;
 const b=combat(r);
 assert(activate(b,1,0));assert.equal(r.refunds,1);assert.equal(b.charges,2);
 for(let j=0;j<60;j++)step(b,1/60,0,0);
 assert(r.kills>0);
 assert(Number.isFinite(b.x+b.y+r.hp));assert(!b.cast);
 if(pet===2)assert(b.zones.some(z=>!z.clone));
 total++
}
for(let i=0;i<fusions.length;i++){
 const r=runState(i%3,i%6),[a,c]=fusions[i];
 adopt(r,a);adopt(r,c);r.level=3;
 assert(draft(r).includes(i+6));adopt(r,i+6);assert(!draft(r).includes(i+6));
 const b=combat(r);r.energy=100;step(b,1/60,0,0);assert(b.surge>0);
 for(let j=0;j<540&&b.surge;j++)step(b,1/60,0,0,true);
 assert.equal(b.surge,0);assert(r.feverBest>0);assert(Number.isFinite(r.kills))
}
{
 const r=runState(0,5),b=combat(r);
 b.inv=0;damage(b,500);assert(!r.revive&&r.hp===r.max&&b.surge>0);b.inv=0;damage(b,500);assert.equal(b.end,'dead');
 const p=fresh();r.rescued=[3,4];r.safe=1;
 assert.deepEqual(settle(p,r,false,false).saved,[4]);assert.deepEqual(settle(p,r,false,true).newFaces,[3]);
 assert.deepEqual(settle(p,r,true,false).newFaces,[]);assert.equal(p.wins,1);
}
{
 const r=runState(0,0);r.stage=3;
 const b=combat(r);
 hit(b,b.core,99999);assert(b.core.hp>0);step(b,1/60,0,0);assert.equal(b.phase,1);
 b.phaseTime=0;hit(b,b.core,99999);for(let j=0;j<6;j++)step(b,1/60,0,0);assert.equal(b.phase,2);b.phaseTime=0;
 hit(b,b.core,99999);assert.equal(b.end,'win');
 const c=combat(r);c.t=c.limit-.005;step(c,1/60,0,0);assert.equal(c.end,'time')
}
console.log(total+' team and route combinations, '+fusions.length+' fusions, fever, revive, saving, boss phases and timeout passed.')
`);
run(assert)
