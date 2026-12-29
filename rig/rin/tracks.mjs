// Project-local copy of the functions used from hd2d-character-motion:
// gameplay/衔接/{衔接器,支撑点}.mjs and gameplay/特效/刀路.mjs.
// Keep the offline build independent of the external study folder.
// Pre-IK controls only. The clock is supplied by the caller. Velocities are per tick.
// Author continuous angles on the intended side of the body before building a track.
export function track(rows) {
  const count = rows[0].length
  if (rows.length < 2 || rows[0][0] !== 0 || rows.some((row, i) =>
    row.length !== count || !row.every(Number.isFinite) || i && row[0] <= rows[i-1][0]))
    throw Error('Pose rows must start at 0, increase in time and have equal finite channels')
  // Harmonic slopes for same-sign segments. No overshoot at a reversal.
  const slopes = rows.map((b,i) => b.slice(1).map((v,k) => {
    if (i === 0 || i === rows.length - 1) return 0
    const a = rows[i-1], c = rows[i+1]
    const h = b[0]-a[0], j = c[0]-b[0]
    const l = (v-a[k+1])/h, r = (c[k+1]-v)/j
    return l*r <= 0 ? 0 : 3*(h+j)/((h+2*j)/l + (2*h+j)/r)
  }))
  return function sample(t) {
    let i = 1
    while (i < rows.length-1 && rows[i][0] < t) ++i
    const a = rows[i-1], b = rows[i], d = b[0]-a[0]
    const u = Math.min(1, Math.max(0,(t-a[0])/d))
    // Preserve exact keyed contacts. In particular a zero foot lift must stay exactly zero.
    if (u===0 || u===1) {
      const j = u===0 ? i-1 : i
      return {q:rows[j].slice(1),v:slopes[j].slice()}
    }
    const q = [], v = []
    for (let k = 1; k < count; ++k) {
      const left = slopes[i-1][k-1], right = slopes[i][k-1]
      const delta = (b[k]-a[k])/d
      const c2 = 3*delta-2*left-right, c3 = left+right-2*delta
      q.push(a[k]+d*u*(left+u*(c2+u*c3)))
      v.push(left+u*(2*c2+3*u*c3))
    }
    return {q,v}
  }
}

// Apply the correction to the moving destination. At t=0 the result has the
// outgoing position AND velocity. Both corrections are gone by the deadline.
// No step advances in this function, so a hold or two cameras cannot age the pose twice.
export function join(outgoing, incoming, duration) {
  if (!(Number.isFinite(duration) && duration > 0)) throw Error('Positive blend duration required')
  const first = incoming(0)
  if (outgoing.q.length !== first.q.length || outgoing.v.length !== first.v.length)
    throw Error('Pose channels do not match')
  const dq = first.q.map((x,i)=>outgoing.q[i]-x)
  const dv = first.v.map((x,i)=>outgoing.v[i]-x)
  return function sample(t) {
    if (t >= duration) return incoming(t)
    if (t <= 0) return {q:outgoing.q.slice(),v:outgoing.v.slice()}
    const u = t/duration, w = 1-u, dst = incoming(t)
    const q = dst.q.map((x,i)=>x+w*w*((1+2*u)*dq[i]+t*dv[i]))
    const v = dst.v.map((x,i)=>x-6*u*w*dq[i]/duration + w*(1-3*u)*dv[i])
    return {q,v}
  }
}

// One instance per foot. Only horizontal correction on a flat, stationary floor.
// Root and anchor are in world units. Ankle and ankle-to-sole offsets are local XZ.
// Yaw is in radians. The caller chooses support intervals (do not infer them from height).
export function groundLock() {
  let anchor, dx=0, dz=0
  function clear(){anchor=undefined;dx=dz=0}
  function target(ankle,offset,root,yaw,scale,plant,release=1) {
    const c=Math.cos(yaw),s=Math.sin(yaw)
    if(plant) {
      const x=ankle[0]+offset[0], z=ankle[2]+offset[1]
      const wx=root[0]+scale*(c*x-s*z), wz=root[1]+scale*(s*x+c*z)
      anchor??=[wx,wz]
      dx=anchor[0]-wx;dz=anchor[1]-wz
    } else {
      anchor=undefined
      if(release>=1){clear();return ankle}
    }
    // Decay the LAST offset after toe-off, not the old world constraint.
    const u=plant?0:Math.max(0,release)
    const weight=(1-u)*(1-u)*(1+2*u)/scale
    const q=ankle.slice()
    q[0]+=weight*(c*dx+s*dz)
    q[2]+=weight*(-s*dx+c*dz)
    return q
  }
  return {target,clear}
}

const mix=(a,b,u)=>a+(b-a)*u
// Interpolate the direction on a sphere. Linear screen-space endpoints would shorten
// a turning weapon. Split large reversals at an authored intermediate pose.
export function sweep(a,b,steps=12){
  const dir=s=>s.tip.map((v,i)=>v-s.heel[i])
  const u=dir(a),v=dir(b),p=Math.hypot(...u),q=Math.hypot(...v)
  const dot=u.reduce((s,x,i)=>s+x*v[i],0)/(p*q)
  const angle=Math.acos(Math.max(-1,Math.min(1,dot)))
  if(angle>Math.PI*2/3)return []
  return Array.from({length:steps+1},(_,i)=>{
    const t=i/steps
    const weight=k=>angle<.0001?k:Math.sin(k*angle)/Math.sin(angle)
    const heel=a.heel.map((x,j)=>mix(x,b.heel[j],t))
    const tip=heel.map((x,j)=>x+mix(p,q,t)*(weight(1-t)*u[j]/p+weight(t)*v[j]/q))
    return {heel,tip}
  })
}
