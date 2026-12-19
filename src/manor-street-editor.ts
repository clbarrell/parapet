import {chainDistance} from './manor-extension.ts'
import type {Manor,Point} from './manor-sim.ts'

type Handle={at:Point,index:number,insert?:boolean}
type Screen=(p:Point,lift?:number)=>{x:number,y:number}
const mix=(a:Point,b:Point,t:number)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export type StreetEditor=ReturnType<typeof streetEditor>

// A draft never changes traffic or the treasury. Keep a complete snapshot
// per gesture so undoing a drag restores the previous alignment in one step.
export function streetEditor(streets:Manor['streets']){
  let points:Point[]=[],index:number|undefined,paved=false,revision=0
  const history:Point[][]=[]
  let picking=false,removing=false
  function reset(edit=false){
    points=[];history.length=0;index=undefined;paved=false;removing=false;picking=edit;revision++
  }
  function undo(){
    if(removing)removing=false
    else if(history.length)points=history.pop()!
    else reset()
    revision++
  }
  function nearest(at:Point){
    let best=-1,d=1.12
    streets.lines.forEach((s,i)=>{
      const gap=chainDistance(s.points,at)
      if(gap<d){d=gap;best=i}
    })
    return best
  }
  function handles(){
    const list:Handle[]=points.map((at,index)=>({at,index}))
    for(let i=1;i<points.length;i++)if(distance(points[i-1],points[i])>2)
      list.push({at:mix(points[i-1],points[i],.5),index:i,insert:true})
    return list
  }
  function handle(x:number,y:number,screen:Screen){
    if(removing)return
    return handles().find(h=>{
      const v=screen(h.at,.12)
      return Math.hypot(v.x-x,v.y-y)<(h.insert?8:11)
    })
  }
  function move(h:Handle,p:Point,free:boolean,first:boolean){
    if(first){
      history.push(points.slice())
      if(h.insert)points.splice(h.index,0,h.at)
    }
    points[h.index]=streets.snap(p,free)
    revision++
  }
  function click(p:Point,free=false){
    if(picking){
      const i=nearest(p),s=streets.lines[i]
      if(!s)return 'Click a highlighted street.'
      index=i;points=s.points.slice();paved=s.paved;picking=false
    }else if(index===undefined){
      const at=streets.snap(p,free)
      if(points.length&&distance(points.at(-1)!,at)<.7)return 'Choose a new bend or press Enter to finish.'
      history.push(points.slice())
      points.push(at)
    }
    revision++
  }
  function confirm(){
    const reason=removing&&index!==undefined?streets.remove(index):streets.lay(points,paved,index)
    if(!reason)reset()
    return reason
  }
  function draw(pen:CanvasRenderingContext2D,screen:Screen,hover:Point|undefined,free:boolean,scale:number,
    label:(at:Point,text:string,colour?:string)=>void){
    pen.save()
    pen.lineCap=pen.lineJoin='round'
    function line(path:Point[],colour:string,width:number){
      if(!path.length)return
      pen.beginPath()
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],n=Math.max(1,Math.ceil(distance(a,b)))
        for(let j=0;j<=n;j++){
          const v=screen(mix(a,b,j/n),.1)
          pen.lineTo(v.x,v.y)
        }
      }
      pen.strokeStyle='#39250eb0';pen.lineWidth=width+2;pen.stroke()
      pen.strokeStyle=colour;pen.lineWidth=width;pen.stroke()
    }
    function pin(p:Point,r:number,c:string){
      const v=screen(p,.12)
      pen.beginPath();pen.arc(v.x,v.y,r,0,2*Math.PI)
      pen.fillStyle=c;pen.fill()
      pen.lineWidth=2;pen.strokeStyle='#473018';pen.stroke()
    }
    const chosen=picking&&hover?nearest(hover):-1
    streets.lines.forEach((s,i)=>{
      if(i!==index)line(s.points,i===chosen?'#ffdb78':picking?'#fff0c9':'#ffedbb95',i===chosen?7:picking?4:1.5)
    })
    if(!picking){
      const cursor=hover&&index===undefined?streets.snap(hover,free):undefined
      const show=cursor&&(!points.length||distance(points.at(-1)!,cursor)>.7)
      const square=streets.square
      if(square){
        const {x,z}=square
        line([{x:x-3,z},{x:x+3,z}],'#fff5cc',2)
        line([{x,z:z-3},{x,z:z+3}],'#fff5cc',2)
        pin(square,6,'#fff5cc')
        pin(square,3,'#6d5539')
      }
      const fixed=streets.quote(points,paved,index)
      const ink=paved?'#fff2c3':'#98f1b4'
      for(let i=1;i<points.length;i++){
        const leg=[points[i-1],points[i]]
        const colour=removing||fixed.at&&streets.quote(leg,false).at?'#ff7456':ink
        line(leg,colour+'72',Math.min(35,scale*1.43))
        line(leg,colour,2)
      }
      // The button commits the fixed route only. Never recolour it because
      // the mouse happens to cross a building on its way to the toolbar.
      if(show){
        const next=streets.quote([...points,cursor],paved,index)
        const door=!next.at&&!fixed.at&&streets.doorway(cursor)
        const colour=next.at?'#ff7456':ink
        if(points.length){
          pen.setLineDash([6,5])
          line([points.at(-1)!,cursor],colour,3)
          pen.setLineDash([])
        }
        if(door)pin(cursor,9,'#ffe29a')
        pin(cursor,5,colour)
        if(!fixed.at&&(next.at||points.length||door)){
          const v=screen(next.at??cursor,.12)
          if(next.at)pin(next.at,7,'#ff6540')
          const price=next.reason??(paved?next.stone+' stone total':'Free')
          const caption=door?(points.length?'Entrance · '+price:'Entrance'):(points.length?'Next bend · ':'')+price
          label({x:v.x,z:Math.max(42,v.y-29)},caption,door?'#ffe29a':next.reason?'#ffbe97':ink)
        }
      }
      if(!removing)for(const h of handles())pin(h.at,h.insert?4:6,h.insert?'#fff7da':'#ffcb65')
      if(fixed.at&&!removing){
        pin(fixed.at,8,'#ff6540')
        const v=screen(fixed.at,.12)
        label({x:v.x,z:Math.max(42,v.y-29)},fixed.reason!,'#ffbe97')
      }
    }
    pen.restore()
  }
  return {click,move,handle,undo,confirm,reset,draw,
    surface(stone:boolean){paved=stone;revision++},
    remove(){removing=!removing;revision++},
    get quote(){return streets.quote(points,paved,index)},
    get index(){return index},get picking(){return picking},get removing(){return removing},
    get revision(){return revision},get paved(){return paved},get count(){return points.length},
    get canUndo(){return history.length>0},
  }
}
