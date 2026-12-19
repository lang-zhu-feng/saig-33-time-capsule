# Mark印的规则、插图和运行组件

本工程没有部署生成模型、语音模型、在线推理服务或本地权重。没有权重下载链接、模型目录、API 账号、密钥或计费步骤。无需启用 DeepSeek。

- app.js 的 cue 按原话中的否定、疑问和场景词选择下一问，未匹配时使用通用提示。compareLines 在本机按句对照。规则不判断真实经历或原意，最终由本人核对修改。无法回答时可跳过，至少保留一句。
- picture 用内置 SVG 绘制三种信笺插画，保留 AI 辅助绘制标识。无需外部素材、字体、图片服务或下载。浏览器可手动换图。
- 使用 [Node.js](https://nodejs.org/) 24，实测 24.22.3，按 [Node 许可与附带组件说明](https://github.com/nodejs/node/blob/main/LICENSE) 使用。安装到系统 PATH 或为启动脚本设置 NODE_EXE。服务仅用内置模块，含 [node:sqlite](https://nodejs.org/api/sqlite.html)，实测 SQLite 3.54.1，见 [公有领域说明](https://www.sqlite.org/copyright.html)。无需单独装数据库。
- [Web Crypto](https://www.w3.org/TR/WebCryptoAPI/) 由浏览器提供。若环境不支持则停止封存，不降级保存明文。断网时使用本人下载的自包含 HTML。没有实体卡或 [Web NFC](https://developer.chrome.com/docs/capabilities/nfc) 时仍能使用锁页与离线文件。NFC 只处理卡址。
- 仅复测使用 [Playwright](https://github.com/microsoft/playwright) 1.62.1（Apache-2.0）和本机 Edge 159.0.4402.55。录制另用 [FFmpeg](https://ffmpeg.org/legal.html) 的 libx264 编码器。以上测试软件及运行时二进制不随源码分发。文档链接供查阅，程序不请求这些站点。
