import type { DialogueNode } from './types';

/**
 * Handcrafted, mature, non-repetitive dialogue trees for all three adult female characters
 * spanning all 3 progression levels (9 relationship stages total).
 *
 * Character voices:
 * - Claire Bennett (Neighbor, 35): Reserved at first, intelligent, dry warmth, values boundaries & honesty.
 * - Hannah Mercer (Resident, 35): Warm, emotionally expressive, welcoming, loves good stories & shared routines.
 * - Nadia Lin (Housekeeper, 30): Observant, poised, professional, appreciates thoughtfulness & quiet competence.
 */
export const DIALOGUE_NODES: readonly DialogueNode[] = [
  // =========================================================================
  // CLAIRE BENNETT — BUILDING 2 (14 ALDER LANE)
  // =========================================================================
  {
    id: 'claire-lv1-intro',
    npcId: 'neighbor',
    minLevel: 1,
    maxLevel: 1,
    timeWindow: 'any',
    topicTitle: 'Settling into Alder Lane',
    npcLine:
      'Daniel, right? From twelve across the lawn. I saw the moving van leave yesterday — how are you finding the quiet out here?',
    npcExpression: 'composed',
    npcGesture: 'subtle_wave',
    choices: [
      {
        id: 'claire-lv1-intro-calm',
        text: 'Honestly, the quiet is what sold me. Your patio garden makes the street look lived-in.',
        tone: 'respectful',
        pointsDelta: 10,
        trustDelta: 9,
        respectDelta: 9,
        npcResponse:
          'Good answer. Most people move to a cul-de-sac expecting silence and then immediately buy a leaf blower. I am Claire, by the way.',
        npcExpression: 'curious',
        npcGesture: 'thoughtful_nod',
        memoryNote: 'Appreciated your calm first impression and eye for her garden',
      },
      {
        id: 'claire-lv1-intro-curious',
        text: 'Still unpacking boxes, mostly. Have you lived at fourteen long?',
        tone: 'curious',
        pointsDelta: 7,
        trustDelta: 6,
        respectDelta: 5,
        npcResponse:
          'Five years this autumn. It is an easy street to keep your own rhythm on — everyone here respects a closed door and an open porch.',
        npcExpression: 'calm',
        npcGesture: 'open_explain',
        memoryNote: 'Chatted about how long she has lived at 14 Alder Lane',
      },
      {
        id: 'claire-lv1-intro-pushy',
        text: 'Quiet enough that I figured I should come meet the prettiest neighbor first.',
        tone: 'pushy',
        pointsDelta: -6,
        trustDelta: -8,
        respectDelta: -10,
        npcResponse:
          'Easy there, neighbor. We just learned each other’s names — let us keep things neighborly before you try lines from a movie.',
        npcExpression: 'thoughtful',
        npcGesture: 'none',
        memoryNote: 'Found your opening remark a bit too forward',
      },
    ],
  },
  {
    id: 'claire-lv1-architecture',
    npcId: 'neighbor',
    minLevel: 1,
    maxLevel: 1,
    timeWindow: 'any',
    topicTitle: 'Architecture & Work',
    npcLine:
      'I noticed you were sketching near the sidewalk earlier. Do you work from home, or are you commuting into town?',
    npcExpression: 'curious',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'claire-lv1-arch-honest',
        text: 'A mix of both — independent design work. I like having a clean desk and zero office noise.',
        tone: 'warm',
        pointsDelta: 11,
        trustDelta: 9,
        respectDelta: 7,
        npcResponse:
          'That explains the cedar trim you picked out. I consult on landscape and interior lighting myself, so I tend to notice when someone cares about proportion.',
        npcExpression: 'warm_smile',
        npcGesture: 'open_explain',
        memoryNote: 'Connected over design work and quiet mornings',
      },
      {
        id: 'claire-lv1-arch-respect',
        text: 'Mostly remote. I try not to intrude during the workday — let me know if I ever catch you busy.',
        tone: 'respectful',
        pointsDelta: 10,
        trustDelta: 10,
        respectDelta: 10,
        npcResponse:
          'I appreciate that more than you know. If I am out by the planters or on the patio, I am always off the clock.',
        npcExpression: 'calm',
        npcGesture: 'thoughtful_nod',
        memoryNote: 'Valued your respect for her workday boundaries',
      },
      {
        id: 'claire-lv1-arch-direct',
        text: 'Enough to pay the mortgage and still have afternoons free. What keeps you busy?',
        tone: 'direct',
        pointsDelta: 5,
        trustDelta: 4,
        respectDelta: 3,
        npcResponse:
          'Lighting design and stubborn rosemary bushes. One of them listens to instructions slightly better than the other.',
        npcExpression: 'composed',
        npcGesture: 'none',
      },
    ],
  },
  {
    id: 'claire-lv1-garden',
    npcId: 'neighbor',
    minLevel: 1,
    maxLevel: 2,
    timeWindow: 'any',
    topicTitle: 'The East Patio',
    npcLine:
      'The afternoon light hits this side of the street just right. I built the cedar pergola myself two summers ago so I could read outside without squinting.',
    npcExpression: 'calm',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'claire-lv1-garden-help',
        text: 'That joinery is solid. If you ever want an extra pair of hands trimming the beds, say the word.',
        tone: 'warm',
        pointsDelta: 11,
        trustDelta: 9,
        respectDelta: 8,
        npcResponse:
          'Careful — I might actually take you up on that. Lavender gets ambitious the second you stop watching it.',
        npcExpression: 'warm_smile',
        npcGesture: 'subtle_wave',
        memoryNote: 'Offered to help tend her cedar garden beds',
      },
      {
        id: 'claire-lv1-garden-calm',
        text: 'It shows. The whole house feels calm rather than staged.',
        tone: 'respectful',
        pointsDelta: 9,
        trustDelta: 8,
        respectDelta: 7,
        npcResponse:
          'Thank you, Daniel. I wanted a home that lets you exhale the second you turn the key.',
        npcExpression: 'warm_smile',
        npcGesture: 'thoughtful_nod',
      },
    ],
  },
  {
    id: 'claire-lv2-trust',
    npcId: 'neighbor',
    minLevel: 2,
    maxLevel: 2,
    timeWindow: 'any',
    topicTitle: 'Lowering the Guard',
    npcLine:
      'Can I admit something? When a new neighbor moved into twelve, I half-expected late-night parties or awkward small talk at the mailbox. You have been unexpectedly easy to have around.',
    npcExpression: 'warm_smile',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'claire-lv2-trust-sincere',
        text: 'I was hoping for the same thing. Good company feels rare when nobody is trying too hard.',
        tone: 'warm',
        pointsDelta: 12,
        trustDelta: 11,
        respectDelta: 9,
        npcResponse:
          'Exactly that. No performance, no rush. Pull up a chair on the patio sometime — I keep a good dark roast for people who actually enjoy quiet.',
        npcExpression: 'warm_smile',
        npcGesture: 'thoughtful_nod',
        memoryNote: 'Admitted she genuinely enjoys your calm presence on Alder Lane',
      },
      {
        id: 'claire-lv2-trust-curious',
        text: 'You seem like someone who guards her peace carefully. Did it take a while to build that?',
        tone: 'curious',
        pointsDelta: 11,
        trustDelta: 10,
        respectDelta: 8,
        npcResponse:
          'A long career in a noisy city will teach you quickly what matters. Out here, I only give my time to people who feel genuine.',
        npcExpression: 'calm',
        npcGesture: 'open_explain',
        memoryNote: 'Opened up about leaving city noise behind for a quieter life',
      },
      {
        id: 'claire-lv2-trust-pushy',
        text: 'Does that mean I have officially graduated from neighbor to date?',
        tone: 'pushy',
        pointsDelta: -7,
        trustDelta: -8,
        respectDelta: -9,
        npcResponse:
          'Do not rush what is working, Daniel. Trust is built in conversations like this, not by skipping ahead.',
        npcExpression: 'thoughtful',
        npcGesture: 'none',
        memoryNote: 'Reminded you not to rush past genuine trust',
      },
    ],
  },
  {
    id: 'claire-lv2-walk-chat',
    npcId: 'neighbor',
    minLevel: 2,
    maxLevel: 3,
    timeWindow: 'any',
    topicTitle: 'Past Chapters',
    npcLine:
      'Before moving here, I ran a lighting studio with two partners downtown. Great work, terrible hours. Moving to Alder Lane was the first decision I made purely for myself.',
    npcExpression: 'calm',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'claire-lv2-walk-empathy',
        text: 'Walking away from something successful because it costs your peace takes real courage.',
        tone: 'respectful',
        pointsDelta: 13,
        trustDelta: 11,
        respectDelta: 10,
        npcResponse:
          'You actually listen when someone speaks, don’t you? Most people immediately ask if I regret the revenue. I never have — not once.',
        npcExpression: 'warm_smile',
        npcGesture: 'thoughtful_nod',
        memoryNote: 'Shared why she left her downtown studio behind',
      },
      {
        id: 'claire-lv2-walk-playful',
        text: 'Well, the studio’s loss is definitely Alder Lane’s gain — best-lit house on the block.',
        tone: 'playful',
        pointsDelta: 10,
        trustDelta: 8,
        respectDelta: 6,
        npcResponse:
          'Ha — careful, complimenting my warm Kelvin fixtures is the fastest way to make me smile.',
        npcExpression: 'warm_smile',
        npcGesture: 'subtle_wave',
      },
    ],
  },
  {
    id: 'claire-lv3-close',
    npcId: 'neighbor',
    minLevel: 3,
    timeWindow: 'any',
    topicTitle: 'An Unspoken Understanding',
    npcLine:
      'I caught myself checking whether your living room lamp was on before I poured my evening tea tonight. I do not usually let someone become part of my favorite hour of the day.',
    npcExpression: 'warm_smile',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'claire-lv3-close-heart',
        text: 'It is my favorite hour too, Claire. Being close to you feels effortless in a way I did not expect.',
        tone: 'warm',
        pointsDelta: 12,
        trustDelta: 10,
        respectDelta: 10,
        npcResponse:
          'You never pushed, and you never pretended to be anyone else. Come sit with me whenever the evening slows down — my door is open to you.',
        npcExpression: 'warm_smile',
        npcGesture: 'subtle_wave',
        memoryNote: 'Shared a sincere, quiet evening confession of closeness',
      },
      {
        id: 'claire-lv3-close-steady',
        text: 'I am glad you did not close the door on me that first week. Let us take our time and enjoy this.',
        tone: 'respectful',
        pointsDelta: 11,
        trustDelta: 11,
        respectDelta: 11,
        npcResponse:
          'That steady calm of yours is half the reason I trust you so completely, Daniel. Stay a little longer tonight.',
        npcExpression: 'warm_smile',
        npcGesture: 'thoughtful_nod',
        memoryNote: 'Promised to savor the closeness you have built together',
      },
    ],
  },

  // =========================================================================
  // HANNAH MERCER — BUILDING 3 (15 ALDER LANE)
  // =========================================================================
  {
    id: 'hannah-lv1-welcome',
    npcId: 'resident',
    minLevel: 1,
    maxLevel: 1,
    timeWindow: 'any',
    topicTitle: 'A Warm Welcome to the Street',
    npcLine:
      'Oh, hi! You must be Daniel — I dropped a little welcome card in your mailbox! I am Hannah from fifteen. Come in, make yourself comfortable, or tell me how the move went!',
    npcExpression: 'warm_smile',
    npcGesture: 'subtle_wave',
    choices: [
      {
        id: 'hannah-lv1-welcome-warm',
        text: 'Thank you for the card, Hannah — it was the first thing I read on the porch. You made the street feel friendly right away.',
        tone: 'warm',
        pointsDelta: 11,
        trustDelta: 9,
        respectDelta: 7,
        npcResponse:
          'Aww, I am so glad you noticed! Moving into a quiet street can feel a little lonely the first week, so I always think a warm mug and a friendly face help.',
        npcExpression: 'warm_smile',
        npcGesture: 'open_explain',
        memoryNote: 'Loved that you appreciated her welcome postcard',
      },
      {
        id: 'hannah-lv1-welcome-curious',
        text: 'The move went smoothly! Do you share fifteen with Nadia?',
        tone: 'curious',
        pointsDelta: 8,
        trustDelta: 7,
        respectDelta: 6,
        npcResponse:
          'Yes! Nadia keeps this whole place running like clockwork and has her own quiet east suite. She seems serious at first, but she has the kindest dry humor once she warms up.',
        npcExpression: 'warm_smile',
        npcGesture: 'open_explain',
        memoryNote: 'Told you about sharing 15 Alder Lane with Nadia',
      },
      {
        id: 'hannah-lv1-welcome-cold',
        text: 'Thanks, though I mostly keep to myself.',
        tone: 'pushy',
        pointsDelta: -4,
        trustDelta: -5,
        respectDelta: -4,
        npcResponse:
          'Oh — totally fair! No pressure at all, Daniel. Just know the front deck chairs are always open if you ever feel like company.',
        npcExpression: 'thoughtful',
        npcGesture: 'none',
      },
    ],
  },
  {
    id: 'hannah-lv1-kitchen',
    npcId: 'resident',
    minLevel: 1,
    maxLevel: 1,
    timeWindow: 'any',
    topicTitle: 'Good Food & Cozy Evenings',
    npcLine:
      'I have been testing a new roasted tomato and basil soup recipe this week. Tell me honestly — are you a home-cook kind of guy, or strictly takeout and coffee?',
    npcExpression: 'curious',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'hannah-lv1-kitchen-playful',
        text: 'I can hold my own with a cast-iron skillet, though I would never turn down homemade basil soup.',
        tone: 'playful',
        pointsDelta: 11,
        trustDelta: 9,
        respectDelta: 7,
        npcResponse:
          'Now we are talking! A neighbor who knows his way around a kitchen is worth his weight in gold. You will have to trade recipes with me soon.',
        npcExpression: 'warm_smile',
        npcGesture: 'subtle_wave',
        memoryNote: 'Bonded over cooking and homemade soup recipes',
      },
      {
        id: 'hannah-lv1-kitchen-honest',
        text: 'Definitely still learning beyond good coffee and simple pasta, so I am impressed.',
        tone: 'warm',
        pointsDelta: 9,
        trustDelta: 8,
        respectDelta: 7,
        npcResponse:
          'Good coffee is half the battle anyway! Whenever you want a real dinner instead of boxes, just knock.',
        npcExpression: 'warm_smile',
        npcGesture: 'thoughtful_nod',
      },
    ],
  },
  {
    id: 'hannah-lv1-stories',
    npcId: 'resident',
    minLevel: 1,
    maxLevel: 2,
    timeWindow: 'any',
    topicTitle: 'Evenings on Alder Lane',
    npcLine:
      'My favorite thing about this house is how golden the living area looks right before sunset. After a long day of editing photography, sinking into that navy sofa feels like heaven.',
    npcExpression: 'warm_smile',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'hannah-lv1-stories-curious',
        text: 'You edit photography? What kind of work lights you up the most?',
        tone: 'curious',
        pointsDelta: 11,
        trustDelta: 10,
        respectDelta: 8,
        npcResponse:
          'Travel and botanical books, mostly — places with real sunlight and human stories. I love talking with someone who actually asks the follow-up question.',
        npcExpression: 'warm_smile',
        npcGesture: 'open_explain',
        memoryNote: 'Talked about her editorial photography work',
      },
      {
        id: 'hannah-lv1-stories-warm',
        text: 'It really is a welcoming space. You put a lot of warmth into everything around you.',
        tone: 'warm',
        pointsDelta: 10,
        trustDelta: 8,
        respectDelta: 7,
        npcResponse:
          'Thank you, Daniel — you have a really grounding energy yourself. It makes it easy to relax around you.',
        npcExpression: 'warm_smile',
        npcGesture: 'thoughtful_nod',
      },
    ],
  },
  {
    id: 'hannah-lv2-trust',
    npcId: 'resident',
    minLevel: 2,
    maxLevel: 2,
    timeWindow: 'any',
    topicTitle: 'Real Talk',
    npcLine:
      'You know, people see me smiling and assume nothing ever weighs on me. Lately I have been thinking a lot about slowing down and building a life that feels truly rooted — not just busy.',
    npcExpression: 'thoughtful',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'hannah-lv2-trust-listen',
        text: 'You do not have to stay upbeat for my sake, Hannah. If a day feels heavy, you can just be real with me.',
        tone: 'respectful',
        pointsDelta: 13,
        trustDelta: 12,
        respectDelta: 10,
        npcResponse:
          'I did not realize how much I needed to hear that until you said it. Thank you for actually seeing the person behind the hostess smile.',
        npcExpression: 'warm_smile',
        npcGesture: 'thoughtful_nod',
        memoryNote: 'Felt truly seen when you told her she never has to fake a smile',
      },
      {
        id: 'hannah-lv2-trust-warm',
        text: 'Maybe that is why we both ended up on a three-house street — room to breathe and actually know the people nearby.',
        tone: 'warm',
        pointsDelta: 11,
        trustDelta: 10,
        respectDelta: 8,
        npcResponse:
          'Yes! Exactly that. I am really glad you are the one who moved into twelve, Daniel.',
        npcExpression: 'warm_smile',
        npcGesture: 'subtle_wave',
        memoryNote: 'Reflected together on slowing down and putting down roots',
      },
      {
        id: 'hannah-lv2-trust-pushy',
        text: 'Sounds like you just need someone to sweep you off your feet.',
        tone: 'pushy',
        pointsDelta: -6,
        trustDelta: -7,
        respectDelta: -8,
        npcResponse:
          'Haha, slow down there — I was talking about grounding myself, not a fairytale rescue. Listen first, charm later, okay?',
        npcExpression: 'thoughtful',
        npcGesture: 'none',
      },
    ],
  },
  {
    id: 'hannah-lv2-cinema',
    npcId: 'resident',
    minLevel: 2,
    maxLevel: 3,
    timeWindow: 'any',
    topicTitle: 'Shared Favorites',
    npcLine:
      'I just picked up a stack of classic autumn films and fresh herbal tea. Would you ever want to trade quiet movie nights — your place or mine?',
    npcExpression: 'warm_smile',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'hannah-lv2-cinema-yes',
        text: 'Count me in. You pick the film, I will bring fresh snacks and keep my phone off.',
        tone: 'warm',
        pointsDelta: 12,
        trustDelta: 11,
        respectDelta: 9,
        npcResponse:
          'Keeping the phone off? Oh, you definitely know the way to my heart. Anytime you are in the living room, just ask to watch something together.',
        npcExpression: 'warm_smile',
        npcGesture: 'subtle_wave',
        memoryNote: 'Planned phone-free classic movie nights together',
      },
      {
        id: 'hannah-lv2-cinema-walk',
        text: 'Even better — let us pair it with a sunset walk down Alder Lane beforehand.',
        tone: 'playful',
        pointsDelta: 11,
        trustDelta: 9,
        respectDelta: 8,
        npcResponse:
          'A walk while the street lamps flicker on and a cozy film after? You have impeccable taste, Daniel.',
        npcExpression: 'warm_smile',
        npcGesture: 'thoughtful_nod',
      },
    ],
  },
  {
    id: 'hannah-lv3-close',
    npcId: 'resident',
    minLevel: 3,
    timeWindow: 'any',
    topicTitle: 'Close to Home',
    npcLine:
      'It is funny — I used to think closeness meant grand trips and dramatic moments. With you, it is laughing over a kettle, walking ten minutes down our street, and realizing I do not want the evening to end.',
    npcExpression: 'warm_smile',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'hannah-lv3-close-heart',
        text: 'You have become the warmest part of every day here, Hannah. I care about you deeply.',
        tone: 'warm',
        pointsDelta: 12,
        trustDelta: 11,
        respectDelta: 10,
        npcResponse:
          'You always say the truest thing at the right moment, Daniel. Come closer — let us spend tonight just enjoying each other’s company.',
        npcExpression: 'warm_smile',
        npcGesture: 'subtle_wave',
        memoryNote: 'Shared an open, heartfelt moment of mutual affection',
      },
      {
        id: 'hannah-lv3-close-steady',
        text: 'The everyday moments with you beat anything grand. I am not going anywhere.',
        tone: 'respectful',
        pointsDelta: 11,
        trustDelta: 11,
        respectDelta: 10,
        npcResponse:
          'Hearing you say that feels like coming home. Thank you for being so steady and kind.',
        npcExpression: 'warm_smile',
        npcGesture: 'thoughtful_nod',
        memoryNote: 'Reassured her that your bond is steady and real',
      },
    ],
  },

  // =========================================================================
  // NADIA LIN — BUILDING 3 (15 ALDER LANE HOUSEKEEPER)
  // =========================================================================
  {
    id: 'nadia-lv1-intro',
    npcId: 'housekeeper',
    minLevel: 1,
    maxLevel: 1,
    timeWindow: 'any',
    topicTitle: 'Quiet Professionalism',
    npcLine:
      'Good day. You are Daniel from number twelve, yes? I am Nadia — I manage the household and kitchen here at fifteen. If you need anything regarding the street or deliveries, feel free to ask.',
    npcExpression: 'attentive',
    npcGesture: 'thoughtful_nod',
    choices: [
      {
        id: 'nadia-lv1-intro-respect',
        text: 'Pleased to meet you, Nadia. You keep this house immaculate — I will try not to get in your way while you are working.',
        tone: 'respectful',
        pointsDelta: 11,
        trustDelta: 9,
        respectDelta: 10,
        npcResponse:
          'That is considerate of you, Daniel. Most visitors barely notice the work that keeps a home peaceful. You are welcome to stop by when I am on break.',
        npcExpression: 'calm',
        npcGesture: 'thoughtful_nod',
        memoryNote: 'Appreciated your genuine respect for her work and routine',
      },
      {
        id: 'nadia-lv1-intro-curious',
        text: 'Nice to meet you. That herb garden by the front steps smells incredible — is that your doing?',
        tone: 'curious',
        pointsDelta: 9,
        trustDelta: 8,
        respectDelta: 7,
        npcResponse:
          'Thyme, mint, and bay leaf. Fresh ingredients make simple cooking effortless. You have a sharp eye.',
        npcExpression: 'curious',
        npcGesture: 'open_explain',
        memoryNote: 'Noticed her fresh culinary herb planters outside 15 Alder',
      },
      {
        id: 'nadia-lv1-intro-pushy',
        text: 'You look far too refined to be doing housework all day.',
        tone: 'pushy',
        pointsDelta: -7,
        trustDelta: -8,
        respectDelta: -11,
        npcResponse:
          'Running a household well is a craft, not a compromise. Let us start again with a little more respect, shall we?',
        npcExpression: 'thoughtful',
        npcGesture: 'none',
        memoryNote: 'Corrected a condescending comment about her profession',
      },
    ],
  },
  {
    id: 'nadia-lv1-craft',
    npcId: 'housekeeper',
    minLevel: 1,
    maxLevel: 1,
    timeWindow: 'any',
    topicTitle: 'Order & Calm',
    npcLine:
      'People often confuse tidiness with rigidity. For me, knowing where everything belongs leaves the mind free for better things — reading, tea, quiet evenings.',
    npcExpression: 'calm',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'nadia-lv1-craft-agree',
        text: 'That makes total sense. Clutter drains attention before you even realize it.',
        tone: 'respectful',
        pointsDelta: 10,
        trustDelta: 9,
        respectDelta: 9,
        npcResponse:
          'Precisely. I noticed twelve Alder already looks thoughtfully arranged through the front window — not a stack of unpacked chaos in sight.',
        npcExpression: 'warm_smile',
        npcGesture: 'thoughtful_nod',
        memoryNote: 'Agreed on the calm clarity of an intentional home',
      },
      {
        id: 'nadia-lv1-craft-help',
        text: 'If you ever have heavy pantry boxes or planter soil to move, let me lend a hand.',
        tone: 'warm',
        pointsDelta: 11,
        trustDelta: 9,
        respectDelta: 9,
        npcResponse:
          'I am accustomed to managing alone, yet an offer made without fuss is rare. Thank you, Daniel — I will remember that.',
        npcExpression: 'calm',
        npcGesture: 'subtle_wave',
        memoryNote: 'Offered quiet practical help with household tasks',
      },
    ],
  },
  {
    id: 'nadia-lv1-tea',
    npcId: 'housekeeper',
    minLevel: 1,
    maxLevel: 2,
    timeWindow: 'any',
    topicTitle: 'Oolong & Quiet Hours',
    npcLine:
      'After the kitchen resets in the afternoon, I steep roasted oolong for fifteen minutes before evening prep begins. Hannah calls it my sacred truce with the clock.',
    npcExpression: 'calm',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'nadia-lv1-tea-curious',
        text: 'Roasted oolong sounds wonderful. What do you like to read during those fifteen minutes?',
        tone: 'curious',
        pointsDelta: 10,
        trustDelta: 9,
        respectDelta: 8,
        npcResponse:
          'Essays on architecture, culinary history, occasionally quiet detective novels. I enjoy writing that trusts the reader to notice small details.',
        npcExpression: 'warm_smile',
        npcGesture: 'open_explain',
        memoryNote: 'Learned about her afternoon oolong tea ritual and reading tastes',
      },
      {
        id: 'nadia-lv1-tea-respect',
        text: 'Everyone deserves an uninterrupted pause in the middle of the day.',
        tone: 'respectful',
        pointsDelta: 9,
        trustDelta: 8,
        respectDelta: 8,
        npcResponse:
          'Indeed. Perhaps once you are settled, I will pour a second cup.',
        npcExpression: 'calm',
        npcGesture: 'thoughtful_nod',
      },
    ],
  },
  {
    id: 'nadia-lv2-trust',
    npcId: 'housekeeper',
    minLevel: 2,
    maxLevel: 2,
    timeWindow: 'any',
    topicTitle: 'Beyond the Routine',
    npcLine:
      'I watch people carefully — it comes with the work. You treat everyone on this street with the same unhurried courtesy, whether they own the house or keep it standing. I noticed.',
    npcExpression: 'calm',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'nadia-lv2-trust-sincere',
        text: 'It is just how people should be treated, Nadia. And honestly, I genuinely look forward to our talks.',
        tone: 'warm',
        pointsDelta: 13,
        trustDelta: 12,
        respectDelta: 10,
        npcResponse:
          'You would be surprised how uncommon plain decency is. When I take off the apron in the evening, I would enjoy walking down Alder Lane with you.',
        npcExpression: 'warm_smile',
        npcGesture: 'thoughtful_nod',
        memoryNote: 'Shared that she trusts your character and consistency',
      },
      {
        id: 'nadia-lv2-trust-curious',
        text: 'You have very sharp instincts. What brought you to Alder Lane originally?',
        tone: 'curious',
        pointsDelta: 11,
        trustDelta: 11,
        respectDelta: 9,
        npcResponse:
          'I managed a boutique inn in the city until the noise wore thin. Hannah offered autonomy, a sunlit room, and peace. Now I have space to save for my own small café one day.',
        npcExpression: 'warm_smile',
        npcGesture: 'open_explain',
        memoryNote: 'Confided her dream of opening a quiet neighborhood café',
      },
      {
        id: 'nadia-lv2-trust-pushy',
        text: 'Does that mean I get special treatment in the kitchen now?',
        tone: 'pushy',
        pointsDelta: -6,
        trustDelta: -7,
        respectDelta: -9,
        npcResponse:
          'Respect is not a transaction, Daniel. Keep the courtesy genuine — it suits you far better.',
        npcExpression: 'thoughtful',
        npcGesture: 'none',
      },
    ],
  },
  {
    id: 'nadia-lv2-cafe',
    npcId: 'housekeeper',
    minLevel: 2,
    maxLevel: 3,
    timeWindow: 'any',
    topicTitle: 'Future Plans',
    npcLine:
      'I have been sketching floorplans for that small tea and pastry room I mentioned — warm walnut counters, six quiet tables, morning light. Perhaps you could critique my layout sometime.',
    npcExpression: 'curious',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'nadia-lv2-cafe-support',
        text: 'I would be honored to look over your plans, Nadia. Your eye for calm spaces will make it unforgettable.',
        tone: 'warm',
        pointsDelta: 13,
        trustDelta: 11,
        respectDelta: 10,
        npcResponse:
          'Coming from someone with your design sense, that means a great deal. Thank you for taking my plans seriously.',
        npcExpression: 'warm_smile',
        npcGesture: 'subtle_wave',
        memoryNote: 'Supported her vision for opening her own tea café',
      },
      {
        id: 'nadia-lv2-cafe-practical',
        text: 'Good lighting and acoustics make all the difference — let us sit down over tea and sketch it out.',
        tone: 'respectful',
        pointsDelta: 11,
        trustDelta: 10,
        respectDelta: 9,
        npcResponse:
          'A practical collaborator and good company. I will bring my notebook next time we sit together.',
        npcExpression: 'warm_smile',
        npcGesture: 'thoughtful_nod',
      },
    ],
  },
  {
    id: 'nadia-lv3-close',
    npcId: 'housekeeper',
    minLevel: 3,
    timeWindow: 'any',
    topicTitle: 'Guards Lowered',
    npcLine:
      'I am rarely at a loss for composure, Daniel, yet when you walk into the room I find myself setting down whatever I am holding just to hear your voice. You have earned a rare place in my quiet world.',
    npcExpression: 'warm_smile',
    npcGesture: 'open_explain',
    choices: [
      {
        id: 'nadia-lv3-close-heart',
        text: 'Everything feels steadier when I am with you, Nadia. I admire who you are, and I want to keep building this.',
        tone: 'warm',
        pointsDelta: 12,
        trustDelta: 11,
        respectDelta: 11,
        npcResponse:
          'Then let us leave the schedule behind for the evening. Stay beside me for a while — no duties, no distance, just us.',
        npcExpression: 'warm_smile',
        npcGesture: 'subtle_wave',
        memoryNote: 'Lowered her guard and shared quiet, unmistakable closeness',
      },
      {
        id: 'nadia-lv3-close-steady',
        text: 'I value your trust more than anything, Nadia. You never have to carry everything alone.',
        tone: 'respectful',
        pointsDelta: 11,
        trustDelta: 12,
        respectDelta: 11,
        npcResponse:
          'You have no idea how rare it is to hear that and truly believe it. Thank you, Daniel.',
        npcExpression: 'warm_smile',
        npcGesture: 'thoughtful_nod',
        memoryNote: 'Promised steady partnership and genuine warmth',
      },
    ],
  },
];

/**
 * Contextual, non-repetitive daily reflection fallback nodes used only after all unique
 * story nodes for the character's current level have been explored.
 */
export const DAILY_REFLECTION_NODES: Record<
  'neighbor' | 'resident' | 'housekeeper',
  DialogueNode[]
> = {
  neighbor: [
    {
      id: 'claire-daily-a',
      npcId: 'neighbor',
      minLevel: 1,
      repeatable: true,
      topicTitle: 'Checking In',
      npcLine:
        'Always good to see a familiar face, Daniel. Did you come over to catch up, or feel like taking a break together?',
      npcExpression: 'calm',
      npcGesture: 'subtle_wave',
      choices: [
        {
          id: 'claire-daily-a-1',
          text: 'Just wanted to see how your day is treating you — no rush.',
          tone: 'respectful',
          pointsDelta: 5,
          trustDelta: 5,
          respectDelta: 4,
          npcResponse:
            'Peaceful so far, and even better for the company. If you have a few minutes, pick an activity below and let us unwind.',
          npcExpression: 'warm_smile',
          npcGesture: 'thoughtful_nod',
        },
        {
          id: 'claire-daily-a-2',
          text: 'Any hidden gems around town you would recommend for a quiet weekend?',
          tone: 'curious',
          pointsDelta: 4,
          trustDelta: 4,
          respectDelta: 3,
          npcResponse:
            'There is a little botanical greenhouse twenty minutes north that serves bitter espresso under glass. Remind me and I will show you sometime.',
          npcExpression: 'curious',
          npcGesture: 'open_explain',
        },
      ],
    },
  ],
  resident: [
    {
      id: 'hannah-daily-a',
      npcId: 'resident',
      minLevel: 1,
      repeatable: true,
      topicTitle: 'Catching Up',
      npcLine:
        'Hey Daniel! Perfect timing — I was just thinking it would be nice to take a break. What is on your mind today?',
      npcExpression: 'warm_smile',
      npcGesture: 'subtle_wave',
      choices: [
        {
          id: 'hannah-daily-a-1',
          text: 'Thought I would swing by and see what you are up to. Want to hang out for a bit?',
          tone: 'warm',
          pointsDelta: 5,
          trustDelta: 5,
          respectDelta: 4,
          npcResponse:
            'Always! Look at the activities we can do together, or just stay and chat for a minute.',
          npcExpression: 'warm_smile',
          npcGesture: 'open_explain',
        },
        {
          id: 'hannah-daily-a-2',
          text: 'Just admiring how lively you keep fifteen Alder. Everything going smoothly today?',
          tone: 'respectful',
          pointsDelta: 4,
          trustDelta: 4,
          respectDelta: 4,
          npcResponse:
            'So smooth — Nadia keeps us organized and the sunlight has been gorgeous all afternoon.',
          npcExpression: 'warm_smile',
          npcGesture: 'thoughtful_nod',
        },
      ],
    },
  ],
  housekeeper: [
    {
      id: 'nadia-daily-a',
      npcId: 'housekeeper',
      minLevel: 1,
      repeatable: true,
      topicTitle: 'A Quiet Moment',
      npcLine:
        'Hello again, Daniel. I have a few minutes between tasks — how is your day unfolding?',
      npcExpression: 'attentive',
      npcGesture: 'thoughtful_nod',
      choices: [
        {
          id: 'nadia-daily-a-1',
          text: 'Steady and calm. Thought I would check in and see if you want company or a hand.',
          tone: 'respectful',
          pointsDelta: 5,
          trustDelta: 5,
          respectDelta: 5,
          npcResponse:
            'Thoughtful as always. If you would like to share a task, tea, or a walk, I would welcome it.',
          npcExpression: 'warm_smile',
          npcGesture: 'open_explain',
        },
        {
          id: 'nadia-daily-a-2',
          text: 'Just taking a walk around the street and enjoying the quiet.',
          tone: 'warm',
          pointsDelta: 4,
          trustDelta: 4,
          respectDelta: 3,
          npcResponse:
            'It is a rare street for thinking clearly. Enjoy the afternoon, Daniel.',
          npcExpression: 'calm',
          npcGesture: 'thoughtful_nod',
        },
      ],
    },
  ],
};
