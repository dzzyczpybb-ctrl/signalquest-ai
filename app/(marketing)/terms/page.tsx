import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Terms and privacy",
  robots: { index: false },
};

/** Change this date whenever the page changes. */
const UPDATED = "December 17, 2026";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-section font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

export default function Page() {
  return (
    <article className="max-w-prose space-y-8">
      <header>
        <h1 className="text-title font-semibold">Terms and privacy</h1>
        <p className="mt-1 text-muted">Last updated {UPDATED}</p>
        <p className="mt-4">
          SignalQuest AI is a private preview in development, open only to
          people given an access code, apart from the small pages that
          flyers&apos; scan codes open. This page says what you can expect from
          it, what we keep about you, and how to remove it.
        </p>
      </header>

      <Part title="The numbers are estimates, and you decide">
        <p>
          Forecasts are worked out from what you enter, plus assumptions that
          are labeled as such. They are not promises of customers or money, and
          they aren&apos;t financial, legal or tax advice. Whether to run a
          test, and how, is always your call. The demo workspaces use labeled
          illustrative or simulated numbers, not real results.
        </p>
      </Part>

      <Part title="Follow the rules where you market">
        <p>
          You are responsible for how you market. The tips in the app are a
          start, not a complete list. For example:
        </p>
        <List
          items={[
            "Check your city's and HOA's rules before handing out flyers or going door to door. Some need a permit or limit the hours.",
            "Keep flyers out of mailboxes, and don't stick anything on trash bins.",
            "Get each person's written yes before sending ads by text in bulk.",
            "If customers get a reward for recommending you, they should say so. Never pay only for good reviews.",
          ]}
        />
      </Part>

      <Part title="Using the preview">
        <List
          items={[
            "Don't share your access code or try to get into anyone else's account or data.",
            "Don't enter the names, addresses or contact details of your customers or neighbors. The app never asks for them.",
            "The preview may change, stop working or be taken down at any time. It is offered as it is, without guarantees.",
          ]}
        />
      </Part>

      <Part title="What we keep about you">
        <p>If you make an account, we keep:</p>
        <List
          items={[
            "Your email address and password. The password is stored only in scrambled form by our sign-in provider. We never see it.",
            "What you enter about your business: its name, type, optional ZIP code and travel distance, prices, costs, budget and limits.",
            "Your areas and notes, your tests, what you log, your results, and the streets you mark as covered.",
            "For each flyer scan code you make: the code, the contact line you type for it, and how many times it was scanned each day.",
            "Your answer to the sharing question. Nothing is shared today.",
          ]}
        />
        <p>
          To stop people guessing passwords, we count sign-in tries using a
          scrambled form of your internet address, never the address itself,
          and clear the counts soon after.
        </p>
      </Part>

      <Part title="Flyer scan codes">
        <p>
          If you print a flyer with a scan code, anyone who scans it can open a
          small public page. It shows only what the flyer prints: your business
          name, prices, the test&apos;s promo code and your contact line.
        </p>
        <p>
          We count scans per day and never record who scanned: no names,
          addresses, devices or cookies. To stop one phone counting again and
          again, we keep a scrambled form of its internet address for a few
          hours, never the address itself. Scans count only while the test runs.
        </p>
      </Part>

      <Part title="Who handles it">
        <p>
          We don&apos;t sell your information, show ads, or use tracking or
          analytics tools. Two companies run the service for us and handle your
          information only to do that:
        </p>
        <List
          items={[
            "Supabase stores the database and handles sign-in, in the United States.",
            "Vercel hosts the website.",
          ]}
        />
        <p>
          Both keep short technical logs, such as when a page was requested.
          The AI helper is switched off in this preview.
        </p>
      </Part>

      <Part title="What stays in your browser">
        <p>
          A cookie keeps you signed in, and another remembers that you entered
          the access code. Your light or dark choice and any demo changes are
          kept only in your browser, never sent to us. Since we don&apos;t
          track you across websites, a browser&apos;s &quot;Do Not Track&quot;
          setting has nothing to turn off.
        </p>
      </Part>

      <Part title="You can see, change or delete it all">
        <p>
          Everything you entered is on your pages, where you can change it. In
          Settings you can delete your data and keep your sign-in, or delete
          your whole account. Either removes your business, areas, tests and
          results right away.
        </p>
      </Part>

      <Part title="Not for children">
        <p>The preview is for business owners. It isn&apos;t meant for anyone under 13.</p>
      </Part>

      <Part title="Changes and questions">
        <p>
          If this page changes, the date at the top changes too, and we&apos;ll
          ask before anything is ever shared. For questions, ask the person who
          gave you your access code.
        </p>
      </Part>
    </article>
  );
}
