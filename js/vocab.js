// Every Chinese word used in the diary, keyed by simplified characters.
// py = pinyin with tone marks, en = short meaning, note = optional tip,
// name = true for names (shown in the word card but not collectable).
window.VOCAB = {
  // Names
  "麻薯": { py: "máshǔ", en: "Mashu (the cat)", note: "麻薯 means mochi: a soft, round rice cake. Just like this cat.", name: true },
  "小月": { py: "Xiǎo Yuè", en: "Xiao Yue (Mashu's human)", note: "小 = little, 月 = moon. Adding 小 is a cute way to make a nickname.", name: true },
  "大米": { py: "Dàmǐ", en: "Dami (the dog next door)", note: "大米 really means uncooked rice, so the dog is called “Big Rice”.", name: true },

  // Page 1
  "我": { py: "wǒ", en: "I, me" },
  "猫": { py: "māo", en: "cat" },
  "名字": { py: "míngzi", en: "name" },
  "北京": { py: "Běijīng", en: "Beijing" },
  "叫": { py: "jiào", en: "to be called", note: "我叫麻薯 = My name is Mashu." },
  "学生": { py: "xuésheng", en: "student" },
  "喜欢": { py: "xǐhuan", en: "to like" },
  "睡觉": { py: "shuìjiào", en: "to sleep" },
  "是": { py: "shì", en: "to be (am, is, are)" },

  // Page 2
  "上午": { py: "shàngwǔ", en: "morning" },
  "学校": { py: "xuéxiào", en: "school" },
  "家": { py: "jiā", en: "home, family" },
  "椅子": { py: "yǐzi", en: "chair" },
  "桌子": { py: "zhuōzi", en: "table, desk" },
  "中午": { py: "zhōngwǔ", en: "noon" },
  "想": { py: "xiǎng", en: "to want, would like", note: "It also means “to think” and “to miss someone”." },
  "吃": { py: "chī", en: "to eat" },
  "米饭": { py: "mǐfàn", en: "(cooked) rice" },
  "不": { py: "bù", en: "not, no", note: "Before a 4th-tone word it changes to bú: 不是 bú shì." },

  // Page 3
  "今天": { py: "jīntiān", en: "today" },
  "下雨": { py: "xià yǔ", en: "to rain", note: "Literally “fall rain”." },
  "很": { py: "hěn", en: "very", note: "Often it just links someone to an adjective: 我很冷 simply means “I'm cold”." },
  "冷": { py: "lěng", en: "cold" },
  "喝": { py: "hē", en: "to drink" },
  "茶": { py: "chá", en: "tea" },
  "水": { py: "shuǐ", en: "water" },
  "看": { py: "kàn", en: "to look at, to read, to watch" },
  "书": { py: "shū", en: "book" },

  // Page 4
  "狗": { py: "gǒu", en: "dog" },
  "大": { py: "dà", en: "big" },
  "小": { py: "xiǎo", en: "small, little" },
  "你": { py: "nǐ", en: "you" },
  "谁": { py: "shéi", en: "who" },
  "好": { py: "hǎo", en: "good, nice" },

  // Page 5
  "老师": { py: "lǎoshī", en: "teacher" },
  "朋友": { py: "péngyou", en: "friend" },
  "和": { py: "hé", en: "and, with" },

  // Page 6
  "天气": { py: "tiānqì", en: "weather" },
  "热": { py: "rè", en: "hot" },
  "商店": { py: "shāngdiàn", en: "shop, store" },
  "买": { py: "mǎi", en: "to buy" },
  "苹果": { py: "píngguǒ", en: "apple" },
  "明天": { py: "míngtiān", en: "tomorrow" },
  "我们": { py: "wǒmen", en: "we, us" },
  "去": { py: "qù", en: "to go" },
  "医生": { py: "yīshēng", en: "doctor", note: "For a cat, the 医生 is the vet!" },

  // Page 7
  "坐": { py: "zuò", en: "to sit; to take (a taxi, plane…)", note: "坐出租车 = to take a taxi." },
  "出租车": { py: "chūzūchē", en: "taxi" },
  "医院": { py: "yīyuàn", en: "hospital", note: "An animal hospital is 宠物医院, “pet hospital”." },
  "先生": { py: "xiānsheng", en: "Mr., sir, gentleman" },
  "她": { py: "tā", en: "she, her", note: "他 (he) and 她 (she) sound exactly the same: tā." },
  "几": { py: "jǐ", en: "how many (small numbers)", note: "几岁 = how old, used for children and pets." },
  "岁": { py: "suì", en: "years old" },
  "三": { py: "sān", en: "three" },
  "谢谢": { py: "xièxie", en: "thank you" },
  "回": { py: "huí", en: "to go back, to return", note: "回家 = to go home." },

  // Page 8
  "打电话": { py: "dǎ diànhuà", en: "to make a phone call" },
  "妈妈": { py: "māma", en: "mum" },
  "喂": { py: "wéi", en: "hello (on the phone)" },
  "在": { py: "zài", en: "at, in; (doing) right now", note: "我在家 = I'm at home. 你在做什么？ = What are you doing?" },
  "哪儿": { py: "nǎr", en: "where" },
  "漂亮": { py: "piàoliang", en: "pretty, beautiful" },
  "星期六": { py: "xīngqīliù", en: "Saturday", note: "星期 = week, 六 = six. Monday is 星期一 and so on. Sunday is 星期天." },
  "爸爸": { py: "bàba", en: "dad" },
  "来": { py: "lái", en: "to come" },

  // Page 9
  "下午": { py: "xiàwǔ", en: "afternoon" },
  "写": { py: "xiě", en: "to write" },
  "字": { py: "zì", en: "character, written word" },
  "做": { py: "zuò", en: "to do, to make", note: "Sounds just like 坐 (to sit)!" },
  "什么": { py: "shénme", en: "what" },
  "这": { py: "zhè", en: "this" },

  // Page 10
  "看见": { py: "kànjiàn", en: "to see" },
  "前面": { py: "qiánmian", en: "in front" },
  "后面": { py: "hòumian", en: "behind" },
  "没有": { py: "méiyǒu", en: "there isn't; not have" },
  "他": { py: "tā", en: "he, him", note: "他 (he) and 她 (she) sound exactly the same: tā." },
  "衣服": { py: "yīfu", en: "clothes" },
  "高兴": { py: "gāoxìng", en: "happy, glad" },

  // Page 11
  "东西": { py: "dōngxi", en: "thing, stuff" },
  "鱼": { py: "yú", en: "fish", note: "An HSK 2 bonus word. Mashu insisted." },
  "菜": { py: "cài", en: "dish, food; vegetable" },
  "一些": { py: "yìxiē", en: "some, a few" },
  "爱": { py: "ài", en: "to love" },
  "杯子": { py: "bēizi", en: "cup, glass" },

  // Page 12
  "现在": { py: "xiànzài", en: "now" },
  "十": { py: "shí", en: "ten" },
  "点": { py: "diǎn", en: "o'clock", note: "十点 = ten o'clock." },
  "五": { py: "wǔ", en: "five" },
  "分钟": { py: "fēnzhōng", en: "minute" },
  "吗": { py: "ma", en: "(turns a sentence into a yes/no question)", note: "你好 = hello. 你好吗？ = how are you?" },

  // Page 13
  "了": { py: "le", en: "(shows something happened or changed)", note: "他们来了！ = They're here!" },
  "飞机": { py: "fēijī", en: "airplane" },
  "的": { py: "de", en: "(shows belonging, like 's)", note: "小月的猫 = Xiao Yue's cat." },
  "饭店": { py: "fàndiàn", en: "restaurant" },

  // Page 14
  "多": { py: "duō", en: "many, a lot" },
  "人": { py: "rén", en: "person, people" },
  "认识": { py: "rènshi", en: "to know (a person), to meet", note: "认识你很高兴 = Nice to meet you." },
  "说": { py: "shuō", en: "to say, to speak" },
  "听": { py: "tīng", en: "to listen" },
};
