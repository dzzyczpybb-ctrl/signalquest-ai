import { CityBlocksLazy } from "@/components/map/city-blocks-lazy";
import { ButtonLink } from "@/components/ui/button";
import { Badge, SectionTitle, Stat } from "@/components/ui/display";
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
            <ButtonLink href="/signup" variant="secondary">
              Create an account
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
            Say you try referrals in one area. If nobody signs up, you lose the
            full $50, and you know that before you start.
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:border-l lg:border-line lg:pl-8">
          <Stat label="Total cost" value="$50" note="$40 marketing, $10 extra" />
          <Stat label="Break-even" value="2 customers" />
          <Stat label="If 3 sign up" value="$55" note="Estimate, after costs" />
          <Stat label="If 1 signs up" value="−$15" note="Estimate, after costs" />
        </dl>
      </section>

      <section aria-labelledby="how-title" className="mt-16">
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
    </>
  );
}
