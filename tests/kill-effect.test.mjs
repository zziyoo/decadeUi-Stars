import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
registerHooks({
	resolve(name, context, next) {
		if (name !== "noname") return next(name, context);
		return { url: "data:text/javascript,export const lib={},game={},ui={},get={},ai={},_status={}", shortCircuit: true };
	},
});
const { game, ui, get } = await import("noname");
const { playKillEffect } = await import("../src/effects/kill.js");
const { CONFIG } = await import("../src/effects/config.js");

class Element {
	constructor(className) { this.className=className; }
	children=[];
	style={};
	classList={add:()=>{}};
	parentNode=null;
	get isConnected(){return this===ui.window || !!this.parentNode?.isConnected;}
	appendChild(child) {
		if(child.parentNode) child.parentNode.children.splice(child.parentNode.children.indexOf(child),1);
		this.children.push(child);child.parentNode=this;
	}
	close(ms){setTimeout(()=>{this.parentNode.children.splice(this.parentNode.children.indexOf(this),1);this.parentNode=null;},ms);}
}
function fixture(t,playSpine,gl=true) {
	t.mock.timers.enable({apis:["setTimeout"]});
	ui.window=new Element("window");ui.window.offsetHeight=720;ui.refresh=()=>{};
	game.playAudio=()=>{};
	get.itemtype=p=>p?.isPlayer?"player":null;
	const player=()=>({isPlayer:true,isUnseen:()=>false,node:{avatar:{style:{backgroundImage:"url(test)"}}}});
	const canvas={width:2560,height:1440,clientWidth:1280,clientHeight:720,style:{zIndex:"12"}};
	const stopped=[];
	globalThis.decadeUI={
		extensionName:"test",delay:()=>{},getRandom:()=>1,
		dialog:{create(name,parent){const el=new Element(name);parent?.appendChild(el);return el}},
		animation:{gl:gl?{}:null,canvas,hasSpine:()=>false,loadSpine(_name,_type,ok,fail){this.ok=ok;this.fail=fail;},getSpineBounds:()=>({size:{x:1000,y:500}}),playSpine,stopSpine:h=>stopped.push(h)},
	};
	return {source:player(),target:player(),canvas,stopped};
}
test("冷缓存用旧画布加载后播放，按可视宽度而非 DPR 缓冲计算倍率",t=>{
	let played;
	const {source,target,canvas}=fixture(t,(id,opts)=>{played=[id,opts.scale]});
	playKillEffect(source,target);
	assert.equal(played,undefined);
	assert.equal(ui.window.children.length,1);
	decadeUI.animation.ok();
	assert.deepEqual(played,["effect_jisha1",1.28*CONFIG.KILL_SCALE]);
	assert.equal(canvas.style.zIndex,"12");
	t.mock.timers.tick(CONFIG.KILL_CLOSE);
	assert.equal(ui.window.children.length,0);
});
test("重复加载失败和关闭后回调不追加第二次降级特效",t=>{
	const {source,target}=fixture(t,()=>assert.fail("bad load cannot play"));
	playKillEffect(source,target);
	const effect=ui.window.children[0];
	decadeUI.animation.fail();decadeUI.animation.fail();
	assert.equal(effect.children.filter(c=>c.className==="li-big").length,1);
	t.mock.timers.tick(CONFIG.KILL_CLOSE);
	decadeUI.animation.ok();
	assert.equal(ui.window.children.length,0);
});
test("无 WebGL 时只创建一次 DOM 降级效果",t=>{
	let plays=0;const {source,target}=fixture(t,()=>{plays++;return {id:1}},false);
	playKillEffect(source,target);
	assert.equal(plays,0);
	assert.equal(ui.window.children[0].children.filter(c=>c.className==="li-big").length,1);
	t.mock.timers.tick(CONFIG.KILL_CLOSE);
	assert.equal(ui.window.children.length,0);
});
