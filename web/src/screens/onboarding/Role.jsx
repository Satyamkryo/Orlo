import { useNavigate } from "react-router-dom";
import { Heart, Users } from "lucide-react";
import OnbScreen, { focusRing, useSlide } from "../../components/onb/OnbScreen.jsx";

// First choice on a new phone: who will use this one. Family sets Orlo up and
// reads the updates; the loved one links with the family's code and talks.
const CHOICES = [
  {
    id: "family",
    Icon: Users,
    title: "Family",
    text: "This is the family device. Set up Orlo and see how your loved one is doing.",
    to: "/family/signup",
  },
  {
    id: "loved",
    Icon: Heart,
    title: "Loved one",
    text: "This is the loved one's device. Orlo will talk with them every day.",
    to: "/parent/link",
  },
];

export default function Role() {
  const navigate = useNavigate();
  const anim = useSlide();
  return (
    <OnbScreen
      anim={anim}
      onBack={() => navigate("/welcome", { state: { dir: "back" } })}
      title="Whose phone is this?"
      helper="Pick one. Use the other on a second phone."
    >
      <div role="group" aria-label="Whose phone is this" className="flex flex-col gap-3">
        {CHOICES.map(({ id, Icon, title, text, to }) => (
          <button
            key={id}
            type="button"
            onClick={() => navigate(to)}
            className={`flex min-h-[96px] items-center gap-4 rounded-card border border-border bg-surface p-4 text-left shadow-card transition-transform duration-150 active:scale-[0.98] ${focusRing}`}
          >
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Icon size={26} aria-hidden />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-lg font-semibold leading-6">{title}</span>
              <span className="text-sm leading-5 text-ink-muted">{text}</span>
            </span>
          </button>
        ))}
      </div>
    </OnbScreen>
  );
}