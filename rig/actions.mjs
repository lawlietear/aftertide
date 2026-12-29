// Authored pose bank. Keep the channels in local model units and time in [0,1].
// Gameplay chooses phases and contacts. Profiles change the visible motion only.
import {s,c,rad} from './mesh.mjs'
// Phase, hip Y/X, spinal pitch and twist, right hand XYZ, blade elevation/yaw,
// left hand XYZ, foot spread. Contacts land at 12/24, 10/22, 16/32.
const guard=[25.8,0,7,14,6,23,7,199,8,6,29,-6,8.9]
const low=[20,4,31,36,23,17.5,7,-16,12,-5,30,-8,16]
const high=[23.1,.6,12,6,4,36.6,9.5,146,3,9.6,29,-6.8,9]
// The load ends exactly where the release begins. The steel sweeps
// outboard (+Z) before the wrist crosses the hip, keeping it clear of
// the head and waist even when a quick tap abbreviates the load.
const loaded=[17.5,-4,28,-41,2,18,11,185,12,9,21,4,17]
const attacks={
 // Shake water from the blade outside the right shoulder, then lower
 // the wrist. The boots stay planted as the left hand returns to the sash.
 salute:[
 [0,...guard],
 [.12,24.2,-1,13,-17,3,24,10,182,18,10,30,-6,8.9],
 [.26,25.2,-1,2,-24,6,37,13,147,21,8,36,-5,8.9],
 [.39,25.5,0,-3,-13,9,44,11,103,16,6,37,-5,8.9],
 [.46,25.5,0,-3,-10,10,44,11,97,13,6,37,-5,8.9],
 [.515,24.7,1,5,11,17,38,10,61,8,5,34,-6,8.9],
 [.575,21.4,2,28,42,25,20,7,-9,4,-6,29,-8,8.9],
 [.63,21.8,2,26,43,24,18,8,-14,-3,-7,29,-7,8.9],
 [.71,22.6,2,20,27,19,20,11,-9,-46,0,26,-6,8.9],
 [.83,24.4,1,10,10,12,23,12,4,-119,6,28,-5,8.9],
 [.94,25.6,0,4,11,7,23,8,17,-164,5,29,-5,8.9],
 [1,25.8,0,7,14,6,23,7,19,-172,6,29,-6,8.9]],
 plunge:[
 [0,...guard],
 [.10,17,-3,44,-31,0,16,10,185,15,12,22,-6,13],
 [.22,28,0,18,-22,4,37,12,143,14,14,34,-6,10],
 [.33,44,3,-2,-9,6,62,11,118,12,10,53,-8,13],
 [.42,48,5,8,4,11,67,10,89,7,8,55,-7,15],
 [.50,33,6,30,26,23,48,9,42,3,0,45,-9,18],
 [.58,12,9,64,49,33,13,5,-9,4,-8,24,-6,21],
 [.65,11,10,69,54,34,10,4,-11,19,-6,26,-8,21],
 [.77,13,8,57,34,27,12,9,-5,-55,-1,28,-6,19],
 [.88,18,3,32,12,18,19,13,9,-135,8,25,-5,14],
 [1,25.8,0,7,14,6,23,7,19,-172,6,29,-6,8.9]],
 wheel:[
 [0,25.8,0,7,14,6,23,7,-19,-172,6,29,-6,8.9],
 [.10,18,-4,32,-34,-1,21,10,1,-170,13,24,-5,15],
 [.23,15,-2,39,-43,6,18,14,5,-141,12,17,-5,17],
 [.295,17,2,32,2,21,25,15,8,-72,7,22,-7,17],
 [.36,18,5,35,48,32,21,4,2,0,-8,31,-7,17],
 [.46,24,4,19,54,26,31,6,10,5,-12,34,-7,12],
 [.56,29,1,8,48,21,36,6,16,8,-12,33,-7,10],
 [.66,25,4,21,40,28,33,7,11,4,-10,31,-7,16],
 [.76,13,8,63,51,33,15,5,0,1,-8,30,-8,21],
 [.85,15,6,49,29,28,12,9,3,-43,-5,27,-6,17],
 [.93,22,1,26,11,16,19,14,5,-115,8,26,-7,14],
 [1,25.8,0,7,14,6,23,7,19,-172,6,29,-6,8.9]],
 cross:[
 [0,...low],
 [.105,13,1,59,19,21,7,10,-6,39,-2,25,-5,17],
 [.27,13,-1,58,-36,13,8,12,-7,72,7,22,-6,19],
 [.35,14,0,58,4,26,12,12,6,35,3,26,-7,20],
 [.41,20,7,34,44,31,32,5,36,-4,-9,32,-8,19],
 [.52,26,5,9,35,17,50,8,79,6,-7,33,-7,15],
 [.605,22,4,18,-8,16,44,12,66,29,6,27,-6,17],
 [.68,14,9,61,48,33,16,6,-10,0,-6,29,-7,21],
 [.74,13,9,66,53,33,11,6,-8,-24,-10,31,-7,20],
 [.89,20,2,37,22,15,19,14,7,-112,5,26,-6,15],
 [1,25.8,0,7,14,6,23,7,19,-172,6,29,-6,8.9]],
 pierce:[
 [0,...low],
 [.12,15,-3,36,-12,14,19,12,2,11,13,34,-10,16],
 [.24,12,-8,43,-46,4,19,11,4,6,17,17,-4,19],
 [.32,13,-7,49,-37,11,18,10,2,1,18,23,-12,20],
 [.45,14,6,67,25,30,18,7,2,0,-3,29,-7,20],
 [.53,14,10,67,48,34.1,18,4,2,0,-6,29,-8,20],
 [.65,16,8,58,48,34,19,5,4,3,-9,28,-7,20],
 [.78,21,5,41,32,27,22,9,9,-26,-6,29,-7,16],
 [.90,23,2,23,14,16,23,13,14,-103,7,29,-5,12],
 [1,25.8,0,7,14,6,23,7,19,-172,6,29,-6,8.9]],
 load:[
 [0,...guard],
 [.21,23.5,-.8,14,3,7,22,8,195,8,11,26,-3,12],
 [.42,20.3,-1.8,26,-19,7,20,10,189,9,12,23,2,15],
 [.67,18.3,-3.2,32,-35,4,18.4,11,184,11,10,21,4,16],
 [1,...loaded]],
 iai:[
 [0,...loaded],
 [.119,14.1,-4.3,39,-47,1.4,14.7,11,179,19,12,17,3,18.5],
 [.224,15,.7,51,13,19.5,15.6,16,173,99,6.7,17.6,-6.4,20],
 [1/3,15.7,8,49,52,33,18,5,175,180,-6,29,-8,21],
 [.477,16.4,10.2,45,55,31.6,23.6,4.6,162,203,-9.3,32,-9,21],
 [.779,21.3,4.7,18,18,20.3,22.3,14,181,110,1.2,29.6,-7,16],
 [1,...guard]],
 skate:[
 [0,18.5,5,32,15,6,18,10,190,13,6,24,-11,17],
 [.11,16.6,3,39,-26,1,15,10,185,19,15,21,-8,19],
 [.21,15.2,3,48,-17,10,14,13,179,52,15,19,-9,21],
 [.3,14.9,6,50,14,21,14,15,178,115,8,18,-10,21],
 [.4,14.3,8,54,53,32,13,6,181,180,2,23,-10.5,21],
 [.54,16.3,10,47,56,31.4,19.9,5.8,163,202,1.5,26.8,-12,20],
 [.732,21.8,7.8,25,48,28.7,23.2,6.4,174,180,-1.8,31.7,-10.2,16],
 [1,20,4,31,36,23,17.5,7,196,192,-5,30,-8,16]],
 tide:[
 [0,...guard],
 [.12,19,-2,26,-14,3.5,25,14,153,22,11,24,-5,12],
 [.2,17,-3,32,-33,-4,31,15,137,24,12,21,-5,13],
 [.31,17,1,34,20,16,32,14,98,-37,9,17,-5,14],
 [.39,17,3,42,47,27,28,8,21,-26,1,21,-7,14],
 [.5,20,2,25,54,28,28,1,-2,-7,-6,27,-7,12],
 [.64,22,1,16,47,24,26,4,-8,-14,-5,32,-7,11],
 [.73,20,0,18,22,19,22,9,-10,-58,0,28,-8,12],
 [.83,19,0,19,0,11,20,14,-5,-145,7,27,-6,13],
 [.92,22,-1,14,4,7,21,11,8,-169,9,27,-6,11],
 [1,25.8,0,7,14,6,23,7,19,-172,6,29,-6,8.9]],
 // Unweight the lead foot and fold the wrist. The hips go forward
 // under a lifted chest before the edge drops; brake on the lead leg.
 cut:[
 [0,...guard],
 [.14,22.9,-2.4,15,-27,-5.1,32.8,11,163,12,11.4,31,-7,9.5],
 [.29,20.1,-2.1,8,-47,-9.2,43.5,12.4,124,8,14.6,31.6,-7.6,14.8],
 [.367,21.6,1.7,4,-21,6.4,48.7,12,86,2,12.5,27.6,-8.5,17.3],
 [.50,17.3,8.8,41,44,34,17.6,5.1,-4,0,3.1,23.2,-10,20],
 [.66,16.2,10.5,45,51,30.7,12.9,6,-11,32,1.1,29.5,-11.5,20],
 [.79,18.2,7.3,35,42,26.6,14,7.1,-11,31,-1.7,31.5,-10,19],
 [1,...low]],
 // The rear leg pushes as the inside shoulder opens. The wrist peaks
 // a beat after the chest and the front knee follows the hand upwards.
 rise:[
 [0,...low],
 [.293,15.6,.5,46,7,20,10.8,10,-12,29,-2.7,28.5,-9,18],
 [5/11,19,5.4,34,34,30,19,5,10,-3,-3.8,24.7,-9,18.5],
 [.52,23.5,7.3,14,45,28,32,6,38,3,-5,23,-10.5,17],
 [.61,28.7,7,-3,38,20,47.6,8,69,6,-5,25,-10,14.75],
 [.722,30.8,5.6,-10,27,10.4,55,10,103,4,-5.8,29.7,-9,13],
 [.878,25.4,2.1,3,13,5,45,10.6,134,3,3.4,31.7,-7.8,11.1],
 [1,...high]],
 split:[
 [0,...high],
 [.186,19.7,-2.4,21,-37,-5.8,32.4,11.7,174,16,15.4,28.7,-7,14.5],
 [.3,18.7,-.7,29,-32,3,30.5,12,151,25,16.6,24,-8,15],
 [.38,19.3,1.6,23,-9,11.6,34.2,14,101,-23,13.5,22,-9,16],
 [.43,19.7,3.4,16,17,20.2,34.8,12,45,-51,7.6,20,-9,17],
 [.5,18.1,5,36,54,32,24,3,0,0,.9,22.3,-10,20],
 [.60,19.2,4.2,30,51,29.8,25.6,5,2,5,-3.2,27.6,-11,19],
 [.69,22.1,1.5,16,43,24,29,5,4,13,-6.7,34,-10,15],
 [.78,23.6,-.6,9,20,17,29,10,2,-12,-2,36,-9,13],
 [.87,22.6,-.6,15,-9,10,24,13,-3,-69,8,33,-7,12],
 [.956,24,.3,10,6,5,22,10,-15,-139,9,31,-6,10],
 [1,25.8,0,7,14,6,23,7,-19,-172,6,29,-6,8.9]],
 // A skimming step: push from a compressed ankle, open the chest over
 // the tucked knee, then reach forward and receive the weight on one foot.
 dash:[
 [0,23,-1,18,7,4,22,9,197,11,11,27,-6,11],
 [.112,15.1,-1.7,43,-22,-2,15.3,11,191,14,17.1,22.3,-8,14],
 [.267,16.8,3.1,58,-39,-2.1,16.6,12,189,16,23.1,16.5,-10.3,16],
 [.464,19.1,6.3,57,-31,-1.4,18.1,13,186,15,29.9,18.4,-11.1,18],
 [.644,20.7,6.5,47,-16,-2.5,21.7,11,190,11,28.1,24.2,-10.4,16],
 [.817,22.2,5.6,32,4,-.3,21.8,10,195,9,20.4,27.7,-10.7,18],
 [1,19.8,4.8,32,15,3.5,19,10,190,13,10,24,-10,14]],
 coast:[
 [0,19.8,4.8,32,15,3.5,19,10,190,13,10,24,-10,14],
 [.14,18.4,5.3,36,19,5.5,17.7,10,191,13,6.5,23,-10,16],
 [.32,20.5,4.4,29,22,8,19.7,9,195,13,3,26,-10,15],
 [.57,23,2.6,16,22,8,22,8,200,11,2,28,-9,13],
 [.78,25.6,.9,9,16,7.3,23,7,201,8,4,30,-8,10],
 [.90,26.2,.2,6,15,6.6,23.5,7,200,8,5,30,-7,9.2],
 [1,...guard]],
 // The inside knee loads while the free leg cuts a wide skating arc.
 bank:[
 [0,22.8,3.2,28,-4,1,21,10,191,10,14,26,-8,14],
 [.135,20.1,3.8,33,13,.3,19,11,189,11,14,22.2,-9,15],
 [.286,17.2,.96,28,31,-3.8,16.9,12,188,15,14.4,20.3,-12.5,16],
 [.395,16.5,-1.5,20,27,-7.6,17.9,13,189,17,12,20.1,-16.1,14.5],
 [.573,18.3,-2.4,14,7,-8.6,23,12.5,194,19,12.4,23.1,-16.9,12],
 [.71,21.1,.8,21,-15,-5,22,11,195,15,17.2,27.5,-11.4,13],
 [.865,23.5,3.3,28,-26,-2,21,10,192,12,19.8,29.8,-8.3,14],
 [1,22.6,3.4,26,-16,1,21,10,190,11,16,27,-8,14]],
 hurt:[
 [0,...guard],
 [.18,20,-5,-36,5,5,28,10,209,7,6,40,-6,14],
 [.36,16,-8,-30,-17,1,25,11,199,10,2,34,-4,16],
 [.67,17,-6,21,-10,6,22,9,196,11,10,24,-4,14],
 [1,...guard]],
 vent:[
 [0,...guard],
 [.09,21.2,-.5,26,-9,6.7,18.6,8.4,193,11,10,24,-3,11],
 [.195,15.1,-2,44,-24,5.6,14.1,9,184,9,11.2,20,2.5,15],
 [.297,12.6,-4.6,49,-34,1.4,13.7,10.3,175,9,9.4,18.4,4.6,17],
 [.355,12,-6,39,-42,3,12,9,178,11,10,16,5,19],
 [.407,14,-1,32,-12,13,31,12,96,5,3,21,0,20],
 [.451,15,7,68,54,35,22,5,6,9,-8,30,-8,21],
 [.503,12,10,74,56,33,17.8,5,-8,17,-7,30.7,-7,21],
 [.552,13.2,10.1,68,52,33.5,19,5.3,-5,25,-6.7,33,-7,21],
 [.645,14.9,9,63,47,31,17,6,-10,42,-5,33,-8,20],
 [.739,15.7,8,58,42,26.5,13.8,6,-9,62,-4,32,-8,20],
 [.818,14.8,9.1,62,49,28.7,14.1,7.5,-4,22,1,31,-8,19],
 [.866,16.9,7,48,28,16,12,12,15,-54,10,28,-7,18],
 [.912,19.7,5,36,21,11,16,10.5,13,-92,11.1,28,-6,15.6],
 [.958,23.5,2.2,14,12,6,22,10,1,-142,9,29,-6,11.8],
 [1,25.8,0,7,14,6,23,7,-19,-172,6,29,-6,8.9]]
}
// Bake density for rule samples and offline export. The editable keys
// in each clip, not these samples, determine its principal poses.
export const actionCounts={idle:14,run:20,cut:25,rise:23,split:33,dash:17,hurt:12,vent:25,glide:20,bank:19,coast:16,load:15,iai:31,skate:21,tide:29,plunge:34,wheel:41,cross:36,pierce:30,salute:46}
export const cyclic=['idle','run','glide']
export const durations={idle:1/.91,run:102.3/310,cut:.346,rise:.32,split:.45,dash:.183,hurt:.204,vent:.87,glide:161.2/465,bank:.233,coast:.206,load:.52,iai:.34,skate:.255,tide:.4,plunge:.454,wheel:.52,cross:.367,pierce:.321,salute:1.04}

// A cycle is specified once, without a duplicate terminal pose. The idle
// breath eases out longer than it draws in. The two wrists settle in turn.
// Phase, hip Y/X, inclination, yaw, grip Y, free hand Y, blade elevation.
const idle=[
 [0,25.85,-1.03,5.43,13.1,23.41,29.22,198.6],
 [.114,26.12,-.89,5.21,14,23.68,29.53,199],
 [.258,26.4,-.67,4.15,14.98,24.33,29.98,200.5],
 [.337,26.43,-.65,3.77,15.36,24.5,30.05,201.31],
 [.446,26.24,-.72,3.52,14.98,24.42,29.86,201.55],
 [.627,25.88,-.91,3.94,13.55,23.86,29.21,200.61],
 [.772,25.62,-1.1,4.64,12.74,23.25,28.84,199.22],
 [.889,25.63,-1.12,5.18,12.66,23.12,28.95,198.41]
]
// Phase, hip Y/X, inclination, shoulder turn, two pairs of arm angles,
// then the ankle X/Y and roll. The other foot follows half a cycle later.
// The half-beats go contact, loading, push, flight, then reach at speed.
// A lightly carried free wrist leads the much shorter weapon arm.
const run=[
 [0,25.02,.18,13.2,11,-30,52,-59,-21,8.8,2.69,0],
 [.102,23.85,.81,10.7,1,-40,44,-37,1,2.068,2.69,0],
 [.21,25.36,1.52,11.9,-14,-53,24,-9.4,46,-5.06,3.89,-14],
 [.392,26.42,.66,15.8,-24,-64,-3,13,108,-13.9,13.3,-67],
 [.5,24.94,.2,12.8,-19,-61,-7,4,115,-11,16.4,-76],
 [.602,23.99,.74,10.1,-8,-52,2,-18,94,-3.52,15.7,-65],
 [.71,25.44,1.49,12.2,6,-40,20,-49,50,3.8,12,-42],
 [.892,26.33,.55,15.5,16,-29,48,-70,-15,12.8,6.65,-9]
]
const glide=[
 [0,23.2,2.89,36,11,-59,30,-77,-64,14,2.69,0],
 [.094,21.79,3.5,31,-4,-66,23,-56,-28,4.224,2.69,0],
 [.21,23.55,4.3,33,-22,-81,2,-11,44,-7.84,4.44,-21],
 [.337,25.08,3.71,39.7,-33,-91,-28,12,108,-15.88,11.21,-57],
 [.416,24.49,3.17,39.1,-31,-94,-41,14,124,-17.46,15.95,-70],
 [.5,23.16,2.89,35.7,-22,-89,-44,2,119,-13.8,18.1,-76],
 [.594,21.91,3.38,31,-12,-78,-31,-26,85,-4.04,17.04,-67],
 [.71,23.48,4.21,34,3,-67,-9,-62,24,6.3,14.61,-41],
 [.837,24.92,3.53,39.4,15,-58,18,-89,-37,16.7,10.31,-15],
 [.916,24.45,3.02,39.6,16,-56,29,-88,-65,18.54,6.65,-8]
]
function cycle(rows) {
  const loop=curve([[rows.at(-1)[0]-1,...rows.at(-1).slice(1)],...rows,
    [1,...rows[0].slice(1)],[1+rows[1][0],...rows[1].slice(1)]],true)
  return t=>loop(t%1)
}
const breathe=cycle(idle)
const steps=[cycle(run),cycle(glide)]
function stride(t,pace){
  if(pace<=0)return steps[0](t)
  if(pace>=1)return steps[1](t)
  const a=steps[0](t),b=steps[1](t)
  for(let k=0;k<a.length;k++)a[k]+=(b[k]-a[k])*pace
  return a
}
export function stepPose(t,pace){
  if(t<=.21){
    // Let the body finish passing the foot before the heel leaves the
    // ground. The forefoot is still carrying weight at the end of this arc.
    const u=Math.max(0,(t-.125)/.085)
    const pitch=-(14+7*pace)*u*u*(1.7-.7*u)
    return [8.8+5.2*pace-t*(66+38*pace),2.69*c(pitch*rad)-5.36*s(pitch*rad),pitch]
  }
  return stride(t,pace).slice(8)
}

// Ankle X, height and pitch for the lead and trailing foot, in the
// rotating pelvis frame. Values interpolate through a single push-off.
const footKeys={
 dash:curve([
  [0,9,2.69,0,-9,2.69,0],[.112,9.7,3.62,-12,-13.5,4.81,-34],
  [.267,4.15,7.6,-42,-18.7,6.1,-58],[.464,5.45,12.8,-64,-17.5,9.5,-59],
  [.644,10.9,13.7,-49,-14.6,12.4,-56],[.817,18.3,9.5,-25,-13.5,13.9,-54],
  [1,14,2.69,0,-13.7,8.1,-39]]),
 coast:curve([
  [0,14,2.69,0,-13.7,8.1,-39],[.26,14.3,2.69,0,-12.5,5.6,-33],
  [.465,10,2.69,0,-12.8,5,-25],[.63,8.8,2.69,0,-11.9,5.5,-23],
  [.82,8.9,2.69,0,-9.5,3.85,-10],[1,8.9,2.69,0,-8.9,2.69,0]]),
 bank:curve([
  [0,8,5,-16,-7,8,-48],[.135,7.3,5.4,-19,-11.2,10.2,-47],
  [.286,1.1,2.69,0,-12.2,8.4,-36],[.395,-.25,2.69,0,-11.6,6,-26],
  [.573,-4.2,3.99,-15,-6.2,7.2,-33],[.71,-8.1,6.3,-40,5.1,11.1,-35],
  [.865,-13.6,13.7,-63,17.35,6.1,-11],[1,-11.5,17.8,-72,11.7,2.69,0]])
}

// The rear heel rolls off before the hips reach their apex. Without this
// lift the straightening knee would drag the boot under the body, then back.
export const riseHeel=curve([
 [.35,-17,5.1,-29],[5/11,-14.6,4.9,-30],[.522,-11.8,6.95,-46],
 [.609,-9.2,10.6,-57],[.712,-8.9,12.4,-60],[.796,-9.4,9.2,-48],
 [.897,-10.5,4.1,-16],[.95,-9.7,2.69,0],[1,-9,2.69,0]
])

// The heel starts driving before the shoulders open. These channels
// carry the weight laterally without changing the rule's forward boot.
export const flexion={
 dash:curve([[0,0],[.15,9],[.33,11],[.59,-9],[.78,-5],[1,5]]),
 coast:curve([[0,5],[.21,10],[.68,-6],[1,0]]),
 bank:curve([[0,0],[.23,12],[.47,6],[.72,-7],[.89,4],[1,-2]]),
 cut:curve([[0,0],[.2,7],[.31,-10],[.4,-14],[.5,0],[.61,11],[.82,4],[1,1]]),
 rise:curve([[0,1],[.23,8],[.375,6],[5/11,0],[.64,-13],[.79,-6],[.92,6],[1,4]]),
 split:curve([[0,4],[.22,7],[.4,-7],[.5,0],[.64,6],[.78,-10],[.917,4],[1,0]]),
 skate:curve([[0,5],[.17,12],[.4,0],[.47,7],[.7,-10],[1,2]])
}
export const weightShift={
 // time, pelvic turn/tilt/side travel, chest tilt, eye lead and head roll
 cut:curve([
  [0,1,0,0,0,0,0],[.222,-17,4,-.79,2.4,-3,2],[.31,-8,2,-.52,1.6,-6,1],
  [.38,12,-2,.24,-3,-5,-1],[.445,18,-3,.74,-3.6,-1,-2],
  [.50,13,-3,1,-2,2,-3],[.66,10,-4,.94,-1.9,3,-4],[1,3,0,.23,0,0,0]],true),
 rise:curve([
  [0,3,0,.23,0,0,0],[.293,-8,2,-.4,-3,-3,-2],[5/11,2.72,0,0,0,0,0],
  [.52,11,3,.55,1.7,3,2],[.61,13,5,.81,2.6,6,4],
  [.722,7,7,.8,3,8,5],[.878,-4,3,.2,1.5,-1,3],[1,-6,1,-.15,1,-4,1]],true),
 skate:curve([
  [0,2,1,0,0,-4,0],[.11,-4,2,-.6,1,-6,1],[.21,2,3,-.67,1.6,-7,3],
  [.30,9,-.4,.1,-1.2,-3,-1],[.4,4.24,0,0,0,0,0],
  [.54,11,-3,.86,-1.72,7,-3],[.732,13,-3,.55,-1.4,11,-3],[1,3,0,.23,0,0,0]],true),
 split:curve([
  [0,-6,1,-.15,1,-4,1],[.15,-12,3,-.4,3,5,3],[.28,-6,4,-.61,3,-12,5],
  [.396,14,-3,.38,-3,11,-3],[.5,9,-2,.54,-1,2,-2],[.64,20,4,.5,3,23,5],
  [.72,14,5,.46,4,28,8],[.82,-3,3,-.46,2,11,4],[.93,-4,-1,-.12,0,-3,-1],[1,1,0,0,0,0,0]])
}

// Only a buffered follow-up receives this landing. The rear forefoot
// catches the descent as the lifted knee folds into the turn.
export const turnIn=curve([
 [.61,28.7,7,-3,38,20,47.6,8,69,6,-5,25,-10],
 [.722,30.6,5.4,-9,24,10.5,55,11,105,4,-4.8,29.9,-9],
 [.878,25.6,.5,4,-10,-1.3,46.5,11.7,140,6,9.4,32.6,-8],
 [1,22.3,-1.6,14,-28,-6.1,38.3,12,157,11,14.3,29.6,-7.5]
])
export const turnFeet=curve([
 [.71,14.5,16.2,-46,-9,12.4,-60],
 [.806,11.2,13.6,-43,-6.1,8.2,-42],
 [.9,7.5,9.9,-46,-4.75,4.15,-16],
 [.961,5.15,7.3,-57,-4.91,2.69,0],
 [1,5.4,7.31,-56,-4.91,2.69,0]
])

// Phase, gather towards the pivot, supporting foot lift, lead foot lift, lead reach.
// The rear toe is the pivot once the blade has connected.
const turnSteps={
  split:curve([
    [0,0,0,0,14],[.11,.68,3.6,0,12],[.19,1,0,5.6,14],[.295,1,.6,9.1,14.7],
    [.38,1,1.55,8.1,15.2],[.5,1,0,0,20],[.626,1,0,9.1,18.2],[.76,1,0,12.1,15.6],
    [.84,1,0,5.6,12.2],[.914,1,0,0,9.5],[.96,.43,2.86,0,9],[1,0,0,0,9]])
}

// A cast is an upper-body gesture over the live gait. Its free hand
// leads the spell, while the weapon stays outboard and the support foot
// is still solved in world space. Attacks can take over on the next tick.
// Length, lean, twist, grip X/Y, blade pitch/yaw, free wrist X/Y/Z.
export const casting=[
 [.32, 19,-24,  2,25,184,17, 22,36,-5],
 [.31,  3, 24, 13,29,179,11, 13,43,-5],
 [.48, -4, 19,  9,26,196,13, 10,51,-6],
 [.34, 24,-17,  4,28,187,17, 24,33,-4],
 [.41,  9, 32, 12,23,185,19,  4,43,-8],
 [.28, 19,-19,  4,24,180,16, 23,36,-5]
]

const rotations={
  wheel:[[0,0],[.13,38],[.215,81],[.36,0],[.46,-87],[.56,-185],[.66,-266],[.76,-360],[.83,-393],[.9,-379],[1,-360]],
  tide:[[0,0],[.2,48],[.31,11],[.42,-110],[.58,-268],[.75,-355],[1,-360]],
  split:[[0,0],[.12,24],[.24,63],[.30,76],[.39,57],[.50,0],[.63,-115],[.74,-216],[.83,-300],[.944,-351],[1,-360]]
}
const contact={cut:[.5],rise:[5/11],split:[.5],skate:[.4],iai:[1/3],tide:[10/28],
  plunge:[.58],wheel:[.36,.76],cross:[.41,.68],pierce:[.53]}
const deadline={cut:.43,rise:.39,split:.40,iai:.29,skate:.396,tide:.30,plunge:.39,wheel:.30,cross:.37,pierce:.39}
const blend={idle:.151,run:.125,glide:.125,coast:.095,dash:.096,bank:.077,load:.102,iai:.044,split:.124}
export const channels=['hipY','hipX','lean','twist','gripX','gripY','gripZ','pitch','yaw','offX','offY','offZ','spread']

// Shape-preserving slopes. Stop at an extremum, keep the velocity continuous
// across successive strokes in the same direction, and never overshoot a grip target.
function curve(rows,arc=false){
  const tangents=rows.map((b,j)=>b.map((v,k)=>{
    if(!j||j===rows.length-1||!k)return 0
    const a=rows[j-1],c=rows[j+1],h=b[0]-a[0],q=c[0]-b[0]
    const left=(v-a[k])/h,right=(c[k]-v)/q
    return left*right<=0?0:3*(h+q)/((2*q+h)/left+(q+2*h)/right)
  }))
  return t=>{
    let j=1
    while(j<rows.length-1&&t>rows[j][0])j++
    const a=rows[j-1],b=rows[j],h=b[0]-a[0],u=Math.max(0,Math.min(1,(t-a[0])/h))
    const out=[]
    for(let k=1;k<b.length;k++){
      // The forward foot is a distance track. Combat subtracts its displacement
      // from root motion during contact, so its authored linear pace must survive.
      if(arc){
        const d=b[k]-a[k],m=tangents[j-1][k]*h,n=tangents[j][k]*h
        out.push(a[k]+u*(m+u*(3*d-2*m-n+u*(m+n-2*d))))
        continue
      }
      if(k===13){out.push(a[k]+(b[k]-a[k])*u);continue}
      // Integrate a short acceleration ramp on either side of each key.
      // A full smoothstep here makes the middle of short cuts much too fast.
      const r=.16,start=tangents[j-1][k]*h,end=tangents[j][k]*h
      const cruise=(b[k]-a[k]-.5*r*(start+end))/(1-r)
      if(u<r)out.push(a[k]+u*(start+(cruise-start)*.5*u/r))
      else if(1-u<r)out.push(b[k]-(1-u)*(end+(cruise-end)*.5*(1-u)/r))
      else out.push(a[k]+u*cruise+.5*r*(start-cruise))
    }
    return out
  }
}

function loopPose(name,t,pace){
  if(name==='idle'){
    const [hip,x,lean,twist,grip,off,pitch]=breathe(t)
    return [hip,x,lean,twist,5.2,grip,7.75,pitch,8.6,6.95,off,-6,8.9]
  }
  // Articulate both pendulums at the shoulder. The wrist is the end
  // of a bent limb, rather than a point travelling along a straight line.
  const [hip,x,lean,twist,right,grip,left,palm]=stride(t,pace)
  const chest=x+13.62*s(lean*rad),neck=hip+13.62*c(lean*rad)
  const shoulder=4.96*s(twist*rad),a=t*Math.PI*2
  return [hip,x,lean,twist,
    chest+shoulder+8.53*s(right*rad)+8.31*s(grip*rad),neck-8.53*c(right*rad)-8.31*c(grip*rad),10.1-.42*s(a-.4),
    195-2.6*pace+4.3*c(a-.29),11.1+3.14*s(a-.21),
    chest-shoulder+8.77*s(left*rad)+8.27*s(palm*rad),neck-8.77*c(left*rad)-8.27*c(palm*rad),-8.35-1.12*s(a+.24),12]
}

// Curve the wrist around the shoulder while the hips go through.
// A chord here would pull both arms into the collar halfway through a cut.
function attackPose(name,rows){
  const path=curve(rows)
  if(name!=='cut'&&name!=='rise')return path
  return t=>{
    const q=path(t)
    if(name==='cut'&&t>.367&&t<.5){
      const u=(t-.367)/.133,arc=16*u*u*(1-u)*(1-u)
      q[5]+=4.8*arc
      q[6]+=.75*arc
      q[2]-=4.2*arc
    }
    if(name==='rise'&&t>.293&&t<5/11){
      const u=(t-.293)/(5/11-.293),arc=16*u*u*(1-u)*(1-u)
      q[5]-=1.58*arc
      q[6]+=1.7*arc
    }
    return q
  }
}

export function createLibrary({legs=1,torso=1,arms=1,blade=1,edits={}}={}){
  for(const [key,value] of Object.entries({legs,torso,arms,blade})){
    if(!Number.isFinite(value)||value<=0)throw Error('Invalid proportion '+key)
  }
  const clips={}
  for(const name of Object.keys(edits))if(!Object.hasOwn(attacks,name))throw Error('Not a keyed clip: '+name)
  for(const [name,count] of Object.entries(actionCounts)){
    const rows=attacks[name]?.map(row=>row.slice())
    // Patch one named channel at an existing phase without mutating other actors.
    for(const [phase,values] of Object.entries(edits[name]??{})){
      const row=rows.find(key=>key[0]===Number(phase))
      if(!row)throw Error('Unknown pose '+name+' @ '+phase)
      for(const [key,v] of Object.entries(values)){
        const k=channels.indexOf(key)
        if(k<0||!Number.isFinite(v))throw Error('Invalid channel '+key)
        row[k+1]=v
      }
    }
    const poses=rows??({idle,run,glide})[name]
    const keys=poses.map(p=>p[0])
    const sample=rows?attackPose(name,rows):(t,gait=name==='glide'?1:0)=>loopPose(name,t,gait)
    const spin=rotations[name]?curve(rotations[name]):null
    const step=footKeys[name]
    clips[name]={name,count,loop:cyclic.includes(name),seconds:durations[name]*(['run','glide'].includes(name)?legs:1),
      step,
      turnStep:turnSteps[name],blend:blend[name]??.098,deadline:deadline[name],contacts:[...(contact[name]??[])],rows,keys,sample,
      spin:spin?t=>spin(t)[0]:undefined}
  }
  return {legs,torso,arms,blade,clips}
}
export const rin=createLibrary()
