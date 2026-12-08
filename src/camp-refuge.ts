import tree from '../docs/parapet-tech-tree.json' with { type:'json' }

export const refugeWorks = {
  tower:{name:'Great tower',price:12},
  shell:{name:'Shell keep',price:13},
  ready:{name:'Fit out inner refuge',price:5},
} as const
export type RefugeWork = keyof typeof refugeWorks
export type RefugeStage = 'hold'|'tower'|'shell'

export const raisedRefuge = {x:-10.45,z:10.65,height:.78,yaw:Math.PI/2,width:1.92,depth:2.64} as const

const projects = new Map(tree.projects.map(project=>[project.id,project]))

export function unmetProjects(id:string,completed:Set<string>) {
  const {all,any} = projects.get(id)!.requires
  return {
    all:all.filter(requirement=>!completed.has(requirement)).map(requirement=>projects.get(requirement)!.title),
    any:any.length && !any.some(requirement=>completed.has(requirement)) ? any.map(requirement=>projects.get(requirement)!.title) : [],
  }
}
