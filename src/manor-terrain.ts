// All crossings share the same bridge pier. Keep the buildable terrace dry
// and use the same shoreline for the dock planner and the renderer.
export function river(z:number,landscape?:string) {
  const d=z-6
  switch(landscape){
    case 'bend': return 26.5+2*(1-Math.cos(d*.16))+1.15*Math.sin(d*.24)
    case 'hill': return 26.5+1.25*Math.sin(d*.22)+.75*(1-Math.cos(d*.12))
    case 'forest': return 26.5+1.35*Math.sin(d*.23)+.65*(1-Math.cos(d*.44))
    case 'crossroads': return 26.5+.63*Math.sin(d*.18)
    case 'valley': return 26.5+2*(1-Math.cos(d*.105))-.93*Math.sin(d*.22)
    default: return 26.5+1.6*Math.sin(d*.13)+.43*Math.sin(d*.34)
  }
}
