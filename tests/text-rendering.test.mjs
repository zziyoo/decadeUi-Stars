import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {registerHooks} from "node:module";
import test from "node:test";

const css=readFileSync(new URL("../src/styles/animation.css",import.meta.url),"utf8").replace(/\/\*[\s\S]*?\*\//g,"");
function block(selector){
	return css.split("}").map(rule=>rule.split("{")).filter(([head,body])=>body&&head.trim().split(",").some(s=>s.trim()===selector)).map(([,body])=>body).join("\n");
}
test("Core 修复已安装的旧手杀包文字，无须修改独立包版本或重新安装",()=>{
	const popup=block('body[data-style="off"] #arena > .damage.skill-popup');
	assert.match(popup,/margin-top:\s*-9px/);
	assert.match(popup,/margin-left:\s*3px/);
	assert.match(popup,/font-size:\s*25px/);
	assert.match(popup,/font-family:\s*"HYZLSJ"/);
	assert.match(popup,/color:\s*#ffffff/);
	assert.match(popup,/-webkit-text-stroke:\s*0(?:px)?(?:\s+transparent)?/);
	assert.match(popup,/-webkit-text-fill-color:\s*currentColor/);
	for(const selector of [
		'body[data-style="off"] #arena > .player > .damage',
		'body[data-style="off"] #arena > .player > .damage > .damage-child2',
		'body[data-style="off"] :is(.skill-control, .skill-controlzuoshou) > :is(.enable, .trigger) > *',
		'body[data-style="off"] :is(.skill-control, .skill-controlzuoshou) .numText',
	]){
		// :is() contains comma; match the exact textual selector separately.
		const rule=css.split("}").map(r=>r.split("{")).find(([h,b])=>b&&h.trim().includes(selector))?.[1]??"";
		assert.match(rule,/background(?:-image)?:\s*none/);
		assert.match(rule,/-webkit-text-fill-color:\s*currentColor/);
		assert.match(rule,/-webkit-background-clip:\s*padding-box/);
	}
	assert.match(css,/body\[data-style="off"\][^{]*\.numText-child\s*\{[^}]*display:\s*none/);
});
registerHooks({
	resolve(name,context,next) {
		if(name==="noname")return {url:"data:text/javascript,export const lib={config:{}},game={},ui={},get={},ai={},_status={}",shortCircuit:true};
		if(name.endsWith("/core/moduleSystem.js"))return {url:"data:text/javascript,export const getModuleSystem=()=>({resourceLoader:{getModuleRel:()=>''}})",shortCircuit:true};
		return next(name,context);
	}
});
const {lib,game}=await import("noname");
const {bindStyleConfigReader}=await import("../src/core/styleRuntime.js");
bindStyleConfigReader(k=>lib.config[k]);
const {animateSkill}=await import("../src/skills/animate.js");
test("Stars 开战冷缓存仍使用已装样式资源和原倍率，布局像素不重复乘 zoom",async()=>{
	for(const [style,name,factor] of [["off","effect_youxikaishi_shousha",1.5],["on","effect_youxikaishi",0.76]]){
		lib.config["extension_十周年UI-Stars_newDecadeStyle"]=style;
		globalThis.decadeUIName="十周年UI-Stars";
		game.removeGlobalSkill=()=>{};game.playAudio=()=>{};
		let sprite, loaded;
		globalThis.decadeUI={extensionName:"test",animation:{
			gl:{},canvas:{clientWidth:1280,clientHeight:720,width:2560,height:1440},hasSpine:()=>false,
			loadSpine(id,type,ok){loaded=ok;assert.equal(id,name);assert.equal(type,"skel");},
			getSpineBounds:()=>({size:{x:1000,y:1000}}),playSpine(s){sprite=s;}
		}};
		await animateSkill.mx_start.content();
		assert.equal(sprite,undefined);loaded();
		assert.equal(sprite?.name,name);assert.equal(sprite.scale,0.72*factor);
	}
});
test("mobile battle uses its old single portrait canvas mask without an extra cap",()=>{
	const factory=readFileSync(new URL("../src/ui/player-element.js",import.meta.url),"utf8");
	assert.doesNotMatch(factory,/cap:\s*element\.create\("cap"/);
	const layout=readFileSync(new URL("../src/styles/layout.css",import.meta.url),"utf8");
	assert.match(layout,/data-dynamic-skin-outcrop="on"[^{}]*> \.dynamic-wrap\s*\{[^}]*clip-path:\s*none/);
});
test("plain skill popup glyphs explicitly use opaque white fill without stroke, independent of nature colors",()=>{
 const css=readFileSync(new URL("../src/styles/animation.css",import.meta.url),"utf8");
 const rule=css.match(/\.damage\.skill-popup[^{}]*> :is\(\.char-left, \.char-right\)\s*\{([^}]+)\}/)?.[1]||"";
 assert.match(rule,/-webkit-text-fill-color:\s*#ffffff\s*!important/);
 assert.match(rule,/-webkit-text-stroke:\s*0(?:px)?\s*!important/);
});
