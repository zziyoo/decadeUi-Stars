import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dynamicCanvasLayers } from "../src/animation/containerConfig.js";

const css = path => readFileSync(new URL("../src/styles/" + path, import.meta.url), "utf8");
function layer(text, selector) {
	const rule = text.replace(/\/\*[\s\S]*?\*\//g, "").split("}").find(block =>
		block.split("{")[0].split(",").some(item => item.trim() === selector));
	const index = rule?.split("{")[1]?.match(/\bz-index:\s*(\d+)/);
	assert.ok(index, "missing layer: " + selector);
	return Number(index[1]);
}

const installed = JSON.parse(readFileSync(new URL("../modules/installed.json", import.meta.url), "utf8")).modules;
const moduleCss = id => readFileSync(new URL("../modules/" + id + "/" + installed[id].version + "/player.css", import.meta.url), "utf8");
for (const id of ["decade", "mobile", "yjcm", "online", "baby", "codename", "ol3d"]) {
	test(id + "：等阶框在手牌数、身份与体力之下", () => {
		const text = moduleCss(id);
		const count = layer(text, ".player > .card-count");
		const identity = layer(text, "#arena > .player:not(.minskin) > .identity");
		const hp = layer(text, ".player > .hp-wrap");
		const camp = layer(text, ".player > .camp-wrap");
		const frame = layer(text, ".player > .framebg");
		const skin = dynamicCanvasLayers.player.cssZIndex;
		assert.ok(frame > skin, "普通等阶框必须可见");
		assert.ok(count > Math.max(frame, camp, hp, skin), "手牌数不能被势力框/血条遮挡");
		assert.ok(identity > Math.max(frame, camp, skin), "身份不能被框遮挡");
		assert.ok(hp > Math.max(frame, camp, skin), "体力不能被势力框/等阶框遮挡");
		assert.ok(Math.max(count, identity, hp) < dynamicCanvasLayers.upper.cssZIndex, "武将信息层不能穿透全屏特效");
		if (id === "mobile") for (const rank of [".player > .long", ".player > .wei"]) {
			assert.ok(layer(text, rank) < Math.min(count, identity, hp), "龙框不能盖住HUD");
		}
	});
}

test("欢乐三国杀龙框不盖住右上角身份与体力", () => {
	const rank = layer(css("layout.css"), 'body[data-style="babysha"] .player > .long');
	const text = moduleCss("baby");
	assert.ok(rank < layer(text, "#arena > .player:not(.minskin) > .identity"));
	assert.ok(rank < layer(text, ".player > .hp-wrap"));
});

test("全部样式包声明新版本，Lite 可识别更新", () => {
	for (const id of ["decade", "mobile", "yjcm", "online", "baby", "codename", "ol3d"]) {
		const expected = id === "mobile" ? "1.5.5" : "1.5.4";
		assert.equal(installed[id].version, expected);
		const manifest = JSON.parse(readFileSync(new URL("../modules/" + id + "/" + expected + "/manifest.json", import.meta.url), "utf8"));
		assert.equal(manifest.id, id);
		assert.equal(manifest.version, expected);
		assert.ok(manifest.entry.css.includes("player.css"));
	}
});
