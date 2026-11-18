const fs=require('fs'),vm=require('vm'),path=require('path');
const attrs=new Map();
const ids=['torso','neck','head','arm_left_upper','arm_right_upper','arm_left_forearm','arm_right_forearm','hand_left','hand_right','pelvis','leg_left_thigh','leg_right_thigh','leg_left_shin','leg_right_shin','foot_left','foot_right','static_detail'];
const pivot={torso:'383,486',neck:'385,211',head:'381,194',arm_left_upper:'257,238',arm_right_upper:'511,238',arm_left_forearm:'221,401',arm_right_forearm:'585,401',hand_left:'215,535',hand_right:'591,535',pelvis:'387,516',leg_left_thigh:'322,520',leg_right_thigh:'447,520',leg_left_shin:'322,700',leg_right_shin:'434,700',foot_left:'302,884',foot_right:'433,884',static_detail:'383,406'};
const nodes=new Map(ids.map(id=>[id,{getAttribute:()=>pivot[id],setAttribute:(k,v)=>attrs.set(id+':'+k,v)}]));
const doc={getElementById:id=>nodes.get(id)||null,querySelectorAll:()=>new Array(391)};
global.window=global;global.requestAnimationFrame=fn=>setTimeout(()=>fn(performance.now()),8);global.cancelAnimationFrame=clearTimeout;
vm.runInThisContext(fs.readFileSync(path.join(__dirname,'puppet.js'),'utf8'));
(async()=>{
 const report=Gurnov2D.attach(doc);if(report.layers!==17)throw Error('attach layers count');
 const tests=[['arms_up','arm_left_upper',108],['arms_out','arm_right_upper',-75],['march_left','leg_left_thigh',40],['march_right','leg_right_thigh',-40],['squat','leg_left_shin',-22],['bend_left','torso',-9],['bend_right','torso',9]];
 for(const [pose,id,value] of tests){await Gurnov2D.setPose(pose,18);if(Math.abs(Gurnov2D.getState().pose[id]-value)>.001)throw Error(pose+' not applied');if(!attrs.get(id+':transform')?.startsWith('matrix('))throw Error(pose+' matrix missing');}
 await Gurnov2D.playSequence([{pose:'march_left',duration:12},{pose:'neutral',duration:12}],false);
 if(Math.abs(Gurnov2D.getState().pose.leg_left_thigh)>.001)throw Error('sequence did not reset');
 Gurnov2D.playSequence([{pose:'arms_up',duration:22}],true);await new Promise(r=>setTimeout(r,35));Gurnov2D.stopSequence();await new Promise(r=>setTimeout(r,25));
 if(Gurnov2D.getState().pose.arm_left_upper===0)throw Error('loop did not start');
 console.log('PASS: attach, 7 poses, matrix transforms, sequence, loop cancellation');
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
