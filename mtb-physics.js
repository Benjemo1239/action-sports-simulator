export function createRiderState(){return{x:0,z:8,y:0,heading:0,speed:0,steer:0,verticalVelocity:0,grounded:true,lean:0}}
export function updateRider(s,input,world,dt){
 const throttle=input.accelerate?1:0,brake=input.brake?1:0;
 s.speed+=throttle*10.5*dt;s.speed-=brake*22*dt;s.speed-=(.65+s.speed*.025)*dt;s.speed=Math.max(0,Math.min(34,s.speed));
 const target=(input.right?1:0)-(input.left?1:0);s.steer+=(target-s.steer)*Math.min(1,dt*7);
 s.heading+=s.steer*(.75+Math.min(1,s.speed/7)*.85)*dt*(s.speed>.15?1:0);
 s.lean+=(-s.steer*Math.min(.42,s.speed/35)-s.lean)*Math.min(1,dt*5);
 s.x+=Math.sin(s.heading)*s.speed*dt;s.z-=Math.cos(s.heading)*s.speed*dt;
 const ground=world.heightAt(s.x,s.z);
 if(s.y>ground+.08||s.verticalVelocity>0){s.verticalVelocity-=18*dt;s.y+=s.verticalVelocity*dt;if(s.y<=ground){s.y=ground;s.verticalVelocity=0;s.grounded=true}else s.grounded=false}
 else{s.y=ground;s.grounded=true}return s
}