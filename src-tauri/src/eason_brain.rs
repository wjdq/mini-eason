use rand::seq::SliceRandom;
use rand::Rng;
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
pub struct EncoreSong {
    pub year: u16,
    pub title: &'static str,
    pub album: &'static str,
    pub lyricist: &'static str,
    pub lang: &'static str,
    pub twin: Option<&'static str>,
    pub quote: &'static str,
    pub trivia: &'static str,
}

#[derive(Debug, Clone, Serialize)]
pub struct BanterReply {
    pub tag: Option<String>,
    pub text: String,
    pub sub: Option<String>,
}

pub const SONGS: &[EncoreSong] = &[
    EncoreSong {
        year: 1996,
        title: "时代曲",
        album: "陈奕迅",
        lyricist: "黄伟文",
        lang: "粤",
        twin: None,
        quote: "就散席了，人客心照，合照亦不想多笑",
        trivia: "陈奕迅出道首支主打歌，也是和 Wyman 跨世纪合作的起点。",
    },
    EncoreSong {
        year: 1998,
        title: "天下无双",
        album: "我的快乐时代",
        lyricist: "林振强",
        lang: "粤",
        twin: None,
        quote: "若问世界谁无双，会令昨天明天也闪亮",
        trivia: "助吹神拿下人生首座叱咤至尊唱片大奖的温暖金曲。",
    },
    EncoreSong {
        year: 2000,
        title: "K歌之王",
        album: "打得火热",
        lyricist: "林夕",
        lang: "粤",
        twin: Some("国语双生：《K歌之王 (国)》"),
        quote: "我唱得不够动人你别皱眉，我愿意和你约定至死",
        trivia: "歌词里一口气嵌进几十首港乐歌名，KTV 永远的镇场之宝。",
    },
    EncoreSong {
        year: 2001,
        title: "单车",
        album: "Shall We Dance? Shall We Talk!",
        lyricist: "黄伟文",
        lang: "粤",
        twin: None,
        quote: "难离难舍想抱紧些，茫茫人生好像荒野",
        trivia: "黄伟文写给父亲的含蓄告白，听完总想给家里打个电话。",
    },
    EncoreSong {
        year: 2001,
        title: "Shall We Talk",
        album: "Shall We Dance? Shall We Talk!",
        lyricist: "林夕",
        lang: "粤",
        twin: Some("国语双生：《Shall We Talk (国)》"),
        quote: "陪我讲，陪我讲出我们最后何以生疏",
        trivia: "林夕谈沟通与沉默的经典，放在今天依然句句扎心。",
    },
    EncoreSong {
        year: 2002,
        title: "明年今日",
        album: "The Line-Up",
        lyricist: "林夕",
        lang: "粤",
        twin: Some("国语双生：《十年》(2003)"),
        quote: "在有生的瞬间能遇到你，竟花光所有运气",
        trivia: "一曲两词，《明年今日》绝望释怀，《十年》温柔叹息。",
    },
    EncoreSong {
        year: 2002,
        title: "人来人往",
        album: "The Line-Up",
        lyricist: "林夕",
        lang: "粤",
        twin: None,
        quote: "闭起双眼你最挂念谁，眼睛张开身边竟是谁",
        trivia: "港乐情歌心理解剖学教科书，每次听都能品出新刀子。",
    },
    EncoreSong {
        year: 2003,
        title: "十年",
        album: "黑白灰",
        lyricist: "林夕",
        lang: "国",
        twin: Some("粤语双生：《明年今日》(2002)"),
        quote: "十年之前，我不认识你，你不属于我",
        trivia: "几乎刻进一代华语听众 DNA 里的青春背景音。",
    },
    EncoreSong {
        year: 2003,
        title: "岁月如歌",
        album: "Live For Today",
        lyricist: "刘卓辉",
        lang: "粤",
        twin: Some("国语双生：《兄妹》(2003)"),
        quote: "天气不似预期，但要走总要飞",
        trivia: "《冲上云霄》主题曲，前奏一响瞬间感觉自己身在香港机场。",
    },
    EncoreSong {
        year: 2003,
        title: "兄妹",
        album: "黑白灰",
        lyricist: "林夕",
        lang: "国",
        twin: Some("粤语双生：《岁月如歌》(2003)"),
        quote: "对我好对我好，好到无路可退",
        trivia: "同一段旋律，粤语是壮阔启程，国语是拉扯克制，反差绝了。",
    },
    EncoreSong {
        year: 2005,
        title: "浮夸",
        album: "U87",
        lyricist: "黄伟文",
        lang: "粤",
        twin: None,
        quote: "你当我是浮夸吧，夸张只因我很怕",
        trivia: "KTV 破音重灾区！神专《U87》的封神之作，现场永远炸裂。",
    },
    EncoreSong {
        year: 2005,
        title: "葡萄成熟时",
        album: "U87",
        lyricist: "黄伟文",
        lang: "粤",
        twin: None,
        quote: "日后尽量别教今天的泪白流，留低击伤你的石头",
        trivia: "送给每一个正在等待结果、默默积累的晚熟选手。",
    },
    EncoreSong {
        year: 2005,
        title: "夕阳无限好",
        album: "U87",
        lyricist: "林夕",
        lang: "粤",
        twin: None,
        quote: "好风景多的是，夕阳平常事，然而每天眼见的永远不相似",
        trivia: "2005 年横扫香港乐坛各大奖项，把无常写得大气又温柔。",
    },
    EncoreSong {
        year: 2006,
        title: "富士山下",
        album: "What's Going On...?",
        lyricist: "林夕",
        lang: "粤",
        twin: Some("国语双生：《爱情转移》(2007)"),
        quote: "谁都只得那双手，靠拥抱亦难任你拥有",
        trivia: "著名的“富士山理论”：你喜欢一座山，不能搬走它，只能走过去。",
    },
    EncoreSong {
        year: 2006,
        title: "最佳损友",
        album: "Life Continues...",
        lyricist: "黄伟文",
        lang: "粤",
        twin: None,
        quote: "朋友，我当你一秒朋友；朋友，我当你一世朋友",
        trivia: "写给渐行渐远老友的巅峰之作，多少人听到前奏就开始沉默。",
    },
    EncoreSong {
        year: 2006,
        title: "落花流水",
        album: "Life Continues...",
        lyricist: "黄伟文",
        lang: "粤",
        twin: None,
        quote: "流水很清楚，惜花这个责任，真的身份不过送运",
        trivia: "淡然洒脱的告别哲学：相逢一场，彼此陪过一程就足够。",
    },
    EncoreSong {
        year: 2006,
        title: "白玫瑰",
        album: "What's Going On...?",
        lyricist: "李焯雄",
        lang: "粤",
        twin: Some("国语双生：《红玫瑰》(2007)"),
        quote: "得不到的从来矜贵，身处劣势如何不攻心计",
        trivia: "化用张爱玲《红玫瑰与白玫瑰》，粤语版凄冷克制如月光。",
    },
    EncoreSong {
        year: 2007,
        title: "红玫瑰",
        album: "认了吧",
        lyricist: "李焯雄",
        lang: "国",
        twin: Some("粤语双生：《白玫瑰》(2006)"),
        quote: "得不到的永远在骚动，被偏爱的都有恃无恐",
        trivia: "金句传唱度拉满，国语版炽热浓烈如朱砂痣。",
    },
    EncoreSong {
        year: 2007,
        title: "爱情转移",
        album: "认了吧",
        lyricist: "林夕",
        lang: "国",
        twin: Some("粤语双生：《富士山下》(2006)"),
        quote: "把一个人的温暖，转移到另一个的胸膛",
        trivia: "与《富士山下》共用一曲，一首写放下执念，一首写感情流转。",
    },
    EncoreSong {
        year: 2007,
        title: "不如不见",
        album: "What's Going On...?",
        lyricist: "林夕",
        lang: "粤",
        twin: Some("国语双生：《好久不见》(2007)"),
        quote: "寻得到尘封小店，回不到相恋那天",
        trivia: "国语版想寒暄一句“好久不见”，粤语版却克制地说“不如不见”。",
    },
    EncoreSong {
        year: 2007,
        title: "好久不见",
        album: "认了吧",
        lyricist: "施立",
        lang: "国",
        twin: Some("粤语双生：《不如不见》(2007)"),
        quote: "我来到你的城市，走过你来时的路",
        trivia: "低音区质感无敌，深夜耳机循环榜常客。",
    },
    EncoreSong {
        year: 2009,
        title: "沙龙",
        album: "H3M",
        lyricist: "黄伟文",
        lang: "粤",
        twin: None,
        quote: "留住温度速度温柔和愤怒，凝住今日怎样好",
        trivia: "陈奕迅亲自作曲！把摄影快门比作对抗遗忘的魔法。",
    },
    EncoreSong {
        year: 2010,
        title: "陀飞轮",
        album: "Time Flies",
        lyricist: "黄伟文",
        lang: "粤",
        twin: None,
        quote: "你献出了十寸时和分，可有换到十寸金",
        trivia: "打工人深夜最不敢循环的一首，提醒你别只顾着赚时间忘了生活。",
    },
    EncoreSong {
        year: 2010,
        title: "一丝不挂",
        album: "Time Flies",
        lyricist: "林夕",
        lang: "粤",
        twin: None,
        quote: "分手时内疚的你一转脸，为日后不想有什么牵连",
        trivia: "“一丝不挂”原指禅意无牵挂，林夕反写被爱丝线缠绕到挣脱。",
    },
    EncoreSong {
        year: 2011,
        title: "苦瓜",
        album: "Stranger Under My Skin",
        lyricist: "黄伟文",
        lang: "粤",
        twin: None,
        quote: "真想不到当初我们也讨厌吃苦瓜，今天竟吃得出那睿智愈来愈记挂",
        trivia: "长大以后才突然听懂的回甘之作。",
    },
    EncoreSong {
        year: 2011,
        title: "孤独患者",
        album: "?",
        lyricist: "小寒",
        lang: "国",
        twin: None,
        quote: "外向的孤独患者有何不可",
        trivia: "精准狙击所有表面社牛、回家只想躺平充电的灵魂。",
    },
    EncoreSong {
        year: 2013,
        title: "任我行",
        album: "The Key",
        lyricist: "林夕",
        lang: "粤",
        twin: None,
        quote: "从何时你也学会不要离群，从何时发觉没有同行同伴",
        trivia: "合群还是自由？吹神唱得云淡风轻却直击天灵盖。",
    },
    EncoreSong {
        year: 2014,
        title: "你给我听好",
        album: "米·闪",
        lyricist: "林夕",
        lang: "国",
        twin: None,
        quote: "别说你还好，没什么不好，你就怨日子枯燥",
        trivia: "林俊杰作曲 + 林夕填词，专治各种嘴硬和精神内耗。",
    },
    EncoreSong {
        year: 2018,
        title: "我们",
        album: "电影《后来的我们》主题曲",
        lyricist: "葛大为",
        lang: "国",
        twin: None,
        quote: "我最大的遗憾，是你的遗憾与我有关",
        trivia: "克制到极致的一首歌，几乎用气声把情绪压到最深。",
    },
    EncoreSong {
        year: 2021,
        title: "孤勇者",
        album: "动画《双城之战》中文主题曲",
        lyricist: "唐恬",
        lang: "国",
        twin: None,
        quote: "爱你孤身走暗巷，爱你不跪的模样",
        trivia: "意外拿下全年龄段（尤其全国小学生）接头暗号的跨次元神曲！",
    },
    EncoreSong {
        year: 2023,
        title: "尘大师",
        album: "CHIN UP!",
        lyricist: "林海峰",
        lang: "粤",
        twin: None,
        quote: "有得吃就吃，有得睡就睡，凡事轻轻松松别太较真",
        trivia: "FEAR and DREAMS 时期超解压的一首，主打一个佛系松弛感。",
    },
];

pub fn draw_encore(recent: &mut Vec<usize>) -> EncoreSong {
    let mut rng = rand::thread_rng();
    let total = SONGS.len();
    let candidates: Vec<usize> = (0..total).filter(|idx| !recent.contains(idx)).collect();
    let chosen = if candidates.is_empty() {
        recent.clear();
        rng.gen_range(0..total)
    } else {
        *candidates.choose(&mut rng).unwrap_or(&0)
    };
    recent.push(chosen);
    if recent.len() > 10 {
        recent.remove(0);
    }
    SONGS[chosen].clone()
}

pub fn pick_banter(kind: &str, poke_count: u64) -> BanterReply {
    let mut rng = rand::thread_rng();

    let mut pick = |list: &[(&str, Option<&str>)]| -> BanterReply {
        let (text, sub) = list.choose(&mut rng).copied().unwrap_or(("食咗饭未呀？", None));
        BanterReply {
            tag: None,
            text: text.to_string(),
            sub: sub.map(|s| s.to_string()),
        }
    };

    match kind {
        "greeting" => BanterReply {
            tag: Some("🎤 迷你吹神上线".into()),
            text: "哈喽呀！我来蹲你桌角吹水啦～".into(),
            sub: Some("点我聊天 · 狂点触发《浮夸》 · 拎我起飞看发际线".into()),
        },
        "idle" => pick(&[
            ("食咗饭未呀？别光顾着盯屏幕，记得喝水！", Some("吹神日常关怀")),
            ("这个需求写得太拧巴了，我建议你们《不如不见》。", Some("打工人嘴替")),
            ("今天也是努力搬砖、攒钱抢红馆门票的一天！", Some("FEAR & DREAMS")),
            ("别太卷啦，不要把自己活成《陀飞轮》里的齿轮。", Some("《陀飞轮》 · 黄伟文")),
            ("咳咳……麦试音：喂喂，1、2、3，有人点《K歌之王》吗？", Some("桌面彩排中")),
            ("你最近有没有偷偷单曲循环《葡萄成熟时》呀？", Some("《U87》 · 2005")),
            ("嘘——外面都在卷，我们在这里做一会儿《尘大师》就好。", Some("《CHIN UP!》")),
            ("外向的《孤独患者》摸鱼中，请勿投喂垃圾需求。", Some("《孤独患者》")),
            ("天气不似预期，但要走总要飞～今天也要帅气收工！", Some("《岁月如歌》")),
            ("对了，你知道《富士山下》和《爱情转移》是双胞胎吗？", Some("点 🎰 安可盲盒解锁更多")),
        ]),
        "poke" => {
            if poke_count > 0 && poke_count % 10 == 0 {
                return BanterReply {
                    tag: Some(format!("🏆 戳了第 {} 下", poke_count)),
                    text: "哇你已经戳我这么多次了，要不直接给我发张终身演出证吧！".into(),
                    sub: Some("吹神十级粘人粉认证".into()),
                };
            }
            pick(&[
                ("哎哟别戳我肚腩！昨晚宵夜吃多了啦！", None),
                ("戳我干嘛，想听清唱还是想听我吹水？", None),
                ("喂！再戳我就要开始给你剧透下一场安可咯（其实我也不知道）", None),
                ("叮～检测到一只正在认真摸鱼的吹神粉丝。", None),
                ("你手速这么快，当年抢我演唱会门票一定抢到了吧？", Some("扎心了吗哈哈")),
                ("别催别催，新歌已经在脑子里写了 0.01% 了！", None),
                ("爱你孤身敲键盘，爱你不改 Bug 的模样～", Some("《孤勇者》桌面魔改版")),
                ("要不咱俩点个《安可盲盒》，看看今天命定哪首歌？", None),
            ])
        }
        "fukua_meltdown" => {
            let mut reply = pick(&[
                ("啊————！！你当我是浮夸吧！夸张只因我很怕！！", Some("🎤 麦爆了！红馆全场起立！")),
                ("似木头！似石头的话！得到注意吗！！", Some("⚡ 《浮夸》暴走模式触发")),
                ("世上还赞颂沉默吗！不够爆炸怎么有话题！！", Some("🔥 别再连点啦声带冒烟了")),
                ("那年十八，母校舞会，站着如喽啰——现在我在你桌面蹦迪！", Some("🎸 浮夸之魂觉醒")),
            ]);
            reply.tag = Some("🎤 《浮夸》暴走".into());
            reply
        }
        "hair_rub" => {
            let mut reply = pick(&[
                ("呼噜呼噜～卷毛被你薅得更蓬松了，舒服！", Some("头发弹力 +100%")),
                ("慢点揉慢点揉，这是我花大价钱烫的方便面造型～", Some("手感像云朵一样")),
                ("好啦，摸完头就别内耗了：日后尽量别教今天的泪白流。", Some("《葡萄成熟时》")),
                ("谢谢顺毛～谁都只得那双手，所以先抱抱辛苦的自己吧。", Some("《富士山下》")),
                ("再蹭两下我的头发都要起静电发光啦！", Some("✨ 治愈值 +10")),
            ]);
            reply.tag = Some("💛 薅卷毛成功".into());
            reply
        }
        "skydiving_drag" => {
            let mut reply = pick(&[
                ("救命啊！！风太大了！！我的发际线飞走啦！！", Some("🪂 世界名画：跳伞大脑门再现")),
                ("喂喂喂慢点甩！头皮在反光了！给点偶像包袱好不好！", Some("🪂 高空失重警告")),
                ("啊啊啊——我这是在跳伞还是在坐海盗船啊！！", Some("💨 卷毛已吹成大背头")),
            ]);
            reply.tag = Some("🪂 跳伞名场面".into());
            reply
        }
        "landing" => pick(&[
            ("咣当！呼……吓死吹神了，快把刘海拍回来，没人看见吧？", Some("假装什么都没发生")),
            ("完美落地！裁判请打分：技术分 10 分，发际线惊吓分 100 分。", None),
            ("头好晕……刚才好像看到了《落花流水》和满天星星。", None),
        ]),
        "cpu_hot" => BanterReply {
            tag: Some("🔥 电脑发烫警报".into()),
            text: "好热好热！你电脑风扇转得好大声，是在给我伴奏《浮夸》吗？".into(),
            sub: Some("检测到 CPU 负载偏高，注意散热哦".into()),
        },
        "low_battery" => BanterReply {
            tag: Some("🪫 电量告急".into()),
            text: "快插电啦！！再不充电我就要《一丝不挂》黑屏关机咯！".into(),
            sub: Some("电量低于 20%，吹神先躺平省电".into()),
        },
        "late_night" => BanterReply {
            tag: Some("❄️ 深夜陪伴模式".into()),
            text: "这么晚还不睡呀？我帮你把《富士山下》的小雪放出来了，早点休息哦。".into(),
            sub: Some("《人来人往》也别熬坏身体".into()),
        },
        "friday_offwork" => BanterReply {
            tag: Some("🎉 周五快乐".into()),
            text: "周五下午啦！准备收工放飞，今晚去 KTV 吼一首《打得火热》吗？".into(),
            sub: Some("下班倒计时启动".into()),
        },
        "pomodoro_start" => BanterReply {
            tag: Some("🍅 番茄钟启动".into()),
            text: "25 分钟专注开始！我安静蹲角落陪你，别偷偷切出去刷手机哦。".into(),
            sub: Some("到点我会蹦起来提醒你喝水".into()),
        },
        "pomodoro_stop" => BanterReply {
            tag: Some("🍅 番茄钟已取消".into()),
            text: "好嘞，先歇着！劳逸结合才是《尘大师》的奥义。".into(),
            sub: None,
        },
        "pomodoro_done" => BanterReply {
            tag: Some("🔔 25 分钟到啦！".into()),
            text: "停停停！起来伸个懒腰喝口水，不要一直当《陀飞轮》里的齿轮啦！".into(),
            sub: Some("休息 5 分钟再战，你超棒的".into()),
        },
        "style_pixel" => BanterReply {
            tag: Some("🕹️ 复古像素画风".into()),
            text: "变身 8-bit 像素吹神！有没有红白机时代的感觉？".into(),
            sub: Some("随时可一键切回 Q 版卡通".into()),
        },
        "style_cartoon" => BanterReply {
            tag: Some("🎨 Q 版卡通画风".into()),
            text: "切回 Q 版手绘风啦～看我这顺滑又弹润的卷毛！".into(),
            sub: Some("随时可一键切回复古像素".into()),
        },
        "skin_space" => BanterReply {
            tag: Some("🧑‍🚀 FNDS《2001太空漫游》".into()),
            text: "太空舱门打开！白色重工宇航服着陆你的桌面，准备一起漫游吗？".into(),
            sub: Some("FEAR and DREAMS 经典开场造型".into()),
        },
        "skin_fukua" => BanterReply {
            tag: Some("🎤 DUO《浮夸》红馆怒吼".into()),
            text: "阴阳头 + 黑白鸳鸯装上线！你当我是浮夸吧，夸张只因我很怕！！".into(),
            sub: Some("2010《DUO》红馆封神现场".into()),
        },
        "skin_wedding" => BanterReply {
            tag: Some("👰 Moving On《白玫瑰》婚纱".into()),
            text: "黄伟文帮我设计的白色蕾丝头纱来咯～今天有没有被惊艳到？".into(),
            sub: Some("2007《Moving On Stage》开场名场面".into()),
        },
        "skin_skydiving" => BanterReply {
            tag: Some("🪂 跳伞发际线名场面".into()),
            text: "哈哈哈哈你居然主动让我切这个造型？！大脑门都在反光了啦！".into(),
            sub: Some("全球吹神粉一眼秒懂的世界名画".into()),
        },
        _ => pick(&[("哈喽呀，我在桌角随时待命！", None)]),
    }
}

#[derive(Debug, Clone, Copy)]
pub struct LyricDrop {
    pub lyric: &'static str,
    pub song: &'static str,
    pub lyricist: &'static str,
    pub year: u16,
}

pub const LYRIC_DROPS: &[LyricDrop] = &[
    LyricDrop { lyric: "谁都只得那双手，靠拥抱亦难任你拥有。", song: "富士山下", lyricist: "林夕", year: 2006 },
    LyricDrop { lyric: "要拥有必先懂失去怎接受。", song: "富士山下", lyricist: "林夕", year: 2006 },
    LyricDrop { lyric: "在有生的瞬间能遇到你，竟花光所有运气。", song: "明年今日", lyricist: "林夕", year: 2002 },
    LyricDrop { lyric: "闭起双眼你最挂念谁，眼睛张开身边竟是谁。", song: "人来人往", lyricist: "林夕", year: 2002 },
    LyricDrop { lyric: "十年之后，我们是朋友，还可以问候。", song: "十年", lyricist: "林夕", year: 2003 },
    LyricDrop { lyric: "你当我是浮夸吧，夸张只因我很怕。", song: "浮夸", lyricist: "黄伟文", year: 2005 },
    LyricDrop { lyric: "若无其事，原来是最狠的报复。", song: "浮夸", lyricist: "黄伟文", year: 2005 },
    LyricDrop { lyric: "日后尽量别教今天的泪白流，留低击伤你的石头。", song: "葡萄成熟时", lyricist: "黄伟文", year: 2005 },
    LyricDrop { lyric: "好风景多的是，夕阳平常事，然而每天眼见的永远不相似。", song: "夕阳无限好", lyricist: "林夕", year: 2005 },
    LyricDrop { lyric: "朋友，我当你一秒朋友；朋友，我当你一世朋友。", song: "最佳损友", lyricist: "黄伟文", year: 2006 },
    LyricDrop { lyric: "总好于那日我没有，没有遇过某某。", song: "最佳损友", lyricist: "黄伟文", year: 2006 },
    LyricDrop { lyric: "流水很清楚，惜花这个责任，真的身份不过送运。", song: "落花流水", lyricist: "黄伟文", year: 2006 },
    LyricDrop { lyric: "得不到的永远在骚动，被偏爱的都有恃无恐。", song: "红玫瑰", lyricist: "李焯雄", year: 2007 },
    LyricDrop { lyric: "得不到的从来矜贵，身处劣势如何不攻心计。", song: "白玫瑰", lyricist: "李焯雄", year: 2006 },
    LyricDrop { lyric: "把一个人的温暖，转移到另一个的胸膛。", song: "爱情转移", lyricist: "林夕", year: 2007 },
    LyricDrop { lyric: "寻得到尘封小店，回不到相恋那天。", song: "不如不见", lyricist: "林夕", year: 2007 },
    LyricDrop { lyric: "我来到你的城市，走过你来时的路。", song: "好久不见", lyricist: "施立", year: 2007 },
    LyricDrop { lyric: "难离难舍想抱紧些，茫茫人生好像荒野。", song: "单车", lyricist: "黄伟文", year: 2001 },
    LyricDrop { lyric: "陪我讲，陪我讲出我们最后何以生疏。", song: "Shall We Talk", lyricist: "林夕", year: 2001 },
    LyricDrop { lyric: "天气不似预期，但要走总要飞。", song: "岁月如歌", lyricist: "刘卓辉", year: 2003 },
    LyricDrop { lyric: "我唱得不够动人你别皱眉，我愿意和你约定至死。", song: "K歌之王", lyricist: "林夕", year: 2000 },
    LyricDrop { lyric: "留住温度速度温柔和愤怒，凝住今日怎样好。", song: "沙龙", lyricist: "黄伟文", year: 2009 },
    LyricDrop { lyric: "其实人生并非虚耗，何来尘埃飞舞。", song: "沙龙", lyricist: "黄伟文", year: 2009 },
    LyricDrop { lyric: "你献出了十寸时和分，可有换到十寸金？", song: "陀飞轮", lyricist: "黄伟文", year: 2010 },
    LyricDrop { lyric: "曾付出几多心跳，来换取一堆堆的发票。", song: "陀飞轮", lyricist: "黄伟文", year: 2010 },
    LyricDrop { lyric: "分手时内疚的你一转脸，为日后不想有什么牵连。", song: "一丝不挂", lyricist: "林夕", year: 2010 },
    LyricDrop { lyric: "真想不到当初我们也讨厌吃苦瓜，今天竟吃得出那睿智愈来愈记挂。", song: "苦瓜", lyricist: "黄伟文", year: 2011 },
    LyricDrop { lyric: "外向的孤独患者有何不可。", song: "孤独患者", lyricist: "小寒", year: 2011 },
    LyricDrop { lyric: "从何时你也学会不要离群，从何时发觉没有同行同伴。", song: "任我行", lyricist: "林夕", year: 2013 },
    LyricDrop { lyric: "别说你还好，没什么不好，你就怨日子枯燥。", song: "你给我听好", lyricist: "林夕", year: 2014 },
    LyricDrop { lyric: "我最大的遗憾，是你的遗憾与我有关。", song: "我们", lyricist: "葛大为", year: 2018 },
    LyricDrop { lyric: "爱你孤身走暗巷，爱你不跪的模样。", song: "孤勇者", lyricist: "唐恬", year: 2021 },
    LyricDrop { lyric: "若问世界谁无双，会令昨天明天也闪亮。", song: "天下无双", lyricist: "林振强", year: 1998 },
    LyricDrop { lyric: "就散席了，人客心照，合照亦不想多笑。", song: "时代曲", lyricist: "黄伟文", year: 1996 },
    LyricDrop { lyric: "当潮流爱新鲜，当旁人爱标签，幸得伴着你我，是窝心的自然。", song: "无条件", lyricist: "袁两半", year: 2015 },
    LyricDrop { lyric: "若果你未觉荒谬，被传闻谈论的疯子挽着手。", song: "于心有愧", lyricist: "林夕", year: 2009 },
    LyricDrop { lyric: "死亡迟早都找你，切勿凭自己。", song: "黑择明", lyricist: "林夕", year: 2006 },
    LyricDrop { lyric: "只能说我输了，也许是你怕了。", song: "淘汰", lyricist: "周杰伦", year: 2007 },
    LyricDrop { lyric: "我要稳稳的幸福，能抵挡末日的残酷。", song: "稳稳的幸福", lyricist: "小柯", year: 2013 },
    LyricDrop { lyric: "陪伴是最长情的告白，陪你把沿路感想活出了答案。", song: "陪你度过漫长岁月", lyricist: "葛大为", year: 2015 },
    LyricDrop { lyric: "传说有一男一女同偕到白发之后，才怀念刻骨铭心的旧友。", song: "倾城", lyricist: "黄伟文", year: 2010 },
    LyricDrop { lyric: "在你的衣柜，躲藏在你的香气里。", song: "防不胜防", lyricist: "黄伟文", year: 2002 },
    LyricDrop { lyric: "有得吃就吃，有得睡就睡，凡事轻轻松松别太较真。", song: "尘大师", lyricist: "林海峰", year: 2023 },
    LyricDrop { lyric: "不要因为害怕失去，就拒绝拥有美好的瞬间。", song: "FEAR and DREAMS", lyricist: "吹神随感", year: 2023 },
    LyricDrop { lyric: "若你喜欢怪人，其实我很美。", song: "打回原形", lyricist: "黄伟文", year: 2001 },
];

pub fn pick_random_lyric(recent: &mut Vec<usize>) -> BanterReply {
    let mut rng = rand::thread_rng();
    let total = LYRIC_DROPS.len();
    let candidates: Vec<usize> = (0..total).filter(|idx| !recent.contains(idx)).collect();
    let chosen = if candidates.is_empty() {
        recent.clear();
        rng.gen_range(0..total)
    } else {
        *candidates.choose(&mut rng).unwrap_or(&0)
    };
    recent.push(chosen);
    if recent.len() > 16 {
        recent.remove(0);
    }
    let item = LYRIC_DROPS[chosen];
    BanterReply {
        tag: Some(format!("🎵 《{}》", item.song)),
        text: format!("“{}”", item.lyric),
        sub: Some(format!("词：{} · {}", item.lyricist, item.year)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encore_avoids_immediate_repeats() {
        let mut recent = Vec::new();
        let first = draw_encore(&mut recent);
        let second = draw_encore(&mut recent);
        assert_ne!(first.title, second.title);
        assert_eq!(recent.len(), 2);
    }

    #[test]
    fn random_lyric_avoids_immediate_repeats() {
        let mut recent = Vec::new();
        let a = pick_random_lyric(&mut recent);
        let b = pick_random_lyric(&mut recent);
        assert_ne!(a.text, b.text);
        assert!(a.tag.unwrap_or_default().contains('🎵'));
    }

    #[test]
    fn banter_covers_special_triggers() {
        let fukua = pick_banter("fukua_meltdown", 5);
        assert!(fukua.tag.is_some());
        let milestone = pick_banter("poke", 10);
        assert!(milestone.tag.unwrap_or_default().contains("10"));
    }
}

