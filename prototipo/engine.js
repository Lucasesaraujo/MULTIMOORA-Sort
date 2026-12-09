/* ---------- MULTIMOORA-Sort: motor de cálculo (puro, sem DOM) ---------- */
const MM=(()=>{
const TOL=1e-12;
const normW=crit=>{const s=crit.reduce((a,c)=>a+Math.max(0,+c.w||0),0);return crit.map(c=>s>0?Math.max(0,+c.w||0)/s:1/crit.length)};
/* Eq. 11: min–max com domínio conhecido; custo invertido uma única vez */
const normRow=(v,crit)=>v.map((x,j)=>{const c=crit[j],d=c.max-c.min;let r=d>0?(c.t==='max'?(x-c.min)/d:(c.max-x)/d):.5;return Math.min(1,Math.max(0,r))});
function lenses(R,w,refFixed){
  const n=w.length;
  const ref=refFixed?Array(n).fill(1):w.map((_,j)=>Math.max(...R.map(r=>r[j])));
  const y=R.map(r=>r.reduce((a,v,j)=>a+w[j]*v,0));
  const z=R.map(r=>Math.max(...r.map((v,j)=>w[j]*Math.abs(ref[j]-v))));
  const u=R.map(r=>r.reduce((a,v,j)=>a*(w[j]>0?Math.pow(v,w[j]):1),1));
  return {ref,y,z,u};
}
/* ahead[i][j]=1 quando i fica estritamente à frente de j; empate vale 0 */
const aheadM=(vals,hi)=>vals.map((a,i)=>vals.map((b,j)=>i!==j&&(hi?a-b>TOL:b-a>TOL)?1:0));
const rankOf=(vals,hi)=>vals.map(v=>1+vals.filter(u=>hi?u-v>TOL:v-u>TOL).length);
function matSq(M){const m=M.length;return M.map((r,i)=>r.map((_,j)=>{let s=0;for(let k=0;k<m;k++)s+=r[k]*M[k][j];return s}))}
/* núcleo: V=[X;P] normalizada, nAlt primeiras linhas são alternativas */
function core(R,w,nAlt,opt={}){
  const L=lenses(R,w,opt.refFixed),m=R.length;
  const Ms=[aheadM(L.y,true),aheadM(L.z,false),aheadM(L.u,true)];
  /* μ = Σ (M + M²); δ* só precisa de somas, O(m²) */
  const part=Ms.map(M=>{
    const rowAll=M.map(r=>r.reduce((a,b)=>a+b,0));
    const rowAlt=M.map(r=>{let s=0;for(let j=0;j<nAlt;j++)s+=r[j];return s});
    const all=M.map((r,i)=>rowAll[i]+r.reduce((a,v,k)=>a+v*rowAll[k],0));
    const alt=M.map((r,i)=>rowAlt[i]+r.reduce((a,v,k)=>a+v*rowAlt[k],0));
    return {all,alt};
  });
  const perLens=part.map((p,l)=>R.map((_,i)=>i<nAlt?p.all[i]:p.alt[i]));
  const ds=R.map((_,i)=>perLens[0][i]+perLens[1][i]+perLens[2][i]);
  let d;
  if(opt.delta==='literal'){
    const nrm=(idx)=>{const v=idx.map(i=>ds[i]),lo=Math.min(...v),hi=Math.max(...v);return idx.map(i=>hi-lo>TOL?(ds[i]-lo)/(hi-lo):1)};
    const A=[...Array(nAlt).keys()],P=[...Array(m-nAlt).keys()].map(i=>i+nAlt);
    d=[...nrm(A),...(P.length?nrm(P):[])];
  }else{
    const lo=Math.min(...ds),hi=Math.max(...ds);d=ds.map(v=>hi-lo>TOL?(v-lo)/(hi-lo):1);
  }
  return {R,L,Ms,perLens,ds,d,pos:[rankOf(L.y,true),rankOf(L.z,false),rankOf(L.u,true)]};
}
function fullMu(Ms){const T=Ms.map(M=>{const S=matSq(M);return M.map((r,i)=>r.map((v,j)=>v+S[i][j]))});return {T,mu:T[0].map((r,i)=>r.map((v,j)=>v+T[1][i][j]+T[2][i][j]))}}
/* Seção 3.4: classes C1 (melhor) … Ck. dp = δ dos perfis, do melhor para o pior */
function classify(da,dp,variant){
  if(variant==='B'){for(let h=0;h<dp.length;h++){if(da>=dp[h]-TOL)return h}return dp.length}
  let best=0,bd=Infinity;dp.forEach((p,h)=>{const dd=Math.abs(da-p);if(dd<bd-TOL||(Math.abs(dd-bd)<=TOL&&h>best)){bd=dd;best=h}});return best;
}
function shiftProfiles(P,crit,s){
  if(!s)return P;return P.map(p=>({n:p.n,v:p.v.map((x,j)=>{const c=crit[j],d=(c.max-c.min)*s;return Math.min(c.max,Math.max(c.min,c.t==='max'?x+d:x-d))})}));
}
/* cfg: {crit,alts,prof,variant,delta,mode,shift} */
function solve(cfg){
  const w=normW(cfg.crit),P=shiftProfiles(cfg.prof,cfg.crit,cfg.shift||0);
  const X=cfg.alts.map(a=>normRow(a.v,cfg.crit)),PR=P.map(p=>normRow(p.v,cfg.crit)),n=X.length;
  const G=core([...X,...PR],w,n,{delta:cfg.delta});
  const dp=G.d.slice(n);
  const cls=X.map((_,i)=>classify(G.d[i],dp,cfg.variant));
  let pair=null;
  if(cfg.mode==='par'){
    /* extensão da equipe: cada alternativa contra cada perfil, isoladamente, com ponto de referência fixo (ideal do domínio) */
    pair=X.map(x=>{
      const vs=PR.map(pr=>{const L=lenses([x,pr],w,true);const a=[L.y[0]-L.y[1]>TOL,L.z[1]-L.z[0]>TOL,L.u[0]-L.u[1]>TOL],b=[L.y[1]-L.y[0]>TOL,L.z[0]-L.z[1]>TOL,L.u[1]-L.u[0]>TOL];
        const wa=a.filter(Boolean).length,wb=b.filter(Boolean).length;return {wa,wb,s:wa-wb,dy:Math.abs(L.y[0]-L.y[1]),lens:a.map((v,k)=>v?1:b[k]?-1:0)}});
      let cl;
      if(cfg.variant==='B'){cl=vs.length;for(let h=0;h<vs.length;h++){if(vs[h].wa>=vs[h].wb){cl=h;break}}}
      else{cl=0;vs.forEach((v,h)=>{const c=vs[cl];if(Math.abs(v.s)<Math.abs(c.s)||(Math.abs(v.s)===Math.abs(c.s)&&(v.dy<c.dy-TOL||(Math.abs(v.dy-c.dy)<=TOL&&h>cl))))cl=h})}
      return {vs,cls:cl};
    });
  }
  const finalCls=pair?pair.map(p=>p.cls):cls;
  const order=[...Array(n).keys()].sort((a,b)=>G.d[b]-G.d[a]||G.ds[b]-G.ds[a]);
  return {w,P,G,dp,cls:finalCls,clsArtigo:cls,pair,order,n};
}
const classesOf=cfg=>solve(cfg).cls;
/* testes de reversão: remover cada alternativa, incluir ideal e anti-ideal */
function reversal(cfg){
  const base=classesOf(cfg),out={changes:0,scen:0,list:[]};
  cfg.alts.forEach((a,r)=>{
    const alts=cfg.alts.filter((_,i)=>i!==r);if(alts.length<1)return;
    const c=classesOf({...cfg,alts});out.scen++;
    const idx=cfg.alts.map((_,i)=>i).filter(i=>i!==r);
    const ch=idx.map((i,k)=>[i,base[i],c[k]]).filter(t=>t[1]!==t[2]);
    if(ch.length){out.changes+=ch.length;out.list.push({how:'sem '+a.n,ch})}
  });
  [['ideal',c=>c.t==='max'?c.max:c.min],['anti-ideal',c=>c.t==='max'?c.min:c.max]].forEach(([nm,f])=>{
    const extra={n:nm,v:cfg.crit.map(f)},c=classesOf({...cfg,alts:[...cfg.alts,extra]});out.scen++;
    const ch=cfg.alts.map((_,i)=>[i,base[i],c[i]]).filter(t=>t[1]!==t[2]);
    if(ch.length){out.changes+=ch.length;out.list.push({how:'com alternativa '+nm,ch})}
  });
  return out;
}
/* contrafactual simples: menor mudança num único critério, dentro do domínio, que leva à classe melhor vizinha */
function counterfactual(cfg,i){
  const base=classesOf(cfg)[i];if(base===0)return null;
  return cfg.crit.map((c,j)=>{
    const x=cfg.alts[i].v[j],lim=c.t==='max'?c.max:c.min;
    if(c.t==='max'?lim<=x:lim>=x)return {j,t:null};
    const test=v=>{const alts=cfg.alts.map((a,k)=>k===i?{n:a.n,v:a.v.map((q,jj)=>jj===j?v:q)}:a);return classesOf({...cfg,alts})[i]<base};
    if(!test(lim))return {j,t:null};
    let lo=x,hi=lim;for(let it=0;it<36;it++){const mid=(lo+hi)/2;if(test(mid))hi=mid;else lo=mid}
    return {j,t:hi};
  });
}
return {normW,normRow,lenses,core,fullMu,classify,solve,reversal,counterfactual,shiftProfiles};
})();
if(typeof module!=='undefined')module.exports=MM;
