import {needsRiver,randomStream,type Scenario} from './manor-scenario.ts'

// Old saves and Original Bramblewick retain their surveyed bank.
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
function ramp(a:number,b:number,value:number){
  const t=Math.max(0,Math.min(1,(value-a)/(b-a)))
  return t*t*(3-2*t)
}

export function geography(scenario?:Scenario){
  const modern=scenario&&!scenario.original&&!scenario.legacyLand
  const form=modern?scenario.landscape:undefined
  const random=randomStream((scenario?.seed??0)^0xb91f032d)
  const phase=random()*Math.PI*2, tilt=random()*2-1
  const summit=6.5+random()*2.4
  const bridgeZ=modern?Math.round(2+random()*14):6
  const wavelength=.09+random()*.038
  // Water has its own stream so changing the bank doesn't reroll the
  // household, weather, roads or attack schedule.
  const salt=form==='hill'?13:form==='forest'?29:form==='crossroads'?41:form==='bend'?53:0
  const water=randomStream((scenario?.seed??0)^0x519aa^Math.imul(salt,0x9e3779b9))
  const dryChance=form==='hill'?.78:form==='crossroads'?.62:form==='forest'?.48:.23
  const dry=water()<dryChance,west=water()>.5
  const fixed=!modern||scenario.legacyRiver
  const hasRiver=fixed||needsRiver(scenario.estate,scenario.landscape)||
    (scenario.water?scenario.water!=='dry':!dry)
  const side:1|-1=hasRiver&&!fixed&&(scenario.water?scenario.water==='west':west)?-1:1
  const angle=(water()-.5)*1.62
  const course=water()
  const originalBank=(z:number)=>{
    if(!form)return river(z,scenario?.landscape)
    const d=z-bridgeZ
    switch(form){
      case 'bend':return 14.6+7.8*(1-Math.cos(d*(.115+.02*tilt)))+1.05*Math.sin(phase+.17*d)
      case 'valley':return 20.8+3*Math.sin(z*.105+phase)+.72*Math.sin(.23*d)
      case 'hill':return 27.3+3.8*Math.sin(z*wavelength+phase)
      case 'forest':return 26.5+2.45*Math.cos(d*.16+phase)+.96*Math.sin(z*.31)
      default:return 27+tilt*1.5+1.65*Math.sin(z*.081+phase)
    }
  }
  const bank=(z:number)=>{
    if(!hasRiver)return 1000
    if(fixed)return originalBank(z)
    // Hold a short, nearly straight reach for the bridge. On either
    // side, drift diagonally, bow out or sweep back across the estate.
    const d=z-bridgeZ
    const run=d-Math.sign(d)*Math.min(2,Math.abs(d))
    const offset=course<.33?9*Math.sin(run*.086):course<.66?11*Math.tanh(run/14):10*(1-Math.cos(run*.106))*.5
    const x=originalBank(z)+angle*offset
    const minimum=form==='bend'?14.25:form==='valley'?17:18
    // Ease into the bounds so wide turns don't produce ruler-straight banks.
    const bounded=x<minimum+2?minimum+2*Math.exp((x-minimum-2)/2):
      x>31?33-2*Math.exp((31-x)/2):x
    return side*bounded
  }
  const height=(x:number,z:number)=>{
    const shore=Math.abs(x-bank(z))-2.75
    if(shore<0)return Math.max(-1.8,shore*.9)
    const rolls=2.9+1.45*Math.cos(x*.19+z*.085)+1.2*Math.sin(z*.27-x*.05)
    if(!form)return Math.min(1,Math.max(Math.abs(z)-30,-x-30,x-31,0)/15)*Math.min(1,shore/4)*rolls
    const wave=Math.sin(phase+.17*x+.067*z)+.55*Math.cos(z*.26-.06*x-phase)
    const u=x+tilt*z*.16+wave*.92
    const yard=Math.max(Math.abs(x)-10.5,Math.abs(z+9.5)-7)
    const edge=ramp(22,43,Math.hypot(x,z*.89))
    let h=0,base=0
    switch(form){
      case 'hill':{
        // A high ridge, broken into shelves all the way to the low pastures.
        const radius=Math.hypot(u*.96,(z+11)*.8)+wave*.55
        base=summit
        h=base*(1-.36*ramp(10,18,radius)-.39*ramp(18,26,radius)-.23*ramp(26,35,radius))
           +.27*wave+edge*(rolls*.67)
        break
      }
      case 'valley':{
        const wall=Math.abs(x-1.7-3.4*Math.sin(phase+z*.094))
        base=.58
        h=.45+.16*wave+.018*Math.max(0,7-z)+ramp(10,25,wall)*2.6
          +ramp(21,36,wall)*(8+rolls*1.36)+ramp(33,49,Math.abs(z))*(rolls*.85)
        // A notch through each ridge carries the west lane and bridge road.
        const pass=x*side<0?7+.12*x*side+Math.max(0,-x*side-25)*.42:bridgeZ
        const notch=(1-ramp(2,10,Math.abs(z-pass)))*ramp(14,26,wall)
        h*=1-.83*notch
        break
      }
      case 'forest':
        base=1.4
        h=1.15+.46*wave+rolls*.32+ramp(15,35,Math.hypot(u,z+4))*(2.2+rolls*.7)
        break
      case 'bend':
        base=.6
        h=.38+.17*wave+ramp(14,35,shore)*(1.35+.65*rolls)+edge*rolls*.34
        break
      default:
        base=.42
        h=.45+.16*wave+edge*(.16+rolls*.45)
    }
    // Leave level ground at the existing enclosure and both bridge landings.
    const land=base+(h-base)*ramp(0,9,yard)
    const landing=(1-ramp(1.5,5,Math.abs(z-bridgeZ)))*(1-ramp(2,5,shore))
    return Math.max(0,land)*ramp(.15,form==='hill'?9:5,shore)*(1-landing)
  }
  return {river:bank,bridgeZ,height,hasRiver,side}
}
