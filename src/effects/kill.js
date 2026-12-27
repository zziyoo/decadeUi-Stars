"use strict";

/**
 * @fileoverview 击杀特效模块，处理玩家击杀时的视觉效果
 */

import { lib, game, ui, get, ai, _status } from "noname";
import { CONFIG } from "./config.js";
import { create, isPlayer, getAvatar, randomPosition } from "./utils.js";

/**
 * 播放击杀特效
 * @param {Object} source - 击杀者玩家对象
 * @param {Object} target - 被击杀者玩家对象
 * @returns {void}
 * @throws {Error} 当source或target不是有效玩家对象时
 */
export function playKillEffect(source, target) {
	if (!isPlayer(source) || !isPlayer(target)) {
		throw new Error("source和target必须是有效的玩家对象");
	}
	if (source === target || source.isUnseen() || target.isUnseen()) return;

	const srcAvatar = getAvatar(source, source.isUnseen(0));
	const tgtAvatar = getAvatar(target, target.isUnseen(0));

	// 创建特效容器
	const effect = create("effect-window", null, {
		backgroundColor: "rgba(0,0,0,0.7)",
		transition: "all 4s",
		// 处理区卡牌为 10，普通全屏 Spine 画布为 12。
		zIndex: 11,
	});

	// 击杀者
	const killerWrapper = create("killer-warpper", effect);
	killerWrapper.killer = create("killer", killerWrapper);
	killerWrapper.killer.style.backgroundImage = srcAvatar.style.backgroundImage;

	// 被击杀者
	const victim = create("victim", effect);
	victim.back = create("back", victim);
	victim.back.part1 = create("part1", victim.back);
	victim.back.part2 = create("part2", victim.back);
	const victimImg = tgtAvatar.style.backgroundImage;
	victim.back.part1.style.backgroundImage = victimImg;
	victim.back.part2.style.backgroundImage = victimImg;

	// 播放音效
	game.playAudio("../extension", decadeUI.extensionName, "audio/kill_effect_sound.mp3");

	// Native 1.5.2 renderer: load metadata first, then play on its own full-screen surface.
	ui.window.appendChild(effect);
	ui.refresh(effect);
	const anim = decadeUI.animation;
	let closed = false, failed = false;
	const fallback = () => {
		if (closed || failed || !effect.isConnected) return;
		failed = true;
		fallbackKillEffect(effect, victim);
	};
	const play = () => {
		if (closed || failed || !effect.isConnected) return;
		try {
			const bounds = anim.getSpineBounds("effect_jisha1");
			const scale = anim.canvas.clientWidth / bounds?.size?.x * CONFIG.KILL_SCALE;
			if (!(scale > 0) || !Number.isFinite(scale)) return fallback();
			anim.playSpine("effect_jisha1", {scale});
		} catch { fallback(); }
	};
	if (!anim?.gl) fallback();
	else if (anim.hasSpine("effect_jisha1")) play();
	else anim.loadSpine("effect_jisha1", "skel", play, fallback);
	setTimeout(() => {closed = true;}, CONFIG.KILL_CLOSE);
	decadeUI.delay(CONFIG.KILL_DELAY);
	effect.style.backgroundColor = "rgba(0,0,0,0)";
	effect.close(CONFIG.KILL_CLOSE);
}

/**
 * 降级击杀特效(无Spine时)
 * @param {HTMLElement} effect - 特效容器元素
 * @param {HTMLElement} victim - 被击杀者元素
 * @returns {void}
 */
function fallbackKillEffect(effect, victim) {
	create("li-big", effect);

	victim.rout = create("rout", victim);
	victim.rout2 = create("rout", victim);
	victim.rout.innerHTML = "破敌";
	victim.rout2.innerHTML = "破敌";
	victim.rout2.classList.add("shadow");

	// 随机光效
	const height = ui.window.offsetHeight;
	for (let i = 0; i < CONFIG.KILL_LIGHT_COUNT; i++) {
		const { x, y, scale } = randomPosition(height);
		setTimeout(
			() => {
				const light = create("li", effect);
				light.style.transform = `translate(${x}, ${y}) scale(${scale})`;
			},
			decadeUI.getRandom(50, 300)
		);
	}
}
