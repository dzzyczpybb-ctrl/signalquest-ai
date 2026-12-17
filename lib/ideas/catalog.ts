import type { Channel } from "@/lib/engine";

/**
 * Marketing ideas for neighborhood service businesses, gathered from public
 * guides (checked December 14, 2026). Each idea maps to one of the engine's
 * three kinds of marketing, so the same calculator, learning and database
 * rules apply.
 *
 * Starter numbers are a first draft for "Plan it for me", never a promise.
 * Every one says where it came from: an outside guide (see SOURCES) or our own
 * assumption. The owner can change any of them before planning.
 */

export type SourceId =
  | "serviceworks"
  | "contractormag"
  | "cubecreative"
  | "adwave"
  | "nextdoor"
  | "usc1725"
  | "fdictcpa"
  | "ftcendorse"
  | "ftcreviews";

export const SOURCES: Record<SourceId, { name: string; url: string }> = {
  serviceworks: {
    name: "ServiceWorks Academy, bin-cleaning marketing guide (updated 2025)",
    url: "https://blog.service.works/business-topics/6-clever-ways-to-market-your-bin-cleaning-business/",
  },
  contractormag: {
    name: "Contractor Magazine, 28 low-cost ways to get customers (2008)",
    url: "https://www.contractormag.com/home/article/20874109/28-low-cost-ways-to-get-customers",
  },
  cubecreative: {
    name: "Cube Creative, marketing a new home service business (2026)",
    url: "https://cubecreative.design/blog/small-business-marketing/marketing-new-home-service-business",
  },
  adwave: {
    name: "Adwave, local advertising cost guide (2026, sells ads)",
    url: "https://adwave.com/resources/local-advertising-cost-guide-2026",
  },
  nextdoor: {
    name: "Nextdoor Business, low-cost ways to promote a local business",
    url: "https://business.nextdoor.com/en-us/blog/12-ways-to-promote-your-local-business",
  },
  usc1725: {
    name: "18 U.S.C. § 1725, postage unpaid on deposited mail matter",
    url: "https://www.law.cornell.edu/uscode/text/18/1725",
  },
  fdictcpa: {
    name: "FDIC exam manual, Telephone Consumer Protection Act",
    url: "https://www.fdic.gov/consumer-compliance-examination-manual/viii-5-telephone-consumer-protection-act",
  },
  ftcendorse: {
    name: "FTC, Endorsement Guides: what people are asking",
    url: "https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking",
  },
  ftcreviews: {
    name: "FTC, Consumer Reviews and Testimonials Rule: questions and answers",
    url: "https://www.ftc.gov/business-guidance/resources/consumer-reviews-testimonials-rule-questions-answers",
  },
};

export type IdeaGroup = "neighborhood" | "customers" | "online";

export const GROUP_LABEL: Record<IdeaGroup, string> = {
  neighborhood: "Around the neighborhood",
  customers: "Through people who know you",
  online: "Online",
};

export type Effort = "low" | "medium" | "high";

export const EFFORT_LABEL: Record<Effort, string> = {
  low: "A little time",
  medium: "A few hours",
  high: "A day or more",
};

/** A number in a starter plan and where it came from. */
export interface Sourced<T> {
  value: T;
  /** An outside guide, or null for our own assumption. */
  source: SourceId | null;
  /** Shown beside the number, such as "$50 to $100 for 500 in one guide". */
  note: string;
}

interface StarterBase {
  /** Starting extra costs this idea adds once. */
  extraCostsCents: number;
  /** Out of 10 people who get in touch, how many sign up. */
  signUpsOfTen: Sourced<number>;
}

/** Ideas measured by people reached: homes or offers. */
export interface ReachStarter extends StarterBase {
  kind: "reach";
  /** Homes or offers in a first test. Null means "every home in the area". */
  reach: Sourced<number | null>;
  /** Cost per home or offer. */
  centsEach: Sourced<number>;
  /** One-off cost on top, such as signs. */
  fixedCents: Sourced<number>;
  /** Out of 100 reached, how many get in touch. */
  contactsPerHundred: Sourced<number>;
}

/** Ideas measured by dollars spent. */
export interface SpendStarter extends StarterBase {
  kind: "spend";
  spendCents: Sourced<number>;
  /** What one enquiry costs. */
  centsPerEnquiry: Sourced<number>;
}

export interface Idea {
  id: string;
  name: string;
  /** For titles, such as "Yard signs in Woodbridge". */
  short: string;
  group: IdeaGroup;
  channel: Channel;
  /** One plain sentence. */
  summary: string;
  /** What to do, in order. */
  steps: string[];
  /** How to tell which customers came from it. */
  measure: string;
  /** What gets counted, such as "homes". Spend ideas count dollars. */
  unit: { one: string; many: string } | null;
  effort: Effort;
  /** A cheap, quick idea that's easy to measure. */
  goodFirst: boolean;
  sources: SourceId[];
  starter: ReachStarter | SpendStarter;
}

// Shared assumptions, so they read the same everywhere.
const PRINT_EACH: Sourced<number> = {
  value: 20,
  source: "cubecreative",
  note: "One guide says $50 to $100 for 500 door hangers, about 10¢ to 20¢ each. We use the higher end.",
};
const PRINT_CONTACTS: Sourced<number> = {
  value: 1,
  source: null,
  note: "Our cautious assumption. We didn't find a reliable figure.",
};
const SIGN_UPS: Sourced<number> = {
  value: 3,
  source: null,
  note: "Our assumption. Change it once you know your own rate.",
};
const WARM_SIGN_UPS: Sourced<number> = {
  value: 5,
  source: null,
  note: "Our assumption: people sent by someone they know are more likely to sign up.",
};
const NO_FIXED: Sourced<number> = { value: 0, source: null, note: "" };
const AD_ENQUIRY: Sourced<number> = {
  value: 4000,
  source: null,
  note: "Our assumption. Guides give the price of views and clicks, not of enquiries.",
};

export const IDEAS: readonly Idea[] = [
  {
    id: "bin-day-flyers",
    short: "Bin-day flyers",
    name: "Flyers on bins on trash day",
    group: "neighborhood",
    channel: "flyer",
    summary:
      "Right after pickup, leave a flyer on each emptied bin, when people are thinking about their bins.",
    steps: [
      "Check your city's and HOA's rules for handing out flyers first.",
      "Find the area's trash pickup day.",
      "Print flyers with your price and promo code. No stickers: the bins usually belong to the trash company.",
      "Walk the streets after the truck passes and leave one on each bin. Skip homes with a \"No soliciting\" sign.",
      "Mark the streets you covered on the map.",
    ],
    measure:
      "Print the promo code on every flyer and ask each new customer for it.",
    unit: { one: "home", many: "homes" },
    effort: "medium",
    goodFirst: true,
    sources: ["serviceworks", "cubecreative"],
    starter: {
      kind: "reach",
      reach: {
        value: 200,
        source: null,
        note: "Our suggestion: about one afternoon of walking.",
      },
      centsEach: PRINT_EACH,
      fixedCents: NO_FIXED,
      contactsPerHundred: PRINT_CONTACTS,
      signUpsOfTen: SIGN_UPS,
      extraCostsCents: 0,
    },
  },
  {
    id: "neighbor-door-hangers",
    short: "Neighbor door hangers",
    name: "Door hangers next to your customers",
    group: "neighborhood",
    channel: "flyer",
    summary:
      "After each job, hang a \"we were in your neighborhood\" note on the doors either side and across the street.",
    steps: [
      "Print door hangers with your price and promo code.",
      "After each job, hang one on the homes either side and the three across the street.",
      "Keep count of how many you hang.",
    ],
    measure:
      "Print the promo code on every hanger and ask each new customer for it.",
    unit: { one: "home", many: "homes" },
    effort: "low",
    goodFirst: true,
    sources: ["contractormag", "cubecreative"],
    starter: {
      kind: "reach",
      reach: {
        value: 50,
        source: null,
        note: "Our suggestion: five homes around each of ten jobs.",
      },
      centsEach: PRINT_EACH,
      fixedCents: NO_FIXED,
      contactsPerHundred: PRINT_CONTACTS,
      signUpsOfTen: SIGN_UPS,
      extraCostsCents: 0,
    },
  },
  {
    id: "yard-signs",
    short: "Yard signs",
    name: "Yard signs",
    group: "neighborhood",
    channel: "flyer",
    summary:
      "Ask happy customers if you can put a small sign in their yard for a couple of weeks.",
    steps: [
      "Order a small set of signs with your name, phone number and promo code.",
      "Ask customers for permission before placing a sign.",
      "Check HOA and city rules first.",
      "Count roughly how many homes are on the streets with a sign.",
    ],
    measure:
      "Put the promo code on the sign, or ask new customers how they heard about you.",
    unit: { one: "home nearby", many: "homes nearby" },
    effort: "low",
    goodFirst: false,
    sources: ["cubecreative", "contractormag"],
    starter: {
      kind: "reach",
      reach: {
        value: 100,
        source: null,
        note: "Our assumption: about ten homes see each of ten signs.",
      },
      centsEach: { value: 0, source: null, note: "" },
      fixedCents: {
        value: 5000,
        source: "cubecreative",
        note: "One guide says a set of 10 to 15 signs costs $20 to $50.",
      },
      contactsPerHundred: {
        value: 0.5,
        source: null,
        note: "Our cautious assumption: a sign is seen in passing, so fewer people act on it.",
      },
      signUpsOfTen: SIGN_UPS,
      extraCostsCents: 0,
    },
  },
  {
    id: "hoa-newsletter",
    short: "HOA newsletter ad",
    name: "Ad in the HOA newsletter",
    group: "neighborhood",
    channel: "flyer",
    summary:
      "Many homeowner associations send a newsletter. A small ad there reaches the whole area at once.",
    steps: [
      "Ask the HOA office whether they take ads, and what one costs.",
      "Send a short ad with your price and promo code.",
      "Note when the newsletter goes out.",
    ],
    measure:
      "Use a promo code just for this ad and ask each new customer for it.",
    unit: { one: "home", many: "homes" },
    effort: "low",
    goodFirst: false,
    sources: ["contractormag"],
    starter: {
      kind: "reach",
      reach: {
        value: null,
        source: null,
        note: "Every home in the area, from the 2020 Census.",
      },
      centsEach: { value: 0, source: null, note: "" },
      fixedCents: {
        value: 5000,
        source: null,
        note: "A placeholder. Ask your HOA for the real price.",
      },
      contactsPerHundred: {
        value: 0.2,
        source: null,
        note: "Our cautious assumption: many people skim newsletters.",
      },
      signUpsOfTen: SIGN_UPS,
      extraCostsCents: 0,
    },
  },
  {
    id: "referral-reward",
    short: "Refer-a-neighbor cards",
    name: "Refer-a-neighbor reward",
    group: "customers",
    channel: "referral",
    summary:
      "Give each customer a card: when a neighbor signs up with it, both get money off.",
    steps: [
      "Choose a reward, such as $10 off for both.",
      "Hand a card with a promo code to each customer.",
      "If customers post about you to earn the reward, ask them to say so in the post.",
      "Count how many cards you hand out.",
    ],
    measure: "Each card carries the promo code. Ask new customers for it.",
    unit: { one: "card", many: "cards" },
    effort: "low",
    goodFirst: true,
    sources: ["cubecreative", "ftcendorse"],
    starter: {
      kind: "reach",
      reach: {
        value: 20,
        source: null,
        note: "Our suggestion: one card for each of 20 customers.",
      },
      centsEach: {
        value: 200,
        source: null,
        note: "Our suggestion: set aside about $2 a card for rewards. One guide's example is $25 off for larger jobs.",
      },
      fixedCents: NO_FIXED,
      contactsPerHundred: {
        value: 10,
        source: null,
        note: "Our assumption: about 1 in 10 customers passes a card on.",
      },
      signUpsOfTen: WARM_SIGN_UPS,
      extraCostsCents: 0,
    },
  },
  {
    id: "street-deal",
    short: "Street deal",
    name: "Street deal",
    group: "customers",
    channel: "referral",
    summary:
      "Offer a small discount to everyone on a street when several neighbors sign up together.",
    steps: [
      "Choose the deal, such as $5 off each when 3 homes on a street sign up.",
      "Tell your customers, and the neighbors they suggest.",
      "Count how many homes you tell.",
    ],
    measure: "Give the deal its own promo code, or ask who sent them.",
    unit: { one: "home told", many: "homes told" },
    effort: "medium",
    goodFirst: false,
    sources: [],
    starter: {
      kind: "reach",
      reach: {
        value: 30,
        source: null,
        note: "Our suggestion.",
      },
      centsEach: {
        value: 100,
        source: null,
        note: "Our suggestion: about $1 a home set aside for discounts.",
      },
      fixedCents: NO_FIXED,
      contactsPerHundred: {
        value: 10,
        source: null,
        note: "Our assumption.",
      },
      signUpsOfTen: WARM_SIGN_UPS,
      extraCostsCents: 0,
    },
  },
  {
    id: "customer-posts",
    short: "Customer posts",
    name: "Customers post about you",
    group: "customers",
    channel: "referral",
    summary:
      "Ask happy customers to recommend you in local Facebook groups or on Nextdoor.",
    steps: [
      "Pick customers who were pleased with your work.",
      "Ask them to post a recommendation, with before and after photos if they like.",
      "Don't offer anything for a good review. If you give a thank-you, ask them to mention it.",
      "Count how many customers you ask.",
    ],
    measure: "Ask each new customer how they heard about you.",
    unit: { one: "customer asked", many: "customers asked" },
    effort: "low",
    goodFirst: false,
    sources: ["nextdoor", "serviceworks", "ftcreviews"],
    starter: {
      kind: "reach",
      reach: {
        value: 10,
        source: null,
        note: "Our suggestion.",
      },
      centsEach: { value: 0, source: null, note: "" },
      fixedCents: NO_FIXED,
      contactsPerHundred: {
        value: 20,
        source: null,
        note: "Our assumption: a post can reach many neighbors at once.",
      },
      signUpsOfTen: WARM_SIGN_UPS,
      extraCostsCents: 0,
    },
  },
  {
    id: "friends-family",
    short: "Friends and family",
    name: "Tell friends, family and neighbors",
    group: "customers",
    channel: "referral",
    summary: "The cheapest start: tell the people you already know.",
    steps: [
      "Make a list of people nearby you can tell.",
      "Tell them your price and promo code, in person or in a message you send to each one yourself.",
      "Count how many you tell.",
    ],
    measure: "Give them the promo code, or ask who sent each new customer.",
    unit: { one: "person told", many: "people told" },
    effort: "low",
    goodFirst: false,
    sources: [],
    starter: {
      kind: "reach",
      reach: {
        value: 20,
        source: null,
        note: "Our suggestion.",
      },
      centsEach: { value: 0, source: null, note: "" },
      fixedCents: NO_FIXED,
      contactsPerHundred: {
        value: 10,
        source: null,
        note: "Our assumption.",
      },
      signUpsOfTen: WARM_SIGN_UPS,
      extraCostsCents: 0,
    },
  },
  {
    id: "nextdoor-ad",
    short: "Nextdoor ad",
    name: "Nextdoor ad",
    group: "online",
    channel: "digital_ad",
    summary: "A small paid ad shown to people in the neighborhoods you pick.",
    steps: [
      "Set up a free Nextdoor business page.",
      "Create an ad for the area you picked, with your promo code.",
      "Set a spending limit you're comfortable with.",
    ],
    measure: "Put the promo code in the ad and ask each new customer for it.",
    unit: null,
    effort: "low",
    goodFirst: false,
    sources: ["adwave", "cubecreative"],
    starter: {
      kind: "spend",
      spendCents: {
        value: 5000,
        source: "adwave",
        note: "One ad seller's guide gives a $50 to $100 monthly minimum.",
      },
      centsPerEnquiry: AD_ENQUIRY,
      signUpsOfTen: SIGN_UPS,
      extraCostsCents: 0,
    },
  },
  {
    id: "google-local-ads",
    short: "Google local ads",
    name: "Google ads for local services",
    group: "online",
    channel: "digital_ad",
    summary:
      "Show up at the top of Google when people nearby search for your service.",
    steps: [
      "Set up your free Google Business Profile first.",
      "Create a small ad campaign limited to the area you picked.",
      "Set a spending limit you're comfortable with.",
    ],
    measure: "Ask each new customer how they found you.",
    unit: null,
    effort: "medium",
    goodFirst: false,
    sources: ["adwave"],
    starter: {
      kind: "spend",
      spendCents: {
        value: 10000,
        source: null,
        note: "Our suggestion for a first test.",
      },
      centsPerEnquiry: {
        value: 3000,
        source: "adwave",
        note: "One ad seller's guide says Google's local service ads cost $6 to $30 per lead. We use the higher end.",
      },
      signUpsOfTen: SIGN_UPS,
      extraCostsCents: 0,
    },
  },
  {
    id: "facebook-ads",
    short: "Facebook and Instagram ads",
    name: "Facebook and Instagram ads",
    group: "online",
    channel: "digital_ad",
    summary:
      "A small ad shown to people near the area you picked, ideally with a before-and-after photo.",
    steps: [
      "Set up a free business page.",
      "Create an ad limited to the area you picked, with your promo code.",
      "Set a spending limit you're comfortable with.",
    ],
    measure: "Put the promo code in the ad and ask each new customer for it.",
    unit: null,
    effort: "low",
    goodFirst: false,
    sources: ["adwave", "nextdoor"],
    starter: {
      kind: "spend",
      spendCents: {
        value: 5000,
        source: null,
        note: "Our suggestion for a first test. One ad seller's guide says local businesses usually spend $300 or more a month.",
      },
      centsPerEnquiry: AD_ENQUIRY,
      signUpsOfTen: SIGN_UPS,
      extraCostsCents: 0,
    },
  },
];

/** Free things worth doing first. They aren't tests, so they aren't ranked. */
export const FREE_TIPS: readonly {
  title: string;
  text: string;
  sources: SourceId[];
}[] = [
  {
    title: "Set up a Google Business Profile",
    text: "It's free, and it's how many people nearby will find you. Reply to every review.",
    sources: ["serviceworks", "nextdoor"],
  },
  {
    title: "Make a free Nextdoor business page",
    text: "Neighbors can recommend you there. One guide says small businesses can post twice a month for free.",
    sources: ["cubecreative", "nextdoor"],
  },
  {
    title: "Put a message on your truck or car",
    text: "A short question such as \"When did you last clean your trash can?\" gets noticed on every route.",
    sources: ["serviceworks"],
  },
  {
    title: "Keep flyers out of mailboxes",
    text: "Federal law reserves mailboxes for mail with postage. Use bins, doors or hand delivery instead.",
    sources: ["usc1725"],
  },
  {
    title: "Check local rules before going door to door",
    text: "Many cities need a permit to sell door to door, limit the hours, or ban flyers at homes with a \"No soliciting\" sign. HOAs can have their own rules. Never stick anything on trash bins, which usually belong to the trash company. Our advice: ask your city first.",
    sources: [],
  },
  {
    title: "Say when there's a reward",
    text: "If customers get a reward or a thank-you for recommending you, they should say so when they post. Never offer anything only for a good review.",
    sources: ["ftcendorse", "ftcreviews"],
  },
  {
    title: "Don't send ads by text in bulk",
    text: "Texts sent to many people at once by an app or service need each person's written yes first, and fines can reach $1,500 a text. Message people yourself, one at a time.",
    sources: ["fdictcpa"],
  },
  {
    title: "Count discounts as marketing",
    text: "If you give money off to win a customer, add it to the test's marketing spend so the numbers stay honest.",
    sources: [],
  },
];

export function findIdea(id: string | null | undefined): Idea | undefined {
  return IDEAS.find((idea) => idea.id === id);
}
