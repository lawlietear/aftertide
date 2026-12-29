import {Matrix4,Vector3} from 'three'

// The visible material and physical depth have already won their 3x3 sample vote.
// Retouch only those texels. Never paint over a hand, hair, a weapon, or the silhouette.
export function facialPass(size,base,axis,density,names,packs){
  const index=key=>names.indexOf(key)+1
  const skin=index('porcelain'),iris=index('iris'),lash=index('lash'),lip=index('lip')
  const matrix=new Matrix4(),v=new Vector3()
  const allowed=id=>id===skin||id===lash||id===iris
  function xy(x,y,z){
    v.set(x,y,z).applyMatrix4(matrix)
    return [Math.floor(axis+v.x*density),Math.floor(base-v.y*density)]
  }
  // At full resolution the model already supplies a distinct iris, upper
  // lash and eye corners. Shade the visible surface, including the whole
  // projected lid when blinking. Never stretch the low-res eye stencil.
  function eyes(model,view,ids,rgba){
    const radius=Math.ceil(2.4*density)
    for(const eye of model.eyes){
      matrix.multiplyMatrices(view,eye.matrixWorld)
      const normal=matrix.elements[2],out=eye.position.z>0?-1:1
      const [x,y]=xy(.6,-.32,.15*out)
      let sparkle=0,nearest=Infinity
      for(let dx=-radius;dx<=radius;dx++)for(let dy=-radius;dy<=radius;dy++){
        const at=(y+dy)*size+x+dx,id=ids[at]
        if(id!==iris&&id!==lash)continue
        if(model.blink){
          const arch=Math.round((dx/(density*1.52))**2)
          const lid=-arch-(model.blink===1?1:0)
          const key=dy===lid||dy===lid-1&&dx*out>=2?lash:
            model.blink===1&&dy===0&&id===iris?iris:skin
          ids[at]=key
          rgba[at]=packs[key-1][key===skin?(dy<lid?1:2):key===lash?1:2]
        }else if(id===iris){
          const d=dx*dx+(dy+1)**2
          if(d<nearest){sparkle=at;nearest=d}
          rgba[at]=packs[iris-1][dy<0?0:dy===0?1:2]
        }
      }
      if(sparkle&&normal>.32&&nearest<3)rgba[sparkle]=packs[iris-1][3]
    }
  }
  return (model,view,ids,rgba)=>{
    matrix.multiplyMatrices(view,model.head.matrixWorld)
    const front=matrix.elements[2]
    if(front<-.35&&!(density>=2&&model.blink))return
    const [mx,my]=xy(4.82,-3.66,0)
    const mouth=my*size+mx
    if(front>.64&&ids[mouth]===skin&&ids[mouth-size]===skin&&ids[mouth+size]===skin){
      ids[mouth]=lip
      rgba[mouth]=packs[lip-1][2]
    }
    if(density>=2)return eyes(model,view,ids,rgba)
    let fragment=-1
    for(const eye of model.eyes){
      matrix.multiplyMatrices(view,eye.matrixWorld)
      const normal=matrix.elements[2]
      if(normal<.04&&front<=.12&&model.blink!==2)continue
      const [x,y]=xy(.4,.03,0)
      const at=y*size+x
      const outer=eye.position.z>0?-1:1
      let evidence=0
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const id=ids[at+dy*size+dx]
        if(id===iris||id===lash)evidence++
      }
      const put=(pos,key,tone)=>{
        if(!allowed(ids[pos]))return
        ids[pos]=key
        rgba[pos]=packs[key-1][tone]
      }
      // Do not extend the far eye at a grazing angle. An isolated speck
      // at the silhouette can survive even when the eye faces away.
      if(evidence<2||normal<.04){
        if(model.blink===2||normal<.04&&front>.12){
          for(let dy=-1;dy<=2;dy++)for(let dx=-1;dx<=1;dx++){
            const j=at+dy*size+dx
            if(ids[j]!==iris)continue
            const rim=!ids[j-1]||!ids[j+1]
            if(model.blink===2)put(j,skin,1)
            else if(rim&&ids[j-size]!==iris&&ids[j+size]!==iris)fragment=j
          }
        }
        continue
      }
      // Only the visible eye surface can close. Both lids use the same frame.
      if(model.blink){
        for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
          const j=at+dy*size+dx
          if(ids[j]===iris||ids[j]===lash)put(j,skin,dy<0?1:2)
        }
        for(const d of [0,outer,-outer])put(at+d,lash,1)
        if(model.blink===1)put(at+size,iris,2)
        continue
      }
      // Keep top lash, iris and reflected light together as the head moves.
      const wide=normal>.55&&density>1
      // If a fringe, sleeve or blade hides every destination, preserve any
      // exposed iris at the edge of the mask instead of erasing it.
      if(!allowed(ids[at])&&!allowed(ids[at+size])&&!(wide&&allowed(ids[at+size+outer])))continue
      // Suppress single iris samples left at the outer corners by the subpixel vote.
      // Keep the light on the lower rim, away from the upper lash.
      for(let dy=-1;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
        const j=at+dy*size+dx
        if(ids[j]===iris)put(j,dy<=0?lash:skin,dy<=0?1:2)
      }
      put(at-size,lash,0)
      put(at-size+outer,lash,0)
      if(normal>.4)put(at-size-outer,lash,1)
      put(at,iris,1)
      put(at+size,iris,wide?2:3)
      if(wide){
        put(at+outer,lash,1)
        put(at+size+outer,iris,3)
        if(ids[at-outer]===skin)put(at-outer,skin,3)
      }else if(normal>.24)put(at+outer,lash,1)
    }
    // Resolve a far-side speck only after both eyes are complete. A fringe
    // or blade may hide the near eye, leaving this as the only visible iris.
    if(fragment>=0&&ids[fragment]===iris){
      for(let y=-2;y<=1;y++)for(let x=-6;x<=6;x++){
        if(Math.abs(x)<2)continue
        const j=fragment+y*size+x
        if(ids[j]!==iris||ids[j+size]!==iris)continue
        ids[fragment]=skin
        rgba[fragment]=packs[skin-1][1]
        return
      }
    }
  }
}
