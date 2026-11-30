const plotValues=[
  [3.6,86,29,142],[3.8,91,31,138],[3.4,84,26,134],
  [3.9,61,18,140],[3.7,89,32,155],[3.1,78,25,128],
  [3.5,85,28,132],[4.1,94,34,144],[3.8,88,30,127]
];
export const fields=plotValues.map(([yieldValue,health,moisture,area],index)=>({
  id:index+1,name:'Field '+String(index+1).padStart(2,'0'),crop:'Soy',yield:yieldValue,health,moisture,area
}));
export const modes=[
  {id:'overview',label:'Overview',icon:'overview'},
  {id:'yield',label:'Yield',icon:'yield'},
  {id:'crop',label:'Crop health',icon:'crop'},
  {id:'logistics',label:'Logistics',icon:'truck'},
  {id:'contracts',label:'Contracts',icon:'file'}
];
