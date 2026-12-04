# 哈基米红翼飞越樱花谷 · Hakimi Over the Valley (B11)

🌸 **吉卜力手绘油画风 3D 浏览器飞行实机** —— 由 **Tripo H3.5** 新造复古红色双翼机 + **Blender 4.5** 独立螺旋桨拆解 + **Three.js** 手绘油画着色器与山谷丁达尔光后处理 + **Qwen3-TTS** 六角色戏感中文配音打造。

- 🎮 **在线直接试玩**：https://fanhhh1103.github.io/hakimi-over-the-valley/
- 💡 **灵感致谢**：[@Nyxera0x](https://x.com/Nyxera0x/status/2128490792872292373)（*Number Five Over the Valley*）
- 🎨 **创作者**：[@evanpunk2077](https://x.com/evanpunk2077)（漫画X · 商单工坊 `B11`）

## 操作按键
| 按键 | 功能 |
| :--- | :--- |
| `W / S` 或 `↑ / ↓` | 爬升 / 俯冲 |
| `A / D` 或 `← / →` | 侧倾转弯 |
| `Space` | 涡流加速 + 屏幕径向动态模糊 |
| `P` | 一键 36 秒有声电影导演巡航（全谷 4 大地标 + 6 位角色客串配音） |
| `C` | 切换 3 种机位（追尾 / 机头特写 / 电影侧拍） |
| `B` | 一键切换纯几何灰盒底坯 vs 吉卜力手绘油画终版 |
| `R` | 回到樱花岭跑道重新起飞 |
| `V` / `M` / `H` | 中文配音开关 / 全局配乐音效开关 / 隐藏底部操作栏 |

## 本地运行
```bash
npm install
npm run dev
```

## 技术栈
- **3D & Rig**: Tripo AI (`H3.5 Preview`, 60 credits for red biplane + reused rigged chibi cast) + Blender 4.5 + Three.js
- **Voice & Audio**: Colab `Qwen3-TTS-12Hz-1.7B-CustomVoice` + WebAudio 3/4 Ghibli Sky-Waltz & Foley
- **Dev**: Google Flow + Antigravity + Gemini 4
