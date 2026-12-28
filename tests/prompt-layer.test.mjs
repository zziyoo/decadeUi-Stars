import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const css = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const rules = source => [...source.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
	.map(([, selector, body]) => [selector.trim(), body.match(/(?:^|;)\s*z-index:\s*(\d+)\s*;/)?.[1]])
	.filter(([, value]) => value !== undefined)
	.map(([selector, value]) => [selector, Number(value)]);
const layer = (source, selector) => rules(source).find(([name]) => name === selector)?.[1];
const dialog = css("src/styles/dialog.css");
const layout = css("src/styles/layout.css");
const hand = rules(layout).find(([selector]) => selector.includes("#arena > .hand-wrap"))?.[1];

test("文本提示在手牌之上、技能按钮之下，普通选择弹窗保持原层级", () => {
	const prompt = layer(dialog, "#arena.decadeUI > .dialog.prompt:not(.addNewRow)");
	assert.equal(layer(layout, "#arena > .dialog"), 7);
	for (const value of [prompt, layer(dialog, "#arena > .hand-tip"), layer(dialog, "#arena > .hand-tip-info")]) {
		assert.ok(value > hand && value < 5, `提示层级 ${value} 应在手牌和技能之间`);
	}
});

test("已安装的技能分包也能覆盖纯文字提示，OL 右手布局保留原值", () => {
	const base = css("ui/styles/base.css");
	assert.equal(layer(base, ":where(#arena.decadeUI) > :is(.skill-control, .skill-controlzuoshou, .gskill-control)"), 5);
	for (const style of ["onlineUI", "threedol", "babysha", "codename"]) {
		assert.ok(rules(base).some(([selector, value]) => selector.includes(`[data-new-decade-style="${style}"]`) && value === 5));
	}
	const { modules } = JSON.parse(css("modules/installed.json"));
	for (const id of ["online", "ol3d"]) {
		for (const file of ["skill", "skill-window"]) {
			const source = css(`modules/${id}/${modules[id].version}/styles/${file}.css`);
			assert.equal(layer(source, '#arena[data-right-layout="on"] > .skill-control'), 8);
		}
	}
});
