"use strict";

/**
 * @fileoverview 动画系统初始化模块，注册技能动画和卡牌触发器
 */

import { readRawStyleValue } from "./../core/styleRuntime.js";
import { lib, game, ui, get, ai, _status } from "noname";
import { skillDefines, cardDefines, chupaiAnimations } from "./configs/skillAnimations.js";
import { cardTriggers } from "./configs/cardTriggers.js";

export function stopChupaiAnimation(animation, player) {
	if (!player) return;
	player.ChupaizhishiXSelectable = false;
	delete player.ChupaizhishiXPending;
	if (player.ChupaizhishiXTimer) {
		clearTimeout(player.ChupaizhishiXTimer);
		delete player.ChupaizhishiXTimer;
	}
	if (player.ChupaizhishiXid) {
		animation.stopSpine(player.ChupaizhishiXid);
		delete player.ChupaizhishiXid;
	}
}

// 1.5.2 的播放器在冷加载时不能同步返回节点。选牌已结束的旧回调不能复活循环特效。
export function playTargetIndicator(animation, element, config) {
	const request = {};
	element.ChupaizhishiXPending = request;
	const clear = () => {
		if (element.ChupaizhishiXPending === request) delete element.ChupaizhishiXPending;
	};
	const play = () => {
		if (element.ChupaizhishiXPending !== request) return;
		clear();
		if (!element.isConnected || !element.ChupaizhishiXSelectable || !element.classList.contains("selectable")) return;
		element.ChupaizhishiXid = animation.playSpine({ name: config.name, loop: true }, { parent: element, scale: config.scale });
	};
	if (animation.hasSpine(config.name)) play();
	else animation.loadSpine(config.name, "skel", play, clear);
}

/**
 * 初始化技能动画定义和绑定
 * @param {AnimationPlayer} animation - 动画播放器实例
 */
export function initSkillAnimations(animation) {
	// 数字特效播放函数
	animation.playLoseHp = player => {
		if (!player) return;
		animation.playSpine("effect_loseHp", { scale: 0.6, speed: 0.8, parent: player });
	};

	animation.playRecoverNumber = (player, num) => {
		if (!player || !num || num < 1 || num > 9 || readRawStyleValue() === "off") return;
		animation.playSpine({ name: "globaltexiao/huifushuzi/shuzi2", action: String(num) }, { speed: 0.6, scale: 0.5, parent: player, y: 20 });
	};

	animation.playVirtualDamageNumber = (player, num) => {
		if (!player || num < 0 || num > 9) return;
		animation.playSpine(
			{ name: "globaltexiao/xunishuzi/SS_PaiJu_xunishanghai", action: "play" + num },
			{ speed: 0.6, scale: 0.5, parent: player, y: 20 }
		);
	};

	animation.playDamageNumber = (player, num) => {
		if (!player || !num || num <= 1 || num > 9 || !readRawStyleValue()) return;
		const isNewStyle = readRawStyleValue() !== "off";
		const animName = isNewStyle ? "globaltexiao/shanghaishuzi/SZN_shuzi" : "globaltexiao/shanghaishuzi/shuzi";
		const options = { speed: 0.6, scale: 0.4, parent: player };
		if (isNewStyle) options.y = 20;
		animation.playSpine({ name: animName, action: String(num) }, options);
	};

	// MutationObserver 可能合并同一轮 uncheck/check 的 class 变化；本体钩子
	// 是目标选择结束时更可靠的停止点，手机低帧率下也不会漏掉。
	if (!animation._chupaiUncheckHookInstalled) {
		lib.hooks.uncheckTarget.push(player => stopChupaiAnimation(animation, player));
		animation._chupaiUncheckHookInstalled = true;
	}

	// 玩家初始化钩子 - 添加出牌指示观察器
	lib.element.player.inits = [].concat(lib.element.player.inits || []).concat(async player => {
		if (player.ChupaizhishiXObserver) return;

		const DELAY = 300;
		player.ChupaizhishiXSelectable = player.classList.contains("selectable");

		const startAnimation = element => {
			if (element.ChupaizhishiXid || element.ChupaizhishiXTimer || element.ChupaizhishiXPending) return;
			window.chupaiload = true;
			element.ChupaizhishiXTimer = setTimeout(() => {
				delete element.ChupaizhishiXTimer;
				if (!element.isConnected || !element.classList.contains("selectable")) return;
				const config = decadeUI.config.chupaizhishi;
				const animConfig = chupaiAnimations[config];
				if (config !== "off" && animConfig) {
					playTargetIndicator(animation, element, animConfig);
				}
			}, DELAY);
		};

		const observer = new MutationObserver(mutations => {
			for (const mutation of mutations) {
				if (mutation.attributeName !== "class") continue;
				const target = mutation.target;
				const selectable = target.classList.contains("selectable");
				if (selectable === target.ChupaizhishiXSelectable) continue;
				if (selectable) {
					stopChupaiAnimation(animation, target);
					target.ChupaizhishiXSelectable = true;
					startAnimation(target);
				} else {
					stopChupaiAnimation(animation, target);
				}
			}
		});

		observer.observe(player, { attributes: true, attributeFilter: ["class"] });
		player.ChupaizhishiXObserver = observer;
	});

	// 注册卡牌动画
	for (const [cardName, config] of Object.entries(cardDefines)) {
		lib.animate.card[cardName] = card => {
			animation.playSpine(config.name, { x: config.x, y: config.y, scale: config.scale });
		};
	}

	// 注册技能动画
	for (const [skillName, config] of Object.entries(skillDefines)) {
		lib.animate.skill[skillName] = function (name) {
			animation.playSpine({ name: config.name, action: config.action }, {
				x: config.x,
				y: config.y,
				scale: config.scale,
				parent: this,
			});
		};
	}

	// 应用卡牌触发器
	for (const [cardName, triggers] of Object.entries(cardTriggers)) {
		if (!lib.card[cardName]) continue;
		Object.assign(lib.card[cardName], triggers);
	}
}
