import {glyph as lineGlyph,type HudIcon as LineIcon} from './camp-hud-icons.ts'

// Small painted emblems. Use solid facets instead of SVG paint servers so the
// same emblem can be stamped many times in one document without shared IDs.
const ink='#35231b', brass='#e2ac53', light='#fff0af', ochre='#a3672d'
const leather='#955438', oak='#c8854d', skin='#fad19a', parchment='#f5dfa8'
const madder='#ba5040', indigo='#41648b', blue='#7aabbd', sage='#859958'
const iron='#76818a', steel='#c3d1d3', glint='#f0f4e9'
const shape=(fill:string,d:string,outline=false)=>`<path fill="${fill}" d="${d}"${outline?' stroke="'+ink+'"':''}/>`
const disc=(fill:string,x:number,y:number,r:number,outline=false)=>`<circle fill="${fill}" cx="${x}" cy="${y}" r="${r}"${outline?' stroke="'+ink+'"':''}/>`
const trim=(color:string,d:string,width=1)=>`<path fill="none" stroke="${color}" stroke-width="${width}" d="${d}"/>`
const group=(transform:string,art:string)=>`<g transform="${transform}">${art}</g>`
const coin=(x:number,y:number)=>group(`translate(${x} ${y})`,
  shape(ochre,'M-6 0H6V3C6 7-6 7-6 3Z',true)+
  trim(brass,'M-4 2v2m3-1v2m3-2v2m2-3v2')+
  '<ellipse rx="6" ry="2.9" fill="'+brass+'" stroke="'+ink+'"/>'+
  trim(light,'M-4 0Q-2-2 3-1',1.3))
const log=(x:number,y:number)=>group(`translate(${x} ${y})`,
  shape(leather,'M-1-3 10-8Q14-9 14-3L1 3Z',true)+
  shape(oak,'M0-3 10-7.5Q12-8 12-6L1-1Z')+
  disc(skin,0,0,3.5,true)+disc(ochre,0,0,1.6))
const cottage=shape(parchment,'M4 10 12 3 20 10V21H4Z',true)+
  shape(oak,'M13 11H20V20H13Z')+shape(ink,'M9 21V15Q12 12 15 15V21ZM5 12H7V21H5ZM17 12H19V21H17Z')+
  shape(madder,'M1 12 11 2H14L23 12H18L12 6 6 12Z',true)+trim(skin,'M3 11 11 3H14')
const shield=shape(brass,'M2 3Q12 5 22 3V11Q22 18 12 23Q2 18 2 11Z',true)+
  shape(indigo,'M4 5Q12 7 20 5V11Q20 17 12 21Q4 17 4 11Z')+
  shape('#2d435e','M12 6 20 5V11Q20 17 12 21Z')+
  trim(light,'M3 4V11Q3 17 12 22')+
  shape(light,'M7 8H9V10H11V8H13V10H15V8H17V12H16V17H13V14Q12 12 11 14V17H8V12H7Z')
const sword=shape(steel,'M12 1 15 5 13 16H11L9 5Z',true)+shape(glint,'M12 2V15L10 5Z')+
  shape(brass,'M6 14Q12 16 18 14V17H13V21H11V17H6Z',true)+disc(brass,12,21.5,1.5,true)
const emblems={
  crest:shield,
  pennant:shape(brass,'M4 4H23L18 10 23 16H4Z',true)+
    shape(indigo,'M5 5H20L16 10 20 15H5Z')+shape(light,'M11 6 14 10 11 14 8 10Z')+
    shape(oak,'M3 3H5V22H3Z',true)+trim(brass,'M4 4V21')+disc(light,4,3,2,true),
  hammer:group('rotate(42 12 12)',
    shape(oak,'M10 5H14L14.5 22Q12 24 9.5 22Z',true)+trim(skin,'M11 11V21')+
    shape(iron,'M1 4H18L20 3H23V11H20L18 10H9L1 8Z',true)+
    shape(steel,'M2 5H19V8L2 7ZM20 4H22V10H20Z')+trim(glint,'M3 5H17')+
    shape(brass,'M10 3H14V11H10Z',true)),
  book:shape(leather,'M1 5 12 8 23 5V20L12 23 1 20Z',true)+
    shape(parchment,'M2 3Q8 2 12 6Q16 2 22 3V18Q17 17 12 21Q7 17 2 18Z',true)+
    shape('#d1ae75','M12 7Q16 3 21 4V17Q17 16 12 20Z')+
    trim(ochre,'M4 7 9 8M4 10 9 11M4 13 8 14M12 7V19')+shape(madder,'M16 5 19 4V13L17 11 16 13Z'),
  people:shape(sage,'M10 19Q10 11 16 11Q23 11 23 19Z',true)+
    disc(skin,16,7.5,4,true)+shape(leather,'M12 8Q11 3 16 3Q21 3 20 8L16 6Z')+
    shape(indigo,'M1 22V20Q1 13 9 13Q17 13 17 20V22Z',true)+
    shape(blue,'M2 21Q2 15 7 15L9 18 12 15 8 21Z')+
    disc(skin,9,10,4.6,true)+shape(ochre,'M4 11Q3 5 9 5Q14 5 14 10L10 8 6 9Z')+trim(brass,'M5 8Q7 5 11 6'),
  gold:coin(16,12)+coin(16,8)+coin(16,4.5)+coin(7,16.5),
  rails:log(5,16)+log(9,19)+log(9,11),
  stone:shape(iron,'M1 17 5 8 13 4 20 7 23 17 17 21 7 21Z',true)+
    shape(steel,'M2 17 6 8 13 5 18 7 11 10 8 18Z')+
    shape('#99a7ac','M9 18 12 11 19 8 17 16Z')+shape('#535b69','M18 16 20 10 22 17 17 20 9 20Z')+
    trim(glint,'M6 9 11 10 18 7'),
  grain:group('rotate(34 12 12)',trim(ink,'M12 3V24',3)+trim(brass,'M12 3V24',2)+
    shape(light,'M12 7Q8 4 12 0Q16 4 12 7Z',true)+
    [5,10,15].map(y=>group('translate(0 '+y+')',
      shape(brass,'M12 6Q6 6 6-1Q12 0 12 6ZM12 6Q12 0 18-1Q18 6 12 6Z',true)+
      trim(light,'M7 1 10 4M16 1 14 3'))).join('')),
  heart:shape(madder,'M12 21Q1 14 1 8C1 2 8 1 12 6C16 1 23 2 23 8Q23 14 12 21Z',true)+
    shape('#89312d','M12 20 20 9 22 7Q22 13 12 20Z')+trim('#ffaf84','M4 9Q4 5 8 6',2),
  helm:shape(iron,'M4 21V10Q4 2 12 2Q20 2 20 10V21L15 19V14H9V19Z',true)+
    shape(steel,'M5 10Q5 3 12 3V10ZM5 13H8V18L5 20Z')+trim(glint,'M7 8Q8 5 10 5')+
    shape(ink,'M4 11H20V14L12 16 4 14Z')+shape(brass,'M2 9H22V12H14L13 20H11L10 12H2Z',true)+
    trim(light,'M3 10H12V18')+trim(brass,'M12 2V8',2),
  horse:shape(leather,'M5 22Q11 18 10 13L5 16 1 13 8 5 7 1 12 4 15 1 15 5Q21 7 23 22Z',true)+
    shape(oak,'M2 13 9 5 13 6 11 12 5 15ZM7 21Q13 17 12 11L15 7 17 14 13 21Z')+
    shape(ink,'M15 5Q22 6 23 17L20 15 22 21H19L17 11Z')+disc(ink,9,8,1.2)+
    trim(brass,'M4 11 7 14 15 8M8 14 17 17',1.4),
  arms:group('rotate(-41 12 12)',sword)+group('rotate(41 12 12)',sword),
  archer:trim(parchment,'M4 3 4 21 21 21')+trim(ink,'M4 3Q20 4 21 21',4)+
    trim(oak,'M4 3Q20 4 21 21',2.5)+trim(light,'M4 21 20 5',1.8)+shape(steel,'M15 4 23 1 20 9Z',true),
  scout:shape(sage,'M2 21 4 10Q5 3 14 1L20 8 19 16 23 21 13 19 8 23Z',true)+
    shape('#48593e','M3 20 10 10 14 18 8 22Z')+shape(ink,'M8 11 13 5 19 10 16 16 12 18Z')+
    trim(light,'M11 11 13 12M16 11 15 12')+trim('#c3c884','M5 11Q6 5 13 3'),
  house:cottage,
  chapel:shape(parchment,'M3 21V13L12 6 21 13V21Z',true)+
    shape(indigo,'M1 14 12 5 23 14H19L12 9 5 14Z',true)+
    shape(ink,'M12 21V17Q15 12 18 17V21Z')+
    shape(light,'M3 7H10V21H3Z',true)+shape(indigo,'M1 8 6.5 1 12 8Z',true)+
    shape(ink,'M5 14V11Q6.5 8 8 11V14Z')+trim(ochre,'M3 16H10')+disc(brass,6.5,1.5,1.2),
  storey:shape(parchment,'M5 21V10H19V21Z',true)+shape(oak,'M3 9H21V15H3Z',true)+
    shape(madder,'M1 10 11 2H13L23 10Z',true)+trim(skin,'M5 8 12 3 19 8')+
    shape(ink,'M6 11H9V14H6ZM15 11H18V14H15ZM10 21V17H14V21Z'),
  cobbles:shape(steel,'M2 9 10 4 15 7 7 12Z',true)+shape(iron,'M9 12 17 7 22 10 14 15Z',true)+
    shape(steel,'M2 17 8 13 13 16 7 20Z',true)+shape(iron,'M9 21 15 17 20 20 14 23Z',true)+
    trim(glint,'M4 9 10 5M11 12 17 8M4 17 8 14M11 21 15 18'),
  stable:cottage+shape(ink,'M7 21V14Q12 10 17 14V21Z')+trim(brass,'M9 15V17A3 3 0 0 0 15 17V15',2),
  farm:shape(sage,'M1 16 12 10 23 16 12 23Z',true)+trim(light,'M6 17 15 12M10 19 19 14')+
    group('translate(4 -1) scale(.65)',cottage),
  square:shape(iron,'M1 14 12 8 23 14 12 22Z',true)+trim(steel,'M5 12 16 19M19 12 8 19',1.6)+
    [madder,sage].map((cloth,i)=>group('translate('+(i*12)+' '+(i*3)+')',
      shape(oak,'M1 8H10V15H1Z',true)+shape(ink,'M2 8H9V13H2Z')+
      shape(parchment,'M0 8 2 3H9L11 8V10H0Z',true)+shape(cloth,'M0 8 2 3H4L3 10H0ZM6 3H8L10 10H7Z'))).join(''),
  market:shape(oak,'M3 10H21V22H3Z',true)+shape(ink,'M6 11H18V17H6Z')+
    trim(brass,'M4 18H20',2)+shape(parchment,'M1 10 5 3H19L23 10V13H1Z',true)+
    shape(madder,'M2 10 6 4H8L6 10V13H2ZM10 10 11 4H13L14 10V13H10ZM18 10 16 4H18L22 10V13H18Z'),
  mill:shape(parchment,'M6 22 9 8 13 3 17 8 20 22Z',true)+shape(leather,'M12 22V17H15V22Z')+
    [45,135,225,315].map(angle=>group('rotate('+angle+' 12 11)',shape(oak,'M12 11V0H16V8H13V11Z',true)+trim(light,'M14 1V6'))).join('')+disc(brass,12,11,2,true),
  dock:trim(blue,'M2 17Q5 15 8 17T14 17T21 17M3 21Q6 19 9 21T15 21T22 21',2)+
    shape(leather,'M4 5H7V19H4ZM17 5H20V19H17Z',true)+shape(oak,'M1 9H23V14H1Z',true)+trim(skin,'M2 10H22'),
  mine:shape(iron,'M1 21 6 7 14 2 23 21Z',true)+shape(steel,'M2 20 7 7 14 3 10 15Z')+
    shape(ink,'M7 21V12H18V21Z')+trim(oak,'M7 21V12H18V21M5 11H20',2.5),
  yard:shape(oak,'M5 22 10 11H14L19 22H16L12 15 8 22Z',true)+
    disc(parchment,12,9,8,true)+disc(madder,12,9,6)+disc(parchment,12,9,4)+disc(madder,12,9,2),
  tower:shape(iron,'M3 2H7V6H10V2H14V6H17V2H21V9L18 11 20 22H4L6 11 3 9Z',true)+
    shape(steel,'M4 3H6V7H11V3H13V9H4ZM7 11H12V21H5Z')+trim(glint,'M4 9H19')+shape(ink,'M10 22V17Q12 14 14 17V22Z'),
  fence:[4,12,20].map(x=>group('translate('+x+' 0)',shape(oak,'M-3 21V7L0 2 3 7V21Z',true)+trim(skin,'M-1 8V20'))).join('')+
    shape(leather,'M1 10H23V13H1ZM1 16H23V19H1Z',true),
}

export type HudIcon=LineIcon|keyof typeof emblems
export function glyph(name:HudIcon){
  if(!Object.hasOwn(emblems,name))return lineGlyph(name as LineIcon)
  return `<svg data-glyph="${name}" viewBox="0 0 24 24" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${emblems[name as keyof typeof emblems]}</svg>`
}
