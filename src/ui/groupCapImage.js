/** Group cap assets belong to the optional mobile style, not the core. */
import { getModuleSystem } from "../core/moduleSystem.js";

export function resolveGroupCapImage(group) {
    if (group === "shen2") group = "shen";
    if (!["wei","shu","wu","qun","ye","jin","shen"].includes(group)) group = "unknown";
    const { resourceLoader } = getModuleSystem();
    if (!resourceLoader.getModuleRel("mobile")) return null;
    return resourceLoader.getAsset("mobile", `ui/assets/character/shousha/caps/cap_${group}.png`);
}

export function applyGroupCapImage(cap, group) {
    if (!cap) return;
    const path = resolveGroupCapImage(group);
    if (path) cap.style.backgroundImage = `url("${path}")`;
    return path;
}
