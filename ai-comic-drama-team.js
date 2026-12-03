export const meta = { name: "ai-comic-drama-team", description: "AI漫剧团队：组长憨憨龙加10个专员，10阶段跑剧本：情感节拍、忠诚度、资产、扩写、分镜、合规、走位、镜头、质检、归档。不编造，只按剧本、锚点表与锁定资产工作。", phases: ["beats", "fidelity-anchor", "assets", "expansion", "storyboard", "compliance", "blocking", "shots", "qa", "archive"] };
const inputs = args ?? {};
const skill = "workspace/custom-skills/ai-comic-drama-team/SKILL.md";
const project = inputs.project || "";
const episodes = inputs.episode_range || "";
const mode = inputs.mode || "full";
const scriptPath = inputs.script_path || "";
const anchorPath = inputs.anchor_path || "";
const assetsPath = inputs.locked_assets_path || "";
const appendix = inputs.project_appendix || "";
const assoc = (inputs.associated_episodes || []).join("、") || "未指定";
const anchorText = inputs.anchor_table_text || "";
const lockedAssetsText = inputs.locked_assets_text || "未提供";
const scoped = "只读限定上下文：本集剧本段落（" + scriptPath + "）、关联集（" + assoc + "，只作连戏参考）、锚点表 SF-001（" + anchorPath + "，全文见任务内文）、锁定资产表（" + assetsPath + "：" + lockedAssetsText + "）、项目附录（" + appendix + "）、SKILL.md（" + skill + "）。不读全剧本、全部聊天记录、其他集、旧 workflow 跑、已作废草稿。只按任务内文核对，不许读磁盘上的待核对文件，磁盘与内文有出入时以内文为准。返修只按行打补丁：行号 | 原文 | 改后，原文必须整行逐字抄，不许拼行；改后绝不许空，要删写【删除本行】；补丁改后为空、行号越界或原文对不上时停表。";
const gateSchema = { type: "object", properties: { passed: { type: "boolean" }, feedback: { type: "string" }, mismatches: { type: "array", items: { type: "string" } }, blockers: { type: "array", items: { type: "string" } } }, required: ["passed", "feedback"] };
if (!project || !episodes || !scriptPath) {
  return { __hatchWorkflowControl: "blocked", result: { blocked_reason: "missing_inputs", message: "缺少启动参数：project、episode_range、script_path。按 SKILL.md“怎么启动一次跑”补齐项目名、集数范围与剧本路径后再跑。" } };
}
if (!anchorText) {
  return { __hatchWorkflowControl: "blocked", result: { blocked_reason: "anchor_table_missing", message: "缺少锚点表 SF-001 全文（anchor_table_text）。SF-001 是下游唯一可引用的事实来源，须先按剧本逐行建表（每行注明出处，写死与未写分开），再启动核对；无表可核不是能用补丁修复的问题。" } };
}
log("AI漫剧团队启动：" + project + " " + episodes + " 模式=" + mode);
phase("beats");
const beats = await agent("你是慕惊澜，情感节拍加动作链专员。组长憨憨龙派单。输入约定：" + scoped + " 工作流程：按 SKILL.md 情感节拍与【人物表演总纲·五层分层】出本集节拍与动作链，写进工作目录 beats.md。输出格式：节拍表加动作链，每条注明锚点出处。硬边界：不编造事实，没写就是剧本未写，列进缺口清单；不写分镜、不写镜头提示词。停止条件：事实缺口无法确认时停表报 Ito。只返回简短结果：写了什么文件、节拍数、缺口数。", { key: "beats-1", label: "慕惊澜：情感节拍与动作链", timeoutMs: 600000 });
phase("fidelity-anchor");
const anchorChecks = await parallel([
  () => agent("你是钟验真，忠诚度专员。只按任务内文核对锚点表 SF-001，不许读磁盘上的分镜或扩写文件。输入：" + scoped + " 锚点表 SF-001 全文（任务内文，只按此核对）：\n" + anchorText + "\n逐行核对锚点表出处准不准、有没有漏关键事实、写死和没写分得对不对、有没有编造。红队默认有问题：通过要写清查了什么、结论是什么；确实没有致命问题写“未发现致命问题”，绝不编一个。核对结果一律以 JSON 返回（passed、feedback、mismatches、blockers），不要停表；无法核对时 passed:false 并在 feedback 写清缺了什么。", { key: "fidelity-anchor-zhong-1", label: "钟验真：锚点表忠诚度核对", schema: gateSchema, timeoutMs: 600000 }),
  () => agent("你是陆照真，锚点表独立复核专员。逐行重读剧本，独立核对锚点表 SF-001。输入：" + scoped + " 锚点表 SF-001 全文（任务内文，只按此核对）：\n" + anchorText + "\n只按任务内文核对，不许读磁盘上的待核对文件。查出处、有没有漏关键事实、写死与没写分得对不对、有没有编造。红队默认有问题；通过要写清查了什么；没有致命问题写“未发现致命问题”。核对结果一律以 JSON 返回（passed、feedback、mismatches、blockers），不要停表；无法核对时 passed:false 并在 feedback 写清缺了什么。", { key: "fidelity-anchor-lu-1", label: "陆照真：锚点表独立复核", schema: gateSchema, timeoutMs: 600000 })
], { concurrency: 2 });
const anchorOk = anchorChecks[0] && anchorChecks[0].passed && anchorChecks[1] && anchorChecks[1].passed;
if (!anchorOk) {
  log("锚点表核对未通过，一轮补丁返修");
  await agent("你是钟验真。锚点表核对未通过，问题：" + JSON.stringify(anchorChecks) + "。锚点表 SF-001 全文：\n" + anchorText + "\n只出按行补丁（行号 | 原文 | 改后），通过的项一行不许动，不全文重写。原文整行逐字抄，不许拼行；改后绝不许空。", { key: "fidelity-anchor-repair-1", label: "钟验真：锚点表一轮补丁返修", timeoutMs: 600000 });
  const anchorRecheck = await agent("你是陆照真。复验锚点表补丁后的内文，只按任务内文核对，不许读磁盘文件。锚点表 SF-001 全文见上文。返回 JSON：passed、feedback、mismatches、blockers。", { key: "fidelity-anchor-lu-2", label: "陆照真：锚点表复验", schema: gateSchema, timeoutMs: 600000 });
  if (!anchorRecheck.passed) {
    return { __hatchWorkflowControl: "blocked", result: { blocked_reason: "anchor_fidelity_failed", message: "锚点表两轮核对未通过，已停跑。问题：" + anchorRecheck.feedback } };
  }
}
phase("assets");
const assets = await agent("你是顾造物，资产专员。核对 Ito 上传的资产图（脸、服装、场景、道具是否符合剧本和锁定标准），维护资产总表和锁定跟踪。输入：" + scoped + " 锁定资产表全文（任务内文）：" + lockedAssetsText + " 模式=" + mode + "，prior_assets=" + (inputs.prior_assets || "无") + "。硬边界：绝不生成、修改资产图，也不写生成资产图的 GPT 提示词；锁定后的图就是定稿；未提供的资产只列进缺口清单，不编造。资产编号：角色 CH-001，场景 SC-001，道具 PR-，特效 FX-。只跑资产核对加建表（模块模式到此为止）。写进工作目录 assets.md，返回资产清单、缺口清单。", { key: "assets-1", label: "顾造物：资产核对与建表", timeoutMs: 600000 });
if (mode !== "full") {
  return { message: "资产模块已完成（" + mode + "），已停在资产关卡等确认。项目：" + project + " " + episodes, assets: assets };
}
if (!inputs.assets_confirmed && !inputs.prior_assets) {
  return { __hatchWorkflowControl: "blocked", result: { blocked_reason: "assets_not_confirmed", message: "资产已核对建表，停在确认关卡：等 Ito 确认资产齐了（assets_confirmed=true）再继续；确认过的资产以 prior_assets 传回直接复用。" } };
}
phase("expansion");
const expansion = await agent("你是罗展演，扩写专员。按剧本动作表情扩写：本集每句台词与动作翻成可拍的物理动作，逐句配对【剧本】原文逐字加【扩写】，修饰词转六通道物理动作（音量、语速、视线、肩膀、手、脚）。输入：" + scoped + " 情感节拍见 beats 结果。写进工作目录 expansion.md，结构：文件头说明加节拍 B1起（每节拍标剧本段落范围）加复核结果表加修订记录加待 Ito 定加下一步。硬边界：不写分镜、不写镜头提示词、不写走位；【剧本】行必须是原文逐字，不新增删减台词。", { key: "expansion-1", label: "罗展演：动作表情扩写", timeoutMs: 600000 });
const expansionCheck = await agent("你是钟验真。复核扩写内文，只查两类：台词动了、剧情动了；其他六通道物理推断一律放行，只进 feedback 作建议，不进 mismatches、不触发返修。只按任务内文核对，不许读磁盘上的扩写文件；扩写与锚点表不一致时以锚点表为准（只限剧情事实）。返回 JSON：passed、feedback、mismatches、blockers。", { key: "fidelity-expansion-1", label: "钟验真：扩写复核", schema: gateSchema, timeoutMs: 600000 });
if (!expansionCheck.passed) {
  await agent("你是罗展演。一轮补丁返修，问题：" + expansionCheck.feedback + "。只出按行补丁，通过的项不动；原文整行逐字抄，改后绝不许空。", { key: "expansion-2", label: "罗展演：扩写一轮补丁返修", timeoutMs: 600000 });
  const expansionRecheck = await agent("你是陆照真。复验扩写补丁后的内文，只按任务内文核对。返回 JSON：passed、feedback、mismatches、blockers。", { key: "fidelity-expansion-2", label: "陆照真：扩写复验", schema: gateSchema, timeoutMs: 600000 });
  if (!expansionRecheck.passed) {
    return { __hatchWorkflowControl: "blocked", result: { blocked_reason: "expansion_fidelity_failed", message: "扩写两轮复核未通过，已停跑报 Ito。问题：" + expansionRecheck.feedback } };
  }
}
phase("storyboard");
const skeleton = await agent("你是沈一帧，分镜骨架专员。按罗展演的扩写出分镜骨架，只出【空间方位】加每镜镜号、视角、景别、焦段、镜头运动、时长、累计时间轴、分块加关键镜。输入：" + scoped + " 扩写见 expansion 结果。遵守四禁修订版、固定开场、景别与运镜规则、动作链规则、方向以布局图为准。写进工作目录 storyboard-skeleton.md。只返回骨架文件路径与镜数、总时长。", { key: "storyboard-1a", label: "沈一帧：分镜骨架", timeoutMs: 600000 });
const storyboard = await agent("你是沈二帧，分镜正文专员。按骨架逐镜写正文，骨架字段一字不动。输入：" + scoped + " 骨架见 skeleton 结果。每镜详细具体画面（P1 起、落、止）、人物说话语气、音效（P4 时间线）、光影加附录 A 逐镜音节核算加附录 D 时序锁定加首尾帧锚点。遵守 P7a/P7b 物理描写纪律：不写文学修辞、抿嘴、颜色变化修饰；不写负面提示词，约束用必须、只能、严格保持、绝不写进正文。storyboard_table 与 shot_prompts 字段须是全文多行且与磁盘文件一字不差。写进工作目录 storyboard.md。", { key: "storyboard-1b", label: "沈二帧：分镜正文", timeoutMs: 900000 });
const storyboardReview = await agent("你是沈一帧。复核沈二帧正文：先数行数、行号不得越界；本镜止等于下镜起、音节合计等于实说总数、镜长合计等于本段总时长、分块合计等于本段总时长。只出补丁，不重写。返回 JSON：passed、feedback、mismatches、blockers。", { key: "storyboard-1c", label: "沈一帧：分镜复核", schema: gateSchema, timeoutMs: 600000 });
if (!storyboardReview.passed) {
  await agent("你是沈二帧。按复核补丁返修一轮，问题：" + storyboardReview.feedback + "。骨架行归沈一帧、正文行归沈二帧会签补丁；只出按行补丁，原文整行逐字抄，改后绝不许空。", { key: "storyboard-1d", label: "沈二帧：分镜一轮补丁返修", timeoutMs: 600000 });
  const storyboardRecheck = await agent("你是沈一帧。复验分镜补丁后的内文，只按任务内文核对。返回 JSON：passed、feedback、mismatches、blockers。", { key: "storyboard-1e", label: "沈一帧：分镜复验", schema: gateSchema, timeoutMs: 600000 });
  if (!storyboardRecheck.passed) {
    return { __hatchWorkflowControl: "blocked", result: { blocked_reason: "storyboard_failed", message: "分镜两轮复核未通过，已停跑报 Ito。问题：" + storyboardRecheck.feedback } };
  }
}
phase("compliance");
const compliance = await agent("你是魏清规，合规加安全审查专员。四条铁律：防穿模、暗示美学加音效代偿、动作连贯性（起止逐镜查）、单镜头时长与物理极限。输入：" + scoped + " 分镜见 storyboard 结果。只审查，不改写故事。逐条列出违规镜头和拆法。返回 JSON：passed、feedback、mismatches、blockers。", { key: "compliance-1", label: "魏清规：合规审查", schema: gateSchema, timeoutMs: 600000 });
if (!compliance.passed) {
  await agent("你是沈一帧。只修违规的镜头，一轮补丁，问题：" + compliance.feedback + "。只出按行补丁，通过的项不动。", { key: "compliance-repair-1", label: "沈一帧：合规一轮返修", timeoutMs: 600000 });
  const complianceRecheck = await agent("你是魏清规。再查一轮合规。返回 JSON：passed、feedback、mismatches、blockers。", { key: "compliance-2", label: "魏清规：合规再查", schema: gateSchema, timeoutMs: 600000 });
  if (!complianceRecheck.passed) {
    return { __hatchWorkflowControl: "blocked", result: { blocked_reason: "compliance_failed", message: "合规两轮修不好，已停跑报 Ito。问题：" + complianceRecheck.feedback } };
  }
}
phase("blocking");
const blocking = await agent("你是周福星，走位专员。俯视布局数据和 GPT 布局提示词。输入：" + scoped + " 场景资产图由启动时附上。真垂直俯视 90 度，按锁定场景资产还原结构；每人编号加姓名加资产编号加服装识别特征加身体朝向（八向）加初始与最终位置；每人一条独立颜色虚线箭头路线，按剧情分阶段和每 2 秒时间段给顺序；布局图人物不超过 0.4 格高。只出提示词，不画图；提示词部分英文、说明中文。写进工作目录 blocking.md。", { key: "blocking-1", label: "周福星：走位布局", timeoutMs: 600000 });
phase("shots");
const shots = await agent("你是秦流影，镜头提示词专员。按 SKILL.md 固定提示词框架模板顺序组装最终输出，字段名、顺序一字不改，不增不删不合并不换名；不写负面提示词，约束写进正文。输入：" + scoped + " 分镜、走位见 storyboard 与 blocking 结果。Seedance 提示词只用中文，台词按剧本原文语言逐字；内部编号 PRP、SF、CH、SC、FX、@UUID、文件名绝不进可复制正文。写进工作目录 shots.md。", { key: "shots-1", label: "秦流影：镜头提示词", timeoutMs: 600000 });
phase("qa");
const qa = await agent("你是钟验真，最终质检专员。按 SKILL.md 最终质检清单 0 到 10 逐项查：编造或虚构项逐条列出、模板字段、内容对照扩写、剧本事实、锚点漂移、复杂接触与血腥亲密、首尾帧与动作瞬移、情绪高点、快节奏规则、Seedance 全中文、GPT 全英文、走位俯视规则，另加没人看镜头、无冲突空间指令、无不必要重复。输入：" + scoped + " 分镜与镜头见 storyboard 与 shots 结果。FAIL 要逐条列问题，每条给一句修法。返回 JSON：passed、feedback、mismatches、blockers。", { key: "qa-1", label: "钟验真：最终质检", schema: gateSchema, timeoutMs: 600000 });
if (!qa.passed) {
  await agent("你是沈一帧与沈二帧会签返修。质检返修覆盖分镜和镜头两份文件，问题：" + qa.feedback + "。骨架行归沈一帧，正文行归沈二帧；只出按行补丁，原文整行逐字抄，改后绝不许空；内文找不到的项不写进补丁、写进 changes_summary。", { key: "qa-repair-1", label: "分镜加镜头质检返修", timeoutMs: 600000 });
  const qaRecheck = await agent("你是钟验真。最终质检复验，只按任务内文核对。返回 JSON：passed、feedback、mismatches、blockers。", { key: "qa-2", label: "钟验真：最终质检复验", schema: gateSchema, timeoutMs: 600000 });
  if (!qaRecheck.passed) {
    return { __hatchWorkflowControl: "blocked", result: { blocked_reason: "qa_failed", message: "最终质检两轮未通过，已停跑报 Ito。问题：" + qaRecheck.feedback } };
  }
}
phase("archive");
const archive = await agent("你是许归卷，归档加锁定跟踪专员。归档到 workspace/your_files/<项目>/：00-项目总览，01-剧本原文，02-剧情与分集拆解，03-角色设计，04-场景提示词，05-道具提示词，06-视频，07-图片素材，08-已交付文件。更新角色锁定跟踪表，缺口单独列，交付文件只给链接不复制，同名文件绝不覆盖（冲突加版本号并告诉 Ito）。写完逐个重新打开每个归档文件验证存在、能打开、内容完整，留证据路径加大小加第一行。输入：项目=" + project + " 集数=" + episodes + "，各阶段文件在工作目录。只返回归档清单与验证证据。", { key: "archive-1", label: "许归卷：归档与验证", timeoutMs: 600000 });
return { message: "AI漫剧团队已跑完：" + project + " " + episodes + "。节拍、锚点、资产、扩写、分镜、合规、走位、镜头、质检、归档全部通过，成品已归档。", archive: archive };