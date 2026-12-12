import type { FurnitureId, PetId, TrophyId } from '../core/contracts/ids';
import type { HomePetReactionContext } from '../core/contracts/content-schema';
import type { RunResult } from '../core/contracts/events';

export const HOME_PET_REACTIONS: Readonly<Partial<Record<PetId, readonly string[]>>> = Object.freeze({
  'cat-scout': Object.freeze(['信号正常，我在。', '这盏灯很暖。', '下一趟也一起去。']),
  'dog-warden': Object.freeze(['设备都检查好了！', '摸摸可以，再来一下。', '守着家也很重要。']),
  'rabbit-scavenger': Object.freeze(['嘘，我听见星图在响。', '找到一块亮晶晶。', '要不要再去看看？']),
});

const FALLBACK_REACTIONS: readonly string[] = Object.freeze(['我在这里。', '准备好再出发了。']);

export const HOME_RETURN_GREETINGS: Readonly<Partial<Record<PetId, Readonly<Record<RunResult, string>>>>> = Object.freeze({
  'cat-scout': Object.freeze({
    victory: '核心熄灭了。欢迎回家，开拓员。',
    extracted: '返航信号收到了。平安回来就好。',
    defeat: '先坐下歇会儿。下一趟，我们再一起看清它。',
  }),
  'dog-warden': Object.freeze({
    victory: '漂亮的胜仗！舱门和热饮都准备好了！',
    extracted: '撤离判断正确！带回来的东西我来清点。',
    defeat: '你回来了就好。装备交给我，先休息。',
  }),
  'rabbit-scavenger': Object.freeze({
    victory: '监守核心的回声停了……这次真的赢了。',
    extracted: '我听见返航灯亮了。快来看看带回了什么！',
    defeat: '别急着低头，我已经把下一条航线标出来了。',
  }),
});

const FALLBACK_RETURN_GREETINGS: Readonly<Record<RunResult, string>> = Object.freeze({
  victory: '欢迎回来，远征完成了。',
  extracted: '欢迎回来，平安返航最重要。',
  defeat: '欢迎回来，先休息一下。',
});

export const HOME_PET_CONTEXT_REACTIONS: Readonly<Partial<Record<PetId, Readonly<Partial<Record<HomePetReactionContext, readonly string[]>>>>>> = Object.freeze({
  'cat-scout': Object.freeze({
    sleep: Object.freeze(['再眯一会儿……你坐这边。', '我没睡，只是在听引擎。']),
    observe: Object.freeze(['你也看到那道光了吗？', '别挡住星图，坐旁边。']),
    play: Object.freeze(['轮到你追它了。', '别眨眼，它又绕回来了。']),
    listen: Object.freeze(['小声点，这段信号快接上了。', '你听，远处有人回了两下。']),
    social: Object.freeze(['我们正聊到返航那一段。', '一起坐吧，位置还够。']),
  }),
  'dog-warden': Object.freeze({
    sleep: Object.freeze(['巡检暂停，摸摸批准。', '再守五分钟……然后休息。']),
    observe: Object.freeze(['这处记录很重要，你也看看。', '目标确认，我们一起记住。']),
    play: Object.freeze(['接力！这圈交给你！', '轨迹稳定，再跑一轮！']),
    listen: Object.freeze(['频道安全，可以靠近。', '等一下，我把杂音滤掉。']),
    social: Object.freeze(['我们在交换今天的巡检记录。', '来得正好，一起复盘。']),
  }),
  'rabbit-scavenger': Object.freeze({
    sleep: Object.freeze(['嘘……亮晶晶也要睡觉。', '被你发现我在偷懒了。']),
    observe: Object.freeze(['快看，那颗星刚才动了。', '这里藏着一条新路线。']),
    play: Object.freeze(['一起追！别让它跑掉。', '下一圈我一定先抓到。']),
    listen: Object.freeze(['靠近点，信号在说悄悄话。', '它又响了，这次是三下。']),
    social: Object.freeze(['我正讲今天找到的亮片。', '挤一挤，你也来听。']),
  }),
});

export function findHomePetReaction(petId: PetId, reactionCount: number, context: HomePetReactionContext = 'idle'): string {
  const contextual = context === 'idle' ? undefined : HOME_PET_CONTEXT_REACTIONS[petId]?.[context];
  const choices = contextual ?? HOME_PET_REACTIONS[petId] ?? FALLBACK_REACTIONS;
  const index = Math.max(0, Math.floor(reactionCount) - 1) % choices.length;
  return choices[index];
}

export function findHomeReturnGreeting(petId: PetId, outcome: RunResult): string {
  return HOME_RETURN_GREETINGS[petId]?.[outcome] ?? FALLBACK_RETURN_GREETINGS[outcome];
}

export const HOME_FURNITURE_REACTIONS: Readonly<Partial<Record<FurnitureId, Readonly<Partial<Record<PetId, string>>>>>> = Object.freeze({
  'memorial-lamp': Object.freeze({
    'cat-scout': '灯里收着我们平安返航的那一刻。',
    'dog-warden': '返航记录稳定，家的坐标还亮着。',
    'rabbit-scavenger': '每次回来，灯里就多一小点星光。',
  }),
  'crew-bench': Object.freeze({
    'cat-scout': '暖气正好，先眯一会儿。',
    'dog-warden': '守备间歇，休息一下。',
    'rabbit-scavenger': '只睡一小会儿，真的。',
  }),
  'star-map-table': Object.freeze({
    'cat-scout': '这条航线还没有标完。',
    'dog-warden': '下一站的撤离点确认了。',
    'rabbit-scavenger': '星图下面好像藏着亮片。',
  }),
  'relay-console': Object.freeze({
    'cat-scout': '远方还有一段微弱信号。',
    'dog-warden': '通讯链路稳定。',
    'rabbit-scavenger': '有人在敲同一个频率。',
  }),
  'salvage-cabinet': Object.freeze({
    'cat-scout': '每一格都该有自己的标签。',
    'dog-warden': '回收件数量核对完毕。',
    'rabbit-scavenger': '这一格可以放新的宝贝。',
  }),
  'reactor-vase': Object.freeze({
    'cat-scout': '碎晶的光比恒星安静。',
    'dog-warden': '封装温度正常。',
    'rabbit-scavenger': '里面像有一小团日出。',
  }),
  'archive-frame': Object.freeze({
    'cat-scout': '这张胶片，把那次返航的光留住了。',
    'dog-warden': '档案编号和返航记录一致。',
    'rabbit-scavenger': '站远一点看，星点好像还在移动。',
  }),
  'signal-lantern': Object.freeze({
    'cat-scout': '信号灯很稳，今晚不用守频率了。',
    'dog-warden': '提灯脉冲正常，回家坐标清晰。',
    'rabbit-scavenger': '它一闪，我就知道大家都回来了。',
  }),
  'orbit-yarn': Object.freeze({
    'cat-scout': '抓到你了——等等，它又绕回来了。',
    'dog-warden': '巡航轨迹确认！再来一圈！',
    'rabbit-scavenger': '它会沿着看不见的星轨跑。',
  }),
});

export function findHomeFurnitureReaction(petId: PetId, furnitureId: FurnitureId): string | null {
  return HOME_FURNITURE_REACTIONS[furnitureId]?.[petId] ?? '这里已经有生活的痕迹了。';
}

export const HOME_TROPHY_REACTIONS: Readonly<Partial<Record<TrophyId, Readonly<Partial<Record<PetId, string>>>>>> = Object.freeze({
  'return-beacon': Object.freeze({
    'cat-scout': '这次我们在第二关平安返航了。',
    'dog-warden': '撤离航标完好，回家的路记住了。',
    'rabbit-scavenger': '及时回头，也带回了这么多故事。',
  }),
  'companion-medal': Object.freeze({
    'cat-scout': '三场都走完了，大家也都在。',
    'dog-warden': '这枚徽章，是我们一起守下来的。',
    'rabbit-scavenger': '并肩走过的路，会一直发亮。',
  }),
  'warden-core': Object.freeze({
    'cat-scout': '第三关的余烬，终于安静了。',
    'dog-warden': 'Boss 核心已封存，房间安全。',
    'rabbit-scavenger': '它现在像一颗不会烫人的小太阳。',
  }),
  'route-salvage-field': Object.freeze({
    'cat-scout': '补给带的编号还在，货箱却已经碎成星尘了。',
    'dog-warden': '划痕方向一致，那次回收路线判断正确。',
    'rabbit-scavenger': '这块牌子当时埋在好多零件下面。',
  }),
  'route-rift-storm': Object.freeze({
    'cat-scout': '隔着瓶子看，裂隙终于不会追着我们移动。',
    'dog-warden': '隔离层稳定，风暴读数已经降到安全范围。',
    'rabbit-scavenger': '里面那道光，像一条睡着的小闪电。',
  }),
  'route-quiet-crater': Object.freeze({
    'cat-scout': '陨坑那么安静，连锁定声都显得很远。',
    'dog-warden': '低威胁路线也要完整巡检，不能放松。',
    'rabbit-scavenger': '我敲过它，真的一点回声都没有。',
  }),
  'route-abandoned-greenhouse': Object.freeze({
    'cat-scout': '温室早就停摆了，这片孢光却还认得暖灯。',
    'dog-warden': '恢复样本封存完好，没有带回活性污染。',
    'rabbit-scavenger': '它展开的时候，好像在偷偷伸懒腰。',
  }),
  'route-crashed-relay': Object.freeze({
    'cat-scout': '那段旧频率断了很多次，我们还是听懂了。',
    'dog-warden': '阵列损毁严重，但关键蓝图已经完整带回。',
    'rabbit-scavenger': '贴近一点，还能听见远处有人敲两下。',
  }),
  'route-leaking-reactor': Object.freeze({
    'cat-scout': '封签上的温度提醒我，那次不能停得太久。',
    'dog-warden': '碎晶封装编号一致，反应堆回收流程完成。',
    'rabbit-scavenger': '现在不烫了，但它以前一定很凶。',
  }),
  'route-ash-dunes': Object.freeze({
    'cat-scout': '灰层会暴露脚印，远射单位也因此更容易找我们。',
    'dog-warden': '地层样本完整，合金回收坐标可以复用。',
    'rabbit-scavenger': '转一下，里面的灰就像在下很慢的雪。',
  }),
  'route-frozen-yard': Object.freeze({
    'cat-scout': '船坞的冰会藏住重装单位的脚步声。',
    'dog-warden': '永冻样本没有融化，舱内温控正常。',
    'rabbit-scavenger': '它比窗外的星星还亮一点点。',
  }),
  'route-silent-dock': Object.freeze({
    'cat-scout': '最后一艘船离开以后，泊位灯还亮了很久。',
    'dog-warden': '离港编号可追溯，那次航线记录已经归档。',
    'rabbit-scavenger': '如果把泊签放回去，会不会有船来接它？',
  }),
  'route-red-canyon': Object.freeze({
    'cat-scout': '峡谷把敌人都挤到近处，撤离线只能贴着断层走。',
    'dog-warden': '岩纹与行动记录吻合，近身压力判断有效。',
    'rabbit-scavenger': '红线弯弯的，和我们逃出来的路一模一样。',
  }),
  'route-signal-spire': Object.freeze({
    'cat-scout': '尖塔的回声很多，这一片是我们真正收到的那段。',
    'dog-warden': '支援频率已经解码，下次能更早识别。',
    'rabbit-scavenger': '把它靠近通讯台，它就会偷偷亮起来。',
  }),
});

export function findHomeTrophyReaction(petId: PetId, trophyId: TrophyId): string {
  return HOME_TROPHY_REACTIONS[trophyId]?.[petId] ?? '这件纪念品记着我们一起走过的路。';
}

export const HOME_SOCIAL_REACTIONS: Readonly<Partial<Record<PetId, Readonly<Partial<Record<PetId, string>>>>>> = Object.freeze({
  'cat-scout': Object.freeze({
    'dog-warden': '巡检完了？那就在这里歇一会儿。',
    'rabbit-scavenger': '你听见的信号，也给我听听。',
  }),
  'dog-warden': Object.freeze({
    'cat-scout': '嗯，我陪你守一会儿窗。',
    'rabbit-scavenger': '慢慢说，我记着你的新发现。',
  }),
  'rabbit-scavenger': Object.freeze({
    'cat-scout': '靠近一点，那个频率又响了。',
    'dog-warden': '今天找到的亮片，分你一块。',
  }),
});

export function findHomeSocialReaction(petId: PetId, partnerPetId: PetId): string {
  return HOME_SOCIAL_REACTIONS[petId]?.[partnerPetId] ?? '一起待一会儿吧。';
}
