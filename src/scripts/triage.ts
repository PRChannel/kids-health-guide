// 分诊问卷的题目定义与判断逻辑
// 纯前端运行，逻辑透明、易调整。所有结论均为「就诊方向建议」，非诊断。
// 结构：分层问诊（紧急度 → 基础信息 → 主诉 → 针对主诉追问 → 体征观察）
// 判断：证据加权，多个线索共同指向某方向才下结论，并列出依据与需排除项。

export interface TriageState {
  danger: string[];
  age: string;
  fever: string;
  duration: string;
  symptoms: string[];
  coughTiming: string[]; // 咳嗽时段，可多选（夜里+晨起同时存在很常见）
  coughSputum: string;   // 痰的性质（选了咳嗽才问，允许"分不清"）
  throat: string;        // 咽部对照图
  lungSound: string;     // 肺部听诊（文字占位，后续接音频）
  breathing: string;     // 呼吸情况，与精神状态分开问（呼吸是判断肺炎最关键的一项）
  spirit: string;
}

interface StepOption {
  value: string;
  label: string;
  desc?: string;
  emoji?: string;
  danger?: boolean;
  img?: string;
  audio?: string; // 听诊音文件路径，素材到位后填入即生效
}

interface Step {
  key: keyof TriageState;
  type: 'single' | 'multi' | 'throat';
  title: string;
  hint: string;
  options: StepOption[];
  twoCol?: boolean;
}

// 固定题目。咳嗽分型为条件步骤，由 buildSteps() 按主诉动态插入。
const BASE_STEPS: Step[] = [
  {
    key: 'danger',
    type: 'multi',
    title: '先排除紧急情况',
    hint: '孩子现在有没有下面这些表现？只要有 1 项，请立即停止填写，直接就医。',
    options: [
      { value: 'd1', label: '呼吸急促、费力', desc: '安静时数满 1 分钟超过年龄标准（见对照表）；或吸气时下胸壁明显内凹、点头呼吸、呻吟。注意：单纯鼻塞引起的鼻翼扇动不算', emoji: '😰', danger: true },
      { value: 'd2', label: '嘴唇发青发紫', desc: '口唇或面色发绀', emoji: '🫐', danger: true },
      { value: 'd3', label: '精神极差或异常', desc: '嗜睡难叫醒、抽搐、持续尖叫烦躁', emoji: '😵', danger: true },
      { value: 'd4', label: '体温过高或高热不退', desc: '腋温超过 40.5℃（超高热），或腋温反复到 39.1℃ 以上（高热）持续超过 3 天', emoji: '🌡️', danger: true },
      { value: 'd5', label: '明显脱水', desc: '尿量明显减少（如长时间不尿）、哭时无泪、口唇干裂、眼窝凹陷、精神差（需综合判断）', emoji: '💧', danger: true },
      { value: 'd6', label: '吞咽困难/流口水', desc: '咽不下口水、流涎、张口困难', emoji: '😖', danger: true },
      { value: 'd7', label: '3 个月以下发热', desc: '小婴儿出现发热（≥38℃）', emoji: '👶', danger: true },
      { value: 'none', label: '以上都没有', desc: '可以继续往下填', emoji: '✅' },
    ],
  },
  {
    key: 'age',
    type: 'single',
    title: '孩子多大了？',
    hint: '年龄不同，同样的症状风险差别很大。',
    twoCol: true,
    options: [
      { value: 'a1', label: '3 个月以下', emoji: '👶' },
      { value: 'a2', label: '3–12 个月', emoji: '🍼' },
      { value: 'a3', label: '1–3 岁', emoji: '🧒' },
      { value: 'a4', label: '3–6 岁', emoji: '🧒' },
      { value: 'a5', label: '6 岁以上', emoji: '🧑' },
    ],
  },
  {
    key: 'fever',
    type: 'single',
    title: '现在发烧吗？最高多少度？',
    hint: '按腋温算：37.3–38℃ 低热、38.1–39℃ 中度发热、39.1–40.4℃ 高热、超过 40.5℃ 超高热。没量过就选最接近的。',
    twoCol: true,
    options: [
      { value: 'f0', label: '不发烧', desc: '低于 37.3℃', emoji: '😌' },
      { value: 'f1', label: '发热', desc: '37.3–39℃（38.5℃ 是可考虑用药的参考线，不是高热线）', emoji: '🙂' },
      { value: 'f2', label: '高热', desc: '腋温 39.1–40.4℃', emoji: '🥵' },
      { value: 'f3', label: '超高热', desc: '腋温超过 40.5℃', emoji: '🌡️' },
    ],
  },
  {
    key: 'duration',
    type: 'single',
    title: '这些症状持续多久了？',
    hint: '咳嗽或鼻部症状超过 4 周算慢性，判断方向会不一样，请选最接近的一档。',
    twoCol: true,
    options: [
      { value: 'u1', label: '1 天以内', emoji: '⚡' },
      { value: 'u2', label: '1–3 天', emoji: '📅' },
      { value: 'u3', label: '4–7 天', emoji: '📆' },
      { value: 'u4', label: '1–4 周', emoji: '🗓️' },
      { value: 'u5', label: '超过 4 周 / 反复很久', desc: '慢性咳嗽，需要按慢性原因梳理', emoji: '📚' },
    ],
  },
  {
    key: 'symptoms',
    type: 'multi',
    title: '孩子主要有哪些表现？',
    hint: '可多选，选最明显的几项。没有明显症状也可以直接点下一步。',
    options: [
      { value: 's1', label: '流鼻涕', desc: '清水样或黏稠鼻涕，需要擤/擦', emoji: '👃' },
      { value: 's11', label: '鼻塞', desc: '鼻子堵、通气不畅', emoji: '👃' },
      { value: 's12', label: '打喷嚏 / 鼻痒', desc: '连着打喷嚏、揉鼻子', emoji: '🤧' },
      { value: 's10', label: '只在躺下 / 睡觉时鼻塞', desc: '白天鼻子通，一躺下或睡着就堵、张口呼吸', emoji: '🛏️' },
      { value: 's2', label: '嗓子疼', emoji: '🗣️' },
      { value: 's3', label: '咳嗽', desc: '选这项后，会再问咳嗽的细节', emoji: '😷' },
      { value: 's4', label: '有痰 / 喉咙呼噜响', emoji: '🫧' },
      { value: 's5', label: '喘息 / 呼吸有哨音', emoji: '🎵' },
      { value: 's6', label: '呼吸比平时快', desc: '安静时数满 1 分钟超过年龄标准，见下方对照表', emoji: '💨' },
      { value: 's9', label: '全身酸痛、明显没力气', desc: '流感常见线索，成人也一样', emoji: '🥴' },
      { value: 's7', label: '耳朵疼 / 耳闷', emoji: '👂' },
      { value: 's8', label: '腹泻 / 呕吐', emoji: '🤢' },
    ],
  },
  {
    key: 'throat',
    type: 'throat',
    title: '看一眼嗓子，最接近哪张？',
    hint: '让孩子张大嘴说"啊"，在光线充足处对照示意图。看不清就选最后一项。',
    options: [
      { value: 't0', label: '正常 / 看不清', img: 'normal' },
      { value: 't1', label: '弥漫发红', img: 'viral' },
      { value: 't2', label: '扁桃体有脓点', img: 'bacterial' },
      { value: 't3', label: '有小疱疹溃疡', img: 'herpangina' },
    ],
  },
  {
    key: 'lungSound',
    type: 'single',
    title: '听过肺吗？听到的是哪种声音？',
    hint: '如果医生用听诊器听过，按描述选；没听过或不清楚就选第一项。听诊只是参考之一，不能单凭它确诊。',
    options: [
      { value: 'l0', label: '没听 / 不清楚', desc: '跳过这一项', emoji: '❓' },
      { value: 'l1', label: '基本正常', desc: '医生说呼吸音清、没有杂音', emoji: '✅', audio: 'normal' },
      { value: 'l2', label: '湿啰音（水泡音）', desc: '像水冒泡的细碎声音，需结合其他表现警惕肺炎', emoji: '🫧', audio: 'rales' },
      { value: 'l3', label: '哮鸣音（哨音）', desc: '呼气时咝咝的高调哨音，多见于气道痉挛/喘息', emoji: '🎵', audio: 'wheeze' },
      { value: 'l4', label: '痰鸣音（呼噜声）', desc: '喉咙或气管里呼噜呼噜的粗大声音', emoji: '🌀', audio: 'rhonchi' },
    ],
  },
  {
    key: 'breathing',
    type: 'single',
    title: '孩子现在的呼吸怎么样？',
    hint: '呼吸是判断严重程度最关键的一项。安静或睡着时数满 1 分钟对照下方表格；有鼻塞的家长请看"鼻塞时怎么判断"，先清鼻再看。拿不准就选最接近的。',
    twoCol: true,
    options: [
      { value: 'b1', label: '呼吸平稳', desc: '和平时差不多，不费力', emoji: '😌' },
      { value: 'b2', label: '呼吸稍快', desc: '比平时快，但没有明显费力', emoji: '🙂' },
      { value: 'b3', label: '呼吸费力', desc: '吸气时胸腹部交界明显向内凹、点头呼吸、呻吟；不只是鼻翼扇动', emoji: '😰' },
    ],
  },
  {
    key: 'spirit',
    type: 'single',
    title: '孩子现在的精神怎么样？',
    hint: '能不能玩、能不能吃喝互动，是判断严重程度的另一项关键指标。',
    twoCol: true,
    options: [
      { value: 'p1', label: '精神好', desc: '能玩能吃喝，和平时差不多', emoji: '😊' },
      { value: 'p2', label: '有点蔫', desc: '还能互动，但没平时活泼', emoji: '😕' },
      { value: 'p3', label: '精神差', desc: '不想动、不愿吃喝、嗜睡或异常烦躁', emoji: '😟' },
    ],
  },
];

const COUGH_TIMING: Step = {
  key: 'coughTiming',
  type: 'multi',
  title: '咳嗽一般在什么时候？',
  hint: '不同时段原因不一样，可以多选。比如"夜里咳得明显，早上起床也有痰"，就两个都选。',
  options: [
    { value: 'c1', label: '整天都咳', desc: '白天夜里差不多，没有明显规律', emoji: '🕐' },
    { value: 'c2', label: '夜里睡着后明显', desc: '躺下或半夜咳醒；可能与鼻涕倒流、气道敏感有关', emoji: '🌙' },
    { value: 'c3', label: '运动后 / 遇冷风咳', desc: '跑跳后或吸到冷空气就咳，提示气道较敏感', emoji: '🏃' },
    { value: 'c4', label: '早上起床咳、带痰', desc: '晨起咳一会儿、咳出痰后缓解', emoji: '🌅' },
  ],
};

const COUGH_SPUTUM: Step = {
  key: 'coughSputum',
  type: 'single',
  title: '咳嗽有痰吗？',
  hint: '不用强行分辨。听咳嗽的声音就能判断大半：干咳多是"吭吭"的空响、清脆；有痰则是"咳、呼噜"的湿闷声，咳完像咽了口水。孩子安静或睡着时，把耳朵靠近胸口/喉咙听有没有呼噜、水泡声也算。实在分不清，直接选最后一项，不影响判断。',
  options: [
    { value: 'n1', label: '干咳为主', desc: '"吭吭"空响、清脆，没有呼噜声', emoji: '💨' },
    { value: 'n2', label: '有痰 / 呼噜响', desc: '湿闷、带呼噜声，或咳完像咽口水', emoji: '🫧' },
    { value: 'n3', label: '分不清 / 两种都有', desc: '选这个也完全可以，不影响后续判断', emoji: '🤷' },
  ],
};

// 按当前回答动态生成题序：选了咳嗽才追问时段与痰性质。
export function buildSteps(s: TriageState): Step[] {
  const out: Step[] = [];
  for (const step of BASE_STEPS) {
    out.push(step);
    if (step.key === 'symptoms' && s.symptoms.includes('s3')) {
      out.push(COUGH_TIMING, COUGH_SPUTUM);
    }
  }
  return out;
}

// 供外部读取静态题目（如文档/测试）
export const steps = BASE_STEPS;

/**
 * 把家长填写的所有作答整理成纯文本，方便一键复制去其他 AI 或给医生核对。
 * 只列出本次实际问过的题目（含按咳嗽动态插入的追问），未选的项不写。
 */
export function formatAnswersForCopy(s: TriageState, r: EvaluationResult): string {
  const lines: string[] = [];
  lines.push('【儿童症状自查 · 作答记录】');
  lines.push('（由"儿童健康家庭指南"生成，仅供核对参考，不是诊断）');
  lines.push('');

  const val = (key: keyof TriageState): string | string[] => (s as any)[key];

  buildSteps(s).forEach((step, i) => {
    const raw = val(step.key);
    let answerText = '';
    if (step.type === 'throat') {
      const opt = step.options.find((o) => o.value === raw);
      answerText = opt ? opt.label : '未选择';
    } else if (Array.isArray(raw)) {
      const labels = step.options.filter((o) => raw.includes(o.value)).map((o) => o.label);
      answerText = labels.length ? labels.join('；') : '未选择';
    } else {
      const opt = step.options.find((o) => o.value === raw);
      answerText = opt ? opt.label : '未回答';
    }
    lines.push(`${i + 1}. ${step.title}`);
    lines.push(`   答：${answerText}`);
  });

  lines.push('');
  lines.push('【自查给出的方向】');
  lines.push(r.headline);
  lines.push(r.subhead);
  if (r.emergency) {
    lines.push(`就医建议：${r.emergency.title}`);
    r.emergency.points.forEach((p) => lines.push(`- ${p}`));
  }
  if (r.advice) {
    lines.push(`保守建议：${r.advice.title}`);
    r.advice.points.forEach((p) => lines.push(`- ${p}`));
  }
  if (r.primary) {
    lines.push(`可能方向：${r.primary.name}`);
    if (r.evidence && r.evidence.length) {
      lines.push('依据的线索：');
      r.evidence.forEach((e) => lines.push(`- ${e}`));
    }
    lines.push('在家可以做什么：');
    r.primary.homeCare.forEach((p) => lines.push(`- ${p}`));
    lines.push('出现这些情况别再等：');
    r.primary.seekCare.forEach((p) => lines.push(`- ${p}`));
  }
  if (r.alternatives && r.alternatives.length) {
    lines.push('也需要考虑：');
    r.alternatives.forEach((a) => lines.push(`- ${a.name}（${a.why}）`));
  }
  lines.push('');
  lines.push('提醒：这不是诊断，请结合实际并由医生判断。');
  return lines.join('\n');
}

// ---------- 就诊方向资料库 ----------
interface Direction {
  name: string;
  slug: string;
  /** 可选页内锚点，指向疾病页里的对应章节 */
  hash?: string;
  desc: string;
  homeCare: string[];
  seekCare: string[];
}

const DIRECTIONS: Record<string, Direction> = {
  'viral-cold': {
    name: '病毒性感冒（普通感冒）',
    slug: 'viral-cold',
    desc: '最常见的儿童呼吸道感染，多数由病毒引起。典型表现是鼻塞流涕、打喷嚏、咽部发红，可伴轻中度发热，精神通常尚可。',
    homeCare: [
      '保证休息与水分，少量多次喝温水',
      '鼻塞时按步骤洗鼻：高渗盐水喷鼻泡软等 1–2 分钟 → 洗鼻器冲到水从另一侧流出 → 吸出余水（详见家庭护理页）',
      '发热或明显不适时，按说明书/医嘱用对乙酰氨基酚混悬液或布洛芬混悬液（儿童剂型）',
      '不常规使用抗生素——普通感冒由病毒引起，抗生素无效',
    ],
    seekCare: [
      '腋温反复到 39.1℃ 以上（高热）持续超过 3 天，或腋温超过 40.5℃（超高热）',
      '出现呼吸急促、喘息、嘴唇发青',
      '精神明显变差、拒食拒水、尿量明显减少',
      '症状先好转后又突然加重',
    ],
  },
  flu: {
    name: '流感（需警惕）',
    slug: 'flu',
    desc: '流感不是普通感冒。它起病急、突发高热，常伴头痛、全身酸痛、乏力，传染性强。抗病毒治疗有 48 小时黄金窗口，越早评估越好；2 岁以下和有基础病的孩子尤其要当心。',
    homeCare: [
      '尽快就医评估是否在 48 小时窗口内需要用抗病毒药，不要先在家扛两天',
      '保证休息与水分，少量多次喝温水',
      '高热或明显不适时按说明书/医嘱用对乙酰氨基酚混悬液或布洛芬混悬液（儿童剂型）',
      '减少外出和接触他人，家人勤洗手、室内通风；不要自行用抗生素或抗病毒药',
    ],
    seekCare: [
      '起病急、突发高热伴全身酸痛乏力——尽早就诊评估抗病毒治疗',
      '2 岁以下、早产儿、有基础病的孩子，即使超过 48 小时也仍应就医',
      '嗜睡或抽搐、呼吸急促费力、口唇发紫',
      '腋温≥39.1℃（高热）持续超过 3 天、频繁呕吐、尿量明显减少、退热后精神仍差',
    ],
  },
  'bacterial-cold': {
    name: '细菌性呼吸道感染（如细菌性扁桃体炎）',
    slug: 'bacterial-cold',
    desc: '扁桃体肿大、表面有黄白色脓点，常伴高热、明显咽痛、颈部淋巴结肿，而咳嗽流涕反而不明显。这类情况通常需要医生评估是否用抗生素。',
    homeCare: [
      '让孩子多休息、多喝水，吃温软易吞咽的食物',
      '发热不适时可对症退热，但不能替代就医',
      '不要自行给孩子用抗生素或"消炎药"',
    ],
    seekCare: [
      '看到扁桃体脓点、高热、咽痛明显——建议尽快就医确认',
      '吞咽困难、流口水、张口受限',
      '出现皮疹、关节痛，或症状持续超过 3 天无改善',
    ],
  },
  pneumonia: {
    name: '肺炎（需重点警惕）',
    slug: 'pneumonia',
    desc: '发热伴咳嗽加重、呼吸变快变费力，是肺炎最重要的线索。小婴儿可能只表现为呼吸急促、口周发青、拒奶或精神差，不一定咳嗽。肺炎不能靠家长在家确诊，需要医生听诊和检查。',
    homeCare: [
      '保持安静、减少活动，竖抱或抬高上半身让呼吸更顺畅',
      '少量多次补水，避免呛咳',
      '记录体温、呼吸次数和精神状态，就医时告诉医生',
      '不要自行使用抗生素或强力止咳药',
    ],
    seekCare: [
      '安静状态下呼吸持续增快、鼻翼扇动、锁骨上/肋间凹陷',
      '口唇发青、喘息明显、不愿平躺',
      '高热持续不退或精神越来越差',
      '只要怀疑肺炎，请当天就医',
    ],
  },
  bronchitis: {
    name: '支气管炎',
    slug: 'bronchitis',
    desc: '以咳嗽为主，常伴痰鸣或喉咙呼噜响，可由病毒引起，也可能在感冒后加重。多数可居家护理观察，但要留意是否发展成肺炎。',
    homeCare: [
      '多喝温水，保持室内湿度 40%–60%',
      '竖抱、拍背帮助排痰（手掌空心，由下往上轻拍）',
      '避免二手烟、油烟等刺激',
      '咳嗽是排痰反射，不要盲目使用强力止咳药',
    ],
    seekCare: [
      '咳嗽越来越重、出现喘息或呼吸变快',
      '发热反复或持续超过 3 天',
      '痰变黄绿脓稠伴精神差，或出现胸痛',
      '小婴儿（尤其 3 个月内）出现咳喘',
    ],
  },
  rhinitis: {
    name: '鼻炎（含过敏性鼻炎）',
    slug: 'rhinitis',
    desc: '以鼻塞、流涕、打喷嚏、鼻痒为主，通常不发热或仅低热。若症状晨起明显、遇冷或接触尘螨花粉后加重、持续超过 2 周，更偏向过敏性鼻炎。',
    homeCare: [
      '按步骤洗鼻：高渗喷鼻泡软 → 洗鼻器冲到出水 → 吸出余水，症状好转换回等渗（详见家庭护理页）',
      '明确过敏原的，尽量减少接触（尘螨、花粉、宠物毛发等）',
      '用加湿器维持适宜湿度，注意清洁',
      '不要长期使用鼻黏膜减充血剂（如滴鼻净类）',
    ],
    seekCare: [
      '鼻塞严重影响睡眠和进食，或张口呼吸、打鼾明显',
      '流脓涕伴面部疼痛、发热，怀疑鼻窦炎',
      '症状反复超过 2–4 周，想明确是否过敏',
      '出现喘息、皮疹等其他过敏表现',
    ],
  },
  uacs: {
    name: '上气道咳嗽综合征（鼻后滴漏 / 鼻炎相关咳嗽）',
    slug: 'rhinitis',
    hash: 'uacs',
    desc: '鼻腔、鼻窦的分泌物往后流到咽喉，或鼻部炎症刺激咽部咳嗽感受器，引起以咳嗽为主的表现，旧称"鼻后滴漏综合征"。特点是：鼻塞流涕、老清嗓子或咽后有异物感，咳嗽在躺下、半夜、晨起或体位变化时明显，体温多正常，肺部听诊常没有异常。这是儿童慢性咳嗽的常见原因，却最容易被误当成"支气管炎"。',
    homeCare: [
      '按步骤洗鼻减少分泌物倒流：高渗海盐水喷鼻泡软等 1–2 分钟 → 洗鼻器冲到水从另一侧流出 → 吸出余水，症状好转换回等渗（详见家庭护理页）',
      '睡觉时可适当抬高上半身，减少平卧后分泌物积聚',
      '有明确过敏原的（尘螨、花粉、宠物毛发等）尽量减少接触，保持室内清洁',
      '不要自行长期使用止咳药或抗生素——重点是控制鼻部炎症，咳嗽是结果不是病因',
    ],
    seekCare: [
      '咳嗽持续超过 4 周，或鼻部治疗后咳嗽仍不好转',
      '流黄绿脓涕伴面部疼痛、发热，怀疑鼻窦炎',
      '长期张口呼吸、打鼾、睡眠不安，需评估腺样体肥大',
      '咳嗽以夜间/凌晨或运动后为主、痰少，需要医生排除咳嗽变异性哮喘',
      '规范鼻部护理 2–4 周无改善，建议耳鼻喉科或儿科呼吸专科评估',
    ],
  },
  herpangina: {
    name: '疱疹性咽峡炎',
    slug: 'viral-cold',
    desc: '咽峡部、软腭出现小疱疹或浅溃疡，多由肠道病毒引起，传染性较强，孩子常因咽痛拒绝进食。多数 1 周左右自愈。',
    homeCare: [
      '吃温凉、软烂、不刺激的食物，避免过烫和酸性食物',
      '鼓励少量多次喝水，防止脱水',
      '注意隔离，勤洗手，餐具玩具单独清洗消毒',
      '发热不适可对症退热，遵医嘱',
    ],
    seekCare: [
      '完全吃不进东西、尿量明显减少（脱水）',
      '高热持续不退、精神差',
      '出现手足皮疹、口腔多处溃疡（警惕手足口病）',
      '病程超过 1 周仍未好转',
    ],
  },
};

interface EvaluationResult {
  icon: string;
  headline: string;
  subhead: string;
  emergency?: { title: string; points: string[] };
  advice?: { title: string; points: string[] };  // 非紧急的保守建议，渲染为中性提示而非红色急诊卡
  primary?: Direction;
  evidence?: string[];        // 支持这个判断的线索
  alternatives?: { name: string; slug: string; why: string }[];
}

interface Scored { key: string; score: number; why: string[] }

const HEADLINE: Record<string, { icon: string; headline: string; subhead: string }> = {
  'bacterial-cold': {
    icon: '🔍', headline: '更像是细菌性感染，建议就医确认',
    subhead: '多项线索指向细菌感染的可能，但是否用抗生素必须由医生结合查体判断——单凭白点不能下结论。',
  },
  herpangina: {
    icon: '🔍', headline: '更像是疱疹性咽峡炎',
    subhead: '咽部小疱疹/溃疡是它的典型表现，注意隔离和补水。',
  },
  pneumonia: {
    icon: '⚠️', headline: '需要警惕肺炎，建议尽快就医',
    subhead: '呼吸、听诊或精神状态的异常叠加出现时，肺炎风险升高，家长不宜自行判断。',
  },
  flu: {
    icon: '⚠️', headline: '要警惕流感，别错过 48 小时窗口',
    subhead: '起病急、高热伴全身症状时，不能只当普通感冒。抗病毒治疗越早评估越好，建议尽快就医。',
  },
  bronchitis: {
    icon: '🔍', headline: '更像是支气管炎',
    subhead: '以咳嗽、有痰为主，多数可居家护理观察，但要加强观察呼吸变化。',
  },
  rhinitis: {
    icon: '🔍', headline: '更像是鼻炎（可能偏过敏性）',
    subhead: '症状集中在鼻子、不发热，持续或反复出现时更支持这个方向。',
  },
  uacs: {
    icon: '👃', headline: '更像鼻后滴漏引起的咳嗽（鼻炎相关）',
    subhead: '鼻子的问题在往后"滴"，平躺、半夜、晨起时刺激咽喉引发咳嗽。这种情况肺部听诊常常正常，最容易被误当成支气管炎——处理重点在鼻子，不在止咳。',
  },
  'viral-cold': {
    icon: '🔍', headline: '更像是病毒性感冒',
    subhead: '这是儿童最常见的感染，多数可在家护理数天好转，重点看精神和呼吸。',
  },
};

export function evaluate(s: TriageState, base: string): EvaluationResult {
  const has = (id: string) => s.symptoms.includes(id);
  const dangerHit = s.danger.filter((d) => d !== 'none');
  const highFever = s.fever === 'f2' || s.fever === 'f3';
  const noFever = s.fever === 'f0';
  // 呼吸异常：喘息、自觉呼吸快、呼吸费力（新独立题）、精神差都算严重线索
  // 注意：b2「呼吸稍快」不在此列——发热本身就会让呼吸变快，单凭稍快不该触发肺炎安全阀
  const breatheAbnormal = has('s5') || has('s6') || s.breathing === 'b3' || s.spirit === 'p3';
  // 鼻部线索：流鼻涕/鼻塞/打喷嚏鼻痒/只在躺下鼻塞，任一都算
  const hasNasal = has('s1') || has('s11') || has('s12') || has('s10');

  // ① 危险信号 —— 最高优先级，直接急诊
  // 回补：家长可能在第一题漏勾危险信号，后续题里出现同等红线时同样急诊，避免漏诊
  //   b3 呼吸费力 / f3 超高热 / p3 精神极差 / a1 小婴儿+发热（均对应第一题的急诊项）
  const emergencyCatch =
    s.breathing === 'b3' ||
    s.fever === 'f3' ||
    s.spirit === 'p3' ||
    (s.age === 'a1' && s.fever !== 'f0');
  if (dangerHit.length > 0 || emergencyCatch) {
    return {
      icon: '🚨',
      headline: '请立即就医',
      subhead: '你填写的情况中有需要紧急处理的信号，不要再在家观察。',
      emergency: {
        title: '现在就去医院（急）',
        points: [
          '立刻前往最近的医院急诊儿科；情况紧急时拨打 120。',
          '路上让孩子保持舒适体位，昏迷或呕吐时侧卧，防止误吸。',
          '带上正在吃的药、体温记录和医保卡，方便医生快速判断。',
        ],
      },
    };
  }

  // ② 证据加权：每个线索给相关方向加分，并记下理由
  const board: Record<string, Scored> = {};
  for (const k of Object.keys(DIRECTIONS)) board[k] = { key: k, score: 0, why: [] };
  const add = (k: string, n: number, why: string) => {
    if (!board[k]) return;
    board[k].score += n;
    if (n > 0) board[k].why.push(why);
  };

  // 咽部表现
  if (s.throat === 't2') {
    add('bacterial-cold', 2, '扁桃体有脓点');
    if (highFever) add('bacterial-cold', 2, '同时有高热');
    if (has('s2')) add('bacterial-cold', 1, '咽痛明显');
    if (!has('s3') && !hasNasal) add('bacterial-cold', 1, '咳嗽、流涕不突出');
    else add('viral-cold', 1, '有白点但也有咳嗽/流涕，病毒感染也可能出现白点');
  }
  if (s.throat === 't3') add('herpangina', 8, '咽部小疱疹/溃疡');
  if (s.throat === 't1') { add('viral-cold', 2, '咽部弥漫发红'); }

  // 肺部听诊
  if (s.lungSound === 'l2') { add('pneumonia', 4, '听到湿啰音（水泡音）'); }
  if (s.lungSound === 'l3') { add('bronchitis', 2, '听到哮鸣音（气道痉挛）'); add('pneumonia', 1, '有喘息'); }
  if (s.lungSound === 'l4') add('bronchitis', 2, '听到痰鸣音（呼噜声）');
  if (s.lungSound === 'l1') add('pneumonia', -2, '听诊基本正常');

  // 呼吸与精神（严重程度，两项分开判断）
  if (s.breathing === 'b3') add('pneumonia', 4, '呼吸费力');
  else if (s.breathing === 'b2') add('pneumonia', 2, '呼吸稍快');
  if (s.spirit === 'p3') add('pneumonia', 4, '精神差');
  else if (s.spirit === 'p2') { add('pneumonia', 1, '精神稍差'); add('bronchitis', 1, '精神尚可'); }
  else if (s.spirit === 'p1') { add('viral-cold', 1, '精神状态好'); add('bronchitis', 1, '精神状态好'); }

  // 发热与病程
  if (highFever) { add('flu', 2, '高热'); add('pneumonia', 2, '高热'); }
  if (s.fever === 'f1') add('viral-cold', 1, '中度发热');
  if (noFever) { add('rhinitis', 1, '不发热'); }
  if (s.duration === 'u1' || s.duration === 'u2') add('flu', 2, '起病急');
  if (s.duration === 'u4') { add('rhinitis', 2, '症状 1–4 周'); add('bronchitis', 1, '咳嗽迁延'); }
  if (s.duration === 'u5') {
    // 慢性咳嗽：鼻后滴漏/过敏性咳嗽权重上升，并提醒按慢性原因梳理
    add('uacs', 2, '咳嗽超过 4 周，符合慢性咳嗽');
    add('rhinitis', 2, '症状反复超过 4 周');
    if (s.coughSputum === 'n1') add('bronchitis', 1, '慢性干咳需医生评估气道问题');
  }

  // 症状（鼻部各项独立计分，合计与原来打包项相当，避免多选叠加导致分数虚高）
  if (has('s9')) add('flu', 4, '全身酸痛、明显乏力');
  // 流鼻涕/鼻塞/打喷嚏任一项：给鼻炎和病毒性感冒加分，但只记一次，防止三项叠满
  if (has('s1') || has('s11') || has('s12')) {
    add('rhinitis', 3, '鼻塞流涕打喷嚏');
    add('viral-cold', 2, '鼻部症状');
  }
  if (has('s12')) add('rhinitis', 1, '打喷嚏鼻痒，偏过敏性');
  if (has('s10')) { add('uacs', 3, '只在躺下/睡觉时鼻塞'); add('rhinitis', 2, '体位性鼻塞'); }
  if (has('s2')) { add('viral-cold', 1, '咽痛'); add('bacterial-cold', 1, '咽痛'); }
  if (has('s3')) { add('bronchitis', 1, '咳嗽'); add('viral-cold', 1, '咳嗽'); }
  if (has('s4')) add('bronchitis', 2, '有痰/喉咙呼噜');
  if (has('s5')) { add('bronchitis', 2, '喘息'); }
  if (has('s6')) add('pneumonia', 2, '呼吸比平时快');
  if (has('s7')) add('viral-cold', 1, '耳部症状');
  if (has('s8')) add('viral-cold', 1, '伴消化道症状');

  // 咳嗽分型：时段可多选，按实际选中的线索分别计分
  // 只有明确选了「咳嗽」才采纳这些答案——防止回上一步取消咳嗽后残留数据仍参与计分
  const coughTimes = has('s3') ? (s.coughTiming || []) : [];
  const nightCough = coughTimes.includes('c2');
  const morningCough = coughTimes.includes('c4');
  // 夜间咳本身不指向支气管炎：无鼻部线索时才轻度支持气道敏感/支气管炎
  if (nightCough && !hasNasal) add('bronchitis', 1, '夜间/睡后咳');
  // 运动/冷空气后咳既可见于气道敏感，也是咳嗽变异性哮喘的线索，需医生评估
  if (coughTimes.includes('c3')) { add('bronchitis', 1, '运动或冷空气后咳，提示气道较敏感'); }
  // 晨起带痰是鼻后滴漏的典型线索，优先给 UACS/鼻炎，不再给支气管炎
  if (morningCough) { add('uacs', 2, '晨起咳、带痰'); add('rhinitis', 1, '晨起咳'); }
  // "分不清"不作为负向证据，不扣分也不加分
  if (has('s3') && s.coughSputum === 'n2') add('bronchitis', 1, '有痰');

  // ★ 鼻后滴漏（UACS）核心判定：鼻部线索 + 夜间/晨起/体位性咳嗽 + 没有下气道异常证据
  // 这是儿童慢性咳嗽常见却最易被误判为支气管炎的一类，依据儿童慢性咳嗽指南
  const positionalCough = nightCough || morningCough || has('s10');
  // 只有"明确听到基本正常"才算听诊支持；"没听过"只是未知，不能当正常，也不写进证据
  const lungHeardNormal = s.lungSound === 'l1';
  // 排除性条件：没有湿啰音/哮鸣音/呼吸费力这些下气道异常证据
  const noLowerAirwaySign = s.lungSound !== 'l2' && s.lungSound !== 'l3' && s.breathing !== 'b3' && !has('s5');
  if (hasNasal && has('s3') && positionalCough && noLowerAirwaySign) {
    const evidenceBase = lungHeardNormal
      ? '鼻部症状 + 夜间/晨起/躺下咳嗽 + 肺部听诊无明显异常'
      : '鼻部症状 + 夜间/晨起/躺下咳嗽，且没有湿啰音、喘息等下气道异常线索';
    // UACS 是慢性咳嗽的常见原因：病程越长权重越高。急性起病多为感冒，不能一上来就判鼻后滴漏
    if (s.duration === 'u5') {
      add('uacs', 5, evidenceBase + '，且咳嗽超过 4 周，典型鼻后滴漏');
      add('bronchitis', -3, '慢性咳嗽有明确鼻部来源线索，支气管炎可能性下降');
    } else if (s.duration === 'u4') {
      add('uacs', 3, evidenceBase + '，症状已 1–4 周');
      add('bronchitis', -1, '有鼻部来源线索，支气管炎可能性下降');
    } else {
      add('uacs', 1, evidenceBase + '；但病程较短，急性鼻部咳嗽多见于普通感冒');
      add('viral-cold', 1, '急性起病的鼻塞咳嗽，更常见于普通感冒');
    }
    add('rhinitis', 1, '鼻部炎症是咳嗽的来源');
  }
  // 夜里 + 晨起都咳，符合分泌物倒流规律；但同样要病程够长才明显加权
  if (nightCough && morningCough && hasNasal) {
    if (s.duration === 'u5' || s.duration === 'u4') add('uacs', 2, '夜间和晨起都咳，符合分泌物倒流规律');
    else add('uacs', 1, '夜间和晨起都咳，符合分泌物倒流规律');
  }
  // 干咳为主 + 夜间/运动后：提示咳嗽变异性哮喘方向，需医生评估
  if (has('s3') && s.coughSputum === 'n1' && (nightCough || coughTimes.includes('c3')) && !hasNasal) {
    add('bronchitis', 1, '干咳伴夜间或运动后加重');
  }

  // 鼻部为主、不发热、无咳嗽 → 鼻炎权重再提高
  if (hasNasal && noFever && !has('s3')) add('rhinitis', 3, '症状集中在鼻子且不发热');

  // ② 特定强指征优先：疱疹、脓点组合
  // 疱疹性和脓点组合仍走加权结果，但下面保证危重（肺炎）排在轻症前面
  const ranked = Object.values(board).sort((a, b) => b.score - a.score);
  const top = ranked[0];

  // 肺炎安全阀：呼吸异常 + 特异的加重因素才置顶，避免"呼吸稍快(发热所致)+有点蔫"把普通感冒推成肺炎
  // p3 精神极差已在急诊早退拦截，这里不再重复；年龄小本身不作为置顶触发
  const pneu = board.pneumonia;
  if (breatheAbnormal && (highFever || s.lungSound === 'l2')) {
    pneu.score = Math.max(pneu.score, top.score + 1);
    if (!pneu.why.includes('呼吸异常合并其他风险因素')) pneu.why.unshift('呼吸异常合并其他风险因素');
  }

  // 同分时的优先次序：鼻后滴漏是鼻炎相关咳嗽的更具体方向，优先于笼统的鼻炎；
  // 疱疹/脓点等强指征已靠分数领先，不受影响。
  const tieRank: Record<string, number> = { uacs: 3, pneumonia: 2, 'bacterial-cold': 2 };
  const ordered = Object.values(board).sort((a, b) =>
    b.score - a.score || (tieRank[b.key] || 0) - (tieRank[a.key] || 0));
  const winner = ordered[0];

  // ③ 信息不足：没有任何有效线索
  if (winner.score < 2) {
    return {
      icon: '🤔',
      headline: '信息还不够判断',
      subhead: '根据目前填写的内容无法给出可靠方向，建议补充观察或就医。',
      advice: {
        title: '保守起见',
        points: [
          '如果孩子精神好、吃喝正常，可以先在家观察 1 天，记录体温和症状变化。',
          '只要出现呼吸费力、精神变差、高热不退中的任何一项，及时就医。',
          '小婴儿、有基础疾病的孩子，症状出现后更早咨询医生。',
        ],
      },
    };
  }

  const h = HEADLINE[winner.key] || HEADLINE['viral-cold'];
  const alts = ordered.slice(1, 3)
    .filter((x) => x.score >= 2)
    .map((x) => ({ name: DIRECTIONS[x.key].name, slug: DIRECTIONS[x.key].slug, why: `也有相关线索：${x.why.slice(0, 2).join('、')}` }));

  return {
    icon: h.icon,
    headline: h.headline,
    subhead: h.subhead,
    primary: DIRECTIONS[winner.key],
    evidence: winner.why,
    alternatives: alts,
  };
}
