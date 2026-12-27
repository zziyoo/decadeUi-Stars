import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {registerHooks} from "node:module";
registerHooks({resolve(n,c,next){if(n==="noname")return {url:"data:text/javascript,export const lib={},game={},ui={},get={},ai={},_status={}",shortCircuit:true};return next(n,c)}});
globalThis.window=globalThis;
const {AnimationPlayerPool}=await import("../src/animation/AnimationPlayerPool.js");
function dom(){return {children:[],appendChild(c){if(c.parentNode)c.parentNode.children=c.parentNode.children.filter(x=>x!==c);this.children.push(c);c.parentNode=this;}}}
function slot(){return {canvas:{},running:false,events:[],playSpine(name){this.running=true;this.events.push(name);}}}
test("concurrent and repeated effects retain their own card DOM owners; after retirement a slot is reusable",()=>{
 const pool=Object.create(AnimationPlayerPool.prototype);const a=slot(),b=slot();pool.animations=[a,b];
 const x=dom(),y=dom(),z=dom();pool.playSpineTo(x,"sha");pool.playSpineTo(y,"shan");pool.playSpineTo(x,"sha2");
 assert.deepEqual(a.events,["sha","sha2"]);assert.deepEqual(b.events,["shan"]);
 assert.equal(a.canvas.parentNode,x);assert.equal(b.canvas.parentNode,y);a.running=false;pool.playSpineTo(z,"tao");
 assert.equal(a.canvas.parentNode,z);assert.equal(b.canvas.parentNode,y);assert.equal(x.children.length,0);
});
test("actor, card and full-screen renderers stay isolated in the shipped runtime",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.match(read("src/overrides/player/dynamic-skin.js"),/new DynamicPlayer\(/);
 assert.match(read("src/overrides/player/dynamic-skin.js"),/this\.\$dynamicWrap\.appendChild\(dynamic\.canvas\)/);
 assert.match(read("src/animation/gameIntegration.js"),/new AnimationPlayer\(decadeUIPath, document\.body, "decadeUI-canvas"\)/);
 assert.doesNotMatch(read("src/animation/index.js")+read("src/core/decadeUI.js")+read("src/content.js"),/SharedDynamic|SharedAnimation|SpineRenderer|LayaSk/);
});

test("取消及重选期间的冷启动响应不能在旧目标上留下特效", async () => {
 const {playTargetIndicator,stopChupaiAnimation}=await import("../src/animation/initAnimations.js");
 const target={isConnected:true,ChupaizhishiXSelectable:true,classList:{contains:()=>true}}, requests=[],plays=[],stops=[];
 const renderer={hasSpine:()=>false,loadSpine:(n,t,ok)=>requests.push(ok),playSpine:()=>{const node={};plays.push(node);return node},stopSpine:n=>stops.push(n)};
 const config={name:"SF_xuanzhong_eff_jiangjun",scale:.6};
 playTargetIndicator(renderer,target,config);stopChupaiAnimation(renderer,target);
 target.ChupaizhishiXSelectable=true;playTargetIndicator(renderer,target,config);
 requests[0]();assert.equal(plays.length,0);requests[1]();assert.equal(plays.length,1);
 stopChupaiAnimation(renderer,target);assert.deepEqual(stops,plays);
});
