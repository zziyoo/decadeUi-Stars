/**
 * P17 · 取消拦截只认「用户点取消按钮」（issue #200 回归）
 *
 * 旧实现把「有选牌就 restore」挂在 ui.click.cancel 上，且不区分调用来源：
 * 宿主 countChoose() 超时（game/index.js:1856 finish）调用的是 `ui.click.cancel()`（无参），
 * 一样会命中，于是 restore 后直接 return —— 既没有 event.result，也没有 game.resume()，
 * 倒计时已清空、_status.imchoosing 仍为 true ⇒ 下一次 countChoose 直接早退，
 * 【狂才】5 秒到点永远结束不了出牌阶段。
 *
 * 判据：
 *   1) 无参调用（宿主超时）必须原样透传，只执行一次，参数与 this 不变；
 *   2) 只有 ui.confirm.node.cancel 这个真实按钮节点才走 restore；
 *   3) online 皮肤不得再自带一份 initCancelOverride（否则又是一层无守卫拦截）。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { packVersion } from "./helpers/packVersion.mjs";

globalThis.decadeUIName = "十周年UI-Stars";
globalThis.window = { decadeUIName: "十周年UI-Stars", decadeUIPath: "file:///ext/extension/十周年UI-Stars/" };

const { createBaseLbtnPlugin } = await import("../ui/lbtn/skins/base.js");

function setup(cards = 1, targets = 0, skill = null) {
	const calls = { original: 0, restore: 0, uncheck: 0, check: 0 };
	const button = { link: "cancel" };
	const confirm = { node: { cancel: button }, classList: { add() {} } };
	const ui = {
		confirm,
		selected: { cards: Array(cards).fill({}), targets: Array(targets).fill({}) },
		click: {
			cancel(...args) {
				calls.original++;
				calls.thisValue = this;
				calls.args = args;
				return 42;
			},
		},
	};
	const event = {
		name: "chooseToUse",
		type: "phase",
		skill,
		restore() {
			calls.restore++;
		},
		player: { getCards: () => [] },
	};
	const game = {
		uncheck() {
			calls.uncheck++;
		},
		check() {
			calls.check++;
		},
	};
	createBaseLbtnPlugin({}, game, ui, {}, {}, { event }, {}).initCancelIntercept();
	return { ui, calls, button };
}

// 1) 宿主超时：ui.click.cancel() 无参 —— 必须透传（这是 issue #200 的真正死点）
for (const [cards, targets] of [[1, 0], [3, 0], [1, 1], [0, 1], [0, 0]]) {
	const { ui, calls } = setup(cards, targets);
	const receiver = {};
	assert.equal(ui.click.cancel.call(receiver), 42);
	assert.equal(calls.original, 1);
	assert.equal(calls.restore, 0);
	assert.equal(calls.thisValue, receiver);
	assert.deepEqual(calls.args, []);
}

// 2) 真实按钮点击：只撤销选择，不进宿主 cancel
for (const [cards, targets] of [[1, 0], [0, 1], [1, 1]]) {
	const { ui, calls, button } = setup(cards, targets);
	ui.click.cancel(button);
	assert.equal(calls.original, 0);
	assert.equal(calls.restore, 1);
	assert.equal(calls.uncheck, 1);
	assert.equal(calls.check, 1);
}

// 3) 空选择 / 技能恢复态 / 非本确认框节点：一律透传且只透传一次
for (const mode of ["empty", "skill", "foreign"]) {
	const { ui, calls, button } = setup(mode === "empty" ? 0 : 1, 0, mode === "skill" ? "someSkill" : null);
	const arg = mode === "foreign" ? { link: "cancel" } : button;
	assert.equal(ui.click.cancel(arg, "extra"), 42);
	assert.equal(calls.original, 1);
	assert.equal(calls.restore, 0);
	assert.deepEqual(calls.args, [arg, "extra"]);
}

// 4) online 皮肤不得再挂第二层无守卫拦截
const online = fs.readFileSync(new URL(`../modules/online/${packVersion("online")}/ui/lbtn/skins/online.js`, import.meta.url), "utf8");
assert.doesNotMatch(online, /initCancelOverride/);
assert.doesNotMatch(online, /ui\.click\.cancel\s*=/);

console.log("cancel-intercept: 4 组断言通过");
