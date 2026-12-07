export interface Bar {day:string;close:number}
export function dailyReturns(bars:Bar[]) {
  const returns=new Map<string,number>();
  for(let i=1;i<bars.length;i++){
    const previous=bars[i-1],current=bars[i];
    if(previous.close>0) returns.set(previous.day+"/"+current.day,current.close/previous.close-1);
  }
  return returns;
}
export function correlation(left:Map<string,number>,right:Map<string,number>) {
  const pairs=[...left].filter(([interval])=>right.has(interval)).map(([interval,x])=>[x,right.get(interval)!]);
  if(pairs.length<2)return null;
  const mean=(i:number)=>pairs.reduce((sum,p)=>sum+p[i],0)/pairs.length;
  const x=mean(0),y=mean(1);
  let xy=0,xx=0,yy=0;
  for(const [a,b] of pairs){xy+=(a-x)*(b-y);xx+=(a-x)**2;yy+=(b-y)**2;}
  return xx>0&&yy>0?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))):null;
}

