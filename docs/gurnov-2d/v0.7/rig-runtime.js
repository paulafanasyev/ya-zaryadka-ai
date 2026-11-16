// Gurnov 2D rig v0.7 — browser-side joint motion controller.
// Requires the 16 transparent PNG layers listed in rig.json.
export const GURNOV_RIG = {
  canvas: { width: 370, height: 940 },
  joints: {
    leftShoulder:[111,181], rightShoulder:[259,181],
    leftElbow:[74,326], rightElbow:[296,326],
    leftWrist:[58,420], rightWrist:[312,420],
    leftHip:[151,438], rightHip:[219,438],
    leftKnee:[143,642], rightKnee:[227,642],
    leftAnkle:[139,840], rightAnkle:[231,840],
    head:[196,137], pelvis:[186,430]
  },
  overlapPx:26
};
const TAU=Math.PI*2;
export function poseAt(name,t){
  const s=Math.sin(TAU*t), wave=(1-Math.cos(TAU*t))/2;
  const p={head:0,torso:0,bob:0,
    leftUpper:0,rightUpper:0,leftFore:0,rightFore:0,
    leftThigh:0,rightThigh:0,leftShin:0,rightShin:0,
    leftFoot:0,rightFoot:0};
  if(name==="presenter"){
    p.bob=1.5*s; p.leftUpper=2*Math.sin(TAU*t+.6);
    p.rightUpper=-p.leftUpper; p.head=1.2*s;
  } else if(name==="arm_raise"){
    p.bob=1.5*s; p.leftUpper=78*wave; p.rightUpper=-78*wave;
    p.leftFore=-10*wave; p.rightFore=10*wave;
  } else if(name==="march"){
    p.leftThigh=34*s; p.rightThigh=-34*s;
    p.leftShin=-26*Math.max(0,s); p.rightShin=26*Math.max(0,-s);
    p.leftFoot=-10*s; p.rightFoot=10*s;
    p.leftUpper=-13*s; p.rightUpper=13*s; p.bob=2*Math.abs(s);
  } else if(name==="squat"){
    p.leftThigh=10*wave; p.rightThigh=-10*wave;
    p.leftShin=-48*wave; p.rightShin=48*wave;
    p.leftFoot=18*wave; p.rightFoot=-18*wave;
    p.leftUpper=-8*wave; p.rightUpper=8*wave;
    p.leftFore=-15*wave; p.rightFore=15*wave; p.bob=3*wave;
  } else if(name==="side_bend"){
    p.torso=11*s; p.head=-6*s; p.leftUpper=5*s;
    p.rightUpper=-5*s; p.bob=1.5*Math.cos(TAU*t);
  }
  return p;
}
export function applyJointPose(nodes,p){
  const set=(id,angle)=>{const el=nodes[id]; if(el) el.style.transform=`rotate(${angle}deg)`;};
  set("head",p.head); set("torso",p.torso);
  for(const side of ["left","right"]){
    set(side+"Upper",p[side+"Upper"]); set(side+"Fore",p[side+"Fore"]);
    set(side+"Thigh",p[side+"Thigh"]); set(side+"Shin",p[side+"Shin"]);
    set(side+"Foot",p[side+"Foot"]);
  }
  if(nodes.root) nodes.root.style.translate=`0 ${p.bob}px`;
}
