import * as THREE from "three";
export function centerX(z){const d=25-z;return Math.sin(d*.0105)*10+Math.sin(d*.024)*3.2}
export function heightAt(x,z){const d=25-z;return Math.max(0,Math.sin(d*.075))*.22+Math.max(0,1-Math.abs((z+112)/8))*1.15+Math.max(0,1-Math.abs((z+292)/10))*1.45}
export function createWorld(scene){
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(420,900),new THREE.MeshStandardMaterial({color:0x31543a,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.set(0,-.18,-390);scene.add(ground);
 const v=[],idx=[],edges=[],segments=420,w=4.2;
 for(let i=0;i<=segments;i++){const z=25-i*2.2,c=centerX(z),y=heightAt(c,z);v.push(c-w,y,z,c+w,y,z);edges.push(c-w-.18,y+.025,z,c-w,y+.025,z,c+w,y+.025,z,c+w+.18,y+.025,z);if(i<segments){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}}
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();scene.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x8b7655,roughness:1})));
 const eg=new THREE.BufferGeometry();eg.setAttribute("position",new THREE.Float32BufferAttribute(edges,3));scene.add(new THREE.Mesh(eg,new THREE.MeshBasicMaterial({color:0xc9b58b,side:THREE.DoubleSide})));
 let seed=193;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<190;i++){const z=20-rand()*850,c=centerX(z),x=c+(rand()<.5?-1:1)*(8+rand()*34),h=5+rand()*5;
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.28,h*.35,6),new THREE.MeshStandardMaterial({color:0x59402b}));trunk.position.set(x,h*.175+heightAt(x,z),z);scene.add(trunk);
 const crown=new THREE.Mesh(new THREE.ConeGeometry(1.9,h*.7,7),new THREE.MeshStandardMaterial({color:0x173b27}));crown.position.set(x,h*.62+heightAt(x,z),z);scene.add(crown)}
 return{centerX,heightAt,isOnTrail(x,z){return Math.abs(x-centerX(z))<w}}
}