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

test("提示恢复原有层级，纯文字可穿透，交互式对话框保持原样", () => {
	assert.equal(layer(layout, "#arena > .dialog"), 7);
	assert.equal(layer(dialog, "#arena > .hand-tip"), 6);
	assert.equal(layer(dialog, "#arena > .hand-tip-info"), 6);
	assert.equal(layer(dialog, "#arena.decadeUI > .dialog.prompt:not(.addNewRow)"), undefined);
	assert.ok(6 > hand);
	const pureSelector = "#arena.decadeUI > .dialog.prompt:not(.addNewRow):has(> .content-container > .content > .caption):not(:has(> .content-container > .content > :not(.caption)))";
	assert.ok(dialog.includes(pureSelector + " {\n\tpointer-events: none;"));
	assert.match(dialog, /\.caption :is\(button, a\[href\].*\) \{\s*pointer-events: auto;/);
	assert.equal(layer(css("src/styles/card.css"), "#arena > .card.thrown"), 5);
});

test("已安装的技能分包层级不变，OL 右手布局保留原值", () => {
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
