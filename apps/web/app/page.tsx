import { messages } from "@drivenet/i18n";
import { CarIllustration } from "./car-illustration";

// Placeholder until the landing sections are described (open question #18).
export default function LandingPage() {
  return (
    <main className="coming-soon">
      <div className="coming-soon__content">
        <CarIllustration />
        <h1 className="coming-soon__title">{messages.landing.status}</h1>
      </div>
    </main>
  );
}
