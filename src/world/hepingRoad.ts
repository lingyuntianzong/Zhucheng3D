// Paired carriageway centre lines from chunk_-1_0 through chunk_-1_-2.
// Interpolate through the two short junction links at Fanrong.
const east=[[523.12,-357.92],[224.26,-328.45],[-168.89,-293.11],[-263.39,-285.21],
  [-331.75,-279.5],[-341.83,-278.55],[-415.39,-271.77],[-630.39,-251.94],[-927.3,-224.41],[-942.07,-224.04],[-997.18,-230.33],[-1400.05,-278.35]];
const west=[[522.76,-369.77],[223.91,-341.21],[-171.86,-305.19],[-271.89,-294.96],
  [-331.42,-288.87],[-341.43,-288.4],[-411.14,-281.82],[-673.14,-258.03],[-927.57,-238.25],[-942.55,-238.44],[-995.58,-242.32],[-1397.22,-300.19]];
export function hepingX(z:number,north=true){
  const points=north?east:west;
  let i=1;
  while(i<points.length-1&&z<points[i][0])i++;
  const [a,x]=points[i-1], [b,y]=points[i];
  return x+(y-x)*(z-a)/(b-a);
}
