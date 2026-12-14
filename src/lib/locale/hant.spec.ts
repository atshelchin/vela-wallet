/**
 * The Traditional-Chinese gates (docs/locales/process.md §7.5), for every Traditional locale with
 * files on disk (zh-TW, zh-HK: the registry's `script: 'Hant'`), served or not:
 *
 * 1. No Simplified-only character in any of the locale's files. A converted page (OpenCC, or a hand
 *    character swap) leaves these behind (docs/locales/style/zh-TW.md §2).
 * 2. zh-TW: no mainland-only or Hong Kong word where Taiwan has its own (網絡 for 網路, 軟件 for 軟體,
 *    信息 for 資訊, 默認 for 預設, 賬戶 for 帳戶 …: the style guide's cross-market table, §3).
 * 3. zh-TW: one word for one thing: the glossary's rejected alternatives never appear (智慧合約 beside
 *    智能合約, 核准 beside 授權, 您 beside 你 …).
 *
 * The whole file is read, comments included: a Traditional locale's file has no Simplified text in it.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REGISTRY } from './registry.ts';
import { localeFiles } from './locale-files.ts';

/**
 * Characters that exist only in Simplified Chinese: every CJK Unified Ideograph (U+4E00–U+9FFF)
 * that ICU's Hans-Hant transliterator changes and that Big5 cannot encode (Big5 holds the
 * Traditional repertoire), generated once with ICU 74 (macOS Foundation) and pinned here.
 */
const SIMPLIFIED_ONLY = new Set(
	[
		'专业丛东丝丢两严丧个临为丽举义乌乐乔习乡书买乱争亏亘亚产亩亲亵亸亿仅从仑仓仪们众会伛伞伟传伣伤伥伦伧伪伫佥侠侣侥侦侧侨侩侪侬俣俦俨俩俪俫俭债倾偬偻偾偿傥傧储傩兑兖兰关兴兹养兽冁内冈' +
			'册写军农冯冲决况冻净凉减凑凛凤凫凭凯击凿刍刘则刚创删别刬刭刹刽刿剀剂剐剑剥剧劝办务劢动励劲劳势勋勚匀匦匮区医华协单卖卢卤卧卫却厅历厉压厌厍厐厕厢厣厦厨厩厮县叁参叆叇双发变叙叠叶号叹' +
			'叽吓吕吗吣启吴呐呒呓呕呖呗员呙呛呜咏咙咛咝咤响哑哒哓哔哕哗哙哜哝哟唛唝唠唡唢唤啧啬啭啮啰啴啸喷喽喾嗫嗳嘘嘤嘱噜嚣团园囱围囵国图圆圹场坂块坚坛坜坝坞坟坠垄垅垆垒垦垩垫垭垯垱垲垴埘埙埚' +
			'埯堑堕塆墙壮声壳壶壸处备够头夹夺奁奂奋奖奥妆妇妈妩妪妫姗姹娄娅娆娇娈娱娲娴婳婴婵婶媪媭嫒嫔嫱嬷孙学孪宝实宠审宪宫宽宾寝对寻导寿将尔尘尝尧尴尽层屃屉届属屡屦屿岁岂岖岗岘岙岚岛岽岿峃峄' +
			'峡峣峤峥峦崂崃崄崭嵘嵚嵝巅巩巯币帅师帏帐帜带帧帮帱帻帼幂广庆庐庑库应庙庞废庼廪开弃弑张弥弪弯弹强归当录彟彦彻径徕忆忧忾态怂怃怄怅怆总怼怿恋恒恳恶恸恹恺恻恼恽悦悫悬悭悮悯惧惨惩惫惬惭' +
			'惮惯愠愤愦慑慭懑懒懔戆戋戏戗战戬戯户执扩扪扫扬抚抛抟抠抡抢护报担拟拢拣拥拦拧拨择挚挛挜挝挞挟挠挡挢挣挤挥挦捝捞损捡换捣掳掴掷掸掺掼揽揾揿搀搁搂搅携摄摅摆摇摈摊撄撑撵撷撸撺擞攒敌敛敩' +
			'数斋斓斩断无旧时旷旸昙昼昽显晋晓晔晕晖暂暧术杀杂权条来杨杩枞枢枣枥枧枨枪枫枭柠柽栀栅标栈栉栊栋栌栎栏树样栾桠桡桢档桤桥桦桧桨桩梦梼梾梿检棁棂椁椟椠椤椭楼榄榅榇榈榉槚槛槟槠横樯樱橥橱' +
			'橹橼檩欢欤欧歼殁殇残殒殓殚殡殴毁毂毕毙毡毵氇氢氩氲汇汉汤汹沟没沣沤沥沦沧沨沩沪泪泶泷泸泺泻泼泽泾浃浅浆浇浈浉浊测浍济浏浐浑浒浓浔浕涛涝涞涟涠涡涢涣涤润涧涨涩渊渌渍渎渐渑渔渖渗温湾湿' +
			'溁溃溅溆溇滗滚滞滟滠满滢滤滥滦滨滩滪漤潆潇潋潍潜潴澛澜濑濒灏灭灯灵灾灿炀炉炜炝点炼炽烁烂烃烛烟烦烧烨烩烫烬热焕焖焘煴爱爷牍牦牵牺犊状犷犸犹狈狝狞独狭狮狯狰狱狲猃猎猕猡猪猫猬献獭玑玙' +
			'玚玛玮环现玱玺珐珑珰珲琎琏琐琼瑶瑷璎瓒瓯电画畅畴疖疗疟疠疡疬疭疮疯疱疴痈痉痖痨痪痫瘅瘆瘗瘘瘪瘫瘾瘿癞癣癫皑皱皲盏盐监盖盗盘眍眦眬着睁睐睑瞆瞒瞩矫矶矾矿砀码砖砗砚砜砺砻砾础硁硕硖硗硙' +
			'硚硷碍碛碜碱礴礼祃祎祢祯祷祸禀禄禅秃秆积称秽秾稆税稣稳穑穷窃窍窎窑窜窝窥窦窭竖竞笃笋笔笕笺笼笾筚筛筜筝筹筼签简箓箦箧箨箩箪箫篑篓篮篯簖籁籴类籼粜粝粤粪粮糁糇紧絷纟纠纡红纣纤纥约级纨' +
			'纩纪纫纬纭纮纯纰纱纲纳纴纵纶纷纸纹纺纻纼纽纾线绀绁绂练组绅细织终绉绊绋绌绍绎经绐绑绒结绔绕绖绗绘给绚绛络绝绞统绠绡绢绣绤绥绦继绨绩绪绫绬续绮绯绰绱绲绳维绵绶绷绸绹绺绻综绽绾绿缀缁缂' +
			'缃缄缅缆缇缈缉缊缋缌缍缎缏缐缑缒缓缔缕编缗缘缙缚缛缜缝缞缟缠缡缢缣缤缥缦缧缨缩缪缫缬缭缮缯缰缱缲缳缴缵罂罗罚罢罴羁羟翘翙翚耢耧耸耻聂聋职聍联聩聪肃肠肤肾肿胀胁胆胧胨胪胫胶脉脍脏脐脑' +
			'脓脔脚脱脶脸腘腭腻腽腾膑臜舆舣舰舱舻艰艳艺节芈芗芜芦苁苇苈苋苌苍苎苏茎茏茑茔茕荆荙荚荛荜荞荟荠荡荣荤荥荦荧荨荩荪荫荬荭荮药莅莱莲莳莴莶获莸莹莺莼萚萝萤营萦萧萨葱蒇蒉蒋蒌蓝蓟蓠蓣蓥蓦' +
			'蔷蔹蔺蔼蕰蕲蕴薮藓蘖虏虑虚虬虽虾虿蚀蚁蚂蚬蛊蛎蛏蛮蛰蛱蛲蛳蛴蜕蜗蝇蝈蝉蝼蝾螀螨蟏衅衔补衬衮袄袅袆袜袭袯装裆裈裢裣裤裥褛褴襕见观觃规觅视觇览觉觊觋觌觍觎觏觐觑觞觯訚詟誉誊讠计订讣认讥' +
			'讦讧讨让讪讫讬训议讯记讱讲讳讴讵讶讷许讹论讻讼讽设访诀证诂诃评诅识诇诈诉诊诋诌词诎诏诐译诒诓诔试诖诗诘诙诚诛诜话诞诟诠诡询诣诤该详诧诨诩诪诫诬语诮误诰诱诲诳说诵诶请诸诹诺读诼诽课诿' +
			'谀谁谂调谄谅谆谇谈谊谋谌谍谎谏谐谑谒谓谔谕谖谗谘谙谚谛谜谝谞谟谠谡谢谣谤谥谦谧谨谩谪谫谬谭谮谯谰谱谲谳谴谵谶豮贝贞负贠贡财责贤败账货质贩贪贫贬购贮贯贰贱贲贳贴贵贶贷贸费贺贻贼贽贾贿' +
			'赀赁赂赃资赅赆赇赈赉赊赋赌赍赎赏赐赑赒赓赔赕赖赗赘赙赚赛赜赝赞赟赠赡赢赣赪赵趋趱趸跃跄跞践跶跷跸跹跻踌踪踬踯蹑蹒蹰蹿躏躜躯车轧轨轩轪轫转轭轮软轰轱轲轳轴轵轶轷轸轹轺轻轼载轾轿辀辁辂' +
			'较辄辅辆辇辈辉辊辋辌辍辎辏辐辑辒输辔辕辖辗辘辙辚辞辩辫边辽达迁过迈运还这进远违连迟迩迳迹选逊递逦逻遗遥邓邝邬邮邹邺邻郏郐郑郓郦郧郸酂酝酦酱酽酾酿释鉴銮錾钅钆钇针钉钊钋钌钍钎钏钐钑钒' +
			'钓钔钕钖钗钘钙钚钛钜钝钞钟钠钡钢钣钤钥钦钧钨钩钪钫钬钭钮钯钰钱钲钳钴钵钶钷钸钹钺钻钼钽钾钿铀铁铂铃铄铅铆铇铈铉铊铋铌铍铎铏铐铑铒铓铔铕铖铗铘铙铚铛铜铝铞铟铠铡铢铣铤铥铦铧铨铩铪铫铬' +
			'铭铮铯铰铱铲铳铴铵银铷铸铹铺铻铼铽链铿销锁锂锃锄锅锆锇锈锉锊锋锌锍锎锏锐锑锒锓锔锕锖锗锘错锚锛锜锝锞锟锠锡锢锣锤锥锦锧锨锩锪锫锬锭键锯锰锱锲锳锴锵锶锷锸锹锺锻锼锽锾锿镀镁镂镃镄镅镆' +
			'镇镈镉镊镋镌镍镎镏镐镑镒镓镔镕镖镗镘镙镚镛镜镝镞镟镠镡镢镣镤镥镦镧镨镩镪镫镬镭镮镯镰镱镲镳镴镵镶长门闩闪闫闬闭问闯闰闱闲闳间闵闶闷闸闹闺闻闼闽闾闿阀阁阂阃阄阅阆阇阈阉阊阋阌阍阎阏阐' +
			'阑阒阓阔阕阖阗阘阙阚阛队阳阴阵阶际陆陇陈陉陕陧陨险随隐隶隽难雏雠雳雾霁霡霭靓静靥鞑鞒鞯韦韧韨韩韪韫韬韵页顶顷顸项顺须顼顽顾顿颀颁颂颃预颅领颇颈颉颊颋颌颍颎颏颐频颒颓颔颕颖颗题颙颚颛' +
			'颜额颞颟颠颡颢颤颥颦颧风飏飐飑飒飓飔飕飖飗飘飙飚飞飨餍饣饤饥饦饧饨饩饪饫饬饭饮饯饰饱饲饳饴饵饶饷饸饹饺饻饼饽饾饿馀馁馂馃馄馅馆馇馈馉馊馋馌馍馎馏馐馑馒馓馔馕马驭驮驯驰驱驲驳驴驵驶驷' +
			'驸驹驺驻驼驽驾驿骀骁骂骃骄骅骆骇骈骉骊骋验骍骎骏骐骑骒骓骔骕骖骗骘骙骚骛骜骝骞骟骠骡骢骣骤骥骦骧髅髋髌鬓鬶魇魉鱼鱽鱾鱿鲀鲁鲂鲃鲄鲅鲆鲇鲈鲉鲊鲋鲌鲍鲎鲏鲐鲑鲒鲓鲔鲕鲖鲗鲘鲙鲚鲛鲜鲝鲞' +
			'鲟鲠鲡鲢鲣鲤鲥鲦鲧鲨鲩鲪鲫鲬鲭鲮鲯鲰鲱鲲鲳鲴鲵鲶鲷鲸鲹鲺鲻鲼鲽鲾鲿鳀鳁鳂鳃鳄鳅鳆鳇鳈鳉鳊鳋鳌鳍鳎鳏鳐鳑鳒鳓鳔鳕鳖鳗鳘鳙鳚鳛鳜鳝鳞鳟鳠鳡鳢鳣鳤鸟鸠鸡鸢鸣鸤鸥鸦鸧鸨鸩鸪鸫鸬鸭鸮鸯鸰鸱鸲' +
			'鸳鸴鸵鸶鸷鸸鸹鸺鸻鸼鸽鸾鸿鹀鹁鹂鹃鹄鹅鹆鹇鹈鹉鹊鹋鹌鹍鹎鹏鹐鹑鹒鹓鹔鹕鹖鹗鹘鹙鹚鹛鹜鹝鹞鹟鹠鹡鹢鹣鹤鹥鹦鹧鹨鹩鹪鹫鹬鹭鹮鹯鹰鹱鹲鹳鹴鹾麦麸麹黄黉黡黩黪黾鼋鼍鼗鼹齐齑齿龀龁龂龃龄龅龆' +
			'龇龈龉龊龋龌龙龚龛龟鿎鿏鿔鿭'
	].join('')
);
/**
 * Characters Big5 also holds (as rare variants or other words) that a Taiwan product text only ever
 * shows as the Simplified form of another character: 么 (麼), 网 (網), 后 (後), 着 (著), 体 (體) …
 */
const SIMPLIFIED_IN_PRACTICE = new Set([...'么网后体价优机极构种确胜适并万与据复气']);

/** Mainland (or Hong Kong) words where Taiwan writes another (style guide §3 and §6), with the Taiwan word. */
const NOT_TAIWAN: [RegExp, string][] = [
	[/網絡/, '網路'],
	[/軟件/, '軟體'],
	[/硬件/, '硬體'],
	[/信息/, '資訊 / 訊息'],
	[/默認/, '預設'],
	[/設置/, '設定'],
	[/賬/, '帳'],
	[/登錄/, '登入'],
	[/(?<![推引誘指])導[入出]/, '匯入 / 匯出'],
	[/創建/, '建立'],
	[/激活/, '啟用'],
	[/視頻/, '影片'],
	[/質量/, '品質'],
	[/調用/, '呼叫'],
	[/哈希/, '雜湊'],
	[/回執/, '收據'],
	[/源代碼|源碼/, '原始碼'],
	[/批量/, '批次 / 一批'],
	[/運行/, '執行'],
	[/當前/, '目前'],
	[/後臺|後台/, '背景 / 後端'],
	[/大白話/, '白話說明'],
	[/小白/, '新手'],
	[/套餐/, '方案'],
	[/充值/, '加值'],
	[/積分/, '點數'],
	[/私隱/, '隱私'],
	[/內地/, '中國大陸'],
	[/支持/, '支援'],
	[/屏幕/, '螢幕'],
	[/文檔/, '文件'],
	[/菜單/, '選單'],
	[/鏈接/, '連結'],
	[/黑客/, '駭客'],
	[/用戶(?!端)/, '使用者（用戶端 is fine）'],
	[/渠道/, '管道 / 來源'],
	[/字段/, '欄位'],
	[/數組/, '陣列'],
	[/字符/, '字元'],
	[/字節/, '位元組'],
	[/內存/, '記憶體'],
	[/存儲/, '儲存'],
	[/緩存/, '快取'],
	[/服務器/, '伺服器'],
	[/接口/, '介面'],
	[/程序/, '程式'],
	[/模板/, '範本'],
	[/兼容/, '相容'],
	[/獲取/, '取得'],
	[/返回/, '傳回 / 回傳'],
	[/保存/, '儲存'],
	[/搜索/, '搜尋'],
	[/在線/, '線上'],
	[/溢出/, '溢位'],
	[/下標/, '索引'],
	[/枚舉/, '列舉'],
	[/實時/, '即時'],
	[/反饋/, '回饋'],
	[/數據/, '資料'],
	[/北京時間/, '(the reader’s own zone, from the formatting module)'],
	[/中國臺灣|中國台灣|臺灣省|台灣省|臺灣地區|台灣地區/, '台灣']
];

/** zh-TW's glossary: rejected alternatives (style guide §3; the writer's working glossary). */
const REJECTED_ZH_TW: [RegExp, string][] = [
	[/您/, '你'],
	[/智慧合約|智慧帳戶/, '智能合約 / 智能帳戶'],
	[/核准|批准/, '授權'],
	[/無限(?!上)|無期限/, '無上限'],
	[/取消授權/, '撤銷授權'],
	[/簽名方|簽名人|簽名者/, '簽署者'],
	[/花費者|花費方|花費上限/, '被授權方 / 授權額度'],
	[/所有者/, '擁有者 / 持有者'],
	[/仿真/, '模擬'],
	[/未建模/, '未納入模擬'],
	[/核實|核驗/, '查核 / 核對'],
	[/用戶操作/, '使用者操作'],
	[/位址/, '地址'],
	[/類型化資料/, '結構化資料'],
	[/種子短語|註記詞|助憶詞/, '助記詞'],
	[/私人金鑰/, '私鑰'],
	[/主幣|原生幣/, '原生代幣'],
	[/閃兌/, '兌換'],
	[/實現合約/, '實作合約'],
	[/描述文件|展示文件|展示說明/, '描述檔'],
	[/代幣列表/, '代幣清單'],
	[/燃料費|礦工費|燃料價格/, '手續費 / Gas 費 / Gas 價格'],
	[/區塊瀏覽器/, '區塊鏈瀏覽器'],
	[/區塊號/, '區塊編號'],
	[/函數/, '函式'],
	[/AI ?解讀|AI ?解釋/, 'AI 說明'],
	[/追踪/, '追蹤']
];

const TRADITIONAL = Object.values(REGISTRY).filter((r) => r.script === 'Hant');
const FILES = localeFiles();

const lineOf = (text: string, index: number) => text.slice(0, index).split('\n').length;

for (const row of TRADITIONAL) {
	const files = FILES.filter((f) => f.key === row.key);
	if (!files.length) continue;
	describe(`${row.code}: written in Traditional Chinese, the market's own words`, () => {
		it('no Simplified-only character in any of its files', () => {
			const hits: string[] = [];
			for (const f of files) {
				const text = fs.readFileSync(f.file, 'utf8');
				[...text].forEach((c, i) => {
					if (SIMPLIFIED_ONLY.has(c) || SIMPLIFIED_IN_PRACTICE.has(c))
						hits.push(`${f.file}:${lineOf(text, [...text].slice(0, i).join('').length)}: ${c}`);
				});
			}
			expect(hits).toEqual([]);
		});
		if (row.code !== 'zh-TW') return;
		const scan = (rules: [RegExp, string][]) => {
			const hits: string[] = [];
			for (const f of files) {
				const text = fs.readFileSync(f.file, 'utf8');
				for (const [re, use] of rules) {
					const g = new RegExp(re.source, 'g');
					for (const m of text.matchAll(g))
						hits.push(`${f.file}:${lineOf(text, m.index)}: ${m[0]} (Taiwan: ${use})`);
				}
			}
			return hits;
		};
		it('no mainland-only or Hong Kong word where Taiwan has its own', () => {
			expect(scan(NOT_TAIWAN)).toEqual([]);
		});
		it('one word for one thing: no rejected alternative from the glossary', () => {
			expect(scan(REJECTED_ZH_TW)).toEqual([]);
		});
	});
}

describe('the Traditional gates themselves', () => {
	it('catch a converted string and pass a native one', () => {
		const sc = (s: string) =>
			[...s].filter((c) => SIMPLIFIED_ONLY.has(c) || SIMPLIFIED_IN_PRACTICE.has(c));
		expect(sc('这个网络软件')).toEqual(['这', '个', '网', '络', '软']);
		expect(sc('依目前鏈上狀態模擬，這筆交易會失敗。台灣、公里、裡面')).toEqual([]);
		expect(NOT_TAIWAN.some(([re]) => re.test('支援 80 多個網絡'))).toBe(true);
		expect(NOT_TAIWAN.some(([re]) => re.test('確保你在錢包和網站中使用相同的網路。'))).toBe(false);
		expect(
			REJECTED_ZH_TW.some(([re]) => re.test('你授權 Permit2 動用你的 USDT，額度無上限。'))
		).toBe(false);
	});
});

/*
 * zh-HK (docs/locales/style/zh-HK.md): written Chinese with Hong Kong's own words.
 *
 * 4. zh-HK: no mainland-only word and no Taiwan-only word where Hong Kong has its own (the style
 *    guide's cross-market table, §3 and §6: 網路 for 網絡, 軟體 for 軟件, 隱私 for 私隱, 信息 for
 *    資訊 …), and no Cantonese colloquial form in a statement (§1, §4: 嘅, 咗, 唔, 冇 …).
 * 5. zh-HK: one word for one thing: the glossary's rejected alternatives never appear.
 */

/** Mainland-only words where Hong Kong writes another (style guide §2, §3, §6), with the HK word. */
const NOT_HK_MAINLAND: [RegExp, string][] = [
	[/信息/, '資訊 / 訊息'],
	[/默認/, '預設'],
	[/設置/, '設定'],
	[/賬/, '帳（帳戶、轉帳）'],
	[/登錄/, '登入'],
	[/創建/, '建立'],
	[/激活/, '啟用'],
	[/視頻/, '影片'],
	[/質量/, '質素'],
	[/當前/, '目前'],
	[/後臺|後台/, '背景 / 後端'],
	[/大白話|小白/, '簡單來說 / 新手'],
	[/套餐/, '訂閱計劃'],
	[/隱私/, '私隱'],
	[/支持/, '支援'],
	[/屏幕/, '螢幕'],
	[/文檔/, '文件'],
	[/菜單/, '選單'],
	[/鏈接/, '連結'],
	[/字段/, '欄位'],
	[/數組/, '陣列'],
	[/字符/, '字元'],
	[/內存/, '記憶體'],
	[/存儲/, '儲存'],
	[/緩存/, '快取'],
	[/服務器/, '伺服器'],
	[/接口/, '介面'],
	[/模板/, '範本'],
	[/獲取/, '取得'],
	[/搜索/, '搜尋'],
	[/在線/, '網上'],
	[/枚舉/, '列舉'],
	[/反饋/, '意見'],
	[/通證|令牌/, '代幣'],
	[/合同/, '合約'],
	[/仿真/, '模擬'],
	[/回執/, '收據'],
	[/區塊號/, '區塊編號'],
	[/打包/, '納入區塊 / 上鏈'],
	[/重新運行/, '重新執行'],
	[/大陸/, '內地'],
	[/北京時間/, '(the reader’s own zone, from the formatting module)'],
	[/中國香港/, '香港']
];

/** Taiwan-only words where Hong Kong writes another (style guide §2, §3, §6), with the HK word. */
const NOT_HK_TAIWAN: [RegExp, string][] = [
	[/網路/, '網絡'],
	[/軟體/, '軟件'],
	[/硬體/, '硬件'],
	[/使用者/, '用戶'],
	[/呼叫/, '調用'],
	[/批次/, '批量 / 一批'],
	[/函式/, '函數 / 程式庫'],
	[/實作/, '實現'],
	[/原始碼/, '源代碼'],
	[/雜湊/, '哈希'],
	[/駭客/, '黑客'],
	[/行動裝置/, '流動裝置'],
	[/網際網路/, '互聯網'],
	[/線上/, '網上'],
	[/電子郵件/, '電郵'],
	[/上傳/, '上載'],
	[/簡訊/, '短訊'],
	[/品質/, '質素'],
	[/相容/, '兼容'],
	[/協定/, '協議'],
	[/十六進位/, '十六進制'],
	[/型別/, '類型'],
	[/中繼資料/, '元數據'],
	[/位元組/, '字節'],
	[/預留位置/, '佔位符'],
	[/執行個體/, '實例'],
	[/公開 ?RPC/, '公共 RPC'],
	[/[代封允][幣鎖許]清單/, '代幣列表 / 封鎖名單 / 允許名單'],
	[/描述檔(?!案)/, '描述檔案'],
	[/區塊標頭/, '區塊頭'],
	[/點數/, '積分'],
	[/加值/, '增值'],
	[/方案/, '計劃'],
	[/白話/, '簡單來說'],
	[/點選/, '按'],
	[/重新整理/, '重新載入'],
	[/提領/, '提取'],
	[/部位/, '倉位'],
	[/影格/, '幀'],
	[/封包/, '數據包'],
	[/剪貼簿/, '剪貼板'],
	[/帳號/, '帳戶'],
	[/光是/, '單是'],
	[/中國臺灣|中國台灣|臺灣省|台灣省|臺灣地區|台灣地區/, '台灣']
];

/** Cantonese colloquial forms: written Chinese in every statement (style guide §1, §4). */
const NOT_HK_WRITTEN: [RegExp, string][] = [
	[
		/[嘅咗唔睇冇佢哋嘢喺啲咁噉畀乜嚟嗰]/,
		'書面語：的 / 了 / 不 / 看 / 沒有 / 他 / 們 / 東西 / 在 / 些 / 這樣 / 給 / 什麼 / 來 / 那'
	],
	[/(?<!關|聯)係(?!數)/, '是'],
	[/邊個|點樣/, '誰 / 怎樣']
];

/** zh-HK's glossary: rejected alternatives (style guide §3; the writer's working glossary). */
const REJECTED_ZH_HK: [RegExp, string][] = [
	[/您/, '你'],
	[/智慧合約|智慧帳戶/, '智能合約 / 智能帳戶'],
	[/核准|批准/, '授權（擁有人確認 for Safe approvals）'],
	[/無限(?!上)|無期限/, '無上限'],
	[/取消授權|收回授權/, '撤銷授權'],
	[/簽名方|簽名人|簽名者|簽署者/, '簽署人'],
	[/被授權方|被委託方|花費者|花費方|花費上限|消費限額/, '獲授權方 / 獲委託方 / 授權額度'],
	[/所有者|擁有者/, '擁有人 / 持有人'],
	[/未建模/, '未納入模擬'],
	[/查核|核驗/, '核實 / 核對'],
	[/節點回報/, '節點所報'],
	[/位址/, '地址'],
	[/類型化資料|結構化資料/, '結構化訊息'],
	[/種子短語|註記詞|助憶詞/, '助記詞'],
	[/私人密碼匙|私人金鑰/, '私鑰'],
	[/主幣|原生幣/, '原生代幣'],
	[/閃兌/, '兌換'],
	[/燃料費|礦工費|燃料價格/, 'Gas 費 / 網絡費用 / Gas 價格'],
	[/(?<!鏈)區塊瀏覽器/, '區塊鏈瀏覽器'],
	[/AI ?解讀|AI ?解釋|AI ?說明/, 'AI 解說'],
	[/追踪/, '追蹤'],
	[/推論/, '推斷'],
	[/轉賬/, '轉帳'],
	[/回退/, '回滾 / 失敗'],
	[/預執行/, '模擬'],
	[/收件人|寄件人/, '接收方 / 發送方'],
	[/戶口/, '帳戶'],
	[/鉤子|打包者/, 'Hook / Bundler'],
	[/宗交易/, '筆交易'],
	[/物品/, '資產'],
	[/甚麼|[裏綫户]/, '什麼 / 裡 / 線 / 戶（style guide §5）']
];

{
	const row = REGISTRY['zh-HK'];
	const files = FILES.filter((f) => f.key === row.key);
	const scan = (rules: [RegExp, string][]) => {
		const hits: string[] = [];
		for (const f of files) {
			const text = fs.readFileSync(f.file, 'utf8');
			for (const [re, use] of rules) {
				const g = new RegExp(re.source, 'g');
				for (const m of text.matchAll(g))
					hits.push(`${f.file}:${lineOf(text, m.index)}: ${m[0]} (Hong Kong: ${use})`);
			}
		}
		return hits;
	};
	if (files.length)
		describe('zh-HK: Hong Kong’s own words, in written Chinese', () => {
			it('no mainland-only word where Hong Kong has its own', () => {
				expect(scan(NOT_HK_MAINLAND)).toEqual([]);
			});
			it('no Taiwan-only word where Hong Kong has its own', () => {
				expect(scan(NOT_HK_TAIWAN)).toEqual([]);
			});
			it('no Cantonese colloquial form', () => {
				expect(scan(NOT_HK_WRITTEN)).toEqual([]);
			});
			it('one word for one thing: no rejected alternative from the glossary', () => {
				expect(scan(REJECTED_ZH_HK)).toEqual([]);
			});
		});
}

describe('the zh-HK gates themselves', () => {
	const any = (rules: [RegExp, string][], s: string) => rules.some(([re]) => re.test(s));
	it('catch Taiwan, mainland and Cantonese wording and pass a native Hong Kong sentence', () => {
		expect(any(NOT_HK_TAIWAN, '確保你在錢包和網站中使用相同的網路。')).toBe(true);
		expect(any(NOT_HK_MAINLAND, '目前，錢包支持 80 多個網絡，請查看默認設置')).toBe(true);
		expect(any(NOT_HK_WRITTEN, '呢個合約唔會郁你嘅錢')).toBe(true);
		expect(any(NOT_HK_WRITTEN, '這個地址與合約的關係')).toBe(false);
		const native =
			'你授權 Permit2 動用你的 USDT，額度無上限；簽署後會一直有效，直至你撤銷授權。按目前鏈上狀態模擬，這筆交易會失敗。私隱政策。';
		for (const rules of [NOT_HK_MAINLAND, NOT_HK_TAIWAN, NOT_HK_WRITTEN, REJECTED_ZH_HK])
			expect(any(rules, native)).toBe(false);
	});
});
