import { CityBlocksLazy } from "@/components/map/city-blocks-lazy";
import { RiskExample } from "@/components/marketing/risk-example";
import { ButtonLink } from "@/components/ui/button";
import { Badge, SectionTitle } from "@/components/ui/display";
import { irvine } from "@/lib/map/irvine";

const STEPS = [
  {
    title: "Pick your neighborhoods",
    text: "Add the areas you already know and what you've noticed about them.",
  },
  {
    title: "Choose a small test",
    text: "Referrals, flyers or digital ads. Enter the cost and how many customers you'd expect.",
  },
  {
    title: "See if it's worth running",
    text: "We check it against your budget and capacity before you spend. Sometimes the answer is to wait.",
  },
  {
    title: "Log what happened",
    text: "Count new customers as they come in. The next estimate starts from your real results.",
  },
];

const TOOLS = [
  {
    title: "A street map of your areas",
    text: "Mark the streets you've covered, so you can see what's left before you print more.",
  },
  {
    title: "A plan you can print",
    text: "Steps, the promo code and a 30-day tally sheet to fill in by hand on the route.",
  },
  {
    title: "A flyer with a scan code",
    text: "Neighbors scan it for your offer, and you see how many looked. Nobody's details are kept.",
  },
  {
    title: "Results in plain words",
    text: "What you expected next to what happened, and what that means for your next test.",
  },
];

export default function LandingPage() {
  return (
    <>
      <section className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h1 className="text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-6xl">
            Know what to test next.
          </h1>
          <p className="mt-5 max-w-prose text-lg text-muted">
            SignalQuest helps neighborhood service businesses choose one small
            marketing test, see what it could earn or lose, and learn from the
            result.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/demo">Explore the demo</ButtonLink>
            <ButtonLink href="#how-title" variant="secondary">
              See how it works
            </ButtonLink>
          </div>
          <p className="mt-3 text-sm text-muted">
            The demo needs no account, and your changes stay in this browser.
          </p>
        </div>
        <figure>
          <CityBlocksLazy focusId="irvine-ca-woodbridge" />
          <figcaption className="mt-2 text-sm text-muted">
            All {irvine.zones.length} Irvine neighborhoods on our map. Taller
            blocks had more homes in the 2020 Census.
          </figcaption>
        </figure>
      </section>

      <section
        aria-labelledby="example-title"
        className="mt-16 grid gap-8 rounded-card border border-line bg-surface p-5 sm:p-8 lg:grid-cols-[1fr_1.6fr] lg:items-center"
      >
        <div>
          <Badge>Made-up example</Badge>
          <h2
            id="example-title"
            className="mt-3 text-title font-semibold text-balance"
          >
            See the risk before you spend
          </h2>
          <p className="mt-2 max-w-prose text-muted">
            Say you try referrals in one area, and each new customer is worth
            $35 after the cost of the work. Move the slider to see what you
            could make, and what you could lose, before you spend anything.
          </p>
        </div>
        <RiskExample />
      </section>

      <section aria-labelledby="how-title" className="mt-16 scroll-mt-6">
        <SectionTitle id="how-title">Four steps, one test at a time</SectionTitle>
        <ol className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ title, text }, index) => (
            <li key={title} className="border-t-2 border-line pt-4">
              <p className="text-section font-semibold text-signal tabular-nums">
                {index + 1}
              </p>
              <h3 className="mt-1 font-semibold">{title}</h3>
              <p className="mt-1 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="tools-title" className="mt-16">
        <SectionTitle id="tools-title">What you get along the way</SectionTitle>
        <dl className="mt-6 grid gap-x-12 gap-y-6 border-t border-line pt-6 md:grid-cols-2">
          {TOOLS.map(({ title, text }) => (
            <div key={title}>
              <dt className="font-semibold">{title}</dt>
              <dd className="mt-1 max-w-prose text-muted">{text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 max-w-prose text-sm text-muted">
          Every number comes from fixed rules you can check. The AI helper only
          explains results and drafts wording; it never changes a number or a
          ranking, and you make the final call.
        </p>
      </section>
    </>
  );
}
