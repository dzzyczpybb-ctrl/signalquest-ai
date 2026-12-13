import { ClipboardPen, FlaskConical, MapPinned, Scale } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card, SectionTitle, Stat } from "@/components/ui/display";

const STEPS = [
  {
    icon: MapPinned,
    title: "Pick your neighborhoods",
    text: "Add the areas you already know and what you've noticed about them.",
  },
  {
    icon: FlaskConical,
    title: "Set up to three tests",
    text: "Try referrals, flyers or digital ads. Enter the cost and how many customers you'd expect.",
  },
  {
    icon: Scale,
    title: "See which is worth running",
    text: "We check each test against your budget and capacity, then rank what's left. Sometimes the answer is to wait.",
  },
  {
    icon: ClipboardPen,
    title: "Log what happened",
    text: "Compare the forecast with your real results, and start the next estimate from there.",
  },
];

export default function LandingPage() {
  return (
    <>
      <section className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h1 className="text-4xl leading-tight font-semibold text-balance sm:text-5xl">
            Know what to test next.
          </h1>
          <p className="mt-4 max-w-prose text-lg text-muted">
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

        <Card labelledBy="example-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionTitle id="example-title">Referrals in Zone A</SectionTitle>
            <Badge>Made-up example</Badge>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-4">
            <Stat label="Total cost" value="$50" note="$40 marketing, $10 extra" />
            <Stat label="Break-even" value="2 customers" />
            <Stat label="If 3 sign up" value="$55" note="Estimate, after costs" />
            <Stat label="If 1 signs up" value="−$15" note="Estimate, after costs" />
          </dl>
          <p className="mt-4 border-t border-line pt-4 text-muted">
            If nobody signs up, you lose the full $50. You see that before you
            spend anything.
          </p>
        </Card>
      </section>

      <section aria-labelledby="how-title" className="mt-16">
        <SectionTitle id="how-title">How it works</SectionTitle>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text }) => (
            <Card as="li" key={title}>
              <Icon aria-hidden className="size-6 text-signal" />
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-1 text-muted">{text}</p>
            </Card>
          ))}
        </ol>
      </section>
    </>
  );
}
