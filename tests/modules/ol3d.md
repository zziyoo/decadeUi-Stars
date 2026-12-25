# OL3D 模块验收表

| 项目 | 判据 | 层级 | 结果 | 证据 |
| --- | --- | --- | --- | --- |
| 安装 | 独立包清单与资源完整，不依赖 online 已安装 | Node | 待验 | tests/p19-style-resource-boundary.test.mjs |
| 启用 | Alt+7 对应 threedol，读取自身 player.css 与 OL 插件 | Node | 待验 | tests/animation-ui.test.mjs、tests/p15-style-switch-contract.test.mjs |
| 禁用 | 切走后不加载 OL3D 样式 | 真机 | 待验 | — |
| 更新 | 台账读取独立版本，Core 与分包版本独立 | Node | 待验 | tests/p15-style-switch-contract.test.mjs |
| 卸载 | 使用中不能卸载，切走后可卸载；OL 不受影响 | 真机 | 待验 | — |
| 重装 | 同版本重装无残留临时文件 | 真机 | 待验 | — |
